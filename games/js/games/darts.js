/* Darts: 501 countdown, three darts a turn, drag to aim and release to throw. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['darts'] = {
  start: function (root, opts, api) {
    var W = 340, H = 344;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var CX = W / 2, CY = 172;
    var R_BULL = 8, R_OUT_BULL = 16, R_TRIPLE_IN = 62, R_TRIPLE_OUT = 70;
    var R_DOUBLE_IN = 96, R_DOUBLE_OUT = 104;
    var START = 501;

    var ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

    var scatter = diff === 'easy' ? 26 : (diff === 'medium' ? 15 : 8);
    var aiScatter = diff === 'easy' ? 34 : (diff === 'medium' ? 18 : 9);

    var scoreMe = START, scoreFoe = START;
    var dartsLeft = 3, turn = 'me', over = false;
    var aim = null, drag = null, marks = [], foeMarks = [];
    var phase = 'aim', fly = null, raf = null, lastT = 0;

    root.innerHTML = '<div class="dt-wrap"><canvas id="dtc" class="dt-canvas"></canvas>' +
      '<div class="muted center mt6" id="dthint">' + UI.esc(UI.t('dt_hint')) + '</div></div>';
    var cv = root.querySelector('#dtc');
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
        var over2 = f2 ? f2.getBoundingClientRect().bottom - (window.innerHeight - 2) : 0;
        if (over2 <= 0 || h <= 200) { break; }
        h -= Math.ceil(over2);
        cv.style.height = Math.round(h) + 'px';
        cv.style.width = Math.round(h * (W / H)) + 'px';
        guard++;
      }
      applySize();
    }
    applySize();

    function sectorOf(x, y) {
      var dx = x - CX, dy = y - CY;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > R_DOUBLE_OUT) { return { pts: 0, label: UI.t('dt_miss') }; }
      if (d <= R_BULL) { return { pts: 50, label: '50' }; }
      if (d <= R_OUT_BULL) { return { pts: 25, label: '25' }; }
      var ang = Math.atan2(dy, dx) + Math.PI / 2;
      if (ang < 0) { ang += Math.PI * 2; }
      var idx = Math.floor((ang / (Math.PI * 2)) * 20) % 20;
      var val = ORDER[idx];
      var mult = 1;
      if (d >= R_TRIPLE_IN && d <= R_TRIPLE_OUT) { mult = 3; }
      else if (d >= R_DOUBLE_IN && d <= R_DOUBLE_OUT) { mult = 2; }
      return { pts: val * mult, label: (mult === 3 ? 'T' : (mult === 2 ? 'D' : '')) + val };
    }

    function throwDart(x, y, mine) {
      var hit = sectorOf(x, y);
      if (mine) {
        marks.push({ x: x, y: y });
        scoreMe -= hit.pts;
        if (scoreMe < 0) { scoreMe += hit.pts; hit = { pts: 0, label: UI.t('dt_bust') }; }
      } else {
        foeMarks.push({ x: x, y: y });
        scoreFoe -= hit.pts;
        if (scoreFoe < 0) { scoreFoe += hit.pts; hit = { pts: 0, label: UI.t('dt_bust') }; }
      }
      UI.beep(hit.pts >= 40 ? 'score' : 'tap');
      UI.vibrate(10);
      dartsLeft--;
      if (scoreMe === 0 || scoreFoe === 0) { finish(scoreMe === 0); return; }
      if (dartsLeft <= 0) { nextTurn(); return; }
      updateStatus(hit.label);
      phase = 'aim';
    }

    function finish(win) {
      over = true;
      var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
      api.status(title, win ? 'status-win' : 'status-lose');
      api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: scoreMe + ' - ' + scoreFoe });
    }

    function nextTurn() {
      marks = []; foeMarks = [];
      dartsLeft = 3;
      turn = turn === 'me' ? 'foe' : 'me';
      phase = 'aim';
      updateStatus('');
      draw();
      if (turn === 'foe' && !twoP) { window.setTimeout(aiTurn, 520); }
    }

    function updateStatus(lastLabel) {
      if (over) { return; }
      var who = turn === 'me' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var line = scoreMe + ' - ' + scoreFoe + '  ·  ' + who + '  ·  ' + UI.t('dt_darts') + ' ' + dartsLeft;
      if (lastLabel) { line = lastLabel + '  ·  ' + line; }
      api.status(line);
    }

    function aiTurn() {
      if (over || turn !== 'foe') { return; }
      var i;
      for (i = 0; i < 3; i++) {
        (function (k) {
          window.setTimeout(function () {
            if (over || turn !== 'foe') { return; }
            var aimSector = (scoreFoe > 60) ? { x: CX + 30, y: CY - 34 } : { x: CX + 2, y: CY + 2 };
            var ang = Math.random() * Math.PI * 2;
            var rr = Math.random() * aiScatter;
            var x = aimSector.x + Math.cos(ang) * rr;
            var y = aimSector.y + Math.sin(ang) * rr;
            throwDart(x, y, false);
            draw();
          }, 320 + k * 520);
        })(i);
      }
    }

    function draw() {
      var i;
      ctx.clearRect(0, 0, W, H);
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0E1A2C'); g.addColorStop(1, '#0A1220');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      /* board rings */
      var bands = [
        { r: R_DOUBLE_OUT, c: '#141C2A' },
        { r: R_DOUBLE_IN, c: '#1B2A42' },
        { r: R_TRIPLE_OUT, c: '#141C2A' },
        { r: R_TRIPLE_IN, c: '#1B2A42' },
        { r: R_OUT_BULL, c: '#1B2A42' }
      ];
      for (i = 0; i < bands.length; i++) {
        ctx.beginPath(); ctx.arc(CX, CY, bands[i].r, 0, Math.PI * 2);
        ctx.fillStyle = bands[i].c; ctx.fill();
      }
      /* 20 wedges, alternating dark/cream with red/green doubles and triples */
      for (i = 0; i < 20; i++) {
        var a0 = -Math.PI / 2 + (Math.PI * 2 / 20) * i;
        var a1 = a0 + (Math.PI * 2 / 20);
        var even = i % 2 === 0;
        /* single band */
        ctx.beginPath();
        ctx.arc(CX, CY, R_TRIPLE_IN, a0, a1);
        ctx.arc(CX, CY, R_OUT_BULL, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = even ? '#E8DCC2' : '#161C26';
        ctx.fill();
        /* triple ring */
        ctx.beginPath();
        ctx.arc(CX, CY, R_TRIPLE_OUT, a0, a1);
        ctx.arc(CX, CY, R_TRIPLE_IN, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = even ? '#C8452F' : '#2E7D4F';
        ctx.fill();
        /* outer single */
        ctx.beginPath();
        ctx.arc(CX, CY, R_DOUBLE_IN, a0, a1);
        ctx.arc(CX, CY, R_TRIPLE_OUT, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = even ? '#161C26' : '#E8DCC2';
        ctx.fill();
        /* double ring */
        ctx.beginPath();
        ctx.arc(CX, CY, R_DOUBLE_OUT, a0, a1);
        ctx.arc(CX, CY, R_DOUBLE_IN, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = even ? '#2E7D4F' : '#C8452F';
        ctx.fill();
        /* number */
        var mid = (a0 + a1) / 2;
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(ORDER[i]), CX + Math.cos(mid) * (R_DOUBLE_OUT + 10), CY + Math.sin(mid) * (R_DOUBLE_OUT + 10) + 3);
      }
      /* bulls */
      ctx.beginPath(); ctx.arc(CX, CY, R_OUT_BULL, 0, Math.PI * 2); ctx.fillStyle = '#2E7D4F'; ctx.fill();
      ctx.beginPath(); ctx.arc(CX, CY, R_BULL, 0, Math.PI * 2); ctx.fillStyle = '#C8452F'; ctx.fill();

      /* darts already thrown */
      function mark(m, color) {
        ctx.beginPath(); ctx.arc(m.x, m.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1; ctx.stroke();
      }
      for (i = 0; i < foeMarks.length; i++) { mark(foeMarks[i], '#E86A5D'); }
      for (i = 0; i < marks.length; i++) { mark(marks[i], '#4ED07C'); }

      /* aim crosshair */
      if (aim && phase === 'aim') {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(aim.x, aim.y, scatter, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(aim.x - 9, aim.y); ctx.lineTo(aim.x + 9, aim.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(aim.x, aim.y - 9); ctx.lineTo(aim.x, aim.y + 9); ctx.stroke();
      }

      ctx.textAlign = 'left';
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
      aim = { x: pt.x, y: pt.y };
      draw();
      ev.preventDefault();
    }
    function onMove(ev) {
      if (!drag) { return; }
      var pt = toBoard(ev);
      aim = { x: pt.x, y: pt.y };
      draw();
      ev.preventDefault();
    }
    function onUp(ev) {
      if (!drag || !myTurn()) { drag = null; return; }
      var pt = toBoard(ev);
      var ang = Math.random() * Math.PI * 2;
      var rr = Math.random() * scatter;
      var x = pt.x + Math.cos(ang) * rr;
      var y = pt.y + Math.sin(ang) * rr;
      drag = null;
      aim = null;
      throwDart(x, y, true);
      draw();
      ev.preventDefault();
    }

    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    window.__dtState = function () {
      return { me: scoreMe, foe: scoreFoe, turn: turn, darts: dartsLeft, over: over, phase: phase };
    };
    window.__dtThrow = function (x, y, mine) { throwDart(x, y, mine !== false); draw(); };

    updateStatus('');
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    draw();

    return {
      hint: function () { UI.toast(UI.t('dt_hint')); },
      destroy: function () {
        over = true;
        if (raf) { window.cancelAnimationFrame(raf); raf = null; }
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }
};
