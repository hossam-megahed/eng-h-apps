/* Sea Battle: eight by eight waters, five ships a side, hunt the fleet down. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.seabattle = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var N = 8;
    var SHIPS = [5, 4, 3, 3, 2];
    var foe = [], mine = [], foeShots = [], myShots = [];
    var over = false, turn = 1, aiTimer = null, aiTargets = [], busy = false;

    function blank() {
      var a = [], i;
      for (i = 0; i < N * N; i++) { a.push(0); }
      return a;
    }

    function placeFleet(grid) {
      var s, tries = 0;
      for (s = 0; s < SHIPS.length; s++) {
        var len = SHIPS[s], placed = false;
        while (!placed && tries < 900) {
          tries++;
          var horiz = Math.random() < 0.5;
          var r0 = Math.floor(Math.random() * (horiz ? N : N - len + 1));
          var c0 = Math.floor(Math.random() * (horiz ? N - len + 1 : N));
          var ok = true, k, rr, cc, dr, dc;
          for (k = -1; k <= len && ok; k++) {
            rr = horiz ? r0 : r0 + k;
            cc = horiz ? c0 + k : c0;
            for (dr = -1; dr <= 1 && ok; dr++) {
              for (dc = -1; dc <= 1; dc++) {
                var r2 = rr + dr, c2 = cc + dc;
                if (r2 < 0 || r2 >= N || c2 < 0 || c2 >= N) { continue; }
                if (grid[r2 * N + c2]) { ok = false; break; }
              }
            }
          }
          if (!ok) { continue; }
          for (k = 0; k < len; k++) {
            rr = horiz ? r0 : r0 + k;
            cc = horiz ? c0 + k : c0;
            grid[rr * N + cc] = s + 1;
          }
          placed = true;
        }
      }
    }

    function reset() {
      foe = blank(); mine = blank();
      foeShots = blank(); myShots = blank();
      aiTargets = [];
      over = false; turn = 1; busy = false;
      placeFleet(foe);
      placeFleet(mine);
      render();
      status();
    }

    function sunkCount(grid, shots) {
      var s, cells, k, i, n = 0;
      for (s = 1; s <= SHIPS.length; s++) {
        cells = 0;
        var allHit = true;
        for (i = 0; i < N * N; i++) {
          if (grid[i] === s) { cells++; if (!shots[i]) { allHit = false; } }
        }
        if (cells > 0 && allHit) { n++; }
      }
      return n;
    }

    function render() {
      var html = '<div class="sb-wrap">';
      html += '<div class="sb-boards"><div class="sb-grid" id="sbGrid">';
      var i, r, c;
      for (i = 0; i < N * N; i++) {
        var st = foeShots[i];   /* 1 = miss, 2 = hit */
        var cls = 'sb-cell';
        if (st === 1) { cls += ' sb-miss'; }
        if (st === 2) { cls += ' sb-hit'; }
        html += '<button type="button" class="' + cls + '" data-i="' + i + '">' +
          (st === 1 ? '·' : (st === 2 ? '✕' : '')) + '</button>';
      }
      html += '</div>';
      html += '<div class="sb-side"><div class="sb-cap">' + UI.t('sb_fleet') + '</div>';
      html += '<div class="sb-minegrid" id="sbMine">';
      for (i = 0; i < N * N; i++) {
        var ship = mine[i], shot = myShots[i];
        var c2 = 'sb-mcell' + (ship ? ' sb-ship' : '') + (shot === 1 ? ' sb-miss' : (shot === 2 ? ' sb-hit' : ''));
        html += '<div class="' + c2 + '"></div>';
      }
      html += '</div></div>';
      html += '</div>';
      root.innerHTML = html;
      var g = root.querySelector('#sbGrid');
      g.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== g && !el.getAttribute('data-i')) { el = el.parentNode; }
        if (!el || el === g) { return; }
        humanShot(parseInt(el.getAttribute('data-i'), 10));
      };
    }

    function status() {
      if (over) { return; }
      var who = turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var left = SHIPS.length - sunkCount(foe, foeShots);
      var mineLeft = SHIPS.length - sunkCount(mine, myShots);
      api.status(UI.t('sb_mine') + ' ' + mineLeft + '  ·  ' + UI.t('sb_foe_s') + ' ' + left + '  ·  ' + who);
    }

    function humanShot(i) {
      if (over || busy || foeShots[i]) { return; }
      busy = true;
      resolve(i, foe, foeShots, 1);
      render();
      if (allSunk(foe, foeShots)) { finish(true); return; }
      turn = 2;
      status();
      aiTimer = window.setTimeout(aiPlay, 520);
    }

    function allSunk(grid, shots) { return sunkCount(grid, shots) >= SHIPS.length; }

    function resolve(i, grid, shots, who) {
      if (grid[i]) {
        shots[i] = 2;
        UI.beep('score');
        UI.vibrate(16);
        if (who === 2) { pushNeighbours(i); }
      } else {
        shots[i] = 1;
        UI.beep('tap');
        if (who === 2) { aiTargets = []; }
      }
    }

    function pushNeighbours(i) {
      var r = Math.floor(i / N), c = i % N;
      if (r > 0) { aiTargets.push((r - 1) * N + c); }
      if (r < N - 1) { aiTargets.push((r + 1) * N + c); }
      if (c > 0) { aiTargets.push(r * N + c - 1); }
      if (c < N - 1) { aiTargets.push(r * N + c + 1); }
    }

    function aiPlay() {
      if (over || turn !== 2) { return; }
      var pick = -1, i;
      /* hunt the neighbours of a hit first, otherwise pick at random */
      while (aiTargets.length > 0 && pick < 0) {
        var t = aiTargets.pop();
        if (t >= 0 && t < N * N && !myShots[t]) { pick = t; }
      }
      if (pick < 0) {
        var free = [], tries = 0;
        for (i = 0; i < N * N; i++) { if (!myShots[i]) { free.push(i); } }
        if (free.length === 0) { return; }
        if (diff === 'easy') {
          pick = free[Math.floor(Math.random() * free.length)];
        } else {
          /* medium and hard hunt along a checkerboard, which finds long ships faster */
          var pref = [];
          for (i = 0; i < free.length; i++) {
            var rr = Math.floor(free[i] / N), cc = free[i] % N;
            if ((rr + cc) % 2 === 0) { pref.push(free[i]); }
          }
          var pool = (diff === 'hard' && pref.length) ? pref : free;
          pick = pool[Math.floor(Math.random() * pool.length)];
          tries++;
        }
      }
      resolve(pick, mine, myShots, 2);
      render();
      if (allSunk(mine, myShots)) { finish(false); return; }
      turn = 1;
      busy = false;
      status();
    }

    function finish(win) {
      over = true;
      var title = win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose'));
      api.status(title, win ? 'status-win' : 'status-lose');
      api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: sunkCount(foe, foeShots) + ' - ' + sunkCount(mine, myShots) });
    }

    window.__sbState = function () {
      return { turn: turn, over: over, foeSunk: sunkCount(foe, foeShots), mineSunk: sunkCount(mine, myShots) };
    };
    window.__sbShot = function (i) { humanShot(i); };

    reset();

    return {
      hint: function () { UI.toast(UI.t('sb_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
