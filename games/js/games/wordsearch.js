/* Word Search (بحث عن الكلمات): find the hidden words in a letter grid by dragging. ES5 only.
   Words come from the app's own WordBank; the grid is built here, nothing is prefilled. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.wordsearch = {
  start: function (root, opts, api) {
    var diff = (opts && opts.diff) || 'medium';
    var N = diff === 'easy' ? 8 : 10;
    var WANT = diff === 'easy' ? 5 : (diff === 'hard' ? 8 : 6);
    var DIAG = diff !== 'easy';

    var lang = 'ar';
    var grid = [], size = N, words = [], cells = [], found = {};
    var sel = null, startCell = null, curCell = null, over = false, dead = false;
    var started = 0, timer = null, hintUsed = 0, catKey = '';

    function T(k) { return UI.t(k); }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = rnd(i + 1); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }

    var DIRS = DIAG
      ? [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]
      : [[0, 1], [0, -1], [1, 0], [-1, 0]];

    function newBoard() {
      lang = (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en';
      var cats = WordBank.cats;
      var cat = cats[rnd(cats.length)];
      catKey = cat.key;
      var pool = shuffle(cat.w[lang].slice());
      var picked = [], i, w;
      for (i = 0; i < pool.length && picked.length < WANT; i++) {
        w = pool[i];
        if (w.length <= size && w.length >= 3) { picked.push(w); }
      }
      /* a category can run short of short words, so top up from the whole bank */
      var guard = 0;
      while (picked.length < WANT && guard < 300) {
        guard++;
        var p = WordBank.pick(lang, 3, size);
        if (p && picked.indexOf(p.word) < 0) { picked.push(p.word); }
      }
      words = picked;
      place();
      found = {};
      hintUsed = 0;
      started = new Date().getTime();
      render();
      tick();
    }

    function emptyGrid() {
      var g = [], r, c, row;
      for (r = 0; r < size; r++) {
        row = [];
        for (c = 0; c < size; c++) { row.push(''); }
        g.push(row);
      }
      return g;
    }

    function place() {
      var i, tries;
      grid = emptyGrid();
      var placed = [];
      for (i = 0; i < words.length; i++) {
        var w = words[i], ok = false;
        for (tries = 0; tries < 400 && !ok; tries++) {
          var d = DIRS[rnd(DIRS.length)];
          var r0 = rnd(size), c0 = rnd(size);
          var r1 = r0 + d[0] * (w.length - 1), c1 = c0 + d[1] * (w.length - 1);
          if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) { continue; }
          var fit = true, k;
          for (k = 0; k < w.length; k++) {
            var rr = r0 + d[0] * k, cc = c0 + d[1] * k;
            if (grid[rr][cc] && grid[rr][cc] !== w.charAt(k)) { fit = false; break; }
          }
          if (!fit) { continue; }
          var path = [];
          for (k = 0; k < w.length; k++) {
            var r2 = r0 + d[0] * k, c2 = c0 + d[1] * k;
            grid[r2][c2] = w.charAt(k);
            path.push([r2, c2]);
          }
          placed.push({ word: w, path: path });
          ok = true;
        }
      }
      words = placed;
      /* fill the gaps so the hidden words do not stand out */
      var ls = WordBank.letters(lang), r, c;
      for (r = 0; r < size; r++) {
        for (c = 0; c < size; c++) {
          if (!grid[r][c]) { grid[r][c] = ls[rnd(ls.length)]; }
        }
      }
    }

    root.innerHTML = '<div class="ws-wrap">' +
      '<div class="ws-top"><span class="ws-chip" id="wscat"></span>' +
      '<span class="ws-chip" id="wstime" dir="ltr"></span></div>' +
      '<div class="ws-grid" id="wsgrid"></div>' +
      '<div class="ws-list" id="wslist"></div>' +
      '</div>';

    var gridEl = root.querySelector('#wsgrid');
    var listEl = root.querySelector('#wslist');
    var catEl = root.querySelector('#wscat');
    var timeEl = root.querySelector('#wstime');

    function render() {
      var r, c, html = '', key;
      gridEl.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
      gridEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      for (r = 0; r < size; r++) {
        for (c = 0; c < size; c++) {
          html += '<button type="button" class="ws-cell" data-r="' + r + '" data-c="' + c + '">' +
            UI.esc(grid[r][c]) + '</button>';
        }
      }
      gridEl.innerHTML = html;
      cells = gridEl.querySelectorAll('.ws-cell');
      /* old WebViews have no aspect-ratio, so the square size is measured here */
      var gw = gridEl.clientWidth || 300;
      var cs = Math.floor((gw - (size - 1) * 3) / size);
      var i;
      for (i = 0; i < cells.length; i++) {
        cells[i].style.height = cs + 'px';
        cells[i].onmousedown = onDown;
        cells[i].onmouseenter = onEnter;
      }
      paint();

      var lh = '', k;
      for (k = 0; k < words.length; k++) {
        lh += '<span class="ws-word' + (found[words[k].word] ? ' ws-done' : '') + '">' +
          UI.esc(words[k].word) + '</span>';
      }
      listEl.innerHTML = lh;
      listEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      catEl.textContent = T('ws_find') + ' ' + WordBank.catName(catByKey(catKey), lang);
      api.status(T('ws_drag'), '');
    }

    function catByKey(k) {
      var i;
      for (i = 0; i < WordBank.cats.length; i++) { if (WordBank.cats[i].key === k) { return WordBank.cats[i]; } }
      return WordBank.cats[0];
    }

    function cellAt(r, c) {
      return gridEl.querySelector('[data-r="' + r + '"][data-c="' + c + '"]');
    }

    function lineCells(a, b) {
      var dr = b[0] - a[0], dc = b[1] - a[1];
      if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) { return null; }
      var n = Math.max(Math.abs(dr), Math.abs(dc));
      var sr = dr === 0 ? 0 : (dr > 0 ? 1 : -1);
      var sc = dc === 0 ? 0 : (dc > 0 ? 1 : -1);
      var out = [], k;
      for (k = 0; k <= n; k++) { out.push([a[0] + sr * k, a[1] + sc * k]); }
      return out;
    }

    function paint() {
      var i, el;
      for (i = 0; i < cells.length; i++) { cells[i].className = 'ws-cell'; }
      /* found words keep their colour */
      var k, p;
      for (k = 0; k < words.length; k++) {
        if (!found[words[k].word]) { continue; }
        for (p = 0; p < words[k].path.length; p++) {
          el = cellAt(words[k].path[p][0], words[k].path[p][1]);
          if (el) { el.className = 'ws-cell ws-found'; }
        }
      }
      if (sel) {
        for (i = 0; i < sel.length; i++) {
          el = cellAt(sel[i][0], sel[i][1]);
          if (el) { el.className = 'ws-cell ws-sel'; }
        }
      }
    }

    function onDown(ev) {
      if (over) { return; }
      ev.preventDefault();
      var r = parseInt(this.getAttribute('data-r'), 10), c = parseInt(this.getAttribute('data-c'), 10);
      startCell = [r, c];
      curCell = [r, c];
      sel = [[r, c]];
      paint();
    }
    function onEnter() {
      if (!startCell) { return; }
      var r = parseInt(this.getAttribute('data-r'), 10), c = parseInt(this.getAttribute('data-c'), 10);
      var line = lineCells(startCell, [r, c]);
      if (!line) { return; }
      curCell = [r, c];
      sel = line;
      paint();
    }

    function onUp() {
      if (!startCell || !sel) { return; }
      var str = '', i, ch;
      for (i = 0; i < sel.length; i++) { str += grid[sel[i][0]][sel[i][1]]; }
      var norm = WordBank.normWord(str);
      var rev = norm.split('').reverse().join('');
      var hit = null, k;
      for (k = 0; k < words.length; k++) {
        if (found[words[k].word]) { continue; }
        var w = WordBank.normWord(words[k].word);
        if (w === norm || w === rev) { hit = words[k]; break; }
      }
      startCell = null;
      sel = null;
      if (hit) {
        found[hit.word] = true;
        SFX.play('score');
        UI.vibrate(12);
        render();
        if (allFound()) { winGame(); }
        return;
      }
      paint();
      SFX.play('reject');
    }

    function allFound() {
      var k;
      for (k = 0; k < words.length; k++) { if (!found[words[k].word]) { return false; } }
      return true;
    }

    function winGame() {
      over = true;
      if (timer) { window.clearInterval(timer); }
      var secs = Math.round((new Date().getTime() - started) / 1000);
      SFX.play('win');
      api.status(T('ws_all'), 'status-win');
      api.finish({
        outcome: 'win',
        title: T('ws_win'),
        sub: T('ws_time') + ' ' + mmss(secs) + '  ·  ' + T('ws_hints') + ' ' + hintUsed
      });
    }

    function mmss(s) {
      var m = Math.floor(s / 60), r = s % 60;
      return m + ':' + (r < 10 ? '0' + r : r);
    }

    function tick() {
      if (timer) { window.clearInterval(timer); }
      timer = window.setInterval(function () {
        if (dead || over) { return; }
        var secs = Math.round((new Date().getTime() - started) / 1000);
        timeEl.textContent = mmss(secs);
      }, 500);
      timeEl.textContent = '0:00';
    }

    document.addEventListener('mouseup', onUp, false);
    document.addEventListener('touchend', onUp, false);

    /* touch: follow the finger across cells */
    gridEl.addEventListener('touchstart', function (ev) {
      var t = ev.touches[0];
      var el = document.elementFromPoint(t.clientX, t.clientY);
      if (el && el.className.indexOf('ws-cell') >= 0) { onDown.call(el, ev); }
    }, false);
    gridEl.addEventListener('touchmove', function (ev) {
      ev.preventDefault();
      var t = ev.touches[0];
      var el = document.elementFromPoint(t.clientX, t.clientY);
      if (el && el.className.indexOf('ws-cell') >= 0) { onEnter.call(el, ev); }
    }, false);

    newBoard();

    return {
      hint: function () {
        if (over) { return; }
        var k, p, el;
        for (k = 0; k < words.length; k++) {
          if (found[words[k].word]) { continue; }
          hintUsed++;
          p = words[k].path[0];
          el = cellAt(p[0], p[1]);
          if (el) { el.className = 'ws-cell ws-hint'; }
          UI.toast(T('ws_hint') + ' ' + words[k].word);
          SFX.play('tap');
          return;
        }
        UI.toast(UI.t('hint_used'));
      },
      destroy: function () {
        dead = true;
        over = true;
        if (timer) { window.clearInterval(timer); }
        document.removeEventListener('mouseup', onUp, false);
        document.removeEventListener('touchend', onUp, false);
      }
    };
  }
};
