/* Blitz League: three lanes, send units down them, break the other base first. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.blitzleague = {
  start: function (root, opts, api) {
    var W = 340, H = 440;
    var LANES = 3, BASE_W = 26;
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { aiMs: 2100, aiHp: 90, energy: 1.6 },
      medium: { aiMs: 1600, aiHp: 110, energy: 1.3 },
      hard: { aiMs: 1150, aiHp: 130, energy: 1.0 }
    }[diff] || { aiMs: 1600, aiHp: 110, energy: 1.3 };
    var TYPES = [
      { key: 'bl_fast', hp: 26, spd: 1.15, dmg: 7, cost: 2, size: 9, color: '#4ED07C' },
      { key: 'bl_heavy', hp: 58, spd: 0.62, dmg: 13, cost: 4, size: 12, color: '#6FB1E8' }
    ];

    var meHp = 100, foeHp = cfg.aiHp, energy = 6, pick = 0;
    var units = [], over = false, raf = null, lastT = 0, aiTimer = null, energyTimer = null, hurtMe = 0, hurtFoe = 0;

    root.innerHTML = '<div class="bl-wrap"><canvas id="blc" class="bl-canvas"></canvas>' +
      '<div class="bl-pad">' +
      '<button type="button" class="bl-unit bl-unit-on" id="blFast">' + UI.esc(UI.t('bl_fast')) + ' <b>2</b></button>' +
      '<button type="button" class="bl-unit" id="blHeavy">' + UI.esc(UI.t('bl_heavy')) + ' <b>4</b></button>' +
      '</div></div>';
    var cv = root.querySelector('#blc');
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
      var fh = (foot ? foot.offsetHeight : 56) + 62;
      var top = cv.getBoundingClientRect().top;
      var maxW = cv.parentNode.clientWidth || W;
      var avail = Math.max(220, window.innerHeight - top - fh);
      var h = Math.min(avail, maxW * (H / W));
      cv.style.height = Math.round(h) + 'px';
      cv.style.width = Math.round(h * (W / H)) + 'px';
      cv.style.margin = '0 auto';
      applySize();
    }

    function laneY(i) { return 70 + i * ((H - 150) / LANES) + ((H - 150) / LANES) / 2; }

    function status() {
      if (over) { return; }
      api.status(UI.t('bl_base') + ' ' + meHp + '  ·  ' + UI.t('bl_foe') + ' ' + foeHp + '  ·  ' + UI.t('bl_energy') + ' ' + Math.floor(energy));
    }

    function spawn(mine, lane, type) {
      var t = TYPES[type];
      units.push({
        mine: mine, lane: lane, type: type,
        x: mine ? BASE_W + 12 : W - BASE_W - 12,
        hp: t.hp, max: t.hp, cool: 0
      });
    }

    function deploy(lane) {
      if (over) { return; }
      var t = TYPES[pick];
      if (energy < t.cost) { UI.toast(UI.t('bl_no_energy')); return; }
      energy -= t.cost;
      spawn(true, lane, pick);
      UI.beep('tap');
      status();
    }

    function step() {
      if (over) { return; }
      var i, j;
      for (i = units.length - 1; i >= 0; i--) {
        var u = units[i];
        var t = TYPES[u.type];
        /* find the nearest enemy unit ahead in the same lane */
        var target = null, bestD = 1e9;
        for (j = 0; j < units.length; j++) {
          var v = units[j];
          if (v.mine === u.mine || v.lane !== u.lane) { continue; }
          var d = u.mine ? v.x - u.x : u.x - v.x;
          if (d > -6 && d < bestD) { bestD = d; target = v; }
        }
        if (target && bestD < 16) {
          u.cool -= 1;
          if (u.cool <= 0) {
            target.hp -= t.dmg;
            u.cool = 26;
            if (target.hp <= 0) {
              var idx = units.indexOf(target);
              if (idx >= 0) { units.splice(idx, 1); }
            }
          }
        } else {
          u.x += (u.mine ? t.spd : -t.spd);
          u.cool = Math.max(0, u.cool - 1);
        }
        /* reaching the far base */
        if (u.mine && u.x >= W - BASE_W - 8) {
          foeHp = Math.max(0, foeHp - t.dmg);
          hurtFoe = 18;
          units.splice(i, 1);
          status();
          if (foeHp === 0) { win(); return; }
        } else if (!u.mine && u.x <= BASE_W + 8) {
          meHp = Math.max(0, meHp - t.dmg);
          hurtMe = 18;
          units.splice(i, 1);
          status();
          if (meHp === 0) { lose(); return; }
        }
      }
    }

    function draw() {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B1626');
      g.addColorStop(1, '#0E1F30');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      /* lanes */
      var i;
      for (i = 0; i < LANES; i++) {
        var y = laneY(i);
        ctx.fillStyle = i % 2 ? 'rgba(120,170,230,0.10)' : 'rgba(120,170,230,0.16)';
        ctx.fillRect(BASE_W + 6, y - 26, W - (BASE_W + 6) * 2, 52);
        ctx.strokeStyle = 'rgba(120,170,230,0.28)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(BASE_W + 6, y + 26);
        ctx.lineTo(W - BASE_W - 6, y + 26);
        ctx.stroke();
      }
      /* the two bases */
      ctx.fillStyle = hurtMe > 0 ? '#F07B7B' : '#2F6FBF';
      roundRect(4, 40, BASE_W - 6, H - 80, 8);
      ctx.fill();
      ctx.fillStyle = hurtFoe > 0 ? '#F07B7B' : '#C2410C';
      roundRect(W - BASE_W + 2, 40, BASE_W - 6, H - 80, 8);
      ctx.fill();
      if (hurtMe > 0) { hurtMe--; }
      if (hurtFoe > 0) { hurtFoe--; }
      /* units */
      for (i = 0; i < units.length; i++) {
        var u = units[i], t = TYPES[u.type];
        ctx.beginPath();
        ctx.arc(u.x, laneY(u.lane), t.size, 0, Math.PI * 2);
        ctx.fillStyle = u.mine ? t.color : '#E86A5D';
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        var pct = u.hp / u.max;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(u.x - t.size, laneY(u.lane) - t.size - 7, t.size * 2, 3);
        ctx.fillStyle = u.mine ? '#4ED07C' : '#E86A5D';
        ctx.fillRect(u.x - t.size, laneY(u.lane) - t.size - 7, t.size * 2 * Math.max(0, pct), 3);
      }
      /* energy bar */
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(14, 14, W - 28, 12, 6);
      ctx.fill();
      ctx.fillStyle = '#E8B84B';
      roundRect(14, 14, Math.max(0, Math.min(1, energy / 10)) * (W - 28), 12, 6);
      ctx.fill();
      ctx.fillStyle = '#101826';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.floor(energy)), W / 2, 23);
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

    function loop(now) {
      if (over) { return; }
      var dt = lastT ? Math.min(34, now - lastT) : 16;
      lastT = now;
      step();
      draw();
      if (!over) { raf = window.requestAnimationFrame(loop); }
    }

    function win() {
      over = true;
      cleanup();
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('bl_base') + ' ' + meHp + '  ·  ' + UI.t('bl_foe') + ' 0', 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('bl_base') + ' ' + meHp + '  ·  ' + UI.t('bl_foe') + ' 0' });
    }

    function lose() {
      over = true;
      cleanup();
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('bl_base') + ' 0  ·  ' + UI.t('bl_foe') + ' ' + foeHp, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('bl_base') + ' 0  ·  ' + UI.t('bl_foe') + ' ' + foeHp });
    }

    function cleanup() {
      if (raf) { window.cancelAnimationFrame(raf); raf = null; }
      if (aiTimer) { window.clearInterval(aiTimer); }
      if (energyTimer) { window.clearInterval(energyTimer); }
    }

    function evLane(ev) {
      var rect = cv.getBoundingClientRect();
      var t = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
      var y = (t.clientY - rect.top) * (H / rect.height);
      var i, best = 0, bestD = 1e9;
      for (i = 0; i < LANES; i++) {
        var d = Math.abs(y - laneY(i));
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    }

    function onTap(ev) {
      ev.preventDefault();
      if (over) { return; }
      deploy(evLane(ev));
      draw();
    }

    cv.addEventListener('mousedown', onTap);
    cv.addEventListener('touchstart', onTap, { passive: false });

    root.querySelector('#blFast').onclick = function () {
      pick = 0;
      root.querySelector('#blFast').className = 'bl-unit bl-unit-on';
      root.querySelector('#blHeavy').className = 'bl-unit';
    };
    root.querySelector('#blHeavy').onclick = function () {
      pick = 1;
      root.querySelector('#blFast').className = 'bl-unit';
      root.querySelector('#blHeavy').className = 'bl-unit bl-unit-on';
    };

    window.__blState = function () {
      return { me: meHp, foe: foeHp, energy: Math.floor(energy), units: units.map(function (u) {
        return { mine: u.mine, lane: u.lane, type: u.type, x: Math.round(u.x), hp: u.hp };
      }), over: over };
    };
    window.__blDeploy = function (lane, type) { pick = type || 0; energy = 10; deploy(lane); };
    window.__blAi = function () { spawn(false, Math.floor(Math.random() * LANES), Math.random() < 0.35 ? 1 : 0); };

    draw();
    status();
    fitCanvas();
    window.setTimeout(function () { fitCanvas(); draw(); }, 60);
    window.addEventListener('resize', function () { window.setTimeout(function () { fitCanvas(); draw(); }, 120); });
    raf = window.requestAnimationFrame(loop);
    energyTimer = window.setInterval(function () {
      if (over) { return; }
      energy = Math.min(10, energy + cfg.energy);
      status();
    }, 1000);
    aiTimer = window.setInterval(function () {
      if (over) { return; }
      spawn(false, Math.floor(Math.random() * LANES), Math.random() < 0.35 ? 1 : 0);
    }, cfg.aiMs);

    return {
      hint: function () { UI.toast(UI.t('bl_hint')); },
      destroy: function () { over = true; cleanup(); }
    };
  }
};
