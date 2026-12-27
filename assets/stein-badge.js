/* Stein Apps badge: puts the Stein Apps mark next to the developer credit in
   each web app. One script tag per page; it adds nothing else and never
   touches the app's own markup or behaviour. */
(function () {
  "use strict";

  var me = document.currentScript;
  var BADGE = (function () {
    try { return new URL("../assets/stein-badge.png", me && me.src ? me.src : location.href).href; }
    catch (e) { return "../assets/stein-badge.png"; }
  })();

  var SIZE = 22;

  function addStyle(css) {
    var s = document.createElement("style");
    s.setAttribute("data-stein-badge", "1");
    s.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(s);
  }

  addStyle(
    ".stein-credit{display:inline-block;width:" + SIZE + "px;height:" + SIZE + "px;" +
    "vertical-align:-.32em;margin-inline-end:6px;border-radius:50%;pointer-events:none}"
  );

  function creditImg() {
    var img = document.createElement("img");
    img.className = "stein-credit";
    img.src = BADGE;
    img.alt = "Stein Apps";
    img.width = SIZE;
    img.height = SIZE;
    img.setAttribute("data-stein-credit", "1");
    return img;
  }

  function hasCredit(node) {
    return !!(node && node.querySelector && node.querySelector("[data-stein-credit]"));
  }

  function addCredit() {
    /* 1. credit blocks: ".powered" in games and viewer */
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
      /* a plain text node, or text with a single <br> in it */
      if (el.childElementCount > 1) continue;
      if (el.childElementCount === 1 && el.firstElementChild && el.firstElementChild.tagName !== "BR") continue;
      var t = (el.textContent || "").trim();
      if (t.length > 140 || t.indexOf("Stein Apps") < 0 || !/powered by\s+stein apps/i.test(t)) continue;
      if (hasCredit(el.parentNode)) continue;
      el.parentNode.insertBefore(creditImg(), el);
    }
  }

  function run() { addCredit(); }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }

  /* the apps render screens on demand: keep looking for a short while */
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    addCredit();
    if (tries > 40) clearInterval(timer);
  }, 500);
})();
