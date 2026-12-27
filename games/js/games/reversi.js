/* Reversi (Othello): place a disc, outflank a line, flip it. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.reversi = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var N = 8;
    var B = [];                  /* 0 empty, 1 dark (me), 2 light (foe) */
    var over = false, turn = 1, pass = false, aiTimer = null;
    var lastMoves = [];
    var W = [
      100, -20,  10,   5,   5,  10, -20, 100,
      -20, -50,  -2,  -2,  -2,  -2, -50, -20,
       10,  -2,   1,   1,   1,   1,  -2,  10,
        5,  -2,   1,   1,   1,   1,  -2,   5,
        5,  -2,   1,   1,   1,   1,  -2,   5,
       10,  -2,   1,   1,   1,   1,  -2,  10,
      -20, -50,  -2,  -2,  -2,  -2, -50, -20,
      100, -20,  10,   5,   5,  10, -20, 100
    ];
    var DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

    function idx(r, c) { return r * N + c; }
    function other(p) { return p === 1 ? 2 : 1; }

    function reset() {
      var i;
      B = [];
      for (i = 0; i < N * N; i++) { B.push(0); }
      B[idx(3, 3)] = 2; B[idx(3, 4)] = 1; B[idx(4, 3)] = 1; B[idx(4, 4)] = 2;
      over = false; turn = 1; pass = false; lastMoves = [];
      render();
      status();
    }

    /* discs that placing `p` at r,c would flip, [] when the move is not legal */
    function flips(r, c, p) {
      var out = [], d, k, rr, cc, line;
      if (B[idx(r, c)] !== 0) { return out; }
      for (d = 0; d < 8; d++) {
        line = [];
        rr = r + DIRS[d][0]; cc = c + DIRS[d][1];
        while (rr >= 0 && rr < N && cc >= 0 && cc < N && B[idx(rr, cc)] === other(p)) {
          line.push(idx(rr, cc));
          rr += DIRS[d][0]; cc += DIRS[d][1];
        }
        if (line.length && rr >= 0 && rr < N && cc >= 0 && cc < N && B[idx(rr, cc)] === p) {
          for (k = 0; k < line.length; k++) { out.push(line[k]); }
        }
      }
      return out;
    }

    function legal(p) {
      var out = [], r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          if (B[idx(r, c)] !== 0) { continue; }
          if (flips(r, c, p).length) { out.push(idx(r, c)); }
        }
      }
      return out;
    }

    function counts() {
      var i, a = 0, b = 0;
      for (i = 0; i < N * N; i++) {
        if (B[i] === 1) { a++; } else if (B[i] === 2) { b++; }
      }
      return { me: a, foe: b };
    }

    function render() {
      var r, c, i, html = '<div class="rv-wrap"><div class="rv-grid" id="rvGrid">';
      var mine = turn === 1 && !over ? legal(1) : [];
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          i = idx(r, c);
          var v = B[i];
          var cls = 'rv-cell';
          if (v === 1) { cls += ' rv-dark'; } else if (v === 2) { cls += ' rv-light'; }
          if (!v && mine.indexOf(i) >= 0) { cls += ' rv-can'; }
          if (lastMoves.indexOf(i) >= 0) { cls += ' rv-fx'; }
          html += '<button type="button" class="' + cls + '" data-i="' + i + '">' +
            (v ? '<span class="rv-disc"></span>' : '') + '</button>';
        }
      }
      html += '</div></div>';
      root.innerHTML = html;
      var g = root.querySelector('#rvGrid');
      g.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== g && !el.getAttribute('data-i')) { el = el.parentNode; }
        if (!el || el === g) { return; }
        humanMove(parseInt(el.getAttribute('data-i'), 10));
      };
    }

    function status() {
      if (over) { return; }
      var s = counts();
      var who = pass ? UI.t('rv_pass') : (turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn')));
      api.status(s.me + ' - ' + s.foe + '  ·  ' + who);
    }

    function apply(i, p) {
      var r = Math.floor(i / N), c = i % N;
      var f = flips(r, c, p), k;
      B[i] = p;
      lastMoves = [i];
      for (k = 0; k < f.length; k++) { B[f[k]] = p; lastMoves.push(f[k]); }
      return f.length;
    }

    function humanMove(i) {
      if (over || turn !== 1) { return; }
      if (legal(1).indexOf(i) < 0) { UI.beep('tap'); return; }
      var n = apply(i, 1);
      UI.beep(n > 2 ? 'score' : 'tap');
      UI.vibrate(n > 2 ? 14 : 8);
      afterMove();
    }

    function afterMove() {
      render();
      var nx = other(turn);
      var canNext = legal(nx).length > 0;
      var canMe = legal(turn).length > 0;
      if (!canNext) {
        if (!canMe) { finish(); return; }
        pass = true;
        status();
        if (turn === 1 && !twoP) { aiTimer = window.setTimeout(aiPlay, 420); }
        else if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 420); }
        return;
      }
      pass = false;
      turn = nx;
      status();
      if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 430); }
    }

    function finish() {
      over = true;
      var s = counts();
      var win = s.me > s.foe, draw = s.me === s.foe;
      var title = draw ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + s.me + ' - ' + s.foe, draw ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: draw ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: s.me + ' - ' + s.foe });
    }

    function scoreMove(i, p, lvl) {
      var v = W[i], r = Math.floor(i / N), c = i % N;
      var f = flips(r, c, p).length;
      v += f * (lvl === 'hard' ? 1 : 2);
      if (lvl === 'hard') {
        /* mobility: how many moves the move leaves the opponent */
        var saved = B.slice(), k;
        var rr = Math.floor(i / N), cc = i % N;
        B[i] = p;
        var fl = flips(rr, cc, p);
        for (k = 0; k < fl.length; k++) { B[fl[k]] = p; }
        v -= legal(other(p)).length * 4;
        B = saved;
        if (r === 0 || r === N - 1 || c === 0 || c === N - 1) { v += 30; }
      }
      return v;
    }

    function aiPlay() {
      if (over || turn !== 2 || twoP) { return; }
      var moves = legal(2), best = -1, bestV = -1e9, i, v;
      if (!moves.length) { afterMove(); return; }
      for (i = 0; i < moves.length; i++) {
        v = scoreMove(moves[i], 2, diff);
        if (diff === 'easy') { v = v * 0.25 + Math.random() * 40; }
        else if (diff === 'medium') { v += Math.random() * 6; }
        if (v > bestV) { bestV = v; best = moves[i]; }
      }
      if (best < 0) { best = moves[0]; }
      apply(best, 2);
      UI.beep('tap');
      afterMove();
    }

    window.__rvState = function () { var s = counts(); return { me: s.me, foe: s.foe, turn: turn, over: over, pass: pass }; };
    window.__rvMove = function (i) { humanMove(i); };
    window.__rvLegal = function () { return legal(turn); };
    window.__rvAI = function () { aiPlay(); };

    reset();

    return {
      hint: function () { UI.toast(UI.t('rv_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
