// Tagioo homepage behaviour: platform switch, test order, flip cards, sales-gap
// calculator, screens, jump list. The test order is a local demo: it must never
// push to dataLayer or call the network, or it would pollute our own tracking.
(() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
  const replay = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };

  /* ── Platform and theme ── */
  const syncMode = () => all("[data-set-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setMode === root.dataset.mode)));
  const setMode = (mode) => { root.dataset.mode = mode; store("tg_mode", mode); syncMode(); };
  all("[data-set-mode]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.setMode)));
  syncMode();
  // Sign-up opens on the platform the visitor picked, but only if they picked one.
  let picked = null;
  try { picked = localStorage.getItem("tg_mode"); } catch {}
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-set-mode]")) picked = root.dataset.mode;
    const link = e.target.closest('a[href^="/signup"]');
    if (!link || !picked) return;
    const url = new URL(link.href);
    url.searchParams.set("platform", root.dataset.mode);
    link.setAttribute("href", url.pathname + url.search);
  }, true);
  const syncTheme = () => all("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.theme === "dark")));
  all("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    if (root.dataset.theme === "dark") delete root.dataset.theme; else root.dataset.theme = "dark";
    store("tg_theme", root.dataset.theme || "light");
    syncTheme();
  }));
  syncTheme();

  /* ── Top bar and tab bar follow the section in view ── */
  const nav = document.querySelector(".nav");
  const sections = all("main section[id]");
  let current = "";
  const place = () => {
    const active = nav.querySelector("[aria-current]");
    nav.classList.toggle("idle", !active);
    if (!active) return;
    nav.style.setProperty("--x", `${active.offsetLeft}px`);
    nav.style.setProperty("--w", `${active.offsetWidth}px`);
  };
  const spy = () => {
    const line = innerHeight * 0.38;
    let id = sections[0].id;
    for (const s of sections) if (s.getBoundingClientRect().top <= line) id = s.id;
    if (id === current) return;
    current = id;
    root.dataset.at = id;
    all("[data-spy]").forEach((a) => { if (a.dataset.spy === id) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    place();
  };
  let queued = false;
  addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; spy(); }); } }, { passive: true });
  addEventListener("resize", () => { spy(); place(); });
  document.fonts?.ready.then(place);
  spy();

  /* ── Ticket: the visitor's own test order ── */
  const born = Date.now();
  const clock = () => { const s = Math.floor((Date.now() - born) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  setInterval(() => { if (!document.hidden) $("logClock").textContent = clock(); }, 1000);
  const rows = Object.fromEntries(all("#funnel li").map((li) => [li.dataset.ev, li]));
  const count = () => {
    const n = all("#funnel .in").length;
    if ($("logCount").textContent !== String(n)) { $("logCount").textContent = n; replay($("logCount"), "pop"); }
    $("tabCount").textContent = `${n}/5`;
  };
  const mark = (ev, state) => {
    const li = rows[ev];
    li.classList.remove("in", "lost");
    if (state) li.classList.add(state);
    li.querySelector("time").textContent = state === "in" ? clock() : state === "lost" ? "Blocked" : "";
    count();
  };

  /* ── Test order ── */
  const stage = $("stage"), buy = $("buy"), say = $("say"), toggle = $("blockPixel"), bars = all("#prog i");
  const dests = ["meta", "gads", "tiktok", "ga4"];
  const STEPS = [
    { ev: "add_to_cart", next: "Check out", said: "add_to_cart reached all four platforms." },
    { ev: "begin_checkout", next: "Place order", said: "begin_checkout reached all four platforms." },
    { ev: "purchase", next: "Run it again", said: "One sale, counted once. The browser and the store both sent it, and the shared ID removed the copy." }
  ];
  let step = 0, busy = false;
  const blocked = () => toggle.getAttribute("aria-checked") === "true";

  // Moves a glowing dot along one track. The SVG is stretched to the stage, so
  // points are converted to percentages of the 680 x 350 drawing.
  const travel = (id, ms, stopAt = 1) => {
    if (calm.matches || document.hidden) return Promise.resolve();
    const path = $(id), length = path.getTotalLength(), dot = document.createElement("span");
    dot.className = "dot";
    stage.append(dot);
    const moving = new Promise((done) => {
      const start = performance.now();
      const frame = (now) => {
        const t = Math.min((now - start) / ms, 1), eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        const p = path.getPointAtLength(length * eased * stopAt);
        dot.style.left = `${p.x / 6.8}%`;
        dot.style.top = `${p.y / 3.5}%`;
        if (t < 1) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    });
    return Promise.race([moving, wait(ms + 400)]).then(() => dot.remove());
  };
  const deliver = async (ev) => {
    replay($("hub"), "hit");
    mark(ev, "in");
    await Promise.all(dests.map(async (d, i) => {
      await wait(calm.matches ? 0 : i * 70);
      await travel(`t-${d}`, 620);
      replay($(`n-${d}`), "hit");
      if (ev === "purchase") $(`n-${d}`).querySelector("u").classList.add("on");
    }));
  };
  const reset = () => {
    step = 0;
    bars.forEach((b) => b.classList.remove("on"));
    all("#stage u").forEach((u) => u.classList.remove("on"));
    ["add_to_cart", "begin_checkout", "purchase"].forEach((ev) => mark(ev, ""));
    $("ticket").classList.remove("done");
    $("logCta").hidden = true;
    $("logSay").textContent = "Go through the demo checkout and watch each step land, as it would in your event log.";
    buy.textContent = "Add to cart";
    say.textContent = blocked() ? "The browser pixel is blocked now. Go through the checkout again and see what still arrives." : "Each step sends an event from the browser, through your tracking domain, to all four platforms.";
  };
  buy.addEventListener("click", async () => {
    if (busy) return;
    if (step === STEPS.length) { reset(); return; }
    root.dataset.order = "";
    busy = true;
    const { ev, next, said } = STEPS[step], lost = blocked();
    bars[step].classList.add("on");
    if (ev !== "purchase") {
      if (lost) {
        await travel("t-browser", 420, 0.52);
        mark(ev, "lost");
        say.textContent = `${ev} was blocked in the browser, so no platform saw it.`;
      } else {
        await travel("t-browser", 620);
        await deliver(ev);
        say.textContent = said;
      }
    } else {
      await Promise.all([travel("t-store", 760), lost ? travel("t-browser", 420, 0.52) : travel("t-browser", 760)]);
      await deliver(ev);
      say.textContent = lost ? "The browser pixel was blocked, but your store sent the order itself. All four platforms still got the sale." : said;
      const n = all("#funnel .in").length;
      $("logSay").textContent = n === 5 ? "Order complete. All five events arrived, and the sale counted once." : "The browser events were blocked. The sale still arrived, because the store sent it.";
      $("logCta").hidden = false;
      replay($("ticket"), "done");
    }
    step += 1;
    buy.textContent = next;
    busy = false;
  });
  toggle.addEventListener("click", () => {
    if (busy) return;
    toggle.setAttribute("aria-checked", String(!blocked()));
    stage.classList.toggle("blocked", blocked());
    if (step) reset();
    else say.textContent = blocked() ? "The browser pixel is blocked now. Go through the checkout and see what still arrives." : "Each step sends an event from the browser, through your tracking domain, to all four platforms.";
  });
  $("still").addEventListener("click", () => {
    const on = stage.classList.toggle("still");
    $("still").setAttribute("aria-pressed", String(on));
    $("still").setAttribute("aria-label", on ? "Play the animation" : "Pause the animation");
  });
  let seen = false;
  new IntersectionObserver(([entry]) => {
    stage.classList.toggle("away", !entry.isIntersecting);
    if (entry.intersectionRatio > 0.5 && !seen) { seen = true; mark("view_item", "in"); }
  }, { threshold: [0, 0.51] }).observe(stage);

  /* ── Flip cards ── */
  all(".flip button").forEach((b) => b.addEventListener("click", () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    b.querySelector(".front").setAttribute("aria-hidden", String(on));
    b.querySelector(".back").setAttribute("aria-hidden", String(!on));
  }));

  /* ── Sales-gap calculator ── */
  const orders = $("gOrders"), meta = $("gMeta"), value = $("gValue");
  let shown = 26, tween = 0, taka = false;
  const gap = () => {
    if (taka !== (root.dataset.currency === "BDT")) {
      taka = !taka;
      Object.assign(value, taka ? { min: 100, max: 10000, step: 50, value: 1500 } : { min: 5, max: 500, step: 1, value: 49 });
    }
    const o = +orders.value, m = +meta.value, missing = o - m;
    const money = (n) => (taka ? "৳" : "$") + n.toLocaleString("en-US");
    [orders, meta, value].forEach((el) => el.style.setProperty("--p", `${((el.value - el.min) / (el.max - el.min)) * 100}%`));
    $("oOrders").textContent = o.toLocaleString("en-US");
    $("oMeta").textContent = m.toLocaleString("en-US");
    $("oValue").textContent = money(+value.value);
    $("gapBar").style.width = `${Math.min(100, (m / o) * 100)}%`;
    const target = Math.abs(missing), one = target === 1;
    $("gapText").textContent = missing > 0
      ? `${one ? "order" : "orders"} never reached Meta. That is ${Math.max(1, Math.round((missing / o) * 100))}% of your sales, worth ${money(missing * value.value)}.`
      : missing < 0 ? `more ${one ? "purchase" : "purchases"} in Meta than in your store. That usually means some sales are counted twice.`
      : "orders missing. Meta and your store agree.";
    cancelAnimationFrame(tween);
    const from = shown, start = performance.now();
    if (calm.matches) { shown = target; $("gapNum").textContent = target.toLocaleString("en-US"); return; }
    const tick = (now) => {
      const t = Math.min((now - start) / 320, 1);
      shown = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      $("gapNum").textContent = shown.toLocaleString("en-US");
      if (t < 1) tween = requestAnimationFrame(tick);
    };
    tween = requestAnimationFrame(tick);
  };
  [orders, meta, value].forEach((el) => el.addEventListener("input", gap));
  new MutationObserver(gap).observe(root, { attributes: true, attributeFilter: ["data-currency"] });
  gap();

  /* ── Screens ── */
  const gal = $("gal"), more = $("galNext"), shot = $("shot");
  const atEnd = () => gal.scrollLeft >= gal.scrollWidth - gal.clientWidth - 4;
  gal.addEventListener("scroll", () => { more.classList.toggle("back", atEnd()); more.setAttribute("aria-label", atEnd() ? "Back to the first screen" : "More screens"); }, { passive: true });
  more.addEventListener("click", () => gal.scrollTo({ left: atEnd() ? 0 : gal.scrollLeft + gal.clientWidth * 0.8, behavior: calm.matches ? "instant" : "smooth" }));
  all("[data-shot]").forEach((b) => b.addEventListener("click", () => {
    const img = $("shotImg");
    img.width = b.dataset.w; img.height = b.dataset.h; img.src = b.dataset.shot; img.alt = b.querySelector("img").alt;
    shot.showModal();
  }));
  $("shotClose").addEventListener("click", () => shot.close());

  /* ── Jump list ── */
  const jump = $("jump"), field = $("jumpInput"), items = all("#jumpList li");
  const filter = () => { const q = field.value.trim().toLowerCase(); items.forEach((li) => { li.hidden = !li.textContent.toLowerCase().includes(q); }); };
  const openJump = () => { field.value = ""; filter(); jump.showModal(); field.focus(); };
  all("[data-jump]").forEach((b) => b.addEventListener("click", openJump));
  field.addEventListener("input", filter);
  jump.addEventListener("keydown", (e) => {
    const links = items.filter((li) => !li.hidden).map((li) => li.firstElementChild), at = links.indexOf(document.activeElement);
    if (e.key === "Enter" && at < 0 && links[0]) { e.preventDefault(); links[0].click(); }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    (links[at + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowDown" ? links[0] : field)).focus();
  });
  jump.addEventListener("click", (e) => { if (e.target.closest("a")) jump.close(); });
  [jump, shot].forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
  addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openJump(); }
  });

  /* ── Ticket as a sheet on phones ── */
  const side = $("side"), scrim = $("scrim"), opener = $("sheetOpen");
  const sheet = (on) => { side.classList.toggle("open", on); scrim.classList.toggle("on", on); opener.setAttribute("aria-expanded", String(on)); (on ? $("sheetClose") : opener).focus({ preventScroll: true }); };
  opener.addEventListener("click", () => sheet(true));
  $("sheetClose").addEventListener("click", () => sheet(false));
  scrim.addEventListener("click", () => sheet(false));
  side.addEventListener("click", (e) => { if (side.classList.contains("open") && e.target.closest("a")) sheet(false); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && side.classList.contains("open")) sheet(false); });

  /* ── FAQ: one answer open at a time ── */
  all(".faq-item").forEach((item) => item.addEventListener("toggle", () => {
    if (item.open) all(".faq-item[open]").forEach((other) => { if (other !== item) other.open = false; });
  }));
})();
