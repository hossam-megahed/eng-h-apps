/* Stein Apps badge: shared developer-credit logo + a quiet corner watermark.
   Loaded with one script tag per web app; it never touches the app's own logic. */
(function () {
  "use strict";

  var me = document.currentScript;
  var BADGE = (function () {
    try { return new URL("../assets/stein-badge.png", me && me.src ? me.src : location.href).href; }
    catch (e) { return "../assets/stein-badge.png"; }
  })();

  var WM_SIZE = 40;        /* watermark px */
  var WM_INSET = 12;       /* distance from the edge */
  var CREDIT_SIZE = 22;

  /* ---------- styles ---------- */
  function addStyle(css) {
    var s = document.createElement("style");
    s.setAttribute("data-stein-badge", "1");
    s.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(s);
  }

  addStyle(
    ".stein-wm{position:fixed;z-index:40;pointer-events:none!important;user-select:none;" +
    "-webkit-user-select:none;opacity:.2;mix-blend-mode:normal;line-height:0}" +
    ".stein-wm img{display:block;width:" + WM_SIZE + "px;height:" + WM_SIZE + "px;pointer-events:none!important;" +
    "opacity:1;filter:saturate(.85) contrast(.95)}" +
    "@media (prefers-color-scheme:light){.stein-wm{opacity:.16}}" +
    "html[data-theme=light] .stein-wm{opacity:.16}" +
    ".stein-credit{display:inline-block;width:" + CREDIT_SIZE + "px;height:" + CREDIT_SIZE + "px;" +
    "vertical-align:-.32em;margin-inline-end:6px;border-radius:50%;pointer-events:none}"
  );

  /* ---------- geometry helpers ---------- */
  function overlaps(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  }

  function visible(el) {
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  /* fixed/sticky bars hugging the bottom of the viewport (tab bars, action bars) */
  function bottomBarHeight() {
    var vh = window.innerHeight, best = 0;
    var nodes = document.body ? document.body.getElementsByTagName("*") : [];
    for (var i = 0; i < nodes.length && i < 2500; i++) {
      var el = nodes[i], cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "sticky") continue;
      if (!visible(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.height < 6 || r.height > 150) continue;
      if (r.bottom < vh - 6 || r.top < vh * 0.55) continue;
      var h = vh - r.top;
      if (h > best) best = h;
    }
    return best;
  }

  /* is anything tappable already sitting in this box? */
  function blocked(box) {
    var sel = "a,button,input,select,textarea,label,summary,[role=button],[onclick],[class*=fab],[class*=Fab]";
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i], cs = getComputedStyle(el);
      if (cs.position !== "fixed" && cs.position !== "absolute") continue;
      if (!visible(el)) continue;
      if (overlaps(box, el.getBoundingClientRect())) return true;
    }
    return false;
  }

  function cornerBox(corner, bottomGap) {
    var vw = window.innerWidth, vh = window.innerHeight, s = WM_SIZE, pad = WM_INSET;
    if (corner === "bl") return { left: pad, top: vh - bottomGap - s - pad, right: pad + s, bottom: vh - bottomGap - pad };
    if (corner === "br") return { left: vw - pad - s, top: vh - bottomGap - s - pad, right: vw - pad, bottom: vh - bottomGap - pad };
    if (corner === "tr") return { left: vw - pad - s, top: pad, right: vw - pad, bottom: pad + s };
    return { left: pad, top: pad, right: pad + s, bottom: pad + s };
  }

  /* ---------- watermark ---------- */
  var wm = null, wmCorner = "bl";

  function placeWatermark() {
    if (!wm) return;
    var gap = bottomBarHeight();
    var order = ["bl", "br", "tr", "tl"];
    var pick = order[0];
    for (var i = 0; i < order.length; i++) {
      if (!blocked(cornerBox(order[i], gap))) { pick = order[i]; break; }
    }
    wmCorner = pick;
    var box = cornerBox(pick, gap);
    wm.style.left = box.left + "px";
    wm.style.top = box.top + "px";
    wm.style.right = "auto";
    wm.style.bottom = "auto";
  }

  function addWatermark() {
    if (wm || !document.body) return;
    wm = document.createElement("div");
    wm.className = "stein-wm";
    wm.setAttribute("aria-hidden", "true");
    wm.setAttribute("data-stein-wm", "1");
    var img = document.createElement("img");
    img.src = BADGE;
    img.alt = "";
    img.width = WM_SIZE;
    img.height = WM_SIZE;
    img.draggable = false;
    wm.appendChild(img);
    document.body.appendChild(wm);
    placeWatermark();
  }

  /* ---------- developer credit ---------- */
  function creditImg() {
    var img = document.createElement("img");
    img.className = "stein-credit";
    img.src = BADGE;
    img.alt = "Stein Apps";
    img.width = CREDIT_SIZE;
    img.height = CREDIT_SIZE;
    img.setAttribute("data-stein-credit", "1");
    return img;
  }

  function alreadyCredited(node) {
    return !!(node && node.querySelector && node.querySelector("[data-stein-credit]"));
  }

  function addCredit() {
    /* 1. "Powered by Stein Apps" blocks (games, viewer) */
    var powered = document.querySelectorAll(".powered");
    for (var i = 0; i < powered.length; i++) {
      if (alreadyCredited(powered[i])) continue;
      powered[i].insertBefore(creditImg(), powered[i].firstChild);
    }
    /* 2. footer credit links that read "Stein Apps" (calculator, notes, tools, weather) */
    var links = document.querySelectorAll('a[href="../"], a[href="."], a[href="./"], a[href="../index.html"]');
    for (var j = 0; j < links.length; j++) {
      var a = links[j];
      if ((a.textContent || "").trim() !== "Stein Apps") continue;
      if (a.previousElementSibling && a.previousElementSibling.hasAttribute && a.previousElementSibling.hasAttribute("data-stein-credit")) continue;
      var img = creditImg();
      a.parentNode.insertBefore(img, a);
    }
  }

  /* ---------- run ---------- */
  function run() {
    addWatermark();
    addCredit();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }

  /* the apps render screens on demand: keep watching for a short while */
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    addWatermark();
    addCredit();
    if (tries > 40) clearInterval(timer);
  }, 500);

  var rt = null;
  function onResize() {
    clearTimeout(rt);
    rt = setTimeout(placeWatermark, 120);
  }
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
})();
