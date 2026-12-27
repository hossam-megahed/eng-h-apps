/* Gomoku (five in a row): 15x15 board, you against the computer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.gomoku = {
  start: function (root, opts, api) {
    var N = 15, DESIGN = 340, PAD = 14;
    var diff = opts.diff || 'medium';
    var board = [], turn = 1, over = false, last = null, winLine = null, moves = 0;
    var ME = 1, FOE = 2;

    function T(k) { return UI.t(k); }
    function idx(x, y) { return y * N + x; }
    function inside(x, y) { return x >= 0 && y >= 0 && x < N && y < N; }

    var i;
    for (i = 0; i < N * N; i++) { board.push(0); }

    root.innerHTML = '<div class="gm-wrap">' +
      '<canvas id="gmc" class="gm-canvas" width="' + DESIGN + '" height="' + DESIGN + '"></canvas>' +
      '</div>';
    var cv = root.querySelector('#gmc');
    var ctx = cv.getContext('2d');

    function step() { return DESIGN / N; }
    function cx(x) { return step() * (x + 0.5); }
    function cy(y) { return step() * (y + 0.5); }

    function draw() {
      var s = step(), k;
      /* board */
      var g = ctx.createLinearGradient(0, 0, DESIGN, DESIGN);
      g.addColorStop(0, '#E8C88A');
      g.addColorStop(0.5, '#DCB671');
      g.addColorStop(1, '#CFA65F');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, DESIGN, DESIGN);
      /* grid */
      ctx.strokeStyle = 'rgba(90,60,20,0.55)';
      ctx.lineWidth = 1;
      for (k = 0; k < N; k++) {
        ctx.beginPath();
        ctx.moveTo(cx(k), cy(0) - s / 2 + 1);
        ctx.lineTo(cx(k), cy(N - 1) + s / 2 - 1);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx(0) - s / 2 + 1, cy(k));
        ctx.lineTo(cx(N - 1) + s / 2 - 1, cy(k));
        ctx.stroke();
      }
      /* star points */
      var stars = [[3, 3], [11, 3], [3, 11], [11, 11], [7, 7]];
      ctx.fillStyle = 'rgba(90,60,20,0.75)';
      for (k = 0; k < stars.length; k++) {
        ctx.beginPath();
        ctx.arc(cx(stars[k][0]), cy(stars[k][1]), Math.max(1.6, s * 0.09), 0, Math.PI * 2);
        ctx.fill();
      }
      /* stones */
      var x, y, v, r = s * 0.40;
      for (y = 0; y < N; y++) {
        for (x = 0; x < N; x++) {
          v = board[idx(x, y)];
          if (!v) { continue; }
          var px = cx(x), py = cy(y);
          ctx.beginPath();
          ctx.arc(px, py + 1, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fill();
          var rg = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
          if (v === ME) {
            rg.addColorStop(0, '#5A5A5A');
            rg.addColorStop(0.45, '#1A1A1A');
            rg.addColorStop(1, '#000000');
          } else {
            rg.addColorStop(0, '#FFFFFF');
            rg.addColorStop(0.55, '#F0F0F0');
            rg.addColorStop(1, '#C9CDD4');
          }
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fillStyle = rg;
          ctx.fill();
          ctx.strokeStyle = v === ME ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.25)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      /* last move marker */
      if (last) {
        ctx.beginPath();
        ctx.arc(cx(last.x), cy(last.y), Math.max(2, r * 0.22), 0, Math.PI * 2);
        ctx.fillStyle = board[idx(last.x, last.y)] === ME ? '#E8B84B' : '#E86A5D';
        ctx.fill();
      }
      /* winning line */
      if (winLine) {
        ctx.strokeStyle = '#E8B84B';
        ctx.lineWidth = Math.max(3, s * 0.16);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx(winLine[0].x), cy(winLine[0].y));
        ctx.lineTo(cx(winLine[1].x), cy(winLine[1].y));
        ctx.stroke();
      }
    }

    function countLine(x, y, dx, dy, who) {
      var n = 1, ox, oy;
      ox = x + dx; oy = y + dy;
      while (inside(ox, oy) && board[idx(ox, oy)] === who) { n++; ox += dx; oy += dy; }
      var openA = inside(ox, oy) && board[idx(ox, oy)] === 0;
      ox = x - dx; oy = y - dy;
      while (inside(ox, oy) && board[idx(ox, oy)] === who) { n++; ox -= dx; oy -= dy; }
      var openB = inside(ox, oy) && board[idx(ox, oy)] === 0;
      return { n: n, open: (openA ? 1 : 0) + (openB ? 1 : 0), ax: ox + dx, ay: oy + dy, bx: ox, by: oy };
    }

    function pointScore(x, y, who) {
      var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]], best = 0, total = 0, k;
      for (k = 0; k < 4; k++) {
        var c = countLine(x, y, dirs[k][0], dirs[k][1], who);
        var s = 0;
        if (c.n >= 5) { s = 10000000; }
        else if (c.n === 4) { s = c.open === 2 ? 400000 : (c.open === 1 ? 22000 : 0); }
        else if (c.n === 3) { s = c.open === 2 ? 9000 : (c.open === 1 ? 700 : 0); }
        else if (c.n === 2) { s = c.open === 2 ? 420 : (c.open === 1 ? 60 : 0); }
        else if (c.n === 1) { s = c.open === 2 ? 30 : 6; }
        if (s > best) { best = s; }
        total += s;
      }
      return best * 3 + total;
    }

    function hasNeighbour(x, y, dist) {
      var dx, dy;
      for (dy = -dist; dy <= dist; dy++) {
        for (dx = -dist; dx <= dist; dx++) {
          if (!dx && !dy) { continue; }
          var nx = x + dx, ny = y + dy;
          if (inside(nx, ny) && board[idx(nx, ny)]) { return true; }
        }
      }
      return false;
    }

    function bestMove() {
      var cands = [], x, y;
      if (moves === 0) { return { x: 7, y: 7 }; }
      for (y = 0; y < N; y++) {
        for (x = 0; x < N; x++) {
          if (board[idx(x, y)]) { continue; }
          if (!hasNeighbour(x, y, 2)) { continue; }
          var atk = pointScore(x, y, FOE);
          var def = pointScore(x, y, ME);
          var sc = atk * 1.08 + def;
          cands.push({ x: x, y: y, s: sc });
        }
      }
      if (!cands.length) { return { x: 7, y: 7 }; }
      cands.sort(function (a, b) { return b.s - a.s; });
      if (diff === 'easy') {
        var top = cands.slice(0, Math.min(6, cands.length));
        return top[Math.floor(Math.random() * top.length)];
      }
      if (diff === 'hard' && cands.length > 1 && Math.random() < 0.12) {
        return cands[1];
      }
      return cands[0];
    }

    function checkWin(x, y, who) {
      var dirs = [[1, 0], [0, 1], [1, 1], [1, -1]], k;
      for (k = 0; k < 4; k++) {
        var dx = dirs[k][0], dy = dirs[k][1];
        var a = countLine(x, y, dx, dy, who);
        if (a.n >= 5) {
          return [{ x: a.ax, y: a.ay }, { x: a.bx, y: a.by }];
        }
      }
      return null;
    }

    function place(x, y, who) {
      board[idx(x, y)] = who;
      moves++;
      last = { x: x, y: y };
      var w = checkWin(x, y, who);
      if (w) { winLine = w; return true; }
      return false;
    }

    function endGame(who) {
      over = true;
      draw();
      var won = who === ME;
      api.finish({
        outcome: won ? 'win' : 'lose',
        title: won ? T('you_win') : T('you_lose'),
        sub: T('gm_moves') + ' ' + moves
      });
    }

    function aiTurn() {
      if (over) { return; }
      var mv = bestMove();
      var done = place(mv.x, mv.y, FOE);
      SFX.play('place');
      draw();
      if (done) { endGame(FOE); return; }
      if (moves >= N * N) { over = true; api.finish({ outcome: 'draw', title: T('draw') }); return; }
      turn = ME;
      updateStatus();
    }

    function updateStatus() {
      if (over) { return; }
      api.status(turn === ME
        ? T('gm_your_turn') + '  ·  ' + T('gm_you') + ' ' + T('gm_black')
        : T('gm_ai_turn') + '  ·  ' + T('gm_ai') + ' ' + T('gm_white'));
    }

    function tapAt(px, py) {
      if (over || turn !== ME) { return; }
      var rect = cv.getBoundingClientRect();
      var sx = (px - rect.left) / rect.width * DESIGN;
      var sy = (py - rect.top) / rect.height * DESIGN;
      var x = Math.floor(sx / step()), y = Math.floor(sy / step());
      if (!inside(x, y) || board[idx(x, y)]) { SFX.play('reject'); return; }
      var done = place(x, y, ME);
      SFX.play('place');
      draw();
      if (done) { endGame(ME); return; }
      if (moves >= N * N) { over = true; api.finish({ outcome: 'draw', title: T('draw') }); return; }
      turn = FOE;
      updateStatus();
      window.setTimeout(aiTurn, 420);
    }

    cv.addEventListener('click', function (ev) {
      var r = cv.getBoundingClientRect();
      tapAt(ev.clientX, ev.clientY);
    }, false);

    window.__gmTap = function (x, y) {
      var r = cv.getBoundingClientRect(), st = step();
      tapAt(r.left + (x + 0.5) * st * (r.width / DESIGN), r.top + (y + 0.5) * st * (r.width / DESIGN));
    };
    window.__gmState = function () {
      return { board: board.slice(0), turn: turn, over: over, moves: moves, win: !!winLine };
    };

    draw();
    updateStatus();
    return { destroy: function () { } };
  }
};
