/* Pool 8-Ball / 9-Ball on Matter.js physics (MIT, bundled offline in js/vendor).
   Real collision response, cushion restitution, friction air and rolling bodies. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

(function () {
  var W = 196, H = 344, R = 8.0, POCKET = 11.4, PAD = 12;
  var CL = PAD, CT = PAD, CWID = W - PAD * 2, CHGT = H - PAD * 2;
  var M = window.Matter;

  var COLORS = {
    1: '#F2C94C', 2: '#2F6FD0', 3: '#E85D5D', 4: '#7B4FBF', 5: '#F2994A',
    6: '#3FA96A', 7: '#8B2E2E', 8: '#14181C', 9: '#F2C94C', 10: '#2F6FD0',
    11: '#E85D5D', 12: '#7B4FBF', 13: '#F2994A', 14: '#3FA96A', 15: '#8B2E2E'
  };

  function layout(variant) {
    /* 9-ball: diamond rows 1-2-3-2-1 with the 9 in the middle of the third row.
       8-ball: triangle rows 1-2-3-4-5 with the 8 in the middle of the third row.
       Balls sit on a touching grid: 2R apart inside a row, sqrt(3)*R between rows. */
    var rows, nums, row, col, width, list = [];
    var step = R * 2 + 0.04, vstep = Math.sqrt(3) * R + 0.04;
    if (variant === '9') {
      rows = [1, 2, 3, 2, 1];
      nums = [[1], [2, 3], [4, 9, 5], [6, 7], [8]];
    } else {
      rows = [1, 2, 3, 4, 5];
      nums = [[1], [9, 2], [10, 8, 3], [11, 12, 5, 13], [6, 14, 7, 4, 15]];
    }
    /* apex faces the shooter: first row nearest the cue, rows grow away */
    var apexY = CT + CHGT * 0.40;
    for (row = 0; row < rows.length; row++) {
      width = rows[row];
      for (col = 0; col < width; col++) {
        list.push({ n: nums[row][col],
                    x: CL + CWID / 2 + (col - (width - 1) / 2) * step,
                    y: apexY - row * vstep });
      }
    }
    return list;
  }

  function pockets() {
    var c = 4;
    return [[CL + c, CT + c], [CL + CWID - c, CT + c],
            [CL, H / 2], [CL + CWID, H / 2],
            [CL + c, CT + CHGT - c], [CL + CWID - c, CT + CHGT - c]];
  }

  function createPool(root, opts, api, variant) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var over = false, turn = 1, group = { 1: 0, 2: 0 };
    var aiming = false, aimVec = null, power = 0, shotLive = false;
    var pottedThisShot = [], firstHit = null, needRespawn = false;
    var particles = [], t = 0;
    var inHand = false, placing = false, handOK = false, lastCush = 0;
    var spinX = 0, spinY = 0, fineAng = 0, hitCount = 0;
    var toastMsg = '', toastT = 0, toastCol = '#E8B84B';

    root.innerHTML = '<div class="pool-wrap"><canvas id="poolc" class="pool-canvas"></canvas>' +
      '<div class="pool-power"><div class="pool-power-fill" id="poolpw"></div></div>' +
      '<div class="pool-ctrl">' +
      '<div class="pool-spin" id="poolspin"><span class="pool-spin-ring"></span><span class="pool-spin-dot" id="poolsd"></span></div>' +
      '<div class="pool-fine"><button type="button" class="pool-fbtn" id="poolfl">&#9664;</button>' +
      '<span class="pool-flbl">' + UI.esc(UI.t('pool_fine')) + '</span>' +
      '<button type="button" class="pool-fbtn" id="poolfr">&#9654;</button></div>' +
      '</div></div>';
    var cv = root.querySelector('#poolc');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    /* keep the table's aspect ratio while filling the vertical space */
    var availH = Math.min(window.innerHeight * 0.58, 500);
    var availW = Math.min(window.innerWidth - 24, 320);
    var scale = Math.min(availH / H, availW / W);
    cv.style.height = Math.round(H * scale) + 'px';
    cv.style.width = Math.round(W * scale) + 'px';
    cv.style.margin = '0 auto';
    cv.style.display = 'block';
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    /* ---------- physics world ---------- */
    var engine = M.Engine.create({ gravity: { x: 0, y: 0, scale: 0 } });
    var world = engine.world;
    var cueBody = null, bodies = [];

    function wall(x, y, w, h) {
      var b = M.Bodies.rectangle(x, y, w, h, { isStatic: true, restitution: 0.82, friction: 0.02 });
      M.Composite.add(world, b);
      return b;
    }
    var CW = 14;
    wall(CL + CWID / 2, CT - CW / 2, CWID + CW * 2, CW);
    wall(CL + CWID / 2, CT + CHGT + CW / 2, CWID + CW * 2, CW);
    wall(CL - CW / 2, H / 2, CW, CHGT + CW * 2);
    wall(CL + CWID + CW / 2, H / 2, CW, CHGT + CW * 2);

    function addBall(x, y, n, isCue) {
      var b = M.Bodies.circle(x, y, R, {
        restitution: 0.94, friction: 0.005, frictionAir: 0.023, frictionStatic: 0.05,
        density: 0.0009, slop: 0.02
      });
      b.plugin = { n: n, cue: !!isCue, live: true, trail: [] };
      M.Composite.add(world, b);
      bodies.push(b);
      return b;
    }

    function buildBalls() {
      bodies = [];
      cueBody = addBall(CL + CWID / 2, CT + CHGT * 0.80, 0, true);
      var l = layout(variant), i;
      for (i = 0; i < l.length; i++) { addBall(l[i].x, l[i].y, l[i].n, false); }
      M.Engine.update(engine, 16);
    }

    function liveBodies() {
      var out = [], i;
      for (i = 0; i < bodies.length; i++) { if (bodies[i].plugin.live) { out.push(bodies[i]); } }
      return out;
    }

    function speedOf(b) {
      return Math.sqrt(b.velocity.x * b.velocity.x + b.velocity.y * b.velocity.y);
    }

    function moving() {
      var i;
      for (i = 0; i < bodies.length; i++) {
        if (bodies[i].plugin.live && speedOf(bodies[i]) > 0.28) { return true; }
      }
      return false;
    }

    /* first contact tracking */
    M.Events.on(engine, 'collisionStart', function (ev) {
      var pairs = ev.pairs, i;
      for (i = 0; i < pairs.length; i++) {
        var a = pairs[i].bodyA, b = pairs[i].bodyB;
        if (!a.plugin || !b.plugin) { continue; }
        if (!firstHit) {
          if (a.plugin.cue && !b.plugin.cue) { firstHit = b.plugin.n; }
          else if (b.plugin.cue && !a.plugin.cue) { firstHit = a.plugin.n; }
        }
      }
      for (i = 0; i < pairs.length; i++) {
        var pa = pairs[i].bodyA, pb = pairs[i].bodyB;
        var mover = pa.plugin && !pb.plugin ? pa : (pb.plugin && !pa.plugin ? pb : null);
        if (mover && speedOf(mover) > 1.6 && t - lastCush > 5) {
          lastCush = t;
          UI.beep('cushion');
        }
      }
    });

    function potCheck(b) {
      var ps = pockets(), i, dx, dy;
      for (i = 0; i < ps.length; i++) {
        dx = b.position.x - ps[i][0]; dy = b.position.y - ps[i][1];
        if (dx * dx + dy * dy < POCKET * POCKET * 0.55) { return ps[i]; }
      }
      return null;
    }

    function burst(x, y, color) {
      var i;
      for (i = 0; i < 14; i++) {
        var a = Math.random() * Math.PI * 2, sp = 0.6 + Math.random() * 2.4;
        particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, c: color });
      }
    }

    function physicsStep() {
      /* side spin drags the cue ball off its line, top/bottom spin follows through */
      if (cueBody.plugin.live && (spinX !== 0 || spinY !== 0)) {
        var v = cueBody.velocity, sp = Math.sqrt(v.x * v.x + v.y * v.y);
        if (sp > 0.8) {
          var px = -v.y / sp, py = v.x / sp;
          var k = sp > 3 ? 0.055 : 0.022;
          M.Body.setVelocity(cueBody, {
            x: v.x + px * spinX * k + (v.x / sp) * spinY * k * 0.8,
            y: v.y + py * spinX * k + (v.y / sp) * spinY * k * 0.8
          });
        }
      }
      M.Engine.update(engine, 1000 / 60);
      var i, b, p;
      for (i = 0; i < bodies.length; i++) {
        b = bodies[i];
        if (!b.plugin.live) { continue; }
        p = potCheck(b);
        if (p) {
          b.plugin.live = false;
          M.Composite.remove(world, b);
          if (b.plugin.cue) { needRespawn = true; }
          else {
            pottedThisShot.push(b.plugin.n);
            burst(p[0], p[1], COLORS[b.plugin.n] || '#fff');
            UI.beep('pocket');
          }
        }
      }
      /* trail */
      for (i = 0; i < bodies.length; i++) {
        b = bodies[i];
        if (!b.plugin.live) { continue; }
        if (speedOf(b) > 1.6) {
          b.plugin.trail.push({ x: b.position.x, y: b.position.y });
          if (b.plugin.trail.length > 6) { b.plugin.trail.shift(); }
        } else if (b.plugin.trail.length) {
          b.plugin.trail.shift();
        }
      }
      for (i = particles.length - 1; i >= 0; i--) {
        var q = particles[i];
        q.x += q.vx; q.y += q.vy; q.vx *= 0.94; q.vy *= 0.94; q.life -= 0.035;
        if (q.life <= 0) { particles.splice(i, 1); }
      }
    }

    /* ---------- drawing ---------- */
    function roundRect(c, x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function drawTable() {
      var i;
      var wood = ctx.createLinearGradient(0, 0, W, H);
      wood.addColorStop(0, '#6B3F1D');
      wood.addColorStop(0.45, '#8B5A2B');
      wood.addColorStop(1, '#5A3317');
      ctx.fillStyle = wood;
      roundRect(ctx, 0, 0, W, H, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.10)';
      ctx.lineWidth = 1.4;
      roundRect(ctx, 2, 2, W - 4, H - 4, 11);
      ctx.stroke();

      var g = ctx.createRadialGradient(CL + CWID / 2, CT + CHGT / 2, 24, CL + CWID / 2, CT + CHGT / 2, CWID * 0.85);
      g.addColorStop(0, '#1F7A44');
      g.addColorStop(1, '#0B3A1E');
      ctx.fillStyle = g;
      ctx.fillRect(CL, CT, CWID, CHGT);
      ctx.strokeStyle = 'rgba(255,255,255,.028)';
      ctx.lineWidth = 1;
      for (i = CL; i < CL + CWID; i += 7) {
        ctx.beginPath(); ctx.moveTo(i, CT); ctx.lineTo(i, CT + CHGT); ctx.stroke();
      }
      var sh = ctx.createLinearGradient(0, CT, 0, CT + CHGT);
      sh.addColorStop(0, 'rgba(0,0,0,.40)');
      sh.addColorStop(0.10, 'rgba(0,0,0,0)');
      sh.addColorStop(0.90, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,0,.40)');
      ctx.fillStyle = sh;
      ctx.fillRect(CL, CT, CWID, CHGT);
      var sh2 = ctx.createLinearGradient(CL, 0, CL + CWID, 0);
      sh2.addColorStop(0, 'rgba(0,0,0,.34)');
      sh2.addColorStop(0.08, 'rgba(0,0,0,0)');
      sh2.addColorStop(0.92, 'rgba(0,0,0,0)');
      sh2.addColorStop(1, 'rgba(0,0,0,.34)');
      ctx.fillStyle = sh2;
      ctx.fillRect(CL, CT, CWID, CHGT);

      ctx.fillStyle = 'rgba(240,235,220,.85)';
      var k;
      for (k = 1; k <= 7; k++) {
        if (k === 4) { continue; }
        var dy = CT + (CHGT / 8) * k;
        ctx.beginPath(); ctx.arc(CL / 2, dy, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(W - CL / 2, dy, 1.7, 0, Math.PI * 2); ctx.fill();
      }
      for (k = 1; k <= 3; k++) {
        var dx = CL + (CWID / 4) * k;
        ctx.beginPath(); ctx.arc(dx, CT / 2, 1.7, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(dx, H - CT / 2, 1.7, 0, Math.PI * 2); ctx.fill();
      }

      var ps = pockets();
      for (i = 0; i < ps.length; i++) {
        var pg = ctx.createRadialGradient(ps[i][0], ps[i][1], 1, ps[i][0], ps[i][1], POCKET * 1.1);
        pg.addColorStop(0, '#000000');
        pg.addColorStop(0.72, '#050D08');
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(ps[i][0], ps[i][1], POCKET * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(24,16,8,.85)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ps[i][0], ps[i][1], POCKET * 0.92, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    function drawBall(b, n, isCue) {
      var x = b.position.x, y = b.position.y;
      /* shadow */
      ctx.beginPath();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.ellipse(x + 1.6, y + 2.2, R * 0.98, R * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      /* trail */
      var tr = b.plugin.trail, i;
      for (i = 0; i < tr.length; i++) {
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.03 * i) + ')';
        ctx.arc(tr[i].x, tr[i].y, R * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      var base = isCue ? '#FFFFFF' : COLORS[n];
      var grd = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, R * 0.15, x, y, R * 1.15);
      if (n > 8 && !isCue) {
        grd.addColorStop(0, '#FFFFFF');
        grd.addColorStop(0.5, '#F2F2F2');
        grd.addColorStop(1, '#D9D9D9');
      } else {
        grd.addColorStop(0, '#FFFFFF');
        grd.addColorStop(0.28, base);
        grd.addColorStop(1, '#000000');
      }
      ctx.beginPath();
      ctx.arc(x, y, R, 0, Math.PI * 2);
      ctx.fillStyle = grd;
      ctx.fill();
      if (n > 8 && !isCue) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, R - 0.4, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = base;
        ctx.fillRect(x - R, y - R * 0.52, R * 2, R * 1.04);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(x, y, R, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,0,0,.25)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      if (!isCue) {
        ctx.beginPath();
        ctx.arc(x, y, R * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.fillStyle = '#111';
        ctx.font = 'bold 7px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(n), x, y + 0.4);
      }
      /* specular */
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.arc(x - R * 0.32, y - R * 0.38, R * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    /* distance along the aim ray to the first ball contact (cue centre at contact) */
    function aimHit() {
      var c = cueBody.position, i, b, best = null, bestT = Infinity;
      for (i = 0; i < bodies.length; i++) {
        b = bodies[i];
        if (!b.plugin.live || b.plugin.cue) { continue; }
        var dx = b.position.x - c.x, dy = b.position.y - c.y;
        var proj = dx * aimVec.x + dy * aimVec.y;
        if (proj <= 0) { continue; }
        var perp2 = dx * dx + dy * dy - proj * proj;
        var d2 = (2 * R) * (2 * R);
        if (perp2 > d2) { continue; }
        var tt = proj - Math.sqrt(d2 - perp2);
        if (tt < bestT) { bestT = tt; best = b; }
      }
      return best ? bestT : null;
    }

    /* distance along the ray until the cue ball's edge meets a cushion */
    function aimRail() {
      var c = cueBody.position, tx = Infinity, ty = Infinity, t;
      if (aimVec.x > 0.0001) { tx = (CL + CWID - R - c.x) / aimVec.x; }
      else if (aimVec.x < -0.0001) { tx = (CL + R - c.x) / aimVec.x; }
      if (aimVec.y > 0.0001) { ty = (CT + CHGT - R - c.y) / aimVec.y; }
      else if (aimVec.y < -0.0001) { ty = (CT + R - c.y) / aimVec.y; }
      t = Math.min(tx, ty);
      if (!isFinite(t) || t < 0) { t = 0; }
      return t;
    }

    function drawHandRing() {
      if (!inHand || !cueBody) { return; }
      var c = cueBody.position;
      ctx.beginPath();
      ctx.strokeStyle = handOK ? 'rgba(78,208,124,.95)' : 'rgba(232,93,93,.95)';
      ctx.lineWidth = 2;
      ctx.arc(c.x, c.y, R + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.strokeStyle = handOK ? 'rgba(78,208,124,.30)' : 'rgba(232,93,93,.30)';
      ctx.lineWidth = 6;
      ctx.arc(c.x, c.y, R + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    function effAim() {
      if (!aimVec) { return null; }
      var c = Math.cos(fineAng), s2 = Math.sin(fineAng);
      return { x: aimVec.x * c - aimVec.y * s2, y: aimVec.x * s2 + aimVec.y * c };
    }

    function drawAim() {
      if (inHand) { drawHandRing(); return; }
      var aim = effAim();
      if (!aim || moving() || over) { return; }
      var c = cueBody.position;
      var hit = aimHit(), rail = aimRail();
      var end = hit !== null ? Math.min(hit, rail) : rail;
      var gx = c.x + aim.x * end, gy = c.y + aim.y * end;
      var stop = end - R - 1.5;
      if (stop < R + 2) { stop = R + 2; }
      ctx.save();
      /* guide stops at the ghost circle's edge, never inside it */
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x + aim.x * (R + 2), c.y + aim.y * (R + 2));
      ctx.lineTo(c.x + aim.x * stop, c.y + aim.y * stop);
      ctx.stroke();
      ctx.setLineDash([]);
      /* ghost ball: centres are exactly 2R apart, so its edge touches the target */
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255,255,255,.72)';
      ctx.lineWidth = 1.2;
      ctx.arc(gx, gy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.arc(gx, gy, R, 0, Math.PI * 2);
      ctx.fill();
      /* cue stick */
      ctx.strokeStyle = 'rgba(232,184,75,.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.x - aim.x * (R + 6), c.y - aim.y * (R + 6));
      ctx.lineTo(c.x - aim.x * (R + 26 + power * 26), c.y - aim.y * (R + 26 + power * 26));
      ctx.stroke();
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      drawTable();
      var i, b;
      for (i = 0; i < bodies.length; i++) {
        b = bodies[i];
        if (b.plugin.live) { drawBall(b, b.plugin.n, b.plugin.cue); }
      }
      for (i = 0; i < particles.length; i++) {
        var q = particles[i];
        ctx.beginPath();
        ctx.globalAlpha = Math.max(0, q.life);
        ctx.fillStyle = q.c;
        ctx.arc(q.x, q.y, 2.2 * q.life + 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      drawAim();
      if (toastT > 0 && toastMsg) {
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        var tw = ctx.measureText(toastMsg).width + 26;
        ctx.fillStyle = 'rgba(6,12,22,.88)';
        roundRect(ctx, W / 2 - tw / 2, CT + 18, tw, 26, 9);
        ctx.fill();
        ctx.strokeStyle = toastCol;
        ctx.lineWidth = 1.4;
        roundRect(ctx, W / 2 - tw / 2, CT + 18, tw, 26, 9);
        ctx.stroke();
        ctx.fillStyle = toastCol;
        ctx.fillText(toastMsg, W / 2, CT + 35);
      }
    }

    /* ---------- rules ---------- */
    function groupOf(n) { return n <= 8 ? 1 : 2; }
    function remaining(p) {
      var i, c = 0;
      for (i = 0; i < bodies.length; i++) {
        if (bodies[i].plugin.live && bodies[i].plugin.n !== 8 && !bodies[i].plugin.cue &&
            groupOf(bodies[i].plugin.n) === p) { c++; }
      }
      return c;
    }

    function endGame(winner, title) {
      over = true;
      var tt = title || (winner === 1 ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(tt, winner === 1 ? 'status-win' : 'status-lose');
      api.finish({ outcome: (twoP || winner === 1) ? 'win' : 'lose', title: tt });
    }

    function respawnCue() {
      M.Body.setPosition(cueBody, { x: CL + CWID / 2, y: CT + CHGT * 0.80 });
      M.Body.setVelocity(cueBody, { x: 0, y: 0 });
      M.Body.setAngularVelocity(cueBody, 0);
      if (!cueBody.plugin.live) {
        cueBody.plugin.live = true;
        M.Composite.add(world, cueBody);
      }
    }

    function evaluate() {
      var pots = pottedThisShot.slice(0), cuePotted = needRespawn, i;
      needRespawn = false;
      if (cuePotted) { respawnCue(); }
      if (variant === '9') {
        for (i = 0; i < pots.length; i++) { if (pots[i] === 9) { endGame(turn); return; } }
        var lowest = 0, k;
        for (k = 0; k < bodies.length; k++) {
          var bb = bodies[k];
          if (bb.plugin.live && !bb.plugin.cue && bb.plugin.n !== 9) {
            if (!lowest || bb.plugin.n < lowest) { lowest = bb.plugin.n; }
          }
        }
        var foul = (firstHit !== null && lowest && firstHit !== lowest) || firstHit === null;
        if (!pots.length || foul || cuePotted) {
          turn = turn === 1 ? 2 : 1;
          if (foul || cuePotted) { inHand = true; }
        }
      } else {
        if (pots.length === 0 && !cuePotted) { turn = turn === 1 ? 2 : 1; return; }
        for (i = 0; i < pots.length; i++) {
          if (pots[i] === 8) {
            if (group[turn] && remaining(turn) === 0 && !cuePotted) { endGame(turn); }
            else { endGame(turn === 1 ? 2 : 1); }
            return;
          }
        }
        if (!group[turn]) {
          for (i = 0; i < pots.length; i++) {
            if (pots[i] !== 8) {
              group[turn] = groupOf(pots[i]);
              group[turn === 1 ? 2 : 1] = group[turn] === 1 ? 2 : 1;
              break;
            }
          }
        }
        var own = 0;
        for (i = 0; i < pots.length; i++) { if (groupOf(pots[i]) === group[turn]) { own++; } }
        if (own === 0 || cuePotted || firstHit === null) {
          turn = turn === 1 ? 2 : 1;
          if (cuePotted || firstHit === null) { inHand = true; }
        }
      }
    }

    function defaultAim() {
      var c = cueBody.position, i, best = 1e9, target = null;
      for (i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!b.plugin.live || b.plugin.cue) { continue; }
        var d = Math.sqrt(Math.pow(b.position.x - c.x, 2) + Math.pow(b.position.y - c.y, 2));
        if (d < best) { best = d; target = b; }
      }
      var dx = target ? (target.position.x - c.x) : 0;
      var dy = target ? (target.position.y - c.y) : -1;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      aimVec = { x: dx / len, y: dy / len };
      power = 0.45;
      var pw = root.querySelector('#poolpw');
      if (pw) { pw.style.width = Math.round(power * 100) + '%'; }
    }

    function updateStatus() {
      if (over) { return; }
      if ((twoP || turn === 1) && !moving() && !shotLive) { defaultAim(); }
      var who = twoP ? (turn === 1 ? UI.t('p1_turn') : UI.t('p2_turn')) : (turn === 1 ? UI.t('your_turn') : UI.t('ai_turn'));
      var extra = '';
      if (variant === '8' && group[turn]) { extra = ' · ' + (group[turn] === 1 ? '1-7' : '9-15'); }
      if (inHand) { extra = ' · ' + UI.t('pool_inhand'); }
      api.status(who + extra);
    }

    function validCue(x, y) {
      if (x < CL + R || x > CL + CWID - R || y < CT + R || y > CT + CHGT - R) { return false; }
      var ps = pockets(), i;
      for (i = 0; i < ps.length; i++) {
        var dx = x - ps[i][0], dy = y - ps[i][1];
        if (dx * dx + dy * dy < POCKET * POCKET * 0.8) { return false; }
      }
      for (i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!b.plugin.live || b.plugin.cue) { continue; }
        var ddx = x - b.position.x, ddy = y - b.position.y;
        if (ddx * ddx + ddy * ddy < (2 * R + 1.2) * (2 * R + 1.2)) { return false; }
      }
      return true;
    }

    function shotToast() {
      var pots = pottedThisShot.length;
      if (pots >= 2) { toastMsg = UI.t('pool_combo'); toastCol = '#4ED07C'; toastT = 80; UI.beep('coin'); return; }
      if (hitCount >= 2) { toastMsg = UI.t('pool_kiss'); toastCol = '#E8B84B'; toastT = 70; UI.beep('select'); return; }
      /* snookered: no straight line from the cue ball to any legal ball */
      var c = cueBody.position, i, free = false;
      for (i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!b.plugin.live || b.plugin.cue) { continue; }
        var dx = b.position.x - c.x, dy = b.position.y - c.y;
        var len = Math.sqrt(dx * dx + dy * dy) || 1;
        var blocked = false, k;
        for (k = 0; k < bodies.length; k++) {
          var o = bodies[k];
          if (!o.plugin.live || o === b || o.plugin.cue) { continue; }
          var ox = o.position.x - c.x, oy = o.position.y - c.y;
          var proj = (ox * dx + oy * dy) / len;
          if (proj <= 0 || proj >= len) { continue; }
          var perp = Math.abs(ox * dy - oy * dx) / len;
          if (perp < R * 1.6) { blocked = true; break; }
        }
        if (!blocked) { free = true; break; }
      }
      if (!free) { toastMsg = UI.t('pool_snooker'); toastCol = '#E85D5D'; toastT = 80; }
    }

    function afterShot() {
      shotLive = false;
      shotToast();
      evaluate();
      if (over) { return; }
      pottedThisShot = [];
      firstHit = null;
      updateStatus();
      if (!twoP && turn === 2) {
        if (inHand) { respawnCue(); inHand = false; }
        window.setTimeout(aiShot, 620);
      }
    }

    function shoot(dx, dy, p) {
      if (!cueBody.plugin.live) { respawnCue(); }
      pottedThisShot = [];
      firstHit = null;
      M.Body.setVelocity(cueBody, { x: dx * p, y: dy * p });
      shotLive = true;
      hitCount = 0;
      UI.beep('cue');
      UI.vibrate(12);
    }

    function aiShot() {
      if (over || moving()) { return; }
      var target = null, i, best = 1e9, c = cueBody.position;
      for (i = 0; i < bodies.length; i++) {
        var b = bodies[i];
        if (!b.plugin.live || b.plugin.cue) { continue; }
        var legal = true;
        if (variant === '8') {
          if (b.plugin.n === 8) { legal = (group[2] && remaining(2) === 0); }
          else if (group[2]) { legal = groupOf(b.plugin.n) === group[2]; }
        }
        if (!legal) { continue; }
        var d = Math.sqrt(Math.pow(b.position.x - c.x, 2) + Math.pow(b.position.y - c.y, 2));
        if (d < best) { best = d; target = b; }
      }
      if (!target) { return; }
      var dx = target.position.x - c.x, dy = target.position.y - c.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      dx /= len; dy /= len;
      var noise = diff === 'easy' ? 0.14 : (diff === 'medium' ? 0.06 : 0.018);
      dx += (Math.random() - 0.5) * noise;
      dy += (Math.random() - 0.5) * noise;
      var l2 = Math.sqrt(dx * dx + dy * dy) || 1;
      var p = diff === 'easy' ? 11 : (diff === 'medium' ? 15 : 18);
      shoot(dx / l2, dy / l2, p + Math.random() * 2);
    }

    /* ---------- input ---------- */
    function toLocal(ev) {
      var r = cv.getBoundingClientRect();
      var cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
      var cy = (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
      return { x: (cx - r.left) * (W / r.width), y: (cy - r.top) * (H / r.height) };
    }
    function onDown(ev) {
      if (over || moving() || (!twoP && turn !== 1)) { return; }
      ev.preventDefault();
      if (inHand) {
        if (!cueBody.plugin.live) { respawnCue(); }
        placing = true;
        onMove(ev);
        return;
      }
      aiming = true;
      onMove(ev);
    }
    function onMove(ev) {
      if (placing) {
        ev.preventDefault();
        var q = toLocal(ev);
        var hx = Math.max(CL + R, Math.min(CL + CWID - R, q.x));
        var hy = Math.max(CT + R, Math.min(CT + CHGT - R, q.y));
        M.Body.setPosition(cueBody, { x: hx, y: hy });
        M.Body.setVelocity(cueBody, { x: 0, y: 0 });
        handOK = validCue(hx, hy);
        return;
      }
      if (!aiming) { return; }
      ev.preventDefault();
      var p = toLocal(ev), c = cueBody.position;
      var dx = p.x - c.x, dy = p.y - c.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      aimVec = { x: dx / len, y: dy / len };
      power = Math.max(0.08, Math.min(1, len / 110));
      var pw = root.querySelector('#poolpw');
      if (pw) { pw.style.width = Math.round(power * 100) + '%'; }
    }
    function onUp(ev) {
      if (placing) {
        ev.preventDefault();
        placing = false;
        var cp = cueBody.position;
        if (validCue(cp.x, cp.y)) {
          inHand = false;
          UI.beep('place');
          UI.vibrate(10);
        }
        updateStatus();
        return;
      }
      if (!aiming) { return; }
      ev.preventDefault();
      aiming = false;
      if (!aimVec) { return; }
      var p = 7 + power * 15;
      shoot(aimVec.x, aimVec.y, p);
      aimVec = null;
      power = 0;
      var pw = root.querySelector('#poolpw');
      if (pw) { pw.style.width = '0%'; }
    }

    cv.addEventListener('mousedown', onDown, false);
    cv.addEventListener('mousemove', onMove, false);
    window.addEventListener('mouseup', onUp, false);
    cv.addEventListener('touchstart', onDown, false);
    cv.addEventListener('touchmove', onMove, false);
    cv.addEventListener('touchend', onUp, false);

    var spinEl = root.querySelector('#poolspin');
    var spinDot = root.querySelector('#poolsd');
    function setSpin(cx, cy) {
      var r = spinEl.getBoundingClientRect();
      var dx = (cx - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (cy - (r.top + r.height / 2)) / (r.height / 2);
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 1) { dx /= len; dy /= len; }
      spinX = Math.max(-1, Math.min(1, dx));
      spinY = Math.max(-1, Math.min(1, -dy));
      if (spinDot) {
        spinDot.style.left = (50 + spinX * 34) + '%';
        spinDot.style.top = (50 - spinY * 34) + '%';
      }
    }
    if (spinEl) {
      spinEl.addEventListener('touchstart', function (ev) { ev.preventDefault(); setSpin(ev.touches[0].clientX, ev.touches[0].clientY); }, false);
      spinEl.addEventListener('touchmove', function (ev) { ev.preventDefault(); setSpin(ev.touches[0].clientX, ev.touches[0].clientY); }, false);
      spinEl.addEventListener('mousedown', function (ev) {
        setSpin(ev.clientX, ev.clientY);
        spinEl.onmousemove = function (e2) { setSpin(e2.clientX, e2.clientY); };
      }, false);
      window.addEventListener('mouseup', function () { spinEl.onmousemove = null; }, false);
    }
    var fl = root.querySelector('#poolfl'), fr = root.querySelector('#poolfr');
    if (fl) { fl.onclick = function () { fineAng = Math.max(-0.13, fineAng - 0.009); }; }
    if (fr) { fr.onclick = function () { fineAng = Math.min(0.13, fineAng + 0.009); }; }

    var raf = null;
    function loop() {
      t++;
      if (!over) {
        physicsStep();
        if (shotLive && !moving()) { afterShot(); }
      }
      if (toastT > 0) { toastT--; if (toastT === 0) { toastMsg = ''; } }
      draw();
      if (!over) {
        raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(loop, 16);
      }
    }

    buildBalls();
    updateStatus();
    (function () {
      var guard = 0;
      while (guard < 6) {
        var f = document.querySelector('.gfoot');
        if (!f) { break; }
        var over = f.getBoundingClientRect().bottom - (window.innerHeight - 6);
        if (over <= 0 || scale < 0.55) { break; }
        scale = Math.max(0.55, scale - over / H - 0.01);
        cv.style.height = Math.round(H * scale) + 'px';
        cv.style.width = Math.round(W * scale) + 'px';
        guard++;
      }
    })();
    draw();
    loop();

    return {
      destroy: function () {
        over = true;
        if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
        cv.removeEventListener('mousedown', onDown, false);
        cv.removeEventListener('mousemove', onMove, false);
        window.removeEventListener('mouseup', onUp, false);
        cv.removeEventListener('touchstart', onDown, false);
        cv.removeEventListener('touchmove', onMove, false);
        cv.removeEventListener('touchend', onUp, false);
        try { M.Engine.clear(engine); } catch (e) { /* ignore */ }
      }
    };
  }

  Games.impl['pool-8-ball'] = {
    start: function (root, opts, api) { return createPool(root, opts, api, '8'); }
  };
  Games.impl['pool-9-ball'] = {
    start: function (root, opts, api) { return createPool(root, opts, api, '9'); }
  };
})();
