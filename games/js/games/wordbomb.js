/* Word Bomb (قنبلة الكلمات): a party game for two teams. Name a word in the category and pass the
   phone before the bomb goes off. The timer is hidden on purpose, exactly like the table game. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.wordbomb = {
  start: function (root, opts, api) {
    var TARGET = 3;
    var teams = [0, 0];
    var turn = 0, over = false, dead = false, timer = null, left = 0, total = 0;
    var phase = 'ready';        /* ready | play | boom */
    var cat = null, round = 1, ticked = 0;

    function T(k) { return UI.t(k); }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function teamName(i) { return i === 0 ? T('wb_team1') : T('wb_team2'); }

    root.innerHTML = '<div class="wb-wrap">' +
      '<div class="wb-score"><span class="wb-t" id="wb0"></span>' +
      '<span class="wb-vs">' + UI.esc(T('wb_vs')) + '</span>' +
      '<span class="wb-t" id="wb1"></span></div>' +
      '<div class="wb-cat" id="wbcat"></div>' +
      '<div class="wb-bomb" id="wbbomb"><svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="46" cy="58" r="26" fill="#1B2330" stroke="#3A4761" stroke-width="3"/>' +
      '<rect x="56" y="28" width="10" height="10" rx="2" fill="#3A4761"/>' +
      '<path d="M62 30c8-10 16 2 22-8" fill="none" stroke="#E8B84B" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="86" cy="20" r="4" fill="#E8B84B" id="wbspark"/>' +
      '<ellipse cx="40" cy="50" rx="6" ry="4" fill="rgba(255,255,255,.18)"/>' +
      '</svg></div>' +
      '<div class="wb-turn" id="wbturn"></div>' +
      '<div class="wb-feed" id="wbfeed"></div>' +
      '<button type="button" class="btn btn-gold wb-go" id="wbgo"></button>' +
      '</div>';

    var t0 = root.querySelector('#wb0');
    var t1 = root.querySelector('#wb1');
    var catEl = root.querySelector('#wbcat');
    var bombEl = root.querySelector('#wbbomb');
    var turnEl = root.querySelector('#wbturn');
    var feedEl = root.querySelector('#wbfeed');
    var goEl = root.querySelector('#wbgo');

    function render() {
      t0.textContent = teamName(0) + ' ' + teams[0];
      t1.textContent = teamName(1) + ' ' + teams[1];
      t0.className = 'wb-t' + (turn === 0 && phase === 'play' ? ' wb-on' : '');
      t1.className = 'wb-t' + (turn === 1 && phase === 'play' ? ' wb-on' : '');
      catEl.textContent = cat ? T('wb_say') + ' ' + WordBank.catName(cat, (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en') : '';
      if (phase === 'boom') {
        turnEl.textContent = '';
      } else if (phase === 'ready') {
        turnEl.textContent = T('wb_how');
        goEl.textContent = T('wb_start');
        goEl.disabled = false;
        api.status(T('wb_ready'), '');
      } else if (phase === 'play') {
        turnEl.textContent = T('wb_turn') + ' ' + teamName(turn);
        goEl.textContent = T('wb_pass');
        goEl.disabled = false;
        api.status(T('wb_play') + '  ·  ' + T('wb_round') + ' ' + round, '');
      }
    }

    function newCat() {
      var cats = WordBank.cats;
      var next = cats[rnd(cats.length)];
      if (cat && cats.length > 1) {
        var guard = 0;
        while (next.key === cat.key && guard < 20) { next = cats[rnd(cats.length)]; guard++; }
      }
      cat = next;
    }

    function startRound() {
      newCat();
      phase = 'play';
      total = 9 + rnd(12);        /* the fuse is between 9 and 20 seconds */
      left = total;
      ticked = 0;
      bombEl.className = 'wb-bomb';
      feedEl.textContent = '';
      render();
      if (timer) { window.clearInterval(timer); }
      timer = window.setInterval(tick, 1000);
      SFX.play('tap');
    }

    function tick() {
      if (dead || over || phase !== 'play') { return; }
      left--;
      ticked++;
      /* the bomb only shows how close it is, never the exact second */
      var ratio = 1 - left / total;
      if (ratio > 0.45) { bombEl.className = 'wb-bomb wb-hot'; }
      if (ratio > 0.75) { bombEl.className = 'wb-bomb wb-hot wb-hotter'; }
      if (left <= 6) {
        bombEl.className = 'wb-bomb wb-hot wb-hotter wb-tick';
        SFX.play('tap');
        UI.vibrate(6);
      } else if (left <= 10) {
        SFX.play('tap');
      }
      if (left <= 0) { boom(); }
    }

    function boom() {
      if (timer) { window.clearInterval(timer); }
      phase = 'boom';
      var loser = turn;
      teams[1 - loser]++;
      SFX.play('lose');
      UI.vibrate(60);
      bombEl.className = 'wb-bomb wb-boom';
      feedEl.textContent = T('wb_boom') + '  ·  ' + teamName(loser) + ' ' + T('wb_lost');
      render();
      if (teams[1 - loser] >= TARGET) {
        over = true;
        api.status(teamName(1 - loser) + ' ' + T('wb_wins'), 'status-win');
        api.finish({
          outcome: 'win',
          title: teamName(1 - loser) + ' ' + T('wb_wins'),
          /* the shell rewrites a bare "a - b" into player labels, so the teams are named here */
          sub: teamName(0) + ' ' + teams[0] + '  ·  ' + teamName(1) + ' ' + teams[1]
        });
        return;
      }
      round++;
      goEl.textContent = T('wb_next');
      goEl.disabled = false;
    }

    goEl.onclick = function () {
      if (over || dead) { return; }
      if (phase === 'ready') { startRound(); return; }
      if (phase === 'boom') {
        turn = 1 - turn;
        startRound();
        return;
      }
      /* pass the phone: the same fuse keeps burning, it never resets */
      turn = 1 - turn;
      SFX.play('flip');
      UI.vibrate(10);
      render();
    };

    render();

    return {
      hint: function () { UI.toast(T('wb_tip')); },
      destroy: function () {
        dead = true;
        over = true;
        if (timer) { window.clearInterval(timer); }
      }
    };
  }
};
