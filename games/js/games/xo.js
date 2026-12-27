/* XO (tic-tac-toe) - vs computer (3 levels) or two players on one phone. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.xo = {
  start: function (root, opts, api) {
    var b = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    var over = false, turn = 1, aiTimer = null;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var winLine = null;
    var LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

    root.innerHTML = '<div class="xo-grid" id="xog"></div>';
    var gridEl = root.querySelector('#xog');

    function status() {
      if (over) { return; }
      if (twoP) { api.status(turn === 1 ? UI.t('p1_turn') + ' (X)' : UI.t('p2_turn') + ' (O)'); }
      else { api.status(turn === 1 ? UI.t('your_turn') + ' (X)' : UI.t('ai_turn') + ' (O)'); }
    }
    function t() { return UI.t; }

    function winner() {
      var i, l;
      for (i = 0; i < LINES.length; i++) {
        l = LINES[i];
        if (b[l[0]] && b[l[0]] === b[l[1]] && b[l[1]] === b[l[2]]) { return { p: b[l[0]], line: l }; }
      }
      return null;
    }
    function full() {
      var i;
      for (i = 0; i < 9; i++) { if (!b[i]) { return false; } }
      return true;
    }

    var prevB = [];
    function draw() {
      var i, html = '';
      for (i = 0; i < 9; i++) {
        var cls = 'xo-cell';
        var txt = '';
        if (b[i] === 1) { cls += ' xo-x'; txt = 'X'; }
        if (b[i] === 2) { cls += ' xo-o'; txt = 'O'; }
        if (b[i] && prevB[i] !== b[i]) { cls += ' fx-mark-in'; }
        if (winLine && (winLine[0] === i || winLine[1] === i || winLine[2] === i)) { cls += ' xo-win'; }
        html += '<button type="button" class="' + cls + '" data-i="' + i + '">' + txt + '</button>';
      }
      gridEl.innerHTML = html;
      prevB = b.slice();
    }

    function endGame(w) {
      over = true;
      if (w) {
        winLine = w.line;
        draw();
        UI.beep(twoP ? 'win' : (w.p === 1 ? 'win' : 'lose'));
        UI.vibrate(30);
        if (twoP) {
          api.status(w.p === 1 ? UI.t('p1_wins') : UI.t('p2_wins'), 'status-win');
          api.finish({ outcome: 'win', title: w.p === 1 ? UI.t('p1_wins') : UI.t('p2_wins') });
        } else if (w.p === 1) {
          api.status(UI.t('you_win'), 'status-win');
          if (diff === 'hard') { Store.unlockAch('perfect_xo'); }
          api.finish({ outcome: 'win', title: UI.t('you_win') });
        } else {
          api.status(UI.t('you_lose'), 'status-lose');
          api.finish({ outcome: 'lose', title: UI.t('you_lose') });
        }
      } else {
        draw();
        api.status(UI.t('draw'), '');
        api.finish({ outcome: 'draw', title: UI.t('draw') });
      }
    }

    function checkEnd() {
      var w = winner();
      if (w) { endGame(w); return true; }
      if (full()) { endGame(null); return true; }
      return false;
    }

    function emptyCells() {
      var out = [], i;
      for (i = 0; i < 9; i++) { if (!b[i]) { out.push(i); } }
      return out;
    }

    function bestMove() {
      /* minimax, X maximizes (1), O minimizes (2) */
      function score(state, player, depth) {
        var w = null, i, l;
        for (i = 0; i < LINES.length; i++) {
          l = LINES[i];
          if (state[l[0]] && state[l[0]] === state[l[1]] && state[l[1]] === state[l[2]]) { w = state[l[0]]; }
        }
        if (w === 1) { return 10 - depth; }
        if (w === 2) { return depth - 10; }
        var filled = true;
        for (i = 0; i < 9; i++) { if (!state[i]) { filled = false; } }
        if (filled) { return 0; }
        var best = player === 1 ? -99 : 99, moves = [], k;
        for (k = 0; k < 9; k++) { if (!state[k]) { moves.push(k); } }
        for (i = 0; i < moves.length; i++) {
          var next = state.slice(0);
          next[moves[i]] = player;
          var s = score(next, player === 1 ? 2 : 1, depth + 1);
          if (player === 1) { if (s > best) { best = s; } }
          else { if (s < best) { best = s; } }
        }
        return best;
      }
      var empt = emptyCells(), bestVal = 99, bestIdx = empt[0], i;
      for (i = 0; i < empt.length; i++) {
        var nb = b.slice(0);
        nb[empt[i]] = 2;
        var v = score(nb, 1, 0);
        if (v < bestVal) { bestVal = v; bestIdx = empt[i]; }
      }
      return bestIdx;
    }

    function simpleAi() {
      var empt = emptyCells(), i, k;
      /* win if possible */
      for (i = 0; i < empt.length; i++) {
        b[empt[i]] = 2;
        var w = winner();
        b[empt[i]] = 0;
        if (w && w.p === 2) { return empt[i]; }
      }
      /* block */
      var blockChance = diff === 'easy' ? 0.45 : 0.92;
      if (Math.random() < blockChance) {
        for (i = 0; i < empt.length; i++) {
          b[empt[i]] = 1;
          var w2 = winner();
          b[empt[i]] = 0;
          if (w2 && w2.p === 1) { return empt[i]; }
        }
      }
      if (diff === 'medium' && b[4] === 0 && Math.random() < 0.7) { return 4; }
      var corners = [0, 2, 6, 8], avail = [];
      for (k = 0; k < corners.length; k++) { if (!b[corners[k]]) { avail.push(corners[k]); } }
      if (avail.length && Math.random() < 0.5) { return avail[Math.floor(Math.random() * avail.length)]; }
      return empt[Math.floor(Math.random() * empt.length)];
    }

    function aiTurn() {
      if (over) { return; }
      var idx;
      if (diff === 'hard') { idx = bestMove(); }
      else { idx = simpleAi(); }
      b[idx] = 2;
      UI.beep('tap');
      draw();
      if (checkEnd()) { return; }
      turn = 1;
      status();
    }

    function humanMove(i) {
      if (over) { return; }
      if (b[i]) { UI.beep('reject'); return; }
      b[i] = turn;
      UI.beep('tap');
      UI.vibrate(10);
      draw();
      if (checkEnd()) { return; }
      if (twoP) {
        turn = turn === 1 ? 2 : 1;
        status();
        return;
      }
      turn = 2;
      status();
      aiTimer = window.setTimeout(aiTurn, 320);
    }

    gridEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== gridEl && !el.getAttribute('data-i')) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      if (!twoP && turn !== 1) { return; }
      humanMove(parseInt(el.getAttribute('data-i'), 10));
    };

    draw();
    status();

    return {
      destroy: function () { if (aiTimer) { window.clearTimeout(aiTimer); } gridEl.onclick = null; },
      hint: function () {
        if (over) { return; }
        if (!twoP && turn !== 1) { return; }
        var idx = bestMove();
        var cells = gridEl.children;
        if (cells[idx]) { cells[idx].className = cells[idx].className + ' xo-win'; }
      }
    };
  }
};
