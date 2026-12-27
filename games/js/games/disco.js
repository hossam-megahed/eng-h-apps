/* Disc-O: slide your discs up the lane, land them in the scoring bands, knock the opponent out. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['disco'] = {
  start: function (root, opts, api) {
    var W = 340, H = 406;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var HDR = 26, L = 10, R = W - 10, T = 10 + HDR, B = H - 10, CX = W / 2;
    var DR = 13;
    var FRICTION = 0.977;
    var MAXPOWER = diff === 'easy' ? 15 : (diff === 'medium' ? 17.5 : 20);
    var PER_PLAYER = 4;

    /* scoring bands measured from the top of the lane */
    var BANDS = [
      { from: T, to: T + 74, pts: 5 },
      { from: T + 74, to: T + 136, pts: 3 },
      { from: T + 136, to: T + 190, pts: 1 }
    ];

    var discs = [], turn = 'me', phase = 'aim', aim = null, drag = null;
    var raf = null, lastT = 0, over = false, thrown = { me: 0, foe: 0 };
    var scoreMe = 0, scoreFoe = 0, cur = null;

    root.innerHTML = '<div class="ds-wrap"><canvas id="dsc" class="ds-canvas"></canvas>' +
      '<div class="muted center mt6" id="dshint">' + UI.esc(UI.t('ds_hint')) + '</div></div>';
    var cv = root.querySelector('#dsc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var ctx = cv.getContext('2d');

    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = 10; R = W - 10; T = 10 + HDR; B = H - 10; CX = W / 2;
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
    applySize();

    function bandPts(y) {
      for (var i = 0; i < BANDS.length; i++) {
        if (y >= BANDS[i].from && y <= BANDS[i].to) { return BANDS[i].pts; }
      }
      return 0;
    }

    function reset() {
      discs = [];
      thrown = { me: 0, foe: 0 };
      scoreMe = 0; scoreFoe = 0;
      turn = 'me'; phase = 'aim'; over = false; cur = null;
      newDisc();
    }

    function newDisc() {
      cur = { x: CX, y: B - 26, vx: 0, vy: 0, owner: turn, live: true };
      phase = 'aim';
      drag = null;
      aim = null;
      draw();
    }

    function moving() {
      if (cur && cur.live && (Math.abs(cur.vx) > 0.05 || Math.abs(cur.vy) > 0.05)) { return true; }
      for (var i = 0; i < discs.length; i++) {
        if (Math.abs(discs[i].vx) > 0.05 || Math.abs(discs[i].vy) > 0.05) { return true; }
      }
      return false;
    }

    function step() {
      var all = discs.slice(), i, j;
      if (cur && cur.live) { all.push(cur); }
      for (i = 0; i < all.length; i++) {
        var p = all[i];
        p.x += p.vx; p.y += p.vy;
        p.vx *= FRICTION; p.vy *= FRICTION;
        if (Math.abs(p.vx) < 0.04) { p.vx = 0; }
        if (Math.abs(p.vy) < 0.04) { p.vy = 0; }
        if (p.x - DR < L) { p.x = L + DR; p.vx = Math.abs(p.vx) * 0.72; UI.beep('tap'); }
        if (p.x + DR > R) { p.x = R - DR; p.vx = -Math.abs(p.vx) * 0.72; UI.beep('tap'); }
        if (p.y - DR < T) { p.y = T + DR; p.vy = Math.abs(p.vy) * 0.72; UI.beep('tap'); }
        if (p.y + DR > B) { p.y = B - DR; p.vy = -Math.abs(p.vy) * 0.72; UI.beep('tap'); }
      }
      for (i = 0; i < all.length; i++) {
        for (j = i + 1; j < all.length; j++) {
          var a = all[i], b2 = all[j];
          var dx = b2.x - a.x, dy = b2.y - a.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          var min = DR * 2;
          if (d >= min || d === 0) { continue; }
          var nx = dx / d, ny = dy / d;
          var ov = (min - d) / 2 + 0.2;
          a.x -= nx * ov; a.y -= ny * ov;
          b2.x += nx * ov; b2.y += ny * ov;
          var av = a.vx * nx + a.vy * ny;
          var bv = b2.vx * nx + b2.vy * ny;
          var tr = (av - bv) * 0.94;
          if (tr > 0) {
            a.vx -= tr * nx; a.vy -= tr * ny;
            b2.vx += tr * nx; b2.vy += tr * ny;
          }
        }
      }
    }

    function endThrow() {
      if (cur) { discs.push(cur); thrown[cur.owner]++; cur = null; }
      var leftMe = PER_PLAYER - thrown.me, leftFoe = PER_PLAYER - thrown.foe;
      if (leftMe <= 0 && leftFoe <= 0) { finishGame(); return; }
      if (turn === 'me') { turn = leftFoe > 0 ? 'foe' : 'me'; }
      else { turn = leftMe > 0 ? 'me' : 'foe'; }
      newDisc();
      updateStatus();
      if (turn === 'foe' && !twoP) { window.setTimeout(aiThrow, 520); }
    }

    function totals() {
      var i, me = 0, foe = 0;
      for (i = 0; i < discs.length; i++) {
        var pts = bandPts(discs[i].y);
        if (discs[i].owner === 'me') { me += pts; } else { foe += pts; }
      }
      scoreMe = me; scoreFoe = foe;
      return { me: me, foe: foe };
    }

    function finishGame() {
      var t = totals();
      over = true;
      var win = t.me > t.foe;
      var draw = t.me === t.foe;
      var title = draw ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + t.me + ' - ' + t.foe, draw ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: draw ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: t.me + ' - ' + t.foe });
    }

    function updateStatus() {
      if (over) { return; }
      var t = totals();
      api.status((turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'))) +
        '  ·  ' + t.me + ' - ' + t.foe);
    }

    function aiThrow() {
      if (over || phase !== 'aim') { return; }
      var err = diff === 'easy' ? 0.16 : (diff === 'medium' ? 0.08 : 0.03);
      var want = (Math.random() - 0.5) * err;
      var ang = -Math.PI / 2 + want;
      var power = MAXPOWER * (diff === 'easy' ? 0.62 : (diff === 'medium' ? 0.74 : 0.84));
      cur.vx = Math.cos(ang) * power;
      cur.vy = Math.sin(ang) * power;
      phase = 'roll';
      UI.beep('flip');
      lastT = 0;
      if (raf) { window.cancelAnimationFrame(raf); }
      raf = window.requestAnimationFrame(loop);
    }

    function draw() {
      var i;
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#101B2D'); g.addColorStop(1, '#0A1220');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      /* bands */
      var colors = ['#2E7D4F', '#2B5F8A', '#3A4257'];
      for (i = 0; i < BANDS.length; i++) {
        var b = BANDS[i];
        ctx.fillStyle = colors[i];
        ctx.globalAlpha = 0.5;
        ctx.fillRect(L, b.from, R - L, b.to - b.from);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(L, b.from, R - L, b.to - b.from);
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('+' + b.pts, R - 8, b.from + 18);
      }
      /* lane edge */
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(L, T, R - L, B - T);
      /* throw line */
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(L + 6, B - 46); ctx.lineTo(R - 6, B - 46); ctx.stroke();
      ctx.setLineDash([]);

      function drawDisc(d, mine) {
        ctx.beginPath(); ctx.arc(d.x, d.y, DR, 0, Math.PI * 2);
        ctx.fillStyle = mine ? '#4ED07C' : '#E86A5D';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(d.x, d.y, DR * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
      }
      for (i = 0; i < discs.length; i++) { drawDisc(discs[i], discs[i].owner === 'me'); }
      if (cur) { drawDisc(cur, cur.owner === 'me'); }

      if (aim && phase === 'aim' && cur) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(cur.x, cur.y);
        ctx.lineTo(cur.x + aim.dx * 90, cur.y + aim.dy * 90); ctx.stroke();
        ctx.setLineDash([]);
        var pw = Math.min(1, aim.len / 80);
        ctx.fillStyle = pw > 0.8 ? '#F07B7B' : (pw > 0.45 ? '#F2C94C' : '#4ED07C');
        ctx.fillRect(L + 4, B + 1, (R - L - 8) * pw, 5);
      }      /* header line: discs left for each side plus the running score */
      ctx.fillStyle = '#0B1424';
      ctx.fillRect(0, 0, W, HDR);
      ctx.font = 'bold 11.5px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#4ED07C';
      ctx.fillText(UI.t('ds_mine') + ' ' + (PER_PLAYER - thrown.me), R, 18);
      ctx.fillStyle = '#E86A5D';
      ctx.fillText(UI.t('ds_theirs') + ' ' + (PER_PLAYER - thrown.foe), R - 84, 18);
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
        if (phase === 'roll') { phase = 'wait'; window.setTimeout(endThrow, 140); }
      }
    }

    function toBoard(ev) {
      var rect = cv.getBoundingClientRect();
      return { x: (ev.clientX - rect.left) * (W / rect.width), y: (ev.clientY - rect.top) * (H / rect.height) };
    }
    function myTurn() { return !over && phase === 'aim' && cur && (turn === 'me' || twoP); }

    function onDown(ev) {
      if (!myTurn()) { return; }
      var pt = toBoard(ev);
      if (Math.abs(pt.y - cur.y) > 62) { return; }
      drag = { x: pt.x, y: pt.y, sx: cur.x };
      aim = { dx: 0, dy: -1, len: 0 };
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag || !myTurn()) { return; }
      var pt = toBoard(ev);
      var dx = pt.x - drag.x, dy = pt.y - drag.y;
      cur.x = Math.max(L + DR + 4, Math.min(R - DR - 4, drag.sx + dx));
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 1) { aim = { dx: (dx / len) * 0.55, dy: -1, len: len }; }
      draw();
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !myTurn()) { drag = null; return; }
      if (aim && aim.len > 8) {
        var power = Math.min(1, aim.len / 90) * MAXPOWER;
        var d = Math.sqrt(aim.dx * aim.dx + aim.dy * aim.dy) || 1;
        cur.vx = aim.dx / d * power;
        cur.vy = aim.dy / d * power;
        phase = 'roll';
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

    window.__dsState = function () {
      return { turn: turn, phase: phase, thrownMe: thrown.me, thrownFoe: thrown.foe,
        discs: discs.length, me: totals().me, foe: totals().foe, over: over,
        curY: cur ? Math.round(cur.y) : -1 };
    };
    window.__dsThrow = function (vx, vy) {
      if (!cur) { return; }
      cur.vx = vx; cur.vy = vy;
      phase = 'roll'; lastT = 0;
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
      hint: function () { UI.toast(UI.t('ds_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
