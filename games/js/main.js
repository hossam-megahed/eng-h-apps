/* Stein Games - boot, global error bar, native back bridge. ES5 only. */
window.APP_VERSION = '0.42.0';

(function () {
  function errText(msg, src, line) {
    var s = String(msg || 'unknown error');
    if (line) { s += '  [line ' + line + ']'; }
    return s;
  }

  window.onerror = function (msg, src, line, col, err) {
    var text = (err && err.message) ? err.message : msg;
    try { UI.showErr(errText(text, src, line)); } catch (e) { /* ignore */ }
    return false;
  };

  /* native back button: called from Java */
  window.__sgBack = function () {
    try {
      if (UI.overlays.isOpen()) { UI.overlays.closeTop(); return 'handled'; }
      if (UI.back()) { return 'handled'; }
      return 'exit';
    } catch (e) {
      try { UI.showErr('back failed: ' + (e && e.message ? e.message : e)); } catch (e2) { /* ignore */ }
      return 'exit';
    }
  };

  function hideSplash() {
    var sp = document.getElementById('splash');
    if (sp) { sp.className = 'splash splash-hide'; }
  }

  function boot() {
    var errClose = document.getElementById('errclose');
    if (errClose) { errClose.onclick = function () { UI.hideErr(); }; }

    try {
      Store.load();
    } catch (e) {
      UI.showErr('store: ' + (e && e.message ? e.message : e));
    }
    try { UI.applyTheme(); } catch (e2) { /* ignore */ }

    try {
      Screens.render('home', {});
    } catch (e3) {
      UI.showErr('home: ' + (e3 && e3.message ? e3.message : e3));
    }

    /* keep the splash up briefly, then reveal the app */
    window.setTimeout(hideSplash, 850);
    /* safety: never leave the splash covering a broken screen */
    window.setTimeout(hideSplash, 2500);

    document.addEventListener('contextmenu', function (ev) { ev.preventDefault(); }, false);

    /* sound: unlock on the first real touch, then a soft tap on buttons outside the board */
    if (window.SFX) { SFX.arm(); }
    document.addEventListener('click', function (ev) {
      var el = ev.target;
      while (el && el.nodeType === 1 && el.tagName !== 'BUTTON' && el.tagName !== 'A') { el = el.parentNode; }
      if (!el || el.nodeType !== 1 || (el.tagName !== 'BUTTON' && el.tagName !== 'A')) { return; }
      if (el.disabled) { return; }
      var p = el, inBoard = false;
      while (p && p.nodeType === 1) { if (p.id === 'gameboard') { inBoard = true; break; } p = p.parentNode; }
      if (inBoard) { return; }
      if (window.SFX) { SFX.play('tap'); }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, false);
  } else {
    boot();
  }
})();
