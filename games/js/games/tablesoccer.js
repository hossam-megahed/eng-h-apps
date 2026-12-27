/* Table soccer (foosball): top-down table, four rods a side, ball physics, AI or two players. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['tablesoccer'] = {
  start: function (root, opts, api) {
    var W = 340, H = 424;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var TARGET = 5;

    var L = 10, R = W - 10, T = 10, B = H - 10, CX = W / 2, CY = H / 2;
    var GOAL = 92;
    var BR = 7, MR = 8.5;
    var MAXV = diff === 'easy' ? 7.5 : (diff === 'medium' ? 9 : 10.5);
    var aiSpeed = diff === 'easy' ? 0.9 : (diff === 'medium' ? 1.7 : 2.6);
    var aiErr = diff === 'easy' ? 34 : (diff === 'medium' ? 18 : 7);

    var ball = { x: CX, y: CY, vx: 0, vy: 0 };
    var idle = 0;
    var sMe = 0, sFoe = 0, over = false, wait = 40, lastT = 0, raf = null, flash = 0, flashTop = false;

    /* four rods each side: keeper(1), defence(2), midfield(5), attack(3) */
    function makeRods(team) {
      /* rods alternate from goal to goal: keeper 1, opponent attack 3, defence 2, opponent midfield 5,
         own midfield 5, opponent defence 2, attack 3, opponent keeper 1 */
      var rows = [{ n: 1, f: 0.10 }, { n: 2, f: 0.34 }, { n: 5, f: 0.54 }, { n: 3, f: 0.74 }];
      var out = [], i;
      for (i = 0; i < rows.length; i++) {
        var y = team === 'me' ? B - rows[i].f * (B - T) : T + rows[i].f * (B - T);
        out.push({ y: y, n: rows[i].n, x: 0, px: 0, vx: 0 });
      }
      return out;
    }
    var myRods = makeRods('me'), foeRods = makeRods('foe');

    root.innerHTML = '<div class="ts-wrap"><canvas id="tsc" class="ts-canvas"></canvas>' +
      '<div class="muted center mt6">' + UI.esc(UI.t('ts_drag')) + '</div></div>';
    var cv = root.querySelector('#tsc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var ctx = cv.getContext('2d');

    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = 10; R = W - 10; T = 10; B = H - 10; CX = W / 2; CY = H / 2;
      var i;
      for (i = 0; i < myRods.length; i++) { myRods[i].y = B - [0.10, 0.34, 0.54, 0.74][i] * (B - T); }
      for (i = 0; i < foeRods.length; i++) { foeRods[i].y = T + [0.10, 0.34, 0.54, 0.74][i] * (B - T); }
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
        var over = f2 ? f2.getBoundingClientRect().bottom - (window.innerHeight - 2) : 0;
        if (over <= 0 || h <= 200) { break; }
        h -= Math.ceil(over);
        cv.style.height = Math.round(h) + 'px';
        cv.style.width = Math.round(h * (W / H)) + 'px';
        guard++;
      }
      applySize();
    }

    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

    function manX(rod, i) {
      var span = (R - L) - 2 * MR - 8;
      var step = rod.n > 1 ? span / (rod.n - 1) : 0;
      var base = L + MR + 4 + (rod.n > 1 ? step * i : span / 2);
      return clamp(base + rod.x, L + MR, R - MR);
    }

    function resetBall(dir) {
      ball.x = CX; ball.y = CY;
      ball.vx = (Math.random() - 0.5) * 1.2;
      ball.vy = dir * 3.4;
      wait = 26;
    }

    function updateScore() {
      if (over) { return; }
      /* the score lives in the status pill: an isolated LTR run keeps 2 - 1 readable in Arabic */
      api.status(UI.t('ts_first') + ' ' + TARGET + '  ·  ' + sMe + ' - ' + sFoe);
    }

    function goal(scorerIsMe) {
      if (scorerIsMe) { sMe++; } else { sFoe++; }
      flash = 20; flashTop = scorerIsMe;
      UI.vibrate(30);
      UI.beep(scorerIsMe ? 'score' : 'lose');
      updateScore();
      if (sMe >= TARGET || sFoe >= TARGET) {
        over = true;
        var win = sMe >= TARGET;
        var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
        api.status(title + '  ' + sMe + ' - ' + sFoe, win ? 'status-win' : 'status-lose');
        api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: sMe + ' - ' + sFoe });
        return;
      }
      resetBall(scorerIsMe ? 1 : -1);
    }

    function walls() {
      if (ball.x - BR < L) { ball.x = L + BR; ball.vx = Math.abs(ball.vx) * 0.9; UI.beep('tap'); }
      if (ball.x + BR > R) { ball.x = R - BR; ball.vx = -Math.abs(ball.vx) * 0.9; UI.beep('tap'); }
      if (ball.y - BR < T) {
        if (Math.abs(ball.x - CX) < GOAL / 2) { goal(true); return; }
        ball.y = T + BR; ball.vy = Math.abs(ball.vy) * 0.9; UI.beep('tap');
      }
      if (ball.y + BR > B) {
        if (Math.abs(ball.x - CX) < GOAL / 2) { goal(false); return; }
        ball.y = B - BR; ball.vy = -Math.abs(ball.vy) * 0.9; UI.beep('tap');
      }
    }

    function hitRod(rod, team) {
      var i;
      for (i = 0; i < rod.n; i++) {
        var mx = manX(rod, i), my = rod.y;
        var dx = ball.x - mx, dy = ball.y - my;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= BR + MR || d === 0) { continue; }
        var nx = dx / d, ny = dy / d;
        ball.x = mx + nx * (BR + MR + 0.4);
        ball.y = my + ny * (BR + MR + 0.4);
        var push = clamp(2.4 + Math.abs(rod.vx) * 0.9, 2.4, MAXV);
        ball.vx = nx * push + rod.vx * 0.7;
        ball.vy = ny * push + (team === 'me' ? -1.6 : 1.6);
        var sp = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        if (sp > MAXV) { ball.vx = ball.vx / sp * MAXV; ball.vy = ball.vy / sp * MAXV; }
        UI.beep('flip');
        return;
      }
    }

    function step() {
      var i, k;
      for (k = 0; k < 3; k++) {
        ball.x += ball.vx / 3;
        ball.y += ball.vy / 3;
        walls();
        if (over) { return; }
        for (i = 0; i < myRods.length; i++) { hitRod(myRods[i], 'me'); if (over) { return; } }
        for (i = 0; i < foeRods.length; i++) { hitRod(foeRods[i], 'foe'); if (over) { return; } }
      }
      ball.vx *= 0.994; ball.vy *= 0.994;
      if (Math.abs(ball.vx) < 0.04) { ball.vx = 0; }
      if (Math.abs(ball.vy) < 0.04) { ball.vy = 0; }
      /* a ball that stopped between two rods gets a small nudge so the game never freezes */
      if (Math.abs(ball.vx) < 0.05 && Math.abs(ball.vy) < 0.05) {
        idle++;
        if (idle > 150) { ball.vx = (Math.random() - 0.5) * 1.6; ball.vy = (Math.random() - 0.5) * 1.6; idle = 0; }
      } else { idle = 0; }
      if (wait > 0) { wait--; }
    }

    function aiStep() {
      var i;
      for (i = 0; i < foeRods.length; i++) {
        var rod = foeRods[i];
        var want = ball.x + (Math.random() - 0.5) * aiErr - rod.x;
        if (i === 0) { want = ball.x; }
        var target = clamp(want - (R + L) / 2 + (R - L) / 2, -30, 30);
        var dx = target - rod.x;
        var mv = clamp(dx, -aiSpeed * 2, aiSpeed * 2);
        rod.x = clamp(rod.x + mv, -30, 30);
      }
    }

    function draw() {
      var i, j;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B3A22'); g.addColorStop(1, '#07281A');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      /* half tint for the AI side */
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(L, T, R - L, CY - T);

      /* table lines */
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(L, T, R - L, B - T);
      ctx.beginPath(); ctx.moveTo(L, CY); ctx.lineTo(R, CY); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 40, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();

      /* goals: dark mouth with a bright frame and a net hatch so the target is obvious */
      function drawGoal(top) {
        var gx = CX - GOAL / 2, gy = top ? T - 9 : B - 1, gh = 10, i;
        var lit = flash > 0 && (top ? flashTop : !flashTop);
        ctx.fillStyle = lit ? '#F2C94C' : '#08120C';
        ctx.fillRect(gx, gy, GOAL, gh);
        ctx.strokeStyle = lit ? '#FFF3C4' : '#F2C94C';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gx, gy, GOAL, gh);
        ctx.strokeStyle = 'rgba(242,201,76,0.45)';
        ctx.lineWidth = 1;
        for (i = 1; i < 8; i++) {
          ctx.beginPath();
          ctx.moveTo(gx + (GOAL / 8) * i, gy);
          ctx.lineTo(gx + (GOAL / 8) * i, gy + gh);
          ctx.stroke();
        }
      }
      drawGoal(true);
      drawGoal(false);
      if (flash > 0) { flash--; }

      /* rods + men */
      function drawRod(rod, color, dark) {
        ctx.strokeStyle = dark ? '#2B3546' : '#8A93A6';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(L - 4, rod.y); ctx.lineTo(R + 4, rod.y); ctx.stroke();
        for (var m = 0; m < rod.n; m++) {
          var mx = manX(rod, m);
          ctx.beginPath(); ctx.arc(mx, rod.y, MR, 0, Math.PI * 2);
          ctx.fillStyle = color; ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.beginPath(); ctx.arc(mx, rod.y, MR * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
        }
      }
      for (i = 0; i < foeRods.length; i++) { drawRod(foeRods[i], '#E86A5D', true); }
      for (i = 0; i < myRods.length; i++) { drawRod(myRods[i], '#4ED07C', false); }

      /* ball */
      ctx.beginPath(); ctx.arc(ball.x, ball.y, BR, 0, Math.PI * 2);
      ctx.fillStyle = '#F4F6FA'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (dt > 0) {
        aiStep();
        step();
      }
      draw();
      raf = window.requestAnimationFrame(loop);
    }

    /* drag anywhere on your half to slide the rod nearest to the finger */
    var drag = null;
    function toTable(ev) {
      var rect = cv.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
    }
    function rodsFor(y) {
      return y > CY ? myRods : foeRods;
    }
    function onDown(ev) {
      if (over) { return; }
      var pt = toTable(ev);
      var rods = rodsFor(pt.y);
      if (rods === foeRods && !twoP) { return; }
      var best = 0, bd = 1e9, i;
      for (i = 0; i < rods.length; i++) {
        var d = Math.abs(rods[i].y - pt.y);
        if (d < bd) { bd = d; best = i; }
      }
      drag = { rod: rods[best], x: pt.x, start: rods[best].x };
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag) { return; }
      var pt = toTable(ev);
      var nx = clamp(drag.start + (pt.x - drag.x), -30, 30);
      drag.rod.vx = (nx - drag.rod.x);
      drag.rod.x = nx;
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag) { return; }
      drag.rod.vx = 0;
      drag = null;
      ev.preventDefault();
    }
    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    window.__tsState = function () {
      return { bx: ball.x, by: ball.y, vx: ball.vx, vy: ball.vy, me: sMe, foe: sFoe, over: over,
        myY: [myRods[0].y, myRods[1].y, myRods[2].y, myRods[3].y],
        foeY: [foeRods[0].y, foeRods[1].y, foeRods[2].y, foeRods[3].y] };
    };
    window.__tsShoot = function (toTop) {
      ball.x = CX;
      ball.y = toTop ? T + 24 : B - 24;
      ball.vx = 0;
      ball.vy = toTop ? -7 : 7;
    };

    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    resetBall(1);
    wait = 20;
    updateScore();
    draw();
    raf = window.requestAnimationFrame(loop);

    return {
      hint: function () { UI.toast(UI.t('ts_drag')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
