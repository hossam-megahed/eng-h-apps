/* Basketball: flick shots at a hoop, ten shots each, solo, versus the computer or two players. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['basketball'] = {
  start: function (root, opts, api) {
    var W = 340, H = 380;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var GROUND = H - 34;
    var BALL = { x: 62, y: GROUND - 15, r: 11 };
    var RIM_Y = 156, RIM_W = 46;
    var GRAV = 0.42;
    var SHOTS = 10;
    var rimBase = W - 116;
    var moveAmp = diff === 'easy' ? 0 : (diff === 'medium' ? 24 : 40);
    var moveSpeed = diff === 'easy' ? 0 : (diff === 'medium' ? 0.016 : 0.026);
    var aiErr = diff === 'easy' ? 0.5 : (diff === 'medium' ? 0.3 : 0.16);

    var shotsMe = 0, shotsFoe = 0, scoreMe = 0, scoreFoe = 0;
    var turn = 'me', over = false;
    var ball = null, drag = null, aim = null, raf = null, lastT = 0, t = 0;
    var flash = 0, msg = '', aiTimer = null;

    root.innerHTML = '<div class="bk-wrap"><canvas id="bkc" class="bk-canvas"></canvas>' +
      '<div class="muted center mt6" id="bkhint">' + UI.esc(UI.t('bk_hint')) + '</div></div>';
    var cv = root.querySelector('#bkc');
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

    function hoopX() {
      return rimBase + (moveAmp ? Math.sin(t * moveSpeed) * moveAmp : 0);
    }
    function boardX() { return hoopX() + RIM_W / 2 + 8; }

    function resetBall() {
      ball = null;
      drag = null;
      aim = null;
      BALL.x = 62;
      BALL.y = GROUND - 15;
    }

    function shotsLeft() {
      return turn === 'me' ? SHOTS - shotsMe : SHOTS - shotsFoe;
    }

    function endShot(hit, pts, mine) {
      if (hit) {
        if (mine) { scoreMe += pts; } else { scoreFoe += pts; }
        UI.beep('score');
        UI.vibrate(22);
        flash = 18;
        msg = '+' + pts;
      } else {
        UI.beep('lose');
        msg = UI.t('bk_miss');
      }
      if (mine) { shotsMe++; } else { shotsFoe++; }
      updateStatus();
      if (shotsMe >= SHOTS && shotsFoe >= SHOTS) { finish(); return; }
      if (mine && shotsMe >= SHOTS) { turn = 'foe'; }
      else if (!mine && shotsFoe >= SHOTS) { turn = 'me'; }
      resetBall();
      draw();
      if (turn === 'foe' && !twoP) { aiTimer = window.setTimeout(aiShoot, 700); }
    }

    function finish() {
      over = true;
      var win = scoreMe > scoreFoe;
      var drawRes = scoreMe === scoreFoe;
      var title = drawRes ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + scoreMe + ' - ' + scoreFoe, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: scoreMe + ' - ' + scoreFoe });
    }

    function updateStatus() {
      if (over) { return; }
      var who = turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      api.status(scoreMe + ' - ' + scoreFoe + '  ·  ' + who + '  ·  ' + UI.t('bk_shots') + ' ' + shotsLeft());
    }

    function shoot(vx, vy, mine) {
      ball = { x: BALL.x, y: BALL.y, vx: vx, vy: vy, scored: false, mine: mine };
      lastT = 0;
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    }

    /* the computer works out the arc it needs, then misses by a little */
    function aiShoot() {
      if (over || turn !== 'foe') { return; }
      var hx = hoopX();
      var dx = hx - BALL.x;
      var dy = (RIM_Y - 4) - BALL.y;
      var best = null, bestErr = 1e9, i;
      for (i = 0; i < 60; i++) {
        var vx = 4.4 + i * 0.08;
        var tf = dx / vx;
        var vy = (dy - 0.5 * GRAV * tf * tf) / tf;
        var apex = Math.abs(vy) / GRAV;
        if (apex > tf) { continue; }
        var err = Math.abs(vy + 9);
        if (err < bestErr) { bestErr = err; best = { vx: vx, vy: vy }; }
      }
      if (!best) { best = { vx: 5.6, vy: -12.5 }; }
      var jitter = 1 + (Math.random() - 0.5) * aiErr * 2;
      shoot(best.vx * jitter, best.vy * jitter, false);
    }

    function step() {
      if (!ball) { return; }
      var i;
      for (i = 0; i < 3; i++) {
        var prevY = ball.y, prevX = ball.x;
        ball.x += ball.vx / 3;
        ball.y += ball.vy / 3;
        ball.vy += GRAV / 3;
        var hx = hoopX();
        if (!ball.scored && prevY <= RIM_Y && ball.y > RIM_Y && ball.vy > 0) {
          var mid = (prevX + ball.x) / 2;
          if (mid > hx - RIM_W / 2 && mid < hx + RIM_W / 2) {
            ball.scored = true;
            endShot(true, 2, ball.mine);
            return;
          }
        }
        var bx = boardX();
        if (ball.x + BALL.r > bx && ball.y > RIM_Y - 58 && ball.y < RIM_Y + 10) {
          ball.x = bx - BALL.r;
          ball.vx = -Math.abs(ball.vx) * 0.5;
        }
        if (ball.y + BALL.r > GROUND) {
          ball.y = GROUND - BALL.r;
          endShot(false, 0, ball.mine);
          return;
        }
        if (ball.x > W + 40 || ball.x < -40) { endShot(false, 0, ball.mine); return; }
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      t++;
      if (dt > 0) { step(); }
      draw();
      if (ball) { raf = window.requestAnimationFrame(loop); }
      else { raf = null; lastT = 0; }
    }

    function drawCourt() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0E1A2C'); g.addColorStop(1, '#0A1220');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      /* court floor */
      ctx.fillStyle = '#5A3A1E';
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();
      /* three point arc and free throw line, drawn on the floor plane */
      ctx.strokeStyle = 'rgba(232,184,75,0.55)';
      ctx.lineWidth = 2;
      var hx = hoopX();
      ctx.beginPath();
      ctx.ellipse(hx - 30, GROUND, 96, 16, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(hx - 150, GROUND - 14);
      ctx.lineTo(hx - 150, GROUND);
      ctx.stroke();
    }

    function drawHoop() {
      var hx = hoopX();
      var bx = boardX();
      /* backboard: a rectangle standing behind the rim */
      ctx.fillStyle = 'rgba(220,230,242,0.16)';
      ctx.fillRect(bx, RIM_Y - 62, 12, 74);
      ctx.strokeStyle = '#DCE6F2';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, RIM_Y - 62, 12, 74);
      /* inner square */
      ctx.strokeStyle = 'rgba(232,106,93,0.9)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx - 1, RIM_Y - 30, 14, 26);
      /* rim, attached to the board */
      ctx.strokeStyle = flash > 0 ? '#F2C94C' : '#E8873C';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(hx - RIM_W / 2, RIM_Y);
      ctx.lineTo(bx, RIM_Y);
      ctx.stroke();
      /* net */
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      var k;
      for (k = 0; k <= 5; k++) {
        ctx.beginPath();
        ctx.moveTo(hx - RIM_W / 2 + (RIM_W / 5) * k, RIM_Y);
        ctx.lineTo(hx - RIM_W / 2 + 7 + ((RIM_W - 14) / 5) * k, RIM_Y + 24);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(hx - RIM_W / 2 + 7, RIM_Y + 24);
      ctx.lineTo(hx + RIM_W / 2 - 7, RIM_Y + 24);
      ctx.stroke();
      if (flash > 0) { flash--; }
    }

    function drawBall(x, y) {
      ctx.beginPath(); ctx.arc(x, y, BALL.r, 0, Math.PI * 2);
      ctx.fillStyle = '#E8873C'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - BALL.r, y); ctx.lineTo(x + BALL.r, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - BALL.r); ctx.lineTo(x, y + BALL.r); ctx.stroke();
    }

    function draw() {
      drawCourt();
      drawHoop();
      if (!ball) { drawBall(BALL.x, BALL.y); } else { drawBall(ball.x, ball.y); }

      if (aim && !ball) {
        var pw = Math.min(1, aim.len / 85);
        var power = pw * 13 + 3;
        var pvx = aim.dx * power, pvy = aim.dy * power;
        var px2 = BALL.x, py2 = BALL.y, i;
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (i = 0; i < 34; i++) {
          px2 += pvx; py2 += pvy; pvy += GRAV;
          if (py2 > GROUND || px2 > W || py2 < 0) { break; }
          if (i % 2 === 0) { ctx.fillRect(px2 - 1.2, py2 - 1.2, 2.4, 2.4); }
        }
        ctx.fillStyle = pw > 0.85 ? '#F07B7B' : (pw > 0.5 ? '#F2C94C' : '#4ED07C');
        ctx.fillRect(10, H - 7, (W - 20) * pw, 4);
      }

      if (msg) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(msg, W / 2, 40);
        ctx.textAlign = 'left';
      }
    }

    function toBoard(ev) {
      var rect = cv.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
    }
    function canAim() { return !over && !ball && (turn === 'me' || twoP) && shotsLeft() > 0; }

    function onDown(ev) {
      if (!canAim()) { return; }
      var pt = toBoard(ev);
      drag = pt;
      aim = { dx: 1, dy: -1, len: 0 };
      draw();
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag) { return; }
      var pt = toBoard(ev);
      var dx = pt.x - drag.x, dy = pt.y - drag.y;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 2) { aim = { dx: dx / len, dy: dy / len, len: len }; draw(); }
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !canAim()) { drag = null; return; }
      if (aim && aim.len > 10) {
        var power = Math.min(1, aim.len / 85) * 13 + 3;
        var ux = aim.dx, uy = aim.dy;
        drag = null; aim = null; msg = '';
        shoot(ux * power, uy * power, turn === 'me');
        ev.preventDefault();
        return;
      }
      drag = null;
      ev.preventDefault();
    }

    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    window.__bkState = function () {
      return { me: scoreMe, foe: scoreFoe, shotsMe: shotsMe, shotsFoe: shotsFoe, turn: turn, over: over,
        ball: !!ball, hoop: Math.round(hoopX()), bx: ball ? Math.round(ball.x) : -1, by: ball ? Math.round(ball.y) : -1 };
    };
    window.__bkShoot = function (vx, vy, mine) { msg = ''; shoot(vx, vy, mine !== false); };
    window.__bkAI = function () { aiShoot(); };

    resetBall();
    updateStatus();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    draw();

    return {
      hint: function () { UI.toast(UI.t('bk_hint')); },
      destroy: function () {
        over = true;
        if (aiTimer) { window.clearTimeout(aiTimer); }
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
