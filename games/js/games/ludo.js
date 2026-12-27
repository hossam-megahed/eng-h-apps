/* Ludo: classic 15x15 board, four yards, 52-cell track, home columns.
   Solo against three computers, two players or four players on one screen. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

(function () {
  /* main track, clockwise, 52 cells as [row, col] on the 15x15 board */
  var TRACK = [
    [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
    [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
    [0, 7],
    [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
    [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
    [7, 14],
    [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
    [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
    [14, 7],
    [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
    [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
    [7, 0],
    [6, 0]
  ];

  var COLORS = ['#E85D5D', '#3FA96A', '#E8B84B', '#4E9BF5'];
  var DARK = ['#B23B3B', '#2A7A4C', '#B08A1F', '#2E6DB4'];
  var START = [0, 13, 26, 39];
  var YARD = [[0, 0], [0, 9], [9, 9], [9, 0]];
  var HOME_COL = [
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
  ];
  var SAFE = {};
  (function () {
    var i;
    for (i = 0; i < 4; i++) { SAFE[(START[i] + 8) % 52] = true; SAFE[START[i]] = true; }
  })();

  function trackIndex(p, pos) { return (START[p] + pos) % 52; }

  Games.impl.ludo = {
    start: function (root, opts, api) {
      var mode = opts.mode || 'ai';
      var diff = opts.diff || 'medium';
      var humans = mode === 'ai' ? [true, false, false, false]
        : (mode === 'four' ? [true, true, true, true] : [true, true, false, false]);
      var active = mode === 'four' ? [0, 1, 2, 3] : (mode === 'two' ? [0, 1] : [0, 1, 2, 3]);
      var W = 330, H = 330;
      var CELL = W / 15;

      var tokens = [];      /* {p, i, pos, x, y} */
      var turn = 0, dice = 0, rolled = false, over = false, busy = false;
      var sixes = 0, msg = '', msgT = 0, legal = [], sel = -1;
      var raf = null, lastT = 0;

      root.innerHTML = '<div class="lu-wrap">' +
        '<div class="lu-top"><span class="lu-who" id="luwho"></span>' +
        '<span class="lu-dice" id="ludice" role="button"><span class="lu-die" id="ludie"></span></span></div>' +
        '<canvas id="luc" class="lu-canvas"></canvas>' +
        '<div class="muted center mt6" id="luhint">' + UI.esc(UI.t('lu_hint')) + '</div></div>';
      var cv = root.querySelector('#luc');
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.style.width = '100%'; cv.style.height = 'auto';
      var ctx = cv.getContext('2d');

      function fitCanvas() {
        var foot = document.querySelector('.gfoot');
        var fh = (foot ? foot.offsetHeight : 56) + 40;
        var top = cv.getBoundingClientRect().top;
        var avail = window.innerHeight - top - fh;
        var dispW = cv.clientWidth || W;
        var scale = dispW / W;
        var size = Math.max(240, Math.min(W, avail / scale));
        cv.width = Math.round(W * dpr);
        cv.height = Math.round(H * dpr);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.scale(dpr, dpr);
        cv.style.maxWidth = Math.round(size) + 'px';
        cv.style.margin = '0 auto';
        cv.style.display = 'block';
      }

      /* ---------- tokens ---------- */
      function buildTokens() {
        tokens = [];
        var k, i;
        for (k = 0; k < active.length; k++) {
          var p = active[k];
          for (i = 0; i < 4; i++) {
            tokens.push({ p: p, i: i, pos: -1, x: 0, y: 0 });
          }
        }
        layoutTokens();
      }

      function yardSlot(p, i) {
        var o = YARD[p];
        var dx = (i % 2 === 0) ? 1.55 : 4.45;
        var dy = (i < 2) ? 1.55 : 4.45;
        return { c: o[1] + dx, r: o[0] + dy };
      }

      function centerSlot(p, i) {
        var off = [[7.5, 6.55], [6.55, 7.5], [7.5, 8.45], [8.45, 7.5]][p];
        var spread = (i - 1.5) * 0.28;
        return { c: off[0] + (p % 2 === 0 ? 0 : spread), r: off[1] + (p % 2 === 0 ? spread : 0) };
      }

      function cellOf(t) {
        if (t.pos < 0) { return yardSlot(t.p, t.i); }
        if (t.pos <= 50) {
          var c = TRACK[trackIndex(t.p, t.pos)];
          return { r: c[0] + 0.5, c: c[1] + 0.5 };
        }
        if (t.pos >= 56) { return centerSlot(t.p, t.i); }
        var h = HOME_COL[t.p][t.pos - 51];
        return { r: h[0] + 0.5, c: h[1] + 0.5 };
      }

      function cellKey(t) {
        if (t.pos < 0) { return 'y' + t.p + '_' + t.i; }
        if (t.pos <= 50) { return 't' + trackIndex(t.p, t.pos); }
        if (t.pos >= 56) { return 'c' + t.p + '_' + t.i; }
        return 'h' + t.p + '_' + t.pos;
      }

      function layoutTokens() {
        var groups = {}, i, t, k;
        for (i = 0; i < tokens.length; i++) {
          t = tokens[i];
          var key = cellKey(t);
          if (!groups[key]) { groups[key] = []; }
          groups[key].push(t);
        }
        for (k in groups) {
          if (!groups.hasOwnProperty(k)) { continue; }
          var arr = groups[k];
          for (i = 0; i < arr.length; i++) {
            t = arr[i];
            var c = cellOf(t);
            var n = arr.length;
            var ox = 0, oy = 0;
            if (n > 1) {
              var ang = (i / n) * Math.PI * 2 - Math.PI / 2;
              ox = Math.cos(ang) * 0.17;
              oy = Math.sin(ang) * 0.17;
            }
            t.x = (c.c + ox) * CELL;
            t.y = (c.r + oy) * CELL;
          }
        }
      }

      /* ---------- rules ---------- */
      function tokenAt(p, pos) {
        var out = [], i;
        for (i = 0; i < tokens.length; i++) {
          if (tokens[i].p === p && tokens[i].pos === pos) { out.push(tokens[i]); }
        }
        return out;
      }

      function legalMoves(p, d) {
        var out = [], i;
        for (i = 0; i < tokens.length; i++) {
          var t = tokens[i];
          if (t.p !== p) { continue; }
          if (t.pos < 0) {
            if (d === 6) { out.push({ t: t, to: 0 }); }
            continue;
          }
          if (t.pos >= 56) { continue; }
          if (t.pos + d <= 56) { out.push({ t: t, to: t.pos + d }); }
        }
        return out;
      }

      function capturesAt(p, pos) {
        /* opponents standing on the landing cell, unless it is a safe square */
        var out = [], i;
        if (pos > 50) { return out; }
        var idx = trackIndex(p, pos);
        if (SAFE[idx]) { return out; }
        for (i = 0; i < tokens.length; i++) {
          var o = tokens[i];
          if (o.p === p || o.pos < 0 || o.pos > 50) { continue; }
          if (trackIndex(o.p, o.pos) === idx) { out.push(o); }
        }
        return out;
      }

      function hasWon(p) {
        var i, n = 0;
        for (i = 0; i < tokens.length; i++) { if (tokens[i].p === p && tokens[i].pos >= 56) { n++; } }
        return n === 4;
      }

      function moveToken(t, to, done) {
        var from = t.pos, step = from < 0 ? 0 : from;
        var path = [], k;
        if (from < 0) { path.push(0); }
        else {
          for (k = step + 1; k <= to; k++) { path.push(k); }
        }
        var idx = 0;
        function walk() {
          if (idx >= path.length) { finish(); return; }
          t.pos = path[idx];
          idx++;
          layoutTokens();
          UI.beep('tap');
          window.setTimeout(walk, 110);
        }
        function finish() {
          layoutTokens();
          var caps = capturesAt(t.p, t.pos);
          if (caps.length) {
            var j;
            for (j = 0; j < caps.length; j++) {
              caps[j].pos = -1;
              UI.vibrate(30);
            }
            UI.beep('eat');
            msg = UI.t('lu_capture'); msgT = 50;
          } else if (t.pos >= 56) {
            UI.beep('score');
            msg = UI.t('lu_home'); msgT = 50;
          }
          layoutTokens();
          done();
        }
        walk();
      }

      /* ---------- turn flow ---------- */
      function isHuman(p) { return !!humans[p]; }

      function setDieFace(n) {
        var el = root.querySelector('#ludie');
        if (!el) { return; }
        el.className = 'lu-die lu-die-' + (n || 0);
        var pips = '';
        var i;
        for (i = 0; i < 9; i++) {
          var on = false;
          if (n === 1) { on = (i === 4); }
          if (n === 2) { on = (i === 0 || i === 8); }
          if (n === 3) { on = (i === 0 || i === 4 || i === 8); }
          if (n === 4) { on = (i === 0 || i === 2 || i === 6 || i === 8); }
          if (n === 5) { on = (i === 0 || i === 2 || i === 4 || i === 6 || i === 8); }
          if (n === 6) { on = (i === 0 || i === 2 || i === 3 || i === 5 || i === 6 || i === 8); }
          pips += '<i' + (on ? ' class="on"' : '') + '></i>';
        }
        el.innerHTML = pips;
      }

      function updateTop() {
        var who = root.querySelector('#luwho');
        if (!who) { return; }
        var p = active[turn];
        var name = isHuman(p) ? (mode === 'two' || mode === 'four' ? UI.t('lu_player') + ' ' + (p + 1) : UI.t('you'))
          : UI.t('lu_ai') + ' ' + (p + 1);
        who.innerHTML = '<span class="lu-dot" style="background:' + COLORS[p] + '"></span>' + UI.esc(name);
        who.style.borderColor = COLORS[p];
      }

      function updateStatus() {
        updateTop();
        if (over) { return; }
        var line = UI.t('lu_turn') + ': ' + UI.t('lu_player') + ' ' + (active[turn] + 1);
        if (msg) { line += '  ·  ' + msg; }
        api.status(line);
      }

      function nextTurn() {
        if (over) { return; }
        turn = (turn + 1) % active.length;
        dice = 0; rolled = false; sel = -1; legal = [];
        sixes = 0;
        setDieFace(0);
        updateStatus();
        if (!isHuman(active[turn])) { window.setTimeout(aiTurn, 620); }
      }

      function rollDice() {
        if (over || busy) { return; }
        if (rolled) { return; }
        busy = true;
        var ticks = 0;
        var anim = window.setInterval(function () {
          if (over) { window.clearInterval(anim); busy = false; return; }
          setDieFace(1 + Math.floor(Math.random() * 6));
          ticks++;
          if (ticks >= 7) {
            window.clearInterval(anim);
            dice = 1 + Math.floor(Math.random() * 6);
            setDieFace(dice);
            UI.beep('dice');
            UI.vibrate(12);
            busy = false;
            afterRoll();
          }
        }, 55);
      }

      function afterRoll() {
        rolled = true;
        var p = active[turn];
        if (dice === 6) { sixes++; } else { sixes = 0; }
        if (sixes >= 3) {
          msg = UI.t('lu_three_six'); msgT = 60;
          UI.beep('reject');
          updateStatus();
          window.setTimeout(function () { msg = ''; nextTurn(); }, 900);
          return;
        }
        legal = legalMoves(p, dice);
        if (legal.length === 0) {
          msg = UI.t('lu_nomove'); msgT = 50;
          updateStatus();
          window.setTimeout(function () {
            msg = '';
            if (dice === 6) { rolled = false; setDieFace(0); busy = false; updateStatus(); if (!isHuman(active[turn])) { aiTurn(); } }
            else { nextTurn(); }
          }, 820);
          return;
        }
        if (legal.length === 1) {
          window.setTimeout(function () { play(legal[0]); }, 260);
          return;
        }
        if (!isHuman(p)) {
          window.setTimeout(function () { play(aiPick(legal)); }, 420);
          return;
        }
        sel = -1;
        updateStatus();
        UI.beep('select');
      }

      function play(mv) {
        if (!mv) { return; }
        busy = true;
        var t = mv.t, to = mv.to;
        legal = [];
        sel = -1;
        moveToken(t, to, function () {
          busy = false;
          if (hasWon(t.p)) { win(t.p); return; }
          var extra = (dice === 6) || (to >= 56);
          if (extra) {
            rolled = false;
            dice = 0;
            setDieFace(0);
            msg = UI.t('lu_again'); msgT = 40;
            updateStatus();
            if (!isHuman(active[turn])) { window.setTimeout(aiTurn, 520); }
          } else {
            msg = '';
            nextTurn();
          }
        });
      }

      function win(p) {
        over = true;
        var human = isHuman(p);
        var title = human ? (mode === 'ai' ? UI.t('you_win') : UI.t('lu_player') + ' ' + (p + 1) + ' ' + UI.t('lu_won'))
          : (UI.t('lu_ai') + ' ' + (p + 1) + ' ' + UI.t('lu_won'));
        var outcome = human ? 'win' : 'lose';
        if (mode === 'two' || mode === 'four') { outcome = 'win'; }
        api.status(title, outcome === 'win' ? 'status-win' : 'status-lose');
        api.finish({ outcome: outcome, title: title, sub: UI.t('lu_sub') });
      }

      /* ---------- AI ---------- */
      function aiPick(moves) {
        var best = null, bestScore = -1e9, i;
        for (i = 0; i < moves.length; i++) {
          var mv = moves[i], score = 0;
          var t = mv.t;
          if (t.pos < 0) { score += 34; }
          if (mv.to >= 56) { score += 90; }
          else if (mv.to > 50) { score += 42 + (mv.to - 50) * 2; }
          var caps = capturesAt(t.p, mv.to);
          if (caps.length) {
            var k;
            for (k = 0; k < caps.length; k++) { score += 80 + caps[k].pos * 0.6; }
          }
          if (mv.to <= 50 && SAFE[trackIndex(t.p, mv.to)]) { score += 16; }
          /* leaving a square where an opponent sits right behind is risky */
          if (t.pos >= 0 && t.pos <= 50) {
            var idx = trackIndex(t.p, t.pos), j;
            for (j = 0; j < tokens.length; j++) {
              var o = tokens[j];
              if (o.p === t.p || o.pos < 0 || o.pos > 50) { continue; }
              var oi = trackIndex(o.p, o.pos);
              var gap = (idx - oi + 52) % 52;
              if (gap >= 1 && gap <= 6 && !SAFE[idx]) { score += 9; }
            }
          }
          score += mv.to * 0.25;
          if (diff === 'easy') { score += Math.random() * 40; }
          else if (diff === 'medium') { score += Math.random() * 12; }
          if (score > bestScore) { bestScore = score; best = mv; }
        }
        return best;
      }

      function aiTurn() {
        if (over || busy) { return; }
        if (isHuman(active[turn])) { return; }
        rollDice();
      }

      /* ---------- drawing ---------- */
      function rr(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }

      function drawBoard() {
        var i, k;
        ctx.fillStyle = '#0B1626';
        ctx.fillRect(0, 0, W, H);
        /* board base */
        ctx.fillStyle = '#F3F6FB';
        rr(0, 0, W, H, 12);
        ctx.fill();

        /* yards */
        for (k = 0; k < 4; k++) {
          var o = YARD[k];
          ctx.fillStyle = COLORS[k];
          rr(o[1] * CELL, o[0] * CELL, 6 * CELL, 6 * CELL, 10);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.92)';
          rr(o[1] * CELL + CELL * 0.55, o[0] * CELL + CELL * 0.55, CELL * 4.9, CELL * 4.9, 8);
          ctx.fill();
          /* the four parking circles */
          for (i = 0; i < 4; i++) {
            var s = yardSlot(k, i);
            ctx.beginPath();
            ctx.fillStyle = COLORS[k];
            ctx.globalAlpha = 0.22;
            ctx.arc(s.c * CELL, s.r * CELL, CELL * 0.52, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.strokeStyle = COLORS[k];
            ctx.lineWidth = 1.6;
            ctx.arc(s.c * CELL, s.r * CELL, CELL * 0.52, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        /* track cells */
        for (i = 0; i < TRACK.length; i++) {
          var t = TRACK[i];
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(t[1] * CELL, t[0] * CELL, CELL, CELL);
          ctx.strokeStyle = 'rgba(20,40,70,.20)';
          ctx.lineWidth = 1;
          ctx.strokeRect(t[1] * CELL + 0.5, t[0] * CELL + 0.5, CELL - 1, CELL - 1);
        }

        /* coloured start cells + safe stars */
        for (k = 0; k < 4; k++) {
          var st = TRACK[START[k]];
          ctx.fillStyle = COLORS[k];
          ctx.globalAlpha = 0.75;
          ctx.fillRect(st[1] * CELL, st[0] * CELL, CELL, CELL);
          ctx.globalAlpha = 1;
          var ss = TRACK[(START[k] + 8) % 52];
          star(ss[1] * CELL + CELL / 2, ss[0] * CELL + CELL / 2, CELL * 0.30, COLORS[k]);
        }

        /* home columns */
        for (k = 0; k < 4; k++) {
          for (i = 0; i < 6; i++) {
            var h = HOME_COL[k][i];
            ctx.fillStyle = COLORS[k];
            ctx.globalAlpha = 0.85;
            ctx.fillRect(h[1] * CELL, h[0] * CELL, CELL, CELL);
            ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(255,255,255,.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(h[1] * CELL + 0.5, h[0] * CELL + 0.5, CELL - 1, CELL - 1);
          }
        }

        /* centre home triangles */
        var cx = 7.5 * CELL, cy = 7.5 * CELL;
        var tris = [
          [[6, 6], [9, 6], [7.5, 7.5]],
          [[9, 6], [9, 9], [7.5, 7.5]],
          [[9, 9], [6, 9], [7.5, 7.5]],
          [[6, 9], [6, 6], [7.5, 7.5]]
        ];
        for (k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(tris[k][0][0] * CELL, tris[k][0][1] * CELL);
          ctx.lineTo(tris[k][1][0] * CELL, tris[k][1][1] * CELL);
          ctx.lineTo(tris[k][2][0] * CELL, tris[k][2][1] * CELL);
          ctx.closePath();
          ctx.fillStyle = COLORS[k];
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.65)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.arc(cx, cy, CELL * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }

      function star(x, y, r, color) {
        ctx.beginPath();
        var i, a;
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5;
          var rad = i % 2 === 0 ? r : r * 0.45;
          if (i === 0) { ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
          else { ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
        }
        ctx.closePath();
        ctx.fillStyle = 'rgba(20,40,70,.35)';
        ctx.fill();
      }

      function drawTokens() {
        var i;
        for (i = 0; i < tokens.length; i++) {
          var t = tokens[i];
          var r = CELL * 0.34;
          var movable = false, k;
          for (k = 0; k < legal.length; k++) { if (legal[k].t === t) { movable = true; } }
          if (movable && isHuman(active[turn]) && !busy) {
            ctx.beginPath();
            ctx.strokeStyle = 'rgba(232,184,75,.95)';
            ctx.lineWidth = 2.4;
            ctx.arc(t.x, t.y, r + 3.5, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.fillStyle = 'rgba(0,0,0,.28)';
          ctx.arc(t.x + 1, t.y + 1.6, r, 0, Math.PI * 2);
          ctx.fill();
          var g = ctx.createRadialGradient(t.x - r * 0.35, t.y - r * 0.4, r * 0.2, t.x, t.y, r);
          g.addColorStop(0, '#FFFFFF');
          g.addColorStop(0.35, COLORS[t.p]);
          g.addColorStop(1, DARK[t.p]);
          ctx.beginPath();
          ctx.fillStyle = g;
          ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(255,255,255,.85)';
          ctx.lineWidth = 1.2;
          ctx.arc(t.x, t.y, r * 0.58, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      function drawMsg() {
        if (msgT <= 0 || !msg) { return; }
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        var w = Math.min(W - 40, ctx.measureText(msg).width + 34);
        ctx.fillStyle = 'rgba(8,16,28,.86)';
        rr(W / 2 - w / 2, H - 56, w, 34, 10);
        ctx.fill();
        ctx.fillStyle = '#E8B84B';
        ctx.fillText(msg, W / 2, H - 33);
      }

      function draw() {
        drawBoard();
        drawTokens();
        drawMsg();
      }

      function loop() {
        if (msgT > 0) { msgT--; if (msgT === 0) { msg = ''; updateStatus(); } }
        draw();
        if (!over) {
          raf = window.requestAnimationFrame ? window.requestAnimationFrame(loop) : window.setTimeout(loop, 24);
        }
      }

      /* ---------- input ---------- */
      function pickToken(x, y) {
        var best = null, bd = 1e9, i;
        for (i = 0; i < legal.length; i++) {
          var t = legal[i].t;
          var dx = x - t.x, dy = y - t.y;
          var d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = legal[i]; }
        }
        return bd < (CELL * 1.4) * (CELL * 1.4) ? best : null;
      }

      function toLocal(ev) {
        var r = cv.getBoundingClientRect();
        var t = ev.touches && ev.touches[0] ? ev.touches[0] : ev;
        return { x: (t.clientX - r.left) * (W / r.width), y: (t.clientY - r.top) * (H / r.height) };
      }

      function onTap(ev) {
        if (over) { return; }
        ev.preventDefault();
        var p = toLocal(ev);
        if (!isHuman(active[turn])) { return; }
        if (!rolled) { rollDice(); return; }
        if (legal.length === 0) { return; }
        var mv = pickToken(p.x, p.y);
        if (mv) { play(mv); }
      }

      cv.addEventListener('click', onTap, false);
      cv.addEventListener('touchstart', onTap, false);

      var diceEl = root.querySelector('#ludice');
      diceEl.onclick = function () {
        if (over || busy) { return; }
        if (!isHuman(active[turn])) { return; }
        if (rolled) { return; }
        rollDice();
      };

      /* ---------- go ---------- */
      buildTokens();
      setDieFace(0);
      updateStatus();
      fitCanvas();
      draw();
      loop();
      if (!isHuman(active[turn])) { window.setTimeout(aiTurn, 700); }

      return {
        hint: function () {
          UI.toast(UI.t('lu_hint'));
        },
        destroy: function () {
          over = true;
          if (raf && window.cancelAnimationFrame) { window.cancelAnimationFrame(raf); }
          cv.removeEventListener('click', onTap, false);
          cv.removeEventListener('touchstart', onTap, false);
        }
      };
    }
  };
})();
