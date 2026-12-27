/* Stein Games - sound effects synthesized in code (WebAudio). No audio files, no network.
   Every sound is rendered once into an AudioBuffer, then played from the cache.
   ES5 only. */
var SFX = (function () {
  var RATE = 22050;
  var ctx = null, master = null, bufs = {}, building = false, built = false, armed = false;
  var bridge = window.NativeBridge || null;
  var silUntil = 0, silVal = false;

  function nowMs() { return new Date().getTime(); }
  function enabled() { try { return !!Store.get().sound; } catch (e) { return false; } }
  function volume() {
    var v;
    try { v = Store.get().volume; } catch (e) { v = 0.7; }
    if (typeof v !== 'number' || isNaN(v)) { v = 0.7; }
    if (v < 0) { v = 0; }
    if (v > 1) { v = 1; }
    return v;
  }

  /* Phone silent mode: the host app answers through the native bridge. */
  function deviceSilent() {
    if (!bridge || typeof bridge.isSilent !== 'function') { return false; }
    if (nowMs() < silUntil) { return silVal; }
    try { silVal = !!bridge.isSilent(); } catch (e) { silVal = false; }
    silUntil = nowMs() + 1200;
    return silVal;
  }

  function tone(ac, t, dur, f0, f1, type, gain) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) { o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur * 0.4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(ac, t, dur, gain, cut) {
    var n = Math.max(1, Math.ceil(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, n, ac.sampleRate);
    var d = buf.getChannelData(0), i;
    for (i = 0; i < n; i++) { d[i] = (Math.random() * 2 - 1) * (1 - i / n); }
    var src = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
    src.buffer = buf;
    f.type = 'bandpass';
    f.frequency.value = cut || 1200;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ac.destination);
    src.start(t);
  }

  var RECIPES = {
    tap: { dur: 0.1, fn: function (ac) { tone(ac, 0.002, 0.055, 640, 730, 'sine', 0.22); } },
    select: { dur: 0.14, fn: function (ac) { tone(ac, 0.002, 0.09, 520, 690, 'triangle', 0.22); } },
    move: { dur: 0.18, fn: function (ac) { tone(ac, 0.002, 0.12, 420, 560, 'triangle', 0.2); } },
    drop: { dur: 0.22, fn: function (ac) { tone(ac, 0.002, 0.16, 700, 190, 'sine', 0.24); noise(ac, 0.1, 0.05, 0.1, 1400); } },
    place: { dur: 0.18, fn: function (ac) { noise(ac, 0.002, 0.045, 0.15, 2400); tone(ac, 0.012, 0.1, 220, 170, 'sine', 0.2); } },
    eat: { dur: 0.13, fn: function (ac) { tone(ac, 0.002, 0.07, 330, 165, 'square', 0.15); } },
    flip: { dur: 0.13, fn: function (ac) { tone(ac, 0.002, 0.08, 790, 520, 'triangle', 0.17); } },
    score: { dur: 0.2, fn: function (ac) { tone(ac, 0.002, 0.1, 660, 990, 'triangle', 0.2); tone(ac, 0.07, 0.1, 880, 1180, 'sine', 0.13); } },
    reject: { dur: 0.19, fn: function (ac) { tone(ac, 0.002, 0.14, 175, 120, 'sawtooth', 0.15); } },
    coin: { dur: 0.22, fn: function (ac) { tone(ac, 0.002, 0.07, 1046, 1046, 'sine', 0.17); tone(ac, 0.07, 0.12, 1568, 1568, 'sine', 0.15); } },
    dice: { dur: 0.42, fn: function (ac) { var i; for (i = 0; i < 6; i++) { noise(ac, 0.02 + i * 0.055, 0.035, 0.1 - i * 0.008, 1800 + i * 260); } tone(ac, 0.34, 0.06, 300, 220, 'sine', 0.12); } },
    win: { dur: 0.64, fn: function (ac) { var n = [523, 659, 784, 1046], i; for (i = 0; i < n.length; i++) { tone(ac, 0.01 + i * 0.11, 0.2, n[i], n[i], 'triangle', 0.2); } } },
    lose: { dur: 0.6, fn: function (ac) { var n = [392, 311, 233], i; for (i = 0; i < n.length; i++) { tone(ac, 0.01 + i * 0.13, 0.22, n[i], n[i] * 0.98, 'triangle', 0.17); } } },
    pin: { dur: 0.16, fn: function (ac) { noise(ac, 0.002, 0.05, 0.22, 2600); tone(ac, 0.004, 0.1, 420, 260, 'triangle', 0.16); } },
    roll: { dur: 0.7, fn: function (ac) { var i; for (i = 0; i < 9; i++) { noise(ac, 0.02 + i * 0.07, 0.06, 0.09, 320 + i * 40); } tone(ac, 0.02, 0.6, 120, 70, 'sine', 0.1); } },
    strike: { dur: 0.8, fn: function (ac) { var i; for (i = 0; i < 5; i++) { noise(ac, 0.02 + i * 0.05, 0.07, 0.2, 2400); } var n = [523, 659, 784, 1046], j; for (j = 0; j < n.length; j++) { tone(ac, 0.12 + j * 0.1, 0.22, n[j], n[j], 'triangle', 0.18); } } },
    cue: { dur: 0.14, fn: function (ac) { noise(ac, 0.002, 0.03, 0.28, 3400); tone(ac, 0.004, 0.09, 900, 300, 'triangle', 0.18); } },
    cushion: { dur: 0.12, fn: function (ac) { noise(ac, 0.002, 0.045, 0.14, 900); tone(ac, 0.004, 0.07, 220, 150, 'sine', 0.12); } },
    pocket: { dur: 0.3, fn: function (ac) { tone(ac, 0.002, 0.12, 300, 140, 'sine', 0.2); noise(ac, 0.09, 0.16, 0.14, 700); } },
    racket: { dur: 0.13, fn: function (ac) { noise(ac, 0.002, 0.04, 0.24, 2600); tone(ac, 0.004, 0.08, 700, 420, 'triangle', 0.16); } },
    net: { dur: 0.18, fn: function (ac) { noise(ac, 0.002, 0.1, 0.16, 1100); tone(ac, 0.004, 0.12, 180, 120, 'sine', 0.12); } },
    levelup: { dur: 0.72, fn: function (ac) { var n = [523, 659, 784, 988, 1319], i; for (i = 0; i < n.length; i++) { tone(ac, 0.01 + i * 0.09, 0.16, n[i], n[i], 'sine', 0.16); } } }
  };

  /* Render each recipe once, off the main thread of playback. */
  function build() {
    if (built || building) { return; }
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) { return; }
    building = true;
    var names = [], k;
    for (k in RECIPES) { if (RECIPES.hasOwnProperty(k)) { names.push(k); } }
    function step(i) {
      if (i >= names.length) { building = false; built = true; return; }
      var name = names[i], rec = RECIPES[name], ac;
      try { ac = new OAC(1, Math.ceil(RATE * rec.dur), RATE); } catch (e) { building = false; return; }
      var settled = false;
      function done(buf) {
        if (settled) { return; }
        settled = true;
        if (buf) { bufs[name] = buf; }
        step(i + 1);
      }
      try { rec.fn(ac); } catch (e2) { done(null); return; }
      try {
        var p = ac.startRendering();
        if (p && typeof p.then === 'function') {
          p.then(function (b) { done(b); }, function () { done(null); });
        } else {
          ac.oncomplete = function (ev) { done(ev.renderedBuffer); };
        }
      } catch (e3) { done(null); }
    }
    step(0);
  }

  function init() {
    if (ctx) { return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { return null; }
    try { ctx = new AC(); } catch (e) { ctx = null; return null; }
    try {
      master = ctx.createGain();
      master.gain.value = 1;
      master.connect(ctx.destination);
    } catch (e2) { master = null; }
    build();
    return ctx;
  }

  function resume() {
    if (!ctx) { return; }
    if (ctx.state !== 'running' && ctx.resume) {
      try { ctx.resume(); } catch (e) { /* ignore */ }
    }
  }

  /* Autoplay policy: the context only starts after the first real touch. */
  function arm() {
    if (armed) { return; }
    armed = true;
    var evs = ['pointerdown', 'touchstart', 'mousedown', 'keydown'];
    function on() {
      init();
      resume();
      build();
      var j;
      for (j = 0; j < evs.length; j++) { document.removeEventListener(evs[j], on, true); }
    }
    var i;
    for (i = 0; i < evs.length; i++) { document.addEventListener(evs[i], on, true); }
  }

  function play(name) {
    if (!name || !enabled() || deviceSilent()) { return; }
    var c = init();
    if (!c || !master) { return; }
    if (c.state !== 'running') {
      resume();
      if (c.state !== 'running') { return; }
    }
    var buf = bufs[name];
    if (!buf) { build(); return; }
    try {
      var src = c.createBufferSource(), g = c.createGain();
      src.buffer = buf;
      var v = volume();
      if (name === 'tap' || name === 'flip' || name === 'select') { v = v * 0.8; }
      g.gain.value = v;
      src.connect(g);
      g.connect(master);
      src.start(0);
    } catch (e) { /* ignore */ }
  }

  return {
    arm: arm, init: init, play: play, build: build,
    ready: function () { return built; },
    count: function () { var n = 0, k; for (k in bufs) { if (bufs.hasOwnProperty(k)) { n++; } } return n; },
    peak: function (name) {
      var b = bufs[name];
      if (!b) { return 0; }
      var d = b.getChannelData(0), m = 0, i, v;
      for (i = 0; i < d.length; i++) { v = d[i] < 0 ? -d[i] : d[i]; if (v > m) { m = v; } }
      return m;
    },
    dur: function (name) { var b = bufs[name]; return b ? b.duration : 0; },
    silent: deviceSilent
  };
})();
window.SFX = SFX;
