/* Stein Apps badge: shared developer-credit logo + a quiet corner watermark.
   Loaded with one script tag per web app; it never touches the app's own logic. */
(function () {
  "use strict";

  var me = document.currentScript;
  var BADGE = (function () {
    try { return new URL("../assets/stein-badge.png", me && me.src ? me.src : location.href).href; }
    catch (e) { return "../assets/stein-badge.png"; }
  })();

  var WM_SIZE = 40;
  var WM_INSET = 12;
  var CREDIT_SIZE = 22;

  function addStyle(css) {
    var s = document.createElement("style");
    s.setAttribute("data-stein-badge", "1");
    s.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(s);
  }

  addStyle(
    ".stein-wm{position:fixed;z-index:40;pointer-events:none!important;user-select:none;" +
    "-webkit-user-select:none;opacity:.17;line-height:0}" +
    ".stein-wm img{display:block;width:" + WM_SIZE + "px;height:" + WM_SIZE + "px;pointer-events:none!important;" +
    "opacity:1;filter:saturate(.85) contrast(.95)}" +
    "@media (prefers-color-scheme:light){.stein-wm{opacity:.15}}" +
    "html[data-theme=light] .stein-wm{opacity:.15}" +
    ".stein-credit{display:inline-block;width:" + CREDIT_SIZE + "px;height:" + CREDIT_SIZE + "px;" +
    "vertical-align:-.32em;margin-inline-end:6px;border-radius:50%;pointer-events:none}"
  );

  function overlaps(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  }

  function shown(el) {
    var cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    var r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  /* the app's own column: on desktop the apps sit in a phone-width frame in the
     middle of the page, so the watermark belongs inside it, not in the gutter */
  function appFrame() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var best = null, bestArea = 0;
    var kids = document.body ? document.body.children : [];
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (!el.getBoundingClientRect) continue;
      if (el.className && String(el.className).indexOf("stein-wm") === 0) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 220 || r.height < 220) continue;
      var area = r.width * r.height;
      if (area > bestArea) { bestArea = area; best = r; }
    }
    return best || { left: 0, top: 0, right: vw, bottom: vh };
  }

  /* anything the corner must not sit on: controls, or a nav/tab/action bar */
  function busy(box) {
    var sel = "a,button,input,select,textarea,label,summary,[role=button],[onclick]";
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.closest && el.closest(".stein-wm")) continue;
      if (!shown(el)) continue;
      if (overlaps(box, el.getBoundingClientRect())) return true;
    }
    var bars = document.querySelectorAll('[class*="nav"],[class*="tab"],[class*="bar"],[class*="dock"],[class*="fab"],[id*="nav"],[id*="tab"]');
    for (var j = 0; j < bars.length; j++) {
      var b = bars[j];
      if (b.closest && b.closest(".stein-wm")) continue;
      var cs = getComputedStyle(b);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      var br = b.getBoundingClientRect();
      if (br.width < 80 || br.height < 18 || br.height > 160) continue;
      if (overlaps(box, br)) return true;
    }
    return false;
  }

  var wm = null;

  function cornerBox(corner, f) {
    var s = WM_SIZE, p = WM_INSET;
    if (corner === "bl") return { left: f.left + p, top: f.bottom - p - s, right: f.left + p + s, bottom: f.bottom - p };
    if (corner === "br") return { left: f.right - p - s, top: f.bottom - p - s, right: f.right - p, bottom: f.bottom - p };
    if (corner === "tr") return { left: f.right - p - s, top: f.top + p, right: f.right - p, bottom: f.top + p + s };
    return { left: f.left + p, top: f.top + p, right: f.left + p + s, bottom: f.top + p + s };
  }

  function placeWatermark() {
    if (!wm) return;
    var f = appFrame();
    var order = ["bl", "br", "tr", "tl"];
    var pick = "bl", box = null;
    for (var i = 0; i < order.length; i++) {
      var candidate = cornerBox(order[i], f);
      if (!busy(candidate)) { pick = order[i]; box = candidate; break; }
    }
    if (!box) box = cornerBox("bl", f);
    wm.style.left = Math.round(box.left) + "px";
    wm.style.top = Math.round(box.top) + "px";
    wm.style.right = "auto";
    wm.style.bottom = "auto";
    wm.setAttribute("data-corner", pick);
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

  function hasCredit(node) {
    return !!(node && node.querySelector && node.querySelector("[data-stein-credit]"));
  }

  function addCredit() {
    /* 1. credit blocks: ".powered" in games/viewer */
    var powered = document.querySelectorAll(".powered");
    for (var i = 0; i < powered.length; i++) {
      if (hasCredit(powered[i])) continue;
      powered[i].insertBefore(creditImg(), powered[i].firstChild);
    }
    /* 2. footer credit links that read "Stein Apps" */
    var links = document.querySelectorAll('a[href="../"], a[href="."], a[href="./"], a[href="../index.html"]');
    for (var j = 0; j < links.length; j++) {
      var a = links[j];
      if ((a.textContent || "").trim() !== "Stein Apps") continue;
      var prev = a.previousElementSibling;
      if (prev && prev.hasAttribute && prev.hasAttribute("data-stein-credit")) continue;
      a.parentNode.insertBefore(creditImg(), a);
    }
    /* 3. plain-text credits such as "Powered by Stein Apps" (zaker's about) */
    var texts = document.querySelectorAll("div,span,p,small,footer");
    for (var k = 0; k < texts.length; k++) {
      var el = texts[k];
      if (el.childElementCount !== 0) continue;
      var t = (el.textContent || "").trim();
      if (t.length > 60 || t.indexOf("Stein Apps") < 0) continue;
      if (!/powered by/i.test(t)) continue;
      if (hasCredit(el.parentNode)) continue;
      el.parentNode.insertBefore(creditImg(), el);
    }
  }

  function run() {
    addWatermark();
    addCredit();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    addWatermark();
    addCredit();
    placeWatermark();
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
