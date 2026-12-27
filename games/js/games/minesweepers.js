/* Minesweepers: first tap is always safe, tap to open, flag mode to mark a mine. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.minesweepers = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var CFG = {
      easy: { n: 8, mines: 10 },
      medium: { n: 10, mines: 18 },
      hard: { n: 12, mines: 26 }
    };
    var cfg = CFG[diff] || CFG.medium;
    var N = cfg.n, MINE = cfg.mines;
    var mine = [], open = [], flag = [], over = false, started = false, flagMode = false;
    var opened = 0, t0 = 0, tick = null, elapsed = 0;

    function idx(r, c) { return r * N + c; }

    function reset() {
      var i;
      mine = []; open = []; flag = [];
      for (i = 0; i < N * N; i++) { mine.push(false); open.push(false); flag.push(false); }
      over = false; started = false; opened = 0; elapsed = 0;
      render(); status();
    }

    function place(safeR, safeC) {
      var placed = 0, r, c, k;
      while (placed < MINE) {
        r = Math.floor(Math.random() * N);
        c = Math.floor(Math.random() * N);
        /* the first tap and its neighbours stay clear so the opening is never a guess */
        if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) { continue; }
        k = idx(r, c);
        if (mine[k]) { continue; }
        mine[k] = true;
        placed++;
      }
      started = true;
      t0 = new Date().getTime();
      if (tick) { window.clearInterval(tick); }
      tick = window.setInterval(function () {
        if (over) { return; }
        elapsed = Math.floor((new Date().getTime() - t0) / 1000);
        status();
      }, 1000);
    }

    function around(r, c) {
      var out = [], dr, dc, rr, cc;
      for (dr = -1; dr <= 1; dr++) {
        for (dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) { continue; }
          rr = r + dr; cc = c + dc;
          if (rr >= 0 && rr < N && cc >= 0 && cc < N) { out.push(idx(rr, cc)); }
        }
      }
      return out;
    }

    function countAt(r, c) {
      var a = around(r, c), i, n = 0;
      for (i = 0; i < a.length; i++) { if (mine[a[i]]) { n++; } }
      return n;
    }

    function openCell(r, c) {
      var k = idx(r, c);
      if (over || open[k] || flag[k]) { return; }
      if (!started) { place(r, c); }
      if (mine[k]) {
        open[k] = true;
        lose(k);
        return;
      }
      /* flood fill the empty region, one queue, no recursion */
      var queue = [k], i;
      open[k] = true; opened++;
      while (queue.length) {
        var cur = queue.shift();
        var cr = Math.floor(cur / N), cc = cur % N;
        if (countAt(cr, cc) > 0) { continue; }
        var a = around(cr, cc);
        for (i = 0; i < a.length; i++) {
          if (!open[a[i]] && !flag[a[i]] && !mine[a[i]]) {
            open[a[i]] = true; opened++;
            queue.push(a[i]);
          }
        }
      }
      UI.beep('tap');
      render(); status();
      if (opened === N * N - MINE) { win(); }
    }

    function toggleFlag(r, c) {
      var k = idx(r, c);
      if (over || open[k]) { return; }
      flag[k] = !flag[k];
      UI.beep('score');
      render(); status();
    }

    function flagsUsed() {
      var i, n = 0;
      for (i = 0; i < flag.length; i++) { if (flag[i]) { n++; } }
      return n;
    }

    function fmt(sec) {
      var m = Math.floor(sec / 60), s = sec % 60;
      return m + ':' + (s < 10 ? '0' + s : s);
    }

    function status() {
      if (over) { return; }
      var left = N * N - MINE - opened;
      api.status(UI.t('ms_mines') + ' ' + (MINE - flagsUsed()) + '  ·  ' + UI.t('ms_left') + ' ' + left +
        '  ·  ' + UI.t('ms_time') + ' ' + fmt(elapsed) + (flagMode ? '  ·  ' + UI.t('ms_flag_on') : ''));
    }

    function win() {
      over = true;
      if (tick) { window.clearInterval(tick); }
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('ms_time') + ' ' + fmt(elapsed), 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('ms_time') + ' ' + fmt(elapsed) });
    }

    function lose(hit) {
      over = true;
      if (tick) { window.clearInterval(tick); }
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('ms_hit'), 'status-lose');
      render();
      var el = root.querySelector('[data-k="' + hit + '"]');
      if (el) { el.className += ' ms-boom'; }
      api.finish({ outcome: 'lose', title: title, sub: UI.t('ms_time') + ' ' + fmt(elapsed) });
    }

    function render() {
      var html = '<div class="ms-wrap">';
      html += '<div class="ms-bar">';
      html += '<button type="button" class="ms-mode' + (flagMode ? ' ms-mode-on' : '') + '" id="msMode">' +
        UI.esc(UI.t(flagMode ? 'ms_flag_mode' : 'ms_open_mode')) + '</button>';
      html += '</div>';
      html += '<div class="ms-grid" id="msGrid" style="grid-template-columns:repeat(' + N + ',1fr)">';
      var r, c, k, cls, txt;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          k = idx(r, c);
          cls = 'ms-cell';
          txt = '';
          if (open[k]) {
            cls += ' ms-open';
            if (mine[k]) { cls += ' ms-mine'; txt = '✹'; }
            else {
              var n = countAt(r, c);
              if (n > 0) { cls += ' ms-n' + n; txt = '' + n; }
            }
          } else if (flag[k]) {
            cls += ' ms-flag'; txt = '⚑';
          } else if (over && mine[k]) {
            cls += ' ms-shown'; txt = '✹';
          }
          html += '<div class="' + cls + '" data-k="' + k + '" data-r="' + r + '" data-c="' + c + '">' + txt + '</div>';
        }
      }
      html += '</div></div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('ms-host') < 0) {
        root.parentNode.className += ' ms-host';
      }
      var modeBtn = root.querySelector('#msMode');
      if (modeBtn) {
        modeBtn.onclick = function () {
          flagMode = !flagMode;
          render(); status();
        };
      }
      var grid = root.querySelector('#msGrid');
      if (grid) {
        grid.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== grid && !el.getAttribute('data-k')) { el = el.parentNode; }
          if (!el || el === grid) { return; }
          var rr = parseInt(el.getAttribute('data-r'), 10), cc = parseInt(el.getAttribute('data-c'), 10);
          if (flagMode) { toggleFlag(rr, cc); } else { openCell(rr, cc); }
        };
      }
    }

    window.__msState = function () {
      return { n: N, mines: MINE, open: open.slice(0), flag: flag.slice(0), mine: mine.slice(0), over: over, opened: opened };
    };
    window.__msTap = function (r, c) { openCell(r, c); };
    window.__msFlag = function (r, c) { toggleFlag(r, c); };
    window.__msMode = function () { flagMode = !flagMode; render(); status(); return flagMode; };

    reset();

    return {
      hint: function () { UI.toast(UI.t('ms_hint')); },
      destroy: function () { over = true; if (tick) { window.clearInterval(tick); } }
    };
  }
};
