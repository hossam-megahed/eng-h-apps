/* Carrom: top-down board, striker flick, 8 white vs 8 black plus the queen, AI or two players. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['carrom'] = {
  start: function (root, opts, api) {
    var W = 340, H = 366;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var PAD = 14, HDR = 26, L = PAD, R = W - PAD, T = PAD + HDR, B = H - PAD, CX = W / 2, CY = (PAD + HDR + H - PAD) / 2;
    var POCKET = 15;
    var COIN = 9.5, STRIKER = 11.5;
    var FRICTION = 0.986;
    var MAXPOWER = diff === 'easy' ? 13 : (diff === 'medium' ? 15 : 17);
    var aiErr = diff === 'easy' ? 0.30 : (diff === 'medium' ? 0.14 : 0.05);
    var aiPower = diff === 'easy' ? 0.6 : (diff === 'medium' ? 0.78 : 0.9);

    var pockets = [
      { x: L + 6, y: T + 6 }, { x: R - 6, y: T + 6 },
      { x: L + 6, y: B - 6 }, { x: R - 6, y: B - 6 }
    ];

    var pieces = [];   /* {x,y,vx,vy,r,type:'w'|'b'|'q'|'s',alive:true} */
    var turn = 'me', phase = 'aim', aim = null, drag = null, raf = null, lastT = 0, over = false;
    var pottedMe = 0, pottedFoe = 0, msg = '', potThisShot = [], queenOwner = '';

    function reset() {
      pieces = [];
      var i, ring, a;
      /* queen in the middle, six coins around it, the rest on a wider ring */
      pieces.push({ x: CX, y: CY, vx: 0, vy: 0, r: COIN, type: 'q', alive: true });
      for (i = 0; i < 6; i++) {
        a = Math.PI / 3 * i;
        pieces.push({ x: CX + Math.cos(a) * 22, y: CY + Math.sin(a) * 22, vx: 0, vy: 0, r: COIN, type: i % 2 ? 'b' : 'w', alive: true });
      }
      for (i = 0; i < 12; i++) {
        a = Math.PI / 6 * i + 0.26;
        ring = 42;
        pieces.push({ x: CX + Math.cos(a) * ring, y: CY + Math.sin(a) * ring, vx: 0, vy: 0, r: COIN, type: i % 2 ? 'w' : 'b', alive: true });
      }
      pottedMe = 0; pottedFoe = 0; queenOwner = ''; turn = 'me'; phase = 'aim'; over = false;
      placeStriker();
    }

    function striker() {
      for (var i = 0; i < pieces.length; i++) { if (pieces[i].type === 's') { return pieces[i]; } }
      return null;
    }

    function placeStriker() {
      var s = striker(), i;
      for (i = pieces.length - 1; i >= 0; i--) { if (pieces[i].type === 's') { pieces.splice(i, 1); } }
      var y = turn === 'me' ? B - 24 : T + 24;
      pieces.push({ x: CX, y: y, vx: 0, vy: 0, r: STRIKER, type: 's', alive: true });
      phase = 'aim';
      drag = null;
      aim = null;
      draw();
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
    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = PAD; R = W - PAD; T = PAD + HDR; B = H - PAD; CX = W / 2; CY = (T + B) / 2;
    }

    root.innerHTML = '<div class="cr-wrap"><canvas id="crc" class="cr-canvas"></canvas>' +
      '<div class="muted center mt6" id="crhint">' + UI.esc(UI.t('cr_hint')) + '</div></div>';
    var cv = root.querySelector('#crc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var ctx = cv.getContext('2d');
    applySize();

    function inPocket(p) {
      for (var i = 0; i < pockets.length; i++) {
        var dx = p.x - pockets[i].x, dy = p.y - pockets[i].y;
        if (Math.sqrt(dx * dx + dy * dy) < POCKET - 3) { return true; }
      }
      return false;
    }

    function moving() {
      for (var i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (p.alive && (Math.abs(p.vx) > 0.05 || Math.abs(p.vy) > 0.05)) { return true; }
      }
      return false;
    }

    function step() {
      var i, j, p, q;
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (!p.alive) { continue; }
        p.x += p.vx; p.y += p.vy;
        p.vx *= FRICTION; p.vy *= FRICTION;
        if (Math.abs(p.vx) < 0.03) { p.vx = 0; }
        if (Math.abs(p.vy) < 0.03) { p.vy = 0; }
        /* walls */
        if (p.x - p.r < L) { p.x = L + p.r; p.vx = Math.abs(p.vx) * 0.82; }
        if (p.x + p.r > R) { p.x = R - p.r; p.vx = -Math.abs(p.vx) * 0.82; }
        if (p.y - p.r < T) { p.y = T + p.r; p.vy = Math.abs(p.vy) * 0.82; }
        if (p.y + p.r > B) { p.y = B - p.r; p.vy = -Math.abs(p.vy) * 0.82; }
        if (inPocket(p)) {
          p.alive = false;
          if (p.type === 'q') { queenOwner = turn; }
          p.vx = 0; p.vy = 0;
          potThisShot.push(p.type);
          UI.beep('score');
          UI.vibrate(14);
        }
      }
      /* piece to piece collisions */
      for (i = 0; i < pieces.length; i++) {
        p = pieces[i];
        if (!p.alive) { continue; }
        for (j = i + 1; j < pieces.length; j++) {
          q = pieces[j];
          if (!q.alive) { continue; }
          var dx = q.x - p.x, dy = q.y - p.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          var min = p.r + q.r;
          if (d >= min || d === 0) { continue; }
          var nx = dx / d, ny = dy / d;
          var overlap = (min - d) / 2 + 0.2;
          p.x -= nx * overlap; p.y -= ny * overlap;
          q.x += nx * overlap; q.y += ny * overlap;
          var pv = p.vx * nx + p.vy * ny;
          var qv = q.vx * nx + q.vy * ny;
          var transfer = (pv - qv) * 0.92;
          if (transfer > 0) {
            p.vx -= transfer * nx; p.vy -= transfer * ny;
            q.vx += transfer * nx; q.vy += transfer * ny;
          }
        }
      }
    }

    function myColor() { return 'w'; }
    function foeColor() { return 'b'; }

    function endShot() {
      var mine = 0, foe = 0, i;
      for (i = 0; i < potThisShot.length; i++) {
        if (potThisShot[i] === myColor()) { mine++; }
        else if (potThisShot[i] === foeColor()) { foe++; }
      }
      if (turn === 'me') { pottedMe += mine; pottedFoe += foe; }
      else { pottedFoe += foe; pottedMe += mine; }
      potThisShot = [];

      var leftW = 0, leftB = 0;
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i].type === 'w' && pieces[i].alive) { leftW++; }
        if (pieces[i].type === 'b' && pieces[i].alive) { leftB++; }
      }
      if (leftW === 0 || leftB === 0) {
        over = true;
        var win = leftB === 0;
        var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
        api.status(title, win ? 'status-win' : 'status-lose');
        api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: UI.t('cr_left') + ': ' + leftW + ' / ' + leftB });
        return;
      }
      /* potting one of your own coins keeps the turn */
      var keep = turn === 'me' ? mine > 0 : foe > 0;
      if (!keep) { turn = turn === 'me' ? 'foe' : 'me'; }
      placeStriker();
      updateStatus();
      if (turn === 'foe' && !twoP) { window.setTimeout(aiShoot, 550); }
    }

    function updateStatus() {
      if (over) { return; }
      api.status(turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn')));
    }

    function aiShoot() {
      if (over || phase !== 'aim') { return; }
      var i, best = null, bd = 1e9, target = null;
      for (i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (!p.alive || p.type !== foeColor()) { continue; }
        var k, d2 = 1e9, pk = null;
        for (k = 0; k < pockets.length; k++) {
          var d = Math.hypot(pockets[k].x - p.x, pockets[k].y - p.y);
          if (d < d2) { d2 = d; pk = pockets[k]; }
        }
        if (d2 < bd) { bd = d2; best = p; target = pk; }
      }
      if (!best) { return; }
      var s = striker();
      /* ghost ball: the striker has to meet the coin on the side away from the pocket,
         so the coin is pushed along the line it needs to travel */
      var dx = target.x - best.x, dy = target.y - best.y;
      var dl = Math.sqrt(dx * dx + dy * dy) || 1;
      var gx = best.x - (dx / dl) * (COIN + STRIKER) * 0.96;
      var gy = best.y - (dy / dl) * (COIN + STRIKER) * 0.96;
      var ang = Math.atan2(gy - s.y, gx - s.x);
      ang += (Math.random() - 0.5) * aiErr * 2;
      var need = Math.sqrt((gx - s.x) * (gx - s.x) + (gy - s.y) * (gy - s.y));
      var power = Math.min(MAXPOWER, Math.max(MAXPOWER * 0.42, need * 0.085 + 4));
      s.vx = Math.cos(ang) * power;
      s.vy = Math.sin(ang) * power;
      phase = 'roll';
      UI.beep('tap');
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    }

    function counts() {
      var w = 0, b = 0, i;
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i].alive && pieces[i].type === 'w') { w++; }
        if (pieces[i].alive && pieces[i].type === 'b') { b++; }
      }
      return { w: w, b: b };
    }

    function draw() {
      var i;
      /* wooden board */
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#6B4526'); g.addColorStop(1, '#4E3018');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#C9A227';
      ctx.fillRect(L - 6, T - 6, R - L + 12, B - T + 12);
      ctx.fillStyle = '#5B3A1E';
      ctx.fillRect(L, T, R - L, B - T);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(L + 18, T + 18, R - L - 36, B - T - 36);
      ctx.beginPath(); ctx.arc(CX, CY, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 6, 0, Math.PI * 2); ctx.stroke();
      /* baselines */
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(CX - 78, B - 44); ctx.lineTo(CX + 78, B - 44); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(CX - 78, T + 44); ctx.lineTo(CX + 78, T + 44); ctx.stroke();
      ctx.setLineDash([]);
      /* pockets */
      for (i = 0; i < pockets.length; i++) {
        ctx.beginPath(); ctx.arc(pockets[i].x, pockets[i].y, POCKET, 0, Math.PI * 2);
        ctx.fillStyle = '#160D06'; ctx.fill();
        ctx.strokeStyle = 'rgba(201,162,39,0.85)'; ctx.lineWidth = 2; ctx.stroke();
      }
      /* pieces */
      for (i = 0; i < pieces.length; i++) {
        var p = pieces[i];
        if (!p.alive) { continue; }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        if (p.type === 'w') { ctx.fillStyle = '#F3EAD8'; }
        else if (p.type === 'b') { ctx.fillStyle = '#22262E'; }
        else if (p.type === 'q') { ctx.fillStyle = '#C8452F'; }
        else { ctx.fillStyle = '#E8B84B'; }
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.4; ctx.stroke();
        if (p.type === 's') {
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
        }
      }
      /* aim line + power */
      if (aim && phase === 'aim') {
        var s = striker();
        if (s) {
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath(); ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x + aim.dx * 4.4, s.y + aim.dy * 4.4); ctx.stroke();
          ctx.setLineDash([]);
          var pw = Math.min(1, aim.len / 80);
          ctx.fillStyle = pw > 0.8 ? '#F07B7B' : (pw > 0.45 ? '#F2C94C' : '#4ED07C');
          ctx.fillRect(L + 4, B + 2, (R - L - 8) * pw, 5);
        }
      }      /* header line: coins left for each side plus the queen state */
      var c = counts();
      var qs = queenOwner === 'me' ? UI.t('cr_q_mine') : (queenOwner === 'foe' ? UI.t('cr_q_theirs') : UI.t('cr_q_free'));
      ctx.fillStyle = '#0B1424';
      ctx.fillRect(0, 0, W, PAD + HDR - 4);
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#4ED07C';
      ctx.fillText(UI.t('cr_you') + ' ' + c.w, R, 20);
      ctx.fillStyle = '#E86A5D';
      ctx.fillText(UI.t('cr_foe') + ' ' + c.b, R - 78, 20);
      ctx.fillStyle = '#C8452F';
      ctx.fillText(UI.t('cr_queen') + ': ' + qs, R - 158, 20);
      ctx.textAlign = 'left';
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
        lastT = 0;
        raf = null;
        if (phase === 'roll') { phase = 'wait'; window.setTimeout(endShot, 120); }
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
      var s = striker();
      if (!s) { return; }
      if (Math.abs(pt.y - s.y) > 60) { return; }
      drag = { x: pt.x, y: pt.y, sx: s.x };
      aim = { dx: 0, dy: -1, len: 0 };
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag || !myTurn()) { return; }
      var pt = toBoard(ev);
      var s = striker();
      /* the striker slides along its baseline while the drag is mostly sideways,
         and the pull away from the board sets aim + power */
      var dx = pt.x - drag.x, dy = pt.y - drag.y;
      s.x = Math.max(L + STRIKER + 24, Math.min(R - STRIKER - 24, drag.sx + dx));
      var pullX = dx * 0.0, pullY = dy;
      var len = Math.sqrt(pullX * pullX + pullY * pullY);
      if (len > 1) { aim = { dx: -pullX / len, dy: -pullY / len, len: len }; }
      draw();
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !myTurn()) { drag = null; return; }
      var s = striker();
      if (aim && aim.len > 8) {
        var power = Math.min(1, aim.len / 90) * MAXPOWER;
        s.vx = aim.dx * power;
        s.vy = aim.dy * power;
        phase = 'roll';
        potThisShot = [];
        UI.beep('flip');
        if (raf) { window.cancelAnimationFrame(raf); }
        lastT = 0;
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

    window.__crState = function () {
      var w = 0, bb = 0, i;
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i].alive && pieces[i].type === 'w') { w++; }
        if (pieces[i].alive && pieces[i].type === 'b') { bb++; }
      }
      var s = striker();
      return { turn: turn, phase: phase, w: w, b: bb, sx: s ? s.x : 0, sy: s ? s.y : 0, over: over };
    };
    window.__crNudge = function (type, idx) {
      var k = 0, i;
      for (i = 0; i < pieces.length; i++) {
        if (pieces[i].alive && pieces[i].type === type) {
          if (k === (idx || 0)) {
            pieces[i].x = pockets[0].x + 6;
            pieces[i].y = pockets[0].y + 6;
            pieces[i].vx = -3.2; pieces[i].vy = -3.2;
            phase = 'roll'; potThisShot = []; lastT = 0;
            if (raf) { window.cancelAnimationFrame(raf); }
            raf = window.requestAnimationFrame(loop);
            return true;
          }
          k++;
        }
      }
      return false;
    };
    window.__crShoot = function (dx, dy, power) {
      var s = striker();
      if (!s) { return; }
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      s.vx = dx / d * power; s.vy = dy / d * power;
      phase = 'roll'; potThisShot = [];
      lastT = 0;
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
      hint: function () { UI.toast(UI.t('cr_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
