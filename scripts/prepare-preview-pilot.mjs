#!/usr/bin/env node
// Preparation only: never starts containers, changes nginx, or writes panel state.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const quote = (value) => `'${String(value).replaceAll("'", "'\\''")}'`;

export function previewPilot(inspected, { container, domain, port, output }) {
  if (!/^sgtm-[a-z0-9][a-z0-9_-]{0,80}$/.test(container || "")) throw new Error("Select exactly one sgtm- container name.");
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain || "")) throw new Error("A plain lowercase tracking domain is required.");
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Preview port must be an integer from 1024 to 65535.");
  if (!isAbsolute(output || "") || /[\r\n\0$]/.test(output)) throw new Error("Use an absolute output path without control characters or dollar signs.");
  if (inspected?.Name !== `/${container}` || !inspected.State?.Running) throw new Error("Selected container is not running or its name does not match.");
  if (!/^sha256:[a-f0-9]{64}$/.test(inspected.Image || "")) throw new Error("Cannot pin the currently running image.");
  const labels = inspected.Config?.Labels || {};
  const project = labels["com.docker.compose.project"];
  const service = labels["com.docker.compose.service"];
  const compose = labels["com.docker.compose.project.config_files"];
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(project || "") || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(service || "")) throw new Error("A Compose-managed container is required.");
  if (!isAbsolute(compose || "") || /[,\r\n\0$]/.test(compose)) throw new Error("Pilot requires exactly one absolute original Compose file; inspect other layouts manually.");
  const environment = Object.fromEntries((inspected.Config.Env || []).map((entry) => {
    const separator = entry.indexOf("=");
    return [entry.slice(0, separator), entry.slice(separator + 1)];
  }));
  if (!/^[A-Za-z0-9+/=_-]+$/.test(environment.CONTAINER_CONFIG || "")) throw new Error("Missing or invalid container configuration.");
  if (environment.RUN_AS_PREVIEW_SERVER === "true") throw new Error("Selected container is already a preview server.");
  if (environment.PREVIEW_SERVER_URL) throw new Error("Preview is already configured; investigate it instead of overwriting it.");
  const usedPorts = Object.values(inspected.NetworkSettings?.Ports || {}).flatMap((bindings) => bindings || []);
  if (usedPorts.some((binding) => Number(binding.HostPort) === port)) throw new Error("Preview port conflicts with the selected tagging container.");

  const previewName = `tagioo-preview-${container}`;
  const previewUrl = `https://${domain}/__tagioo_preview`;
  const previewCompose = join(output, "preview.compose.json");
  const applyOverride = join(output, "tagging.preview.json");
  const rollbackOverride = join(output, "tagging.rollback.json");
  const mainCommand = (override) => `docker compose -p ${quote(project)} -f ${quote(compose)} -f ${quote(override)} up -d --no-deps --pull never ${quote(service)}`;
  const previewCommand = `docker compose -p ${quote(previewName)} -f ${quote(previewCompose)}`;
  return {
    "preview.env": `CONTAINER_CONFIG=${environment.CONTAINER_CONFIG}\nRUN_AS_PREVIEW_SERVER=true\nPORT=8080\n`,
    "preview.compose.json": json({ services: { preview: {
      image: inspected.Image, container_name: previewName, restart: "unless-stopped",
      mem_limit: "256m", cpus: "0.5", logging: { driver: "json-file", options: { "max-size": "10m", "max-file": "2" } },
      env_file: [join(output, "preview.env")], ports: [`127.0.0.1:${port}:8080`]
    } } }),
    "tagging.preview.json": json({ services: { [service]: { image: inspected.Image, environment: { PREVIEW_SERVER_URL: previewUrl } } } }),
    "tagging.rollback.json": json({ services: { [service]: { image: inspected.Image, environment: { PREVIEW_SERVER_URL: environment.PREVIEW_SERVER_URL ?? null } } } }),
    "preview-location.conf": `# Insert ONLY in ${domain}'s existing HTTPS server block. Preserve TLS and all other locations.\nlocation ^~ /__tagioo_preview/ {\n    proxy_pass http://127.0.0.1:${port}/;\n    proxy_http_version 1.1;\n    proxy_set_header Host $host;\n    proxy_set_header X-Real-IP $remote_addr;\n    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n    proxy_set_header X-Forwarded-Proto $scheme;\n    proxy_read_timeout 60s;\n    proxy_send_timeout 60s;\n    proxy_buffering off;\n    access_log off;\n}\n`,
    "OPERATIONS.md": `# One-container preview pilot: ${container}\n\nTracking domain: ${domain}\nPreview URL: ${previewUrl}\nImage pinned to the existing running image (no upgrade/pull).\n\nPreparation only. No generated command has been run. Follow docs/sgtm-preview-pilot.md before applying.\nThe selected domain-to-container mapping must be verified from live nginx/panel records.\n\n## Preview only (no tagging restart)\n\nConfirm port ${port} is unused on the worker and has no other panel reservation.\nValidate without printing the secret environment:\n\n\`\`\`sh\n${previewCommand} config --quiet\n${previewCommand} up -d --pull never preview\ncurl --fail --max-time 10 http://127.0.0.1:${port}/healthy\n\`\`\`\n\nInstall the reviewed location snippet only in this domain's existing HTTPS vhost, then nginx -t before reload.\nVerify https://${domain}/__tagioo_preview/healthy returns 200 from the worker AND externally.\nCheck this domain's main proxy timeout exceeds 20 seconds too. Do not replace the vhost with a template.\n\n## Connect the selected tagging service (brief interruption possible)\n\nReview the merged Compose configuration privately against the live inspect snapshot first.\nKeep the original Compose working directory so relative env/volume paths resolve correctly.\n\n\`\`\`sh\n${mainCommand(applyOverride)}\n\`\`\`\n\n## Rollback tagging first\n\n\`\`\`sh\n${mainCommand(rollbackOverride)}\n\`\`\`\n\nVerify ordinary tracking, restore the backed-up vhost and nginx -t before reload, then remove only the pilot preview:\n\n\`\`\`sh\n${previewCommand} down\n\`\`\`\n\nThe original Compose file, env file and history.json are not edited by this pilot.\nThe pilot override is NOT automatically retained by panel regeneration/redeploy. Freeze those operations for this tenant.\nPreview start/stop/delete is operator-managed during the pilot; stop it when the tenant stops or the pilot ends.\n256 MB / 0.5 CPU is an initial test limit, not a measured capacity guarantee. Check OOM/restarts and resource use.\n`
  };
}

