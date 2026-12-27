/* Skeeball: nine balls, stop the power meter, land the ball in a ring. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.skeeball = {
  start: function (root, opts, api) {
    var W = 340, H = 440;
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { balls: 9, target: 70, speed: 0.020 },
      medium: { balls: 9, target: 100, speed: 0.026 },
      hard: { balls: 9, target: 130, speed: 0.034 }
    }[diff] || { balls: 9, target: 100, speed: 0.026 };
    /* the rings sit further up the ramp; the further, the more it pays */
    var RINGS = [
      { y: 252, r: 46, pts: 10, color: '#4A5872' },
      { y: 200, r: 38, pts: 20, color: '#2F6FBF' },
      { y: 152, r: 31, pts: 30, color: '#4ED07C' },
      { y: 110, r: 24, pts: 50, color: '#E8B84B' },
      { y: 74, r: 18, pts: 100, color: '#E86A5D' }
    ];

    var balls = cfg.balls, score = 0, over = false, power = 0, dir = 1, rolling = false;
    var meterTimer = null, raf = null, lastT = 0, ballPos = null, msg = '', msgT = 0, best = 0;

    root.innerHTML = '<div class="sk-wrap"><canvas id="skc" class="sk-canvas"></canvas>' +
      '<div class="sk-meter" id="skMeter"><i id="skMark"></i></div>' +
      '<button type="button" class="sk-btn" id="skThrow">' + UI.esc(UI.t('sk_throw')) + '</button></div>';
    var cv = root.querySelector('#skc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var ctx = cv.getContext('2d');

    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    }

    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 96;
      var top = cv.getBoundingClientRect().top;
      var maxW = cv.parentNode.clientWidth || W;
      var avail = Math.max(200, window.innerHeight - top - fh);
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
      applySize();
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('sk_score') + ' ' + score + '  ·  ' + UI.t('sk_balls') + ' ' + balls + '  ·  ' + UI.t('sk_target') + ' ' + cfg.target);
    }

    function startMeter() {
      if (over || rolling) { return; }
      power = 0; dir = 1;
      if (meterTimer) { window.clearInterval(meterTimer); }
      meterTimer = window.setInterval(function () {
        power += cfg.speed * dir;
        if (power >= 1) { power = 1; dir = -1; }
        if (power <= 0) { power = 0; dir = 1; }
        var mk = root.querySelector('#skMark');
        if (mk) { mk.style.left = Math.round(power * 100) + '%'; }
      }, 16);
    }

    function throwBall() {
      if (over || rolling) { return; }
      if (meterTimer) { window.clearInterval(meterTimer); meterTimer = null; }
      rolling = true;
      /* power decides how far up the ramp the ball gets */
      var travel = 60 + power * 250;
      var landY = 300 - travel;
      var ring = null, i;
      for (i = RINGS.length - 1; i >= 0; i--) {
        if (Math.abs(landY - RINGS[i].y) <= RINGS[i].r) { ring = RINGS[i]; break; }
      }
      var pts = ring ? ring.pts : 0;
      score += pts;
      balls--;
      msg = pts > 0 ? '+' + pts : UI.t('sk_miss');
      msgT = 60;
      if (pts > best) { best = pts; }
      UI.beep(pts >= 30 ? 'score' : (pts > 0 ? 'tap' : 'lose'));
      ballPos = { x: W / 2, y: 320, targetY: landY, t: 0 };
      status();
      if (raf) { window.cancelAnimationFrame(raf); }
      lastT = 0;
      raf = window.requestAnimationFrame(loop);
    }

    function draw() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0A1626');
      g.addColorStop(1, '#0E2438');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* the lane */
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.beginPath();
      ctx.moveTo(W / 2 - 34, H - 10);
      ctx.lineTo(W / 2 + 34, H - 10);
      ctx.lineTo(W / 2 + 16, 60);
      ctx.lineTo(W / 2 - 16, 60);
      ctx.closePath();
      ctx.fill();
      /* rings */
      var i;
      for (i = 0; i < RINGS.length; i++) {
        var r = RINGS[i];
        ctx.beginPath();
        ctx.ellipse(W / 2, r.y, r.r, r.r * 0.52, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = r.color;
        ctx.stroke();
        ctx.fillStyle = r.color;
        ctx.font = 'bold ' + (r.pts >= 30 ? 11 : 10) + 'px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(r.pts), W / 2, r.y + 4);
      }
      /* the ball */
      var by = 320, bx = W / 2;
      if (ballPos) {
        by = ballPos.y;
        bx = ballPos.x;
      }
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#E8B84B';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      if (msgT > 0) {
        msgT--;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(msg, W / 2, 40);
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (ballPos) {
        ballPos.t += 1;
        ballPos.y += (ballPos.targetY - ballPos.y) * 0.18;
        if (ballPos.t > 26) {
          ballPos = null;
          rolling = false;
          if (balls <= 0) { finish(); return; }
          startMeter();
        }
      }
      draw();
      if (!over) { raf = window.requestAnimationFrame(loop); }
    }

    function finish() {
      over = true;
      cleanup();
      var win = score >= cfg.target;
      var title = win ? UI.t('you_win') : UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('sk_score') + ' ' + score + '/' + cfg.target, win ? 'status-win' : 'status-lose');
      api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: UI.t('sk_score') + ' ' + score + '  ·  ' + UI.t('sk_target') + ' ' + cfg.target });
    }

    function cleanup() {
      if (meterTimer) { window.clearInterval(meterTimer); meterTimer = null; }
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
    }

    root.querySelector('#skThrow').onclick = function () { throwBall(); };
    cv.addEventListener('mousedown', function (ev) { ev.preventDefault(); throwBall(); });
    cv.addEventListener('touchstart', function (ev) { ev.preventDefault(); throwBall(); }, { passive: false });

    window.__skState = function () {
      return { score: score, balls: balls, power: Math.round(power * 100) / 100, rolling: rolling, over: over, target: cfg.target };
    };
    window.__skThrowAt = function (p) { if (rolling) { return; } power = p; throwBall(); };
    window.__skPower = function (p) { power = p; var mk = root.querySelector('#skMark'); if (mk) { mk.style.left = Math.round(p * 100) + '%'; } };

    draw();
    status();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    raf = window.requestAnimationFrame(loop);
    startMeter();

    return {
      hint: function () { UI.toast(UI.t('sk_hint')); },
      destroy: function () { over = true; cleanup(); }
    };
  }
};
