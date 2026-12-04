// /founding: live before/after tracking flow.
// Event chips leave the store and travel to Meta, GA4, Google Ads and TikTok.
// Before: some hit the "ad blockers · Safari · closed tabs" wall and drop.
// After: every chip passes the Tagioo server, gets a check mark and lands.
// Toggle buttons switch modes; until clicked, it flips by itself while on screen.
(function () {
  var ba = document.getElementById("beforeAfter");
  if (!ba) return;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var numbers = { before: { meta: 94, gap: "-22%" }, after: { meta: 118, gap: "-2%" } };
  var metaEl = ba.querySelector("[data-stat='meta']");
  var gapEl = ba.querySelector("[data-stat='gap']");
  var shown = numbers.before.meta;
  var auto = true;
  var flipTimer = 0;
  var visible = false;

  function count(to) {
    if (!metaEl) return;
    if (reduce) { metaEl.textContent = to; shown = to; return; }
    var from = shown, start = 0;
    function frame(t) {
      if (!start) start = t;
      var p = Math.min((t - start) / 700, 1);
      metaEl.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(frame); else shown = to;
    }
    requestAnimationFrame(frame);
  }

  // ── Live flow ─────────────────────────────────────────
  var lanes = [].slice.call(ba.querySelectorAll(".lane"));
  var dests = [].slice.call(ba.querySelectorAll(".dest"));
  var store = ba.querySelector(".node-ico");
  var wall = ba.querySelector(".wall");
  var server = ba.querySelector(".server");
  var lanesBox = ba.querySelector(".lanes");
  var canAnimate = !reduce && lanes.length && typeof Element.prototype.animate === "function";
  var EVENTS = [
    { c: "#0866ff", names: ["Purchase $49", "AddToCart", "ViewContent", "InitiateCheckout"], block: 0.4 },
    { c: "#34a853", names: ["Conversion $49", "Purchase", "add_to_cart"], block: 0.3 },
    { c: "#ff0050", names: ["CompletePayment", "AddToCart", "ViewContent"], block: 0.4 },
    { c: "#f9ab00", names: ["purchase", "add_to_cart", "view_item"], block: 0.35 }
  ];
  var counts = [0, 0, 0, 0];
  var lost = 0;
  var spawnTimer = 0;
  var lastSpawn = [];
  var wallCount = null;

  function mode() { return ba.getAttribute("data-mode"); }
  function pulse(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function resetCounts() {
    counts = [0, 0, 0, 0];
    lost = 0;
    dests.forEach(function (d) { var c = d.querySelector(".cnt"); if (c) c.textContent = "0"; });
    if (wallCount) wallCount.textContent = "0 lost";
  }

  function land(i) {
    var d = dests[i];
    if (!d) return;
    counts[i] += 1;
    var c = d.querySelector(".cnt");
    if (c) c.textContent = counts[i];
    pulse(d, "hit");
    var plus = document.createElement("span");
    plus.className = "plus";
    plus.textContent = "+1";
    d.appendChild(plus);
    setTimeout(function () { plus.remove(); }, 900);
  }

  function spawn() {
    if (!visible || document.hidden) return;
    // Pick a lane whose last chip has had time to move clear of the start.
    var now = Date.now(), free = [];
    for (var k = 0; k < lanes.length; k++) if (now - (lastSpawn[k] || 0) > 1100) free.push(k);
    if (!free.length) return;
    var i = free[Math.floor(Math.random() * free.length)];
    lastSpawn[i] = now;
    var ev = EVENTS[i] || EVENTS[0];
    var lane = lanes[i];
    var chip = document.createElement("span");
    chip.className = "chip-evt";
    chip.style.setProperty("--c", ev.c);
    chip.innerHTML = "<i></i><b></b>";
    chip.querySelector("b").textContent = ev.names[Math.floor(Math.random() * ev.names.length)];
    lane.appendChild(chip);
    pulse(store, "emit");

    var laneW = lane.clientWidth;
    var w = chip.offsetWidth;
    var mid = laneW / 2 - w / 2;
    var end = laneW - w;
    var speed = laneW / 2000; // px per ms
    var blocked = mode() === "before" && Math.random() < ev.block;

    if (blocked) {
      var stop = laneW / 2 - w - 4;
      var a = chip.animate([{ transform: "translateX(0)" }, { transform: "translateX(" + stop + "px)" }], { duration: Math.max(stop, 1) / speed, easing: "linear", fill: "forwards" });
      a.onfinish = function () {
        chip.classList.add("dead");
        pulse(wall, "hit");
        lost += 1;
        if (wallCount) { wallCount.textContent = lost + " lost"; pulse(wallCount, "bump"); }
        var drop = chip.animate([
          { transform: "translateX(" + stop + "px)", opacity: 1 },
          { transform: "translateX(" + (stop - 8) + "px) rotate(-6deg)", opacity: 1, offset: 0.25 },
          { transform: "translateX(" + (stop - 14) + "px) translateY(26px) rotate(-18deg)", opacity: 0 }
        ], { duration: 650, easing: "ease-in", fill: "forwards" });
        drop.onfinish = function () { chip.remove(); };
      };
      return;
    }

    var first = chip.animate([{ transform: "translateX(0)" }, { transform: "translateX(" + mid + "px)" }], { duration: Math.max(mid, 1) / speed, easing: "linear", fill: "forwards" });
    first.onfinish = function () {
      if (mode() === "after") { chip.classList.add("ok"); pulse(server, "pass"); }
      var second = chip.animate([{ transform: "translateX(" + mid + "px)" }, { transform: "translateX(" + end + "px)", opacity: 1, offset: 0.9 }, { transform: "translateX(" + end + "px) scale(.6)", opacity: 0 }], { duration: Math.max(end - mid, 1) / speed, easing: "linear", fill: "forwards" });
      second.onfinish = function () { chip.remove(); land(i); };
    };
  }

  if (canAnimate) {
    ba.classList.add("live");
    dests.forEach(function (d) {
      var dot = d.querySelector("i");
      if (dot) d.style.setProperty("--c", dot.style.getPropertyValue("--c"));
      var c = document.createElement("em");
      c.className = "cnt";
      c.textContent = "0";
      d.appendChild(c);
    });
    if (lanesBox) {
      wallCount = document.createElement("span");
      wallCount.className = "wall-count";
      wallCount.setAttribute("data-show", "before");
      wallCount.textContent = "0 lost";
      lanesBox.appendChild(wallCount);
    }
  }

  function startSpawning() {
    if (!canAnimate || spawnTimer) return;
    spawn();
    spawnTimer = setInterval(spawn, 420);
  }
  function stopSpawning() { clearInterval(spawnTimer); spawnTimer = 0; }

  // ── Modes ─────────────────────────────────────────────
  function set(next) {
    if (mode() === next) return;
    ba.setAttribute("data-mode", next);
    ba.querySelectorAll(".ba-toggle button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-set") === next));
    });
    count(numbers[next].meta);
    if (gapEl) gapEl.textContent = numbers[next].gap;
    resetCounts();
  }

  ba.querySelectorAll(".ba-toggle button").forEach(function (b) {
    b.addEventListener("click", function () {
      auto = false;
      clearInterval(flipTimer);
      set(b.getAttribute("data-set"));
    });
  });

  if (reduce || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting;
    clearInterval(flipTimer);
    if (visible) {
      startSpawning();
      if (auto) {
        flipTimer = setInterval(function () {
          set(mode() === "before" ? "after" : "before");
        }, 7000);
      }
    } else {
      stopSpawning();
    }
  }, { threshold: 0.3 }).observe(ba);
})();

