// /founding: before/after diagram.
// Five sample orders leave the store, reach the middle box and split to four ad platforms.
// Before: the box is the buyer's browser and some pixels are blocked on the way out.
// After: the box is the Tagioo server and the same five orders all arrive.
// Everything on screen is worked out from one clock (render(t)), so pause, resize and
// switching views never leave anything half-finished. Plays Before, then After, and stays there.
(function () {
  var ba = document.getElementById("beforeAfter");
  var flow = ba && ba.querySelector(".ba-flow");
  if (!flow) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // lost: platforms that miss the order when browser pixels send it (0 Meta, 1 Google, 2 TikTok, 3 GA4).
  // Each platform misses one of five, close to the 22% shown under the diagram.
  var ORDERS = [
    { value: "$49" },
    { value: "$120", note: "Ad blocker on", lost: [0, 2] },
    { value: "$32" },
    { value: "$85", note: "Tab closed", lost: [1, 3] },
    { value: "$64" }
  ];
  var NUMBERS = { before: { meta: 94, gap: "22%" }, after: { meta: 118, gap: "2%" } };
  var LABELS = {
    before: "Example with browser pixels: five orders leave your store. Ad blockers and closed tabs stop some, so Meta Ads, Google Ads, TikTok Ads and GA4 each receive four of five.",
    after: "Example with Tagioo: the same five orders go through your Tagioo server. Meta Ads, Google Ads, TikTok Ads and GA4 each receive all five."
  };

  // Milliseconds. STEP is long enough for one order to land or drop before the next one
  // starts, so the "Ad blocker on" label is still there when its pixels are blocked.
  var STEP = 1650, TRUNK = 520, HOLD = 100, STAGGER = 80, FAN = 680, FALL = 520, FLASH = 280, REST = 1400;
  var STOP_AT = 0.52; // how far along its wire a blocked pixel gets
  var TRAIL = 44;     // px
  var FAN_AT = TRUNK + HOLD;
  var DONE = (ORDERS.length - 1) * STEP + FAN_AT + 3 * STAGGER + FAN + FLASH;
  var CYCLE = DONE + REST;

  var store = flow.querySelector(".ba-store");
  var storeIco = flow.querySelector(".ba-store-ico");
  var orderValue = flow.querySelector(".ba-order b");
  var orderNote = flow.querySelector(".ba-order em");
  var hub = flow.querySelector(".ba-hub");
  var dests = [].slice.call(flow.querySelectorAll(".ba-dest"));
  var svg = flow.querySelector(".ba-wires");
  var pauseBtn = ba.querySelector(".ba-pause");
  var metaEl = ba.querySelector("[data-stat='meta']");
  var gapEl = ba.querySelector("[data-stat='gap']");
  var buttons = [].slice.call(ba.querySelectorAll(".ba-toggle button"));

  // ── Build ─────────────────────────────────────────────
  function path(cls) {
    var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("class", cls);
    svg.appendChild(p);
    return p;
  }
  function route(color) {
    var r = { wire: path("wire"), trail: path("trail"), pill: document.createElement("span"), len: 0 };
    r.trail.style.setProperty("--c", color);
    r.pill.className = "ba-pill";
    r.pill.style.setProperty("--c", color);
    flow.appendChild(r.pill);
    return r;
  }
  var trunk = route("#fff");
  var fans = dests.map(function (d) { return route(d.style.getPropertyValue("--c")); });
  var pips = dests.map(function (d) {
    var box = d.querySelector(".ba-pips");
    return ORDERS.map(function () { return box.appendChild(document.createElement("i")); });
  });

  // ── Wires: drawn from where the boxes really are ──────
  function measure() {
    var f = flow.getBoundingClientRect();
    if (!f.width) return;
    function box(el) {
      var x = 0, y = 0, n = el;
      while (n && n !== flow) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
    }
    var s = box(storeIco), h = box(hub), ds = dests.map(box);
    var down = ds[0].t >= h.b;
    function draw(r, x1, y1, x2, y2) {
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var d = down
        ? "M" + x1 + " " + y1 + "C" + x1 + " " + my + " " + x2 + " " + my + " " + x2 + " " + y2
        : "M" + x1 + " " + y1 + "C" + mx + " " + y1 + " " + mx + " " + y2 + " " + x2 + " " + y2;
      r.wire.setAttribute("d", d);
      r.trail.setAttribute("d", d);
      r.len = r.wire.getTotalLength();
    }
    // Wires start and end under the boxes, so pills slide out of one and into the next.
    if (down) draw(trunk, s.cx, s.b - 14, h.cx, h.t + 14);
    else draw(trunk, s.r - 22, s.cy, h.l + 22, h.cy);
    ds.forEach(function (d, i) {
      var off = (i - 1.5) * (down ? 26 : 16);
      if (down) draw(fans[i], h.cx + off, h.b - 14, d.cx, d.t + 14);
      else draw(fans[i], h.r - 24, h.cy + off, d.l + 24, d.cy);
    });
  }

  // ── Drawing ───────────────────────────────────────────
  function mode() { return ba.getAttribute("data-mode"); }
  function setClass(el, name, on) { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); }
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  function ease(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function hide(r) {
    r.pill.style.opacity = 0;
    r.trail.style.opacity = 0;
  }
  function place(r, p, opacity, drop) {
    var at = r.len * p, pt = r.wire.getPointAtLength(at);
    r.pill.style.transform = "translate(" + pt.x.toFixed(1) + "px," + (pt.y + (drop || 0) * 26).toFixed(1) + "px) translate(-50%,-50%) rotate(" + ((drop || 0) * -14).toFixed(1) + "deg)";
    r.pill.style.opacity = opacity;
    r.trail.style.strokeDasharray = TRAIL + " " + (r.len + TRAIL);
    r.trail.style.strokeDashoffset = (TRAIL - at).toFixed(1);
    r.trail.style.opacity = drop === undefined ? 0.55 : 0;
  }
  function isLost(k, i) { return mode() === "before" && (ORDERS[k].lost || []).indexOf(i) > -1; }

  function render(t) {
    var last = ORDERS.length - 1;
    var k = Math.min(Math.floor(t / STEP), last), u = t - k * STEP;
    setText(orderValue, "Order " + ORDERS[k].value);
    setText(orderNote, ORDERS[k].note || "");
    setClass(store, "is-hit", u < FLASH);
    setClass(hub, "is-hit", u >= TRUNK && u < TRUNK + FLASH);
    if (u < TRUNK) { setText(trunk.pill, ORDERS[k].value); place(trunk, ease(u / TRUNK), 1); } else hide(trunk);

    dests.forEach(function (d, i) {
      var r = fans[i], from = FAN_AT + i * STAGGER, active = false, hit = false;
      ORDERS.forEach(function (o, n) {
        var v = t - n * STEP - from, lost = isLost(n, i);
        var endsAt = lost ? FAN * STOP_AT : FAN;
        var pip = pips[i][n], done = v >= endsAt;
        setClass(pip, "ok", done && !lost);
        setClass(pip, "no", done && lost);
        setClass(pip, "now", done && v < endsAt + FLASH);
        if (done && !lost && v < endsAt + FLASH) hit = true;
        if (v < 0 || v >= endsAt + (lost ? FALL : 0)) return;
        active = true;
        setText(r.pill, o.value);
        setClass(r.pill, "is-lost", lost && done);
        if (!done) place(r, lost ? v / FAN : ease(v / FAN), 1);
        else {
          var q = (v - endsAt) / FALL, fall = Math.max(0, (q - 0.45) / 0.55); // hold, then drop
          place(r, STOP_AT, 1 - fall, fall * fall);
        }
      });
      if (!active) hide(r);
      setClass(d, "is-hit", hit);
    });
  }

  // ── Clock ─────────────────────────────────────────────
  var t = 0, prev = 0, raf = 0, auto = true, visible = false, paused = false;
  function frame(now) {
    raf = 0;
    if (!visible || paused || document.hidden) { prev = 0; return; }
    t += prev ? Math.min(now - prev, 60) : 0;
    prev = now;
    if (t >= CYCLE) {
      t = 0;
      if (auto && mode() === "before") { auto = false; setMode("after"); }
    }
    render(t);
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!reduce && !raf) { prev = 0; raf = requestAnimationFrame(frame); } }

  // ── Modes ─────────────────────────────────────────────
  var shown = NUMBERS.before.meta, countRaf = 0;
  function count(to) {
    cancelAnimationFrame(countRaf);
    if (!metaEl) return;
    if (reduce) { shown = to; metaEl.textContent = to; return; }
    var from = shown, start = 0;
    (function tick(now) {
      if (now && !start) start = now;
      var p = start ? Math.min((now - start) / 700, 1) : 0;
      shown = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      metaEl.textContent = shown;
      if (p < 1) countRaf = requestAnimationFrame(tick);
    })();
  }
  function setMode(next) {
    ba.setAttribute("data-mode", next);
    flow.setAttribute("aria-label", LABELS[next]);
    buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-set") === next)); });
    count(NUMBERS[next].meta);
    if (gapEl) gapEl.textContent = NUMBERS[next].gap;
  }
  function setPaused(on) {
    paused = on;
    if (!pauseBtn) return;
    setClass(pauseBtn, "is-paused", on);
    pauseBtn.setAttribute("aria-label", on ? "Play animation" : "Pause animation");
  }
  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      auto = false;
      setMode(b.getAttribute("data-set"));
      t = reduce ? DONE : 0;
      setPaused(false);
      render(t);
      wake();
    });
  });
  if (pauseBtn && !reduce) {
    pauseBtn.hidden = false;
    pauseBtn.addEventListener("click", function () { setPaused(!paused); wake(); });
  }

  // ── Start ─────────────────────────────────────────────
  flow.setAttribute("aria-label", LABELS[mode()]);
  measure();
  function redraw() { measure(); render(t); }
  if ("ResizeObserver" in window) new ResizeObserver(redraw).observe(flow);
  else window.addEventListener("resize", redraw);
  if (reduce) { ba.classList.add("is-still"); t = DONE; render(t); return; }
  render(0);
  document.addEventListener("visibilitychange", wake);
  if (!("IntersectionObserver" in window)) { visible = true; wake(); return; }
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) wake();
  }, { threshold: 0.4 }).observe(flow);
})();

