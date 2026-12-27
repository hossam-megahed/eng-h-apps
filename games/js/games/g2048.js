/* 2048 - solo puzzle. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.g2048 = {
  start: function (root, opts, api) {
    var N = 4;
    var g = [];
    var i;
    for (i = 0; i < N * N; i++) { g.push(0); }
    var score = 0, over = false, reached = false;
    var best = Store.get().best.g2048 || 0;

    root.innerHTML = '' +
      '<div class="g2-wrap"><div class="g2-grid" id="g2grid"></div>' +
      '<div class="dpad">' +
      '<div class="dpad-row"><button type="button" class="dpad-btn" data-dir="2">&#9650;</button></div>' +
      '<div class="dpad-row"><button type="button" class="dpad-btn" data-dir="0">&#9664;</button>' +
      '<button type="button" class="dpad-btn" data-dir="3">&#9660;</button>' +
      '<button type="button" class="dpad-btn" data-dir="1">&#9654;</button></div>' +
      '</div></div>';
    var gridEl = root.querySelector('#g2grid');

    function tileClass(v) {
      if (v === 0) { return ''; }
      if (v > 2048) { return 'tbig'; }
      return 't' + v;
    }

    var prevG = [];
    function render() {
      var html = '', r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          var v = g[r * N + c];
          var extra = (v && prevG[r * N + c] !== v) ? ' fx-tile-in' : '';
          html += '<div class="g2-cell"><div class="g2-tile ' + tileClass(v) + extra + '">' +
            (v ? '<div class="g2-val">' + v + '</div>' : '') + '</div></div>';
        }
      }
      gridEl.innerHTML = html;
      prevG = g.slice();
      api.status(UI.t('score') + ': ' + score + '  ·  ' + UI.t('best') + ': ' + (score > best ? score : best));
    }

    function emptyCells() {
      var out = [], k;
      for (k = 0; k < N * N; k++) { if (!g[k]) { out.push(k); } }
      return out;
    }

    function addRandom() {
      var cells = emptyCells();
      if (!cells.length) { return; }
      var k = cells[Math.floor(Math.random() * cells.length)];
      g[k] = Math.random() < 0.9 ? 2 : 4;
    }

    function line(idx) {
      var out = [], k;
      for (k = 0; k < N; k++) { out.push(g[idx[k]]); }
      return out;
    }

    function slide(vals) {
      /* vals ordered from the moving edge inward */
      var compact = [], k;
      for (k = 0; k < vals.length; k++) { if (vals[k]) { compact.push(vals[k]); } }
      var out = [], gained = 0;
      k = 0;
      while (k < compact.length) {
        if (k + 1 < compact.length && compact[k] === compact[k + 1]) {
          out.push(compact[k] * 2);
          gained += compact[k] * 2;
          k += 2;
        } else {
          out.push(compact[k]);
          k += 1;
        }
      }
      while (out.length < N) { out.push(0); }
      return { vals: out, gained: gained };
    }

    function indicesFor(dir) {
      /* returns array of lines, each an array of indices ordered edge-first */
      var lines = [], r, c, k, l;
      if (dir === 0) { /* left */
        for (r = 0; r < N; r++) { l = []; for (c = 0; c < N; c++) { l.push(r * N + c); } lines.push(l); }
      } else if (dir === 1) { /* right */
        for (r = 0; r < N; r++) { l = []; for (c = N - 1; c >= 0; c--) { l.push(r * N + c); } lines.push(l); }
      } else if (dir === 2) { /* up */
        for (c = 0; c < N; c++) { l = []; for (r = 0; r < N; r++) { l.push(r * N + c); } lines.push(l); }
      } else { /* down */
        for (c = 0; c < N; c++) { l = []; for (r = N - 1; r >= 0; r--) { l.push(r * N + c); } lines.push(l); }
      }
      return lines;
    }

    function move(dir) {
      if (over) { return; }
      var lines = indicesFor(dir), moved = false, gainedTotal = 0, i, k;
      for (i = 0; i < lines.length; i++) {
        var before = line(lines[i]);
        var res = slide(before);
        gainedTotal += res.gained;
        for (k = 0; k < N; k++) {
          if (g[lines[i][k]] !== res.vals[k]) { moved = true; }
          g[lines[i][k]] = res.vals[k];
        }
      }
      if (!moved) { return; }
      score += gainedTotal;
      if (gainedTotal) { UI.beep('score'); }
      addRandom();
      UI.vibrate(8);
      render();
      if (!reached) {
        var k2;
        for (k2 = 0; k2 < N * N; k2++) {
          if (g[k2] >= 2048) { reached = true; onReach(); return; }
        }
      }
      checkDead();
    }

    function onReach() {
      if (score > best) { best = score; Store.get().best.g2048 = score; Store.save(); }
      Store.unlockAch('s2048');
      UI.beep('win');
      var m = UI.modal({
        title: '2048',
        html: '<div class="result-big gold">2048</div><div>' + UI.esc(UI.t('score') + ': ' + score) + '</div>' +
          '<div class="muted mt6">' + UI.esc(UI.t('keep_playing')) + '?</div>',
        actions: '<button type="button" class="btn btn-ghost" id="mStop">' + UI.esc(UI.t('all_games')) + '</button>' +
          '<button type="button" class="btn btn-gold" id="mGo">' + UI.esc(UI.t('keep_playing')) + '</button>'
      });
      var stopBtn = document.getElementById('mStop'), goBtn = document.getElementById('mGo');
      if (stopBtn) { stopBtn.onclick = function () { m.close(); api.finish({ outcome: 'win', title: '2048', sub: UI.t('score') + ': ' + score }); }; }
      if (goBtn) { goBtn.onclick = function () { m.close(); checkDead(); }; }
    }

    function canMove() {
      var r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          if (!g[r * N + c]) { return true; }
          if (c + 1 < N && g[r * N + c] === g[r * N + c + 1]) { return true; }
          if (r + 1 < N && g[r * N + c] === g[(r + 1) * N + c]) { return true; }
        }
      }
      return false;
    }

    function checkDead() {
      if (canMove()) { return; }
      over = true;
      if (score > best) { best = score; Store.get().best.g2048 = score; Store.save(); }
      UI.beep('lose');
      api.status(UI.t('no_moves'), 'status-lose');
      api.finish({ outcome: 'lose', title: UI.t('no_moves'), sub: UI.t('score') + ': ' + score });
    }

    function onKey(ev) {
      var k = ev.keyCode, dir = -1;
      if (k === 37) { dir = 0; }
      else if (k === 39) { dir = 1; }
      else if (k === 38) { dir = 2; }
      else if (k === 40) { dir = 3; }
      if (dir >= 0) { ev.preventDefault(); move(dir); }
    }

    var sx = 0, sy = 0, swiping = false;
    gridEl.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) { return; }
      sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; swiping = true;
    }, false);
    gridEl.addEventListener('touchend', function (ev) {
      if (!swiping) { return; }
      swiping = false;
      var t = ev.changedTouches && ev.changedTouches[0];
      if (!t) { return; }
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) { return; }
      if (Math.abs(dx) > Math.abs(dy)) { move(dx > 0 ? 1 : 0); }
      else { move(dy > 0 ? 3 : 2); }
    }, false);

    gridEl.onclick = null;
    var dpad = root.querySelector('.dpad');
    dpad.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== dpad && el.getAttribute('data-dir') === null) { el = el.parentNode; }
      if (!el || el === dpad) { return; }
      move(parseInt(el.getAttribute('data-dir'), 10));
    };

    document.addEventListener('keydown', onKey, false);

    addRandom(); addRandom();
    render();

    return {
      destroy: function () {
        document.removeEventListener('keydown', onKey, false);
        dpad.onclick = null;
      }
    };
  }
};