// /founding: panel screenshot tabs. Rotates every 5 s while on screen until the visitor picks one.
(function () {
  var box = document.querySelector(".shots");
  if (!box) return;
  var tabs = [].slice.call(box.querySelectorAll("[data-shot]"));
  var imgs = [].slice.call(box.querySelectorAll(".browser-view img"));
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
  function stop() { auto = false; clearInterval(timer); timer = 0; }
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
    if (entries[0].isIntersecting && auto) timer = setInterval(function () { show(current + 1); }, 5000);
  }, { threshold: 0.4 }).observe(box);
})();

// /founding: evergreen countdown. Each visitor gets a 72-hour window from their
// first visit (stored in localStorage); when it runs out a fresh window starts.
// Display only: the server does not enforce this deadline.
(function () {
  var els = [].slice.call(document.querySelectorAll("[data-countdown]"));
  if (!els.length) return;
  var KEY = "tg_fo_deadline", WINDOW = 72 * 3600 * 1000;
  function deadline() {
    var now = Date.now(), d = 0;
    try { d = Number(localStorage.getItem(KEY)) || 0; } catch (e) {}
    if (!d || d <= now || d - now > WINDOW) {
      d = now + WINDOW;
      try { localStorage.setItem(KEY, String(d)); } catch (e) {}
    }
    return d;
  }
  var end = deadline();
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function tick() {
    var left = end - Date.now();
    if (left <= 0) { end = deadline(); left = end - Date.now(); }
    var s = Math.floor(left / 1000);
    var v = { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
    els.forEach(function (el) {
      for (var k in v) { var b = el.querySelector("[data-cd='" + k + "']"); if (b) b.textContent = pad(v[k]); }
    });
  }
  tick();
  setInterval(tick, 1000);
})();

// /founding: dots + swipe hint for card rows marked .swipe (phones only; CSS does the snapping).
(function () {
  [].slice.call(document.querySelectorAll(".swipe")).forEach(function (grid) {
    var cards = [].slice.call(grid.children);
    if (cards.length < 2) return;
    var label = grid.getAttribute("data-swipe-label") || "card";
    var dots = document.createElement("div");
    dots.className = "swipe-dots";
    cards.forEach(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Show " + label + " " + (i + 1) + " of " + cards.length);
      b.addEventListener("click", function () { grid.scrollTo({ left: card.offsetLeft - grid.offsetLeft - 20, behavior: "smooth" }); });
      dots.appendChild(b);
    });
    var hint = document.createElement("span");
    hint.className = "swipe-hint";
    hint.textContent = "Swipe to see more →";
    grid.insertAdjacentElement("afterend", dots);
    dots.insertAdjacentElement("afterend", hint);
    var btns = [].slice.call(dots.children);
    function update() {
      var w = cards[0].offsetWidth + 12;
      var i = Math.min(cards.length - 1, Math.max(0, Math.round(grid.scrollLeft / w)));
      btns.forEach(function (b, k) { b.setAttribute("aria-current", String(k === i)); });
      if (grid.scrollLeft > 10) hint.style.visibility = "hidden";
    }
    grid.addEventListener("scroll", function () { requestAnimationFrame(update); }, { passive: true });
    update();
  });
})();
