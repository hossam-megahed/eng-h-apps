/* Go: surround stones, claim territory. 9x9, ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.go = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var N = 9;
    var B = [], turn = 1, over = false, passes = 0, koPoint = -1, captured = [0, 0], aiTimer = null;
    var lastMove = -1;

    function idx(r, c) { return r * N + c; }
    function other(p) { return p === 1 ? 2 : 1; }

    function reset() {
      var i;
      B = [];
      for (i = 0; i < N * N; i++) { B.push(0); }
      turn = 1; over = false; passes = 0; koPoint = -1; captured = [0, 0]; lastMove = -1;
      render();
      status();
    }

    function nbrs(i) {
      var r = Math.floor(i / N), c = i % N, out = [];
      if (r > 0) { out.push(i - N); }
      if (r < N - 1) { out.push(i + N); }
      if (c > 0) { out.push(i - 1); }
      if (c < N - 1) { out.push(i + 1); }
      return out;
    }

    /* stones of one colour connected to i, and their liberty count */
    function group(i, board) {
      var col = board[i], seen = {}, stones = [], libs = {}, stack = [i], k, n, j;
      seen[i] = 1;
      while (stack.length) {
        n = stack.pop();
        stones.push(n);
        var nb = nbrs(n);
        for (k = 0; k < nb.length; k++) {
          j = nb[k];
          if (board[j] === 0) { libs[j] = 1; }
          else if (board[j] === col && !seen[j]) { seen[j] = 1; stack.push(j); }
        }
      }
      return { stones: stones, libs: Object.keys(libs).length };
    }

    function tryMove(board, i, p) {
      if (board[i] !== 0) { return null; }
      var nb = board.slice(), k, j;
      nb[i] = p;
      var dead = [];
      var around = nbrs(i);
      for (k = 0; k < around.length; k++) {
        j = around[k];
        if (nb[j] !== other(p)) { continue; }
        var g = group(j, nb);
        if (g.libs === 0) {
          var m;
          for (m = 0; m < g.stones.length; m++) { nb[g.stones[m]] = 0; dead.push(g.stones[m]); }
        }
      }
      if (!dead.length) {
        var mine = group(i, nb);
        if (mine.libs === 0) { return null; }   /* suicide */
      }
      return { board: nb, dead: dead };
    }

    function legalMoves(board, p, ko) {
      var out = [], i, res;
      for (i = 0; i < N * N; i++) {
        if (board[i] !== 0) { continue; }
        res = tryMove(board, i, p);
        if (!res) { continue; }
        if (ko >= 0 && res.dead.length === 1 && res.dead[0] === ko) { continue; }
        out.push({ i: i, res: res });
      }
      return out;
    }

    function render() {
      var r, c, html = '<div class="go-wrap"><div class="go-grid" id="goGrid">';
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          var i = idx(r, c), v = B[i], cls = 'go-cell';
          if (v === 1) { cls += ' go-b'; } else if (v === 2) { cls += ' go-w'; }
          if (i === lastMove) { cls += ' go-last'; }
          html += '<button type="button" class="' + cls + '" data-i="' + i + '"><span class="go-stone"></span></button>';
        }
      }
      html += '</div><div class="go-row"><button type="button" class="btn btn-ghost go-pass" id="goPass">' + UI.t('go_pass') + '</button></div></div>';
      root.innerHTML = html;
      var g = root.querySelector('#goGrid');
      g.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== g && !el.getAttribute('data-i')) { el = el.parentNode; }
        if (!el || el === g) { return; }
        play(parseInt(el.getAttribute('data-i'), 10), 1);
      };
      root.querySelector('#goPass').onclick = function () { doPass(1); };
    }

    function score() {
      var i, k, b = 0, w = 0, terrB = 0, terrW = 0, seen = {};
      for (i = 0; i < N * N; i++) {
        if (B[i] === 1) { b++; } else if (B[i] === 2) { w++; }
      }
      for (i = 0; i < N * N; i++) {
        if (B[i] !== 0 || seen[i]) { continue; }
        var stack = [i], empty = [], edge = {}, kk;
        seen[i] = 1;
        while (stack.length) {
          var n = stack.pop();
          empty.push(n);
          var nb = nbrs(n), j;
          for (kk = 0; kk < nb.length; kk++) {
            j = nb[kk];
            if (B[j] === 0 && !seen[j]) { seen[j] = 1; stack.push(j); }
            else if (B[j] !== 0) { edge[B[j]] = 1; }
          }
        }
        if (edge[1] && !edge[2]) { terrB += empty.length; }
        if (edge[2] && !edge[1]) { terrW += empty.length; }
      }
      return { me: b + terrB, foe: w + terrW };
    }

    function status() {
      if (over) { return; }
      var who = turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var s = twoP ? UI.t('res_p1') + ' ' + captured[0] + '  ·  ' + UI.t('res_p2') + ' ' + captured[1]
                   : UI.t('res_you') + ' ' + captured[0] + '  ·  ' + UI.t('res_rival') + ' ' + captured[1];
      api.status(s + '  ·  ' + who);
    }

    function play(i, p) {
      if (over || turn !== p) { return; }
      var res = tryMove(B, i, p);
      if (!res) { UI.beep('tap'); return; }
      var k;
      for (k = 0; k < res.dead.length; k++) { }
      B = res.board;
      koPoint = res.dead.length === 1 ? res.dead[0] : -1;
      captured[p - 1] += res.dead.length;
      lastMove = i;
      passes = 0;
      UI.beep(res.dead.length ? 'score' : 'tap');
      if (res.dead.length) { UI.vibrate(12); }
      turn = other(p);
      render();
      status();
      if (!twoP && turn === 2) { aiTimer = window.setTimeout(aiPlay, 420); }
    }

    function doPass(p) {
      if (over || turn !== p) { return; }
      passes++;
      turn = other(p);
      UI.beep('tap');
      if (passes >= 2) { finish(); return; }
      status();
      if (!twoP && turn === 2) { aiTimer = window.setTimeout(aiPlay, 380); }
    }

    function finish() {
      over = true;
      var s = score();
      var win = s.me > s.foe, draw = s.me === s.foe;
      var title = draw ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + s.me + ' - ' + s.foe, draw ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: draw ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: s.me + ' - ' + s.foe });
    }

    function aiPlay() {
      if (over || turn !== 2 || twoP) { return; }
      var moves = legalMoves(B, 2, koPoint);
      if (!moves.length) { doPass(2); return; }
      var best = null, bestV = -1e9, i;
      for (i = 0; i < moves.length; i++) {
        var mv = moves[i], v = 0;
        v += mv.res.dead.length * 12;
        if (diff !== 'easy') {
          /* prefer moves that keep liberties and stay near existing stones */
          var g = group(mv.i, mv.res.board);
          v += Math.min(g.libs, 4) * 2;
          var nb = nbrs(mv.i), k;
          for (k = 0; k < nb.length; k++) { if (B[nb[k]] !== 0) { v += 2; } }
          var r = Math.floor(mv.i / N), c = mv.i % N;
          if (r === 0 || r === N - 1 || c === 0 || c === N - 1) { v += 3; }
        }
        if (diff === 'easy') { v += Math.random() * 10; }
        else if (diff === 'medium') { v += Math.random() * 3; }
        if (v > bestV) { bestV = v; best = mv; }
      }
      if (!best) { doPass(2); return; }
      play(best.i, 2);
    }

    window.__goSet = function (str) {
      var i;
      for (i = 0; i < N * N; i++) {
        var ch = str.charAt(i);
        B[i] = ch === '1' ? 1 : (ch === '2' ? 2 : 0);
      }
      render();
    };
    window.__goPlayFor = function (i, p) { play(i, p); };
    window.__goState = function () { return { turn: turn, over: over, passes: passes, capMe: captured[0], capFoe: captured[1] }; };
    window.__goPlay = function (i) { play(i, turn); };
    window.__goPass = function () { doPass(turn); };
    window.__goScore = function () { return score(); };
    window.__goBoard = function () { return B.join(''); };

    reset();

    return {
      hint: function () { UI.toast(UI.t('go_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
