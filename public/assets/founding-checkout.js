// /founding: explainer video, inline signup, Paddle checkout on the same page and the
// confirmation card. On the Bangla page (founding-bd.html, #bdOffer) people pay one month (৳499) or two together
// (৳1,699, with setup) on the EPS page. Also loaded by /founding/booked for its tracking.
//
// Every funnel event gets one UUID. The same ID goes to window.dataLayer (GTM sends the
// Meta Pixel copy) and to the server (Conversions API copy), so Meta counts one event.
// Customer details never go into the dataLayer: the GTM container forwards every push
// to GA4. The server adds the hashed email, user ID, _fbp and _fbc to its own copy.
(function () {
  var PAGE = document.body.getAttribute("data-founding-page") || "/founding";
  var BD = Boolean(document.getElementById("bdOffer"));
  var CURRENCY = BD ? "BDT" : "USD";
  function twoMonths() { return BD && (document.querySelector("input[name='billingCycle']:checked") || {}).value === "bimonthly"; }
  function dueNow() { return !BD ? 3 : twoMonths() ? 1699 : 499; }
  var dl = window.dataLayer = window.dataLayer || [];
  // What the visitor reads, in Bangla for founding-bd.html. Server messages go through say() too.
  var BANGLA = {
    "Continue with Shopify": "Shopify দিয়ে শুরু করুন",
    "Show": "দেখুন", "Hide": "লুকান", "Sign in": "লগ ইন করুন", "Continue": "এগিয়ে যান",
    "Enter a valid email address.": "ইমেইলটা ঠিকমতো লিখুন।",
    "Enter a valid Bangladesh mobile number.": "মোবাইল নম্বরটা ঠিকমতো লিখুন, যেমন 01712345678।",
    "Use a password with at least 8 characters.": "পাসওয়ার্ডে কমপক্ষে ৮টা অক্ষর দিন।",
    "Pick a plan first.": "আগে একটা প্ল্যান বেছে নিন।",
    "Pick what your store runs on.": "আপনার ওয়েবসাইট কী দিয়ে বানানো, সেটা বেছে নিন।",
    "Creating your account…": "অ্যাকাউন্ট খুলছি…",
    "Opening secure checkout…": "পেমেন্ট পেজ খুলছে…",
    "Something went wrong. Please try again.": "একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।",
    "We couldn't reach Tagioo. Check your connection and try again.": "কানেক্ট হচ্ছে না। ইন্টারনেট ঠিক আছে কি না দেখে আবার চেষ্টা করুন।",
    "You were signed out.": "আপনি লগ আউট হয়ে গেছেন।",
    "Sign in to finish": "লগ ইন করে শেষ করুন",
    "Open my account": "আমার অ্যাকাউন্ট খুলুন",
    "The payment page didn't open. Please try again.": "পেমেন্ট পেজ খোলেনি। আবার চেষ্টা করুন।",
    "We couldn't reach the payment page. Nothing was charged. Please try again.": "পেমেন্ট পেজ খোলেনি। কোনো টাকা কাটেনি। আবার চেষ্টা করুন।",
    "Set up my tracking": "ট্র্যাকিং সেটআপ করুন",
    "You already have a Tagioo account with this email.": "এই ইমেইল দিয়ে আগেই একটা Tagioo অ্যাকাউন্ট খোলা আছে।",
    "Too many attempts. Please try again in an hour, or message us.": "অনেকবার চেষ্টা করা হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন, বা আমাদের মেসেজ দিন।",
    "Too many attempts. Please try again later.": "অনেকবার চেষ্টা করা হয়েছে। একটু পরে আবার চেষ্টা করুন।",
    "Check your details and try again.": "যা লিখেছেন একবার দেখে আবার চেষ্টা করুন।",
    "The payment page could not be opened. Nothing was charged. Please try again in a minute.": "পেমেন্ট পেজ খোলা যায়নি। কোনো টাকা কাটেনি। এক মিনিট পর আবার চেষ্টা করুন।",
    "Billing is temporarily unavailable. Please try again.": "এই মুহূর্তে পেমেন্ট নেওয়া যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।",
    "Your plan is managed in the Tagioo app in Shopify admin.": "এই অ্যাকাউন্টের টাকা Shopify বিলের সাথে যায়, তাই এখানে পেমেন্ট করা যাবে না।",
    "Signing out…": "লগ আউট হচ্ছে…",
    "Use another email": "অন্য ইমেইল ব্যবহার করুন",
    "Your store came from the Tagioo Shopify app, so your plan is billed by Shopify.": "আপনি Tagioo-র Shopify অ্যাপ থেকে এসেছেন, তাই টাকা যাবে Shopify বিলের সাথে।"
  };
  function say(text) { return BD && BANGLA[text] || text; }
  var emailHash = "";
  function $(id) { return document.getElementById(id); }

  // ── Storage: private windows can block it, the page must still work ──
  function load(store, key) { try { return JSON.parse(window[store].getItem(key) || "null"); } catch (_) { return null; } }
  function save(store, key, value) { try { if (value === null) window[store].removeItem(key); else window[store].setItem(key, JSON.stringify(value)); } catch (_) {} }

  // ── Events ────────────────────────────────────────────
  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, function (c) {
      return (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16);
    });
  }
  function push(payload) {
    if (window.tagiooInternal) return;
    dl.push(payload);
  }
  function post(url, body) {
    return fetch(url, { method: "POST", credentials: "same-origin", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }
  // name: Meta event. event: dataLayer event. The founding_* names are new on purpose:
  // GA4-style names such as view_item would make the server container send Meta a
  // second copy without the shared ID.
  var DATALAYER = { PageView: "founding_page_view", ViewContent: "founding_view_content", Contact: "founding_contact", Schedule: "founding_schedule" };
  function track(name, extra, id) {
    id = id || uuid();
    if (window.tagiooInternal) return id;
    if (DATALAYER[name]) push(Object.assign({ event: DATALAYER[name], event_id: id }, extra));
    post("/api/public/founding/event", { event: name, event_id: id, page: PAGE, em: emailHash }).catch(function () {});
    return id;
  }
  // tagioo_capi_direct tells the server container that Tagioo's backend already sends
  // the Conversions API copy; it is cleared so it can't stick to later events.
  function pushCommerce(event, id, plan, direct, transactionId) {
    push({ ecommerce: null });
    var ecommerce = { currency: CURRENCY, value: dueNow(), items: [{ item_id: plan, item_name: "Tagioo " + plan, price: dueNow(), quantity: 1 }] };
    if (transactionId) ecommerce.transaction_id = transactionId;
    var payload = { event: event, event_id: id, plan: plan, content_name: plan, ecommerce: ecommerce };
    if (direct) payload.tagioo_capi_direct = "1";
    push(payload);
    push({ tagioo_capi_direct: undefined });
  }
  function hashEmail(value) {
    value = String(value || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) || !window.crypto || !crypto.subtle) return Promise.resolve("");
    return crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)).then(function (buffer) {
      emailHash = [].map.call(new Uint8Array(buffer), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      return emailHash;
    }).catch(function () { return ""; });
  }

  track("PageView", { page: PAGE }, (window.__tagiooPageEventId || {}).v);

  // One Schedule per booking: a click on the booking button counts, and Calendly's
  // redirect to /founding/booked counts only when no click came first.
  function trackSchedule() {
    var last = load("localStorage", "tagioo-schedule");
    if (last && Date.now() - last.at < 48 * 3600000) return;
    save("localStorage", "tagioo-schedule", { at: Date.now() });
    track("Schedule", { content_name: "Founding Offer" });
  }
  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("[data-track]");
    if (!link) return;
    if (link.getAttribute("data-track") === "Schedule") trackSchedule();
    else track("Contact", { content_name: "Founding Offer" });
  });

  if (PAGE === "/founding/booked") {
    hashEmail(window.tagiooBookedEmail).then(trackSchedule);
    return;
  }

  // ── ViewContent: first video play or half the page scrolled ──
  var viewed = false;
  function viewContent(trigger) {
    if (viewed) return;
    viewed = true;
    window.removeEventListener("scroll", onScroll);
    track("ViewContent", { content_name: "Founding Offer", trigger: trigger });
  }
  function onScroll() {
    var room = document.documentElement.scrollHeight - window.innerHeight;
    if (room > 0 && window.scrollY / room >= 0.5) viewContent("scroll_50");
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  function videoPlayed(box, provider) {
    var key = box.getAttribute("data-video");
    if (box.getAttribute("data-played")) return;
    box.setAttribute("data-played", "1");
    push({ event: "founding_video_play", event_id: uuid(), video_name: key, video_provider: provider });
    if (key === "explainer") viewContent("video_play");
  }
  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("[data-youtube]");
    if (!link || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    var box = link.parentNode, frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + link.getAttribute("data-youtube") + "?autoplay=1&rel=0&playsinline=1";
    frame.title = link.getAttribute("aria-label");
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    frame.allowFullscreen = true;
    link.replaceWith(frame);
    videoPlayed(box, "youtube");
  });
  // A few silent seconds behind the play button. They load only after the page is done, so they
  // never slow it down, and the full video still waits for a tap.
  function glimpse(box, video) {
    var src = box.getAttribute("data-glimpse"), net = navigator.connection || {};
    if (!src || net.saveData || /2g|3g/.test(net.effectiveType || "")) return;
    if (!window.IntersectionObserver || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var clip = null, loops = 0, seen;
    function stop() {
      seen.disconnect();
      video.removeEventListener("play", stop);
      if (clip) clip.remove();
      clip = null;
    }
    function add() {
      clip = document.createElement("video");
      clip.className = "fo-glimpse";
      clip.muted = clip.playsInline = true;
      clip.setAttribute("muted", "");
      clip.setAttribute("playsinline", "");
      clip.setAttribute("aria-hidden", "true");
      clip.tabIndex = -1;
      clip.src = src;
      clip.addEventListener("playing", function () { clip.classList.add("is-on"); }, { once: true });
      clip.addEventListener("ended", function () { if (++loops < 4) clip.play().catch(stop); else stop(); });
      clip.addEventListener("error", stop);
      video.after(clip);
    }
    function start() {
      if (box.getAttribute("data-played")) return;
      seen = new IntersectionObserver(function (entries) {
        if (!entries[entries.length - 1].isIntersecting) { if (clip) clip.pause(); return; }
        if (!clip) add();
        // Phones in low power mode refuse to play it: the picture stays.
        clip.play().catch(function (error) { if (error.name === "NotAllowedError" && clip) stop(); });
      }, { threshold: 0.4 });
      video.addEventListener("play", stop);
      seen.observe(box);
    }
    function idle() { (window.requestIdleCallback || setTimeout)(start, window.requestIdleCallback ? { timeout: 2000 } : 300); }
    if (document.readyState === "complete") idle(); else window.addEventListener("load", idle, { once: true });
  }
  [].forEach.call(document.querySelectorAll(".fo-video video"), function (video) {
    var cover = video.parentNode.querySelector("[data-play]");
    // The player's own bar would cover the picture, so it appears with the first play.
    if (cover) {
      video.controls = false;
      cover.addEventListener("click", function () { video.play(); video.focus(); });
      glimpse(video.parentNode, video);
    }
    video.addEventListener("play", function () {
      if (cover) cover.hidden = true;
      video.controls = true;
      videoPlayed(video.parentNode, "file");
    });
  });

  // ── Form ──────────────────────────────────────────────
  var card = $("claim-form"), form = $("claimForm"), submit = $("claimSubmit"), errorBox = $("claimError");
  var email = $("claimEmail"), phone = $("claimPhone"), password = $("claimPassword");
  var store = $("claimStore"); // not on the Bangla page; the phone is optional outside it
  var account = null;   // { email, plan, platform, paid } once the account exists
  var busy = false;

  function choice(name) { return (form.querySelector("input[name='" + name + "']:checked") || {}).value || ""; }
  function pick(name, value) {
    var input = value && form.querySelector("input[name='" + name + "'][value='" + value + "']");
    if (input) input.checked = true;
  }
  // 01712345678, with or without 88 / +880, spaces, dashes or Bangla digits. The server checks it again.
  function mobile(value) {
    return /^(\+?88)?01[3-9]\d{8}$/.test(value.replace(/[০-৯]/g, function (d) { return "০১২৩৪৫৬৭৮৯".indexOf(d); }).replace(/[\s().-]/g, ""));
  }
  function storeOk(value) { return /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}([\/?#:]\S*)?$/i.test(value.trim()); }
  function syncPlan() {
    var input = form.querySelector("input[name='plan']:checked");
    showTax();
    if (!input) return; // nothing picked yet: the page's own "$30 to $100" stays
    var monthly = tax && tax.rupees ? tax.monthly[input.value] : "$" + input.getAttribute("data-monthly");
    [].forEach.call(form.querySelectorAll("[data-plan-monthly]"), function (el) { el.textContent = monthly; });
  }
  // A Shopify store in Bangladesh pays Shopify's price in the Shopify app, not taka here.
  function viaShopify() { return BD && !account && choice("storePlatform") === "shopify"; }
  function syncPlatform() {
    document.documentElement.setAttribute("data-mode", choice("storePlatform"));
    if (!BD) return;
    card.setAttribute("data-pay", viaShopify() ? "shopify" : "eps");
    $("claimShopify").hidden = !viaShopify();
    showError("");
    setBusy("");
  }
  function label() {
    if (viaShopify()) return say("Continue with Shopify");
    if (BD) return (account ? "" : "অ্যাকাউন্ট খুলে ") + (twoMonths() ? "৳১,৬৯৯" : "৳৪৯৯") + " পেমেন্ট করুন";
    var due = tax && tax.today || "$3";
    return account ? "Pay " + due + " for my first month" : "Create account & pay " + due;
  }
  // tax: what Paddle will really charge this visitor, { today: "$3.45", monthly: { Pro: "$57.50" } }.
  // rupees: Paddle charges India in rupees, so the whole offer is shown in rupees.
  // Until it is known, or when it can't be read, the page keeps its general tax note.
  var tax = null;
  function showTax() {
    if (!tax) return;
    var plan = choice("plan");
    if (tax.rupees) { $("claimTax").textContent = (tax.added ? "GST included. " : "") + "Pay with " + (tax.upi ? "UPI, Visa or Mastercard." : "Visa or Mastercard."); return; }
    $("claimTax").textContent = tax.added
      ? "With tax in your country: " + tax.today + " today" + (plan ? ", then " + tax.monthly[plan] + "/mo." : ".")
      : "No extra tax in your country.";
  }
  // ₹298.99 is shown as ₹299: the percentage discount can't hit the whole rupee.
  function rupees(text) {
    var amount = Number(text.replace(/[^\d.]/g, "")), whole = Math.ceil(amount);
    return whole - amount < 0.1 ? "₹" + whole.toLocaleString("en-IN") : text;
  }
  // The page's other dollar amounts. Stape charges dollars: rounded at ₹94. The rest are
  // example numbers (founding.js has the ones in the moving diagram).
  var IN_RUPEES = { "1,100": "₹1,03,000", 20: "₹1,900", 17: "₹1,600", 49: "₹1,500", "1,000": "₹10,000", "3,000": "₹30,000", "6,100": "₹61,000", "9,100": "₹91,000" };
  // Every price on the page.
  function showRupees() {
    var prices = { 3: tax.today, 30: tax.monthly.Starter, 50: tax.monthly.Pro, 100: tax.monthly.Enterprise };
    Object.keys(IN_RUPEES).forEach(function (usd) { prices[usd] = IN_RUPEES[usd]; });
    // The two big totals: the "$" and the counting number are separate there.
    var two = Number(tax.today.replace(/[^\d.]/g, "")) + Number(tax.monthly.Starter.replace(/[^\d.]/g, ""));
    [].forEach.call(document.querySelectorAll("#compare .bd-duel-row b"), function (box, index) {
      var number = document.createElement("i"); // a new one, in case the old one is counting now
      number.setAttribute("data-count", "");
      number.textContent = index ? Math.round(two).toLocaleString("en-IN") : "1,07,000";
      box.replaceChild(number, box.querySelector("i"));
      box.firstChild.nodeValue = "₹";
    });
    document.documentElement.setAttribute("data-rupees", "");
    document.dispatchEvent(new Event("tagioo:rupees"));
    form.setAttribute("data-rupees", ""); // longer prices: smaller text in the plan boxes
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), node;
    while ((node = walker.nextNode())) {
      if (node.parentNode.closest("#claimSubmit, script, style")) continue;
      var text = node.nodeValue.replace(/\$(\d+(?:,\d{3})*)/g, function (all, usd) { return prices[usd] || all; })
        .replace("plus tax where it applies", "GST included").replace("Tax is added where it applies.", "GST is included.")
        .replace("Stape prices are from their website,", "Stape charges in dollars ($1,100 for setup, $20 a month); rupee amounts are rounded. Prices are from their website,");
      if (text !== node.nodeValue) node.nodeValue = text;
    }
  }
  function setBusy(text) {
    busy = Boolean(text);
    submit.disabled = busy;
    submit.textContent = text ? say(text) : label();
  }
  // input: the field that is wrong. The message goes under it, because on a phone the
  // keyboard covers the space above the button.
  function showError(text, link, linkText, input) {
    if (input) (input.closest(".fo-field") || input.closest("fieldset")).appendChild(errorBox);
    else submit.parentNode.insertBefore(errorBox, submit);
    errorBox.textContent = say(text || "");
    if (text && link) {
      var a = document.createElement("a");
      a.href = link;
      a.textContent = say(linkText);
      errorBox.appendChild(document.createTextNode(" "));
      errorBox.appendChild(a);
    }
    errorBox.hidden = !text;
  }

  var params = new URLSearchParams(location.search);
  pick("plan", ["Starter", "Pro", "Enterprise"].filter(function (p) { return p.toLowerCase() === String(params.get("plan")).toLowerCase(); })[0]);
  pick("storePlatform", ["shopify", "woocommerce"].filter(function (p) { return p === String(params.get("platform")).toLowerCase(); })[0] || (BD ? "woocommerce" : ""));
  syncPlan();
  syncPlatform();
  form.addEventListener("change", function (event) {
    if (event.target.name === "plan") syncPlan();
    if (event.target.name === "storePlatform") syncPlatform();
    if (event.target.name === "billingCycle" && !busy) setBusy(""); // new amount on the button
  });
  form.addEventListener("focusin", function () { if (!BD) loadPaddle().catch(function () {}); }, { once: true });
  email.addEventListener("change", function () { hashEmail(email.value); });
  $("claimShow").addEventListener("click", function () {
    var show = password.type === "password";
    password.type = show ? "text" : "password";
    this.textContent = say(show ? "Hide" : "Show");
    this.setAttribute("aria-pressed", String(show));
  });
  // Buttons that jump to the form put the cursor in it, except on phones, where the
  // keyboard would cover the plans.
  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest("a[href='#claim-form']");
    if (!link || account || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    setTimeout(function () { email.focus({ preventScroll: true }); }, 600);
  });

  // The account exists: hide the fields, keep the plans, leave one thing to do.
  function showPayStep() {
    card.setAttribute("data-state", "pay");
    $("claimFields").hidden = true;
    $("claimAccount").hidden = false;
    var who = account.email ? " (" + account.email + ")" : "";
    $("claimAccount").textContent = BD ? "আপনার অ্যাকাউন্ট রেডি" + who + "। এবার পেমেন্ট করলেই চালু হয়ে যাবে। "
      : "Your account is ready" + who + ". One step left: pay to start your first month. ";
    var other = document.createElement("button");
    other.type = "button";
    other.className = "fo-link";
    other.textContent = say("Use another email");
    other.addEventListener("click", function () { if (!busy) signOut(function () { email.value = ""; email.focus(); }); });
    $("claimAccount").appendChild(other);
    setBusy("");
  }
  function paying() { return Boolean(account) && card.getAttribute("data-state") === "pay"; }
  function showFields() {
    account = null;
    save("localStorage", "tagioo-founding", null);
    card.setAttribute("data-state", "signup");
    $("claimFields").hidden = false;
    $("claimAccount").hidden = true;
  }
  function signOut(then) {
    closeChoice();
    showError("");
    showFix("");
    setBusy("Signing out…");
    // The answer is a redirect to the login page. Only its cookie matters here.
    fetch("/logout", { credentials: "same-origin", redirect: "manual", cache: "no-store" }).then(function () {
      showFields();
      setBusy("");
      then();
    }).catch(function () {
      setBusy("");
      showError("We couldn't reach Tagioo. Check your connection and try again.");
    });
  }

  // This browser is signed in as one account and the visitor gave another email. Nothing is
  // charged until they say which account it is for.
  var choiceBox = null;
  function closeChoice() {
    if (choiceBox) choiceBox.remove();
    choiceBox = null;
    submit.hidden = false;
  }
  function askAccount(current, wanted) {
    closeChoice();
    setBusy("");
    choiceBox = document.createElement("div");
    choiceBox.className = "fo-fix fo-choice";
    choiceBox.setAttribute("role", "alertdialog");
    choiceBox.setAttribute("aria-labelledby", "claimChoiceTitle");
    choiceBox.tabIndex = -1;
    function add(tag, text, className) {
      var el = document.createElement(tag);
      el.textContent = text;
      if (className) el.className = className;
      if (tag === "button") el.type = "button";
      choiceBox.appendChild(el);
      return el;
    }
    add("b", BD ? "আপনি এখন " + current.email + " দিয়ে লগ ইন করা আছেন" : "You're signed in as " + current.email).id = "claimChoiceTitle";
    add("p", current.shopify
      ? (BD ? "ওই অ্যাকাউন্টের টাকা Shopify বিলের সাথে যায়, তাই এখানে পেমেন্ট করা যাবে না।" : "Shopify bills that account, so it can't be paid for here.")
      : (BD ? "আপনি লিখেছেন " + wanted + "। কোন অ্যাকাউন্টের জন্য পেমেন্ট করবেন?" : "You entered " + wanted + ". Which account are you paying for?"));
    add("button", BD ? "লগ আউট করে " + wanted + " ব্যবহার করুন" : "Sign out and use " + wanted, "btn btn-fill").addEventListener("click", function () {
      // Typed in the form: go on and create it. An account made earlier has to sign in again.
      signOut(function () {
        email.value = wanted;
        if (password.value) submit.click();
        else showError("You were signed out.", "/login", "Sign in to finish");
      });
    });
    if (current.shopify) {
      var open = add("a", say("Open my account"), "fo-choice-other");
      open.href = "/";
    } else {
      add("button", BD ? current.email + " দিয়েই এগিয়ে যান" : "Continue as " + current.email, "fo-choice-other").addEventListener("click", function () {
        closeChoice();
        account = { email: current.email, plan: choice("plan"), platform: "", paid: false };
        password.value = "";
        resume(true);
      });
    }
    submit.parentNode.insertBefore(choiceBox, submit);
    submit.hidden = true;
    choiceBox.focus({ preventScroll: true });
    choiceBox.scrollIntoView({ block: "center" });
  }
  // Another email or website type: the question no longer fits.
  $("claimFields").addEventListener("input", closeChoice);

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (busy || choiceBox) return;
    showError("");
    showFix("");
    // Only the pay step belongs to an account already. While the fields show, they decide.
    if (paying()) { resume(true); return; }
    if (viaShopify()) { window.location.href = "/shopify"; return; }
    var digits = phone ? phone.value.replace(/\D/g, "") : "";
    var bad = !choice("plan") ? [form.querySelector("input[name='plan']"), "Pick a plan first."]
      : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()) ? [email, "Enter a valid email address."]
      : BD && !mobile(phone.value) ? [phone, "Enter a valid Bangladesh mobile number."]
      : password.value.length < 8 ? [password, "Use a password with at least 8 characters."]
      : !choice("storePlatform") ? [form.querySelector("input[name='storePlatform']"), "Pick what your store runs on."]
      : store && !storeOk(store.value) ? [store, "Enter your store's web address, like yourstore.com."]
      : !BD && digits && (digits.length < 8 || digits.length > 15) ? [phone, "Check your WhatsApp number, or leave it empty."] : null;
    [email, phone, password, store].forEach(function (input) { if (input) input.setAttribute("aria-invalid", String(Boolean(bad) && bad[0] === input)); });
    if (bad) { showError(bad[1], "", "", bad[0]); bad[0].focus(); return; }

    var plan = choice("plan"), platform = choice("storePlatform");
    setBusy("Creating your account…");
    if (!BD) loadPaddle().catch(function () {});
    hashEmail(email.value);
    post("/api/public/founding/signup", { email: email.value.trim(), phone: phone ? phone.value : "", store: store ? store.value.trim() : "", password: password.value, plan: plan, cycle: choice("billingCycle"), platform: platform, event_id: uuid(), company: $("claimCompany").value })
      .then(function (response) { return response.json().then(function (data) { return { status: response.status, data: data }; }); })
      .then(function (result) {
        var data = result.data;
        if (result.status !== 201) {
          if (data.code === "signed_in") {
            var typed = email.value.trim().toLowerCase();
            if (data.email !== typed) { askAccount(data, typed); return; }
            account = { email: data.email, plan: plan, platform: platform, paid: false };
            resume(true);
            return;
          }
          setBusy("");
          showError(data.error || "Something went wrong. Please try again.", data.url, data.code === "account_exists" ? "Sign in" : "Continue");
          return;
        }
        account = { email: email.value.trim(), plan: plan, platform: platform, paid: false };
        password.value = "";
        save("localStorage", "tagioo-founding", account);
        // The server sent CompleteRegistration to Meta under this ID.
        var signup = { event: "sign_up", event_id: data.eventId, plan: plan };
        if (data.capiDirect) signup.tagioo_capi_direct = "1";
        push(signup);
        push({ tagioo_capi_direct: undefined });
        showPayStep();
        openCheckout(data);
      })
      .catch(function () {
        setBusy("");
        showError("We couldn't reach Tagioo. Check your connection and try again.");
      });
  });

  // Fresh checkout details for an account that exists. open: show Paddle right away.
  function resume(open) {
    var plan = choice("plan");
    if (open) setBusy("Opening secure checkout…");
    return post("/api/public/founding/checkout", open ? { plan: plan, cycle: choice("billingCycle"), email: account.email } : {})
      .then(function (response) { return response.json().then(function (data) { return { status: response.status, data: data }; }); })
      .then(function (result) {
        var data = result.data;
        if (!open && busy) return; // the visitor already sent the form
        if (result.status === 401) {
          var had = account && account.email;
          showFields();
          setBusy("");
          if (open) showError("You were signed out.", "/login", "Sign in to finish");
          else if (had) email.value = had;
          return;
        }
        if (result.status !== 200) {
          // Signed in to another account since the page showed this one.
          if (open && data.code === "signed_in") { askAccount(data, account.email); return; }
          // The form is still open: the next try reads what is typed in it.
          if (!paying()) account = null;
          setBusy("");
          if (open) showError(data.error || "Something went wrong. Please try again.", data.url, "Open my account");
          return;
        }
        account = { email: data.email || (account && account.email) || "", plan: data.active ? data.plan : plan, platform: data.platform || (account && account.platform) || "", paid: Boolean(data.active), setup: data.setup };
        save("localStorage", "tagioo-founding", account);
        pick("storePlatform", account.platform);
        syncPlatform();
        if (data.active) { showDone(true); return; }
        if (!open && data.checkout) { pick("plan", data.checkout.plan); syncPlan(); }
        if (!open && data.eps) pick("billingCycle", data.cycle);
        showPayStep();
        if (open) openCheckout(data);
      })
      .catch(function () {
        if (!open && busy) return;
        if (!paying()) account = null;
        setBusy("");
        if (open) showError("We couldn't reach Tagioo. Check your connection and try again.");
      });
  }

  // What to do after the payment window closed without a payment. Also tells the server,
  // which shows it to the owner and emails the customer once after a refusal.
  function showFix(title, text) {
    var box = $("claimFix");
    if (!box) return;
    box.textContent = "";
    box.hidden = !title;
    if (!title) return;
    var head = document.createElement("b"), body = document.createElement("p"), wa = document.querySelector("a.fo-wa[href]");
    head.textContent = title;
    body.textContent = text;
    box.appendChild(head);
    box.appendChild(body);
    if (wa) {
      var link = document.createElement("a");
      link.href = wa.href;
      link.target = "_blank";
      link.rel = "noopener";
      link.setAttribute("data-track", "Contact");
      link.textContent = "Message me on WhatsApp, I'll help you";
      box.appendChild(link);
    }
    box.scrollIntoView({ block: "center" });
  }
  function reportProblem(kind, event) {
    var paid = event && event.data && event.data.payment && event.data.payment.method_details;
    post("/api/public/founding/payment-problem", { kind: kind, method: paid && paid.type || "" }).catch(function () {});
  }

  // ── Paddle ────────────────────────────────────────────
  var paddleScript = null, paddleReady = false, current = null, completed = false, refused = false;
  function loadPaddle() {
    if (!paddleScript) {
      paddleScript = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
        script.async = true;
        script.onload = function () { if (window.Paddle) resolve(); else reject(new Error("Paddle missing")); };
        script.onerror = function () { paddleScript = null; script.remove(); reject(new Error("Paddle blocked")); };
        document.head.appendChild(script);
      });
    }
    return paddleScript;
  }

  function startPaddle(c) {
    if (paddleReady) return;
    if (c.env === "sandbox" && Paddle.Environment) Paddle.Environment.set("sandbox");
    Paddle.Initialize({ token: c.clientToken, eventCallback: onPaddle });
    paddleReady = true;
  }

  // Asks Paddle for the price with the visitor's own tax, so the payment window shows no
  // surprise. Runs after the page has loaded; any failure keeps the general tax note.
  function readTax() {
    fetch("/api/public/founding/price").then(function (response) { return response.json(); }).then(function (price) {
      if (!price.plans) return;
      return loadPaddle().then(function () {
        startPaddle(price);
        var names = Object.keys(price.plans);
        function ask(plans, discountId) {
          var request = { items: plans.map(function (name) { return { priceId: price.plans[name].priceId, quantity: 1 }; }) };
          if (discountId) request.discountId = discountId;
          return Paddle.PricePreview(request).then(function (result) { return result.data; });
        }
        return Promise.all([ask(names), ask(names.slice(0, 1), price.plans[names[0]].discountId)]).then(function (data) {
          var first = data[1].details.lineItems[0];
          // The page speaks in dollars, or in rupees for India. Other money would only confuse.
          var currency = data[0].currencyCode;
          if ((currency !== "USD" && currency !== "INR") || data[1].currencyCode !== currency) return;
          var monthly = {};
          names.forEach(function (name) {
            var line = data[0].details.lineItems.filter(function (item) { return item.price.id === price.plans[name].priceId; })[0];
            monthly[name] = currency === "INR" ? rupees(line.formattedTotals.total) : line.formattedTotals.total;
          });
          tax = { added: Number(first.totals.total) > Number(first.totals.subtotal) - Number(first.totals.discount), today: currency === "INR" ? rupees(first.formattedTotals.total) : first.formattedTotals.total.replace(/\.00$/, ""), monthly: monthly,
            rupees: currency === "INR", upi: (data[1].availablePaymentMethods || []).indexOf("upi") !== -1 };
          if (tax.rupees) showRupees();
          syncPlan();
          if (!busy) setBusy("");
        });
      });
    }).catch(function () {});
  }

  // Bangladesh: Tagioo opens an EPS payment and the visitor leaves for the EPS page. The
  // plan and the purchase event are handled on the server once EPS confirms the money.
  function openEps(data) {
    // ৳499 isn't available for this account: /checkout states the price that is.
    if (!data.eps) { window.location.href = "/checkout"; return; }
    setBusy("Opening secure checkout…");
    var plan = choice("plan"), key = "tagioo-ic:eps:" + (data.userId || "") + ":" + plan + ":" + dueNow();
    if (!load("sessionStorage", key)) {
      save("sessionStorage", key, 1);
      pushCommerce("begin_checkout", track("InitiateCheckout"), plan, data.capiDirect);
    }
    post("/api/customer/eps-checkout", { kind: "plan" })
      .then(function (response) { return response.json(); })
      .then(function (result) {
        if (result.redirectUrl) { window.location.href = result.redirectUrl; return; }
        setBusy("");
        showError((result.errors || ["The payment page didn't open. Please try again."]).join(" "));
      })
      .catch(function () {
        setBusy("");
        showError("We couldn't reach the payment page. Nothing was charged. Please try again.");
      });
  }

  function openCheckout(data) {
    if (BD) { openEps(data); return; }
    // $3 isn't available for this account: /checkout states the price that is.
    if (!data.checkout) { window.location.href = "/checkout"; return; }
    current = { checkout: data.checkout, direct: data.capiDirect };
    setBusy("Opening secure checkout…");
    loadPaddle().then(function () {
      var c = current.checkout;
      refused = false;
      startPaddle(c);
      Paddle.Checkout.open({
        items: [{ priceId: c.priceId, quantity: 1 }],
        discountId: c.discountId,
        customer: { email: account.email },
        settings: { displayMode: "overlay", allowDiscountRemoval: false },
        customData: { tenantId: c.tenantId, planName: c.plan, invoiceNo: c.invoiceNo }
      });
    }).catch(function () {
      setBusy("");
      showError("The payment window didn't load. An ad blocker may be stopping it.", "/checkout", "Open the checkout page");
    });
  }

  function onPaddle(event) {
    var c = current && current.checkout;
    if (!event || !c || completed) return;
    if (event.name === "checkout.loaded") {
      setBusy("");
      var key = "tagioo-ic:" + c.invoiceNo + ":" + c.plan;
      if (load("sessionStorage", key)) return;
      save("sessionStorage", key, 1);
      pushCommerce("begin_checkout", track("InitiateCheckout"), c.plan, current.direct);
    }
    if (event.name === "checkout.payment.failed") { refused = true; reportProblem("failed", event); }
    if (event.name === "checkout.closed") {
      setBusy("");
      reportProblem("closed");
      var ways = tax && tax.upi ? "UPI, Visa or Mastercard" : tax && tax.rupees ? "a Visa or Mastercard" : "";
      if (refused && ways) showFix("Your payment didn't go through", "You were not charged. Your bank refused it. Try " + (tax.upi ? "UPI, or another card." : "another card."));
      else if (ways) showFix("Your account is saved", "You can pay here any time with " + ways + ". Was something not clear?");
      else if (refused) showFix("Your payment didn't go through", "You were not charged. Your bank or PayPal refused it. Try a Visa or Mastercard, or another card.");
      else showFix("Your account is saved", "You can pay here any time with a Visa, Mastercard or PayPal. Was something not clear?");
    }
    if (event.name === "checkout.completed") {
      completed = true;
      // The signed Paddle webhook sends the server copy under the same transaction ID.
      var transactionId = String((event.data && event.data.transaction_id) || "");
      if (transactionId) pushCommerce("purchase", transactionId, c.plan, current.direct, transactionId);
      account.plan = c.plan;
      account.paid = true;
      save("localStorage", "tagioo-founding", account);
      // Tells /checkout that this invoice is paid, in case the dashboard is opened
      // before the webhook lands.
      try { sessionStorage.setItem("tagioo-paddle-paid:" + c.invoiceNo, "1"); } catch (_) {}
      showDone(false);
      setTimeout(function () { try { Paddle.Checkout.close(); } catch (_) {} $("claimDoneTitle").focus({ preventScroll: true }); card.scrollIntoView({ block: "center" }); }, 1500);
    }
  }

  // ── Confirmation ──────────────────────────────────────
  function showDone(active) {
    card.setAttribute("data-state", "done");
    $("claimMain").hidden = true;
    $("claimDone").hidden = false;
    card.setAttribute("aria-labelledby", "claimDoneTitle");
    $("claimDone").querySelector("[data-done-plan]").textContent = account.plan;
    // One month: the customer follows the guide. Two months: the setup call is included.
    if (BD) card.setAttribute("data-setup", account.setup ? "call" : "guide");
    [].forEach.call(document.querySelectorAll("a[href='#claim-form']"), function (link) { link.textContent = say("Set up my tracking"); });
    if (!active) waitForPlan(Date.now());
  }
  function waitForPlan(started) {
    var status = $("claimStatus");
    status.hidden = false;
    status.textContent = "Turning on your plan. This usually takes a few seconds.";
    (function poll() {
      fetch("/api/customer/payment-status", { credentials: "same-origin" })
        .then(function (response) { return response.ok ? response.json() : {}; })
        .catch(function () { return {}; })
        .then(function (result) {
          if (result.active) { status.textContent = "Your plan is active."; return; }
          // Banks can take up to 10 minutes to confirm a UPI payment, so keep looking.
          var waited = Date.now() - started, slow = waited > 60000;
          if (waited > 900000) {
            status.textContent = "Turning on your plan is taking longer than usual. Please don't pay again. Message us and we'll fix it.";
            return;
          }
          if (slow) status.textContent = "Your bank is still confirming the payment. This can take up to 10 minutes. Please don't pay again.";
          setTimeout(poll, slow ? 10000 : 3000);
        });
    })();
  }

  // Browser "back" from the EPS page restores this page with its button still busy.
  window.addEventListener("pageshow", function (event) { if (BD && event.persisted) setBusy(""); });

  if (!BD) {
    if (document.readyState === "complete") readTax();
    else window.addEventListener("load", readTax, { once: true });
  }

  // Back on the page with an account made here: continue where it stopped.
  account = load("localStorage", "tagioo-founding");
  if (account) {
    hashEmail(account.email);
    if (account.paid) showDone(false);
    else resume(false);
  }
})();
