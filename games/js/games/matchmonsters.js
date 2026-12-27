/* Match Monsters: match three gems to charge your monsters and knock out the other side. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.matchmonsters = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var N = 8;
    var GEMS = ['#E86A5D', '#4ED07C', '#6FB1E8', '#E8B84B', '#B98CFF'];
    var cfg = {
      easy: { aiPace: 2600, aiDmg: 8, hp: 90 },
      medium: { aiPace: 2100, aiDmg: 11, hp: 100 },
      hard: { aiPace: 1600, aiDmg: 14, hp: 110 }
    }[diff] || { aiPace: 2100, aiDmg: 11, hp: 100 };

    var grid = [], sel = -1, busy = false, over = false;
    var me = { hp: cfg.hp, charge: 0 };
    var foe = { hp: cfg.hp, charge: 0 };
    var aiTimer = null, score = 0;
    var CHARGE_NEED = 9;

    function idx(r, c) { return r * N + c; }
    function cellAt(r, c) { return (r < 0 || r >= N || c < 0 || c >= N) ? null : grid[idx(r, c)]; }

    function randGem() { return Math.floor(Math.random() * GEMS.length); }

    /* a fresh board must not open with matches, so colours that would line up are rerolled */
    function build() {
      var r, c, guard;
      grid = [];
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          guard = 0;
          var g;
          do {
            g = randGem(); guard++;
          } while (guard < 40 && (
            (c >= 2 && cellAt(r, c - 1) === g && cellAt(r, c - 2) === g) ||
            (r >= 2 && cellAt(r - 1, c) === g && cellAt(r - 2, c) === g)));
          grid.push(g);
        }
      }
      if (!hasMove()) { build(); }
    }

    function findMatches() {
      var out = {}, r, c, run, g;
      for (r = 0; r < N; r++) {
        run = 1;
        for (c = 1; c <= N; c++) {
          g = c < N ? cellAt(r, c) : null;
          if (g !== null && g === cellAt(r, c - 1)) { run++; }
          else {
            if (run >= 3) { var k; for (k = 1; k <= run; k++) { out[idx(r, c - k)] = 1; } }
            run = 1;
          }
        }
      }
      for (c = 0; c < N; c++) {
        run = 1;
        for (r = 1; r <= N; r++) {
          g = r < N ? cellAt(r, c) : null;
          if (g !== null && g === cellAt(r - 1, c)) { run++; }
          else {
            if (run >= 3) { var k2; for (k2 = 1; k2 <= run; k2++) { out[idx(r - k2, c)] = 1; } }
            run = 1;
          }
        }
      }
      return out;
    }

    function swap(a, b) {
      var t = grid[a];
      grid[a] = grid[b];
      grid[b] = t;
    }

    function hasMove() {
      var r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          if (c + 1 < N) {
            swap(idx(r, c), idx(r, c + 1));
            var ok1 = countHits(findMatches()) > 0;
            swap(idx(r, c), idx(r, c + 1));
            if (ok1) { return true; }
          }
          if (r + 1 < N) {
            swap(idx(r, c), idx(r + 1, c));
            var ok2 = countHits(findMatches()) > 0;
            swap(idx(r, c), idx(r + 1, c));
            if (ok2) { return true; }
          }
        }
      }
      return false;
    }

    function countHits(o) {
      var k, n = 0;
      for (k in o) { if (o.hasOwnProperty(k)) { n++; } }
      return n;
    }

    function collapse() {
      var c, r, write;
      for (c = 0; c < N; c++) {
        write = N - 1;
        for (r = N - 1; r >= 0; r--) {
          if (grid[idx(r, c)] !== null) {
            grid[idx(write, c)] = grid[idx(r, c)];
            write--;
          }
        }
        for (r = write; r >= 0; r--) { grid[idx(r, c)] = randGem(); }
      }
    }

    function resolve() {
      var hits = findMatches();
      var n = countHits(hits);
      if (!n) { return 0; }
      var k;
      for (k in hits) {
        if (!hits.hasOwnProperty(k)) { continue; }
        grid[parseInt(k, 10)] = null;
      }
      me.charge += n;
      score += n * 5;
      while (me.charge >= CHARGE_NEED) {
        me.charge -= CHARGE_NEED;
        strike();
      }
      collapse();
      return n + resolve();
    }

    function strike() {
      foe.hp = Math.max(0, foe.hp - (12 + Math.floor(score / 200)));
      UI.beep('score');
      if (foe.hp === 0) { win(); }
    }

    function foeStrike() {
      if (over) { return; }
      me.hp = Math.max(0, me.hp - cfg.aiDmg);
      if (me.hp === 0) { lose(); }
      render(); status();
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('mm_you') + ' ' + me.hp + '  ·  ' + UI.t('mm_rival') + ' ' + foe.hp +
        '  ·  ' + UI.t('mm_score') + ' ' + score);
    }

    function monsterRow(side, mine) {
      var pct = Math.round((side.hp / cfg.hp) * 100);
      var cpct = mine ? Math.round((side.charge / CHARGE_NEED) * 100) : 0;
      var out = '<div class="mm-row' + (mine ? '' : ' mm-row-foe') + '">';
      out += '<div class="mm-mon' + (side.hp === 0 ? ' mm-dead' : '') + '">';
      out += '<div class="mm-face' + (mine ? ' mm-face-me' : ' mm-face-foe') + '">' + monsterSvg(mine) + '</div>';
      out += '<div class="mm-info">';
      out += '<div class="mm-who">' + UI.esc(UI.t(mine ? 'mm_you' : 'mm_rival')) + '</div>';
      out += '<div class="mm-bar"><i style="width:' + pct + '%"></i></div>';
      out += '<div class="mm-hp">' + UI.t('mm_hp') + ' ' + side.hp + '</div>';
      if (mine) {
        out += '<div class="mm-charge-lbl">' + UI.esc(UI.t('mm_charge')) + '</div>';
        out += '<div class="mm-charge"><i style="width:' + cpct + '%"></i></div>';
      }
      out += '</div></div></div>';
      return out;
    }

    /* our own little monster, drawn once and reused for both sides */
    function monsterSvg(mine) {
      var body = mine ? '#4ED07C' : '#E86A5D';
      var dark = mine ? '#1E6F3A' : '#8A3A2E';
      return '<svg viewBox="0 0 48 48" width="46" height="46">' +
        '<path d="M10 30c0-8 6-14 14-14s14 6 14 14c0 6-4 10-9 10H19c-5 0-9-4-9-10z" fill="' + body + '"/>' +
        '<path d="M14 18l3-7 4 6M34 18l-3-7-4 6" fill="' + dark + '"/>' +
        '<circle cx="19" cy="28" r="3.2" fill="#0E1420"/><circle cx="29" cy="28" r="3.2" fill="#0E1420"/>' +
        '<path d="M18 36c3 3 9 3 12 0" stroke="#0E1420" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '</svg>';
    }

    function render() {
      var html = '<div class="mm-wrap">';
      html += monsterRow(foe, false);
      html += '<div class="mm-grid" id="mmGrid" style="grid-template-columns:repeat(' + N + ',28px)">';
      var r, c, k;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          k = idx(r, c);
          var g = grid[k];
          html += '<div class="mm-gem' + (k === sel ? ' mm-sel' : '') + '" data-k="' + k + '" style="background:' +
            (g === null ? 'transparent' : GEMS[g]) + '"></div>';
        }
      }
      html += '</div>';
      html += monsterRow(me, true);
      html += '</div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('mm-host') < 0) {
        root.parentNode.className += ' mm-host';
      }
      var g2 = root.querySelector('#mmGrid');
      if (g2) {
        g2.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== g2 && !el.getAttribute('data-k')) { el = el.parentNode; }
          if (!el || el === g2) { return; }
          pick(parseInt(el.getAttribute('data-k'), 10));
        };
      }
    }

    function adjacent(a, b) {
      var ar = Math.floor(a / N), ac = a % N, br = Math.floor(b / N), bc = b % N;
      return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
    }

    function pick(k) {
      if (over || busy) { return; }
      if (sel < 0) { sel = k; render(); return; }
      if (sel === k) { sel = -1; render(); return; }
      if (!adjacent(sel, k)) { sel = k; render(); return; }
      var a = sel, b = k;
      sel = -1;
      swap(a, b);
      if (!countHits(findMatches())) {
        swap(a, b);
        UI.beep('tap');
        render();
        return;
      }
      busy = true;
      UI.beep('tap');
      resolve();
      render(); status();
      if (!hasMove()) { build(); render(); }
      busy = false;
    }

    function win() {
      over = true;
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('mm_score') + ' ' + score, 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('mm_score') + ' ' + score });
    }

    function lose() {
      over = true;
      if (aiTimer) { window.clearInterval(aiTimer); }
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('mm_score') + ' ' + score, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('mm_score') + ' ' + score });
    }

    window.__mmState = function () {
      return { grid: grid.slice(0), me: { hp: me.hp, charge: me.charge },
        foe: { hp: foe.hp }, score: score, over: over, sel: sel };
    };
    window.__mmPick = function (k) { pick(k); };
    window.__mmSet = function (arr) { grid = arr.slice(0); render(); };
    window.__mmMatches = function () { return findMatches(); };
    window.__mmHasMove = function () { return hasMove(); };
    window.__mmFoeStrike = function () { foeStrike(); };
    window.__mmResolve = function () { busy = true; var n = resolve(); render(); status(); busy = false; return n; };

    build(); render(); status();
    aiTimer = window.setInterval(foeStrike, cfg.aiPace);

    return {
      hint: function () { UI.toast(UI.t('mm_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearInterval(aiTimer); } }
    };
  }
};
