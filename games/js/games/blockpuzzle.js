/* Block puzzle: drag three-piece sets onto an 8x8 grid, clear rows and columns. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.block_puzzle = {
  start: function (root, opts, api) {
    var N = 8;
    var grid = [], tray = [null, null, null], score = 0, combo = 0, over = false;
    (function () { var q; for (q = 0; q < N * N; q++) { grid.push(0); } })();
    var drag = null, selIdx = -1, ghost = null, hiCells = [], lastClear = 0;
    var best = 0;

    var COLORS = ['#F2994A', '#E8B84B', '#4E9BF5', '#4ED07C', '#B98CF0', '#E85D5D'];

    /* shapes as [row, col] cell lists */
    var SHAPES = [
      [[0, 0]],
      [[0, 0], [0, 1]],
      [[0, 0], [1, 0]],
      [[0, 0], [0, 1], [0, 2]],
      [[0, 0], [1, 0], [2, 0]],
      [[0, 0], [0, 1], [1, 0], [1, 1]],
      [[0, 0], [0, 1], [1, 0]],
      [[0, 0], [1, 0], [1, 1]],
      [[0, 1], [1, 0], [1, 1]],
      [[0, 0], [0, 1], [1, 1]],
      [[0, 0], [0, 1], [0, 2], [1, 0]],
      [[0, 0], [1, 0], [1, 1], [1, 2]],
      [[0, 0], [0, 1], [0, 2], [1, 1]],
      [[0, 0], [0, 1], [0, 2], [0, 3]],
      [[0, 0], [1, 0], [2, 0], [3, 0]],
      [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]],
      [[0, 0], [0, 1], [0, 2], [1, 1], [2, 1]],
      [[0, 0], [0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1], [2, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2]],
      [[0, 1], [0, 2], [1, 0], [1, 1]]
    ];

    var st = Store.get();
    if (!st.best) { st.best = {}; }
    best = st.best.blockPuzzle || 0;

    root.innerHTML = '<div class="bp-wrap">' +
      '<div class="bp-hud">' +
      '<div class="bp-stat"><span class="bp-lbl">' + UI.esc(UI.t('score')) + '</span>' +
      '<span class="bp-score" id="bpscore" dir="ltr">0</span></div>' +
      '<div class="bp-stat"><span class="bp-lbl">' + UI.esc(UI.t('best')) + '</span>' +
      '<span class="bp-best" id="bpbest" dir="ltr">' + best + '</span></div></div>' +
      '<div class="bp-grid" id="bpgrid"></div>' +
      '<div class="bp-tray" id="bptray"></div></div>';
    var gridEl = root.querySelector('#bpgrid');
    var trayEl = root.querySelector('#bptray');

    function fitGrid() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 14;
      var trayH = trayEl.offsetHeight || 88;
      var top = gridEl.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh - trayH - 12;
      var w = Math.min(gridEl.parentNode.clientWidth, Math.max(232, avail));
      gridEl.style.width = Math.round(w) + 'px';
      gridEl.style.margin = '0 auto';
      var guard = 0;
      while (guard < 4) {
        var f = document.querySelector('.gfoot');
        var over = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (over <= 0 || w <= 232) { break; }
        w = Math.max(232, w - over - 2);
        gridEl.style.width = Math.round(w) + 'px';
        guard++;
      }
    }
    function cellSize() {
      var r = gridEl.getBoundingClientRect();
      return r.width / N;
    }

    function dims(shape) {
      var h = 0, w = 0, i;
      for (i = 0; i < shape.length; i++) {
        if (shape[i][0] + 1 > h) { h = shape[i][0] + 1; }
        if (shape[i][1] + 1 > w) { w = shape[i][1] + 1; }
      }
      return { h: h, w: w };
    }

    function fits(shape, row, col) {
      var i, d = dims(shape);
      if (row < 0 || col < 0 || row + d.h > N || col + d.w > N) { return false; }
      for (i = 0; i < shape.length; i++) {
        if (grid[(row + shape[i][0]) * N + (col + shape[i][1])] !== 0) { return false; }
      }
      return true;
    }

    function anyFit(shape) {
      var r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          if (fits(shape, r, c)) { return true; }
        }
      }
      return false;
    }

    function newTray() {
      var i;
      for (i = 0; i < 3; i++) {
        var shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
        tray[i] = { shape: shape, color: COLORS[Math.floor(Math.random() * COLORS.length)] };
      }
    }

    function trayEmpty() {
      var i;
      for (i = 0; i < 3; i++) { if (tray[i]) { return false; } }
      return true;
    }

    function renderGrid() {
      var html = '', i;
      for (i = 0; i < 64; i++) {
        var cls = 'bp-cell';
        if (grid[i] !== 0) { cls += ' bp-fill'; }
        html += '<div class="' + cls + '" data-i="' + i + '"' +
          (grid[i] !== 0 ? ' style="background:' + grid[i] + '"' : '') + '></div>';
      }
      gridEl.innerHTML = html;
    }

    function renderTray() {
      var html = '', i, j;
      for (i = 0; i < 3; i++) {
        var p = tray[i];
        if (!p) { html += '<div class="bp-slot bp-slot-empty"></div>'; continue; }
        var d = dims(p.shape);
        var cells = '';
        for (j = 0; j < d.h * d.w; j++) {
          var r = Math.floor(j / d.w), c = j % d.w, on = false, k;
          for (k = 0; k < p.shape.length; k++) {
            if (p.shape[k][0] === r && p.shape[k][1] === c) { on = true; }
          }
          cells += '<div class="bp-mcell"' + (on ? ' style="background:' + p.color + '"' : '') + '></div>';
        }
        html += '<div class="bp-slot' + (selIdx === i ? ' bp-sel' : '') + '" data-slot="' + i + '">' +
          '<div class="bp-mini" style="grid-template-columns:repeat(' + d.w + ',17px);grid-template-rows:repeat(' + d.h + ',17px)">' +
          cells + '</div></div>';
      }
      trayEl.innerHTML = html;
    }

    function updateHud() {
      var a = root.querySelector('#bpscore'), b = root.querySelector('#bpbest');
      if (a) { a.innerHTML = String(score); }
      if (b) { b.innerHTML = String(Math.max(best, score)); }
    }

    function clearLines() {
      var rows = [], cols = [], r, c, i, cleared = 0;
      for (r = 0; r < N; r++) {
        var full = true;
        for (c = 0; c < N; c++) { if (grid[r * N + c] === 0) { full = false; } }
        if (full) { rows.push(r); }
      }
      for (c = 0; c < N; c++) {
        var full2 = true;
        for (r = 0; r < N; r++) { if (grid[r * N + c] === 0) { full2 = false; } }
        if (full2) { cols.push(c); }
      }
      for (i = 0; i < rows.length; i++) {
        for (c = 0; c < N; c++) { grid[rows[i] * N + c] = 0; }
      }
      for (i = 0; i < cols.length; i++) {
        for (r = 0; r < N; r++) { grid[r * N + cols[i]] = 0; }
      }
      cleared = rows.length + cols.length;
      return cleared;
    }

    function place(idx, row, col) {
      var p = tray[idx], i, d = dims(p.shape);
      for (i = 0; i < p.shape.length; i++) {
        grid[(row + p.shape[i][0]) * N + (col + p.shape[i][1])] = p.color;
      }
      tray[idx] = null;
      score += p.shape.length;
      var cleared = clearLines();
      if (cleared > 0) {
        combo++;
        score += cleared * 10 * cleared + (combo - 1) * 15;
        UI.beep('score');
        UI.vibrate(24);
        if (window.FX) { FX.pop(root.querySelector('#bpscore')); }
      } else {
        combo = 0;
        UI.beep('click');
        UI.vibrate(8);
      }
      lastClear = cleared;
      renderGrid();
      renderTray();
      updateHud();
      if (trayEmpty()) { newTray(); renderTray(); }
      checkOver();
    }

    function checkOver() {
      var i, alive = false;
      for (i = 0; i < 3; i++) {
        if (tray[i] && anyFit(tray[i].shape)) { alive = true; }
      }
      if (alive) { return; }
      over = true;
      if (score > best) {
        best = score;
        var s2 = Store.get();
        if (!s2.best) { s2.best = {}; }
        s2.best.blockPuzzle = best;
        Store.save();
      }
      if (score >= 500) { Store.unlockAch('bp_500'); }
      api.status(UI.t('bp_stuck'), 'status-lose');
      api.finish({ outcome: 'lose', title: UI.t('bp_stuck'), sub: UI.t('score') + ': ' + score });
    }

    /* ---- dragging ---- */
    function makeGhost(p) {
      var d = dims(p.shape), cs = Math.max(14, cellSize());
      var el = document.createElement('div');
      el.className = 'bp-ghost';
      el.style.gridTemplateColumns = 'repeat(' + d.w + ',' + cs + 'px)';
      el.style.gridTemplateRows = 'repeat(' + d.h + ',' + cs + 'px)';
      var html = '', j, k;
      for (j = 0; j < d.h * d.w; j++) {
        var r = Math.floor(j / d.w), c = j % d.w, on = false;
        for (k = 0; k < p.shape.length; k++) { if (p.shape[k][0] === r && p.shape[k][1] === c) { on = true; } }
        html += '<div class="bp-gcell"' + (on ? ' style="background:' + p.color + '"' : '') + '></div>';
      }
      el.innerHTML = html;
      el.style.position = 'fixed';
      el.style.pointerEvents = 'none';
      el.style.zIndex = '60';
      document.body.appendChild(el);
      return el;
    }

    function clearHi() {
      var i;
      for (i = 0; i < hiCells.length; i++) {
        if (hiCells[i] && hiCells[i].parentNode) {
          hiCells[i].className = hiCells[i].className.replace(' bp-ok', '').replace(' bp-bad', '');
        }
      }
      hiCells = [];
    }

    function anchorFromPoint(x, y, p) {
      var r = gridEl.getBoundingClientRect(), d = dims(p.shape);
      var cs = r.width / N;
      var col = Math.round((x - r.left) / cs - d.w / 2);
      var row = Math.round((y - r.top) / cs - d.h / 2);
      return { row: row, col: col, rect: r };
    }

    function showHi(row, col, p) {
      clearHi();
      var d = dims(p.shape), ok = fits(p.shape, row, col), i;
      for (i = 0; i < p.shape.length; i++) {
        var rr = row + p.shape[i][0], cc = col + p.shape[i][1];
        if (rr < 0 || cc < 0 || rr >= N || cc >= N) { continue; }
        var el = gridEl.querySelector('[data-i="' + (rr * N + cc) + '"]');
        if (el) {
          el.className += ok ? ' bp-ok' : ' bp-bad';
          hiCells.push(el);
        }
      }
      return ok;
    }

    function startDrag(idx, ev) {
      if (over || !tray[idx]) { return; }
      var pt = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      drag = { idx: idx, p: tray[idx], moved: false, x: pt.clientX, y: pt.clientY };
      ghost = makeGhost(drag.p);
      moveGhost(pt.clientX, pt.clientY);
      selIdx = -1;
      renderTray();
    }

    function moveGhost(x, y) {
      if (!ghost) { return; }
      var w = ghost.offsetWidth || 0, h = ghost.offsetHeight || 0;
      ghost.style.left = (x - w / 2) + 'px';
      ghost.style.top = (y - h / 2) + 'px';
    }

    function dragMove(ev) {
      if (!drag) { return; }
      ev.preventDefault();
      var pt = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      if (Math.abs(pt.clientX - drag.x) > 6 || Math.abs(pt.clientY - drag.y) > 6) { drag.moved = true; }
      moveGhost(pt.clientX, pt.clientY);
      var a = anchorFromPoint(pt.clientX, pt.clientY, drag.p);
      drag.row = a.row; drag.col = a.col;
      drag.ok = showHi(a.row, a.col, drag.p);
    }

    function dragEnd(ev) {
      if (!drag) { return; }
      var d = drag;
      if (ghost && ghost.parentNode) { ghost.parentNode.removeChild(ghost); }
      ghost = null;
      clearHi();
      drag = null;
      if (!d.moved) {
        selIdx = d.idx;
        renderTray();
        api.status(UI.t('bp_tap_hint'));
        return;
      }
      if (d.ok && fits(d.p.shape, d.row, d.col)) {
        place(d.idx, d.row, d.col);
      } else {
        UI.beep('lose');
        renderTray();
      }
    }

    trayEl.addEventListener('touchstart', function (ev) {
      var el = ev.target;
      while (el && el !== trayEl && el.getAttribute('data-slot') === null) { el = el.parentNode; }
      if (!el || el === trayEl) { return; }
      var i = parseInt(el.getAttribute('data-slot'), 10);
      if (isNaN(i)) { return; }
      startDrag(i, ev);
    }, false);
    trayEl.addEventListener('mousedown', function (ev) {
      var el = ev.target;
      while (el && el !== trayEl && el.getAttribute('data-slot') === null) { el = el.parentNode; }
      if (!el || el === trayEl) { return; }
      var i = parseInt(el.getAttribute('data-slot'), 10);
      if (isNaN(i)) { return; }
      startDrag(i, ev);
      ev.preventDefault();
    }, false);

    document.addEventListener('touchmove', dragMove, false);
    document.addEventListener('touchend', dragEnd, false);
    document.addEventListener('mousemove', function (ev) { if (drag) { dragMove(ev); } }, false);
    document.addEventListener('mouseup', function (ev) { if (drag) { dragEnd(ev); } }, false);

    /* tapping a board cell places the selected piece with its top-left there */
    gridEl.addEventListener('click', function (ev) {
      if (over || selIdx < 0 || !tray[selIdx]) { return; }
      var el = ev.target;
      while (el && el !== gridEl && el.getAttribute('data-i') === null) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      var i = parseInt(el.getAttribute('data-i'), 10);
      var row = Math.floor(i / N), col = i % N;
      var d = dims(tray[selIdx].shape);
      /* centre the piece on the tapped cell */
      row = row - Math.floor((d.h - 1) / 2);
      col = col - Math.floor((d.w - 1) / 2);
      if (!fits(tray[selIdx].shape, row, col)) {
        UI.beep('lose');
        return;
      }
      var idx = selIdx;
      selIdx = -1;
      place(idx, row, col);
    }, false);

    newTray();
    renderGrid();
    renderTray();
    updateHud();
    api.status(UI.t('bp_hint'));
    fitGrid();

    return {
      hint: function () {
        if (over) { return; }
        var i, r, c;
        for (i = 0; i < 3; i++) {
          if (!tray[i]) { continue; }
          for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
              if (fits(tray[i].shape, r, c)) {
                selIdx = i;
                renderTray();
                showHi(r, c, tray[i]);
                UI.toast(UI.t('bp_hint2'));
                return;
              }
            }
          }
        }
      },
      destroy: function () {
        over = true;
        drag = null;
        document.removeEventListener('touchmove', dragMove, false);
        document.removeEventListener('touchend', dragEnd, false);
        if (ghost && ghost.parentNode) { ghost.parentNode.removeChild(ghost); }
        ghost = null;
      }
    };
  }
};
