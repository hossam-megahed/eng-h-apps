/* Bowling: real 10-frame scoring, ball physics with hook, sliding pins that
   knock each other over. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bowling = {
  start: function (root, opts, api) {
    var W = 340, H = 470;
    var dpr = Math.min(2, window.devicePixelRatio || 1);

    var LANE_L = 58, LANE_R = W - 58, GUT = 18;
    var DECK_Y = 52, ROW = 17, SP = 17;
    var PR = 6.6, BR = 10.4;
    var MASS_PIN = 1, MASS_BALL = 5.2;

    var pins = [], ball = { x: W / 2, y: H - 40, vx: 0, vy: 0, rot: 0, live: false, gutter: false };
    var state = 'aim';              /* aim | rolling | settling | done */
    var frame = 1, ballInFrame = 1, standingAtStart = 10;
    var rolls = [], settleT = 0, knockedThisRoll = 0, msg = '', msgT = 0;
    var drag = null, aimPow = 0, aimAng = 0, aimSpin = 0;
    var raf = null, over = false, lastT = 0, speedNow = 0;

    root.innerHTML = '<div class="bw-wrap">' +
      '<div class="bw-strip" id="bwstrip" dir="ltr"></div>' +
      '<canvas id="bwc" class="bw-canvas"></canvas>' +
      '<div class="muted center mt6" id="bwhint">' + UI.esc(UI.t('bw_hint')) + '</div></div>';
    var cv = root.querySelector('#bwc');
    var stripEl = root.querySelector('#bwstrip');
    cv.style.width = '100%'; cv.style.height = 'auto';
    var ctx = cv.getContext('2d');

    function fitCanvas() {
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 40;
      var top = cv.getBoundingClientRect().top;
      var avail = window.innerHeight - top - fh;
      var scale = (cv.clientWidth || W) / W;
      H = Math.round(Math.max(300, Math.min(560, avail / scale)));
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      ball.y = H - 40;
      ball.x = W / 2;
      var guard = 0;
      while (guard < 4) {
        var f = document.querySelector('.gfoot');
        var ov = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (ov <= 0 || H <= 300) { break; }
        H = Math.max(300, H - Math.ceil(ov / scale) - 3);
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        ball.y = H - 40;
        guard++;
      }
    }

    /* ---------- pins ---------- */
    function layoutPins() {
      var cx = W / 2, i, r;
      pins = [];
      var rows = [
        [0],
        [-0.5, 0.5],
        [-1, 0, 1],
        [-1.5, -0.5, 0.5, 1.5]
      ];
      for (r = 0; r < rows.length; r++) {
        for (i = 0; i < rows[r].length; i++) {
          var x = cx + rows[r][i] * SP;
          var y = DECK_Y + (3 - r) * ROW;
          pins.push({ x0: x, y0: y, x: x, y: y, vx: 0, vy: 0, down: false, wob: 0 });
        }
      }
    }

    function standingCount() {
      var i, n = 0;
      for (i = 0; i < pins.length; i++) { if (!pins[i].down) { n++; } }
      return n;
    }

    /* ---------- scoring ---------- */
    function frameRolls() {
      /* group rolls into frames: [[r1],[r1,r2],[r1,r2],...,[10th up to 3]] */
      var out = [], i = 0, f;
      for (f = 0; f < 9; f++) {
        if (i >= rolls.length) { out.push([]); continue; }
        if (rolls[i] === 10) { out.push([10]); i++; }
        else if (i + 1 < rolls.length) { out.push([rolls[i], rolls[i + 1]]); i += 2; }
        else { out.push([rolls[i]]); i++; }
      }
      out.push(rolls.slice(i, i + 3));
      return out;
    }

    function scoreTotal() {
      var total = 0, i = 0, f;
      for (f = 0; f < 10; f++) {
        if (i >= rolls.length) { break; }
        if (rolls[i] === 10) {
          if (i + 2 < rolls.length) { total += 10 + rolls[i + 1] + rolls[i + 2]; }
          i += 1;
        } else if (i + 1 < rolls.length && rolls[i] + rolls[i + 1] === 10) {
          if (i + 2 < rolls.length) { total += 10 + rolls[i + 2]; }
          i += 2;
        } else if (i + 1 < rolls.length) {
          total += rolls[i] + rolls[i + 1];
          i += 2;
        } else {
          total += rolls[i];
          i += 1;
        }
      }
      return total;
    }

    function renderStrip() {
      var fr = frameRolls(), html = '', i, j;
      for (i = 0; i < 10; i++) {
        var r = fr[i] || [];
        var txt = '';
        for (j = 0; j < r.length; j++) {
          var v = r[j];
          if (i === 9) {
            if (v === 10 && j === 0) { txt += 'X'; }
            else if (j > 0 && r[j - 1] === 10 && v === 10) { txt += 'X'; }
            else if (j === 2 && r[0] === 10 && r[1] !== 10 && r[0] + r[1] === 20) { txt += '/'; }
            else if (j > 0 && r[j - 1] !== 10 && r[j - 1] + v === 10) { txt += '/'; }
            else if (v === 0) { txt += '-'; }
            else { txt += v; }
          } else if (j === 0 && v === 10) { txt += 'X'; }
          else if (j === 1 && r[0] + v === 10) { txt += '/'; }
          else if (v === 0) { txt += '-'; }
          else { txt += v; }
        }
        var cur = (i + 1 === frame) ? ' bw-fcur' : '';
        html += '<div class="bw-f' + cur + '"><span class="bw-fn">' + (i + 1) + '</span>' +
          '<span class="bw-fr">' + (txt || '·') + '</span></div>';
      }
      if (stripEl) { stripEl.innerHTML = html; }
    }

    function updateStatus() {
      renderStrip();
      if (state === 'done') { return; }
      api.status(UI.t('bw_frame') + ' ' + frame + '/10  ·  ' + UI.t('score') + ' ' + scoreTotal() +
        (msg ? '  ·  ' + msg : ''));
    }

    /* ---------- physics ---------- */
    function hitPins(dt) {
      var i, j;
      for (i = 0; i < pins.length; i++) {
        var p = pins[i];
        var dx = p.x - ball.x, dy = p.y - ball.y;
        var d2 = dx * dx + dy * dy, minD = PR + BR;
        if (d2 > minD * minD || d2 === 0) { continue; }
        var d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        var overlap = minD - d;
        p.x += nx * overlap * 0.9;
        p.y += ny * overlap * 0.9;
        var bs = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        var along = ball.vx * nx + ball.vy * ny;
        if (along < 0) { along = -along * 0.2; }
        var imp = (bs * 1.05 + along * 0.5) * (MASS_BALL / (MASS_BALL + MASS_PIN));
        p.vx += nx * imp + (Math.random() - 0.5) * 0.5;
        p.vy += ny * imp + (Math.random() - 0.5) * 0.5;
        p.wob = 1;
        ball.vx -= nx * imp * 0.16;
        ball.vy -= ny * imp * 0.16;
        if (bs > 1.2) { UI.beep('pin'); }
      }
      /* pin against pin */
      for (i = 0; i < pins.length; i++) {
        for (j = i + 1; j < pins.length; j++) {
          var a = pins[i], b = pins[j];
          var ax = b.x - a.x, ay = b.y - a.y;
          var dd = Math.sqrt(ax * ax + ay * ay), lim = PR * 2;
          if (dd >= lim || dd === 0) { continue; }
          var nxx = ax / dd, nyy = ay / dd;
          var push = (lim - dd) / 2;
          a.x -= nxx * push; a.y -= nyy * push;
          b.x += nxx * push; b.y += nyy * push;
          var va = a.vx * nxx + a.vy * nyy;
          var vb = b.vx * nxx + b.vy * nyy;
          var diff = va - vb;
          if (diff <= 0) { continue; }
          var tr = diff * 0.82;
          a.vx -= nxx * tr; a.vy -= nyy * tr;
          b.vx += nxx * tr; b.vy += nyy * tr;
        }
      }
    }

    function stepPhysics() {
      var i;
      /* ball */
      ball.x += ball.vx;
      ball.y += ball.vy;
      ball.rot += Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) * 0.06;
      /* hook: the spin bites harder as the ball reaches the back of the lane */
      if (ball.y > DECK_Y + 30 && !ball.gutter) {
        ball.vx += aimSpin * 0.052;
      }
      ball.vx *= 0.999;
      /* gutters */
      if (ball.x - BR < LANE_L) { ball.gutter = true; }
      if (ball.x + BR > LANE_R) { ball.gutter = true; }
      if (ball.gutter) {
        if (ball.x < LANE_L - 2) { ball.x = LANE_L - 2; ball.vx = 0; }
        if (ball.x > LANE_R + 2) { ball.x = LANE_R + 2; ball.vx = 0; }
      } else {
        hitPins();
      }
      /* pins */
      for (i = 0; i < pins.length; i++) {
        var p = pins[i];
        if (p.vx === 0 && p.vy === 0) { continue; }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.90;
        p.vy *= 0.90;
        if (Math.abs(p.vx) < 0.05) { p.vx = 0; }
        if (Math.abs(p.vy) < 0.05) { p.vy = 0; }
        if (p.wob > 0) { p.wob *= 0.92; if (p.wob < 0.02) { p.wob = 0; } }
        var ddx = p.x - p.x0, ddy = p.y - p.y0;
        if (!p.down && (ddx * ddx + ddy * ddy > 26 || Math.abs(p.vx) + Math.abs(p.vy) > 3.4)) {
          p.down = true;
        }
      }
      /* pin deck walls keep pins from sliding off the world */
      for (i = 0; i < pins.length; i++) {
        var q = pins[i];
        if (q.x < LANE_L - 10) { q.x = LANE_L - 10; q.vx = -q.vx * 0.4; }
        if (q.x > LANE_R + 10) { q.x = LANE_R + 10; q.vx = -q.vx * 0.4; }
        if (q.y < DECK_Y - 24) { q.y = DECK_Y - 24; q.vy = -q.vy * 0.4; }
      }
      speedNow = Math.abs(ball.vx) + Math.abs(ball.vy);
    }

    function allSettled() {
      var i, m = speedNow;
      if (ball.y > DECK_Y - 30 && ball.y < H + 20) { m = Math.max(m, Math.abs(ball.vx) + Math.abs(ball.vy)); }
      for (i = 0; i < pins.length; i++) {
        m = Math.max(m, Math.abs(pins[i].vx) + Math.abs(pins[i].vy));
      }
      return m < 0.22;
    }

    function endRoll() {
      var standingNow = standingCount();
      var knocked = standingAtStart - standingNow;
      if (knocked < 0) { knocked = 0; }
      ball.live = false;
      rolls.push(knocked);

      var tenth = frame === 10;
      var done = false;
      var prev = rolls.length >= 2 ? rolls[rolls.length - 2] : -1;

      if (!tenth) {
        if (ballInFrame === 1) {
          if (knocked === 10) {
            msg = UI.t('bw_strike'); msgT = 70; UI.beep('strike');
            done = true;
          } else {
            ballInFrame = 2;
            msg = knocked === 0 ? UI.t('bw_gutter') : (knocked + ' ' + UI.t('bw_pins'));
            msgT = 50;
            UI.beep(knocked === 0 ? 'reject' : 'tap');
          }
        } else {
          if (prev + knocked === 10 && prev !== 10) {
            msg = UI.t('bw_spare'); msgT = 60; UI.beep('coin');
          } else if (knocked === 0) {
            msg = UI.t('bw_gutter'); msgT = 40; UI.beep('reject');
          } else {
            msg = knocked + ' ' + UI.t('bw_pins'); msgT = 40; UI.beep('tap');
          }
          done = true;
        }
      } else {
        if (ballInFrame === 1) {
          if (knocked === 10) {
            msg = UI.t('bw_strike'); msgT = 70; UI.beep('strike');
            resetPins();
          } else {
            msg = knocked === 0 ? UI.t('bw_gutter') : (knocked + ' ' + UI.t('bw_pins'));
            msgT = 40; UI.beep(knocked === 0 ? 'reject' : 'tap');
          }
          ballInFrame = 2;
        } else if (ballInFrame === 2) {
          if (prev === 10) {
            if (knocked === 10) {
              msg = UI.t('bw_strike'); msgT = 70; UI.beep('strike');
              resetPins();
            } else {
              msg = knocked + ' ' + UI.t('bw_pins'); msgT = 40; UI.beep('tap');
            }
            ballInFrame = 3;
          } else if (prev + knocked === 10) {
            msg = UI.t('bw_spare'); msgT = 60; UI.beep('coin');
            resetPins();
            ballInFrame = 3;
          } else {
            done = true;
          }
        } else {
          if (knocked === 10) { UI.beep('strike'); } else { UI.beep('tap'); }
          done = true;
        }
      }

      updateStatus();
      if (done) {
        if (frame >= 10) { finish(); return; }
        frame++;
        ballInFrame = 1;
        resetPins();
      }
      window.setTimeout(function () {
        if (over) { return; }
        state = 'aim';
        resetBall();
        updateStatus();
      }, 620);
    }

    function resetPins() {
      layoutPins();
    }

    function resetBall() {
      ball.x = W / 2;
      ball.y = H - 40;
      ball.vx = 0; ball.vy = 0;
      ball.live = false;
      ball.gutter = false;
      aimPow = 0; aimAng = 0; aimSpin = 0;
      drag = null;
      speedNow = 0;
    }

    function finish() {
      over = true;
      state = 'done';
      var total = scoreTotal();
      var outcome = total >= 100 ? 'win' : (total >= 70 ? 'draw' : 'lose');
      var title = outcome === 'win' ? UI.t('you_win') : (outcome === 'draw' ? UI.t('draw') : UI.t('you_lose'));
      api.status(title + '  ·  ' + total, outcome === 'win' ? 'status-win' : (outcome === 'lose' ? 'status-lose' : ''));
      api.finish({ outcome: outcome, title: title, sub: UI.t('score') + ': ' + total });
    }

    /* ---------- drawing ---------- */
    function drawLane() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#101826');
      g.addColorStop(1, '#0A1120');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      /* gutters */
      ctx.fillStyle = '#1B2436';
      ctx.fillRect(LANE_L - GUT, 0, GUT, H);
      ctx.fillRect(LANE_R, 0, GUT, H);
      ctx.fillStyle = 'rgba(255,255,255,.05)';
      ctx.fillRect(LANE_L - GUT, 0, 3, H);
      ctx.fillRect(LANE_R + GUT - 3, 0, 3, H);

      /* lane wood */
      var lg = ctx.createLinearGradient(LANE_L, 0, LANE_R, 0);
      lg.addColorStop(0, '#B98A4E');
      lg.addColorStop(0.5, '#D9AA6A');
      lg.addColorStop(1, '#B98A4E');
      ctx.fillStyle = lg;
      ctx.fillRect(LANE_L, 0, LANE_R - LANE_L, H);
      /* boards */
      var i, step = (LANE_R - LANE_L) / 8;
      ctx.strokeStyle = 'rgba(90,60,30,.22)';
      ctx.lineWidth = 1;
      for (i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(LANE_L + i * step, 0);
        ctx.lineTo(LANE_L + i * step, H);
        ctx.stroke();
      }
      /* pin deck */
      ctx.fillStyle = 'rgba(255,255,255,.10)';
      ctx.fillRect(LANE_L, DECK_Y - 26, LANE_R - LANE_L, 26 + 3 * ROW + 26);
      /* arrows */
      ctx.fillStyle = 'rgba(90,60,30,.45)';
      for (i = 0; i < 5; i++) {
        var ax = W / 2 + (i - 2) * 30;
        var ay = H - 140 - Math.abs(i - 2) * 8;
        ctx.beginPath();
        ctx.moveTo(ax, ay - 9);
        ctx.lineTo(ax - 5, ay + 4);
        ctx.lineTo(ax + 5, ay + 4);
        ctx.closePath();
        ctx.fill();
      }
      /* foul line */
      ctx.fillStyle = 'rgba(20,10,4,.55)';
      ctx.fillRect(LANE_L, H - 26, LANE_R - LANE_L, 3);
    }

    function drawPin(p) {
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.down) {
        ctx.rotate((p.x - p.x0) * 0.12);
        ctx.fillStyle = 'rgba(240,244,250,.55)';
        ctx.beginPath();
        ctx.ellipse(0, 0, PR * 1.25, PR * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }
      if (p.wob > 0) { ctx.rotate((p.x - p.x0) * 0.02 * p.wob); }
      var g = ctx.createRadialGradient(-2, -2.5, 1, 0, 0, PR);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, '#D8DFEA');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, PR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,93,93,.95)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, PR * 0.62, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, PR * 0.62, Math.PI + 0.15, Math.PI * 2 - 0.15);
      ctx.stroke();
      ctx.restore();
    }

    function drawBall() {
      ctx.save();
      ctx.translate(ball.x, ball.y);
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.beginPath();
      ctx.ellipse(2, 3, BR, BR * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(ball.rot);
      var g = ctx.createRadialGradient(-BR * 0.35, -BR * 0.4, 1.5, 0, 0, BR);
      g.addColorStop(0, '#7FB0F5');
      g.addColorStop(0.55, '#2F6FD0');
      g.addColorStop(1, '#173C74');
      ctx.beginPath();
      ctx.fillStyle = g;
      ctx.arc(0, 0, BR, 0, Math.PI * 2);
      ctx.fill();
      /* finger holes */
      ctx.fillStyle = 'rgba(8,18,34,.85)';
      var holes = [[-2.6, -3.4, 1.9], [2.4, -3.8, 1.9], [0.2, 0.6, 2.1]];
      var i;
      for (i = 0; i < holes.length; i++) {
        ctx.beginPath();
        ctx.arc(holes[i][0], holes[i][1], holes[i][2], 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawAim() {
      if (state !== 'aim' || aimPow <= 0) { return; }
      /* simulate the path the ball will take */
      var px = ball.x, py = ball.y;
      var sp = 3.6 + aimPow * 4.4;
      var vx = aimAng * sp, vy = -sp;
      var i;
      ctx.strokeStyle = 'rgba(255,255,255,.55)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      for (i = 0; i < 70; i++) {
        px += vx; py += vy;
        if (py > DECK_Y + 30) { vx += aimSpin * 0.052; }
        if (py < DECK_Y - 20 || px < LANE_L || px > LANE_R) { break; }
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      /* power bar beside the lane */
      var bx = LANE_R + 6, bh = 120, by = H - 150;
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(bx, by, 8, bh);
      ctx.fillStyle = aimPow > 0.8 ? '#E85D5D' : '#4ED07C';
      ctx.fillRect(bx, by + bh * (1 - aimPow), 8, bh * aimPow);
    }

    function drawMsg() {
      if (msgT <= 0 || !msg) { return; }
      ctx.font = 'bold 19px sans-serif';
      ctx.textAlign = 'center';
      var w = Math.min(W - 40, ctx.measureText(msg).width + 40);
      ctx.fillStyle = 'rgba(6,12,22,.82)';
      ctx.fillRect(W / 2 - w / 2, H / 2 - 62, w, 40);
      ctx.fillStyle = msg === UI.t('bw_strike') || msg === UI.t('bw_spare') ? '#E8B84B' : '#EAF0FA';
      ctx.fillText(msg, W / 2, H / 2 - 36);
    }

    function draw() {
      drawLane();
      var i;
      for (i = 0; i < pins.length; i++) { drawPin(pins[i]); }
      drawBall();
      drawAim();
      drawMsg();
    }

    function loop(ts) {
      if (over) { return; }
      var dt = lastT ? Math.min(2.5, (ts - lastT) / 16.67) : 1;
      lastT = ts;
      var n = Math.max(1, Math.round(dt)), k;
      if (state === 'rolling') {
        for (k = 0; k < n; k++) { stepPhysics(); }
        if (ball.y < -30 || (ball.y < DECK_Y - 26 && speedNow < 0.4) || allSettled()) {
          settleT++;
          if (settleT > 18 || ball.y < -30) {
            settleT = 0;
            state = 'settling';
            endRoll();
          }
        } else {
          settleT = 0;
        }
      }
      if (msgT > 0) { msgT--; if (msgT === 0) { msg = ''; updateStatus(); } }
      draw();
      raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);
    }

    /* ---------- input ---------- */
    function pt(ev) {
      var r = cv.getBoundingClientRect();
      var t = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
      return { x: (t.clientX - r.left) * (W / r.width), y: (t.clientY - r.top) * (H / r.height) };
    }

    function onDown(ev) {
      if (state !== 'aim' || over) { return; }
      ev.preventDefault();
      var p = pt(ev);
      drag = { x0: p.x, y0: p.y, x: p.x, y: p.y, midX: p.x, steps: 0, dev: 0 };
    }

    function onMove(ev) {
      if (!drag) { return; }
      ev.preventDefault();
      var p = pt(ev);
      drag.x = p.x; drag.y = p.y;
      drag.steps++;
      var chordMid = (drag.x0 + drag.x) / 2;
      drag.dev += (p.x - chordMid);
      var dy = drag.y0 - p.y;
      if (dy > 10) {
        aimPow = Math.max(0.18, Math.min(1, dy / 150));
        aimAng = Math.max(-0.34, Math.min(0.34, (p.x - drag.x0) / dy));
        aimSpin = Math.max(-1, Math.min(1, (drag.dev / Math.max(6, drag.steps)) / 26));
      }
    }

    function onUp(ev) {
      if (!drag) { return; }
      ev.preventDefault();
      drag = null;
      if (aimPow <= 0) { return; }
      throwBall();
    }

    function throwBall() {
      standingAtStart = standingCount();
      var sp = 3.6 + aimPow * 4.4;
      ball.vx = aimAng * sp;
      ball.vy = -sp;
      ball.live = true;
      ball.gutter = false;
      state = 'rolling';
      settleT = 0;
      speedNow = sp;
      UI.beep('roll');
      UI.vibrate(14);
      updateStatus();
    }

    cv.addEventListener('touchstart', onDown, false);
    cv.addEventListener('touchmove', onMove, false);
    cv.addEventListener('touchend', onUp, false);
    cv.addEventListener('mousedown', function (ev) { onDown(ev); cv.onmousemove = onMove; }, false);
    window.addEventListener('mouseup', function (ev) { if (drag) { onUp(ev); } cv.onmousemove = null; }, false);

    /* ---------- go ---------- */
    updateStatus();
    fitCanvas();
    layoutPins();
    resetBall();
    updateStatus();
    fitCanvas();
    draw();
    raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(function () { loop(Date.now()); }, 16);

    return {
      hint: function () {
        if (state !== 'aim' || over) { return; }
        UI.toast(UI.t('bw_hint'));
      },
      destroy: function () {
        over = true;
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        cv.onmousemove = null;
      }
    };
  }
};
