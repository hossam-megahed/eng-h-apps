/* Sudoku - solo logic puzzle with generator. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.sudoku = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var givensCount = diff === 'easy' ? 46 : (diff === 'medium' ? 34 : 28);
    var solution = [], puzzle = [], val = [];
    var sel = -1, hints = 3, over = false, startTime = new Date().getTime(), timerId = null, elapsed = 0;
    function fmtTime(sec) {
      var m = Math.floor(sec / 60), r = sec % 60;
      return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }
    var i;

    function zeros(n) { var out = [], k; for (k = 0; k < n; k++) { out.push(0); } return out; }

    function shuffle(arr) {
      var k;
      for (k = arr.length - 1; k > 0; k--) {
        var j = Math.floor(Math.random() * (k + 1));
        var t = arr[k]; arr[k] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    function idx(r, c) { return r * 9 + c; }

    function ok(grid, r, c, v) {
      var k, br, bc;
      for (k = 0; k < 9; k++) {
        if (grid[idx(r, k)] === v) { return false; }
        if (grid[idx(k, c)] === v) { return false; }
      }
      br = Math.floor(r / 3) * 3; bc = Math.floor(c / 3) * 3;
      for (k = 0; k < 3; k++) {
        var k2;
        for (k2 = 0; k2 < 3; k2++) {
          if (grid[idx(br + k, bc + k2)] === v) { return false; }
        }
      }
      return true;
    }

    function fill(grid, pos) {
      if (pos >= 81) { return true; }
      if (grid[pos]) { return fill(grid, pos + 1); }
      var r = Math.floor(pos / 9), c = pos % 9;
      var nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      var k;
      for (k = 0; k < 9; k++) {
        if (ok(grid, r, c, nums[k])) {
          grid[pos] = nums[k];
          if (fill(grid, pos + 1)) { return true; }
          grid[pos] = 0;
        }
      }
      return false;
    }

    solution = zeros(81);
    fill(solution, 0);
    val = solution.slice(0);
    puzzle = solution.slice(0);
    var positions = [], k;
    for (k = 0; k < 81; k++) { positions.push(k); }
    shuffle(positions);
    var blanks = 81 - givensCount;
    for (k = 0; k < blanks; k++) { puzzle[positions[k]] = 0; }
    val = puzzle.slice(0);

    root.innerHTML = '' +
      '<div class="sud-wrap"><div class="sud-grid" id="sudgrid"></div>' +
      '<div class="numpad-row" id="sudpad"></div>' +
      '<div class="row mt6"><button type="button" class="btn btn-ghost btn-sm" id="suderase" style="flex:1;margin:0 3px">' + UI.esc(UI.t('erase')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="sudcheck" style="flex:1;margin:0 3px">' + UI.esc(UI.t('check')) + '</button></div>' +
      '</div>';
    var gridEl = root.querySelector('#sudgrid');
    var padEl = root.querySelector('#sudpad');
    var eraseBtn = root.querySelector('#suderase');
    var hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.style.display = 'none';
    var checkBtn = root.querySelector('#sudcheck');

    function cellStatus(k) {
      if (!val[k]) { return ''; }
      var r = Math.floor(k / 9), c = k % 9;
      if (!ok2(k, val[k])) { return 'sud-bad'; }
      return '';
    }
    function ok2(k, v) {
      var r = Math.floor(k / 9), c = k % 9, m, br, bc;
      for (m = 0; m < 9; m++) {
        if (m !== c && val[idx(r, m)] === v) { return false; }
        if (m !== r && val[idx(m, c)] === v) { return false; }
      }
      br = Math.floor(r / 3) * 3; bc = Math.floor(c / 3) * 3;
      for (m = 0; m < 3; m++) {
        var m2;
        for (m2 = 0; m2 < 3; m2++) {
          var rr = br + m, cc = bc + m2;
          if ((rr !== r || cc !== c) && val[idx(rr, cc)] === v) { return false; }
        }
      }
      return true;
    }

    function render() {
      var html = '', r, c;
      for (r = 0; r < 9; r++) {
        for (c = 0; c < 9; c++) {
          var k = idx(r, c);
          var cls = 'sud-cell';
          if (puzzle[k]) { cls += ' sud-fixed'; }
          if (r === 3 || r === 6) { cls += ' sud-r3'; }
          if (c === 3 || c === 6) { cls += ' sud-c3'; }
          if (k === sel) { cls += ' sud-sel'; }
          var numCls = 'sud-num';
          if (!puzzle[k] && val[k]) { numCls += ' ' + cellStatus(k); }
          html += '<div class="' + cls + '" data-k="' + k + '"><span class="' + numCls + '">' +
            (val[k] ? val[k] : '') + '</span></div>';
        }
      }
      gridEl.innerHTML = html;
      var pad = '', n;
      for (n = 1; n <= 9; n++) { pad += '<button type="button" class="numkey" data-n="' + n + '"><span>' + n + '</span></button>'; }
      padEl.innerHTML = pad;
      api.status(UI.t('time') + ': ' + fmtTime(elapsed) + '  ·  ' + UI.t('hints_left') + ': ' + hints);
    }

    function countFilled() {
      var k, n = 0;
      for (k = 0; k < 81; k++) { if (val[k]) { n++; } }
      return n;
    }

    function checkWin() {
      var k;
      if (countFilled() < 81) { return false; }
      for (k = 0; k < 81; k++) { if (val[k] !== solution[k]) { return false; } }
      over = true;
      elapsed = Math.round((new Date().getTime() - startTime) / 1000);
      if (timerId) { window.clearInterval(timerId); timerId = null; }
      Store.unlockAch('sudoku_win');
      UI.beep('win'); UI.vibrate(30);
      api.status(UI.t('solved') + '. ' + UI.t('time') + ': ' + elapsed + 's', 'status-win');
      api.finish({ outcome: 'win', title: UI.t('solved'), sub: UI.t('time') + ': ' + elapsed + 's' });
      return true;
    }

    function setValue(n) {
      if (over || sel < 0) { UI.toast(UI.t('pick_cell')); return; }
      if (puzzle[sel]) { return; }
      val[sel] = n;
      UI.beep(n && n !== solution[sel] ? 'reject' : 'tap'); UI.vibrate(8);
      render();
      var nEl = gridEl.querySelector('[data-k="' + sel + '"] .sud-num');
      if (nEl && n && window.FX) { nEl.className += ' fx-digit-in'; }
      if (n) { checkWin(); }
    }

    gridEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== gridEl && el.getAttribute('data-k') === null) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      sel = parseInt(el.getAttribute('data-k'), 10);
      UI.beep('select');
      render();
    };

    padEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== padEl && el.getAttribute('data-n') === null) { el = el.parentNode; }
      if (!el || el === padEl) { return; }
      setValue(parseInt(el.getAttribute('data-n'), 10));
    };

    eraseBtn.onclick = function () {
      if (over || sel < 0 || puzzle[sel]) { return; }
      val[sel] = 0;
      render();
    };

    hintBtn.onclick = function () {
      if (over) { return; }
      if (hints <= 0) { UI.toast(UI.t('hint_used')); return; }
      var k, target = -1;
      if (sel >= 0 && !puzzle[sel] && val[sel] !== solution[sel]) { target = sel; }
      if (target < 0) {
        for (k = 0; k < 81; k++) { if (!puzzle[k] && val[k] !== solution[k]) { target = k; break; } }
      }
      if (target < 0) { return; }
      hints--;
      val[target] = solution[target];
      sel = target;
      UI.beep('score');
      render();
      hintBtn.innerHTML = UI.esc(UI.t('hint')) + ' <span dir="ltr">(' + hints + ')</span>';
      checkWin();
    };

    checkBtn.onclick = function () {
      var k, bad = 0;
      for (k = 0; k < 81; k++) { if (val[k] && val[k] !== solution[k]) { bad++; } }
      if (bad) { UI.toast(UI.t('wrong') + ' (' + bad + ')'); UI.vibrate(20); }
      else { UI.toast(UI.t('correct')); }
      render();
    };

    function tickTimer() {
      if (over) { return; }
      elapsed = Math.round((new Date().getTime() - startTime) / 1000);
      api.status(UI.t('time') + ': ' + fmtTime(elapsed) + '  ·  ' + UI.t('hints_left') + ': ' + hints);
    }

    render();
    timerId = window.setInterval(tickTimer, 1000);

    return {
      destroy: function () {
        if (timerId) { window.clearInterval(timerId); timerId = null; }
        gridEl.onclick = null; padEl.onclick = null;
      },
      hint: function () {
        hintBtn.onclick();
      }
    };
  }
};
