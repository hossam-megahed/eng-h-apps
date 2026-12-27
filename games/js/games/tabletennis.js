/* Table tennis: paddle vs AI or two players, first to 11. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['table-tennis'] = {
  start: function (root, opts, api) {
    var W = 340, H = 440;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var PW = 10, PH = 64, R = 7;
    var p1 = { y: H / 2 - PH / 2 }, p2 = { y: H / 2 - PH / 2 };
    var ball = { x: W / 2, y: H / 2, vx: 0, vy: 0 };
    var s1 = 0, s2 = 0, over = false, serving = true, serveDelay = 0;
    var speed = diff === 'easy' ? 4.2 : (diff === 'medium' ? 5.4 : 6.6);
    var aiSpeed = diff === 'easy' ? 2.6 : (diff === 'medium' ? 4.2 : 5.8);
    var TARGET = 11;

    root.innerHTML = '<div class="tt-wrap"><div class="tt-score" id="ttscore"></div>' +
      '<canvas id="ttc" class="tt-canvas"></canvas>' +
      '<div class="muted center mt6">' + UI.esc(UI.t('drag_paddle')) + '</div></div>';
    var cv = root.querySelector('#ttc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = '100%'; cv.style.height = 'auto';
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    function resetBall(dir) {
      ball.x = W / 2; ball.y = H / 2 + (Math.random() - 0.5) * 120;
      ball.vx = dir * speed; ball.vy = (Math.random() - 0.5) * 3.2;
      serving = false;
    }

    function score(who) {
      if (who === 1) { s1++; } else { s2++; }
      UI.beep(who === 1 ? 'score' : 'lose');
      UI.vibrate(20);
      updateScore();
      if (s1 >= TARGET || s2 >= TARGET) {
        over = true;
        var title = s1 >= TARGET ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
        api.status(title + ' ' + s1 + ' - ' + s2, s1 >= TARGET ? 'status-win' : 'status-lose');
        api.finish({ outcome: (s1 >= TARGET || twoP) ? 'win' : 'lose', title: title, sub: s1 + ' - ' + s2 });
        return;
      }
      ball.x = W / 2; ball.y = H / 2; ball.vx = 0; ball.vy = 0;
      serveDelay = 60;
      serving = true;
    }

    function updateScore() {
      var el = root.querySelector('#ttscore');
      if (el) { el.innerHTML = '<span dir="ltr">' + s1 + ' - ' + s2 + '</span>'; }
      api.status(UI.t('win_target') + ' ' + TARGET);
    }

    function step() {
      if (over) { return; }
      if (serveDelay > 0) {
        serveDelay--;
        if (serveDelay === 0) { resetBall(Math.random() < 0.5 ? -1 : 1); }
        return;
      }
      ball.x += ball.vx; ball.y += ball.vy;
      if (ball.y < R) { ball.y = R; ball.vy = -ball.vy; UI.beep('tap'); }
      if (ball.y > H - R) { ball.y = H - R; ball.vy = -ball.vy; UI.beep('tap'); }
      /* player paddle */
      if (ball.vx < 0 && ball.x - R < PW + 6 && ball.x > 0) {
        if (ball.y > p1.y && ball.y < p1.y + PH) {
          ball.x = PW + 6 + R;
          ball.vx = Math.abs(ball.vx) * 1.04;
          ball.vy += ((ball.y - (p1.y + PH / 2)) / (PH / 2)) * 3.4;
          UI.beep('tap');
        }
      }
      if (ball.vx > 0 && ball.x + R > W - PW - 6 && ball.x < W) {
        if (ball.y > p2.y && ball.y < p2.y + PH) {
          ball.x = W - PW - 6 - R;
          ball.vx = -Math.abs(ball.vx) * 1.04;
          ball.vy += ((ball.y - (p2.y + PH / 2)) / (PH / 2)) * 3.4;
          UI.beep('tap');
        }
      }
      if (ball.x < -R) { score(2); }
      if (ball.x > W + R) { score(1); }
      /* AI paddle */
      if (!twoP) {
        var targetY = ball.vx > 0 ? ball.y - PH / 2 : H / 2 - PH / 2;
        var d = targetY - p2.y;
        if (Math.abs(d) > 2) { p2.y += (d > 0 ? 1 : -1) * Math.min(aiSpeed, Math.abs(d)); }
      }
      if (p1.y < 0) { p1.y = 0; }
      if (p1.y > H - PH) { p1.y = H - PH; }
      if (p2.y < 0) { p2.y = 0; }
      if (p2.y > H - PH) { p2.y = H - PH; }
    }

    function draw() {
      ctx.fillStyle = '#0B1B33';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(120,160,220,.35)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, W - 4, H - 4);
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(W / 2, 6); ctx.lineTo(W / 2, H - 6);
      ctx.stroke();
      ctx.setLineDash([]);
      /* paddles */
      ctx.fillStyle = '#4E9BF5';
      ctx.fillRect(4, p1.y, PW, PH);
      ctx.fillStyle = '#E8B84B';
      ctx.fillRect(W - PW - 4, p2.y, PW, PH);
      /* ball */
      ctx.beginPath();
      ctx.fillStyle = '#FFFFFF';
      ctx.arc(ball.x, ball.y, R, 0, Math.PI * 2);
      ctx.fill();
      if (serveDelay > 0) {
        ctx.fillStyle = 'rgba(234,240,250,.8)';
        ctx.font = 'bold 14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(UI.t('get_ready'), W / 2, H / 2 - 20);
      }
    }

    var raf = null;
    function loop() {
      step();
      draw();
      if (!over) {
        raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(loop, 16);
      }
    }

    function movePaddle(ev) {
      if (over) { return; }
      ev.preventDefault();
      var r = cv.getBoundingClientRect();
      var cy = (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
      var y = (cy - r.top) * (H / r.height) - PH / 2;
      if (twoP) {
        var cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
        var x = (cx - r.left) * (W / r.width);
        if (x > W / 2) { p2.y = y; } else { p1.y = y; }
      } else {
        p1.y = y;
      }
    }

    cv.addEventListener('touchstart', movePaddle, false);
    cv.addEventListener('touchmove', movePaddle, false);
    cv.addEventListener('mousemove', movePaddle, false);
    cv.addEventListener('mousedown', movePaddle, false);

    updateScore();
    serveDelay = 50;
    loop();

    return {
      destroy: function () {
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        cv.removeEventListener('touchstart', movePaddle, false);
        cv.removeEventListener('touchmove', movePaddle, false);
        cv.removeEventListener('mousemove', movePaddle, false);
        cv.removeEventListener('mousedown', movePaddle, false);
      }
    };
  }
};
