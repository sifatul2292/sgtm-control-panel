import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

test("assistants open at step 1 prefilled, resume step 2/3, and never jump to step 4", () => {
  const field = () => ({ value: "" });
  const form = { businessType: field(), platform: field(), currency: field(), trackingDomain: field(), ga4MeasurementId: field() };
  const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const start = source.indexOf("function renderSetupAssistant(");
  const render = source.slice(start, source.indexOf("\n}\n", start) + 3);
  const context = vm.createContext({
    els: { setupAssistantForm: { reset() {}, elements: form, querySelector: () => null } },
    document: { querySelector: () => null },
    currentSession: { tenantId: "customer-a" },
    setWooWebhookSecret() {}, renderLaravelSelfService() {},
    updateLaravelAssistantFields() {}, updateSetupAssistantStep() {},
  });
  vm.runInContext(`let setupAssistantContainerId = null;
    let setupAssistantCompleted = false;
    let setupAssistantStep = 1;
    let generatedAssistantTemplates = null;
    ${source.slice(source.indexOf("function savedSetupAssistantStep("), source.indexOf("function renderSetupAssistant("))}
    ${render}`, context);
  const apply = (tracking, id = "container-a") => {
    context.data = { tracking, activeContainer: { id }, customerSetup: { requests: [{ id }] } };
    vm.runInContext("renderSetupAssistant(data)", context);
    return vm.runInContext("setupAssistantStep", context);
  };
  assert.equal(apply({ setupAssistantCompletedAt: "2026-10-02" }), 1);
  vm.runInContext("setupAssistantStep = 2", context);
  assert.equal(apply({ setupAssistantCompletedAt: "2026-10-02" }), 2, "same container keeps the current step");
  assert.equal(apply({}, "container-b"), 1);
  // A container created from the Shopify app opens at Step 1 with its settings filled in.
  assert.equal(apply({ platform: "", shopify: { shop: "s.myshopify.com" }, businessType: "ecommerce", currency: "EUR", domain: "https://track.example", measurementId: "G-123" }, "container-c"), 1);
  assert.equal(form.platform.value, "shopify");
  assert.equal(form.currency.value, "EUR");
  assert.equal(form.businessType.value, "ecommerce");
  assert.equal(form.ga4MeasurementId.value, "G-123");
  assert.equal(apply({ setupAssistantCompletedAt: "2026-10-02" }, ""), 1);
  context.currentSession.tenantId = "customer-b";
  assert.equal(apply({}, ""), 1);
  // Saved steps 2-3 resume; a saved step 4 does not (its downloads live only in that page).
  const saved = new Map([["tagioo_assistant_step_customer-b:container-e", "3"], ["tagioo_assistant_step_customer-b:container-f", "4"]]);
  context.window = { localStorage: { getItem: (key) => saved.get(key) ?? null } };
  assert.equal(apply({}, "container-e"), 3);
  assert.equal(apply({ platform: "shopify", domain: "https://t.example", measurementId: "G-1" }, "container-f"), 1);
});

test("wizard restores saved steps by account/container and reveals instructions only on step 4", () => {
  const source = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const helper = source.slice(source.indexOf("function savedSetupAssistantStep("), source.indexOf("function renderSetupAssistant("));
  const start = source.indexOf("function updateSetupAssistantStep(");
  const update = source.slice(start, source.indexOf("\n}\n", start) + 3);
  const storage = new Map(), instructions = {};
  const context = vm.createContext({
    window: { localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) } },
    document: { querySelectorAll: selector => selector === "[data-assistant-final-only]" ? [instructions] : [] },
    els: {}, updateSetupAssistantDestinationFields() {}
  });
  vm.runInContext(`let setupAssistantContainerId="account-a:container-a"; let setupAssistantStep=2; let prevAssistantStep=1; ${helper}\n${update}\nupdateSetupAssistantStep();`, context);
  assert.equal(instructions.hidden, true);
  assert.equal(vm.runInContext('savedSetupAssistantStep("account-a:container-a", 1)', context), 2);
  assert.equal(vm.runInContext('savedSetupAssistantStep("account-b:container-a", 1)', context), 1);
  assert.equal(vm.runInContext('savedSetupAssistantStep("account-a:container-b", 1)', context), 1);
  vm.runInContext("setupAssistantStep=4;updateSetupAssistantStep()", context);
  assert.equal(instructions.hidden, false);
  vm.runInContext("setupAssistantStep=2;updateSetupAssistantStep()", context);
  // A new browser page/login instance reads the same durable preference.
  const reloaded = vm.createContext({ window: context.window });
  vm.runInContext(helper, reloaded);
  assert.equal(vm.runInContext('savedSetupAssistantStep("account-a:container-a", 4)', reloaded), 2);
  storage.set("tagioo_assistant_step_account-a:container-a", "99");
  assert.equal(vm.runInContext('savedSetupAssistantStep("account-a:container-a", 1)', reloaded), 1);
  const html = readFileSync(new URL("../public/index.html", import.meta.url), "utf8");
  assert.match(html, /class="assistant-instructions panel" data-assistant-final-only hidden/);
});
