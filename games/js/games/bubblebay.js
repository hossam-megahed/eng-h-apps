/* Bubble Bay: hex bubble shooter, drag to aim, match three or more, clear the bay. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bubblebay = {
  start: function (root, opts, api) {
    var W = 340, H = 460;
    var diff = opts.diff || 'medium';
    var CFG = {
      easy: { colors: 4, rows: 4, dropEvery: 8 },
      medium: { colors: 5, rows: 5, dropEvery: 6 },
      hard: { colors: 6, rows: 6, dropEvery: 5 }
    };
    var cfg = CFG[diff] || CFG.medium;
    var COLORS = ['#E86A5D', '#4ED07C', '#6FB1E8', '#E8B84B', '#B98CFF', '#4ED7C9'];
    var COLORS_USE = COLORS.slice(0, cfg.colors);
    var R = 15.5, ROWH = R * 2 * 0.87;
    var COLS = 10;
    var SHOOT_Y = H - 30;
    var LIMIT_Y = SHOOT_Y - 34;

    var grid = [], ball = null, next = null, aimAngle = -Math.PI / 2, over = false;
    var score = 0, shots = 0, raf = null, lastT = 0, pops = [], aiming = false, aimStart = null;

    root.innerHTML = '<div class="bb-wrap"><canvas id="bbc" class="bb-canvas"></canvas></div>';
    var cv = root.querySelector('#bbc');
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
      var fh = (foot ? foot.offsetHeight : 56) + 30;
      var top = cv.getBoundingClientRect().top;
      var maxW = cv.parentNode.clientWidth || W;
      var avail = Math.max(240, window.innerHeight - top - fh);
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
      var guard = 0;
      while (guard < 4) {
        var f2 = document.querySelector('.gfoot');
        var ov = f2 ? f2.getBoundingClientRect().bottom - (window.innerHeight - 2) : 0;
        if (ov <= 0 || h <= 240) { break; }
        h -= Math.ceil(ov);
        cv.style.height = Math.round(h) + 'px';
        cv.style.width = Math.round(h * (W / H)) + 'px';
        guard++;
      }
      applySize();
    }

    function pickColor() { return COLORS_USE[Math.floor(Math.random() * COLORS_USE.length)]; }

    function cellX(r, c) { return R + c * R * 2 + (r % 2 ? R : 0); }
    function cellY(r) { return R + r * ROWH; }
    function cellCount(r) { return COLS; }

    function initGrid() {
      grid = [];
      var r, c;
      for (r = 0; r < cfg.rows; r++) {
        var row = [];
        for (c = 0; c < cellCount(r); c++) { row.push(pickColor()); }
        grid.push(row);
      }
      ball = null; score = 0; shots = 0; over = false;
      next = pickColor();
    }

    function neighbours(r, c) {
      var odd = r % 2, out = [];
      var dirs = odd
        ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
        : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
      var i;
      for (i = 0; i < dirs.length; i++) {
        var rr = r + dirs[i][0], cc = c + dirs[i][1];
        if (rr < 0 || rr >= grid.length) { continue; }
        if (cc < 0 || cc >= grid[rr].length) { continue; }
        out.push([rr, cc]);
      }
      return out;
    }

    function bubbleAt(r, c) {
      if (r < 0 || r >= grid.length) { return null; }
      if (c < 0 || c >= grid[r].length) { return null; }
      return grid[r][c];
    }

    function countBubbles() {
      var r, c, n = 0;
      for (r = 0; r < grid.length; r++) {
        for (c = 0; c < grid[r].length; c++) { if (grid[r][c]) { n++; } }
      }
      return n;
    }

    function lowestY() {
      var r, c, best = 0;
      for (r = 0; r < grid.length; r++) {
        for (c = 0; c < grid[r].length; c++) {
          if (grid[r][c] && cellY(r) > best) { best = cellY(r); }
        }
      }
      return best;
    }

    function status() {
      if (over) { return; }
      var until = cfg.dropEvery - (shots % cfg.dropEvery);
      api.status(UI.t('bb_score') + ' ' + score + '  ·  ' + UI.t('bb_left') + ' ' + countBubbles() +
        '  ·  ' + UI.t('bb_drop') + ' ' + until);
    }

    function group(r, c, color) {
      var seen = {}, stack = [[r, c]], out = [];
      while (stack.length) {
        var cur = stack.pop();
        var key = cur[0] + ':' + cur[1];
        if (seen[key]) { continue; }
        seen[key] = 1;
        if (bubbleAt(cur[0], cur[1]) !== color) { continue; }
        out.push(cur);
        var nb = neighbours(cur[0], cur[1]), i;
        for (i = 0; i < nb.length; i++) { stack.push(nb[i]); }
      }
      return out;
    }

    /* anything no longer hanging from the top row falls away */
    function dropFloating() {
      var seen = {}, stack = [], c, r;
      for (c = 0; c < (grid[0] ? grid[0].length : 0); c++) {
        if (grid[0][c]) { stack.push([0, c]); }
      }
      while (stack.length) {
        var cur = stack.pop();
        var key = cur[0] + ':' + cur[1];
        if (seen[key]) { continue; }
        if (!bubbleAt(cur[0], cur[1])) { continue; }
        seen[key] = 1;
        var nb = neighbours(cur[0], cur[1]), i;
        for (i = 0; i < nb.length; i++) { stack.push(nb[i]); }
      }
      var fallen = 0;
      for (r = 0; r < grid.length; r++) {
        for (c = 0; c < grid[r].length; c++) {
          if (grid[r][c] && !seen[r + ':' + c]) { grid[r][c] = null; fallen++; }
        }
      }
      return fallen;
    }

    function trimEmptyRows() {
      var r = grid.length - 1;
      while (r >= 0) {
        var any = false, c;
        for (c = 0; c < grid[r].length; c++) { if (grid[r][c]) { any = true; break; } }
        if (any) { break; }
        grid.pop();
        r--;
      }
    }

    function addRow() {
      var top = [], c;
      for (c = 0; c < COLS; c++) { top.push(pickColor()); }
      grid.unshift(top);
    }

    function ensureRow(r) {
      while (grid.length <= r) {
        var row = [], c;
        for (c = 0; c < COLS; c++) { row.push(null); }
        grid.push(row);
      }
    }

    function nearestBubble(x, y) {
      var best = null, bestD = 1e9, r, c;
      for (r = 0; r < grid.length; r++) {
        for (c = 0; c < grid[r].length; c++) {
          if (!grid[r][c]) { continue; }
          var dx = cellX(r, c) - x, dy = cellY(r) - y;
          var d = dx * dx + dy * dy;
          if (d < bestD) { bestD = d; best = [r, c]; }
        }
      }
      return best;
    }

    /* snap next to the bubble the shot touched, preferring a cell at or above it so the
       stack grows upwards like it should, and only falling back to the row below */
    function snapCell(hitR, hitC, x, y) {
      var cands = neighbours(hitR, hitC), pool = [], i;
      for (i = 0; i < cands.length; i++) {
        var rr = cands[i][0], cc = cands[i][1];
        if (rr < 0 || cc < 0 || cc >= COLS) { continue; }
        ensureRow(rr);
        if (grid[rr][cc]) { continue; }
        pool.push([rr, cc]);
      }
      var up = [], k;
      for (k = 0; k < pool.length; k++) { if (pool[k][0] <= hitR) { up.push(pool[k]); } }
      if (up.length) { pool = up; }
      var best = null, bestD = 1e9;
      for (i = 0; i < pool.length; i++) {
        var dx = cellX(pool[i][0], pool[i][1]) - x, dy = cellY(pool[i][0]) - y;
        var d = dx * dx + dy * dy;
        if (d < bestD) { bestD = d; best = pool[i]; }
      }
      return best;
    }

    function placeBall(bx, by) {
      var color = ball.color;
      ball = null;
      var hit = nearestBubble(bx, by);
      var target = null;
      if (hit) { target = snapCell(hit[0], hit[1], bx, by); }
      if (!target) {
        var r = Math.round((by - R) / ROWH);
        if (r < 0) { r = 0; }
        var c = Math.round((bx - R - (r % 2 ? R : 0)) / (R * 2));
        if (c < 0) { c = 0; }
        if (c >= COLS) { c = COLS - 1; }
        ensureRow(r);
        if (grid[r][c]) {
          var rr, found = null;
          for (rr = 0; rr < grid.length && !found; rr++) {
            var cc;
            for (cc = 0; cc < COLS; cc++) { if (!grid[rr][cc]) { found = [rr, cc]; break; } }
          }
          target = found || [r, c];
        } else {
          target = [r, c];
        }
      }
      var tr = target[0], tc = target[1];
      window.__bbLast = { hit: hit, target: [tr, tc], ballAt: [Math.round(bx), Math.round(by)] };
      ensureRow(tr);
      grid[tr][tc] = color;
      settle(tr, tc, color);
    }

    function settle(r, c, color) {
      var g = group(r, c, color);
      var popped = 0;
      if (g.length >= 3) {
        var i;
        for (i = 0; i < g.length; i++) {
          if (grid[g[i][0]] && grid[g[i][0]][g[i][1]] === color) { grid[g[i][0]][g[i][1]] = null; }
        }
        popped = g.length;
        score += popped * 10;
        UI.beep('score');
      } else {
        UI.beep('tap');
      }
      var fallen = dropFloating();
      if (fallen) { score += fallen * 20; }
      trimEmptyRows();
      shots++;
      if (shots % cfg.dropEvery === 0 && countBubbles() > 0) { addRow(); }
      if (countBubbles() === 0) { win(); return; }
      if (lowestY() + R > LIMIT_Y) { lose(); return; }
      status();
    }


    function stepBall() {
      if (!ball) { return; }
      var i;
      for (i = 0; i < 4; i++) {
        ball.x += ball.vx / 4;
        ball.y += ball.vy / 4;
        if (ball.x - R < 0) { ball.x = R; ball.vx = Math.abs(ball.vx); }
        if (ball.x + R > W) { ball.x = W - R; ball.vx = -Math.abs(ball.vx); }
        if (ball.y - R < 0) { placeBall(ball.x, R); return; }
        var r, c;
        for (r = 0; r < grid.length; r++) {
          for (c = 0; c < grid[r].length; c++) {
            if (!grid[r][c]) { continue; }
            var dx = cellX(r, c) - ball.x, dy = cellY(r) - ball.y;
            if (dx * dx + dy * dy < (R * 2 - 3) * (R * 2 - 3)) {
              placeBall(ball.x, ball.y);
              return;
            }
          }
        }
      }
    }

    function shoot(angle) {
      if (over || ball) { return; }
      var speed = 9.2;
      ball = { x: W / 2, y: SHOOT_Y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, color: next };
      next = pickColor();
      UI.beep('tap');
      if (!raf) { lastT = 0; raf = window.requestAnimationFrame(loop); }
    }

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      if (dt > 0) { stepBall(); }
      draw();
      if (ball || !over) { raf = window.requestAnimationFrame(loop); }
    }

    function win() {
      over = true;
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('bb_score') + ' ' + score, 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('bb_score') + ' ' + score });
    }

    function lose() {
      over = true;
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('bb_score') + ' ' + score, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('bb_score') + ' ' + score });
    }

    function drawBubble(x, y, color, r) {
      var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.2, x, y, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.25, color);
      g.addColorStop(1, color);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    function draw() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B1626');
      g.addColorStop(1, '#122A3A');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* water line the player must keep the bay above */
      ctx.strokeStyle = 'rgba(240,123,123,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(0, LIMIT_Y); ctx.lineTo(W, LIMIT_Y); ctx.stroke();
      ctx.setLineDash([]);
      var r, c;
      for (r = 0; r < grid.length; r++) {
        for (c = 0; c < grid[r].length; c++) {
          if (grid[r][c]) { drawBubble(cellX(r, c), cellY(r), grid[r][c], R - 1); }
        }
      }
      /* launcher and the ball waiting in it */
      ctx.fillStyle = '#1B2A3C';
      ctx.beginPath(); ctx.arc(W / 2, SHOOT_Y, R + 8, 0, Math.PI * 2); ctx.fill();
      if (next) { drawBubble(W / 2, SHOOT_Y, next, R - 1); }
      if (ball) { drawBubble(ball.x, ball.y, ball.color, R - 1); }
      /* aim guide, straight then off the wall once */
      if (!ball && !over) {
        var ax = Math.cos(aimAngle), ay = Math.sin(aimAngle);
        var px = W / 2, py = SHOOT_Y, left = 420, bounced = false;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 7]);
        ctx.beginPath(); ctx.moveTo(px, py);
        var guard = 0;
        while (left > 0 && guard++ < 3) {
          var tx = 1e9;
          if (ax > 0.001) { tx = (W - R - px) / ax; }
          else if (ax < -0.001) { tx = (R - px) / ax; }
          var ty = ay < -0.001 ? (R - py) / ay : 1e9;
          var tstep = Math.min(tx, ty, left);
          px += ax * tstep; py += ay * tstep; left -= tstep;
          ctx.lineTo(px, py);
          if (tstep === tx && !bounced) { ax = -ax; bounced = true; }
          else { break; }
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    function angleFrom(x, y) {
      var dx = x - W / 2, dy = y - SHOOT_Y;
      var a = Math.atan2(dy, dx);
      if (a > -0.22) { a = -0.22; }
      if (a < -Math.PI + 0.22) { a = -Math.PI + 0.22; }
      return a;
    }

    function evPos(ev) {
      var rect = cv.getBoundingClientRect();
      var t = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
      var scaleX = W / rect.width, scaleY = H / rect.height;
      return { x: (t.clientX - rect.left) * scaleX, y: (t.clientY - rect.top) * scaleY };
    }

    function onDown(ev) {
      if (over) { return; }
      ev.preventDefault();
      var p = evPos(ev);
      aiming = true; aimStart = p;
      aimAngle = angleFrom(p.x, p.y);
      draw();
    }
    function onMove(ev) {
      if (!aiming || over) { return; }
      ev.preventDefault();
      var p = evPos(ev);
      aimAngle = angleFrom(p.x, p.y);
      draw();
    }
    function onUp(ev) {
      if (!aiming || over) { return; }
      ev.preventDefault();
      aiming = false;
      shoot(aimAngle);
    }

    cv.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    cv.addEventListener('touchstart', onDown, { passive: false });
    cv.addEventListener('touchmove', onMove, { passive: false });
    cv.addEventListener('touchend', onUp, { passive: false });

    window.__bbState = function () {
      return { grid: grid.map(function (row) { return row.slice(0); }), score: score, shots: shots, over: over,
        ball: !!ball, next: next, lowest: Math.round(lowestY()), limit: LIMIT_Y };
    };
    window.__bbShoot = function (angle) { shoot(angle); };
    window.__bbColors = function () { return COLORS_USE.slice(0); };
    window.__bbClear = function () {
      var r, c;
      for (r = 0; r < grid.length; r++) { for (c = 0; c < grid[r].length; c++) { grid[r][c] = null; } }
      draw();
    };
    window.__bbNext = function (col) { next = col; draw(); };
    window.__bbSet = function (r, c, col) {
      while (grid.length <= r) { grid.push([]); }
      while (grid[r].length <= c) { grid[r].push(null); }
      grid[r][c] = col;
    };

    initGrid();
    status();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    draw();

    return {
      hint: function () { UI.toast(UI.t('bb_hint')); },
      destroy: function () { over = true; if (raf) { window.cancelAnimationFrame(raf); } }
    };
  }
};