// /founding: panel screenshot tabs. Rotates every 5 s while on screen until the visitor picks one.
(function () {
  var box = document.querySelector(".shots");
  if (!box) return;
  var tabs = [].slice.call(box.querySelectorAll("[data-shot]"));
  var imgs = [].slice.call(box.querySelectorAll(".shot-view img"));
  var current = 0, timer = 0, auto = true;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function show(i, focus) {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach(function (t, k) {
      var on = k === current;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (imgs[k]) imgs[k].classList.toggle("is-on", on);
    });
    if (focus) tabs[current].focus();
  }
  function stop() { auto = false; clearInterval(timer); timer = 0; box.classList.remove("is-auto"); }
  tabs.forEach(function (t, k) {
    t.addEventListener("click", function () { stop(); show(k); });
    t.addEventListener("keydown", function (e) {
      var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); stop(); show(current + d, true); }
    });
  });
  if (reduce || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entries) {
    clearInterval(timer); timer = 0;
    var run = entries[entries.length - 1].isIntersecting && auto;
    box.classList.toggle("is-auto", run); // the line under the open tab counts down the 5 s
    if (run) timer = setInterval(function () { show(current + 1); }, 5000);
  }, { threshold: 0.4 }).observe(box);
})();

// /founding: dots under card rows marked .swipe (phones only; CSS does the snapping).
(function () {
  [].slice.call(document.querySelectorAll(".swipe")).forEach(function (grid) {
    var cards = [].slice.call(grid.children);
    if (cards.length < 2) return;
    var label = grid.getAttribute("data-swipe-label") || "card";
    var dots = document.createElement("div");
    dots.className = "swipe-dots";
    function at(i) { return cards[i].offsetLeft - cards[0].offsetLeft; }
    cards.forEach(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Show " + label + " " + (i + 1) + " of " + cards.length);
      b.addEventListener("click", function () { grid.scrollTo({ left: at(i), behavior: "smooth" }); });
      dots.appendChild(b);
    });
    grid.insertAdjacentElement("afterend", dots);
    var btns = [].slice.call(dots.children);
    function update() {
      var end = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 4 && grid.scrollLeft > 0;
      var i = end ? cards.length - 1 : Math.min(cards.length - 1, Math.max(0, Math.round(grid.scrollLeft / (at(1) || 1))));
      btns.forEach(function (b, k) { b.setAttribute("aria-current", String(k === i)); });
    }
    grid.addEventListener("scroll", function () { requestAnimationFrame(update); }, { passive: true });
    update();
  });
})();

// /founding: one orange button at a time (the bar's button is quiet while the hero shows),
// and the phone tab bar marks the section in view.
(function () {
  if (!("IntersectionObserver" in window)) return;
  var root = document.documentElement;
  var hero = document.getElementById("top");
  if (hero) new IntersectionObserver(function (entries) {
    if (entries[entries.length - 1].isIntersecting) root.setAttribute("data-at", "top"); else root.removeAttribute("data-at");
  }, { rootMargin: "-30% 0px 0px" }).observe(hero);
  var tabs = [].slice.call(document.querySelectorAll("[data-spy]"));
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      tabs.forEach(function (a) {
        if (a.getAttribute("data-spy") !== e.target.id) return;
        if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-45% 0px -54% 0px" });
  tabs.forEach(function (a) { var s = document.getElementById(a.getAttribute("data-spy")); if (s) spy.observe(s); });
})();
