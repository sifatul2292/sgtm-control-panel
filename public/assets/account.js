// Header controls on the account pages (see auth-chrome.js) and /founding: theme button and page search.
(() => {
  const root = document.documentElement;
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];

  const syncTheme = () => all("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.theme === "dark")));
  all("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    if (root.dataset.theme === "dark") delete root.dataset.theme; else root.dataset.theme = "dark";
    try { localStorage.setItem("tg_theme", root.dataset.theme || "light"); } catch {}
    syncTheme();
  }));
  syncTheme();

  const jump = document.getElementById("jump");
  if (!jump) return;
  const field = document.getElementById("jumpInput"), items = all("li", jump);
  const filter = () => { const q = field.value.trim().toLowerCase(); items.forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(q); }); };
  const open = () => { field.value = ""; filter(); jump.showModal(); field.focus(); };
  all("[data-jump]").forEach((b) => b.addEventListener("click", open));
  field.addEventListener("input", filter);
  jump.addEventListener("keydown", (e) => {
    const links = items.filter((li) => !li.hidden).map((li) => li.firstElementChild), at = links.indexOf(document.activeElement);
    if (e.key === "Enter" && at < 0 && links[0]) { e.preventDefault(); links[0].click(); }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    (links[at + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowDown" ? links[0] : field)).focus();
  });
  jump.addEventListener("click", (e) => { if (e.target === jump || e.target.closest("a")) jump.close(); });
  addEventListener("keydown", (e) => {
    if (jump.open || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); open(); }
  });
})();
