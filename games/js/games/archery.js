/* Archery: side view, drag to set angle and power, wind pushes the arrow. Three arrows each. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['archery'] = {
  start: function (root, opts, api) {
    var W = 340, H = 380;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var GROUND = H - 34;
    var BOW = { x: 34, y: GROUND - 46 };
    var TX = W - 104, TCY = 148, TR = 86;

    var spread = diff === 'easy' ? 34 : (diff === 'medium' ? 20 : 11);
    var windMax = diff === 'easy' ? 0.075 : (diff === 'medium' ? 0.055 : 0.035);
    var GRAV = 0.135;

    var arrowsPerTurn = 3;
    var totalMe = 0, totalFoe = 0, turn = 'me', left = arrowsPerTurn, over = false;
    var wind = 0, aim = null, drag = null, shot = null, hits = [], foeHits = [];
    var raf = null, lastT = 0, round = 1;

    root.innerHTML = '<div class="ar-wrap"><canvas id="arc" class="ar-canvas"></canvas>' +
      '<div class="muted center mt6" id="arhint">' + UI.esc(UI.t('ar_hint')) + '</div></div>';
    var cv = root.querySelector('#arc');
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

    function newWind() {
      wind = (Math.random() * 2 - 1) * windMax;
    }

    function ringScore(y) {
      var d = Math.abs(y - TCY);
      if (d > TR) { return 0; }
      var band = TR / 10;
      var s = 10 - Math.floor(d / band);
      return s < 1 ? 1 : s;
    }

    function shoot(vx, vy, mine) {
      shot = { x: BOW.x, y: BOW.y, vx: vx, vy: vy, mine: mine };
      phase = 'fly';
      lastT = 0;
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    }
    var phase = 'aim';

    function land(y, mine) {
      var pts = ringScore(y);
      if (mine) { totalMe += pts; hits.push(y); }
      else { totalFoe += pts; foeHits.push(y); }
      UI.beep(pts >= 8 ? 'score' : (pts > 0 ? 'tap' : 'lose'));
      UI.vibrate(pts >= 8 ? 18 : 8);
      left--;
      shot = null;
      if (left <= 0) {
        if (round >= 3) { finishGame(); return; }
        round++;
        left = arrowsPerTurn;
        turn = turn === 'me' ? 'foe' : 'me';
        hits = []; foeHits = [];
        newWind();
      }
      phase = 'aim';
      updateStatus();
      draw();
      if (turn === 'foe' && !twoP) { window.setTimeout(aiShoot, 520); }
    }

    function finishGame() {
      over = true;
      var win = totalMe > totalFoe;
      var drawRes = totalMe === totalFoe;
      var title = drawRes ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + totalMe + ' - ' + totalFoe, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: totalMe + ' - ' + totalFoe });
    }

    function updateStatus() {
      if (over) { return; }
      var who = turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var wstr = Math.max(1, Math.round(Math.abs(wind) / (windMax || 1) * 5));
      api.status(totalMe + ' - ' + totalFoe + '  ·  ' + who + '  ·  ' + UI.t('ar_arrows') + ' ' + left +
        '  ·  ' + UI.t('ar_wind') + ' ' + (wind >= 0 ? '→' : '←') + ' ' + wstr);
    }

    function aiShoot() {
      if (over || turn !== 'foe') { return; }
      var targetY = TCY + (Math.random() - 0.5) * spread;
      /* solve the launch speed that lands on targetY with the current wind and gravity */
      var dx = TX - BOW.x;
      var t = 34;
      var vx = dx / t;
      var vy = (targetY - BOW.y - 0.5 * GRAV * t * t - 0.5 * wind * t * t) / t;
      shoot(vx, vy, false);
    }

    function step() {
      if (!shot) { return; }
      var i;
      for (i = 0; i < 3; i++) {
        shot.x += shot.vx;
        shot.y += shot.vy;
        shot.vy += GRAV;
        shot.vx += wind;
        if (shot.x >= TX) {
          var y = shot.y;
          land(y, shot.mine);
          return;
        }
        if (shot.y > GROUND || shot.y < -40 || shot.x > W) {
          land(GROUND + TR, shot.mine);
          return;
        }
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (dt > 0 && shot) { step(); }
      draw();
      if (shot) { raf = window.requestAnimationFrame(loop); }
      else { raf = null; lastT = 0; }
    }

    function draw() {
      var i;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0E1A2C'); g.addColorStop(1, '#0A1220');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      /* ground */
      ctx.fillStyle = '#12321F';
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(W, GROUND); ctx.stroke();

      /* wind flag */
      var fx = W / 2, fy = 40;
      ctx.strokeStyle = '#8A93A6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + 26); ctx.stroke();
      ctx.fillStyle = wind >= 0 ? '#4ED07C' : '#E86A5D';
      var len = 10 + Math.abs(wind) * 260;
      ctx.beginPath(); ctx.moveTo(fx, fy);
      ctx.lineTo(fx + (wind >= 0 ? len : -len), fy + 5);
      ctx.lineTo(fx, fy + 11); ctx.closePath(); ctx.fill();

      /* target */
      var colors = ['#F2C94C', '#F2C94C', '#C8452F', '#C8452F', '#4A90E2', '#4A90E2', '#22262E', '#22262E', '#F3EAD8', '#F3EAD8'];
      for (i = 0; i < 10; i++) {
        var rr = TR - (TR / 10) * i;
        ctx.beginPath(); ctx.arc(TX, TCY, rr, 0, Math.PI * 2);
        ctx.fillStyle = colors[i]; ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
      for (i = 1; i < 10; i++) {
        ctx.beginPath(); ctx.arc(TX, TCY, TR - (TR / 10) * i, 0, Math.PI * 2); ctx.stroke();
      }
      /* short stand under the target, so it never reads as an aim line */
      ctx.strokeStyle = '#3A4257'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(TX, TCY + TR - 2); ctx.lineTo(TX, GROUND); ctx.stroke();

      /* arrows already landed */
      function pin(y, color) {
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(TX - 2, y, 3.4, 0, Math.PI * 2); ctx.fill();
      }
      for (i = 0; i < foeHits.length; i++) { pin(foeHits[i], '#E86A5D'); }
      for (i = 0; i < hits.length; i++) { pin(hits[i], '#4ED07C'); }

      /* bow: a big arc with a nocked arrow */
      var BR = 26;
      ctx.strokeStyle = '#C9A227'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(BOW.x, BOW.y, BR, -Math.PI / 2.2, Math.PI / 2.2); ctx.stroke();
      var tipX = BOW.x + Math.cos(-Math.PI / 2.2) * BR, tipY = BOW.y + Math.sin(-Math.PI / 2.2) * BR;
      var tipX2 = BOW.x + Math.cos(Math.PI / 2.2) * BR, tipY2 = BOW.y + Math.sin(Math.PI / 2.2) * BR;
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(tipX2, tipY2); ctx.stroke();
      /* the arrow lies on the bow, pointing where the aim points */
      var adx = aim ? aim.dx : 1, ady = aim ? aim.dy : -0.4;
      var alen = Math.sqrt(adx * adx + ady * ady) || 1;
      adx /= alen; ady /= alen;
      ctx.strokeStyle = '#F3EAD8'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(BOW.x - adx * 6, BOW.y - ady * 6);
      ctx.lineTo(BOW.x + adx * 30, BOW.y + ady * 30);
      ctx.stroke();
      ctx.fillStyle = '#F2C94C';
      ctx.beginPath();
      ctx.moveTo(BOW.x + adx * 36, BOW.y + ady * 36);
      ctx.lineTo(BOW.x + adx * 28 - ady * 4, BOW.y + ady * 28 + adx * 4);
      ctx.lineTo(BOW.x + adx * 28 + ady * 4, BOW.y + ady * 28 - adx * 4);
      ctx.closePath(); ctx.fill();

      /* flying arrow */
      if (shot) {
        ctx.strokeStyle = '#F3EAD8'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.lineTo(shot.x - shot.vx * 2.2, shot.y - shot.vy * 2.2);
        ctx.stroke();
      }

      /* aim: one dashed parabola from the bow, so the path reads as a flight, not a pole */
      if (aim && phase === 'aim') {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 6]);
        /* dotted preview of the flight so the aim is learnable */
        var pvx = aim.dx * (Math.min(1, aim.len / 80) * 9.2 + 2.4);
        var pvy = aim.dy * (Math.min(1, aim.len / 80) * 9.2 + 2.4);
        var px2 = BOW.x, py2 = BOW.y, k;
        ctx.beginPath();
        ctx.moveTo(px2, py2);
        for (k = 0; k < 60; k++) {
          px2 += pvx; py2 += pvy;
          pvy += GRAV;
          pvx += wind;
          ctx.lineTo(px2, py2);
          /* stop the preview at the first thing the arrow would hit */
          var tdx = px2 - TX, tdy = py2 - TCY;
          if (Math.sqrt(tdx * tdx + tdy * tdy) <= TR) { break; }
          if (py2 > GROUND || py2 < 2 || px2 > W - 2 || px2 < 2) { break; }
        }
        ctx.stroke();
        ctx.setLineDash([]);
        var pw = Math.min(1, aim.len / 70);
        ctx.fillStyle = pw > 0.85 ? '#F07B7B' : (pw > 0.5 ? '#F2C94C' : '#4ED07C');
        ctx.fillRect(10, H - 8, (W - 20) * pw, 5);
      }
    }

    function toBoard(ev) {
      var rect = cv.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
    }
    function myTurn() { return !over && phase === 'aim' && (turn === 'me' || twoP); }

    function onDown(ev) {
      if (!myTurn()) { return; }
      var pt = toBoard(ev);
      drag = pt;
      aim = { dx: 1, dy: -0.6, len: 0 };
      draw();
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag) { return; }
      var pt = toBoard(ev);
      var dx = pt.x - drag.x, dy = pt.y - drag.y;
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 2) {
        aim = { dx: dx / len, dy: dy / len, len: len };
        draw();
      }
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !myTurn()) { drag = null; return; }
      if (aim && aim.len > 10) {
        var power = Math.min(1, aim.len / 80) * 9.2 + 2.4;
        var ux = aim.dx, uy = aim.dy;
        drag = null;
        aim = null;
        shoot(ux * power, uy * power, true);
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

    window.__arState = function () {
      return { me: totalMe, foe: totalFoe, turn: turn, left: left, round: round, over: over, wind: Math.round(wind * 1000) / 1000, phase: phase };
    };
    window.__arShoot = function (vx, vy) { shoot(vx, vy, true); };
    window.__arAI = function () { aiShoot(); };

    newWind();
    updateStatus();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    draw();

    return {
      hint: function () { UI.toast(UI.t('ar_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
