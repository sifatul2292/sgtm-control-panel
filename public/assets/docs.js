// Tagioo docs: theme, contents highlight, search, copy buttons, code tabs and
// the "your website" field. Everything stays in the page: nothing typed here is
// stored, pushed to dataLayer or sent anywhere.
(() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];
  const own = (heading) => heading.firstChild.textContent.trim();

  /* ── Headings get a link to themselves ── */
  all(".doc > section[id] > h2, .doc h3[id]").forEach((h) => {
    const a = document.createElement("a");
    a.className = "anchor"; a.href = `#${h.id || h.parentElement.id}`; a.textContent = "#";
    a.setAttribute("aria-label", `Link to ${own(h)}`);
    h.append(a);
  });

  /* ── Theme ── */
  const syncTheme = () => all("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.theme === "dark")));
  all("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    if (root.dataset.theme === "dark") delete root.dataset.theme; else root.dataset.theme = "dark";
    try { localStorage.setItem("tg_theme", root.dataset.theme || "light"); } catch {}
    syncTheme();
  }));
  syncTheme();

  /* ── Contents follow the section in view ── */
  const sections = all(".doc > section[id]");
  const toc = document.querySelector(".toc");
  const spies = all(".toc a, .tabs a");
  let current = "", queued = false;
  const spy = () => {
    queued = false;
    const atEnd = innerHeight + scrollY >= root.scrollHeight - 4;
    const past = sections.filter((s) => s.getBoundingClientRect().top < 180);
    const now = atEnd ? sections.at(-1).id : (past.at(-1)?.id || "");
    if (now === current) return;
    current = now;
    spies.forEach((a) => {
      const on = a.hash === `#${now}`;
      if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      if (on && toc.contains(a) && toc.scrollHeight > toc.clientHeight) toc.scrollTop = a.offsetTop - toc.clientHeight / 2;
    });
  };
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(spy); } }, { passive: true });
  spy();

  /* ── Search: every heading and question, matched on its own text too ── */
  const entries = [];
  sections.forEach((section) => {
    let entry;
    const add = (el, id, sub) => { entry = { id, title: own(el), sub, parent: own(section.querySelector("h2")), text: "" }; entries.push(entry); };
    all("h2, h3, summary, p, li, td, th, dt, dd, pre, figcaption", section).forEach((el) => {
      if (el.tagName === "H2") add(el, section.id, false);
      else if (el.tagName === "H3") add(el, el.id, true);
      else if (el.tagName === "SUMMARY") add(el, el.parentElement.id, true);
      else if (entry) entry.text += ` ${el.textContent}`;
    });
  });
  entries.forEach((e) => { e.title_ = e.title.toLowerCase(); e.text = `${e.title_} ${e.parent} ${e.text}`.toLowerCase(); });

  const jump = $("jump"), field = $("jumpInput"), list = $("jumpList"), none = $("jumpNone");
  const show = () => {
    const words = field.value.toLowerCase().split(/\s+/).filter(Boolean);
    const score = (e) => words.filter((w) => e.title_.includes(w)).length;
    const hits = words.length
      ? entries.filter((e) => words.every((w) => e.text.includes(w))).sort((a, b) => score(b) - score(a)).slice(0, 12)
      : entries.filter((e) => !e.sub);
    list.replaceChildren(...hits.map((e) => {
      const li = document.createElement("li"), a = document.createElement("a"), small = document.createElement("small");
      a.href = `#${e.id}`;
      a.append(e.title);
      if (e.sub) { small.textContent = e.parent; a.append(small); }
      li.append(a);
      return li;
    }));
    none.hidden = hits.length > 0;
  };
  const openJump = () => { field.value = ""; show(); jump.showModal(); if (matchMedia("(pointer: fine)").matches) field.focus(); };
  all("[data-jump]").forEach((b) => b.addEventListener("click", openJump));
  field.addEventListener("input", show);
  jump.addEventListener("keydown", (e) => {
    const links = all("a", list), at = links.indexOf(document.activeElement);
    if (e.key === "Enter" && at < 0 && links[0]) { e.preventDefault(); links[0].click(); }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    (links[at + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowDown" ? links[0] : field))?.focus();
  });
  jump.addEventListener("click", (e) => { if (e.target === jump || e.target.closest("a")) jump.close(); });
  addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openJump(); }
  });

  /* ── A link to a question opens its answer ── */
  const openTarget = () => { const el = location.hash.length > 1 && $(decodeURIComponent(location.hash.slice(1))); if (el && el.tagName === "DETAILS") el.open = true; };
  addEventListener("hashchange", openTarget);
  document.addEventListener("click", (e) => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) openTarget(); });
  openTarget();

  /* ── Copy ── */
  const said = $("copied");
  all("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const box = b.closest(".code, .rec > div");
    const text = (box.querySelector("pre:not([hidden])") || box.querySelector("dd")).textContent.trim();
    try { await navigator.clipboard.writeText(text); } catch { said.textContent = "Copy failed. Select the text and copy it."; return; }
    b.classList.add("done");
    said.textContent = "Copied";
    setTimeout(() => { b.classList.remove("done"); said.textContent = ""; }, 1600);
  }));

  /* ── Code tabs. Without this script every example is shown, one under another. ── */
  all(".code-tabs").forEach((tabs) => {
    const buttons = all("button", tabs), panels = buttons.map((b) => $(b.getAttribute("aria-controls")));
    const pick = (i, focus) => {
      buttons.forEach((b, n) => { b.setAttribute("aria-selected", String(n === i)); b.tabIndex = n === i ? 0 : -1; panels[n].hidden = n !== i; });
      if (focus) buttons[i].focus();
    };
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => pick(i));
      b.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (step) { e.preventDefault(); pick((i + step + buttons.length) % buttons.length, true); }
      });
    });
    pick(0);
  });

  /* ── Show the visitor's own domain in every example ── */
  const site = $("mySite");
  site.addEventListener("input", () => {
    const host = site.value.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#:].*$/, "").replace(/^(www|track)\./, "");
    const domain = `track.${/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(host) ? host : "example.com"}`;
    all("[data-domain]").forEach((el) => { el.textContent = domain; });
  });
})();
