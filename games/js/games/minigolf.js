/* Mini Golf: nine holes, drag back from the ball to aim and set the power,
   the ball rolls, bounces off the walls and drops in the cup. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.minigolf = {
  start: function (root, opts, api) {
    var W = 340, H = 460; /* fixed design space, scaled by CSS to fit */
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var R = 6.2, HOLE_R = 9.5;
    /* difficulty: easy = bigger cup + slower green, hard = smaller cup + faster green */
    var DIFF = opts && opts.diff ? opts.diff : 'medium';
    if (DIFF === 'easy') { HOLE_R = 11.5; }
    else if (DIFF === 'hard') { HOLE_R = 7.6; }
    var DAMP = DIFF === 'easy' ? 0.955 : (DIFF === 'hard' ? 0.975 : 0.965);
    var SINK_SP = DIFF === 'easy' ? 4.8 : (DIFF === 'hard' ? 3.6 : 4.2);

    var HOLES = [
      { tee: { x: 60, y: 400 }, hole: { x: 270, y: 80 }, par: 2,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 90, y: 150, w: 190, h: 12 }] },
      { tee: { x: 55, y: 390 }, hole: { x: 285, y: 90 }, par: 3,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 150, y: 60, w: 12, h: 200 }, { x: 150, y: 250, w: 140, h: 12 }] },
      { tee: { x: 170, y: 400 }, hole: { x: 170, y: 70 }, par: 2,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 90, y: 230, w: 60, h: 12 }, { x: 190, y: 160, w: 60, h: 12 }] },
      { tee: { x: 60, y: 80 }, hole: { x: 280, y: 400 }, par: 3,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 60, y: 180, w: 210, h: 12 }, { x: 60, y: 320, w: 210, h: 12 }] },
      { tee: { x: 50, y: 400 }, hole: { x: 290, y: 60 }, par: 4,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 120, y: 120, w: 12, h: 220 }, { x: 120, y: 120, w: 150, h: 12 }] },
      { tee: { x: 170, y: 410 }, hole: { x: 170, y: 55 }, par: 3,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 70, y: 200, w: 90, h: 12 }, { x: 180, y: 200, w: 90, h: 12 }, { x: 70, y: 330, w: 90, h: 12 }, { x: 180, y: 330, w: 90, h: 12 }] },
      { tee: { x: 60, y: 400 }, hole: { x: 270, y: 400 }, par: 2,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 100, y: 250, w: 140, h: 12 }, { x: 100, y: 250, w: 12, h: 200 }] },
      { tee: { x: 170, y: 400 }, hole: { x: 60, y: 70 }, par: 3,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 150, y: 120, w: 12, h: 240 }, { x: 150, y: 120, w: 120, h: 12 }] },
      { tee: { x: 60, y: 400 }, hole: { x: 280, y: 70 }, par: 4,
        walls: [{ x: 0, y: 0, w: 340, h: 10 }, { x: 0, y: 450, w: 340, h: 10 }, { x: 0, y: 0, w: 10, h: 460 }, { x: 330, y: 0, w: 10, h: 460 },
                { x: 100, y: 100, w: 12, h: 260 }, { x: 100, y: 348, w: 180, h: 12 }, { x: 220, y: 60, w: 12, h: 200 }] }
    ];

    var holeIdx = 0, strokes = 0, total = 0, parTotal = 0;
    var ball = { x: 0, y: 0, vx: 0, vy: 0, live: false, sunk: false };
    var state = 'aim', drag = null, over = false, raf = null, msg = '', lastT = 0;

    root.innerHTML = '<div class="mg-wrap">' +
      '<div class="mg-strip" id="mgstrip"></div>' +
      '<canvas id="mgc" class="mg-canvas"></canvas>' +
      '<div class="muted center mt6" id="mghint">' + UI.esc(UI.t('mg_hint')) + '</div></div>';
    var cv = root.querySelector('#mgc');
    var stripEl = root.querySelector('#mgstrip');
    cv.style.width = '100%'; cv.style.height = 'auto';
    var ctx = cv.getContext('2d');

    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var hint = document.getElementById('mghint');
      var fh = (foot ? foot.offsetHeight : 56) + (hint ? hint.offsetHeight : 34) + 34;
      var top = cv.getBoundingClientRect().top;
      var avail = Math.max(240, window.innerHeight - top - fh);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      var maxW = cv.parentNode.clientWidth || W;
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
    }

    function hole() { return HOLES[holeIdx]; }

    function placeBall() {
      ball.x = hole().tee.x; ball.y = hole().tee.y;
      ball.vx = 0; ball.vy = 0; ball.live = false; ball.sunk = false;
      strokes = 0;
      state = 'aim';
      drag = null;
      draw();
      updateStrip();
    }

    function updateStrip() {
      var html = '', i;
      for (i = 0; i < HOLES.length; i++) {
        var cls = 'mg-dot' + (i === holeIdx ? ' mg-dot-on' : '') + (i < holeIdx ? ' mg-dot-done' : '');
        html += '<span class="' + cls + '">' + (i + 1) + '</span>';
      }
      html += '<span class="mg-score">' + UI.t('mg_hole') + ' ' + (holeIdx + 1) + ' · ' + UI.t('mg_par') + ' ' +
        hole().par + ' · ' + UI.t('mg_strokes') + ' <b dir="ltr">' + strokes + '</b></span>';
      if (stripEl) { stripEl.innerHTML = html; }
    }

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.scale(dpr, dpr);
      ctx.save();
      /* grass */
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#2E7D4F'); g.addColorStop(1, '#1C5232');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* grid stripes */
      ctx.strokeStyle = 'rgba(255,255,255,0.04)';
      ctx.lineWidth = 1;
      var y;
      for (y = 0; y < H; y += 26) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      /* walls */
      var i;
      for (i = 0; i < hole().walls.length; i++) {
        var wl = hole().walls[i];
        ctx.fillStyle = '#6B4A2A';
        ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(wl.x, wl.y, wl.w, 2);
      }
      /* hole */
      ctx.beginPath();
      ctx.arc(hole().hole.x, hole().hole.y, HOLE_R + 2, 0, Math.PI * 2);
      ctx.fillStyle = '#0C2A18';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hole().hole.x, hole().hole.y, HOLE_R, 0, Math.PI * 2);
      ctx.fillStyle = '#06160D';
      ctx.fill();
      /* flag */
      ctx.strokeStyle = '#E7EEF7'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(hole().hole.x, hole().hole.y); ctx.lineTo(hole().hole.x, hole().hole.y - 26); ctx.stroke();
      ctx.fillStyle = '#E8453C';
      ctx.beginPath();
      ctx.moveTo(hole().hole.x, hole().hole.y - 26);
      ctx.lineTo(hole().hole.x + 16, hole().hole.y - 21);
      ctx.lineTo(hole().hole.x, hole().hole.y - 16);
      ctx.closePath(); ctx.fill();
      /* ball */
      if (!ball.sunk) {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y + 2, R, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, R, 0, Math.PI * 2);
        ctx.fillStyle = '#F7FAFF';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8; ctx.stroke();
      }
      /* aim line */
      if (state === 'aim' && drag) {
        var dx = drag.sx - drag.cx, dy = drag.sy - drag.cy;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var p = Math.min(1, len / 90);
        var tx = ball.x - (dx / len) * (30 + p * 70);
        var ty = ball.y - (dy / len) * (30 + p * 70);
        ctx.strokeStyle = 'rgba(232,184,75,' + (0.35 + p * 0.5) + ')';
        ctx.lineWidth = 2 + p * 2;
        ctx.beginPath(); ctx.moveTo(ball.x, ball.y); ctx.lineTo(tx, ty); ctx.stroke();
        ctx.beginPath();
        ctx.arc(tx, ty, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#E8B84B';
        ctx.fill();
      }
      ctx.restore();
    }

    function toCourse(ev) {
      var rect = cv.getBoundingClientRect();
      var x = (ev.clientX - rect.left) * (W / rect.width);
      var y = (ev.clientY - rect.top) * (H / rect.height);
      return { x: x, y: y, sx: x, sy: y };
    }

    function onDown(ev) {
      if (over || state !== 'aim') { return; }
      var pt = toCourse(ev);
      drag = { cx: ball.x, cy: ball.y, sx: pt.x, sy: pt.y };
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag || state !== 'aim') { return; }
      var pt = toCourse(ev);
      drag.sx = pt.x; drag.sy = pt.y;
      draw();
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || state !== 'aim') { return; }
      var dx = drag.sx - drag.cx, dy = drag.sy - drag.cy;
      var len = Math.sqrt(dx * dx + dy * dy);
      drag = null;
      if (len < 8) { draw(); return; }
      var power = Math.min(1, len / 90) * 11;
      var nx = -dx / len, ny = -dy / len;
      ball.vx = nx * power; ball.vy = ny * power;
      ball.live = true;
      strokes++;
      state = 'roll';
      UI.beep('tap');
      updateStrip();
      startLoop();
      ev.preventDefault();
    }

    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    function collide() {
      var walls = hole().walls, i;
      for (i = 0; i < walls.length; i++) {
        var wl = walls[i];
        var cx = Math.max(wl.x, Math.min(ball.x, wl.x + wl.w));
        var cy = Math.max(wl.y, Math.min(ball.y, wl.y + wl.h));
        var dx = ball.x - cx, dy = ball.y - cy;
        var d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          var d = Math.sqrt(d2) || 0.001;
          var nx = dx / d, ny = dy / d;
          var push = R - d;
          ball.x += nx * push;
          ball.y += ny * push;
          var dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx * 0.92;
            ball.vy -= 2 * dot * ny * 0.92;
          }
        }
      }
    }

    function step(dt) {
      if (!ball.live) { return; }
      var steps = 3, s;
      for (s = 0; s < steps; s++) {
        ball.x += ball.vx / steps;
        ball.y += ball.vy / steps;
        collide();
        var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        var hx = hole().hole.x - ball.x, hy = hole().hole.y - ball.y;
        var hd = Math.sqrt(hx * hx + hy * hy);
        if (hd < HOLE_R - 1 && sp < SINK_SP) {
          ball.sunk = true;
          ball.live = false;
          ball.vx = 0; ball.vy = 0;
          UI.beep('score');
          window.setTimeout(nextHole, 500);
          return;
        }
      }
      ball.vx *= DAMP;
      ball.vy *= DAMP;
      if (Math.abs(ball.vx) < 0.05 && Math.abs(ball.vy) < 0.05) {
        ball.vx = 0; ball.vy = 0; ball.live = false;
        state = 'aim';
        updateStrip();
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      step(dt);
      draw();
      if (ball.live) { raf = window.requestAnimationFrame(loop); }
      else { lastT = 0; }
    }
    function startLoop() {
      lastT = 0;
      raf = window.requestAnimationFrame(loop);
    }

    function nextHole() {
      total += strokes;
      parTotal += hole().par;
      holeIdx++;
      if (holeIdx >= HOLES.length) {
        over = true;
        var diff = total - parTotal;
        var title = diff < 0 ? UI.t('mg_under') : (diff === 0 ? UI.t('mg_even') : UI.t('mg_over'));
        var won = diff <= 0;
        api.status(title + '  ·  ' + total, won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title,
          sub: UI.t('mg_total') + ': ' + total + ' (' + UI.t('mg_par') + ' ' + parTotal + ')' });
        return;
      }
      placeBall();
      draw();
    }

    window.__mgState = function () { return { x: ball.x, y: ball.y, hx: hole().hole.x, hy: hole().hole.y, hole: holeIdx, strokes: strokes, total: total, parTotal: parTotal, state: state }; };
    window.__mgSink = function () { var h = hole().hole; ball.x = h.x; ball.y = h.y; ball.vx = 0; ball.vy = 0; ball.live = true; state = 'roll'; startLoop(); };
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    placeBall();
    draw();

    return {
      hint: function () { UI.toast(UI.t('mg_hint')); },
      destroy: function () {
        over = true;
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
