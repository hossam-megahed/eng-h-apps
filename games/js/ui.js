/* Stein Games - UI helpers, error bar, sound, navigation stack. ES5 only. */
var UI = (function () {
  var bridge = window.NativeBridge || null;
  var audioCtx = null;
  var navStack = [];
  var current = null;


  /* Inline SVG icons: no emoji fonts, no missing glyphs on old WebViews. */
  var ICONS = {
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    games: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16.5" cy="11.5" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.8" cy="14.2" r="1.2" fill="currentColor" stroke="none"/>',
    friends: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20.5c0-3.7 2.9-6.2 6.5-6.2s6.5 2.5 6.5 6.2"/><path d="M16.5 11.2a3.1 3.1 0 1 0 0-6.2"/><path d="M18 20.5c0-2.7-.9-4.6-2.2-5.8 3.4-.4 5.7 2 5.7 5.8"/>',
    chat: '<path d="M21 11.8a8.2 8.2 0 0 1-11.9 7.3L4 21l1.9-5.4A8.2 8.2 0 1 1 21 11.8z"/>',
    profile: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 21c0-4.1 3.4-7.2 7.5-7.2s7.5 3.1 7.5 7.2"/>',
    xo: '<path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
    connect4: '<circle cx="6.5" cy="17.5" r="2.3"/><circle cx="10.5" cy="13.5" r="2.3"/><circle cx="14.5" cy="9.5" r="2.3"/><circle cx="18" cy="6" r="2.3"/>',
    dominoes: '<rect x="6.5" y="2.5" width="11" height="19" rx="2"/><path d="M6.5 12h11"/><circle cx="10.5" cy="7.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.5" cy="16.5" r="1.1" fill="currentColor" stroke="none"/>',
    memory: '<rect x="3" y="6.5" width="11" height="14.5" rx="2"/><path d="M8 3.5h10a2 2 0 0 1 2 2v11"/>',
    sudoku: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
    g2048: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    snake: '<path d="M4 18.5h7.5a4 4 0 0 0 0-8H8.5a3 3 0 0 1 0-6H17"/><circle cx="17.5" cy="4.5" r="1.7" fill="currentColor" stroke="none"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 5H5v2a3 3 0 0 0 3 3M16 5h3v2a3 3 0 0 1-3 3"/><path d="M12 13v4M9 20h6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    star: '<path d="M12 3.6l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
    sort: '<path d="M4 7h10M4 12h7M4 17h4"/><path d="M17 5v14"/><path d="M14 16l3 3 3-3"/>',
    cat_all: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
    cat_new: '<path d="M12 3.2l2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.7-5 2.7 1-5.6-4.1-4 5.6-.8z"/>',
    cat_board: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" stroke="none"/>',
    cat_puzzle: '<path d="M12 3a5 5 0 0 0-4.6 7 4 4 0 0 0 1.1 6.2V19a2 2 0 0 0 2 2h3a2 2 0 0 0 2-2v-2.8A4 4 0 0 0 16.6 10 5 5 0 0 0 12 3z"/>',
    cat_sports: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/><path d="M6.2 6.2c3 2.6 3 8.6 0 11.6M17.8 6.2c-3 2.6-3 8.6 0 11.6"/>',
    cat_arcade: '<rect x="2.5" y="7.5" width="19" height="10" rx="4.5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.4" r="1.2" fill="currentColor" stroke="none"/><circle cx="18.4" cy="13.6" r="1.2" fill="currentColor" stroke="none"/>',
    cat_cards: '<rect x="3" y="6" width="10" height="14" rx="2.5" transform="rotate(-8 8 13)"/><rect x="11" y="4" width="10" height="14" rx="2.5"/>',
    coin: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.8l1.25 2.55 2.8.4-2.03 1.98.48 2.8L12 14.2l-2.5 1.33.48-2.8-2.03-1.98 2.8-.4z"/>'
  };

  function gameIcon(id, size) {
    var d = (window.GAME_ICONS && GAME_ICONS[id]) || (window.GAME_ICONS && GAME_ICONS._default) || { c: '#334155', g: '' };
    var sz = size || 44;
    return '<svg class="gicon" width="' + sz + '" height="' + sz + '" viewBox="0 0 40 40">' +
      '<rect x="0" y="0" width="40" height="40" rx="11" fill="' + d.c + '"/>' + d.g + '</svg>';
  }

  function icon(name, size) {
    var body = ICONS[name] || '';
    var sz = size || 22;
    return '<svg class="ic" width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }

  function $(id) { return document.getElementById(id); }

  function esc(s) {
    if (s === null || s === undefined) { return ''; }
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function t(key) {
    var lang = Store.get().lang || 'ar';
    var pack = I18N[lang] || I18N.ar;
    if (pack[key] !== undefined) { return pack[key]; }
    if (I18N.ar[key] !== undefined) { return I18N.ar[key]; }
    return key;
  }
  function gameMetaText(id, field) {
    var lang = Store.get().lang || 'ar';
    var pack = (I18N[lang] || I18N.ar).games || I18N.ar.games;
    if (pack[id] && pack[id][field]) { return pack[id][field]; }
    if (I18N.ar.games[id] && I18N.ar.games[id][field]) { return I18N.ar.games[id][field]; }
    return id;
  }

  function showErr(msg) {
    var bar = $('errbar'), txt = $('errtext');
    if (!bar || !txt) { return; }
    txt.innerHTML = esc(msg);
    bar.style.display = 'block';
  }
  function hideErr() { var bar = $('errbar'); if (bar) { bar.style.display = 'none'; } }

  var toastTimer = null;
  function toast(msg) {
    var box = $('toast');
    if (!box) { return; }
    box.innerHTML = esc(msg);
    box.className = 'toast toast-show';
    if (toastTimer) { window.clearTimeout(toastTimer); }
    toastTimer = window.setTimeout(function () { box.className = 'toast'; }, 2000);
  }

  function vibrate(ms) {
    if (!Store.get().vibrate) { return; }
    try {
      if (bridge && bridge.vibrate) { bridge.vibrate(ms || 15); }
      else if (navigator.vibrate) { navigator.vibrate(ms || 15); }
    } catch (e) { /* ignore */ }
  }

  function beep(kind) {
    if (window.SFX) { SFX.play(kind || 'tap'); return; }
    if (!Store.get().sound) { return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return; }
      if (!audioCtx) { audioCtx = new AC(); }
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      var freq = 440, dur = 0.07, type = 'sine';
      if (kind === 'click') { freq = 520; dur = 0.05; }
      else if (kind === 'win') { freq = 740; dur = 0.16; type = 'triangle'; }
      else if (kind === 'lose') { freq = 180; dur = 0.2; type = 'sawtooth'; }
      else if (kind === 'coin') { freq = 880; dur = 0.09; type = 'square'; }
      else if (kind === 'flip') { freq = 320; dur = 0.05; }
      o.type = type;
      o.frequency.value = freq;
      g.gain.value = 0.08;
      o.connect(g); g.connect(audioCtx.destination);
      o.start();
      o.stop(audioCtx.currentTime + dur);
    } catch (e2) { /* ignore */ }
  }

  function applyTheme() {
    var s = Store.get();
    var body = document.body;
    var cls = 'theme-' + s.theme + ' lang-' + s.lang;
    if (s.battery) { cls += ' battery'; }
    body.className = cls;
    document.documentElement.setAttribute('dir', s.lang === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', s.lang);
  }

  /* --- navigation --- */
  function setRoot(html, screenName, params) {
    current = { name: screenName, params: params || {} };
    $('app').innerHTML = html;
  }
  function go(name, params) {
    if (current) { navStack.push(current); }
    Screens.render(name, params || {});
    window.scrollTo(0, 0);
    if (window.FX) { FX.clear(); FX.screenIn($('app')); }
  }
  function replace(name, params) {
    Screens.render(name, params || {});
    window.scrollTo(0, 0);
    if (window.FX) { FX.clear(); FX.screenIn($('app')); }
  }
  function back() {
    if (navStack.length > 0) {
      var prev = navStack.pop();
      current = prev;
      Screens.render(prev.name, prev.params || {}, true);
      return true;
    }
    return false;
  }
  function resetStack() { navStack = []; }
  function depth() { return navStack.length; }

  function nativeBack() {
    if (OverlayStack.isOpen()) { OverlayStack.closeTop(); return; }
    if (GamesShell.isOpen()) { GamesShell.close(); return; }
    if (back()) { return; }
    exitApp();
  }
  function exitApp() {
    try {
      if (bridge && bridge.finish) { bridge.finish(); }
    } catch (e) { /* ignore */ }
  }

  /* overlay stack for modals */
  var OverlayStack = (function () {
    var items = [];
    function isOpen() { return items.length > 0; }
    function push(closeFn) { items.push(closeFn); }
    function closeTop() {
      var fn = items.pop();
      if (fn) { fn(); }
    }
    function closeAll() {
      while (items.length) { var fn = items.pop(); if (fn) { fn(); } }
    }
    return { isOpen: isOpen, push: push, closeTop: closeTop, closeAll: closeAll, size: function () { return items.length; } };
  })();

  function modal(opts) {
    var ov = $('overlay');
    ov.innerHTML = '<div class="modal"><div class="modal-title">' + esc(opts.title) + '</div>' +
      '<div class="modal-body">' + (opts.html || esc(opts.body || '')) + '</div>' +
      '<div class="modal-actions">' + (opts.actions || '') + '</div></div>';
    ov.className = 'overlay overlay-show';
    function close() {
      ov.className = 'overlay';
      ov.innerHTML = '';
    }
    OverlayStack.push(close);
    return { close: close, el: ov };
  }

  return {
    $: $, esc: esc, t: t, icon: icon, gameIcon: gameIcon, gameMetaText: gameMetaText,
    showErr: showErr, hideErr: hideErr, toast: toast,
    vibrate: vibrate, beep: beep, applyTheme: applyTheme,
    setRoot: setRoot, go: go, replace: replace, back: back,
    resetStack: resetStack, depth: depth, nativeBack: nativeBack, exitApp: exitApp,
    modal: modal, overlays: OverlayStack,
    current: function () { return current; }
  };
})();
