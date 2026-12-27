/* Checkers (draughts, 8x8): forced captures, multi-jumps, kings, minimax AI. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.checkers = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var depth = diff === 'easy' ? 2 : (diff === 'medium' ? 4 : 6);

    /* board: 64 cells, '' empty, 'r'/'b' man, 'R'/'B' king */
    var bd = [], sel = null, over = false, busy = false, quiet = 0;
    var human = 'r', ai = 'b';
    var lastFrom = -1, lastTo = -1;

    function idx(r, c) { return r * 8 + c; }
    function rowOf(i) { return Math.floor(i / 8); }
    function colOf(i) { return i % 8; }
    function low(p) { return p === '' ? '' : p.toLowerCase(); }
    function isKing(p) { return p === 'R' || p === 'B'; }
    function mine(p, color) { return p !== '' && low(p) === color; }

    function setup() {
      var i;
      bd = [];
      for (i = 0; i < 64; i++) { bd.push(''); }
      for (i = 0; i < 64; i++) {
        var r = rowOf(i), c = colOf(i);
        if ((r + c) % 2 !== 1) { continue; }
        if (r < 3) { bd[i] = 'b'; }
        else if (r > 4) { bd[i] = 'r'; }
      }
      sel = null; over = false; busy = false; quiet = 0;
      lastFrom = -1; lastTo = -1;
    }

    root.innerHTML = '<div class="ck-wrap"><div class="ck-hud">' +
      '<div class="ck-side ck-side-r"><span class="ck-dot ck-dot-r"></span><span id="cks1" dir="ltr">12</span></div>' +
      '<div class="ck-vs">' + UI.esc(UI.t('ck_vs')) + '</div>' +
      '<div class="ck-side ck-side-b"><span class="ck-dot ck-dot-b"></span><span id="cks2" dir="ltr">12</span></div>' +
      '</div><div class="ck-board" id="ckboard"></div></div>';
    var boardEl = root.querySelector('#ckboard');

    function dirsFor(p) {
      if (isKing(p)) { return [[-1, -1], [-1, 1], [1, -1], [1, 1]]; }
      if (low(p) === 'r') { return [[-1, -1], [-1, 1]]; }
      return [[1, -1], [1, 1]];
    }

    function inside(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

    function copyBd(src) { var out = [], i; for (i = 0; i < 64; i++) { out.push(src[i]); } return out; }

    function promoRow(color) { return color === 'r' ? 0 : 7; }

    function promote(p, i) {
      if (p === 'r' && rowOf(i) === 0) { return 'R'; }
      if (p === 'b' && rowOf(i) === 7) { return 'B'; }
      return p;
    }

    /* every capture chain that starts at `from` */
    function chainsFrom(b, from, piece, path, caps, out) {
      var dirs = dirsFor(piece), d;
      for (d = 0; d < dirs.length; d++) {
        var r = rowOf(from) + dirs[d][0], c = colOf(from) + dirs[d][1];
        var r2 = rowOf(from) + dirs[d][0] * 2, c2 = colOf(from) + dirs[d][1] * 2;
        if (!inside(r, c) || !inside(r2, c2)) { continue; }
        var victim = b[r * 8 + c];
        if (victim === '' || low(victim) === low(piece)) { continue; }
        if (b[r2 * 8 + c2] !== '') { continue; }
        var nb = copyBd(b);
        nb[from] = '';
        nb[r * 8 + c] = '';
        var landed = r2 * 8 + c2;
        var np = promote(piece, landed);
        nb[landed] = np;
        var nPath = path.concat([landed]);
        var nCaps = caps.concat([r * 8 + c]);
        if (np !== piece) {
          /* a man that reaches the last row stops there, even mid-chain */
          out.push({ from: from, path: nPath, caps: nCaps });
          continue;
        }
        var before = out.length;
        chainsFrom(nb, landed, np, nPath, nCaps, out);
        if (out.length === before) { out.push({ from: from, path: nPath, caps: nCaps }); }
      }
    }

    function movesFor(b, color) {
      var caps = [], quiet = [], i, r, c, d;
      for (i = 0; i < 64; i++) {
        var p = b[i];
        if (!mine(p, color)) { continue; }
        var out = [];
        chainsFrom(b, i, p, [], [], out);
        caps = caps.concat(out);
        var dirs = dirsFor(p);
        for (d = 0; d < dirs.length; d++) {
          r = rowOf(i) + dirs[d][0]; c = colOf(i) + dirs[d][1];
          if (!inside(r, c)) { continue; }
          if (b[r * 8 + c] === '') { quiet.push({ from: i, path: [r * 8 + c], caps: [] }); }
        }
      }
      if (caps.length > 0) { return caps; }
      return quiet;
    }

    /* one visible step of a move */
    function applyStep(b, from, to) {
      var p = b[from];
      var dr = rowOf(to) - rowOf(from), dc = colOf(to) - colOf(from);
      if (Math.abs(dr) === 2) {
        b[(rowOf(from) + dr / 2) * 8 + (colOf(from) + dc / 2)] = '';
      }
      b[from] = '';
      b[to] = promote(p, to);
      return b[to] !== p;
    }

    function applyMove(b, mv) {
      var i, promoted = false;
      for (i = 0; i < mv.path.length; i++) {
        var from = i === 0 ? mv.from : mv.path[i - 1];
        if (applyStep(b, from, mv.path[i])) { promoted = true; }
      }
      return promoted;
    }

    function count(b, color) {
      var i, n = 0, kings = 0;
      for (i = 0; i < 64; i++) {
        if (mine(b[i], color)) { n++; if (isKing(b[i])) { kings++; } }
      }
      return { men: n, kings: kings };
    }

    function evaluate(b) {
      var i, score = 0;
      for (i = 0; i < 64; i++) {
        var p = b[i];
        if (p === '') { continue; }
        var r = rowOf(i), c = colOf(i);
        var edge = (c === 0 || c === 7) ? 6 : 0;
        if (isKing(p)) {
          score += (low(p) === 'r' ? 1 : -1) * (178 + edge * 0.5 + (3.5 - Math.abs(3.5 - c)) * 1.5);
        } else if (p === 'r') {
          score += 100 + (7 - r) * 5 + edge;
        } else {
          score -= 100 + r * 5 + edge;
        }
      }
      return score;
    }

    function search(b, color, d, alpha, beta) {
      var moves = movesFor(b, color);
      if (moves.length === 0) { return color === 'r' ? -99999 - d : 99999 + d; }
      if (d === 0) { return evaluate(b); }
      var best = color === 'r' ? -Infinity : Infinity, i;
      for (i = 0; i < moves.length; i++) {
        var nb = copyBd(b);
        applyMove(nb, moves[i]);
        var val = search(nb, color === 'r' ? 'b' : 'r', d - 1, alpha, beta);
        if (color === 'r') {
          if (val > best) { best = val; }
          if (best > alpha) { alpha = best; }
        } else {
          if (val < best) { best = val; }
          if (best < beta) { beta = best; }
        }
        if (beta <= alpha) { break; }
      }
      return best;
    }

    function bestMove(b, color) {
      var moves = movesFor(b, color), i;
      if (moves.length === 0) { return null; }
      if (diff === 'easy' && Math.random() < 0.35) {
        return moves[Math.floor(Math.random() * moves.length)];
      }
      var best = null, bestVal = color === 'r' ? -Infinity : Infinity;
      var order = moves.slice(0);
      if (diff === 'easy') { order.sort(function () { return Math.random() - 0.5; }); }
      for (i = 0; i < order.length; i++) {
        var nb = copyBd(b);
        applyMove(nb, order[i]);
        var val = search(nb, color === 'r' ? 'b' : 'r', depth - 1, -Infinity, Infinity);
        if (color === 'r' ? val > bestVal : val < bestVal) { bestVal = val; best = order[i]; }
      }
      return best || moves[0];
    }

    function render() {
      var html = '', r, c, i;
      for (r = 0; r < 8; r++) {
        for (c = 0; c < 8; c++) {
          i = idx(r, c);
          var dark = (r + c) % 2 === 1;
          var cls = 'ck-sq ' + (dark ? 'ck-dark' : 'ck-light');
          if (i === sel) { cls += ' ck-sel'; }
          if (i === lastFrom || i === lastTo) { cls += ' ck-last'; }
          html += '<div class="' + cls + '" data-i="' + i + '">';
          var p = bd[i];
          if (p !== '') {
            cls = 'ck-piece ' + (low(p) === 'r' ? 'ck-p-r' : 'ck-p-b') + (isKing(p) ? ' ck-king' : '');
            if (i === lastTo) { cls += ' ck-drop'; }
            html += '<div class="' + cls + '"><span></span></div>';
          }
          html += '</div>';
        }
      }
      boardEl.innerHTML = html;
      var t = movesFor(bd, turn);
      var forced = t.length > 0 && t[0].caps.length > 0;
      var el1 = root.querySelector('#cks1'), el2 = root.querySelector('#cks2');
      if (el1) { el1.innerHTML = String(count(bd, 'r').men); }
      if (el2) { el2.innerHTML = String(count(bd, 'b').men); }
      if (over) { return; }
      var whose = turn === 'r' ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var extra = '';
      if (turn === 'r' && forced) { extra = ' · ' + UI.t('ck_must'); }
      if (busy) { extra = ' · ' + UI.t('chess_thinking'); }
      api.status(whose + extra);
    }

    var turn = 'r';

    function targetsFor(i) {
      var all = movesFor(bd, turn === 'r' ? 'r' : 'b'), out = [], k;
      for (k = 0; k < all.length; k++) {
        if (all[k].from === i) { out.push(all[k].path[0]); }
      }
      return out;
    }

    function endCheck() {
      var rMoves = movesFor(bd, 'r').length, bMoves = movesFor(bd, 'b').length;
      var rc = count(bd, 'r').men, bc = count(bd, 'b').men;
      if (rc === 0 || rMoves === 0) { finishGame('b'); return true; }
      if (bc === 0 || bMoves === 0) { finishGame('r'); return true; }
      if (quiet >= 50) { finishGame('draw'); return true; }
      return false;
    }

    function finishGame(winner) {
      over = true;
      var title, outcome;
      if (winner === 'draw') {
        title = UI.t('draw'); outcome = 'draw';
      } else if (winner === 'r') {
        title = twoP ? UI.t('p1_wins') : UI.t('you_win'); outcome = 'win';
        if (!twoP && diff === 'hard') { Store.unlockAch('ck_hard'); }
      } else {
        title = twoP ? UI.t('p2_wins') : UI.t('you_lose'); outcome = 'lose';
      }
      api.status(title, outcome === 'win' ? 'status-win' : 'status-lose');
      api.finish({ outcome: outcome, title: title, sub: UI.t('ck_sub') });
      render();
    }

    function afterHuman() {
      if (endCheck()) { return; }
      turn = 'b';
      render();
      if (twoP) { return; }
      busy = true;
      render();
      window.setTimeout(function () {
        var mv = bestMove(bd, 'b');
        busy = false;
        if (!mv) { endCheck(); return; }
        var promoted = applyMove(bd, mv);
        quiet = (mv.caps.length > 0 || promoted) ? 0 : quiet + 1;
        lastFrom = mv.from; lastTo = mv.path[mv.path.length - 1];
        if (mv.caps.length > 0) { UI.beep('click'); UI.vibrate(12); }
        if (promoted) { UI.beep('coin'); }
        turn = 'r';
        if (endCheck()) { return; }
        render();
      }, 340);
    }

    function humanStep(from, to) {
      var p = bd[from];
      var promoted = applyStep(bd, from, to);
      var jump = Math.abs(rowOf(to) - rowOf(from)) === 2;
      quiet = (jump || promoted) ? 0 : quiet + 1;
      lastFrom = from; lastTo = to;
      if (jump) { UI.beep('click'); UI.vibrate(12); }
      if (promoted) { UI.beep('coin'); }
      /* a capture chain that can continue keeps the same piece */
      var follow = [], k;
      if (jump && !promoted) {
        var all = movesFor(bd, turn);
        for (k = 0; k < all.length; k++) {
          if (all[k].from === to && all[k].caps.length > 0) { follow.push(all[k]); }
        }
      }
      if (follow.length > 0) {
        sel = to;
        render();
        return;
      }
      sel = null;
      if (twoP) {
        if (endCheck()) { return; }
        turn = turn === 'r' ? 'b' : 'r';
        render();
        return;
      }
      afterHuman();
    }

    boardEl.onclick = function (ev) {
      if (over || busy) { return; }
      if (!twoP && turn !== 'r') { return; }
      var el = ev.target;
      while (el && el !== boardEl && !el.getAttribute('data-i')) { el = el.parentNode; }
      if (!el || el === boardEl) { return; }
      var i = parseInt(el.getAttribute('data-i'), 10);
      var myColor = turn;
      if (sel !== null) {
        var tg = targetsFor(sel), k;
        for (k = 0; k < tg.length; k++) {
          if (tg[k] === i) { humanStep(sel, i); return; }
        }
      }
      if (mine(bd[i], myColor) && targetsFor(i).length > 0) {
        sel = (sel === i) ? null : i;
        render();
        return;
      }
      if (mine(bd[i], myColor)) { UI.toast(UI.t('ck_blocked')); }
      sel = null;
      render();
    };

    function sizeBoard() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 14;
      var top = boardEl.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh;
      var w = Math.min(boardEl.parentNode.clientWidth, Math.max(240, avail));
      boardEl.style.width = Math.round(w) + 'px';
      boardEl.style.margin = '0 auto';
      var guard = 0;
      while (guard < 4) {
        var f = document.querySelector('.gfoot');
        var over = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (over <= 0 || w <= 240) { break; }
        w = Math.max(240, w - over - 2);
        boardEl.style.width = Math.round(w) + 'px';
        guard++;
      }
    }
    setup();
    render();
    sizeBoard();
    window.addEventListener('resize', sizeBoard, false);
    if (twoP) { api.status(UI.t('p1_turn')); }

    return {
      hint: function () {
        if (over || busy) { return; }
        var color = twoP ? turn : 'r';
        var mv = bestMove(bd, color);
        if (!mv) { return; }
        sel = mv.from;
        render();
        var cells = boardEl.querySelectorAll('[data-i="' + mv.path[0] + '"]');
        if (cells.length) { cells[0].className += ' ck-tip'; }
        UI.toast(UI.t('ck_hint'));
      },
      destroy: function () {
        boardEl.onclick = null;
        window.removeEventListener('resize', sizeBoard, false);
      }
    };
  }
};
