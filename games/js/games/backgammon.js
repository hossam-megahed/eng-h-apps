/* Backgammon - 24 points, 15 checkers each, two dice, bar, hits and bear off. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.backgammon = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var board, bar, off, turn, dice, rolled, over, busy, sel, note, cube, cubeOwner;
    var MATCH = Games.impl.backgammon._match;
    if (!api.isRemount || !MATCH) { MATCH = { p1: 0, p2: 0 }; Games.impl.backgammon._match = MATCH; }

    var aiTimer = null, rollTimer = null, spinTimer = null, passTimer = null;
    var boardEl, piecesEl, diceEl, cubeEl, scoreEl, rollBtn, dblBtn, offBtn, barEl;
    var ptEls = [], ckEls = [[], []];
    var DBG = { rolls: 0, moves: 0, hits: 0, off: [0, 0] };

    /* ---------- state ---------- */
    function reset() {
      var i;
      board = [];
      for (i = 0; i < 24; i++) { board[i] = 0; }
      /* you (1) move 23 -> 0, home 0..5 */
      board[23] = 2; board[12] = 5; board[7] = 3; board[5] = 5;
      /* computer (2) moves 0 -> 23, home 18..23 */
      board[0] = -2; board[11] = -5; board[16] = -3; board[18] = -5;
      bar = [0, 0]; off = [0, 0];
      turn = 1; dice = []; rolled = false; over = false; busy = false;
      sel = -2; note = ''; cube = 1; cubeOwner = 0;
    }

    function own(i, p) { return p === 1 ? Math.max(0, board[i]) : Math.max(0, -board[i]); }
    function opp(i, p) { return p === 1 ? Math.max(0, -board[i]) : Math.max(0, board[i]); }
    function dir(p) { return p === 1 ? -1 : 1; }
    function homeStart(p) { return p === 1 ? 0 : 18; }
    function isHome(p, i) { var hs = homeStart(p); return i >= hs && i < hs + 6; }

    function pipCount(p) {
      var i, k, n = 0;
      for (i = 0; i < 24; i++) {
        k = own(i, p);
        if (k) { n += k * (p === 1 ? i + 1 : 24 - i); }
      }
      n += bar[p - 1] * 25;
      return n;
    }

    function allHome(p) {
      var i, s = 0, hs = homeStart(p);
      for (i = hs; i < hs + 6; i++) { s += own(i, p); }
      return s === 15 - off[p - 1];
    }

    function canLand(i, p) { return i >= 0 && i <= 23 && opp(i, p) <= 1; }

    function canBearOff(p, i, d) {
      if (!allHome(p)) { return false; }
      var t = i + dir(p) * d, j;
      if (p === 1) {
        if (t === -1) { return true; }
        if (t < 0) {
          for (j = i + 1; j <= 5; j++) { if (own(j, p) > 0) { return false; } }
          return true;
        }
      } else {
        if (t === 24) { return true; }
        if (t > 23) {
          for (j = i - 1; j >= 18; j--) { if (own(j, p) > 0) { return false; } }
          return true;
        }
      }
      return false;
    }

    function legalFor(p, d) {
      var res = [], i, t;
      if (bar[p - 1] > 0) {
        t = p === 1 ? 24 - d : d - 1;
        if (canLand(t, p)) { res.push({ from: -1, to: t }); }
        return res;
      }
      for (i = 0; i < 24; i++) {
        if (own(i, p) <= 0) { continue; }
        t = i + dir(p) * d;
        if (p === 1 && t < 0) {
          if (canBearOff(p, i, d)) { res.push({ from: i, to: 24 }); }
          continue;
        }
        if (p === 2 && t > 23) {
          if (canBearOff(p, i, d)) { res.push({ from: i, to: 24 }); }
          continue;
        }
        if (canLand(t, p)) { res.push({ from: i, to: t }); }
      }
      return res;
    }

    function unusedIdx() {
      var out = [], i;
      for (i = 0; i < dice.length; i++) { if (!dice[i].used) { out.push(i); } }
      return out;
    }

    function anyMove(p) {
      var i, u = unusedIdx();
      for (i = 0; i < u.length; i++) {
        if (legalFor(p, dice[u[i]].v).length) { return true; }
      }
      return false;
    }

    function applyMove(p, mv) {
      var s = p === 1 ? 1 : -1, hit = false;
      if (mv.from === -1) { bar[p - 1] -= 1; } else { board[mv.from] -= s; }
      if (mv.to === 24) { off[p - 1] += 1; return { hit: false }; }
      if (opp(mv.to, p) === 1) { board[mv.to] += s; bar[2 - p] += 1; hit = true; }
      board[mv.to] += s;
      return { hit: hit };
    }

    /* ---------- view ---------- */
    root.innerHTML = '' +
      '<div class="bg-wrap">' +
      '<div class="bg-top">' +
      '<div class="bg-dice" id="bgdice"></div>' +
      '<div class="bg-meta"><span class="bg-cube" id="bgcube"></span><span class="bg-score" id="bgscore"></span></div>' +
      '</div>' +
      '<div class="bg-stage"><div class="bg-board" id="bgboard"><div class="bg-bar" id="bgbar"></div></div>' +
      '<div class="bg-pieces" id="bgpieces"></div></div>' +
      '<div class="bg-foot">' +
      '<button type="button" class="btn btn-gold btn-block" id="bgroll">' + UI.esc(UI.t('bg_roll')) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="bgdouble">' + UI.esc(UI.t('bg_double')) + '</button>' +
      '<button type="button" class="btn btn-gold" id="bgoff">' + UI.esc(UI.t('bg_off')) + '</button>' +
      '</div>' +
      '</div>';

    boardEl = root.querySelector('#bgboard');
    piecesEl = root.querySelector('#bgpieces');
    diceEl = root.querySelector('#bgdice');
    cubeEl = root.querySelector('#bgcube');
    scoreEl = root.querySelector('#bgscore');
    rollBtn = root.querySelector('#bgroll');
    dblBtn = root.querySelector('#bgdouble');
    offBtn = root.querySelector('#bgoff');
    barEl = root.querySelector('#bgbar');

    (function buildPoints() {
      var i;
      for (i = 0; i < 24; i++) {
        var el = document.createElement('div');
        el.className = 'bg-pt';
        el.setAttribute('data-i', String(i));
        el.innerHTML = '<span class="bg-tri ' + (((i + Math.floor(i / 12)) % 2) ? 'bg-tri-b' : 'bg-tri-a') + '"></span><span class="bg-dot"></span>';
        boardEl.appendChild(el);
        ptEls.push(el);
      }
    })();

    (function buildCheckers() {
      var p, k;
      for (p = 1; p <= 2; p++) {
        for (k = 0; k < 15; k++) {
          var el = document.createElement('div');
          el.className = 'bg-ck bg-ck-' + p;
          piecesEl.appendChild(el);
          ckEls[p - 1].push(el);
        }
      }
    })();

    function slotOf(idx) {
      if (idx >= 12) { return { row: 0, di: idx - 12 }; }
      return { row: 1, di: 11 - idx };
    }

    function layout() {
      if (!boardEl) { return; }
      var W = boardEl.clientWidth;
      if (!W) { return; }
      var top0 = boardEl.getBoundingClientRect().top;
      var room = Math.round(window.innerHeight - top0 - 158);
      var H = Math.round(Math.min(W * 0.62, room > 120 ? room : 120));
      boardEl.style.height = H + 'px';
      var pad = Math.max(6, Math.round(W * 0.022));
      var innerW = W - pad * 2;
      var innerH = H - pad * 2;
      var barW = Math.round(innerW * 0.06);
      var half = (innerW - barW) / 2;
      var cw = half / 6;
      var cs = Math.round(Math.min(cw * 0.80, innerH / 11));
      var step = Math.min(cs * 0.86, (innerH / 2 - cs - 6) / 4.2);
      var i, sl, x, y, tri, colX;

      barEl.style.left = Math.round(pad + half) + 'px';
      barEl.style.top = Math.round(pad) + 'px';
      barEl.style.width = barW + 'px';
      barEl.style.height = Math.round(innerH) + 'px';

      for (i = 0; i < 24; i++) {
        sl = slotOf(i);
        x = pad + (sl.di < 6 ? sl.di * cw : half + barW + (sl.di - 6) * cw);
        y = pad + (sl.row === 0 ? 0 : innerH / 2);
        ptEls[i].style.left = Math.round(x) + 'px';
        ptEls[i].style.top = Math.round(y) + 'px';
        ptEls[i].style.width = Math.round(cw) + 'px';
        ptEls[i].style.height = Math.round(innerH / 2) + 'px';
        tri = ptEls[i].firstChild;
        tri.style.left = Math.round(cw * 0.09) + 'px';
        tri.style.borderLeftWidth = Math.round(cw * 0.41) + 'px';
        tri.style.borderRightWidth = Math.round(cw * 0.41) + 'px';
        if (sl.row === 0) {
          tri.style.top = '0px';
          tri.style.borderTopWidth = Math.round(innerH / 2 - 6) + 'px';
          tri.style.borderBottomWidth = '0px';
        } else {
          tri.style.top = '6px';
          tri.style.borderTopWidth = '0px';
          tri.style.borderBottomWidth = Math.round(innerH / 2 - 6) + 'px';
        }
      }

      var p, k, n, j, el, cy;
      for (p = 1; p <= 2; p++) {
        var ci = 0;
        for (i = 0; i < 24; i++) {
          n = own(i, p);
          sl = slotOf(i);
          colX = pad + (sl.di < 6 ? sl.di * cw : half + barW + (sl.di - 6) * cw);
          for (j = 0; j < n; j++) {
            el = ckEls[p - 1][ci++];
            cy = sl.row === 0 ? (pad + 4 + j * step) : (pad + innerH - cs - 4 - j * step);
            place(el, colX + (cw - cs) / 2, cy, cs);
          }
        }
        for (k = 0; k < bar[p - 1]; k++) {
          el = ckEls[p - 1][ci++];
          cy = p === 1 ? (pad + innerH / 2 + 2 + k * step * 0.62) : (pad + innerH / 2 - cs - 2 - k * step * 0.62);
          place(el, pad + half + (barW - cs) / 2, cy, cs);
        }
        for (; ci < 15; ci++) { ckEls[p - 1][ci].style.display = 'none'; }
      }
      renderDots();
    }

    function place(el, x, y, cs) {
      el.style.display = 'block';
      el.style.left = Math.round(x) + 'px';
      el.style.top = Math.round(y) + 'px';
      el.style.width = cs + 'px';
      el.style.height = cs + 'px';
    }

    function targetsFor(p, from) {
      var res = [], u = unusedIdx(), i, mv, j;
      for (i = 0; i < u.length; i++) {
        mv = legalFor(p, dice[u[i]].v);
        for (j = 0; j < mv.length; j++) {
          if (mv[j].from === from) { res.push({ to: mv[j].to, di: u[i] }); break; }
        }
      }
      return res;
    }

    function renderDots() {
      var i;
      for (i = 0; i < 24; i++) { ptEls[i].className = 'bg-pt'; }
      offBtn.style.display = 'none';
      if (!rolled || over || (turn === 2 && !twoP)) { return; }
      var tg = targetsFor(turn, sel), k, t;
      var canOff = false;
      for (k = 0; k < tg.length; k++) {
        t = tg[k].to;
        if (t === 24) { canOff = true; }
        else { ptEls[t].className = 'bg-pt bg-target'; }
      }
      if (canOff) { offBtn.style.display = 'block'; }
    }

    function pipsHtml(n) {
      var L = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
      var on = L[n] || [], k, h = '';
      for (k = 0; k < 9; k++) { h += '<span class="bg-pip' + (on.indexOf(k) >= 0 ? ' bg-pip-on' : '') + '"></span>'; }
      return h;
    }

    function renderDice() {
      var i, h = '';
      for (i = 0; i < dice.length; i++) {
        h += '<div class="bg-die' + (dice[i].used ? ' bg-die-used' : '') + '"><span class="bg-piprow">' + pipsHtml(dice[i].v) + '</span></div>';
      }
      diceEl.innerHTML = h;
    }

    function render() {
      var mine = twoP ? true : turn === 1;
      layout();
      renderDice();
      cubeEl.innerHTML = UI.esc(UI.t('bg_cube')) + ' <b dir="ltr">' + cube + '</b>';
      scoreEl.innerHTML = '<span dir="ltr"><b>' + MATCH.p1 + '</b> - <b>' + MATCH.p2 + '</b></span>' +
        '  \u00b7  ' + UI.esc(UI.t('bg_off')) + ' <span dir="ltr">' + off[0] + '/15 \u00b7 ' + off[1] + '/15</span>';
      rollBtn.style.display = (!over && mine && !rolled) ? 'block' : 'none';
      dblBtn.style.display = (!over && mine && !rolled && !twoP && cubeOwner !== 1 && cube < 8 && dice.length === 0) ? 'block' : 'none';
      renderDots();
    }

    function status(text, cls) {
      var label = UI.t('turn') + ': ' + (turn === 1 ? UI.t('you') : (twoP ? UI.t('p2') : UI.t('ai')));
      if (note) { label += ' \u00b7 ' + note; }
      api.status(text ? (label + ' \u00b7 ' + text) : label, cls);
    }

    /* ---------- flow ---------- */
    function beginTurn() {
      dice = []; rolled = false; sel = -2; note = '';
      if (diceEl) { diceEl.innerHTML = ''; }
      render();
      if (over) { return; }
      if (turn === 2 && !twoP) {
        status(UI.t('ai_turn'));
        aiTimer = window.setTimeout(aiRoll, 640);
      } else {
        status('');
      }
    }

    function endTurn() {
      if (over) { return; }
      turn = 3 - turn;
      beginTurn();
    }

    function doRoll() {
      if (over || rolled || busy) { return; }
      busy = true;
      UI.beep('dice');
      var ticks = 0;
      spinTimer = window.setInterval(function () {
        dice = [{ v: 1 + Math.floor(Math.random() * 6), used: false }, { v: 1 + Math.floor(Math.random() * 6), used: false }];
        renderDice();
        ticks++;
        if (ticks > 10) { window.clearInterval(spinTimer); spinTimer = null; }
      }, 55);
      rollTimer = window.setTimeout(function () {
        if (spinTimer) { window.clearInterval(spinTimer); spinTimer = null; }
        var a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6);
        dice = [{ v: a, used: false }, { v: b, used: false }];
        if (a === b) { dice.push({ v: a, used: false }, { v: a, used: false }); }
        rolled = true; busy = false; sel = -2;
        DBG.rolls++;
        render();
        if (!anyMove(turn)) {
          UI.beep('reject');
          status(UI.t('bg_no_moves'));
          passTimer = window.setTimeout(function () { if (!over) { endTurn(); } }, 800);
          return;
        }
        status(UI.t('bg_points') + ': ' + pipCount(turn));
        if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 520); }
      }, 620);
    }

    function playMove(p, mv, dieIdx) {
      var res = applyMove(p, mv);
      dice[dieIdx].used = true;
      DBG.moves++;
      if (res.hit) { DBG.hits++; UI.beep('eat'); UI.vibrate(18); note = UI.t('captured'); }
      else if (mv.to === 24) { DBG.off[p - 1]++; UI.beep('score'); UI.vibrate(10); note = UI.t('bg_off'); }
      else { UI.beep('place'); UI.vibrate(6); }
      sel = -2;
      layout();
      if (off[p - 1] >= 15) { finishGame(p); return true; }
      return false;
    }

    function finishGame(p) {
      over = true;
      var win = p === 1;
      var other = 3 - p;
      var mult = cube;
      if (off[other - 1] === 0) {
        mult = cube * ((bar[other - 1] > 0 || hasInWinnerHome(other, p)) ? 3 : 2);
      }
      if (win) { MATCH.p1 += mult; } else { MATCH.p2 += mult; }
      var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
      status(title, win ? 'status-win' : 'status-lose');
      render();
      UI.beep(win ? 'win' : 'lose');
      api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: UI.t('score_label') + ' ' + MATCH.p1 + ' - ' + MATCH.p2 });
    }

    function hasInWinnerHome(loser, winner) {
      /* a backgammon: the loser still has a checker in the winner's home board */
      var hs = homeStart(winner), i;
      for (i = hs; i < hs + 6; i++) { if (own(i, loser) > 0) { return true; } }
      return false;
    }

    /* ---------- computer ---------- */
    function evalPos(p) {
      var i, s = 0;
      s -= pipCount(p) * 0.6;
      s += off[p - 1] * 14;
      s -= bar[p - 1] * 18;
      s += bar[2 - p] * 10;
      for (i = 0; i < 24; i++) {
        var o = own(i, p);
        if (o >= 2) { s += 2.6; } else if (o === 1) { s -= 1.3; }
      }
      return s;
    }

    function scoreMove(p, mv) {
      var s = 0;
      if (mv.to === 24) {
        s += 45;
      } else {
        if (opp(mv.to, p) === 1) { s += 26; }
        if (own(mv.to, p) >= 1) { s += 5 + own(mv.to, p) * 1.2; }
        else { s -= 4; }
        if (mv.from === -1) { s += 14; }
        else if (own(mv.from, p) === 1) { s += 6; }
        if (allHome(p) && isHome(p, mv.to)) { s += 3; }
        s += (p === 1 ? (mv.from - mv.to) : (mv.to - mv.from)) * 0.1;
      }
      if (diff === 'easy') { s += Math.random() * 12; }
      else if (diff === 'medium') { s += Math.random() * 4; }
      return s;
    }

    function aiRoll() { doRoll(); }

    function aiPlay() {
      if (over || !rolled) { return; }
      var p = 2, guard = 0;
      while (guard++ < 8) {
        var u = unusedIdx(), best = null, i, j, mv, sc, seen = {};
        for (i = 0; i < u.length; i++) {
          var d = dice[u[i]].v;
          if (seen[d]) { continue; }
          seen[d] = 1;
          mv = legalFor(p, d);
          for (j = 0; j < mv.length; j++) {
            sc = scoreMove(p, mv[j]);
            if (!best || sc > best.sc) { best = { sc: sc, mv: mv[j], di: u[i] }; }
          }
        }
        if (!best) { break; }
        if (playMove(p, best.mv, best.di)) { return; }
      }
      render();
      if (!anyMove(p)) { endTurn(); return; }
      endTurn();
    }

    /* ---------- cube ---------- */
    function offerDouble() {
      if (over || twoP || rolled || turn !== 1) { return; }
      if (cubeOwner === 1 || cube >= 8) { return; }
      var adv = evalPos(2) - evalPos(1);
      UI.beep('select');
      if (adv > -2) {
        cube = cube * 2; cubeOwner = 1;
        note = UI.t('bg_take');
        UI.beep('coin');
        render();
        status(UI.t('bg_take'));
      } else {
        cube = cube * 2;
        MATCH.p1 += cube;
        over = true;
        render();
        status(UI.t('bg_drop'), 'status-win');
        UI.beep('win');
        api.finish({ outcome: 'win', title: UI.t('bg_drop'), sub: UI.t('score_label') + ' ' + MATCH.p1 + ' - ' + MATCH.p2 });
      }
    }

    /* ---------- input ---------- */
    function onPoint(i) {
      if (over || !rolled || (turn === 2 && !twoP)) { return; }
      var p = turn, tg, k;
      tg = targetsFor(p, sel);
      for (k = 0; k < tg.length; k++) {
        if (tg[k].to === i) {
          var done = playMove(p, { from: sel, to: i }, tg[k].di);
          if (done) { return; }
          if (!anyMove(p)) { endTurn(); } else { render(); status(UI.t('bg_points') + ': ' + pipCount(p)); }
          return;
        }
      }
      if (own(i, p) > 0) {
        if (bar[p - 1] > 0) { UI.beep('reject'); return; }
        sel = i;
        UI.beep('select');
        renderDots();
        return;
      }
      UI.beep('reject');
    }

    function onBar() {
      if (over || !rolled || (turn === 2 && !twoP)) { return; }
      if (bar[turn - 1] > 0) { sel = -1; UI.beep('select'); renderDots(); }
      else { UI.beep('reject'); }
    }

    function onOff() {
      if (over || !rolled || (turn === 2 && !twoP)) { return; }
      var tg = targetsFor(turn, sel), k;
      for (k = 0; k < tg.length; k++) {
        if (tg[k].to === 24) {
          var done = playMove(turn, { from: sel, to: 24 }, tg[k].di);
          if (done) { return; }
          if (!anyMove(turn)) { endTurn(); } else { render(); status(UI.t('bg_points') + ': ' + pipCount(turn)); }
          return;
        }
      }
      UI.beep('reject');
    }

    for (var pi = 0; pi < 24; pi++) {
      (function (idx, el) {
        el.onclick = function () { onPoint(idx); };
      })(pi, ptEls[pi]);
    }
    barEl.onclick = onBar;
    offBtn.onclick = onOff;
    rollBtn.onclick = function () { if (!twoP && turn !== 1) { return; } doRoll(); };
    dblBtn.onclick = offerDouble;

    window.addEventListener('resize', layout, false);

    reset();
    window.setTimeout(layout, 0);
    window.setTimeout(layout, 240);
    if (window.FX) { FX.screenIn(root.querySelector('.bg-wrap')); }
    beginTurn();

    if (window.__SG_DEBUG) {
      window.__bg = {
        st: function () {
          return { board: board.slice(0), bar: bar.slice(0), off: off.slice(0), turn: turn, dice: dice.slice(0), rolled: rolled, over: over, cube: cube, match: { p1: MATCH.p1, p2: MATCH.p2 } };
        },
        roll: function () { doRoll(); },
        legal: function () { return legalFor(turn, dice.length && !dice[0].used ? dice[0].v : 1); },
        play: function (from, to) {
          var tg = targetsFor(turn, from), k;
          for (k = 0; k < tg.length; k++) {
            if (tg[k].to === to) { playMove(turn, { from: from, to: to }, tg[k].di); render(); return true; }
          }
          return false;
        },
        auto: function () {
          var p = turn, u = unusedIdx(), cands = [], i, j, mv;
          for (i = 0; i < u.length; i++) {
            mv = legalFor(p, dice[u[i]].v);
            for (j = 0; j < mv.length; j++) { cands.push({ mv: mv[j], di: u[i] }); }
          }
          if (!cands.length) { return false; }
          var c = cands[Math.floor(Math.random() * cands.length)];
          return playMove(p, c.mv, c.di) ? 'won' : true;
        },
        tick: function () { if (!anyMove(turn)) { endTurn(); return true; } return false; },
        set: function (b, br, of) {
          var i;
          for (i = 0; i < 24; i++) { board[i] = b[i] || 0; }
          bar = [br[0] || 0, br[1] || 0]; off = [of[0] || 0, of[1] || 0];
          layout(); render();
        },
        dbg: function () { return DBG; }
      };
    }

    return {
      destroy: function () {
        if (aiTimer) { window.clearTimeout(aiTimer); }
        if (rollTimer) { window.clearTimeout(rollTimer); }
        if (spinTimer) { window.clearInterval(spinTimer); }
        if (passTimer) { window.clearTimeout(passTimer); }
        window.removeEventListener('resize', layout, false);
        rollBtn.onclick = null; dblBtn.onclick = null; offBtn.onclick = null; barEl.onclick = null;
      }
    };
  }
};
