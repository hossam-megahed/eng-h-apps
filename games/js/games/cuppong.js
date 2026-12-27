/* Cup pong: flick the ball up the table into the triangle of cups. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['cuppong'] = {
  start: function (root, opts, api) {
    var W = 340, H = 400;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var HDR = 26, L = 12, R = W - 12, T = 12 + HDR, B = H - 12, CX = W / 2;
    var BALL_R = 8, CUP_R = 19;
    var FRICTION = 0.966;
    var MAXPOWER = diff === 'easy' ? 13 : (diff === 'medium' ? 15 : 17);
    var aiErr = diff === 'easy' ? 34 : (diff === 'medium' ? 26 : 7);
    var BALLS = 6;

    var cups = [], balls = [], cur = null, turn = 'me', over = false;
    var thrown = { me: 0, foe: 0 }, sunk = { me: 0, foe: 0 };
    var aim = null, drag = null, raf = null, lastT = 0, settling = false;

    root.innerHTML = '<div class="cp-wrap"><canvas id="cpc" class="cp-canvas"></canvas>' +
      '<div class="muted center mt6" id="cphint">' + UI.esc(UI.t('cp_hint')) + '</div></div>';
    var cv = root.querySelector('#cpc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var ctx = cv.getContext('2d');

    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = 12; R = W - 12; T = 12 + HDR; B = H - 12; CX = W / 2;
    }
    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 34;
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
        if (ov <= 0 || h <= 200) { break; }
        h -= Math.ceil(ov);
        cv.style.height = Math.round(h) + 'px';
        cv.style.width = Math.round(h * (W / H)) + 'px';
        guard++;
      }
      applySize();
    }
    applySize();

    function makeCups() {
      cups = [];
      var rows = [3, 2, 1], i, j, startY = T + 52, gap = 44;
      for (i = 0; i < rows.length; i++) {
        for (j = 0; j < rows[i]; j++) {
          cups.push({
            x: CX + (j - (rows[i] - 1) / 2) * gap,
            y: startY + i * 38,
            alive: true
          });
        }
      }
    }

    function reset() {
      makeCups();
      balls = [];
      thrown = { me: 0, foe: 0 };
      sunk = { me: 0, foe: 0 };
      turn = 'me';
      over = false;
      newBall();
    }

    function newBall() {
      settling = false;
      cur = { x: CX, y: B - 30, vx: 0, vy: 0, owner: turn, live: true };
      aim = null;
      drag = null;
      draw();
    }

    function moving() {
      if (cur && (Math.abs(cur.vx) > 0.05 || Math.abs(cur.vy) > 0.05)) { return true; }
      for (var i = 0; i < balls.length; i++) {
        if (Math.abs(balls[i].vx) > 0.05 || Math.abs(balls[i].vy) > 0.05) { return true; }
      }
      return false;
    }

    function sinkCheck(p) {
      var i;
      for (i = 0; i < cups.length; i++) {
        var c = cups[i];
        if (!c.alive) { continue; }
        var dx = p.x - c.x, dy = p.y - c.y;
        if (Math.sqrt(dx * dx + dy * dy) < CUP_R - 4) {
          c.alive = false;
          p.live = false;
          p.vx = 0; p.vy = 0;
          if (p.owner === 'me') { sunk.me++; } else { sunk.foe++; }
          UI.beep('score');
          UI.vibrate(18);
          return true;
        }
      }
      return false;
    }

    function step() {
      var i;
      var all = balls.slice();
      if (cur && cur.live) { all.push(cur); }
      for (i = 0; i < all.length; i++) {
        var p = all[i];
        p.x += p.vx; p.y += p.vy;
        p.vx *= FRICTION; p.vy *= FRICTION;
        if (Math.abs(p.vx) < 0.04) { p.vx = 0; }
        if (Math.abs(p.vy) < 0.04) { p.vy = 0; }
        if (p.x - BALL_R < L) { p.x = L + BALL_R; p.vx = Math.abs(p.vx) * 0.7; }
        if (p.x + BALL_R > R) { p.x = R - BALL_R; p.vx = -Math.abs(p.vx) * 0.7; }
        if (p.y - BALL_R < T) { p.y = T + BALL_R; p.vy = Math.abs(p.vy) * 0.7; }
        if (p.y + BALL_R > B) { p.y = B - BALL_R; p.vy = -Math.abs(p.vy) * 0.7; }
        if (p.live && sinkCheck(p)) { continue; }
        /* ball on ball nudge */
        for (var j = 0; j < all.length; j++) {
          if (j === i) { continue; }
          var q = all[j];
          var dx = q.x - p.x, dy = q.y - p.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d > 0 && d < BALL_R * 2) {
            var nx = dx / d, ny = dy / d;
            var ov = (BALL_R * 2 - d) / 2 + 0.2;
            p.x -= nx * ov; p.y -= ny * ov;
            q.x += nx * ov; q.y += ny * ov;
            var tr = (p.vx * nx + p.vy * ny) * 0.9;
            if (tr > 0) { p.vx -= tr * nx; p.vy -= tr * ny; q.vx += tr * nx; q.vy += tr * ny; }
          }
        }
      }
    }

    function endThrow() {
      if (cur) {
        if (cur.live) { balls.push(cur); }
        thrown[cur.owner]++;
        cur = null;
      }
      var leftMe = BALLS - thrown.me, leftFoe = BALLS - thrown.foe;
      var cupsLeft = 0, ci;
      for (ci = 0; ci < cups.length; ci++) { if (cups[ci].alive) { cupsLeft++; } }
      if ((leftMe <= 0 && leftFoe <= 0) || cupsLeft === 0) { finish(); return; }
      if (turn === 'me' && leftMe <= 0) { turn = 'foe'; }
      else if (turn === 'foe' && leftFoe <= 0) { turn = 'me'; }
      else { turn = turn === 'me' ? 'foe' : 'me'; }
      newBall();
      updateStatus();
      if (turn === 'foe' && !twoP) { window.setTimeout(aiThrow, 560); }
    }

    function finish() {
      over = true;
      var win = sunk.me > sunk.foe;
      var drawRes = sunk.me === sunk.foe;
      var title = drawRes ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + sunk.me + ' - ' + sunk.foe, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: sunk.me + ' - ' + sunk.foe });
    }

    function updateStatus() {
      if (over) { return; }
      var who = turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var left = turn === 'me' ? BALLS - thrown.me : BALLS - thrown.foe;
      api.status(sunk.me + ' - ' + sunk.foe + '  ·  ' + who + '  ·  ' + UI.t('cp_balls') + ' ' + left);
    }

    function aiThrow() {
      if (over || turn !== 'foe' || !cur) { return; }
      var i, best = null, bd = 1e9;
      for (i = 0; i < cups.length; i++) {
        if (!cups[i].alive) { continue; }
        var d = Math.abs(cups[i].y - cur.y) + Math.abs(cups[i].x - cur.x);
        if (d < bd) { bd = d; best = cups[i]; }
      }
      if (!best) { return; }
      /* the computer misses on purpose sometimes, more often on the easier levels */
      var missChance = diff === 'easy' ? 0.7 : (diff === 'medium' ? 0.45 : 0.1);
      var off = (Math.random() < missChance)
        ? (30 + Math.random() * 22) * (Math.random() < 0.5 ? -1 : 1)
        : (Math.random() - 0.5) * aiErr;
      var dx = best.x - cur.x + off;
      var dy = best.y - cur.y;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var power = MAXPOWER * (diff === 'easy' ? 0.66 : (diff === 'medium' ? 0.78 : 0.94)) * (0.9 + Math.random() * 0.12);
      cur.vx = dx / dist * power;
      cur.vy = dy / dist * power;
      UI.beep('flip');
      lastT = 0;
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    }

    function draw() {
      var i;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#14202F'); g.addColorStop(1, '#0A1220');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      /* table edge */
      ctx.strokeStyle = 'rgba(232,184,75,0.55)';
      ctx.lineWidth = 3;
      ctx.strokeRect(L, T, R - L, B - T);
      /* cups */
      for (i = 0; i < cups.length; i++) {
        var c = cups[i];
        if (!c.alive) { continue; }
        ctx.beginPath(); ctx.arc(c.x, c.y, CUP_R, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(232,106,93,0.22)'; ctx.fill();
        ctx.strokeStyle = '#E86A5D'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.beginPath(); ctx.arc(c.x, c.y, CUP_R - 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
      /* thrown balls */
      for (i = 0; i < balls.length; i++) {
        ctx.beginPath(); ctx.arc(balls[i].x, balls[i].y, BALL_R, 0, Math.PI * 2);
        ctx.fillStyle = balls[i].owner === 'me' ? '#F3EAD8' : '#D8C7A8';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      if (cur) {
        ctx.beginPath(); ctx.arc(cur.x, cur.y, BALL_R, 0, Math.PI * 2);
        ctx.fillStyle = cur.owner === 'me' ? '#F3EAD8' : '#D8C7A8';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
      }
      /* throw line */
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(L + 6, B - 52); ctx.lineTo(R - 6, B - 52); ctx.stroke();
      ctx.setLineDash([]);
      /* header: whose cups these are and how many are left */
      var aliveN = 0, ci;
      for (ci = 0; ci < cups.length; ci++) { if (cups[ci].alive) { aliveN++; } }
      ctx.fillStyle = '#0B1424';
      ctx.fillRect(0, 0, W, HDR);
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#E86A5D';
      ctx.fillText(UI.t('cp_cups') + ' ' + aliveN, R, 18);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#E7EEF7';
      ctx.fillText(UI.t('cp_mine') + ' ' + (BALLS - thrown.me), L, 18);
      ctx.textAlign = 'left';

      /* aim */
      if (aim && cur && !over) {
        var pw = Math.min(1, aim.len / 80);
        var power = pw * MAXPOWER;
        var pvx = aim.dx * power, pvy = aim.dy * power;
        var px2 = cur.x, py2 = cur.y, k;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (k = 0; k < 26; k++) {
          px2 += pvx; py2 += pvy;
          pvx *= FRICTION; pvy *= FRICTION;
          if (px2 < L || px2 > R || py2 < T || py2 > B) { break; }
          if (k % 2 === 0) { ctx.fillRect(px2 - 1.2, py2 - 1.2, 2.4, 2.4); }
        }
        ctx.fillStyle = pw > 0.85 ? '#F07B7B' : (pw > 0.5 ? '#F2C94C' : '#4ED07C');
        ctx.fillRect(10, H - 6, (W - 20) * pw, 4);
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (dt > 0) { step(); }
      draw();
      if (moving()) {
        raf = window.requestAnimationFrame(loop);
      } else {
        raf = null; lastT = 0;
        /* the ball either stopped or dropped in a cup: either way the throw is over */
        if (cur && !settling) {
          settling = true;
          window.setTimeout(function () { endThrow(); }, 140);
        }
      }
    }

    function toBoard(ev) {
      var rect = cv.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
    }
    function myTurn() { return !over && cur && (turn === 'me' || twoP) && cur.vx === 0 && cur.vy === 0; }

    function onDown(ev) {
      if (!myTurn()) { return; }
      var pt = toBoard(ev);
      if (Math.abs(pt.y - cur.y) > 70) { return; }
      drag = { x: pt.x, y: pt.y, sx: cur.x };
      aim = { dx: 0, dy: -1, len: 0 };
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag || !myTurn()) { return; }
      var pt = toBoard(ev);
      var dx = pt.x - drag.x, dy = pt.y - drag.y;
      cur.x = Math.max(L + BALL_R + 4, Math.min(R - BALL_R - 4, drag.sx + dx * 0.5));
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 2) { aim = { dx: (dx / len) * 0.45, dy: -1, len: len }; }
      draw();
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !myTurn()) { drag = null; return; }
      if (aim && aim.len > 8) {
        var power = Math.min(1, aim.len / 85) * MAXPOWER;
        var d = Math.sqrt(aim.dx * aim.dx + aim.dy * aim.dy) || 1;
        cur.vx = aim.dx / d * power;
        cur.vy = aim.dy / d * power;
        UI.beep('flip');
        lastT = 0;
        if (raf) { window.cancelAnimationFrame(raf); }
        raf = window.requestAnimationFrame(loop);
      }
      drag = null;
      aim = null;
      draw();
      ev.preventDefault();
    }

    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    window.__cpState = function () {
      var alive = 0, i;
      for (i = 0; i < cups.length; i++) { if (cups[i].alive) { alive++; } }
      return { me: sunk.me, foe: sunk.foe, thrownMe: thrown.me, thrownFoe: thrown.foe, turn: turn, cups: alive, over: over, vx: cur ? Math.round(cur.vx * 100) / 100 : null, vy: cur ? Math.round(cur.vy * 100) / 100 : null, settling: settling };
    };
    window.__cpThrow = function (vx, vy) {
      if (!cur) { return; }
      cur.vx = vx; cur.vy = vy; lastT = 0;
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    };

    reset();
    updateStatus();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    draw();

    return {
      hint: function () { UI.toast(UI.t('cp_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
