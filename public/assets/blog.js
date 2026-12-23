// Tagioo blog. Blog home: search and topic filter. Articles: contents highlight,
// reading progress, search dialog, larger pictures, copy, share and click-to-load
// videos. Both: theme and the card-to-article transition.
(() => {
  const root = document.documentElement;
  const $ = (id) => document.getElementById(id);
  const all = (sel, el = document) => [...el.querySelectorAll(sel)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const said = $("said");
  const fine = matchMedia("(pointer: fine)");

  /* ── Theme ── */
  const syncTheme = () => all("[data-theme-toggle]").forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.theme === "dark")));
  all("[data-theme-toggle]").forEach((b) => b.addEventListener("click", () => {
    if (root.dataset.theme === "dark") delete root.dataset.theme; else root.dataset.theme = "dark";
    try { localStorage.setItem("tg_theme", root.dataset.theme || "light"); } catch {}
    syncTheme();
  }));
  syncTheme();

  /* ── The clicked card's drawing travels into the article header ── */
  document.addEventListener("click", (e) => {
    const art = e.target.closest('a[href^="/blog/"]')?.querySelector(".gart");
    if (!art) return;
    all(".gart").forEach((el) => { el.style.viewTransitionName = el === art ? "guide-art" : "none"; });
  });

  /* ── Blog home ── */
  const grid = $("guideGrid");
  let openSearch = () => {};
  if (grid) {
    const cards = all(".guide", grid), chips = all("[data-topic]");
    const search = $("guideSearch"), more = $("guidesMore");
    const words = new Map(cards.map((c) => [c, c.querySelector(".g-text").textContent.toLowerCase()]));
    let topic = new URLSearchParams(location.search).get("topic") || "All guides";
    if (!chips.some((c) => c.dataset.topic === topic)) topic = "All guides";
    // Phones start with a short list; asking for anything shows all of it.
    let short = true;
    more.hidden = false;

    const apply = () => {
      const terms = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const asked = terms.length > 0 || topic !== "All guides";
      let shown = 0;
      for (const card of cards) {
        const match = (topic === "All guides" || card.dataset.topicOf === topic) && terms.every((t) => words.get(card).includes(t));
        if (match) shown += 1;
        // The "start here" guide is already at the top of the page until someone filters.
        card.hidden = !match || (!asked && "lead" in card.dataset);
      }
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.topic === topic)));
      grid.classList.toggle("short", short && !asked);
      $("guideCount").textContent = `${shown} ${shown === 1 ? "guide" : "guides"}`;
      $("guideNone").hidden = shown > 0;
    };
    // Cards glide to their new places where the browser can do it.
    const glide = () => {
      if (!document.startViewTransition || calm.matches) { apply(); return; }
      all(".gart").forEach((el) => { el.style.viewTransitionName = "none"; });
      cards.forEach((c, i) => { c.style.viewTransitionName = `card-${i}`; });
      document.startViewTransition(apply).finished.finally(() => cards.forEach((c) => { c.style.viewTransitionName = ""; }));
    };
    const setTopic = (name) => {
      topic = name;
      const url = new URL(location.href);
      if (topic === "All guides") url.searchParams.delete("topic"); else url.searchParams.set("topic", topic);
      history.replaceState(null, "", url);
    };
    chips.forEach((chip) => chip.addEventListener("click", () => { setTopic(chip.dataset.topic); glide(); }));
    more.addEventListener("click", () => { short = false; apply(); cards.filter((c) => !c.hidden)[6]?.querySelector("a").focus({ preventScroll: true }); });
    // Typing looks through every guide; a topic picked afterwards narrows the results.
    let typed = "";
    search.addEventListener("input", () => {
      if (!typed && search.value.trim() && topic !== "All guides") setTopic("All guides");
      typed = search.value.trim();
      apply();
    });
    // Results sit below the first screen, so Enter takes you to them.
    search.addEventListener("keydown", (e) => { if (e.key === "Enter") { search.blur(); $("guides").scrollIntoView(); } });
    openSearch = () => { scrollTo({ top: 0, behavior: calm.matches ? "instant" : "smooth" }); search.focus({ preventScroll: true }); };
    apply();
  }

  /* ── Article ── */
  const prose = document.querySelector(".prose");
  if (prose) {
    const heads = all("h2[id], h3[id]", prose).filter((h) => h.parentElement === prose);
    heads.forEach((h) => {
      const a = document.createElement("a");
      a.className = "anchor"; a.href = `#${h.id}`; a.textContent = "#";
      a.setAttribute("aria-label", `Link to ${h.textContent.trim()}`);
      h.append(a);
    });

    const line = document.createElement("span");
    line.className = "read"; line.setAttribute("aria-hidden", "true");
    line.append(document.createElement("i"));
    document.querySelector(".bar").append(line);

    const toc = document.querySelector(".toc"), links = all("a", toc), left = toc.querySelector("[data-left]");
    const sections = heads.filter((h) => h.tagName === "H2");
    const minutes = Number(document.querySelector(".by p").textContent.match(/(\d+) min read/)?.[1] || 0);
    let current = null, queued = false;
    const follow = () => {
      queued = false;
      const box = prose.getBoundingClientRect();
      const done = Math.min(1, Math.max(0, -box.top / Math.max(1, box.height - innerHeight)));
      line.firstChild.style.transform = `scaleX(${done})`;
      const rest = Math.ceil(minutes * (1 - done));
      left.textContent = rest > 0 ? `${rest} min left` : "";
      const now = sections.filter((h) => h.getBoundingClientRect().top < 180).at(-1)?.id || "";
      if (now === current) return;
      current = now;
      if (!now) toc.scrollTop = 0;
      links.forEach((a) => {
        const on = decodeURIComponent(a.hash.slice(1)) === now;
        if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
        if (on && toc.scrollHeight > toc.clientHeight) toc.scrollTop = a.offsetTop - toc.clientHeight / 2;
      });
    };
    addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(follow); } }, { passive: true });
    addEventListener("resize", follow);
    follow();

    /* A link to a question opens its answer */
    const openTarget = () => { const el = location.hash.length > 1 && $(decodeURIComponent(location.hash.slice(1))); if (el && el.tagName === "DETAILS") el.open = true; };
    addEventListener("hashchange", openTarget);
    openTarget();

    /* Contents and guide search */
    const jump = $("jump"), field = $("jumpInput"), list = $("jumpList"), rows = all("li", list);
    const filter = () => {
      const terms = field.value.toLowerCase().split(/\s+/).filter(Boolean);
      let hits = 0;
      rows.forEach((li) => {
        const head = li.classList.contains("jump-h");
        li.hidden = head ? terms.length > 0 : !terms.every((t) => li.textContent.toLowerCase().includes(t));
        if (!head && !li.hidden) hits += 1;
      });
      $("jumpNone").hidden = hits > 0;
    };
    openSearch = () => { field.value = ""; filter(); jump.showModal(); list.scrollTop = 0; if (fine.matches) field.focus(); };
    field.addEventListener("input", filter);
    jump.addEventListener("keydown", (e) => {
      const shown = rows.filter((li) => !li.hidden && li.firstElementChild).map((li) => li.firstElementChild), at = shown.indexOf(document.activeElement);
      if (e.key === "Enter" && at < 0 && shown[0]) { e.preventDefault(); shown[0].click(); }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      (shown[at + (e.key === "ArrowDown" ? 1 : -1)] || (e.key === "ArrowDown" ? shown[0] : field))?.focus();
    });
    jump.addEventListener("click", (e) => { if (e.target === jump || e.target.closest("a")) jump.close(); });

    /* Larger pictures. Phones follow the link instead, where pinch to zoom works. */
    const shot = $("shot");
    all(".figure-zoom", prose).forEach((a) => a.addEventListener("click", (e) => {
      if (!fine.matches || innerWidth < 1000 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const img = a.querySelector("img"), big = $("shotImg");
      big.width = img.width; big.height = img.height; big.src = img.src; big.alt = img.alt;
      shot.showModal();
    }));
    $("shotClose").addEventListener("click", () => shot.close());
    shot.addEventListener("click", (e) => { if (e.target === shot) shot.close(); });
  }

  all("[data-jump]").forEach((b) => b.addEventListener("click", () => openSearch()));
  addEventListener("keydown", (e) => {
    if (document.querySelector("dialog[open]") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if ((e.key === "/" && !e.metaKey && !e.ctrlKey) || (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey))) { e.preventDefault(); openSearch(); }
  });

  /* ── Copy ── */
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const box = document.createElement("textarea");
    box.value = text;
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    return ok;
  };
  const tell = (text) => { said.textContent = text; setTimeout(() => { said.textContent = ""; }, 2000); };
  all("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    if (!(await copyText(b.closest(".code").querySelector("pre").textContent.trim()))) { tell("Copy failed. Select the text and copy it."); return; }
    b.classList.add("done");
    tell("Copied");
    setTimeout(() => b.classList.remove("done"), 1600);
  }));

  /* ── Share: plain links, the phone's own share sheet and a GA4 "share" event ── */
  const shareRow = document.querySelector("[data-share-url]");
  if (shareRow) {
    const url = shareRow.dataset.shareUrl;
    const track = (method) => (window.dataLayer = window.dataLayer || []).push({ event: "share", method, content_type: "article", item_id: location.pathname });
    if (navigator.share) all("[data-share-native]").forEach((b) => { b.hidden = false; });
    document.addEventListener("click", async (e) => {
      const link = e.target.closest("a[data-net]");
      if (link) { track(link.dataset.net); return; }
      if (e.target.closest("[data-share-native]")) {
        const title = document.querySelector('meta[property="og:title"]')?.content || document.title;
        try { await navigator.share({ title, url }); track("native"); } catch { /* dismissed */ }
        return;
      }
      const copy = e.target.closest("[data-share-copy]");
      if (!copy) return;
      if (!(await copyText(url))) { tell("Copy failed. Copy the address from your browser."); return; }
      track("copy_link");
      const text = copy.querySelector(".share-text");
      copy.classList.add("is-copied");
      if (text) text.textContent = "Copied";
      tell("Link copied");
      setTimeout(() => { copy.classList.remove("is-copied"); if (text) text.textContent = "Copy link"; }, 2000);
    });
  }

  /* ── Videos load from youtube-nocookie only after a click ── */
  document.addEventListener("click", (e) => {
    const facade = e.target.closest("[data-yt]");
    if (!facade) return;
    e.preventDefault();
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${facade.dataset.yt}?autoplay=1`;
    frame.title = facade.getAttribute("aria-label") || "Video";
    frame.allow = "autoplay; encrypted-media; picture-in-picture";
    frame.allowFullscreen = true;
    facade.replaceWith(frame);
  });
})();
