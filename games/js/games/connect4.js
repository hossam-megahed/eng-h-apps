/* Connect 4 - vs computer (3 levels) or two players. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.connect4 = {
  start: function (root, opts, api) {
    var COLS = 7, ROWS = 6;
    var b = []; /* index r*7+c, row 0 = top */
    var i;
    for (i = 0; i < COLS * ROWS; i++) { b.push(0); }
    var over = false, turn = 1, aiTimer = null, winCells = null;
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';

    var head = '<div class="c4-wrap"><div class="c4-cols" id="c4cols"></div>' +
      '<div class="c4-grid" id="c4grid"></div></div>';
    root.innerHTML = head;
    var gridEl = root.querySelector('#c4grid');
    var colsEl = root.querySelector('#c4cols');

    function status() {
      if (over) { return; }
      if (twoP) { api.status(turn === 1 ? UI.t('p1_turn') : UI.t('p2_turn')); }
      else { api.status(turn === 1 ? UI.t('your_turn') : UI.t('ai_turn')); }
    }

    function idx(r, c) { return r * COLS + c; }

    function dropRow(col) {
      var r;
      for (r = ROWS - 1; r >= 0; r--) {
        if (!b[idx(r, col)]) { return r; }
      }
      return -1;
    }

    function colFull(col) { return b[idx(0, col)] !== 0; }

    function findWin(state) {
      var r, c, p, k, cells;
      var dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          p = state[idx(r, c)];
          if (!p) { continue; }
          for (k = 0; k < dirs.length; k++) {
            var dr = dirs[k][0], dc = dirs[k][1];
            var r2 = r + dr * 3, c2 = c + dc * 3;
            if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) { continue; }
            cells = [];
            var ok = true, s;
            for (s = 0; s < 4; s++) {
              var rr = r + dr * s, cc = c + dc * s;
              if (state[idx(rr, cc)] !== p) { ok = false; break; }
              cells.push(idx(rr, cc));
            }
            if (ok) { return { p: p, cells: cells }; }
          }
        }
      }
      return null;
    }

    function boardFull() {
      var c;
      for (c = 0; c < COLS; c++) { if (!colFull(c)) { return false; } }
      return true;
    }

    var prevB = [];
    function draw() {
      var html = '', r, c;
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          var v = b[idx(r, c)];
          var discCls = 'c4-disc';
          if (v && prevB[idx(r, c)] !== v) { discCls += ' fx-disc-drop'; }
          if (v === 1) { discCls += ' c4-p1'; }
          if (v === 2) { discCls += ' c4-p2'; }
          if (winCells && winCells.indexOf(idx(r, c)) >= 0) { discCls += ' c4-win'; }
          html += '<div class="c4-cell" data-col="' + c + '"><div class="c4-hole">' +
            (v ? '<div class="' + discCls + '"></div>' : '') + '</div></div>';
        }
      }
      gridEl.innerHTML = html;
      prevB = b.slice();
      var ch = '', k;
      for (k = 0; k < COLS; k++) { ch += '<button type="button" class="c4-colbtn" data-col="' + k + '">&#9660;</button>'; }
      colsEl.innerHTML = ch;
    }

    function endGame(w) {
      over = true;
      if (w) {
        winCells = w.cells;
        draw();
        if (twoP) {
          api.status(w.p === 1 ? UI.t('p1_wins') : UI.t('p2_wins'), 'status-win');
          api.finish({ outcome: 'win', title: w.p === 1 ? UI.t('p1_wins') : UI.t('p2_wins') });
        } else if (w.p === 1) {
          api.status(UI.t('you_win'), 'status-win');
          api.finish({ outcome: 'win', title: UI.t('you_win') });
        } else {
          api.status(UI.t('you_lose'), 'status-lose');
          api.finish({ outcome: 'lose', title: UI.t('you_lose') });
        }
        UI.beep('win'); UI.vibrate(30);
      } else {
        api.status(UI.t('draw'));
        api.finish({ outcome: 'draw', title: UI.t('draw') });
      }
    }

    function place(col, player) {
      var r = dropRow(col);
      if (r < 0) { return false; }
      b[idx(r, col)] = player;
      return true;
    }

    function afterMove() {
      var w = findWin(b);
      if (w) { endGame(w); return true; }
      if (boardFull()) { endGame(null); return true; }
      return false;
    }

    /* ---- AI ---- */
    function validCols(state) {
      var out = [], c;
      for (c = 0; c < COLS; c++) { if (!state[idx(0, c)]) { out.push(c); } }
      return out;
    }
    function cloneWith(state, col, player) {
      var nb = state.slice(0), r;
      for (r = ROWS - 1; r >= 0; r--) {
        if (!nb[idx(r, col)]) { nb[idx(r, col)] = player; break; }
      }
      return nb;
    }
    function evalWindow(win, me) {
      var mine = 0, theirs = 0, empty = 0, k;
      for (k = 0; k < win.length; k++) {
        if (win[k] === me) { mine++; }
        else if (win[k] === 0) { empty++; }
        else { theirs++; }
      }
      if (mine && theirs) { return 0; }
      if (mine === 3 && empty === 1) { return 50; }
      if (mine === 2 && empty === 2) { return 8; }
      if (mine === 1 && empty === 3) { return 1; }
      if (theirs === 3 && empty === 1) { return -55; }
      if (theirs === 2 && empty === 2) { return -9; }
      if (theirs === 1 && empty === 3) { return -1; }
      return 0;
    }
    function heuristic(state, me) {
      var score = 0, r, c, k, s;
      var center = 0;
      for (r = 0; r < ROWS; r++) { if (state[idx(r, 3)] === me) { center++; } }
      score += center * 3;
      var dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          for (k = 0; k < dirs.length; k++) {
            var dr = dirs[k][0], dc = dirs[k][1];
            var r2 = r + dr * 3, c2 = c + dc * 3;
            if (r2 < 0 || r2 >= ROWS || c2 < 0 || c2 >= COLS) { continue; }
            var win = [];
            for (s = 0; s < 4; s++) { win.push(state[idx(r + dr * s, c + dc * s)]); }
            score += evalWindow(win, me);
          }
        }
      }
      return score;
    }
    function minimax(state, depth, alpha, beta, player, me) {
      var w = findWin(state);
      if (w) { return w.p === me ? (100000 - (10 - depth)) : -(100000 - (10 - depth)); }
      var cols = validCols(state);
      if (!cols.length) { return 0; }
      if (depth === 0) { return heuristic(state, me); }
      var i, best;
      if (player === me) {
        best = -999999;
        for (i = 0; i < cols.length; i++) {
          var v = minimax(cloneWith(state, cols[i], player), depth - 1, alpha, beta, player === 1 ? 2 : 1, me);
          if (v > best) { best = v; }
          if (best > alpha) { alpha = best; }
          if (beta <= alpha) { break; }
        }
        return best;
      }
      best = 999999;
      for (i = 0; i < cols.length; i++) {
        var v2 = minimax(cloneWith(state, cols[i], player), depth - 1, alpha, beta, player === 1 ? 2 : 1, me);
        if (v2 < best) { best = v2; }
        if (best < beta) { beta = best; }
        if (beta <= alpha) { break; }
      }
      return best;
    }
    function aiMove() {
      if (over) { return; }
      var cols = validCols(b), pick = cols[0], i;
      if (diff === 'easy') {
        /* random, but take an immediate win half the time */
        var winCol = -1;
        for (i = 0; i < cols.length; i++) {
          if (findWin(cloneWith(b, cols[i], 2))) { winCol = cols[i]; break; }
        }
        if (winCol >= 0 && Math.random() < 0.6) { pick = winCol; }
        else { pick = cols[Math.floor(Math.random() * cols.length)]; }
      } else {
        var depth = diff === 'medium' ? 2 : 4;
        var best = -999999;
        for (i = 0; i < cols.length; i++) {
          var v = minimax(cloneWith(b, cols[i], 2), depth, -999999, 999999, 1, 2);
          v += (3 - Math.abs(cols[i] - 3)) * 0.4;
          if (v > best) { best = v; pick = cols[i]; }
        }
      }
      place(pick, 2);
      UI.beep('drop');
      draw();
      if (afterMove()) { return; }
      turn = 1;
      status();
    }

    function play(col) {
      if (over) { return; }
      if (!twoP && turn !== 1) { return; }
      if (colFull(col)) { UI.beep('reject'); UI.vibrate(8); return; }
      place(col, turn);
      UI.beep('tap'); UI.vibrate(10);
      draw();
      if (afterMove()) { return; }
      if (twoP) {
        turn = turn === 1 ? 2 : 1;
        status();
        return;
      }
      turn = 2;
      status();
      aiTimer = window.setTimeout(aiMove, 380);
    }

    gridEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== gridEl && el.getAttribute('data-col') === null) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      play(parseInt(el.getAttribute('data-col'), 10));
    };
    colsEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== colsEl && el.getAttribute('data-col') === null) { el = el.parentNode; }
      if (!el || el === colsEl) { return; }
      play(parseInt(el.getAttribute('data-col'), 10));
    };

    draw();
    status();

    return {
      destroy: function () { if (aiTimer) { window.clearTimeout(aiTimer); } gridEl.onclick = null; colsEl.onclick = null; },
      hint: function () {
        if (over || (!twoP && turn !== 1)) { return; }
        var cols = validCols(b), bestCol = cols[0], i, best = -999999;
        for (i = 0; i < cols.length; i++) {
          var v = minimax(cloneWith(b, cols[i], turn), 2, -999999, 999999, turn === 1 ? 2 : 1, turn);
          if (v > best) { best = v; bestCol = cols[i]; }
        }
        var btns = colsEl.children;
        if (btns[bestCol]) { btns[bestCol].style.color = '#4ED07C'; }
      }
    };
  }
};
