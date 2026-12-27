/* Conquest: a map of territories, dice decide every attack. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.conquest = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { aiSkill: 0.45, aiDelay: 700 },
      medium: { aiSkill: 0.7, aiDelay: 520 },
      hard: { aiSkill: 0.9, aiDelay: 380 }
    }[diff] || { aiSkill: 0.7, aiDelay: 520 };
    var ROUNDS = 10;
    var COLS = 7, ROWS = 5, R = 21;
    var ME = 1, FOE = 2, NEUTRAL = 0;
    var cells = [], board = [], sel = -1, targets = [];
    var phase = 'attack', round = 1, reinforceLeft = 0, over = false, busy = false, msg = '';
    var W = 340, H = 260, cv = null, ctx = null, dpr = 1;

    /* odd-r offset hex grid: each cell knows its neighbours */
    function buildCells() {
      var out = [], r, c, id = 0;
      for (r = 0; r < ROWS; r++) {
        for (c = 0; c < COLS; c++) {
          /* trim the four corners so the map does not look like a rectangle */
          if ((r === 0 || r === ROWS - 1) && (c === 0 || c === COLS - 1)) { continue; }
          out.push({ id: id++, r: r, c: c, owner: NEUTRAL, units: 1, max: 8, nbr: [] });
        }
      }
      return out;
    }

    function index(r, c) {
      var i;
      for (i = 0; i < cells.length; i++) { if (cells[i].r === r && cells[i].c === c) { return i; } }
      return -1;
    }

    function linkNeighbours() {
      var i, cell, dr, dc, odd;
      for (i = 0; i < cells.length; i++) {
        cell = cells[i];
        odd = cell.r % 2 === 1;
        var deltas = odd
          ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
          : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
        var k;
        for (k = 0; k < deltas.length; k++) {
          var j = index(cell.r + deltas[k][0], cell.c + deltas[k][1]);
          if (j >= 0) { cell.nbr.push(j); }
        }
      }
    }

    function shuffle(arr) {
      var i, j, t;
      for (i = arr.length - 1; i > 0; i--) {
        j = Math.floor(Math.random() * (i + 1));
        t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    }

    function seed() {
      var ids = [], i;
      for (i = 0; i < cells.length; i++) { ids.push(i); }
      shuffle(ids);
      /* the second player starts with one more territory, as the official rules say */
      for (i = 0; i < 6; i++) { cells[ids[i]].owner = ME; cells[ids[i]].units = 3; }
      for (i = 6; i < 13; i++) { cells[ids[i]].owner = FOE; cells[ids[i]].units = 3; }
      for (i = 13; i < cells.length; i++) { cells[ids[i]].owner = NEUTRAL; cells[ids[i]].units = 2; }
    }

    function countOwner(who) {
      var i, n = 0;
      for (i = 0; i < cells.length; i++) { if (cells[i].owner === who) { n++; } }
      return n;
    }

    function status() {
      if (over) { return; }
      var line = UI.t('cq_you') + ' ' + countOwner(ME) + '  ·  ' + UI.t('cq_foe') + ' ' + countOwner(FOE) +
        '  ·  ' + UI.t('cq_round') + ' ' + round + '/' + ROUNDS;
      if (phase === 'reinforce') { line += '  ·  ' + UI.t('cq_place') + ' ' + reinforceLeft; }
      api.status(line);
    }

    function cellAt(ev) {
      var rect = cv.getBoundingClientRect();
      var t = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
      var x = (t.clientX - rect.left) * (W / rect.width);
      var y = (t.clientY - rect.top) * (H / rect.height);
      var i;
      for (i = 0; i < cells.length; i++) {
        var p = pos(cells[i]);
        var dx = x - p.x, dy = y - p.y;
        if (dx * dx + dy * dy <= R * R) { return i; }
      }
      return -1;
    }

    function pos(cell) {
      var x = 26 + cell.c * (R * 1.75) + (cell.r % 2 ? R * 0.88 : 0);
      var y = 30 + cell.r * (R * 1.62);
      return { x: x, y: y };
    }

    function render() {
      root.innerHTML = '<div class="cq-wrap"><canvas id="cqc" class="cq-canvas"></canvas>' +
        '<div class="cq-msg" id="cqMsg">' + UI.esc(msg || UI.t('cq_tap')) + '</div>' +
        '<button type="button" class="cq-btn" id="cqEnd">' + UI.esc(UI.t('cq_end')) + '</button></div>';
      setupCanvas();
      draw();
      root.querySelector('#cqEnd').onclick = function () { endTurn(); };
    }

    function setupCanvas() {
      cv = root.querySelector('#cqc');
      if (!cv) { return; }
      ctx = cv.getContext('2d');
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      cv.addEventListener('mousedown', function (ev) { ev.preventDefault(); tap(cellAt(ev)); });
      cv.addEventListener('touchstart', function (ev) { ev.preventDefault(); tap(cellAt(ev)); }, { passive: false });
    }

    function hexPath(x, y, rad) {
      var i, a;
      ctx.beginPath();
      for (i = 0; i < 6; i++) {
        a = Math.PI / 180 * (60 * i - 30);
        var px = x + rad * Math.cos(a), py = y + rad * Math.sin(a);
        if (i === 0) { ctx.moveTo(px, py); } else { ctx.lineTo(px, py); }
      }
      ctx.closePath();
    }

    function draw() {
      if (!ctx) { return; }
      ctx.fillStyle = '#0B1626';
      ctx.fillRect(0, 0, W, H);
      ctx.direction = 'ltr'; /* numbers must not flip inside an Arabic screen */
      var i, cell, p;
      for (i = 0; i < cells.length; i++) {
        cell = cells[i];
        p = pos(cell);
        hexPath(p.x, p.y, R - 1.5);
        ctx.fillStyle = cell.owner === ME ? '#2F6FBF' : cell.owner === FOE ? '#C9A227' : '#2A3A50';
        ctx.fill();
        if (i === sel) {
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else if (targets.indexOf(i) >= 0) {
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#E86A5D';
          ctx.stroke();
        }
        ctx.textAlign = 'center';
        ctx.font = 'bold 13px sans-serif';
        var utxt = String(cell.units), mxt = '/' + cell.max;
        var uw = ctx.measureText(utxt).width;
        ctx.font = 'bold 9px sans-serif';
        var mw = ctx.measureText(mxt).width;
        var startX = p.x - (uw + mw) / 2;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(utxt, startX, p.y + 4);
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(mxt, startX + uw + 1, p.y + 4);
      }
    }

    function setMsg(text) { msg = text; var el = root.querySelector('#cqMsg'); if (el) { el.textContent = text; } }

    function tap(i) {
      if (over || busy || i < 0) { return; }
      var cell = cells[i];
      if (phase === 'reinforce') {
        if (cell.owner !== ME || reinforceLeft <= 0) { return; }
        if (cell.units >= cell.max) { UI.toast(UI.t('cq_full')); return; }
        cell.units++;
        reinforceLeft--;
        UI.beep('tap');
        if (reinforceLeft <= 0) { setMsg(UI.t('cq_ready')); }
        draw(); status();
        return;
      }
      /* attack phase */
      if (targets.indexOf(i) >= 0 && sel >= 0) {
        attack(sel, i);
        return;
      }
      if (cell.owner === ME && cell.units >= 2) {
        sel = i;
        targets = [];
        var k;
        for (k = 0; k < cell.nbr.length; k++) {
          if (cells[cell.nbr[k]].owner !== ME) { targets.push(cell.nbr[k]); }
        }
        setMsg(targets.length ? UI.t('cq_pick') : UI.t('cq_none'));
        UI.beep('tap');
      } else {
        sel = -1; targets = [];
        setMsg(cell.owner === ME ? UI.t('cq_need2') : UI.t('cq_mine'));
      }
      draw();
    }

    function roll(n) {
      var total = 0, i;
      for (i = 0; i < n; i++) { total += 1 + Math.floor(Math.random() * 6); }
      return total;
    }

    function attack(from, to) {
      var a = cells[from], b = cells[to];
      if (a.owner !== ME || a.units < 2) { return; }
      busy = true;
      var dice = Math.min(a.units, 8), ddice = Math.min(b.units, 8);
      var mine = roll(dice), theirs = roll(ddice);
      UI.beep('tap');
      setMsg(UI.t('cq_dice') + ' ' + mine + ' / ' + theirs);
      window.setTimeout(function () {
        if (mine > theirs) {
          b.owner = ME;
          var move = a.units - 1;
          b.units = Math.min(b.max, move);
          a.units = 1;
          UI.beep('score');
          setMsg(UI.t('cq_took'));
          if (countOwner(FOE) === 0) { finish(); return; }
        } else {
          a.units = 1;
          UI.beep('lose');
          setMsg(UI.t('cq_failed'));
        }
        sel = -1; targets = [];
        busy = false;
        draw(); status();
      }, 420);
    }

    function endTurn() {
      if (over || busy) { return; }
      if (phase === 'attack') {
        phase = 'reinforce';
        reinforceLeft = Math.ceil(countOwner(ME) / 2);
        setMsg(UI.t('cq_place'));
        status();
        if (reinforceLeft <= 0) { aiTurn(); }
        return;
      }
      aiTurn();
    }

    function aiTurn() {
      busy = true;
      setMsg(UI.t('cq_foeturn'));
      window.setTimeout(function () { aiReinforce(); }, cfg.aiDelay);
    }

    function aiReinforce() {
      var i, mine = [], extra = Math.ceil(countOwner(FOE) / 2), guard = 0;
      for (i = 0; i < cells.length; i++) { if (cells[i].owner === FOE) { mine.push(i); } }
      while (extra > 0 && guard++ < 200 && mine.length) {
        var pick = cells[mine[Math.floor(Math.random() * mine.length)]];
        if (pick.units < pick.max) { pick.units++; extra--; }
      }
      draw();
      window.setTimeout(aiAttack, cfg.aiDelay);
    }

    function aiAttack() {
      if (over) { return; }
      var i, k, best = null, bestTo = -1;
      for (i = 0; i < cells.length; i++) {
        var c = cells[i];
        if (c.owner !== FOE || c.units < 2) { continue; }
        for (k = 0; k < c.nbr.length; k++) {
          var t = cells[c.nbr[k]];
          if (t.owner === FOE) { continue; }
          var gain = c.units - t.units;
          if (gain > 0 && (!best || gain > best.gain)) { best = { from: i, gain: gain }; bestTo = c.nbr[k]; }
        }
      }
      if (best && Math.random() <= cfg.aiSkill) {
        var a = cells[best.from], b = cells[bestTo];
        var mine = roll(Math.min(a.units, 8)), theirs = roll(Math.min(b.units, 8));
        if (mine > theirs) {
          b.owner = FOE;
          b.units = Math.min(b.max, a.units - 1);
          a.units = 1;
          if (countOwner(ME) === 0) { finish(); return; }
        } else {
          a.units = 1;
        }
        draw(); status();
        window.setTimeout(aiAttack, cfg.aiDelay);
        return;
      }
      nextRound();
    }

    function nextRound() {
      round++;
      if (round > ROUNDS) { finish(); return; }
      phase = 'attack';
      sel = -1; targets = [];
      busy = false;
      setMsg(UI.t('cq_tap'));
      draw(); status();
    }

    function finish() {
      if (over) { return; }
      over = true;
      var mine = countOwner(ME), theirs = countOwner(FOE);
      var win = mine > theirs;
      var drawRes = mine === theirs;
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      var sub = UI.t('cq_you') + ' ' + mine + '  ·  ' + UI.t('cq_foe') + ' ' + theirs;
      api.status(title + '  ·  ' + sub, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: sub });
    }

    window.__cqState = function () {
      return { cells: cells.map(function (c) { return { id: c.id, owner: c.owner, units: c.units, max: c.max, nbr: c.nbr.slice(0) }; }),
        me: countOwner(ME), foe: countOwner(FOE), round: round, phase: phase, reinforceLeft: reinforceLeft, over: over };
    };
    window.__cqTap = function (i) { tap(i); };
    window.__cqEnd = function () { endTurn(); };
    window.__cqAttack = function (a, b) { attack(a, b); };
    window.__cqPos = function (i) { return pos(cells[i]); };

    cells = buildCells();
    linkNeighbours();
    seed();
    render();
    status();

    return {
      hint: function () { UI.toast(UI.t('cq_hint')); },
      destroy: function () { over = true; }
    };
  }
};
