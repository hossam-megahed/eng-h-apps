/* Stein Games - shared animation layer: tweens, particles, pop/shake, screen transitions.
   ES5 only, no dependencies. Canvas particles are skipped in battery saver mode. */
var FX = (function () {
  var canvas = null, ctx = null, parts = [], raf = null, dpr = 1, running = false, fadeT = null;

  function battery() {
    try { return !!(window.Store && Store.get().battery); } catch (e) { return false; }
  }


  /* The particle layer never covers the header or the bottom nav: clip it to the content band. */
  function clipBand() {
    if (!canvas) { return; }
    var top = 0, bot = 0, r, i;
    var tb = document.querySelector('.topbar');
    if (tb) { r = tb.getBoundingClientRect(); if (r.height > 0 && r.top < 40) { top = Math.max(0, r.bottom); } }
    var chips = document.querySelectorAll('.chiprow');
    for (i = 0; i < chips.length; i++) {
      r = chips[i].getBoundingClientRect();
      if (r.height > 0 && r.top < 260) { top = Math.max(top, r.bottom); }
    }
    var bn = document.querySelector('.bottomnav');
    if (bn) { r = bn.getBoundingClientRect(); if (r.height > 0) { bot = Math.max(0, window.innerHeight - r.top); } }
    var clip = 'inset(' + Math.round(top) + 'px 0px ' + Math.round(bot) + 'px 0px)';
    canvas.style.clipPath = clip;
    canvas.style.webkitClipPath = clip;
  }

  function ensure() {
    if (canvas && canvas.parentNode) { return true; }
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas = document.createElement('canvas');
    canvas.className = 'fx-canvas';
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    document.body.appendChild(canvas);
    clipBand();
    ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return true;
  }

  function resize() {
    if (!canvas || !canvas.parentNode) { return; }
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    clipBand();
    ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
  }

  function spawn(p) {
    parts.push(p);
    if (!running) { running = true; tick(); }
  }

  function tick() {
    if (!parts.length) {
      running = false;
      raf = null;
      if (canvas && canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
      canvas = null; ctx = null;
      return;
    }
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    var i, p, alive = [];
    for (i = 0; i < parts.length; i++) {
      p = parts[i];
      p.vy += p.g;
      p.vx *= 0.995;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.life -= 1;
      if (p.life > 0 && p.y < window.innerHeight + 40) {
        alive.push(p);
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.fade));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size, -p.size * 0.6, p.size * 2, p.size * 1.2);
        }
        ctx.restore();
      }
    }
    parts = alive;
    raf = window.requestAnimationFrame ? window.requestAnimationFrame(tick) : window.setTimeout(tick, 16);
  }

  var COLORS = ['#E8B84B', '#4ED07C', '#4A90E2', '#F07B7B', '#B07BE8', '#F2C94C'];

  /* bring the layer back to full opacity (a previous confetti may have faded it out) */
  function showLayer() {
    if (fadeT) { window.clearTimeout(fadeT); fadeT = null; }
    if (!canvas) { return; }
    canvas.style.transition = 'none';
    canvas.style.opacity = '1';
  }

  /* confetti rain from the top of the screen - used on a win */
  function confetti(n) {
    if (battery()) { return; }
    ensure();
    showLayer();
    var count = n || 70, i, w = window.innerWidth;
    for (i = 0; i < count; i++) {
      spawn({
        x: w * (0.12 + Math.random() * 0.76),
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1.6 + Math.random() * 2.4,
        g: 0.045,
        size: 3 + Math.random() * 4,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.25,
        life: 150 + Math.random() * 90,
        fade: 90,
        round: Math.random() > 0.6
      });
    }
    /* fade the layer after a moment so it never sits on top of the result text */
    fadeT = window.setTimeout(function () {
      fadeT = null;
      if (!canvas) { return; }
      canvas.style.transition = 'opacity .45s ease';
      canvas.style.opacity = '0';
    }, 1200);
  }

  /* short burst around a point (a capture, a merge, a potted ball) */
  function burst(x, y, color, n) {
    if (battery()) { return; }
    ensure();
    showLayer();
    var count = n || 12, i, col = color || '#E8B84B';
    for (i = 0; i < count; i++) {
      var a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      var sp = 1.4 + Math.random() * 2.6;
      spawn({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: 0.06,
        size: 2 + Math.random() * 2.5,
        color: col,
        rot: 0, vr: 0,
        life: 34 + Math.random() * 16,
        fade: 30,
        round: true
      });
    }
  }

  /* css-driven pop / shake on any element */
  function pop(el, cls) {
    if (!el) { return; }
    var c = cls || 'fx-pop';
    el.className = el.className.replace(' ' + c, '');
    /* force a reflow so the animation can replay */
    var _ = el.offsetWidth;
    el.className += ' ' + c;
  }

  function shake(el) {
    if (!el) { return; }
    el.className = el.className.replace(' fx-shake', '');
    var _ = el.offsetWidth;
    el.className += ' fx-shake';
  }

  /* slide/fade a freshly rendered screen in */
  function screenIn(el) {
    if (!el || battery()) { return; }
    el.className = el.className.replace(' fx-screen-in', '');
    var _ = el.offsetWidth;
    el.className += ' fx-screen-in';
  }

  /* generic tween: FX.tween(ms, function(k){...}, onDone) with k from 0..1 eased */
  function tween(ms, onStep, onDone) {
    var start = Date.now();
    function frame() {
      var t = (Date.now() - start) / ms;
      if (t > 1) { t = 1; }
      var k = 1 - Math.pow(1 - t, 3);
      try { onStep(k, t); } catch (e) { /* ignore */ }
      if (t < 1) {
        if (window.requestAnimationFrame) { window.requestAnimationFrame(frame); }
        else { window.setTimeout(frame, 16); }
      } else if (onDone) { onDone(); }
    }
    frame();
  }

  /* stop and remove the particle canvas (leaving a game must not keep confetti raining) */
  function clear() {
    parts = [];
    running = false;
    if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
    raf = null;
    if (canvas && canvas.parentNode) { canvas.parentNode.removeChild(canvas); }
    canvas = null; ctx = null;
  }

  window.addEventListener('resize', resize, false);

  return {
    confetti: confetti, burst: burst, pop: pop, shake: shake,
    screenIn: screenIn, tween: tween, resize: resize, clear: clear
  };
})();