export async function preparePreviewPilot(options) {
  // Validate target strings before invoking Docker, which only performs inspect here.
  if (!/^sgtm-[a-z0-9][a-z0-9_-]{0,80}$/.test(options.container || "")) throw new Error("Select exactly one sgtm- container name.");
  const inspected = JSON.parse(execFileSync("docker", ["inspect", "--type", "container", options.container], { encoding: "utf8", timeout: 10000, maxBuffer: 2 * 1024 * 1024 }));
  if (inspected.length !== 1) throw new Error("Expected exactly one container.");
  const files = previewPilot(inspected[0], options);
  // Exclusive creation refuses stale/reused output; all files can contain private config.
  await mkdir(options.output, { mode: 0o700 });
  for (const [name, content] of Object.entries(files)) await writeFile(join(options.output, name), content, { mode: 0o600, flag: "wx" });
  return options.output;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 4) throw new Error("Usage: node scripts/prepare-preview-pilot.mjs sgtm-NAME tracking.example.com UNUSED_PORT /absolute/new-output-directory");
    const [container, domain, port, output] = args;
    await preparePreviewPilot({ container, domain, port: Number(port), output });
    console.log("Pilot files prepared. Review OPERATIONS.md; no infrastructure was changed.");
  } catch {
    // Never echo docker inspect errors/output: they may contain private configuration.
    console.error("Pilot preparation failed. Check target arguments, Docker access, running Compose container, unused output directory and existing preview settings. See docs/sgtm-preview-pilot.md.");
    process.exitCode = 1;
  }
}
