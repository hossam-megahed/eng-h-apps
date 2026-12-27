/* Match It: mahjong-style pair matching against the clock and the computer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.matchit = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var CFG = {
      easy: { c: 4, r: 6, pace: 4200 },
      medium: { c: 6, r: 8, pace: 2700 },
      hard: { c: 8, r: 9, pace: 1700 }
    };
    var cfg = CFG[diff] || CFG.medium;
    var C = cfg.c, R = cfg.r, pace = cfg.pace;
    var SHAPES = ['circle', 'square', 'tri', 'diamond', 'star', 'hex'];
    var COLS = ['#E8B84B', '#4ED07C', '#E86A5D', '#6FB1E8', '#B98CFF', '#4ED7C9'];
    var tiles = [], gone = [], sel = -1, over = false, hints = 3, aiLeft = 0, aiTimer = null, hintTimer = null;

    function idx(r, c) { return r * C + c; }
    function pos(i) { return { r: Math.floor(i / C), c: i % C }; }
    function inside(r, c) { return r >= 0 && r < R && c >= 0 && c < C; }
    function has(r, c, rem) {
      if (!inside(r, c)) { return false; }
      var k = idx(r, c);
      return rem ? !rem[k] : !gone[k];
    }
    /* a tile can be taken when its left or right side is clear, the classic mahjong rule */
    function freeAt(r, c, rem) { return !has(r, c - 1, rem) || !has(r, c + 1, rem); }

    /* build a board that always has a way out: peel the full board one free tile at a
       time, then hand each pair of consecutive peeled tiles the same face */
    function build() {
      var rem = {}, order = [], total = R * C, i;
      while (order.length < total) {
        var pool = [];
        for (i = 0; i < total; i++) {
          if (rem[i]) { continue; }
          var p = pos(i);
          if (freeAt(p.r, p.c, rem)) { pool.push(i); }
        }
        if (!pool.length) { break; }
        var pick = pool[Math.floor(Math.random() * pool.length)];
        order.push(pick); rem[pick] = 1;
      }
      var combos = [], s, c;
      for (s = 0; s < SHAPES.length; s++) {
        for (c = 0; c < COLS.length; c++) { combos.push({ shape: SHAPES[s], color: COLS[c] }); }
      }
      for (i = combos.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = combos[i]; combos[i] = combos[j]; combos[j] = t;
      }
      tiles = []; gone = [];
      for (i = 0; i < total; i++) { tiles.push(null); gone.push(false); }
      var ci = 0;
      for (i = 0; i + 1 < order.length; i += 2) {
        var face = combos[ci % combos.length]; ci++;
        tiles[order[i]] = face;
        tiles[order[i + 1]] = face;
      }
      sel = -1; over = false; hints = 3;
      aiLeft = total;
    }

    function shapeSvg(shape, color) {
      var g;
      if (shape === 'circle') { g = '<circle cx="12" cy="12" r="8" fill="' + color + '"/>'; }
      else if (shape === 'square') { g = '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5" fill="' + color + '"/>'; }
      else if (shape === 'tri') { g = '<path d="M12 4l8.5 15h-17z" fill="' + color + '"/>'; }
      else if (shape === 'diamond') { g = '<path d="M12 3l8 9-8 9-8-9z" fill="' + color + '"/>'; }
      else if (shape === 'star') { g = '<path d="M12 3l2.6 6.1 6.4.6-4.9 4.3 1.5 6.4L12 17.2 6.4 20.4l1.5-6.4L3 9.7l6.4-.6z" fill="' + color + '"/>'; }
      else { g = '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" fill="' + color + '"/>'; }
      return '<svg viewBox="0 0 24 24" width="20" height="20">' + g + '</svg>';
    }

    function remaining() {
      var i, n = 0;
      for (i = 0; i < gone.length; i++) { if (!gone[i]) { n++; } }
      return n;
    }

    function status() {
      if (over) { return; }
      var total = R * C;
      api.status(UI.t('mi_mine') + ' ' + (total - remaining()) + '/' + total +
        '  ·  ' + UI.t('mi_foe') + ' ' + (total - aiLeft) + '/' + total +
        '  ·  ' + UI.t('mi_hints') + ' ' + hints);
    }

    function render() {
      var html = '<div class="mi-wrap">';
      html += '<div class="mi-bars">';
      html += '<div class="mi-bar"><span>' + UI.esc(UI.t('mi_mine')) + '</span><i style="width:' +
        Math.round(((R * C - remaining()) / (R * C)) * 100) + '%"></i></div>';
      html += '<div class="mi-bar mi-bar-ai"><span>' + UI.esc(UI.t('mi_foe')) + '</span><i style="width:' +
        Math.round(((R * C - aiLeft) / (R * C)) * 100) + '%"></i></div>';
      html += '</div>';
      html += '<div class="mi-grid" id="miGrid" style="grid-template-columns:repeat(' + C + ',32px)">';
      var i;
      for (i = 0; i < tiles.length; i++) {
        var cls = 'mi-tile' + (gone[i] ? ' mi-gone' : '') + (i === sel ? ' mi-sel' : '');
        var t = tiles[i];
        html += '<div class="' + cls + '" data-i="' + i + '">' + (t ? shapeSvg(t.shape, t.color) : '') + '</div>';
      }
      html += '</div>';
      html += '</div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('mi-host') < 0) {
        root.parentNode.className += ' mi-host';
      }
      var grid = root.querySelector('#miGrid');
      if (grid) {
        grid.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== grid && !el.getAttribute('data-i')) { el = el.parentNode; }
          if (!el || el === grid) { return; }
          pick(parseInt(el.getAttribute('data-i'), 10));
        };
      }
    }

    function sameFace(a, b) {
      return a && b && a.shape === b.shape && a.color === b.color;
    }

    function pick(i) {
      if (over || gone[i]) { return; }
      var p = pos(i);
      if (!freeAt(p.r, p.c, null)) {
        UI.toast(UI.t('mi_blocked'));
        return;
      }
      if (sel === i) { sel = -1; render(); return; }
      if (sel < 0) { sel = i; UI.beep('tap'); render(); return; }
      var a = sel, b = i;
      if (sameFace(tiles[a], tiles[b])) {
        gone[a] = true; gone[b] = true; sel = -1;
        UI.beep('score');
        render(); status();
        if (remaining() === 0) { win(); }
      } else {
        sel = i;
        UI.beep('tap');
        render();
        var el = root.querySelector('[data-i="' + b + '"]');
        if (el) {
          el.className += ' mi-bad';
          window.setTimeout(function () { if (el && el.parentNode) { el.className = el.className.replace(' mi-bad', ''); } }, 260);
        }
      }
    }

    /* the first pair that is free and matches, so a hint is always available */
    function findPair() {
      var i, j;
      for (i = 0; i < tiles.length; i++) {
        if (gone[i] || !tiles[i]) { continue; }
        var pi = pos(i);
        if (!freeAt(pi.r, pi.c, null)) { continue; }
        for (j = i + 1; j < tiles.length; j++) {
          if (gone[j] || !tiles[j]) { continue; }
          var pj = pos(j);
          if (!freeAt(pj.r, pj.c, null)) { continue; }
          if (sameFace(tiles[i], tiles[j])) { return [i, j]; }
        }
      }
      return null;
    }

    function doHint() {
      if (over) { return; }
      if (hints <= 0) { UI.toast(UI.t('hint_used')); return; }
      var pair = findPair();
      if (!pair) { return; }
      hints--;
      render(); status();
      var k;
      for (k = 0; k < 2; k++) {
        var el = root.querySelector('[data-i="' + pair[k] + '"]');
        if (el) { el.className += ' mi-hl'; }
      }
      if (hintTimer) { window.clearTimeout(hintTimer); }
      hintTimer = window.setTimeout(function () {
        var m;
        for (m = 0; m < 2; m++) {
          var e2 = root.querySelector('[data-i="' + pair[m] + '"]');
          if (e2) { e2.className = e2.className.replace(' mi-hl', ''); }
        }
      }, 1800);
    }

    function win() {
      over = true;
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_win');
      var tot = R * C;
      api.status(title + '  ·  ' + UI.t('mi_mine') + ' ' + tot + '/' + tot, 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('mi_mine') + ' ' + tot + '/' + tot +
        '  ·  ' + UI.t('mi_foe') + ' ' + (tot - aiLeft) + '/' + tot });
    }

    function lose() {
      over = true;
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_lose');
      var tot2 = R * C;
      api.status(title + '  ·  ' + UI.t('mi_foe') + ' ' + tot2 + '/' + tot2, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('mi_foe') + ' ' + tot2 + '/' + tot2 +
        '  ·  ' + UI.t('mi_mine') + ' ' + (tot2 - remaining()) + '/' + tot2 });
    }

    function startAi() {
      if (aiTimer) { window.clearInterval(aiTimer); }
      aiTimer = window.setInterval(function () {
        if (over) { return; }
        aiLeft -= 2;
        if (aiLeft < 0) { aiLeft = 0; }
        render(); status();
        if (aiLeft === 0) { lose(); }
      }, pace);
    }

    window.__miState = function () {
      return { c: C, r: R, tiles: tiles.slice(0), gone: gone.slice(0), sel: sel, aiLeft: aiLeft, hints: hints, over: over };
    };
    window.__miPick = function (i) { pick(i); };
    window.__miFree = function (i) { var p = pos(i); return freeAt(p.r, p.c, null); };
    window.__miPair = function () { return findPair(); };
    window.__miAiTick = function () { if (over) { return; } aiLeft -= 2; if (aiLeft < 0) { aiLeft = 0; } render(); status(); if (aiLeft === 0) { lose(); } };

    build(); render(); status(); startAi();

    return {
      hint: function () { doHint(); },
      destroy: function () {
        over = true;
        if (aiTimer) { window.clearInterval(aiTimer); }
        if (hintTimer) { window.clearTimeout(hintTimer); }
      }
    };
  }
};
