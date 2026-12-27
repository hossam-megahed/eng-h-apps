/* Bounce: tap to keep the ball climbing, pass only the bars that match your colour. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bounce = {
  start: function (root, opts, api) {
    var W = 340, H = 460;
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { aiMs: 3200, lives: 4, gates: 18 },
      medium: { aiMs: 2400, lives: 3, gates: 24 },
      hard: { aiMs: 1750, lives: 3, gates: 30 }
    }[diff] || { aiMs: 2400, lives: 3, gates: 24 };
    var COLORS = ['#6FB1E8', '#E86A5D', '#4ED7C9', '#E8B84B'];
    var TOTAL = cfg.gates;
    var GRAV = 0.95, JUMP = 21.5, BALL_R = 13, GAP = 132;

    var gates = [], ball = null, camY = 0, lives = cfg.lives, passed = 0, aiDone = 0;
    var over = false, raf = null, lastT = 0, tapAt = 0, blocked = 0, aiTimer = null, aiTarget = null;

    root.innerHTML = '<div class="bn-wrap"><canvas id="bnc" class="bn-canvas"></canvas></div>';
    var cv = root.querySelector('#bnc');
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
      var fh = (foot ? foot.offsetHeight : 56) + 30;
      var top = cv.getBoundingClientRect().top;
      var maxW = cv.parentNode.clientWidth || W;
      var avail = Math.max(240, window.innerHeight - top - fh);
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
      var guard = 0;
      while (guard < 4) {
        var f2 = document.querySelector('.gfoot');
        var ov = f2 ? f2.getBoundingClientRect().bottom - (window.innerHeight - 2) : 0;
        if (ov <= 0 || h <= 240) { break; }
        h -= Math.ceil(ov);
        cv.style.height = Math.round(h) + 'px';
        cv.style.width = Math.round(h * (W / H)) + 'px';
        guard++;
      }
      applySize();
    }

    /* bars climb away from the ground; each one carries a colour you must match */
    function build() {
      gates = [];
      var i;
      for (i = 0; i < TOTAL; i++) {
        gates.push({
          y: 150 + i * GAP,
          color: Math.floor(i / 3) % COLORS.length,
          ring: i % 3 === 0,
          cleared: false
        });
      }
      ball = { y: 0, vy: 0, color: 0 };
      camY = 0; lives = cfg.lives; passed = 0; aiDone = 0; over = false; blocked = 0;
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('bn_you') + ' ' + passed + '/' + TOTAL + '  ·  ' + UI.t('bn_rival') + ' ' + aiDone + '/' + TOTAL +
        '  ·  ' + UI.t('bn_lives') + ' ' + lives);
    }

    function tap() {
      if (over) { return; }
      var now = new Date().getTime();
      if (now - tapAt < 90) { return; }
      tapAt = now;
      if (ball.vy > 1) { return; }
      ball.vy = JUMP;
      UI.beep('tap');
    }

    function loseLife() {
      lives--;
      UI.beep('lose');
      UI.vibrate(30);
      if (lives <= 0) { lose(); return; }
      /* drop back to the last bar you cleared, not all the way home */
      var backY = passed > 0 ? gates[passed - 1].y + 40 : 0;
      ball.y = backY;
      ball.vy = 0;
      status();
    }

    function step() {
      if (!ball || over) { return; }
      ball.vy -= GRAV;
      ball.y += ball.vy;
      if (ball.y < 0) { ball.y = 0; ball.vy = 0; }
      /* a colour ring sits above every third bar and repaints the ball on the way through */
      var i;
      for (i = 0; i < gates.length; i++) {
        var rg = gates[i];
        if (!rg.ring) { continue; }
        var ry = rg.y - 62;
        if (!rg.ringOn && ball.y >= ry && ball.vy > 0) { rg.ringOn = true; ball.color = rg.color; UI.beep('tap'); }
        if (rg.ringOn && ball.y < ry - 4 && ball.vy < 0) {
          rg.ringOn = false;
          ball.color = i >= 3 ? gates[i - 3].color : 0;
        }
      }
      /* crossing a bar on the way up: the colour has to match */
      for (i = 0; i < gates.length; i++) {
        var g = gates[i];
        if (g.cleared) { continue; }
        if (ball.y >= g.y && ball.vy > 0) {
          if (g.color === ball.color) {
            g.cleared = true;
            passed++;
            UI.beep('score');
            status();
            if (passed >= TOTAL) { win(); return; }
          } else {
            ball.y = g.y - 2;
            ball.vy = -3.4;
            blocked = 22;
            loseLife();
            return;
          }
        }
      }
    }

    function draw() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B1A2A');
      g.addColorStop(1, '#0E2436');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* camera keeps the ball in the lower half once it climbs */
      camY = ball ? Math.max(0, ball.y - 240) : 0;
      var groundY = (H - 60) + camY;
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(W, groundY); ctx.stroke();
      var i;
      for (i = 0; i < gates.length; i++) {
        var bar = gates[i];
        var sy = (H - 60) - (bar.y - camY);
        if (sy < -20 || sy > H + 20) { continue; }
        var bh = bar.cleared ? 6 : 20;
        ctx.globalAlpha = bar.cleared ? 0.18 : 1;
        ctx.fillStyle = COLORS[bar.color];
        roundRect(14, sy - bh / 2, W - 28, bh, bh / 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        if (!bar.cleared) {
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1;
          roundRect(14, sy - bh / 2, W - 28, bh, bh / 2);
          ctx.stroke();
        }
      }
      /* the rival's ball, so the race is visible on the course */
      var rivalY = aiDone > 0 ? gates[Math.min(aiDone, TOTAL - 1)].y + 40 : 0;
      var rsy = (H - 60) - (rivalY - camY);
      /* keep the rival on screen even when it is far above or below you */
      var pinned = false;
      if (rsy < 26) { rsy = 26; pinned = true; }
      if (rsy > H - 30) { rsy = H - 30; pinned = true; }
      ctx.beginPath();
      ctx.arc(58, rsy, BALL_R - 3, 0, Math.PI * 2);
      ctx.fillStyle = '#E86A5D';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (pinned) {
        ctx.fillStyle = 'rgba(232,106,93,0.9)';
        ctx.beginPath();
        ctx.moveTo(58, rsy > H / 2 ? rsy - BALL_R - 2 : rsy + BALL_R + 2);
        ctx.lineTo(52, rsy > H / 2 ? rsy - BALL_R - 10 : rsy + BALL_R + 10);
        ctx.lineTo(64, rsy > H / 2 ? rsy - BALL_R - 10 : rsy + BALL_R + 10);
        ctx.closePath();
        ctx.fill();
      }
      for (i = 0; i < gates.length; i++) {
        var rg2 = gates[i];
        if (!rg2.ring) { continue; }
        var rys = (H - 60) - ((rg2.y - 62) - camY);
        if (rys < 24 || rys > H - 26) { continue; }
        ctx.strokeStyle = COLORS[rg2.color];
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(W / 2, rys, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (ball) {
        var by = (H - 60) - (ball.y - camY);
        if (by > H - 26) { by = H - 26; }
        if (by < 20) { by = 20; }
        ctx.beginPath();
        ctx.arc(W / 2, by, BALL_R, 0, Math.PI * 2);
        ctx.fillStyle = COLORS[ball.color];
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (blocked > 0) {
          blocked--;
          ctx.strokeStyle = 'rgba(240,123,123,0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(W / 2, by, BALL_R + 6, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      /* finish line at the top of the course */
      var fy = (H - 60) - ((150 + TOTAL * GAP) - camY);
      if (fy > -10 && fy < H + 10) {
        ctx.strokeStyle = 'rgba(232,184,75,0.9)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(W, fy); ctx.stroke();
        ctx.setLineDash([]);
      }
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

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (dt > 0) { step(); }
      draw();
      if (!over) { raf = window.requestAnimationFrame(loop); }
    }

    function win() {
      over = true;
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('bn_you') + ' ' + passed + '/' + TOTAL, 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('bn_you') + ' ' + passed + '/' + TOTAL +
        '  ·  ' + UI.t('bn_rival') + ' ' + aiDone + '/' + TOTAL });
    }

    function lose() {
      over = true;
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('bn_you') + ' ' + passed + '/' + TOTAL, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('bn_you') + ' ' + passed + '/' + TOTAL +
        '  ·  ' + UI.t('bn_rival') + ' ' + aiDone + '/' + TOTAL });
    }

    function onTap(ev) {
      if (ev) { ev.preventDefault(); }
      tap();
    }

    cv.addEventListener('mousedown', onTap);
    cv.addEventListener('touchstart', onTap, { passive: false });

    window.__bnState = function () {
      return { y: Math.round(ball ? ball.y : 0), vy: ball ? Math.round(ball.vy * 10) / 10 : 0,
        color: ball ? ball.color : 0, passed: passed, ai: aiDone, lives: lives, over: over,
        gates: gates.map(function (g) { return { y: g.y, c: g.color, done: g.cleared }; }) };
    };
    window.__bnTap = function () { tap(); };
    window.__bnColor = function (c) { ball.color = c; draw(); };
    window.__bnJump = function (y) { ball.y = y; ball.vy = 0; };

    build();
    status();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    raf = window.requestAnimationFrame(loop);
    aiTimer = window.setInterval(function () {
      if (over) { return; }
      aiDone++;
      status();
      if (aiDone >= TOTAL) { lose(); }
    }, cfg.aiMs);

    return {
      hint: function () { UI.toast(UI.t('bn_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); }
        if (aiTimer) { window.clearInterval(aiTimer); }
      }
    };
  }
};
