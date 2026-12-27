/* Tennis: full court, net, rallies, 15/30/40/Game scoring with deuce.
   Drag inside your half to run; the racket swings on its own when the ball is in reach. ES5 only. */
var Games = Games || window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.tennis = {
  start: function (root, opts, api) {
    var W = 340, H = 520;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var CL = 30, CR = W - 30, CT = 34, CB = H - 34;
    var NET_Y = H / 2;
    var G = 0.34;

    var ball = { x: W / 2, y: H - 90, vx: 0, vy: 0, h: 0, vh: 0, live: false, lastHit: '' };
    var me = { x: W / 2, y: H - 90, vx: 0, py: H - 90, px: W / 2 };
    var foe = { x: W / 2, y: 90, vx: 0, py: 90, px: W / 2 };
    var REACH = 40;

    var ptsMe = 0, ptsFoe = 0, gamesMe = 0, gamesFoe = 0;
    var state = 'serve';           /* serve | rally | point | over */
    var server = 'me', msg = '', msgT = 0, over = false;
    var bounces = 0, lastSide = '', raf = null, dragging = false;
    var aiSpeed = diff === 'easy' ? 2.6 : (diff === 'medium' ? 3.9 : 5.1);
    var aiErr = diff === 'easy' ? 34 : (diff === 'medium' ? 18 : 8);
    var GAMES_TO_WIN = 4;

    root.innerHTML = '<div class="tn-wrap">' +
      '<div class="tn-score">' +
      '<span class="tn-col"><span id="tnme" class="tn-num">0</span><span class="tn-lbl">' + UI.esc(UI.t('tn_you')) + '</span></span>' +
      '<span class="tn-dash">-</span>' +
      '<span class="tn-col"><span id="tnfoe" class="tn-num">0</span><span class="tn-lbl">' + UI.esc(UI.t('tn_foe')) + '</span></span>' +
      '</div>' +
      '<div class="tn-sets" id="tnsets"></div>' +
      '<canvas id="tnc" class="tn-canvas"></canvas>' +
      '<div class="muted center mt6">' + UI.esc(twoP ? UI.t('tn_hint2') : UI.t('tn_hint')) + '</div></div>';
    var cv = root.querySelector('#tnc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = '100%'; cv.style.height = 'auto';
    var ctx = cv.getContext('2d');

    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 46;
      var top = cv.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh;
      var dispW = cv.clientWidth || W;
      var scale = dispW / W;
      H = Math.round(Math.max(240, Math.min(600, avail / scale)));
      NET_Y = H / 2;
      CB = H - 34;
      me.y = Math.min(me.y, H - 60);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      var guard = 0;
      while (guard < 5) {
        var f = document.querySelector('.gfoot');
        var over = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (over <= 0 || H <= 240) { break; }
        H = Math.max(240, H - Math.ceil(over / scale) - 3);
        NET_Y = H / 2;
        CB = H - 34;
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        guard++;
      }
    }

    function ptName(n) {
      if (n === 0) { return '0'; }
      if (n === 1) { return '15'; }
      if (n === 2) { return '30'; }
      if (n === 3) { return '40'; }
      return 'A';
    }

    function updateScore() {
      var a = root.querySelector('#tnme'), b = root.querySelector('#tnfoe');
      var meTxt = ptName(ptsMe), foeTxt = ptName(ptsFoe);
      if (ptsMe >= 3 && ptsFoe >= 3 && ptsMe === ptsFoe) { meTxt = '40'; foeTxt = '40'; }
      if (a) { a.innerHTML = meTxt; }
      if (b) { b.innerHTML = foeTxt; }
      var s = root.querySelector('#tnsets');
      if (s) {
        s.innerHTML = UI.esc(UI.t('tn_games')) + ' <span dir="ltr">' + gamesMe + ' - ' + gamesFoe + '</span>';
      }
      if (over) { return; }
      var line = UI.t('tn_you') + ' ' + meTxt + '  ·  ' + UI.t('tn_foe') + ' ' + foeTxt;
      if (state === 'serve') {
        line += '  ·  ' + UI.t('tn_serve') + ': ' + (server === 'me' ? UI.t('you') : UI.t('tn_foe'));
      }
      if (msg) { line += '  ·  ' + msg; }
      api.status(line);
    }

    function resetPositions() {
      me.x = W / 2; me.y = CB - 34; me.px = me.x; me.py = me.y;
      foe.x = W / 2; foe.y = CT + 34; foe.px = foe.x; foe.py = foe.y;
    }

    function toServe(who) {
      state = 'serve';
      server = who;
      ball.live = false;
      ball.h = 0; ball.vh = 0;
      ball.x = who === 'me' ? me.x : foe.x;
      ball.y = who === 'me' ? me.y - 16 : foe.y + 16;
      bounces = 0;
      msg = '';
      updateScore();
      if (who === 'foe') { window.setTimeout(aiServe, 700); }
    }

    function aiServe() {
      if (over || state !== 'serve' || server !== 'foe') { return; }
      launch(foe.x, foe.y + 10, W / 2 + (Math.random() - 0.5) * 120, CB - 80, 0.9);
    }

    function launch(fromX, fromY, toX, toY, arc) {
      var dx = toX - fromX, dy = toY - fromY;
      var dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var speed = 7.4;
      var T = Math.max(18, dist / speed);
      ball.x = fromX; ball.y = fromY;
      ball.vx = dx / T;
      ball.vy = dy / T;
      ball.h = 0;
      ball.vh = G * T * 0.5 * (arc || 1) * 1.7;
      ball.live = true;
      ball.lastHit = '';
      state = 'rally';
      bounces = 0;
      UI.beep('racket');
      updateScore();
    }

    function addPoint(winner) {
      if (state === 'point' || over) { return; }
      state = 'point';
      ball.live = false;
      if (winner === 'me') { ptsMe++; } else { ptsFoe++; }
      msg = winner === 'me' ? UI.t('tn_point_you') : UI.t('tn_point_foe');
      msgT = 60;
      UI.beep(winner === 'me' ? 'score' : 'lose');
      UI.vibrate(winner === 'me' ? 18 : 26);

      /* game / set */
      var win = null;
      if ((ptsMe >= 4 || ptsFoe >= 4) && Math.abs(ptsMe - ptsFoe) >= 2) {
        win = ptsMe > ptsFoe ? 'me' : 'foe';
        if (win === 'me') { gamesMe++; } else { gamesFoe++; }
        ptsMe = 0; ptsFoe = 0;
        msg = win === 'me' ? UI.t('tn_game_you') : UI.t('tn_game_foe');
        msgT = 80;
        UI.beep(win === 'me' ? 'win' : 'lose');
        if (gamesMe >= GAMES_TO_WIN || gamesFoe >= GAMES_TO_WIN) {
          over = true;
          var meWin = gamesMe >= GAMES_TO_WIN;
          var title = meWin ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
          api.status(title + '  ' + gamesMe + ' - ' + gamesFoe, meWin ? 'status-win' : 'status-lose');
          api.finish({ outcome: meWin ? 'win' : 'lose', title: title, sub: gamesMe + ' - ' + gamesFoe });
          updateScore();
          return;
        }
      }
      updateScore();
      window.setTimeout(function () {
        if (over) { return; }
        msg = '';
        resetPositions();
        toServe(winner);
      }, 1200);
    }

    function tryHit(who) {
      var p = who === 'me' ? me : foe;
      var dx = ball.x - p.x, dy = ball.y - p.y;
      if (dx * dx + dy * dy > REACH * REACH) { return false; }
      if (ball.h > 34) { return false; }
      if (who === 'me' && ball.y < NET_Y - 6) { return false; }
      if (who === 'foe' && ball.y > NET_Y + 6) { return false; }

      /* aim: cross-court by default, adjusted by where the ball met the racket */
      var aimX, aimY;
      if (who === 'me') {
        aimX = W / 2 + (ball.x - W / 2) * 0.55 + (Math.random() - 0.5) * 30;
        aimY = CT + 60 + Math.random() * 70;
      } else {
        aimX = W / 2 + (ball.x - W / 2) * 0.55 + (Math.random() - 0.5) * aiErr * 2;
        aimY = CB - 60 - Math.random() * 70;
      }
      aimX = Math.max(CL + 16, Math.min(CR - 16, aimX));
      aimY = Math.max(CT + 40, Math.min(CB - 40, aimY));
      launch(ball.x, ball.y, aimX, aimY, 0.9);
      bounces = 0;
      return true;
    }

    function stepPhysics() {
      if (!ball.live) { return; }
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.h += ball.vh;
      ball.vh -= G;
      if (ball.h <= 0) {
        ball.h = 0;
        ball.vh = -ball.vh * 0.55;
        if (Math.abs(ball.vh) < 0.5) { ball.vh = 0; }
        bounces++;
        UI.beep('tap');
        if (bounces >= 2) {
          /* two bounces on one side loses the point */
          addPoint(ball.y > NET_Y ? 'foe' : 'me');
          return;
        }
      }
      /* out of the court */
      if (ball.x < CL - 12 || ball.x > CR + 12 || ball.y < CT - 26 || ball.y > CB + 26) {
        addPoint(ball.y > NET_Y ? 'foe' : 'me');
        return;
      }
      /* net */
      if (Math.abs(ball.y - NET_Y) < 6 && ball.h < 16) {
        addPoint(ball.y > NET_Y ? 'foe' : 'me');
        UI.beep('net');
        return;
      }
      if (ball.y < NET_Y) { lastSide = 'foe'; } else { lastSide = 'me'; }
      if (ball.y > NET_Y) { tryHit('me'); } else { tryHit('foe'); }
    }

    function aiMove() {
      if (!ball.live) {
        foe.x += (W / 2 - foe.x) * 0.06;
        foe.y += (CT + 34 - foe.y) * 0.06;
        return;
      }
      var targetX = ball.x, targetY = CT + 40;
      if (ball.vy < 0) {
        /* the ball is coming: run to where it will land */
        var t = (ball.y - (CT + 50)) / (-ball.vy || 1);
        targetX = ball.x + ball.vx * Math.min(t, 40);
        targetY = Math.max(CT + 24, ball.y - 24);
      }
      targetX = Math.max(CL + 16, Math.min(CR - 16, targetX));
      var dx = targetX - foe.x, dy = targetY - foe.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > 1) {
        var step = Math.min(aiSpeed, d);
        foe.x += dx / d * step;
        foe.y += dy / d * step;
      }
    }

    /* ---------- drawing ---------- */
    function drawCourt() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0C2E4E');
      g.addColorStop(0.5, '#123F66');
      g.addColorStop(1, '#0C2E4E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      /* court surface */
      var cg = ctx.createLinearGradient(CL, CT, CR, CB);
      cg.addColorStop(0, '#1E6FA8');
      cg.addColorStop(1, '#15537F');
      ctx.fillStyle = cg;
      ctx.fillRect(CL, CT, CR - CL, CB - CT);

      ctx.strokeStyle = 'rgba(255,255,255,.92)';
      ctx.lineWidth = 2;
      ctx.strokeRect(CL, CT, CR - CL, CB - CT);
      /* singles lines */
      var inset = 20;
      ctx.strokeStyle = 'rgba(255,255,255,.65)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(CL + inset, CT); ctx.lineTo(CL + inset, CB);
      ctx.moveTo(CR - inset, CT); ctx.lineTo(CR - inset, CB);
      ctx.stroke();
      /* service boxes */
      var sTop = CT + (NET_Y - CT) * 0.42;
      var sBot = CB - (CB - NET_Y) * 0.42;
      ctx.beginPath();
      ctx.moveTo(CL, sTop); ctx.lineTo(CR, sTop);
      ctx.moveTo(CL, sBot); ctx.lineTo(CR, sBot);
      ctx.moveTo(W / 2, sTop); ctx.lineTo(W / 2, sBot);
      ctx.stroke();

      /* net */
      ctx.fillStyle = 'rgba(255,255,255,.16)';
      ctx.fillRect(CL, NET_Y - 5, CR - CL, 10);
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(CL, NET_Y); ctx.lineTo(CR, NET_Y);
      ctx.stroke();
      var i;
      ctx.strokeStyle = 'rgba(255,255,255,.30)';
      ctx.lineWidth = 1;
      for (i = CL; i < CR; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, NET_Y - 5); ctx.lineTo(i, NET_Y + 5);
        ctx.stroke();
      }
      /* posts */
      ctx.fillStyle = '#EAF0FA';
      ctx.fillRect(CL - 4, NET_Y - 8, 4, 16);
      ctx.fillRect(CR, NET_Y - 8, 4, 16);
    }

    function drawPlayer(p, color, ring) {
      var r = 9;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.ellipse(p.x + 1.5, p.y + 2.5, r, r * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
      var g = ctx.createRadialGradient(p.x - 3, p.y - 4, 2, p.x, p.y, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, color);
      ctx.beginPath();
      ctx.fillStyle = g;
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      /* racket reach ring */
      ctx.beginPath();
      ctx.strokeStyle = ring;
      ctx.lineWidth = 1.4;
      ctx.arc(p.x, p.y, REACH * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }

    function drawBall() {
      var bx = ball.x, by = ball.y - ball.h * 0.45;
      /* shadow on the ground */
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,' + (0.34 - Math.min(0.22, ball.h / 220)) + ')';
      ctx.ellipse(ball.x, ball.y, 5 - Math.min(2.4, ball.h / 60), 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      var r = 4.6 + Math.min(3.2, ball.h / 42);
      var g = ctx.createRadialGradient(bx - 1.6, by - 1.8, 0.6, bx, by, r);
      g.addColorStop(0, '#F7FF8A');
      g.addColorStop(1, '#C6D93B');
      ctx.beginPath();
      ctx.fillStyle = g;
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawMsg() {
      if (msgT <= 0 || !msg) { return; }
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      var w = Math.min(W - 40, ctx.measureText(msg).width + 36);
      ctx.fillStyle = 'rgba(6,14,26,.85)';
      ctx.fillRect(W / 2 - w / 2, NET_Y - 46, w, 34);
      ctx.fillStyle = '#E8B84B';
      ctx.fillText(msg, W / 2, NET_Y - 23);
    }

    function rr(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function draw() {
      drawCourt();
      drawPlayer(foe, '#E85D5D', 'rgba(232,93,93,.35)');
      drawPlayer(me, '#4E9BF5', 'rgba(78,155,245,.35)');
      if (ball.live || state === 'serve') { drawBall(); }
      drawMsg();
      if (state === 'serve' && server === 'me' && !over) {
        ctx.font = 'bold 12.5px sans-serif';
        ctx.textAlign = 'center';
        var tw = ctx.measureText(UI.t('tn_tap_serve')).width + 22;
        ctx.fillStyle = 'rgba(6,14,26,.82)';
        rr(W / 2 - tw / 2, H - 26, tw, 20, 8);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.92)';
        ctx.fillText(UI.t('tn_tap_serve'), W / 2, H - 12);
      }
    }

    function loop() {
      if (msgT > 0) { msgT--; if (msgT === 0) { msg = ''; updateScore(); } }
      if (!over && state === 'rally') { stepPhysics(); }
      if (!twoP) { aiMove(); }
      /* player velocity for a little swing feel */
      me.vx = me.x - me.px; me.px = me.x; me.py = me.y;
      draw();
      if (!over) {
        raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(loop, 16);
      }
    }

    /* ---------- input ---------- */
    function toLocal(ev) {
      var r = cv.getBoundingClientRect();
      var t = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      return { x: (t.clientX - r.left) * (W / r.width), y: (t.clientY - r.top) * (H / r.height) };
    }

    function onDown(ev) {
      if (over) { return; }
      ev.preventDefault();
      if (state === 'serve' && server === 'me') {
        var p = toLocal(ev);
        if (p.y > NET_Y) {
          launch(me.x, me.y - 14, W / 2 + (Math.random() - 0.5) * 110, CT + 80, 0.95);
          return;
        }
      }
      dragging = true;
      onMove(ev);
    }

    function onMove(ev) {
      if (!dragging) { return; }
      ev.preventDefault();
      var p = toLocal(ev);
      if (twoP) {
        if (p.y > NET_Y) {
          me.x = Math.max(CL + 14, Math.min(CR - 14, p.x));
          me.y = Math.max(NET_Y + 26, Math.min(CB - 8, p.y));
        } else {
          foe.x = Math.max(CL + 14, Math.min(CR - 14, p.x));
          foe.y = Math.max(CT + 8, Math.min(NET_Y - 26, p.y));
        }
      } else {
        me.x = Math.max(CL + 14, Math.min(CR - 14, p.x));
        me.y = Math.max(NET_Y + 26, Math.min(CB - 8, p.y));
      }
    }

    function onUp(ev) {
      if (!dragging) { return; }
      dragging = false;
      ev.preventDefault();
    }

    cv.addEventListener('touchstart', onDown, false);
    cv.addEventListener('touchmove', onMove, false);
    cv.addEventListener('touchend', onUp, false);
    cv.addEventListener('mousedown', function (ev) { onDown(ev); cv.onmousemove = onMove; }, false);
    window.addEventListener('mouseup', function (ev) { if (dragging) { onUp(ev); } cv.onmousemove = null; }, false);

    /* ---------- go ---------- */
    resetPositions();
    updateScore();
    fitCanvas();
    resetPositions();
    draw();
    toServe('me');
    fitCanvas();
    draw();
    loop();

    return {
      hint: function () { UI.toast(UI.t('tn_hint')); },
      destroy: function () {
        over = true;
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        cv.onmousemove = null;
      }
    };
  }
};
