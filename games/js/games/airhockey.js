/* Air hockey: canvas rink, mallet vs AI or two players, first to 7. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['air-hockey'] = {
  start: function (root, opts, api) {
    var W = 340, H = 432;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var TARGET = 7;

    var PAD = 10, L = 10, R = W - 10, T = 10, B = H - 10;
    var GOAL = 72;
    var CX = W / 2;
    var MR = 21, PR = 10;

    var maxSpeed = diff === 'easy' ? 9.5 : (diff === 'medium' ? 11.5 : 13.5);
    var aiSpeed = diff === 'easy' ? 2.6 : (diff === 'medium' ? 4.4 : 6.2);
    var aiAim = diff === 'easy' ? 26 : (diff === 'medium' ? 12 : 4);

    var puck = { x: CX, y: H / 2, vx: 0, vy: 0 };
    var me = { x: CX, y: B - 42, vx: 0, vy: 0, px: CX, py: B - 42 };
    var foe = { x: CX, y: T + 42, vx: 0, vy: 0, px: CX, py: T + 42 };
    var sMe = 0, sFoe = 0, over = false, wait = 0, lastT = 0, raf = null;
    var flash = 0, flashTop = false;

    root.innerHTML = '<div class="ah-wrap"><div class="ah-score" dir="ltr">' +
      '<span id="ahme" class="ah-num">0</span><span class="ah-dash">-</span><span id="ahfoe" class="ah-num">0</span>' +
      '</div><canvas id="ahc" class="ah-canvas"></canvas>' +
      '<div class="muted center mt6">' + UI.esc(twoP ? UI.t('ah_drag2') : UI.t('ah_drag')) + '</div></div>';
    var cv = root.querySelector('#ahc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = '100%'; cv.style.height = 'auto';
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    /* the rink is sized to the space the screen actually leaves for it */
    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = PAD; R = W - PAD; T = PAD; B = H - PAD; CX = W / 2;
      puck.x = CX; puck.y = H / 2;
      me.x = CX; me.y = B - 42; me.px = CX; me.py = me.y;
      foe.x = CX; foe.y = T + 42; foe.px = CX; foe.py = foe.y;
    }
    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 42;
      var scale = (cv.clientWidth || W) / W;
      var top = cv.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh;
      H = Math.round(Math.max(260, Math.min(560, avail / scale)));
      applySize();
      var guard = 0;
      while (guard < 5) {
        var f = document.querySelector('.gfoot');
        var over = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (over <= 0) { break; }
        if (H <= 260) { break; }
        H = Math.max(260, H - Math.ceil(over / scale) - 3);
        applySize();
        guard++;
      }
    }

    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

    function resetPuck(dir) {
      puck.x = CX; puck.y = H / 2;
      puck.vx = (Math.random() - 0.5) * 1.6;
      puck.vy = dir * (diff === 'hard' ? 4.6 : 3.8);
      wait = 34;
    }

    function updateScore() {
      var a = root.querySelector('#ahme'), b = root.querySelector('#ahfoe');
      if (a) { a.innerHTML = String(sMe); }
      if (b) { b.innerHTML = String(sFoe); }
      if (over) { return; }
      api.status(UI.t('ah_target') + ' ' + TARGET);
    }

    function goal(scorerTop) {
      if (scorerTop) { sMe++; } else { sFoe++; }
      flash = 22; flashTop = scorerTop;
      UI.vibrate(28);
      UI.beep(scorerTop ? 'score' : 'lose');
      updateScore();
      if (sMe >= TARGET || sFoe >= TARGET) {
        over = true;
        var win = sMe >= TARGET;
        var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
        api.status(title + '  ' + sMe + ' - ' + sFoe, win ? 'status-win' : 'status-lose');
        api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: sMe + ' - ' + sFoe });
        return;
      }
      resetPuck(scorerTop ? 1 : -1);
    }

    function wallBounce() {
      if (puck.x - PR < L) { puck.x = L + PR; puck.vx = Math.abs(puck.vx) * 0.92; UI.beep('tap'); }
      if (puck.x + PR > R) { puck.x = R - PR; puck.vx = -Math.abs(puck.vx) * 0.92; UI.beep('tap'); }
      if (puck.y - PR < T) {
        if (Math.abs(puck.x - CX) < GOAL / 2) { goal(true); return; }
        puck.y = T + PR; puck.vy = Math.abs(puck.vy) * 0.92; UI.beep('tap');
      }
      if (puck.y + PR > B) {
        if (Math.abs(puck.x - CX) < GOAL / 2) { goal(false); return; }
        puck.y = B - PR; puck.vy = -Math.abs(puck.vy) * 0.92; UI.beep('tap');
      }
    }

    function hit(m) {
      var dx = puck.x - m.x, dy = puck.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d >= PR + MR || d === 0) { return; }
      var nx = dx / d, ny = dy / d;
      puck.x = m.x + nx * (PR + MR + 0.5);
      puck.y = m.y + ny * (PR + MR + 0.5);
      var mv = Math.sqrt(m.vx * m.vx + m.vy * m.vy);
      var speed = clamp(2.6 + mv * 1.25, 2.6, maxSpeed);
      puck.vx = nx * speed + m.vx * 0.55;
      puck.vy = ny * speed + m.vy * 0.55;
      var sp = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy);
      if (sp > maxSpeed) { puck.vx = puck.vx / sp * maxSpeed; puck.vy = puck.vy / sp * maxSpeed; }
      UI.beep('flip');
      UI.vibrate(8);
    }

    function aiStep() {
      var tx, ty;
      if (puck.vy < 0 || puck.y < H / 2) {
        tx = puck.x + (Math.random() - 0.5) * aiAim;
        ty = puck.y - MR * 0.55;
      } else {
        tx = CX;
        ty = T + 48;
      }
      var dx = tx - foe.x, dy = ty - foe.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1.2) {
        var step = Math.min(aiSpeed, d);
        foe.x += dx / d * step;
        foe.y += dy / d * step;
      }
    }

    function physics() {
      var i;
      for (i = 0; i < 3; i++) {
        puck.x += puck.vx / 3;
        puck.y += puck.vy / 3;
        wallBounce();
        if (over) { return; }
        hit(me);
        hit(foe);
      }
      puck.vx *= 0.997; puck.vy *= 0.997;
      var sp = Math.sqrt(puck.vx * puck.vx + puck.vy * puck.vy);
      if (sp < 0.05 && wait <= 0) { puck.vx += (Math.random() - 0.5) * 0.5; puck.vy += (Math.random() - 0.5) * 0.5; }
    }

    function drawRink() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0A2038'); g.addColorStop(1, '#071627');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* rink surface */
      ctx.fillStyle = '#0E2A45';
      roundRect(L, T, R - L, B - T, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(126,180,240,.45)';
      ctx.lineWidth = 2;
      roundRect(L + 1, T + 1, R - L - 2, B - T - 2, 15);
      ctx.stroke();
      /* center line + circle */
      ctx.strokeStyle = 'rgba(126,180,240,.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(L + 4, H / 2); ctx.lineTo(R - 4, H / 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, H / 2, 44, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, H / 2, 5, 0, Math.PI * 2); ctx.stroke();
      /* goals */
      var gx = CX - GOAL / 2;
      ctx.fillStyle = flash > 0 && flashTop ? 'rgba(232,184,75,.95)' : 'rgba(232,184,75,.34)';
      ctx.fillRect(gx, T + 2, GOAL, 7);
      ctx.fillStyle = flash > 0 && !flashTop ? 'rgba(78,155,245,.95)' : 'rgba(78,155,245,.34)';
      ctx.fillRect(gx, B - 9, GOAL, 7);
      ctx.strokeStyle = 'rgba(255,255,255,.20)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx, T + 2); ctx.lineTo(gx, T + 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + GOAL, T + 2); ctx.lineTo(gx + GOAL, T + 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx, B - 2); ctx.lineTo(gx, B - 26); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx + GOAL, B - 2); ctx.lineTo(gx + GOAL, B - 26); ctx.stroke();
      /* goal creases */
      ctx.strokeStyle = 'rgba(232,184,75,.35)';
      ctx.beginPath(); ctx.arc(CX, T + 4, GOAL / 2 + 22, 0, Math.PI); ctx.stroke();
      ctx.strokeStyle = 'rgba(78,155,245,.35)';
      ctx.beginPath(); ctx.arc(CX, B - 4, GOAL / 2 + 22, Math.PI, Math.PI * 2); ctx.stroke();
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function mallet(m, color, ring) {
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.arc(m.x + 1.5, m.y + 3, MR, 0, Math.PI * 2);
      ctx.fill();
      var g = ctx.createRadialGradient(m.x - 6, m.y - 8, 3, m.x, m.y, MR);
      g.addColorStop(0, color);
      g.addColorStop(1, ring);
      ctx.beginPath();
      ctx.fillStyle = g;
      ctx.arc(m.x, m.y, MR, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.lineWidth = 2;
      ctx.arc(m.x, m.y, MR * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    }

    function draw() {
      drawRink();
      mallet(foe, '#F2C94C', '#8A6A16');
      mallet(me, '#6FB2FF', '#1F4E8C');
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,.40)';
      ctx.arc(puck.x + 1.5, puck.y + 2.5, PR, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.fillStyle = '#F7FAFF';
      ctx.arc(puck.x, puck.y, PR, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(14,42,69,.55)';
      ctx.lineWidth = 1.6;
      ctx.arc(puck.x, puck.y, PR * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      if (wait > 0 && !over) {
        ctx.fillStyle = 'rgba(234,240,250,.85)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(UI.t('get_ready'), CX, H / 2 - 60);
      }
      if (flash > 0) { flash--; }
    }

    function loop(ts) {
      if (over) { draw(); return; }
      var dt = lastT ? Math.min(2.2, (ts - lastT) / 16.67) : 1;
      lastT = ts;
      var k, n = Math.max(1, Math.round(dt));
      for (k = 0; k < n; k++) {
        if (wait > 0) { wait--; }
        else { physics(); }
        if (!twoP) { aiStep(); }
        /* mallet velocity from motion, then friction */
        me.vx = me.x - me.px; me.vy = me.y - me.py;
        me.px = me.x; me.py = me.y;
        foe.vx = foe.x - foe.px; foe.vy = foe.y - foe.py;
        foe.px = foe.x; foe.py = foe.y;
        clampMallets();
        if (over) { break; }
      }
      draw();
      raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);
    }

    function clampMallets() {
      me.x = clamp(me.x, L + MR, R - MR);
      me.y = clamp(me.y, H / 2 + MR * 0.35, B - MR);
      foe.x = clamp(foe.x, L + MR, R - MR);
      foe.y = clamp(foe.y, T + MR, H / 2 - MR * 0.35);
    }

    function moveTo(ev) {
      if (over) { return; }
      ev.preventDefault();
      var r = cv.getBoundingClientRect();
      var cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
      var cy = (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
      var x = (cx - r.left) * (W / r.width);
      var y = (cy - r.top) * (H / r.height);
      if (twoP && y < H / 2) {
        foe.x = x; foe.y = y;
      } else {
        me.x = x; me.y = y;
      }
    }

    cv.addEventListener('touchstart', moveTo, false);
    cv.addEventListener('touchmove', moveTo, false);
    cv.addEventListener('mousedown', function (ev) { moveTo(ev); cv.onmousemove = moveTo; }, false);
    window.addEventListener('mouseup', function () { cv.onmousemove = null; }, false);

    updateScore();
    fitCanvas();
    wait = 45;
    draw();
    fitCanvas();
    draw();
    raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);

    return {
      destroy: function () {
        over = true;
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        cv.onmousemove = null;
      }
    };
  }
};
