// /founding and /foundingbd: motion, the popup, the free check, the WhatsApp button and the buttons that pick a plan
// or one or two months. t(Bangla, English) gives the text for the page's language.
// Without this script, or with reduced motion, everything is simply visible.
(function () {
  var BN = document.documentElement.lang === "bn";
  function t(bn, en) { return BN ? bn : en; }

  // "Two months" and "Start Pro" buttons further down the page select that choice in the form.
  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("a[data-cycle], a[data-plan]");
    var plan = link && link.getAttribute("data-plan");
    var input = link && document.querySelector("#claimForm input[name='" + (plan ? "plan" : "billingCycle") + "'][value='" + (plan || link.getAttribute("data-cycle")) + "']");
    if (!input || input.checked) return;
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });

  // On phones the moving steps start folded: most visitors don't have server-side tracking yet.
  var more = document.querySelector(".bd-more");
  if (more && window.matchMedia("(max-width: 640px)").matches) more.open = false;

  // Screenshots and videos open in one popup. Ctrl/Cmd-click still opens a new tab.
  var pop = document.getElementById("bdPop");
  if (pop && pop.showModal) {
    var body = pop.querySelector(".bd-pop-body");
    document.addEventListener("click", function (event) {
      if (event.ctrlKey || event.metaKey || event.shiftKey || !event.target.closest) return;
      var link = event.target.closest("a[data-pop]");
      if (!link) return;
      event.preventDefault();
      var id = link.getAttribute("data-video"), own = /\.mp4(\?|$)/.test(link.href), el = document.createElement(id ? "iframe" : own ? "video" : "img"), title = link.getAttribute("data-pop");
      if (id) {
        el.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        el.allowFullscreen = true;
        el.referrerPolicy = "strict-origin-when-cross-origin";
        el.title = title;
        el.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0&playsinline=1";
      } else if (own) {
        // Our own video, with Bangla subtitles the visitor can switch on.
        el.controls = el.autoplay = el.playsInline = true;
        el.poster = link.querySelector("img").src;
        el.setAttribute("aria-label", title);
        var subtitles = document.createElement("track");
        subtitles.kind = "subtitles";
        subtitles.srclang = "bn";
        subtitles.label = "বাংলা";
        subtitles.src = link.href.replace(".mp4", ".vtt");
        el.append(subtitles);
        el.src = link.href;
      } else {
        el.alt = title;
        el.src = link.href;
        // On a phone the whole picture fits first; a tap makes it big enough to read.
        el.addEventListener("click", function () { el.classList.toggle("is-zoom"); });
      }
      document.getElementById("bdPopTitle").textContent = title;
      body.replaceChildren(el);
      pop.showModal();
      body.scrollTop = body.scrollLeft = 0;
    });
    // The close button, and a click beside the popup.
    pop.addEventListener("click", function (event) {
      if (event.target === pop || event.target.closest("button")) pop.close();
    });
    // Removing the player stops the video.
    pop.addEventListener("close", function () { body.replaceChildren(); });
  }

  var DIGITS = "০১২৩৪৫৬৭৮৯";
  function bangla(value) { return !BN ? String(value) : String(value).replace(/\d/g, function (d) { return DIGITS[d]; }); }

  // Free check: the result shows here in the page's language; the full report is one click away. Without this
  // script the form opens the English checker page.
  var result = document.getElementById("bdResult"), checkForm = document.querySelector(".bd-check form");
  if (result && checkForm && window.fetch) {
    var WRONG = [
      [/HTTP 40[13]|block automated/i, t("এই ওয়েবসাইট অটোমেটিক চেক আটকে দেয়, তাই দেখা গেল না।", "This website blocks automatic checks, so we couldn't look at it.")],
      [/limit reached/i, t("অনেকবার চেক করা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করুন।", "That's a lot of checks. Try again in 10 minutes.")],
      [/busy/i, t("এখন অনেকে চেক করছে। একটু পরে আবার চাপ দিন।", "Many people are checking right now. Try again in a moment.")],
      [/timed out/i, t("ওয়েবসাইট খুলতে বেশি সময় লাগছে। আবার চেষ্টা করুন।", "The website took too long to open. Try again.")],
      [/valid|public|HTTPS? without/i, t("ওয়েবসাইটের ঠিকানাটা ঠিকমতো লিখুন, যেমন yourstore.com।", "Check the website address, for example yourstore.com.")]
    ];
    var NAMES = { ga4: "GA4", googleAds: "Google Ads", meta: "Meta", tiktok: "TikTok" }, checking = false;
    // Everything from the report goes in as text, never as HTML.
    var make = function (tag, text, name, parent) {
      var el = document.createElement(tag);
      if (text) el.textContent = text;
      if (name) el.className = name;
      if (parent) parent.append(el);
      return el;
    };
    var tone = function (status) { return status === "confirmed" ? "is-good" : status === "not-detected" ? "is-bad" : "is-so"; };
    var next = function (box, href, text, primary) {
      var link = make("a", text, primary ? "btn" : "", box);
      link.href = href;
      if (BN && href === "#claim-form") link.setAttribute("data-cycle", "bimonthly");
      if (href.charAt(0) !== "#") link.target = "_blank";
    };
    var whatsapp = (document.querySelector(".bd-ask .fo-wa") || {}).href;
    var digits = function (text) { return Number(String(text).replace(/[০-৯]/g, function (d) { return "০১২৩৪৫৬৭৮৯".indexOf(d); }).replace(/\D/g, "")); };
    // Nothing big to fix from the outside. Lost orders can't be seen from there, so people compare two numbers
    // of their own. They stay in the browser. If the numbers agree, the page says so.
    var compareOrders = function (box) {
      var form = make("form", "", "bd-match", box);
      form.noValidate = true;
      make("h4", t("অর্ডার হারাচ্ছে কি না, মিলিয়ে দেখুন", "See if you are losing orders"), "", form);
      make("p", t("এটা বাইরে থেকে দেখা যায় না। শেষ ৭ দিনের দুইটা সংখ্যা দিন।", "We can't see that from outside. Enter two numbers from the last 7 days."), "", form);
      var inputs = [t("স্টোরে মোট অর্ডার", "Orders in your store"), t("Events Manager‑এ Purchase", "Purchases in Events Manager")].map(function (text) {
        var label = make("label", text, "", form), input = make("input", "", "", label);
        input.type = "text"; input.inputMode = "numeric"; input.maxLength = 7;
        return input;
      });
      make("button", t("মিলিয়ে দেখুন", "Compare"), "btn", form).type = "submit";
      var answer = make("div", "", "bd-answer", form);
      answer.setAttribute("role", "status");
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var orders = digits(inputs[0].value), seen = digits(inputs[1].value), lost = orders - seen;
        answer.replaceChildren();
        if (!orders || !inputs[1].value.trim()) { make("p", t("দুইটা ঘরেই সংখ্যা দিন।", "Enter a number in both boxes."), "", answer); return; }
        var links;
        if (lost / orders > 0.1) {
          make("b", t(bangla(lost) + "টা অর্ডার (" + bangla(Math.round(lost / orders * 100)) + "%) ফেসবুক পায়নি।", "Meta missed " + lost + (lost === 1 ? " order (" : " orders (") + Math.round(lost / orders * 100) + "%)."), "is-bad", answer);
          make("p", t("Tagioo পেমেন্ট হওয়া অর্ডার সার্ভার থেকে পাঠায়, তাই এই ফাঁকটা কমে।", "Tagioo sends paid orders from a server, so this gap gets smaller."), "", answer);
          next(links = make("div", "", "bd-next", answer), "#claim-form", t("সেটআপসহ ঠিক করুন", "Fix it for $3, setup is free"), true);
        } else if (lost < 0 && -lost / orders > 0.1) {
          make("b", t("অর্ডারের চেয়ে Purchase বেশি।", "Meta shows more purchases than you have orders."), "is-so", answer);
          make("p", t("ব্রাউজার আর সার্ভার, দুই দিকের হিসাব একসাথে দেখালে এমন হয়। আবার একই অর্ডার দুবার গোনা হলেও হতে পারে।", "This happens when browser and server events are added together, or when one order is counted twice."), "", answer);
          links = make("div", "", "bd-next", answer);
        } else {
          make("b", t("প্রায় মিলে গেছে, ভালো লক্ষণ!", "Almost the same. That's a good sign!"), "is-good", answer);
          make("p", t("এখনই বদলানোর দরকার নেই। মাসের খরচ কমাতে চাইলে দামটা মিলিয়ে দেখুন।", "You don't need to change anything now."), "", answer);
          next(links = make("div", "", "bd-next", answer), "#compare", t("দাম মিলিয়ে দেখুন", "See how Tagioo compares"), true);
        }
        if (whatsapp) next(links, whatsapp, t("WhatsApp‑এ জিজ্ঞেস করুন", "Ask on WhatsApp"));
      });
    };
    var showReport = function (data, host) {
      var known = typeof data.score === "number" && !data.inconclusive, seen = data.destinations || [], counts = data.counts || {};
      var server = seen.some(function (d) { return d.server.status === "confirmed"; });
      var maybe = seen.some(function (d) { return tone(d.server.status) === "is-so"; });
      var total = ["critical", "high", "medium", "low"].reduce(function (sum, key) { return sum + (counts[key] || 0); }, 0);
      var big = (counts.critical || 0) + (counts.high || 0), fine = known && seen.length > 0 && !big;
      var box = make("div", "", "bd-found"), score = make("div", "", "bd-score " + (!known ? "is-so" : data.score >= 75 ? "is-good" : data.score >= 50 ? "is-so" : "is-bad"), box);
      score.style.setProperty("--s", known ? data.score : 0);
      make("b", known ? bangla(data.score) : "?", "", score);
      make("small", t("১০০‑তে", "out of 100"), "", score);
      var side = make("div", "", "", box);
      make("h3", host, "", side);
      if (fine) make("p", total ? t("ভালো খবর, বড় কোনো সমস্যা দেখা যায়নি।", "Good news, we found no big problem.") : t("ভালো খবর, কোনো সমস্যা দেখা যায়নি।", "Good news, we found no problem."), "bd-fine", side);
      make("p", !seen.length ? t("বাইরে থেকে কোনো ট্র্যাকিং দেখা যায়নি।", "We saw no tracking from outside.")
        : server ? t("সার্ভার ট্র্যাকিং চালু আছে।", "Server-side tracking is on.")
        : maybe ? t("সার্ভার ট্র্যাকিং থাকতে পারে, বাইরে থেকে নিশ্চিত হওয়া যায়নি।", "There may be server-side tracking. We can't be sure from outside.")
        : t("সার্ভার ট্র্যাকিং দেখা যায়নি। শুধু ব্রাউজার থেকে হিসাব যাচ্ছে।", "We saw no server-side tracking. Your sales go out from the browser only."), "", side);
      if (!fine || total) make("p", total ? t(bangla(total) + "টা " + (big ? "" : "ছোট ") + "সমস্যা পাওয়া গেছে" + (big ? ", তার মধ্যে " + bangla(big) + "টা বড়।" : "।"),
        "We found " + total + (big ? "" : " small") + (total === 1 ? " problem" : " problems") + (big ? ", " + big + " of them big." : ".")) : known ? t("কোনো সমস্যা পাওয়া যায়নি।", "We found no problems.") : t("সবকিছু পড়া যায়নি, তাই নম্বর দেওয়া হয়নি।", "We couldn't read everything, so there is no score."), "", side);
      if (seen.length) {
        var list = make("ul", "", "bd-seen", side);
        seen.forEach(function (d) { make("li", (NAMES[d.key] || d.name) + ": " + { "is-good": t("সার্ভার", "Server"), "is-bad": t("শুধু ব্রাউজার", "Browser only"), "is-so": t("নিশ্চিত নয়", "Not sure") }[tone(d.server.status)], tone(d.server.status), list); });
      }
      if (seen.some(function (d) { return d.key === "meta" && d.server.status !== "confirmed"; })) make("p", t("Meta CAPI বাইরে থেকে সবসময় দেখা যায় না। Events Manager‑এও মিলিয়ে নিন।", "Meta CAPI can't always be seen from outside. Check Events Manager too."), "", side);
      if (fine) compareOrders(box);
      var more = make("div", "", "bd-next", box);
      if (server) next(more, "#switch", t("Tagioo‑তে আসলে কী বদলায়", "What changes with Tagioo"), !fine);
      else if (!fine) next(more, "#claim-form", t("সেটআপসহ ঠিক করুন", "Fix it for $3, setup is free"), true);
      if (/^[A-Za-z0-9]{12}$/.test(data.shareId || "")) next(more, "/website-tracking-checker/r/" + data.shareId, t("পুরো রিপোর্ট দেখুন (ইংরেজি)", "See the full report"));
      result.replaceChildren(box);
    };
    checkForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (checking) return;
      checking = true;
      var url = checkForm.elements.url.value.trim(), busy = make("p", "", "bd-busy");
      make("i", "", "", busy);
      busy.append(t("আপনার ওয়েবসাইট দেখছি…", "Checking your website…"));
      result.replaceChildren(busy);
      result.hidden = false;
      fetch("/api/public/tracking-checker", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url: url }) })
        .then(function (response) { return response.json().then(function (data) { if (!response.ok) throw new Error(data.error); return data; }); })
        .then(function (data) { showReport(data, new URL(data.url).hostname.replace(/^www\./, "")); })
        .catch(function (error) {
          var match = WRONG.filter(function (item) { return item[0].test(error.message); })[0];
          result.replaceChildren(make("p", match ? match[1] : t("ওয়েবসাইটটা খোলা গেল না। ঠিকানাটা দেখে আবার চেষ্টা করুন।", "We couldn't open the website. Check the address and try again.")));
        })
        .then(function () { checking = false; });
    });
  }

  // WhatsApp stays in reach once the box in the form has left the screen.
  var float = document.querySelector(".bd-float"), ask = document.querySelector(".bd-ask");
  if (float && ask && window.IntersectionObserver) {
    float.classList.add("is-off");
    float.hidden = false;
    new IntersectionObserver(function (entries) {
      // The watched area is everything above the screen.
      float.classList.toggle("is-off", !entries[entries.length - 1].isIntersecting);
    }, { rootMargin: "99999px 0px -100% 0px" }).observe(ask);
  }

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  function count(el) {
    var final = el.textContent, latin = /\d/.test(final), plain = final.replace(/[০-৯]/g, function (d) { return DIGITS.indexOf(d); }).replace(/,/g, "");
    var to = Number(plain), decimals = (plain.split(".")[1] || "").length, start = 0;
    if (!(to > 0)) return;
    // Screen readers get the final number, not every step.
    el.setAttribute("aria-label", final);
    requestAnimationFrame(function tick(now) {
      start = start || now;
      var p = Math.min((now - start) / 1300, 1), value = to * (1 - Math.pow(1 - p, 4));
      el.textContent = p === 1 ? final : value.toLocaleString(BN ? "en-IN" : "en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
      if (p < 1 && !latin) el.textContent = bangla(el.textContent);
      if (p < 1) requestAnimationFrame(tick);
    });
  }

  // The loss in the first picture counts up while the coins fall.
  var loss = document.querySelector(".bd-loss [data-count]");
  if (loss) setTimeout(function () { count(loss); }, 1400);

  // Headings: every word becomes its own span, so words can rise one after another.
  // Bangla letters join up, so nothing is ever split inside a word.
  function words(node, index) {
    [].slice.call(node.childNodes).forEach(function (child) {
      if (child.nodeName === "A") return; // a split link would lose its underline
      if (child.nodeType === 1) { child.style.setProperty("--m", index + 2); index = words(child, index); return; }
      if (child.nodeType !== 3) return;
      var parts = document.createDocumentFragment();
      child.data.split(/(\s+)/).forEach(function (part) {
        if (!part.trim()) { parts.append(part); return; }
        var span = document.createElement("span");
        span.className = "bd-w";
        span.style.setProperty("--i", index++);
        span.textContent = part;
        parts.append(span);
      });
      child.replaceWith(parts);
    });
    return index;
  }
  var heads = [].slice.call(document.querySelectorAll("main .block h2, main .block .card h3"));
  var soft = [].slice.call(document.querySelectorAll("main .block > h2 + p, .bd-capi-top > p, .bd-goes"));

  // The statement: words light up with the scroll, and stay lit.
  var lit = document.querySelector(".bd-lit");
  if (lit && lit.getBoundingClientRect().top > window.innerHeight * .8) {
    words(lit, 0);
    var parts = [].slice.call(lit.querySelectorAll(".bd-w")), done = 0, asked = false;
    parts.forEach(function (part) { part.classList.add("is-dim"); });
    var light = function () {
      asked = false;
      var box = lit.getBoundingClientRect(), high = window.innerHeight;
      var share = (high * .85 - box.top) / (high * .4 + box.height * .5);
      while (done < parts.length && done < share * parts.length) parts[done++].classList.remove("is-dim");
      if (done >= parts.length) window.removeEventListener("scroll", onLight);
    };
    var onLight = function () { if (!asked) { asked = true; requestAnimationFrame(light); } };
    window.addEventListener("scroll", onLight, { passive: true });
  }

  // Meta, Google, … one after another, ending on all of them. Plays each time it comes into view.
  var roll = document.querySelector(".bd-roll");
  if (roll) {
    var stops = roll.getAttribute("data-roll").split("|"), step = 0, timer = 0, face = document.createElement("span");
    var full = document.createElement("span");
    full.className = "bd-sr";
    full.textContent = roll.textContent;
    face.setAttribute("aria-hidden", "true");
    roll.before(full);
    roll.replaceChildren(face);
    roll.classList.add("is-on");
    var turn = function () {
      var next = face.cloneNode();
      next.textContent = stops[step];
      face.replaceWith(next); // a new element restarts the animation
      face = next;
      roll.style.width = Math.ceil(face.offsetWidth) + "px";
      if (++step < stops.length) timer = setTimeout(turn, 1300);
    };
    turn();
    clearTimeout(timer);
    new IntersectionObserver(function (entries) {
      clearTimeout(timer);
      if (entries[entries.length - 1].isIntersecting) { step = 0; turn(); }
    }, { rootMargin: "0px 0px -15% 0px" }).observe(roll);
  }

  var rise = [].slice.call(document.querySelectorAll(".block .grid > *, .bd-duel > *, .bd-grow > *, .block > .card"));
  var run = [].slice.call(document.querySelectorAll("[data-run]"));
  var watch = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      var el = entry.target;
      watch.unobserve(el);
      el.classList.remove("bd-hold");
      if (el.hasAttribute("data-run")) [].forEach.call(el.querySelectorAll("[data-count]"), count);
    });
  }, { rootMargin: "0px 0px -12% 0px" });
  rise.concat(heads, soft, run.filter(function (el) { return rise.indexOf(el) < 0; })).forEach(function (el) {
    // Only what is still below the screen waits; nothing already visible disappears.
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    if (heads.indexOf(el) > -1) {
      words(el, 0);
      el.classList.add("bd-text");
    } else if (soft.indexOf(el) > -1) {
      if (!el.querySelector(".bd-roll")) words(el, 0);
      el.classList.add(el.querySelector(".bd-roll") ? "bd-rise" : "bd-soft");
    } else if (rise.indexOf(el) > -1) {
      el.classList.add("bd-rise");
      el.style.setProperty("--d", [].indexOf.call(el.parentNode.children, el) % 3);
    }
    el.classList.add("bd-hold");
    watch.observe(el);
  });
})();
