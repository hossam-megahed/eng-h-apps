/* Colour reaction: a target colour is named, colours flash one after another, tap only when the
   target colour is showing. Every correct tap scores a point; the score is compared with the best. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.reaction = {
  start: function (root, opts, api) {
    var COLORS = [
      { key: 'rc_red', hex: '#E86A5D' },
      { key: 'rc_blue', hex: '#6FB1E8' },
      { key: 'rc_green', hex: '#4ED07C' },
      { key: 'rc_yellow', hex: '#E8B84B' },
      { key: 'rc_purple', hex: '#B98CFF' },
      { key: 'rc_orange', hex: '#F08A3C' }
    ];
    var TOTAL = 30;                 /* seconds */
    var st = Store.get();
    if (!st.best) { st.best = {}; }
    var best = st.best.reactionColor || 0;

    var score = 0, streak = 0, bestStreak = 0, hits = 0, misses = 0;
    var target = 0, shown = 1, timeLeft = TOTAL, running = false, over = false;
    var tickTimer = null, clockTimer = null, tickMs = 820;

    function T(k) { return UI.t(k); }

    root.innerHTML = '<div class="rc-wrap">' +
      '<div class="rc-target"><span class="rc-tlbl">' + T('rc_tap') + '</span>' +
      '<span class="rc-chip" id="rcchip"></span><span class="rc-name" id="rcname"></span></div>' +
      '<button type="button" class="rc-tile" id="rctile"><span class="rc-tilelbl" id="rctilelbl"></span></button>' +
      '<div class="rc-hud"><span class="rc-stat">' + T('rc_score') + ' <b id="rcscore" dir="ltr">0</b></span>' +
      '<span class="rc-stat">' + T('rc_time') + ' <b id="rctime" dir="ltr">30</b></span>' +
      '<span class="rc-stat">' + T('rc_best') + ' <b id="rcbest" dir="ltr">' + best + '</b></span></div>' +
      '<div class="rc-bar"><button type="button" class="rc-start" id="rcstart">' + T('rc_start') + '</button></div>' +
      '</div>';

    var chipEl = root.querySelector('#rcchip'), nameEl = root.querySelector('#rcname');
    var tileEl = root.querySelector('#rctile'), tileLblEl = root.querySelector('#rctilelbl');
    var scoreEl = root.querySelector('#rcscore'), timeEl = root.querySelector('#rctime');
    var bestEl = root.querySelector('#rcbest'), startEl = root.querySelector('#rcstart');

    function pickTarget(avoid) {
      var n = Math.floor(Math.random() * COLORS.length);
      if (avoid !== undefined && n === avoid) { n = (n + 1) % COLORS.length; }
      return n;
    }

    function paint() {
      chipEl.style.background = COLORS[target].hex;
      nameEl.innerHTML = UI.esc(T(COLORS[target].key));
      tileEl.style.background = COLORS[shown].hex;
      tileEl.className = 'rc-tile' + (running ? '' : ' rc-idle');
      tileLblEl.innerHTML = running ? '' : UI.esc(T('rc_ready'));
      scoreEl.innerHTML = String(score);
      timeEl.innerHTML = String(timeLeft);
      bestEl.innerHTML = String(best);
      if (!over) {
        api.status(T('rc_score') + ' ' + score + '  ·  ' + T('rc_best') + ' ' + best + '  ·  ' + timeLeft + 's');
      }
    }

    function newTarget() {
      target = pickTarget(shown);
      paint();
    }

    function flash(cls) {
      tileEl.className = 'rc-tile ' + cls;
      window.setTimeout(function () { if (!over) { tileEl.className = 'rc-tile'; } }, 160);
    }

    function tick() {
      if (!running || over) { return; }
      var n = Math.floor(Math.random() * COLORS.length);
      /* the target colour should keep showing up, but not on every tick */
      if (Math.random() < 0.34) { n = target; }
      else if (n === target) { n = (n + 1) % COLORS.length; }
      shown = n;
      paint();
      /* the game speeds up as the score grows */
      tickMs = Math.max(340, 820 - score * 18);
      tickTimer = window.setTimeout(tick, tickMs);
    }

    function start() {
      if (running || over) { return; }
      score = 0; streak = 0; bestStreak = 0; hits = 0; misses = 0;
      timeLeft = TOTAL; running = true; tickMs = 820;
      startEl.style.display = 'none';
      target = pickTarget();
      shown = pickTarget(target);
      paint();
      SFX.play('tap');
      tickTimer = window.setTimeout(tick, tickMs);
      clockTimer = window.setInterval(function () {
        if (!running || over) { return; }
        timeLeft--;
        paint();
        if (timeLeft <= 5 && timeLeft > 0) { SFX.play('tap'); }
        if (timeLeft <= 0) { finish(); }
      }, 1000);
    }

    function tap() {
      if (!running || over) { return; }
      if (shown === target) {
        score++; hits++; streak++;
        if (streak > bestStreak) { bestStreak = streak; }
        SFX.play('coin');
        flash('rc-good');
        newTarget();
        /* a fresh colour right away so the hunt continues */
        shown = pickTarget(target);
        paint();
      } else {
        misses++;
        streak = 0;
        if (score > 0) { score--; }
        SFX.play('reject');
        flash('rc-bad');
        paint();
      }
    }

    function finish() {
      if (over) { return; }
      over = true; running = false;
      if (tickTimer) { window.clearTimeout(tickTimer); }
      if (clockTimer) { window.clearInterval(clockTimer); }
      var record = score > best;
      if (record) {
        best = score;
        st.best.reactionColor = best;
        Store.save();
      }
      paint();
      bestEl.innerHTML = String(best);
      SFX.play(record ? 'win' : (score > 0 ? 'score' : 'lose'));
      api.finish({
        outcome: record && score > 0 ? 'win' : 'lose',
        title: record && score > 0 ? T('rc_record') : T('rc_over'),
        sub: T('rc_score') + ' ' + score + '  ·  ' + T('rc_best') + ' ' + best
      });
    }

    tileEl.addEventListener('click', function (ev) {
      ev.preventDefault();
      tap();
    }, false);
    startEl.addEventListener('click', function (ev) {
      ev.preventDefault();
      start();
    }, false);

    window.__rcState = function () {
      return { score: score, target: target, shown: shown, timeLeft: timeLeft, running: running, over: over, hits: hits, misses: misses, best: best };
    };
    window.__rcTap = function () { tap(); };
    window.__rcStart = function () { start(); };

    paint();
    api.status(T('rc_score') + ' 0  ·  ' + T('rc_best') + ' ' + best + '  ·  ' + T('rc_press'));
    return { destroy: function () {
      running = false;
      if (tickTimer) { window.clearTimeout(tickTimer); }
      if (clockTimer) { window.clearInterval(clockTimer); }
    } };
  }
};
