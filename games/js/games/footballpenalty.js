/* Penalty shootout: drag from the ball to shoot with power, drag the keeper to save.
   Levels unlock real-looking balls. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl['football-penalty'] = {
  start: function (root, opts, api) {
    var W = 340, H = 430;
    var diff = opts.diff || 'medium';
    var TURNS = 10, NEED = 3;   /* five shots and five saves per level */

    /* goal mouth in canvas coordinates */
    var GX = 40, GY = 54, GW = 260, GH = 132;

    var BALLS = [
      { n: 'pk_b1', base: '#FFFFFF', ink: '#101010', pat: 'penta' },
      { n: 'pk_b2', base: '#F2F5F9', ink: '#C62828', pat: 'swirl' },
      { n: 'pk_b3', base: '#FFF3C4', ink: '#1E3A8A', pat: 'stripe' },
      { n: 'pk_b4', base: '#E8F5FF', ink: '#0F766E', pat: 'dots' },
      { n: 'pk_b5', base: '#FFFFFF', ink: '#E86A5D', pat: 'penta' },
      { n: 'pk_b6', base: '#FDE68A', ink: '#101820', pat: 'swirl' },
      { n: 'pk_b7', base: '#E6FFFA', ink: '#B91C1C', pat: 'stripe' },
      { n: 'pk_b8', base: '#FFFFFF', ink: '#2F6FBF', pat: 'dots' },
      { n: 'pk_b9', base: '#FFF1F2', ink: '#7C3AED', pat: 'penta' },
      { n: 'pk_b10', base: '#F0FDF4', ink: '#15803D', pat: 'swirl' },
      { n: 'pk_b11', base: '#FFFFFF', ink: '#B45309', pat: 'stripe' },
      { n: 'pk_b12', base: '#EFF6FF', ink: '#1D4ED8', pat: 'dots' },
      { n: 'pk_b13', base: '#FEF2F2', ink: '#991B1B', pat: 'penta' },
      { n: 'pk_b14', base: '#F5F3FF', ink: '#5B21B6', pat: 'swirl' },
      { n: 'pk_b15', base: '#ECFEFF', ink: '#0E7490', pat: 'stripe' },
      { n: 'pk_b16', base: '#FFFFFF', ink: '#111827', pat: 'dots' },
      { n: 'pk_b17', base: '#FEF9C3', ink: '#A16207', pat: 'penta' },
      { n: 'pk_b18', base: '#FDF2F8', ink: '#9D174D', pat: 'swirl' },
      { n: 'pk_b19', base: '#F0F9FF', ink: '#0369A1', pat: 'stripe' },
      { n: 'pk_b20', base: '#FAFAFA', ink: '#3F3F46', pat: 'penta' }
    ];

    var st = Store.get();
    if (!st.pk) { st.pk = { level: 1, ball: 0, cleared: 0 }; }
    var level = st.pk.level || 1;
    var ballIdx = st.pk.ball || 0;
    var cleared = st.pk.cleared || 0;

    var shots = 0, goals = 0, aiGoals = 0, aiShots = 0;
    var phase = 'shoot';        /* shoot | saving | flying | result | levelend */
    var coinsWon = 0;
    var ball = { x: W / 2, y: H - 96, r: 12, spin: 0 };
    var fly = null;             /* {from, to, t0, dur, shooter} */
    var keeper = { x: W / 2, y: GY + GH - 16, tx: W / 2, ty: GY + GH - 16, dive: 0 };
    var drag = null;            /* {x0,y0,x1,y1,kind} */
    var msg = '', msgT = 0, over = false, raf = null;
    var showBalls = false;

    root.innerHTML = '<div class="pk2-wrap">' +
      '<div class="pk2-hud">' +
      '<span class="pk2-chip">' + UI.t('pk2_level') + ' <b id="pklvl" dir="ltr">' + level + '</b></span>' +
      '<span class="pk2-chip">' + UI.t('pk2_score') + ' <b id="pkscore" dir="ltr">0/0</b></span>' +
      '<span class="pk2-chip pk2-coin"><i class="pk2-coinicon"></i><b id="pkcoins" dir="ltr">0</b></span>' +
      '<button type="button" class="pk2-ballbtn" id="pkballbtn"><span id="pkballmini"></span></button>' +
      '</div>' +
      '<canvas id="pkc2" class="pk2-canvas"></canvas>' +
      '<div class="pk2-tip" id="pktip"></div>' +
      '<div class="pk2-sheet" id="pksheet"><div class="pk2-sheetin"><div class="pk2-sheethead">' +
      UI.t('pk2_balls') + '<button type="button" class="pk2-close" id="pkclose">×</button></div>' +
      '<div class="pk2-grid" id="pkgrid"></div></div></div>' +
      '</div>';

    var cv = root.querySelector('#pkc2');
    var ctx = cv.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var tipEl = root.querySelector('#pktip');
    var sheetEl = root.querySelector('#pksheet');
    var gridEl = root.querySelector('#pkgrid');

    function sizeCanvas() {
      var scale = (cv.clientWidth || W) / W;
      var top = cv.getBoundingClientRect().top;
      var foot = document.querySelector('.gfoot');
      var fh = (foot ? foot.offsetHeight : 56) + 30;
      var avail = window.innerHeight - top - fh;
      H = Math.round(Math.max(280, Math.min(470, avail / (scale || 1))));
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      cv.style.height = Math.round(H * scale) + 'px';
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      ball.x = W / 2; ball.y = H - 92;
      keeper.y = GY + GH - 16; keeper.ty = keeper.y;
    }

    function T(k) { return UI.t(k); }

    /* ---------------- state ---------------- */
    function resetShootTurn() {
      phase = 'shoot';
      ball.x = W / 2; ball.y = H - 92; ball.spin = 0;
      keeper.x = W / 2; keeper.y = GY + GH - 16; keeper.tx = keeper.x; keeper.ty = keeper.y; keeper.dive = 0;
      fly = null;
      setTip(T('pk2_aim'));
    }
    function resetSaveTurn() {
      phase = 'saving';
      ball.x = W / 2; ball.y = H - 92;
      keeper.x = W / 2; keeper.y = GY + GH - 16; keeper.tx = keeper.x; keeper.ty = keeper.y; keeper.dive = 0;
      fly = null;
      setTip(T('pk2_dive'));
    }

    function setTip(t) {
      tipEl.innerHTML = UI.esc(t);
    }

    function hud() {
      var lvl = root.querySelector('#pklvl'), sc = root.querySelector('#pkscore'), co = root.querySelector('#pkcoins');
      if (lvl) { lvl.innerHTML = String(level); }
      if (sc) { sc.innerHTML = goals + '/' + Math.ceil(shots / 2); }
      if (co) { co.innerHTML = String(coinsWon); }
      var mini = root.querySelector('#pkballmini');
      if (mini) { mini.innerHTML = ballSvg(ballIdx, 22); }
      api.status(T('pk2_level') + ' ' + level + '  ·  ' + T('pk2_score') + ' ' + goals + '/' + Math.ceil(shots / 2) + '  ·  ' + T('pk2_ai') + ' ' + aiGoals);
    }

    /* ---------------- drawing ---------------- */
    function drawPitch() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1B6B3A');
      g.addColorStop(0.55, '#176031');
      g.addColorStop(1, '#0F4423');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* mow stripes */
      var i, band = 46;
      for (i = 0; i < Math.ceil(H / band); i++) {
        if (i % 2 === 0) { continue; }
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(0, i * band, W, band);
      }
      /* penalty arc and spot */
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(W / 2, GY + GH + 78, 62, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H - 92, 7, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawGoal() {
      /* net */
      ctx.fillStyle = 'rgba(8,24,14,0.55)';
      ctx.fillRect(GX, GY, GW, GH);
      ctx.strokeStyle = 'rgba(255,255,255,0.13)';
      ctx.lineWidth = 1;
      var x, y;
      for (x = GX; x <= GX + GW; x += 13) {
        ctx.beginPath(); ctx.moveTo(x, GY); ctx.lineTo(x, GY + GH); ctx.stroke();
      }
      for (y = GY; y <= GY + GH; y += 13) {
        ctx.beginPath(); ctx.moveTo(GX, y); ctx.lineTo(GX + GW, y); ctx.stroke();
      }
      /* frame */
      ctx.strokeStyle = '#F4F7FB';
      ctx.lineWidth = 5;
      ctx.strokeRect(GX - 2, GY - 2, GW + 4, GH + 4);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.strokeRect(GX + 1.5, GY + 1.5, GW - 3, GH - 3);
    }

    function drawKeeper() {
      var kx = keeper.x, ky = keeper.y;
      var lean = Math.max(-1, Math.min(1, (kx - W / 2) / (GW / 2)));
      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(1.18, 1.18);
      ctx.rotate(lean * 0.22);
      /* shadow */
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 26, 26, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      /* legs with socks and boots */
      ctx.fillStyle = '#101820';
      ctx.fillRect(-11, 6, 7, 20);
      ctx.fillRect(4, 6, 7, 20);
      ctx.fillStyle = '#F2F5F9';
      ctx.fillRect(-11, 16, 7, 8);
      ctx.fillRect(4, 16, 7, 8);
      ctx.fillStyle = '#E8B84B';
      ctx.fillRect(-13, 24, 11, 5);
      ctx.fillRect(2, 24, 11, 5);
      /* shorts */
      ctx.fillStyle = '#101820';
      ctx.fillRect(-13, -2, 26, 12);
      /* jersey with sleeves */
      var jg = ctx.createLinearGradient(-16, -22, 16, 4);
      jg.addColorStop(0, '#F2C94C');
      jg.addColorStop(1, '#D9A21B');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.moveTo(-13, -20);
      ctx.lineTo(13, -20);
      ctx.lineTo(17, -2);
      ctx.lineTo(-17, -2);
      ctx.closePath();
      ctx.fill();
      /* sleeves */
      ctx.fillStyle = '#E8B84B';
      ctx.beginPath(); ctx.moveTo(-13, -20); ctx.lineTo(-22, -8); ctx.lineTo(-17, -3); ctx.lineTo(-11, -14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -20); ctx.lineTo(22, -8); ctx.lineTo(17, -3); ctx.lineTo(11, -14); ctx.closePath(); ctx.fill();
      /* number */
      ctx.fillStyle = 'rgba(16,24,32,0.75)';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('1', 0, -6);
      /* head */
      ctx.fillStyle = '#E8B98A';
      ctx.beginPath();
      ctx.arc(0, -28, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3A2A18';
      ctx.beginPath();
      ctx.arc(0, -31, 8, Math.PI, Math.PI * 2);
      ctx.fill();
      /* gloves */
      ctx.fillStyle = '#4ED07C';
      ctx.beginPath(); ctx.arc(-23, -6, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(23, -6, 5.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(-23, -6, 5.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(23, -6, 5.2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    function ballSvg(idx, size) {
      var b = BALLS[idx % BALLS.length];
      var s = size || 26, c = s / 2, r = s / 2 - 1;
      var inner = '';
      if (b.pat === 'penta') {
        inner = '<circle cx="' + c + '" cy="' + c + '" r="' + (r * 0.30) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c - r * 0.62) + '" cy="' + (c - r * 0.34) + '" r="' + (r * 0.17) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c + r * 0.62) + '" cy="' + (c - r * 0.34) + '" r="' + (r * 0.17) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c - r * 0.38) + '" cy="' + (c + r * 0.58) + '" r="' + (r * 0.17) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c + r * 0.38) + '" cy="' + (c + r * 0.58) + '" r="' + (r * 0.17) + '" fill="' + b.ink + '"/>';
      } else if (b.pat === 'swirl') {
        inner = '<path d="M' + (c - r) + ' ' + c + ' a' + r + ' ' + r + ' 0 0 1 ' + (2 * r) + ' 0" fill="none" stroke="' + b.ink + '" stroke-width="' + (r * 0.34) + '"/>' +
          '<circle cx="' + c + '" cy="' + c + '" r="' + (r * 0.2) + '" fill="' + b.ink + '"/>';
      } else if (b.pat === 'stripe') {
        inner = '<rect x="' + (c - r) + '" y="' + (c - r * 0.22) + '" width="' + (2 * r) + '" height="' + (r * 0.44) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c - r * 0.55) + '" cy="' + (c - r * 0.62) + '" r="' + (r * 0.16) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c + r * 0.55) + '" cy="' + (c + r * 0.62) + '" r="' + (r * 0.16) + '" fill="' + b.ink + '"/>';
      } else {
        inner = '<circle cx="' + (c - r * 0.45) + '" cy="' + (c - r * 0.4) + '" r="' + (r * 0.22) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c + r * 0.45) + '" cy="' + (c - r * 0.15) + '" r="' + (r * 0.18) + '" fill="' + b.ink + '"/>' +
          '<circle cx="' + (c - r * 0.1) + '" cy="' + (c + r * 0.5) + '" r="' + (r * 0.2) + '" fill="' + b.ink + '"/>';
      }
      return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' +
        '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="' + b.base + '" stroke="rgba(0,0,0,0.35)" stroke-width="1"/>' + inner + '</svg>';
    }

    function drawBallAt(x, y, r, spin) {
      var b = BALLS[ballIdx % BALLS.length];
      ctx.save();
      ctx.translate(x, y);
      /* shadow on the grass */
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.95, r * 0.9, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(spin || 0);
      var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, b.base);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      /* patches */
      ctx.fillStyle = b.ink;
      if (b.pat === 'penta') {
        ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
        var a;
        for (a = 0; a < 5; a++) {
          var ang = a * (Math.PI * 2 / 5) - Math.PI / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * r * 0.66, Math.sin(ang) * r * 0.66, r * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (b.pat === 'swirl') {
        ctx.strokeStyle = b.ink;
        ctx.lineWidth = Math.max(2, r * 0.3);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, Math.PI * 0.15, Math.PI * 1.15);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
      } else if (b.pat === 'stripe') {
        ctx.fillRect(-r, -r * 0.22, r * 2, r * 0.44);
        ctx.beginPath(); ctx.arc(-r * 0.55, -r * 0.62, r * 0.16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(r * 0.55, r * 0.62, r * 0.16, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.beginPath(); ctx.arc(-r * 0.45, -r * 0.4, r * 0.22, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.15, r * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.5, r * 0.2, 0, Math.PI * 2); ctx.fill();
      }
      /* highlight */
      ctx.beginPath();
      ctx.arc(-r * 0.35, -r * 0.4, r * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fill();
      ctx.restore();
    }

    function drawPower() {
      if (!drag || drag.kind !== 'shoot') { return; }
      var dx = drag.x1 - drag.x0, dy = drag.y1 - drag.y0;
      var len = Math.sqrt(dx * dx + dy * dy);
      var pw = Math.min(1, len / 150);
      /* aim line */
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(drag.x0, drag.y0);
      ctx.lineTo(drag.x1, drag.y1);
      ctx.stroke();
      ctx.setLineDash([]);
      /* power meter next to the ball */
      var mx = 16, my = H - 150, mh = 96, mw = 12;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
      var grad = ctx.createLinearGradient(0, my + mh, 0, my);
      grad.addColorStop(0, '#4ED07C');
      grad.addColorStop(0.6, '#E8B84B');
      grad.addColorStop(1, '#E86A5D');
      ctx.fillStyle = grad;
      ctx.fillRect(mx, my + mh * (1 - pw), mw, mh * pw);
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 1;
      ctx.strokeRect(mx, my, mw, mh);
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      drawPitch();
      drawGoal();
      drawKeeper();
      if (fly) {
        var p = Math.min(1, (Date.now() - fly.t0) / fly.dur);
        var x = fly.from.x + (fly.to.x - fly.from.x) * p;
        var y = fly.from.y + (fly.to.y - fly.from.y) * p;
        var r = ball.r * (1 - 0.35 * p);
        drawBallAt(x, y, r, p * 7);
      } else {
        drawBallAt(ball.x, ball.y, ball.r, ball.spin);
      }
      drawPower();
      if (msg && msgT > 0) {
        var by = GY + GH + 30;
        ctx.fillStyle = 'rgba(6,14,24,0.78)';
        ctx.fillRect(0, by - 26, W, 38);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(msg, W / 2, by);
      }
      if (showBalls) { return; }
      if (!over) { raf = window.requestAnimationFrame(draw); }
    }

    /* ---------------- flow ---------------- */
    function award(coins, text) {
      coinsWon += coins;
      Store.addCoins(coins);
      hud();
      if (text) { setTip(text); }
    }

    function nextTurn() {
      msgT = 0;
      shots++;
      hud();
      if (shots >= TURNS) { endLevel(); return; }
      if (shots % 2 === 1) { aiShoot(); } else { resetShootTurn(); }
    }

    function finishShot(scored) {
      phase = 'result';
      fly = null;
      if (scored) {
        goals++;
        SFX.play('win');
        msg = T('pk2_goal'); msgT = 70;
        award(10);
      } else {
        SFX.play('lose');
        msg = T('pk2_saved'); msgT = 70;
      }
      hud();
      window.setTimeout(nextTurn, 1100);
    }

    function endLevel() {
      phase = 'levelend';
      var passed = goals >= NEED;
      if (passed) {
        var unlockedNew = false;
        if (level >= cleared + 1) {
          cleared = level;
          if (ballIdx + 1 < BALLS.length) { ballIdx = Math.min(BALLS.length - 1, Math.max(ballIdx, level)); }
          unlockedNew = true;
        }
        st.pk.level = level + 1;
        st.pk.cleared = cleared;
        st.pk.ball = ballIdx;
        Store.save();
        award(50, T('pk2_passed'));
      } else {
        st.pk.level = level;
        st.pk.ball = ballIdx;
        Store.save();
      }
      var title = passed ? T('pk2_passed') : T('pk2_failed');
      var sub = T('pk2_score') + ' ' + goals + '/5  ·  ' + T('pk2_coins') + ' ' + coinsWon;
      over = true;
      api.finish({ outcome: passed ? 'win' : 'lose', title: title, sub: sub });
      hud();
    }

    function shootTo(px, py, power) {
      /* power adds error: a very hard shot can drift off target */
      var err = power * power * 26;
      var tx = px + (Math.random() * 2 - 1) * err;
      var ty = py + (Math.random() * 2 - 1) * err * 0.6;
      fly = { from: { x: ball.x, y: ball.y }, to: { x: tx, y: ty }, t0: Date.now(), dur: 620 - power * 220 };
      phase = 'flying';
      SFX.play('pin');
      var keeperSkill = diff === 'easy' ? 0.18 : (diff === 'hard' ? 0.55 : 0.34);
      var reach = 40;
      var guessX = W / 2 + (Math.random() * 2 - 1) * (GW * 0.34);
      var guessY = GY + GH * (0.35 + Math.random() * 0.6);
      if (Math.random() < keeperSkill) { guessX = tx; guessY = ty; }
      keeper.tx = Math.max(GX + 18, Math.min(GX + GW - 18, guessX));
      keeper.ty = Math.max(GY + 24, Math.min(GY + GH - 6, guessY));
      keeper.dive = 1;
      window.setTimeout(function () {
        var dx = keeper.tx - tx, dy = keeper.ty - ty;
        var saved = Math.sqrt(dx * dx + dy * dy) < reach;
        var inGoal = tx > GX + 4 && tx < GX + GW - 4 && ty > GY + 4 && ty < GY + GH + 4;
        finishShot(inGoal && !saved);
      }, fly.dur);
    }

    function aiShoot() {
      /* the computer shoots, the player drags the keeper */
      var tx = GX + GW * (0.18 + Math.random() * 0.64);
      var ty = GY + GH * (0.25 + Math.random() * 0.62);
      phase = 'saving';
      setTip(T('pk2_dive'));
      window.setTimeout(function () {
        if (phase !== 'saving') { return; }
        fly = { from: { x: ball.x, y: ball.y }, to: { x: tx, y: ty }, t0: Date.now(), dur: 640 };
        SFX.play('pin');
        window.setTimeout(function () {
          var dx = keeper.x - tx, dy = keeper.y - 8 - ty;
          var saved = Math.sqrt(dx * dx + dy * dy) < 42;
          fly = null;
          if (saved) {
            aiGoals += 0;
            msg = T('pk2_you_saved'); msgT = 60;
            SFX.play('win');
            award(15);
          } else {
            aiGoals++;
            msg = T('pk2_conceded'); msgT = 60;
            SFX.play('lose');
          }
          hud();
          window.setTimeout(nextTurn, 1000);
        }, 640);
      }, 520);
    }

    /* ---------------- input ---------------- */
    function pos(ev) {
      var r = cv.getBoundingClientRect();
      var cx = (ev.touches && ev.touches[0] ? ev.touches[0].clientX : ev.clientX);
      var cy = (ev.touches && ev.touches[0] ? ev.touches[0].clientY : ev.clientY);
      return { x: (cx - r.left) * (W / r.width), y: (cy - r.top) * (H / r.height) };
    }

    function onDown(ev) {
      if (over || showBalls) { return; }
      ev.preventDefault();
      var p = pos(ev);
      if (phase === 'shoot') {
        drag = { kind: 'shoot', x0: ball.x, y0: ball.y, x1: p.x, y1: p.y };
      } else if (phase === 'saving') {
        drag = { kind: 'keeper' };
        keeper.x = Math.max(GX + 16, Math.min(GX + GW - 16, p.x));
        keeper.y = Math.max(GY + 26, Math.min(GY + GH - 6, p.y));
      }
    }

    function onMove(ev) {
      if (!drag) { return; }
      ev.preventDefault();
      var p = pos(ev);
      if (drag.kind === 'shoot') {
        drag.x1 = p.x; drag.y1 = p.y;
      } else if (drag.kind === 'keeper' && phase === 'saving') {
        keeper.x = Math.max(GX + 16, Math.min(GX + GW - 16, p.x));
        keeper.y = Math.max(GY + 26, Math.min(GY + GH - 6, p.y));
      }
    }

    function onUp(ev) {
      if (!drag) { return; }
      ev.preventDefault();
      var d = drag;
      drag = null;
      if (d.kind === 'shoot' && phase === 'shoot') {
        var dx = d.x1 - d.x0, dy = d.y1 - d.y0;
        var len = Math.sqrt(dx * dx + dy * dy);
        if (len < 14) { return; }
        var pw = Math.min(1, len / 150);
        shootTo(d.x1, d.y1, pw);
      }
    }

    cv.addEventListener('mousedown', onDown, false);
    cv.addEventListener('mousemove', onMove, false);
    window.addEventListener('mouseup', onUp, false);
    cv.addEventListener('touchstart', onDown, false);
    cv.addEventListener('touchmove', onMove, false);
    cv.addEventListener('touchend', onUp, false);

    /* ---------------- balls sheet ---------------- */
    function renderBalls() {
      var h = '', i;
      for (i = 0; i < BALLS.length; i++) {
        var unlocked = i <= cleared;
        h += '<button type="button" class="pk2-ball' + (i === ballIdx ? ' pk2-ball-on' : '') +
          (unlocked ? '' : ' pk2-ball-lock') + '" data-b="' + i + '">' +
          ballSvg(i, 34) + '<span class="pk2-balln">' + (i + 1) + '</span>' +
          (unlocked ? '' : '<span class="pk2-lock">🔒</span>') + '</button>';
      }
      gridEl.innerHTML = h;
    }
    gridEl.addEventListener('click', function (ev) {
      var el = ev.target;
      while (el && el !== gridEl && !el.getAttribute('data-b')) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      var i = parseInt(el.getAttribute('data-b'), 10);
      if (i > cleared) { SFX.play('reject'); setTip(T('pk2_locked')); return; }
      ballIdx = i;
      st.pk.ball = i;
      Store.save();
      SFX.play('tap');
      renderBalls();
      hud();
    }, false);

    root.querySelector('#pkballbtn').onclick = function () {
      showBalls = !showBalls;
      sheetEl.style.display = showBalls ? 'flex' : 'none';
      if (showBalls) { renderBalls(); } else { draw(); }
    };
    root.querySelector('#pkclose').onclick = function () {
      showBalls = false;
      sheetEl.style.display = 'none';
      draw();
    };

    window.__pk2 = function () {
      return { phase: phase, level: level, goals: goals, shots: shots, coins: coinsWon, cleared: cleared, ball: ballIdx, keeper: { x: keeper.x, y: keeper.y } };
    };
    window.__pk2Shoot = function (tx, ty, pw) { shootTo(tx, ty, pw || 0.5); };
    window.__pk2Keeper = function (x, y) { keeper.x = x; keeper.y = y; };
    window.__pk2Kick = function () { return true; };

    sizeCanvas();
    hud();
    setTip(T('pk2_aim'));
    draw();
    return { destroy: function () {
      over = true;
      if (raf) { window.cancelAnimationFrame(raf); }
    } };
  }
};
