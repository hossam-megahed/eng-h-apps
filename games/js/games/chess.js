/* Chess: full legal-move rules from chess.js (BSD-2, bundled offline) + our own
   alpha-beta search for the computer. Pieces animate with CSS transforms. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.chess = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var depth = diff === 'easy' ? 1 : (diff === 'medium' ? 2 : 3);
    var game = new window.Chess();
    var sel = null, legalForSel = [], thinking = false, over = false;
    var lastMove = null, pieces = {}, pieceSeq = 0;

    var FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    var GLYPH = { w: { k: '\u2654', q: '\u2655', r: '\u2656', b: '\u2657', n: '\u2658', p: '\u2659' },
                  b: { k: '\u265A', q: '\u265B', r: '\u265C', b: '\u265D', n: '\u265E', p: '\u265F' } };
    var VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
    var CENTER = { d4: 1, e4: 1, d5: 1, e5: 1, c4: 1, f4: 1, c5: 1, f5: 1 };

    root.innerHTML = '<div class="chess-wrap"><div class="chess-top"><span id="chessturn"></span>' +
      '<span id="chesscaps" class="chess-caps"></span></div>' +
      '<div class="chess-board" id="chessboard"></div></div>';
    var boardEl = root.querySelector('#chessboard');

    function sq(r, c) { return FILES[c] + (8 - r); }

    function buildBoard() {
      var html = '', r, c;
      for (r = 0; r < 8; r++) {
        for (c = 0; c < 8; c++) {
          var light = (r + c) % 2 === 0;
          html += '<div class="chess-sq ' + (light ? 'sq-light' : 'sq-dark') + '" data-sq="' + sq(r, c) + '">' +
            '<span class="chess-dot"></span></div>';
        }
      }
      boardEl.innerHTML = html;
    }

    function squarePos(name) {
      var f = FILES.indexOf(name.charAt(0));
      var r = 8 - parseInt(name.charAt(1), 10);
      return { r: r, c: f, x: f * 12.5, y: r * 12.5 };
    }

    function syncPieces(animate) {
      var board = game.board(), r, c, keep = {}, i;
      for (r = 0; r < 8; r++) {
        for (c = 0; c < 8; c++) {
          var pc = board[r][c];
          if (!pc) { continue; }
          var name = sq(r, c);
          var id = name + '_' + pc.color + pc.type;
          keep[id] = true;
          var el = pieces[id];
          if (!el) {
            el = document.createElement('div');
            el.className = 'chess-piece ' + (pc.color === 'w' ? 'piece-w' : 'piece-b');
            el.innerHTML = '<span>' + GLYPH[pc.color][pc.type] + '</span>';
            el.style.transform = 'translate(' + (c * 100) + '%,' + (r * 100) + '%)';
            boardEl.appendChild(el);
            pieces[id] = el;
            if (animate) {
              el.className += ' piece-in';
            }
          } else {
            el.style.transform = 'translate(' + (c * 100) + '%,' + (r * 100) + '%)';
          }
        }
      }
      for (i in pieces) {
        if (pieces.hasOwnProperty(i) && !keep[i]) {
          var dead = pieces[i];
          dead.className += ' piece-out';
          (function (d) { window.setTimeout(function () { if (d.parentNode) { d.parentNode.removeChild(d); } }, 160); })(dead);
          delete pieces[i];
        }
      }
    }

    function clearBoardPieces() {
      var k;
      for (k in pieces) { if (pieces.hasOwnProperty(k)) { if (pieces[k].parentNode) { pieces[k].parentNode.removeChild(pieces[k]); } } }
      pieces = {};
    }

    function refreshStatus() {
      var el = root.querySelector('#chessturn');
      if (over) { return; }
      var turn = game.turn() === 'w' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var extra = '';
      if (game.in_check()) { extra = ' · ' + UI.t('chess_check'); }
      if (thinking) { extra = ' · ' + UI.t('chess_thinking'); }
      /* the game status pill above the board already names whose turn it is;
         this row only carries the pieces each side has captured */
      el.innerHTML = '';
      api.status(turn + extra);
      /* captured tray */
      var caps = root.querySelector('#chesscaps');
      if (caps) {
        var missing = { w: [], b: [] }, counts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
        var board = game.board(), r, c, k;
        for (r = 0; r < 8; r++) { for (c = 0; c < 8; c++) { if (board[r][c]) { counts[board[r][c].type]--; } } }
        var txt = '';
        for (k in counts) {
          if (counts[k] > 0) { txt += GLYPH.b[k] + ' ' + counts[k] + '  '; }
        }
        caps.innerHTML = '<span dir="ltr">' + txt + '</span>';
        var topEl = root.querySelector('.chess-top');
        if (topEl) { topEl.style.display = txt ? 'flex' : 'none'; }
      }
    }

    function showMoves(from) {
      var cells = boardEl.querySelectorAll('.chess-sq'), i;
      for (i = 0; i < cells.length; i++) { cells[i].className = cells[i].className.replace(' sq-sel', '').replace(' sq-target', ''); }
      legalForSel = [];
      if (!from) { return; }
      var moves = game.moves({ square: from, verbose: true }), k;
      for (k = 0; k < moves.length; k++) {
        legalForSel.push(moves[k]);
        var cell = boardEl.querySelector('[data-sq="' + moves[k].to + '"]');
        if (cell) { cell.className += ' sq-target'; }
      }
      var selCell = boardEl.querySelector('[data-sq="' + from + '"]');
      if (selCell) { selCell.className += ' sq-sel'; }
    }

    function markLast() {
      var cells = boardEl.querySelectorAll('.chess-sq'), i;
      for (i = 0; i < cells.length; i++) { cells[i].className = cells[i].className.replace(' sq-last', ''); }
      if (!lastMove) { return; }
      var a = boardEl.querySelector('[data-sq="' + lastMove.from + '"]');
      var b = boardEl.querySelector('[data-sq="' + lastMove.to + '"]');
      if (a) { a.className += ' sq-last'; }
      if (b) { b.className += ' sq-last'; }
    }

    function checkEnd() {
      if (!game.game_over()) { return false; }
      over = true;
      var title, outcome;
      if (game.in_checkmate()) {
        var loser = game.turn();
        var winner = loser === 'w' ? 'b' : 'w';
        if (twoP) { title = winner === 'w' ? UI.t('p1_wins') : UI.t('p2_wins'); }
        else { title = winner === 'w' ? UI.t('you_win') : UI.t('you_lose'); }
        outcome = (twoP || winner === 'w') ? 'win' : 'lose';
        UI.beep(outcome === 'win' ? 'win' : 'lose');
      } else {
        title = UI.t('draw');
        outcome = 'draw';
      }
      api.status(title, outcome === 'win' ? 'status-win' : 'status-lose');
      api.finish({ outcome: outcome, title: title });
      return true;
    }

    function doMove(mv) {
      var res = game.move(mv);
      if (!res) { return false; }
      lastMove = { from: res.from, to: res.to };
      sel = null;
      showMoves(null);
      syncPieces(true);
      markLast();
      UI.beep(res.captured ? 'place' : 'move');
      UI.vibrate(8);
      refreshStatus();
      if (checkEnd()) { return true; }
      if (!twoP && game.turn() === 'b') {
        thinking = true;
        refreshStatus();
        window.setTimeout(aiMove, 260);
      }
      return true;
    }

    /* ---------- search ---------- */
    function evaluate() {
      var board = game.board(), r, c, score = 0;
      for (r = 0; r < 8; r++) {
        for (c = 0; c < 8; c++) {
          var pc = board[r][c];
          if (!pc) { continue; }
          var v = VAL[pc.type];
          var name = sq(r, c);
          if (CENTER[name]) { v += 12; }
          score += pc.color === 'w' ? v : -v;
        }
      }
      return score;
    }

    function search(d, alpha, beta, maximizing) {
      if (d === 0 || game.game_over()) {
        if (game.in_checkmate()) { return maximizing ? -99999 : 99999; }
        if (game.in_draw() || game.in_stalemate()) { return 0; }
        return evaluate();
      }
      var moves = game.moves({ verbose: true }), i;
      /* captures first for better pruning */
      moves.sort(function (a, b) { return (b.captured ? 1 : 0) - (a.captured ? 1 : 0); });
      var best = maximizing ? -99999 : 99999;
      for (i = 0; i < moves.length; i++) {
        game.move(moves[i]);
        var sc = search(d - 1, alpha, beta, !maximizing);
        game.undo();
        if (maximizing) {
          if (sc > best) { best = sc; }
          if (best > alpha) { alpha = best; }
        } else {
          if (sc < best) { best = sc; }
          if (best < beta) { beta = best; }
        }
        if (beta <= alpha) { break; }
      }
      return best;
    }

    function aiMove() {
      if (over) { return; }
      var moves = game.moves({ verbose: true }), i;
      if (!moves.length) { thinking = false; return; }
      moves.sort(function (a, b) { return (b.captured ? 1 : 0) - (a.captured ? 1 : 0); });
      var bestScore = 99999, best = moves[0];
      for (i = 0; i < moves.length; i++) {
        game.move(moves[i]);
        var sc = search(depth - 1, -99999, 99999, true);
        game.undo();
        sc += (Math.random() * 4) - 2; /* tiny jitter so equal lines vary */
        if (sc < bestScore) { bestScore = sc; best = moves[i]; }
      }
      thinking = false;
      doMove(best);
    }

    /* ---------- input ---------- */
    boardEl.onclick = function (ev) {
      if (over || thinking) { return; }
      if (!twoP && game.turn() === 'b') { return; }
      var el = ev.target;
      while (el && el !== boardEl && !el.getAttribute('data-sq')) { el = el.parentNode; }
      if (!el || el === boardEl) { return; }
      var name = el.getAttribute('data-sq');
      var i, mv = null;
      for (i = 0; i < legalForSel.length; i++) { if (legalForSel[i].to === name) { mv = legalForSel[i]; } }
      if (mv) {
        doMove({ from: mv.from, to: mv.to, promotion: 'q' });
        return;
      }
      var board = game.board();
      var r = 8 - parseInt(name.charAt(1), 10), c = FILES.indexOf(name.charAt(0));
      var pc = board[r][c];
      if (pc && pc.color === game.turn()) {
        sel = name;
        showMoves(name);
        UI.beep('select');
      } else {
        showMoves(null);
        sel = null;
      }
    };

    buildBoard();
    clearBoardPieces();
    syncPieces(false);
    refreshStatus();
    if (!twoP && game.turn() === 'b') { aiMove(); }

    return {
      destroy: function () { over = true; boardEl.onclick = null; },
      hint: function () {
        if (over || thinking) { return; }
        var moves = game.moves({ verbose: true }), i, best = moves[0], bestScore = -99999;
        for (i = 0; i < moves.length; i++) {
          game.move(moves[i]);
          var sc = evaluate();
          game.undo();
          if (sc > bestScore) { bestScore = sc; best = moves[i]; }
        }
        showMoves(best.from);
      }
    };
  }
};
