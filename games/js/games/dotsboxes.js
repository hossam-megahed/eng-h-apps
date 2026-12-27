/* Dots and Boxes: draw the edges, close a box to score and play again. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.dotsboxes = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var N = 4;                     /* boxes per side */
    var H = [], V = [], BOX = [];  /* H[r][c] r=0..N, c=0..N-1 ; V[r][c] r=0..N-1, c=0..N */
    var over = false, turn = 1, myScore = 0, foeScore = 0, aiTimer = null;
    var lastEdge = '';

    function reset() {
      H = []; V = []; BOX = [];
      var r, c;
      for (r = 0; r <= N; r++) {
        H.push([]); V.push([]);
        for (c = 0; c < N; c++) { H[r].push(0); }
        for (c = 0; c <= N; c++) { V[r].push(0); }
      }
      for (r = 0; r < N; r++) {
        BOX.push([]);
        for (c = 0; c < N; c++) { BOX[r].push(0); }
      }
      myScore = 0; foeScore = 0; turn = 1; over = false; lastEdge = '';
      render();
      status();
    }

    function boxDone(r, c) {
      return H[r][c] && H[r + 1][c] && V[r][c] && V[r][c + 1];
    }
    function sidesOf(r, c) {
      return (H[r][c] ? 1 : 0) + (H[r + 1][c] ? 1 : 0) + (V[r][c] ? 1 : 0) + (V[r][c + 1] ? 1 : 0);
    }

    function render() {
      var size = N * 2 + 1, r, c;
      var html = '<div class="db-wrap"><div class="db-grid" id="dbgrid" style="grid-template-columns:repeat(' + size + ',1fr);grid-template-rows:repeat(' + size + ',1fr)">';
      for (r = 0; r < size; r++) {
        for (c = 0; c < size; c++) {
          var even = r % 2 === 0, evec = c % 2 === 0;
          if (even && evec) {
            html += '<div class="db-dot"></div>';
          } else if (even && !evec) {
            var hh = H[r / 2][(c - 1) / 2];
            html += '<button type="button" class="db-h' + (hh ? ' db-on ' + (hh === 1 ? 'db-p1' : 'db-p2') : '') + '" data-h="' + (r / 2) + ',' + ((c - 1) / 2) + '"></button>';
          } else if (!even && evec) {
            var vv = V[(r - 1) / 2][c / 2];
            html += '<button type="button" class="db-v' + (vv ? ' db-on ' + (vv === 1 ? 'db-p1' : 'db-p2') : '') + '" data-v="' + ((r - 1) / 2) + ',' + (c / 2) + '"></button>';
          } else {
            var owner = BOX[(r - 1) / 2][(c - 1) / 2];
            html += '<div class="db-box' + (owner === 1 ? ' db-me' : (owner === 2 ? ' db-foe' : '')) + '">' +
              (owner === 1 || owner === 2 ? '●' : '') + '</div>';
          }
        }
      }
      html += '</div></div>';
      root.innerHTML = html;
      var g = root.querySelector('#dbgrid');
      g.onclick = function (ev) {
        var el = ev.target;
        if (!el || el.tagName !== 'BUTTON') { return; }
        var hv = el.getAttribute('data-h'), vv2 = el.getAttribute('data-v');
        if (hv) {
          var a = hv.split(',');
          playEdge('h', parseInt(a[0], 10), parseInt(a[1], 10), 1);
        } else if (vv2) {
          var b = vv2.split(',');
          playEdge('v', parseInt(b[0], 10), parseInt(b[1], 10), 1);
        }
      };
    }

    function status() {
      if (over) { return; }
      var who = turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var score = twoP
        ? UI.t('res_p1') + ' ' + myScore + '  ·  ' + UI.t('res_p2') + ' ' + foeScore
        : UI.t('res_you') + ' ' + myScore + '  ·  ' + UI.t('res_rival') + ' ' + foeScore;
      api.status(score + '  ·  ' + who);
    }

    function playEdge(kind, r, c, who) {
      if (over) { return; }
      if (kind === 'h') {
        if (H[r][c]) { return; }
        H[r][c] = who;
      } else {
        if (V[r][c]) { return; }
        V[r][c] = who;
      }
      lastEdge = kind + r + ',' + c;
      var gained = 0, i, j;
      for (i = 0; i < N; i++) {
        for (j = 0; j < N; j++) {
          if (BOX[i][j]) { continue; }
          if (boxDone(i, j)) {
            BOX[i][j] = who;
            gained++;
            if (who === 1) { myScore++; } else { foeScore++; }
          }
        }
      }
      if (gained > 0) { UI.beep('score'); UI.vibrate(12); } else { UI.beep('tap'); }
      render();
      var filled = 0;
      for (i = 0; i < N; i++) { for (j = 0; j < N; j++) { if (BOX[i][j]) { filled++; } } }
      if (filled >= N * N) { finish(); return; }
      if (gained > 0) {
        status();
        if (who === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 380); }
        return;
      }
      turn = who === 1 ? 2 : 1;
      status();
      if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 420); }
    }

    function finish() {
      over = true;
      var win = myScore > foeScore;
      var drawRes = myScore === foeScore;
      var title = drawRes ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + myScore + ' - ' + foeScore, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: myScore + ' - ' + foeScore });
    }

    /* score an edge for the computer: taking a box is best, giving one away is worst */
    function edgeValue(kind, r, c, who) {
      var gain = 0, risk = 0, i, j, k;
      if (kind === 'h') { H[r][c] = who; } else { V[r][c] = who; }
      for (i = 0; i < N; i++) {
        for (j = 0; j < N; j++) {
          if (BOX[i][j]) { continue; }
          var s = sidesOf(i, j);
          if (s === 4) { gain++; }
          else if (s === 3) { risk++; }
        }
      }
      if (kind === 'h') { H[r][c] = 0; } else { V[r][c] = 0; }
      return gain * 10 - risk * (diff === 'hard' ? 6 : (diff === 'medium' ? 3 : 1));
    }

    function aiPlay() {
      if (over || turn !== 2) { return; }
      var best = null, bestVal = -1e9, r, c, v;
      for (r = 0; r <= N; r++) {
        for (c = 0; c < N; c++) {
          if (H[r][c]) { continue; }
          v = edgeValue('h', r, c, 2);
          if (diff === 'easy') { v += Math.random() * 4; }
          if (v > bestVal) { bestVal = v; best = { k: 'h', r: r, c: c }; }
        }
      }
      for (r = 0; r < N; r++) {
        for (c = 0; c <= N; c++) {
          if (V[r][c]) { continue; }
          v = edgeValue('v', r, c, 2);
          if (diff === 'easy') { v += Math.random() * 4; }
          if (v > bestVal) { bestVal = v; best = { k: 'v', r: r, c: c }; }
        }
      }
      if (!best) { return; }
      playEdge(best.k, best.r, best.c, 2);
    }

    window.__dbState = function () { return { me: myScore, foe: foeScore, turn: turn, over: over }; };
    window.__dbEdge = function (k, r, c) { playEdge(k, r, c, 1); };
    window.__dbAI = function () { aiPlay(); };

    reset();

    return {
      hint: function () { UI.toast(UI.t('db_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
