/* Plox: falling columns of three, line them up three or more, keep the stack down. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.plox = {
  start: function (root, opts, api) {
    var W = 340, H = 470;
    var COLS = 6, ROWS = 12, CELL = 34;
    var BX = (W - COLS * CELL) / 2, BY = 34;
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { tick: 520, junkMs: 9000, colors: 4, aiDrain: 1.2 },
      medium: { tick: 420, junkMs: 7000, colors: 4, aiDrain: 0.8 },
      hard: { tick: 330, junkMs: 5200, colors: 5, aiDrain: 0.55 }
    }[diff] || { tick: 420, junkMs: 7000, colors: 4, aiDrain: 0.8 };
    var COLORS = ['#E86A5D', '#4ED07C', '#6FB1E8', '#E8B84B', '#B98CFF'];
    var JUNK = '#5A6478';

    var grid = [], piece = null, over = false, score = 0, lines = 0, aiLoad = 0, aiRows = 0;
    var raf = null, lastT = 0, dropTimer = null, junkTimer = null, aiTimer = null, flash = 0;

    root.innerHTML = '<div class="px-wrap"><canvas id="pxc" class="px-canvas"></canvas>' +
      '<div class="px-pad" dir="ltr">' +
      '<button type="button" class="px-btn" id="pxLeft">◀</button>' +
      '<button type="button" class="px-btn" id="pxRot">↻</button>' +
      '<button type="button" class="px-btn" id="pxDrop">⤓</button>' +
      '<button type="button" class="px-btn" id="pxRight">▶</button>' +
      '</div></div>';
    var cv = root.querySelector('#pxc');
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
      var fh = (foot ? foot.offsetHeight : 56) + 66;
      var top = cv.getBoundingClientRect().top;
      var maxW = cv.parentNode.clientWidth || W;
      var avail = Math.max(240, window.innerHeight - top - fh);
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
      applySize();
    }

    function emptyGrid() {
      var g = [], r, c;
      for (r = 0; r < ROWS; r++) {
        g.push([]);
        for (c = 0; c < COLS; c++) { g[r].push(null); }
      }
      return g;
    }

    function newPiece() {
      var i, cells = [];
      for (i = 0; i < 3; i++) { cells.push(Math.floor(Math.random() * cfg.colors)); }
      piece = { c: Math.floor(COLS / 2), r: -1, cells: cells };
      if (!fits(piece.c, piece.r)) { lose(); }
    }

    function fits(c, r) {
      var i;
      for (i = 0; i < 3; i++) {
        var rr = r + i;
        if (c < 0 || c >= COLS) { return false; }
        if (rr >= ROWS) { return false; }
        if (rr >= 0 && grid[rr][c] !== null) { return false; }
      }
      return true;
    }

    function lockPiece() {
      var i;
      for (i = 0; i < 3; i++) {
        var rr = piece.r + i;
        if (rr >= 0 && rr < ROWS) { grid[rr][piece.c] = piece.cells[i]; }
      }
      piece = null;
      var gained = 0, pass = clearMatches(), guard = 0;
      while (pass > 0 && guard++ < 12) { gained += pass; pass = clearMatches(); }
      score += gained * 10;
      if (gained > 0) { UI.beep('score'); lines += gained; aiLoad += gained * 0.9; }
      else { UI.beep('tap'); }
      /* the other board takes the junk and passes it back when it cannot cope */
      if (aiLoad >= ROWS * 2.5) { win(); return; }
      status();
      /* a filled top row ends the run */
      var c2;
      for (c2 = 0; c2 < COLS; c2++) { if (grid[0][c2] !== null) { lose(); return; } }
      newPiece();
      draw();
    }

    function clearMatches() {
      var marked = {}, r, c, i, found = 0, dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          var v = grid[r][c];
          if (v === null || v === JUNK) { continue; }
          for (i = 0; i < dirs.length; i++) {
            var dr = dirs[i][0], dc = dirs[i][1], run = 1, rr = r + dr, cc = c + dc;
            while (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS && grid[rr][cc] === v) { run++; rr += dr; cc += dc; }
            if (run >= 3) {
              var k;
              for (k = 0; k < run; k++) { marked[(r + dr * k) + ':' + (c + dc * k)] = 1; }
            }
          }
        }
      }
      var key;
      for (key in marked) {
        if (!marked.hasOwnProperty(key)) { continue; }
        var pr = parseInt(key.split(':')[0], 10), pc = parseInt(key.split(':')[1], 10);
        grid[pr][pc] = null;
        found++;
      }
      if (found) { dropAll(); }
      return found;
    }

    function dropAll() {
      var c, r, write;
      for (c = 0; c < COLS; c++) {
        write = ROWS - 1;
        for (r = ROWS - 1; r >= 0; r--) {
          if (grid[r][c] !== null) {
            grid[write][c] = grid[r][c];
            write--;
          }
        }
        for (r = write; r >= 0; r--) { grid[r][c] = null; }
      }
    }

    function addJunkRow() {
      var r, c;
      for (r = 0; r < ROWS - 1; r++) { grid[r] = grid[r + 1].slice(0); }
      var row = [];
      for (c = 0; c < COLS; c++) { row.push(Math.random() < 0.72 ? JUNK : null); }
      grid[ROWS - 1] = row;
      aiRows++;
      UI.beep('lose');
      var cc;
      for (cc = 0; cc < COLS; cc++) { if (grid[0][cc] !== null) { lose(); return; } }
      draw();
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('px_score') + ' ' + score + '  ·  ' + UI.t('px_sent') + ' ' + Math.round(aiLoad) + '/' + (ROWS * 2.5) +
        '  ·  ' + UI.t('px_junk') + ' ' + aiRows);
    }

    function tick() {
      if (over || !piece) { return; }
      if (fits(piece.c, piece.r + 1)) { piece.r++; }
      else { lockPiece(); }
      draw();
    }

    function move(d) {
      if (over || !piece) { return; }
      if (fits(piece.c + d, piece.r)) { piece.c += d; UI.beep('tap'); draw(); }
    }

    function rotate() {
      if (over || !piece) { return; }
      var first = piece.cells.shift();
      piece.cells.push(first);
      UI.beep('tap');
      draw();
    }

    function hardDrop() {
      if (over || !piece) { return; }
      while (fits(piece.c, piece.r + 1)) { piece.r++; }
      lockPiece();
      draw();
    }

    function cellColor(v) {
      if (v === null || v === undefined) { return null; }
      if (v === JUNK) { return JUNK; }
      return COLORS[v];
    }

    function drawCell(x, y, color, size) {
      ctx.fillStyle = color;
      ctx.beginPath();
      roundRect(x + 1.5, y + 1.5, size - 3, size - 3, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      roundRect(x + 4, y + 4, size - 8, (size - 8) * 0.35, 4);
      ctx.fill();
    }

    function roundRect(x, y, w, h, r) {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function draw() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0C1522');
      g.addColorStop(1, '#101E2E');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* the well */
      ctx.fillStyle = '#0A111C';
      ctx.beginPath();
      roundRect(BX - 4, BY - 4, COLS * CELL + 8, ROWS * CELL + 8, 10);
      ctx.fill();
      ctx.strokeStyle = '#1E2A40';
      ctx.lineWidth = 2;
      ctx.stroke();
      var r, c;
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          var col = cellColor(grid[r][c]);
          if (col) { drawCell(BX + c * CELL, BY + r * CELL, col, CELL); }
        }
      }
      if (piece) {
        var i;
        for (i = 0; i < 3; i++) {
          var rr = piece.r + i;
          if (rr < 0) { continue; }
          drawCell(BX + piece.c * CELL, BY + rr * CELL, COLORS[piece.cells[i]], CELL);
        }
      }
      /* where the column will land */
      if (piece) {
        var drop = 0;
        while (fits(piece.c, piece.r + drop + 1)) { drop++; }
        ctx.strokeStyle = 'rgba(255,255,255,0.20)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.rect(BX + piece.c * CELL + 3, BY + (piece.r + drop) * CELL + 3, CELL - 6, CELL * 3 - 6);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (flash > 0) { flash--; }
      draw();
      if (!over) { raf = window.requestAnimationFrame(loop); }
    }

    function win() {
      over = true;
      cleanup();
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('px_score') + ' ' + score, 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('px_score') + ' ' + score });
    }

    function lose() {
      over = true;
      cleanup();
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('px_score') + ' ' + score, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('px_score') + ' ' + score });
    }

    function cleanup() {
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      if (dropTimer) { window.clearInterval(dropTimer); }
      if (junkTimer) { window.clearInterval(junkTimer); }
      if (aiTimer) { window.clearInterval(aiTimer); }
    }

    root.querySelector('#pxLeft').onclick = function () { move(-1); };
    root.querySelector('#pxRight').onclick = function () { move(1); };
    root.querySelector('#pxRot').onclick = function () { rotate(); };
    root.querySelector('#pxDrop').onclick = function () { hardDrop(); };

    window.__pxState = function () {
      return { grid: grid.map(function (row) { return row.slice(0); }), piece: piece ? { c: piece.c, r: piece.r, cells: piece.cells.slice(0) } : null,
        score: score, sent: Math.round(aiLoad), junk: aiRows, over: over };
    };
    window.__pxDrop = function () { hardDrop(); };
    window.__pxMove = function (d) { move(d); };
    window.__pxRot = function () { rotate(); };
    window.__pxTick = function () { tick(); };
    window.__pxJunk = function () { addJunkRow(); };
    window.__pxSet = function (r, c, v) { grid[r][c] = v; draw(); };

    grid = emptyGrid();
    newPiece();
    status();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    raf = window.requestAnimationFrame(loop);
    dropTimer = window.setInterval(tick, cfg.tick);
    junkTimer = window.setInterval(function () {
      if (over) { return; }
      /* the rival clears some of what you send, then drops a row on you */
      aiLoad = Math.max(0, aiLoad - cfg.aiDrain);
      addJunkRow();
      status();
    }, cfg.junkMs);

    return {
      hint: function () { UI.toast(UI.t('px_hint')); },
      destroy: function () { over = true; cleanup(); }
    };
  }
};
