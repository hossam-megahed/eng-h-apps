/* Brick Breaker (كاسر الطوب): canvas breakout, 8 hand-built levels, power-ups, 3 lives. ES5 only.
   Own code, own art, no third-party library. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.breaker = {
  start: function (root, opts, api) {
    var W = 340, H = 470;
    var diff = (opts && opts.diff) || 'medium';
    var COLS = 8;
    var L = 6, R = W - 6;
    var BRICK_TOP = 30, GAP = 2, BH = 14;
    var PAD_H = 9, PAD_Y_OFF = 30;

    var LIVES = diff === 'easy' ? 5 : (diff === 'hard' ? 2 : 3);
    var BASE_SPEED = diff === 'easy' ? 3.1 : (diff === 'hard' ? 4.6 : 3.9);
    var MAX_SPEED = diff === 'easy' ? 6.0 : (diff === 'hard' ? 8.2 : 7.2);

    /* level layouts: '.' empty, 1/2/3 = brick strength */
    var LEVELS = [
      ['11111111', '11111111', '11111111'],
      ['..1111..', '.111111.', '11111111', '11111111'],
      ['1.1.1.1.', '.1.1.1.1', '1.1.1.1.', '.1.1.1.1'],
      ['11111111', '1......1', '1......1', '11111111', '..1111..'],
      ['22222222', '11111111', '22222222'],
      ['...11...', '..1111..', '.111111.', '11111111', '.111111.', '..1111..', '...11...'],
      ['22222222', '2......2', '2.3333.2', '2.3..3.2', '2.3333.2', '2......2', '22222222'],
      ['31313131', '12121212', '31313131', '12121212', '31313131']
    ];

    var bricks = [], balls = [], drops = [], parts = [];
    var pad = { x: W / 2, w: 62, y: 0, target: W / 2, flash: 0, wide: 0 };
    var level = 0, score = 0, lives = LIVES, best = 0;
    var state = 'ready';      /* ready | play | clear | over */
    var speed = BASE_SPEED, slowUntil = 0, frame = 0;
    var over = false, dead = false, lastT = 0, raf = null, clearT = 0;

    root.innerHTML = '<div class="br-wrap">' +
      '<div class="br-hud">' +
      '<span class="br-tag"><span>' + UI.esc(UI.t('br_level')) + '</span> <b id="brlv" dir="ltr">1</b></span>' +
      '<span class="br-tag"><span>' + UI.esc(UI.t('br_score')) + '</span> <b id="brsc" dir="ltr">0</b></span>' +
      '<span class="br-lives" id="brlv2" dir="ltr"></span>' +
      '</div>' +
      '<canvas id="brc" class="br-canvas"></canvas>' +
      '</div>';

    var cv = root.querySelector('#brc');
    var ctx = cv.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = '100%';
    cv.style.height = 'auto';

    function applySize() {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      L = 6; R = W - 6;
      pad.y = H - PAD_Y_OFF;
    }
    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 34;
      var scale = (cv.clientWidth || W) / W;
      var top = cv.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh;
      var want = Math.round(Math.max(330, Math.min(600, avail / scale)));
      if (want !== H) { H = want; applySize(); }
      var guard = 0;
      while (guard < 5) {
        var f = document.querySelector('.gfoot');
        if (!f) { break; }
        var ov = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (ov <= 0 || H <= 330) { break; }
        H = Math.max(330, H - Math.ceil(ov / scale) - 3);
        applySize();
        guard++;
      }
    }

    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

    function brickW() { return (R - L - GAP * (COLS - 1)) / COLS; }

    function loadLevel(n) {
      var rows = LEVELS[n % LEVELS.length], i, j, ch, bw = brickW(), x, y;
      bricks = [];
      drops = [];
      parts = [];
      for (i = 0; i < rows.length; i++) {
        for (j = 0; j < COLS; j++) {
          ch = rows[i].charAt(j);
          if (ch === '.') { continue; }
          x = L + j * (bw + GAP);
          y = BRICK_TOP + i * (BH + GAP);
          bricks.push({ x: x, y: y, w: bw, h: BH, hp: parseInt(ch, 10), max: parseInt(ch, 10), alive: true, hit: 0 });
        }
      }
      state = 'ready';
      pad.w = 62;
      pad.x = W / 2;
      pad.target = W / 2;
      pad.wide = 0;
      slowUntil = 0;
      balls = [{ x: W / 2, y: pad.y - 12, vx: 0, vy: 0, r: 4.7, stuck: true, trail: [] }];
      speed = Math.min(MAX_SPEED, BASE_SPEED + n * 0.14);
      updateHud();
    }

    function updateHud() {
      var a = root.querySelector('#brlv'), b = root.querySelector('#brsc'), c = root.querySelector('#brlv2');
      if (a) { a.textContent = String(level + 1); }
      if (b) { b.textContent = String(score); }
      if (c) {
        var s = '', i;
        for (i = 0; i < LIVES; i++) { s += '<i class="br-heart' + (i < lives ? '' : ' br-heart-off') + '"></i>'; }
        c.innerHTML = s;
      }
      /* the numbers live in the HUD row, so the status line carries the instruction */
      var txt = state === 'ready' ? UI.t('br_tap') : UI.t('br_move');
      api.status(txt, '');
    }

    function resetBall() {
      balls = [{ x: pad.x, y: pad.y - 12, vx: 0, vy: 0, r: 4.7, stuck: true, trail: [] }];
      state = 'ready';
      updateHud();
    }

    function launch() {
      var i, b;
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (b.stuck) {
          b.stuck = false;
          var a = (Math.random() - 0.5) * 0.7;
          b.vx = Math.sin(a) * speed;
          b.vy = -Math.cos(a) * speed;
        }
      }
      if (state === 'ready') { state = 'play'; updateHud(); }
    }

    function addScore(n) { score += n; if (score > best) { best = score; } updateHud(); }

    function spawnDrop(x, y) {
      var r = Math.random();
      if (r > 0.17) { return; }
      var kind = r < 0.06 ? 'w' : (r < 0.12 ? 'b' : 's');
      drops.push({ x: x, y: y, vy: 1.5, kind: kind, t: 0 });
    }

    function burst(x, y, color, n) {
      var i;
      for (i = 0; i < n; i++) {
        parts.push({
          x: x, y: y, vx: (Math.random() - 0.5) * 3.4, vy: (Math.random() - 0.5) * 3.4 - 0.6,
          life: 22 + Math.random() * 12, color: color, r: 1.6 + Math.random() * 1.8
        });
      }
    }

    function brickColor(hp) {
      if (hp >= 3) { return '#E8B84B'; }
      if (hp === 2) { return '#4ED07C'; }
      return '#4EA0F5'; }

    function hitBrick(bi, b, nx, ny) {
      var br = bricks[bi], col;
      br.hp--;
      br.hit = 8;
      if (br.hp <= 0) {
        br.alive = false;
        addScore(10 * br.max);
        burst(br.x + br.w / 2, br.y + br.h / 2, brickColor(br.max), 7);
        spawnDrop(br.x + br.w / 2, br.y + br.h / 2);
        UI.beep('pin');
        UI.vibrate(6);
        if (Math.random() < 0.25) { speed = Math.min(MAX_SPEED, speed + 0.06); }
      } else {
        col = brickColor(br.hp);
        burst(b.x, b.y, col, 3);
        UI.beep('tap');
      }
      if (nx !== 0) { b.vx = Math.abs(b.vx) * (nx > 0 ? 1 : -1); }
      if (ny !== 0) { b.vy = Math.abs(b.vy) * (ny > 0 ? 1 : -1); }
      /* keep the ball clear of the brick it just hit */
      b.x += nx * 1.2;
      b.y += ny * 1.2;
      checkLevelClear();
    }

    function checkLevelClear() {
      var i;
      for (i = 0; i < bricks.length; i++) { if (bricks[i].alive) { return; } }
      if (state === 'over') { return; }
      state = 'clear';
      clearT = 46;
      api.status(UI.t('br_clear'), 'status-win');
      UI.beep('score');
      UI.vibrate(20);
    }

    function loseLife() {
      lives--;
      pad.wide = 0;
      pad.w = 62;
      slowUntil = 0;
      updateHud();
      UI.beep('lose');
      UI.vibrate(30);
      if (lives <= 0) {
        state = 'over';
        over = true;
        api.finish({
          outcome: 'lose',
          title: UI.t('br_over'),
          sub: UI.t('br_level') + ' ' + (level + 1) + '  ·  ' + UI.t('br_score') + ' ' + score
        });
        return;
      }
      resetBall();
    }

    function nextLevel() {
      level++;
      if (level >= LEVELS.length) {
        state = 'over';
        over = true;
        UI.beep('win');
        api.finish({
          outcome: 'win',
          title: UI.t('br_won'),
          sub: UI.t('br_score') + ' ' + score + '  ·  ' + UI.t('br_lives') + ' ' + lives
        });
        return;
      }
      loadLevel(level);
    }

    function step() {
      var i, j, b, sp, k;
      frame++;
      if (state === 'clear') {
        clearT--;
        if (clearT <= 0) { nextLevel(); }
        return;
      }
      /* paddle easing */
      pad.x += (pad.target - pad.x) * 0.35;
      pad.x = clamp(pad.x, L + pad.w / 2, R - pad.w / 2);
      if (pad.flash > 0) { pad.flash--; }
      if (pad.wide > 0) {
        pad.wide--;
        if (pad.wide === 0) { pad.w = 62; }
      }

      /* the slow power-up keeps every ball at a lower speed until it runs out */
      var tgt = slowUntil > frame ? speed * 0.62 : speed;
      for (i = 0; i < balls.length; i++) {
        b = balls[i];
        if (b.stuck) { continue; }
        var cs = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (cs > 0.2 && Math.abs(cs - tgt) > 0.35) {
          b.vx = b.vx / cs * tgt;
          b.vy = b.vy / cs * tgt;
        }
      }
      for (i = balls.length - 1; i >= 0; i--) {
        b = balls[i];
        if (b.stuck) {
          b.x = pad.x;
          b.y = pad.y - 12;
          continue;
        }
        sp = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        if (sp < 0.2) { b.vx = 0; b.vy = -speed; }
        for (k = 0; k < 3; k++) {
          b.x += b.vx / 3;
          b.y += b.vy / 3;
          /* walls */
          if (b.x - b.r < L) { b.x = L + b.r; b.vx = Math.abs(b.vx); UI.beep('cushion'); }
          if (b.x + b.r > R) { b.x = R - b.r; b.vx = -Math.abs(b.vx); UI.beep('cushion'); }
          if (b.y - b.r < 6) { b.y = 6 + b.r; b.vy = Math.abs(b.vy); UI.beep('cushion'); }
          /* paddle */
          if (b.vy > 0 && b.y + b.r >= pad.y && b.y - b.r <= pad.y + PAD_H &&
              b.x >= pad.x - pad.w / 2 - b.r && b.x <= pad.x + pad.w / 2 + b.r) {
            var off = clamp((b.x - pad.x) / (pad.w / 2), -1, 1);
            var ang = off * 1.05;
            b.vx = Math.sin(ang) * speed;
            b.vy = -Math.cos(ang) * speed;
            b.y = pad.y - b.r - 0.6;
            pad.flash = 6;
            UI.beep('flip');
          }
          /* bricks */
          for (j = 0; j < bricks.length; j++) {
            var br = bricks[j];
            if (!br.alive) { continue; }
            if (b.x + b.r < br.x || b.x - b.r > br.x + br.w || b.y + b.r < br.y || b.y - b.r > br.y + br.h) { continue; }
            /* least-penetration axis decides the bounce */
            var penL = (b.x + b.r) - br.x;
            var penR = (br.x + br.w) - (b.x - b.r);
            var penT = (b.y + b.r) - br.y;
            var penB = (br.y + br.h) - (b.y - b.r);
            var m = Math.min(Math.min(penL, penR), Math.min(penT, penB));
            if (m === penT) { hitBrick(j, b, 0, -1); }
            else if (m === penB) { hitBrick(j, b, 0, 1); }
            else if (m === penL) { hitBrick(j, b, -1, 0); }
            else { hitBrick(j, b, 1, 0); }
            if (state !== 'play') { break; }
          }
          if (state !== 'play') { break; }
          /* floor */
          if (b.y - b.r > H) { balls.splice(i, 1); break; }
        }
        if (b.trail) {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 6) { b.trail.shift(); }
        }
      }
      /* power-up drops */
      for (i = drops.length - 1; i >= 0; i--) {
        var d = drops[i];
        d.y += d.vy;
        d.t++;
        if (d.y > pad.y - 8 && d.y < pad.y + PAD_H + 6 && Math.abs(d.x - pad.x) < pad.w / 2 + 9) {
          if (d.kind === 'w') { pad.w = 94; pad.wide = 620; UI.beep('coin'); }
          else if (d.kind === 'b') {
            var src = balls[0] || { x: pad.x, y: pad.y - 12 };
            balls.push({ x: src.x + 8, y: src.y, vx: (Math.random() - 0.5) * 2, vy: -speed, r: 4.7, stuck: false, trail: [] });
            balls.push({ x: src.x - 8, y: src.y, vx: (Math.random() - 0.5) * 2, vy: -speed * 0.9, r: 4.7, stuck: false, trail: [] });
            UI.beep('coin');
          } else { slowUntil = frame + 400; UI.beep('coin'); }
          burst(d.x, d.y, '#E8B84B', 6);
          drops.splice(i, 1);
          continue;
        }
        if (d.y > H + 10) { drops.splice(i, 1); }
      }
      /* particles */
      for (i = parts.length - 1; i >= 0; i--) {
        var pt = parts[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.13;
        pt.life--;
        if (pt.life <= 0) { parts.splice(i, 1); }
      }
      if (!balls.length && state === 'play') { loseLife(); }
    }

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    function draw() {
      var i, j, g;
      g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B1A2E');
      g.addColorStop(1, '#061020');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      /* faint starfield */
      ctx.fillStyle = 'rgba(120,170,230,.10)';
      for (i = 0; i < 34; i++) {
        var sx = (i * 97 + 13) % W, sy = (i * 151 + 27) % (H - 40);
        ctx.fillRect(sx, sy, 1.6, 1.6);
      }

      /* side rails */
      ctx.fillStyle = 'rgba(126,180,240,.10)';
      ctx.fillRect(0, 0, L, H);
      ctx.fillRect(R, 0, W - R, H);
      ctx.strokeStyle = 'rgba(126,180,240,.32)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(L, 4); ctx.lineTo(L, H - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(R, 4); ctx.lineTo(R, H - 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(L, 5); ctx.lineTo(R, 5); ctx.stroke();

      /* bricks */
      for (i = 0; i < bricks.length; i++) {
        var br = bricks[i];
        if (!br.alive) { continue; }
        var col = brickColor(br.hp);
        ctx.fillStyle = col;
        ctx.globalAlpha = br.hit > 0 ? 1 : 0.92;
        roundRect(br.x, br.y, br.w, br.h, 3);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,.28)';
        roundRect(br.x + 1.5, br.y + 1.5, br.w - 3, br.h * 0.32, 2);
        ctx.fill();
        if (br.hp > 1) {
          ctx.fillStyle = 'rgba(0,0,0,.35)';
          ctx.beginPath();
          ctx.arc(br.x + br.w - 6, br.y + br.h / 2, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
        if (br.hit > 0) { br.hit--; }
      }

      /* power-up drops */
      for (i = 0; i < drops.length; i++) {
        var d = drops[i];
        var dc = d.kind === 'w' ? '#4EA0F5' : (d.kind === 'b' ? '#4ED07C' : '#B98CFF');
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.fillStyle = dc;
        ctx.shadowColor = dc;
        ctx.shadowBlur = 10;
        roundRect(-8, -7, 16, 14, 4);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,.96)';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(d.kind === 'w' ? '\u2194' : (d.kind === 'b' ? '+' : '\u2193'), d.x, d.y + 0.5);
      }

      /* paddle */
      var pw = pad.w, px = pad.x - pw / 2;
      g = ctx.createLinearGradient(0, pad.y, 0, pad.y + PAD_H);
      g.addColorStop(0, pad.flash > 0 ? '#FFF3CF' : '#7FC0FF');
      g.addColorStop(1, pad.flash > 0 ? '#E8B84B' : '#2F6FD0');
      ctx.fillStyle = g;
      roundRect(px, pad.y, pw, PAD_H, 4.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      roundRect(px + 3, pad.y + 1.6, pw - 6, 2.2, 1.2);
      ctx.fill();

      /* balls */
      for (i = 0; i < balls.length; i++) {
        var b = balls[i], k;
        if (b.trail) {
          for (k = 0; k < b.trail.length; k++) {
            var t = b.trail[k];
            ctx.globalAlpha = 0.05 + 0.10 * (k / b.trail.length);
            ctx.fillStyle = '#BFE0FF';
            ctx.beginPath();
            ctx.arc(t.x, t.y, b.r * (0.5 + 0.5 * k / b.trail.length), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#F4F9FF';
        ctx.shadowColor = 'rgba(150,210,255,.85)';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      /* particles */
      for (i = 0; i < parts.length; i++) {
        var p2 = parts[i];
        ctx.globalAlpha = Math.max(0, p2.life / 34);
        ctx.fillStyle = p2.color;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, p2.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      /* overlays */
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (state === 'ready') {
        ctx.fillStyle = 'rgba(6,16,30,.45)';
        ctx.fillRect(L, H / 2 - 34, R - L, 68);
        ctx.fillStyle = '#EAF0FA';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText(UI.t('br_tap'), W / 2, H / 2 - 6);
        ctx.fillStyle = '#8FB2D8';
        ctx.font = '11px sans-serif';
        ctx.fillText(UI.t('br_tap2'), W / 2, H / 2 + 15);
      } else if (state === 'clear') {
        ctx.fillStyle = 'rgba(6,16,30,.55)';
        ctx.fillRect(L, H / 2 - 34, R - L, 68);
        ctx.fillStyle = '#4ED07C';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(UI.t('br_clear'), W / 2, H / 2 - 6);
        ctx.fillStyle = '#8FB2D8';
        ctx.font = '11px sans-serif';
        ctx.fillText(UI.t('br_next'), W / 2, H / 2 + 16);
      }
      if (slowUntil > frame) {
        ctx.fillStyle = 'rgba(185,140,255,.75)';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(UI.t('br_slow'), R - 6, 16);
      }
    }

    function loop(ts) {
      if (dead) { return; }
      if (over) { draw(); return; }
      var dt = lastT ? Math.min(2.2, (ts - lastT) / 16.67) : 1;
      lastT = ts;
      var n = Math.max(1, Math.round(dt)), k;
      for (k = 0; k < n; k++) {
        if (state === 'clear') { step(); }
        else if (state === 'play' || state === 'ready') { step(); }
        if (over) { break; }
      }
      draw();
      raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);
    }

    function pointerTo(ev) {
      ev.preventDefault();
      var r = cv.getBoundingClientRect();
      var cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
      pad.target = (cx - r.left) * (W / r.width);
    }
    function tap(ev) {
      if (over) { return; }
      ev.preventDefault();
      if (state === 'ready') { launch(); }
    }
    cv.addEventListener('touchstart', function (ev) { pointerTo(ev); tap(ev); }, false);
    cv.addEventListener('touchmove', pointerTo, false);
    cv.addEventListener('mousedown', function (ev) { pointerTo(ev); cv.onmousemove = pointerTo; tap(ev); }, false);
    window.addEventListener('mouseup', onUp, false);
    function onUp() { cv.onmousemove = null; }

    var keys = {};
    function onKey(ev) {
      var k = ev.key;
      keys[k] = true;
      if (k === ' ' || k === 'Spacebar' || k === 'Enter') { if (state === 'ready') { launch(); ev.preventDefault(); } }
    }
    function onKeyUp(ev) { keys[ev.key] = false; }
    window.addEventListener('keydown', onKey, false);
    window.addEventListener('keyup', onKeyUp, false);
    var keyTimer = window.setInterval(function () {
      if (dead) { return; }
      if (keys.ArrowLeft || keys.a || keys.A) { pad.target -= 11; }
      if (keys.ArrowRight || keys.d || keys.D) { pad.target += 11; }
      pad.target = clamp(pad.target, L + pad.w / 2, R - pad.w / 2);
    }, 16);

    level = 0;
    loadLevel(0);
    fitCanvas();
    draw();
    fitCanvas();
    draw();
    raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);

    return {
      hint: function () {
        if (state === 'ready') { launch(); UI.toast(UI.t('br_tap')); return; }
        UI.toast(UI.t('br_hint'));
      },
      destroy: function () {
        dead = true;
        over = true;
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        if (keyTimer) { window.clearInterval(keyTimer); }
        window.removeEventListener('keydown', onKey, false);
        window.removeEventListener('keyup', onKeyUp, false);
        window.removeEventListener('mouseup', onUp, false);
        cv.onmousemove = null;
      }
    };
  }
};
