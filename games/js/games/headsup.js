/* Guess the Word (خمّن الكلمة): the party game where the phone is held up and the team describes the word.
   Two teams take turns; correct words score, skips do not. ES5 only, words from the app's WordBank. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.headsup = {
  start: function (root, opts, api) {
    var ROUNDS_EACH = 3;
    var SECS = 60;

    var lang = 'ar';
    var scores = [0, 0];
    var turn = 0, round = 1, left = SECS, timer = null;
    var phase = 'ready';        /* ready | play | turnend | over */
    var deck = [], cur = null, correct = 0, skipped = 0, over = false, dead = false;
    var lastCat = null;

    function T(k) { return UI.t(k); }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function teamName(i) { return i === 0 ? T('hs_team1') : T('hs_team2'); }

    root.innerHTML = '<div class="hs-wrap">' +
      '<div class="hs-top"><span class="hs-team" id="hsteam"></span>' +
      '<span class="hs-round" id="hsround"></span>' +
      '<span class="hs-score" id="hsscore" dir="ltr"></span></div>' +
      '<div class="hs-bar"><i id="hsbar"></i></div>' +
      '<div class="hs-card" id="hscard">' +
      '<div class="hs-cat" id="hscat"></div>' +
      '<div class="hs-word" id="hsword"></div>' +
      '<div class="hs-count" id="hscount"></div>' +
      '</div>' +
      '<div class="hs-actions" id="hsactions">' +
      '<button type="button" class="hs-btn hs-skip" id="hsskip">' + UI.esc(T('hs_skip')) + '</button>' +
      '<button type="button" class="hs-btn hs-ok" id="hsok">' + UI.esc(T('hs_ok')) + '</button>' +
      '</div>' +
      '<button type="button" class="btn btn-gold hs-start" id="hsstart"></button>' +
      '</div>';

    var teamEl = root.querySelector('#hsteam');
    var roundEl = root.querySelector('#hsround');
    var scoreEl = root.querySelector('#hsscore');
    var barEl = root.querySelector('#hsbar');
    var catEl = root.querySelector('#hscat');
    var wordEl = root.querySelector('#hsword');
    var countEl = root.querySelector('#hscount');
    var okEl = root.querySelector('#hsok');
    var skipEl = root.querySelector('#hsskip');
    var startEl = root.querySelector('#hsstart');

    function buildDeck() {
      lang = (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en';
      deck = [];
      var i, j, list, w;
      for (i = 0; i < WordBank.cats.length; i++) {
        list = WordBank.cats[i].w[lang];
        for (j = 0; j < list.length; j++) {
          w = list[j];
          if (w.length <= 9) { deck.push({ word: w, cat: WordBank.cats[i] }); }
        }
      }
      /* shuffle */
      var k, t;
      for (k = deck.length - 1; k > 0; k--) { t = rnd(k + 1); var tmp = deck[k]; deck[k] = deck[t]; deck[t] = tmp; }
    }

    function nextCard() {
      var guard = 0;
      while (guard < 40) {
        guard++;
        if (!deck.length) { buildDeck(); }
        cur = deck.pop();
        if (!cur) { break; }
        if (lastCat && cur.cat.key === lastCat && deck.length > 3) { deck.unshift(cur); continue; }
        break;
      }
      if (cur) { lastCat = cur.cat.key; }
      catEl.textContent = cur ? WordBank.catName(cur.cat, lang) : '';
      wordEl.textContent = cur ? cur.word : '';
      wordEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      countEl.textContent = T('hs_correct') + ' ' + correct + '  ·  ' + T('hs_skipped') + ' ' + skipped;
    }

    function render() {
      teamEl.textContent = teamName(turn);
      roundEl.textContent = T('hs_round') + ' ' + Math.min(round, ROUNDS_EACH * 2) + '/' + (ROUNDS_EACH * 2);
      scoreEl.textContent = scores[0] + ' : ' + scores[1];
      var pct = Math.max(0, Math.round((left / SECS) * 100));
      barEl.style.width = pct + '%';
      barEl.className = left <= 10 ? 'hs-low' : '';
      var playing = phase === 'play';
      okEl.disabled = !playing;
      skipEl.disabled = !playing;
      startEl.style.display = playing ? 'none' : '';
      if (phase === 'ready') {
        startEl.textContent = T('hs_start') + ' ' + teamName(turn);
        catEl.textContent = '';
        wordEl.textContent = T('hs_how');
        wordEl.className = 'hs-word hs-how';
        countEl.textContent = T('hs_rule');
        api.status(T('hs_ready'), '');
      } else if (phase === 'play') {
        wordEl.className = 'hs-word';
        api.status(T('hs_play') + '  ·  ' + left + 's', '');
      } else if (phase === 'turnend') {
        wordEl.className = 'hs-word hs-how';
        api.status(T('hs_turnend'), '');
      }
    }

    function startTurn() {
      buildDeckIfNeeded();
      correct = 0;
      skipped = 0;
      left = SECS;
      phase = 'play';
      nextCard();
      render();
      if (timer) { window.clearInterval(timer); }
      timer = window.setInterval(function () {
        if (dead || over || phase !== 'play') { return; }
        left--;
        if (left <= 0) {
          left = 0;
          render();
          endTurn();
          return;
        }
        if (left <= 5) { SFX.play('tap'); }
        render();
      }, 1000);
      SFX.play('tap');
    }

    function buildDeckIfNeeded() { if (!deck.length) { buildDeck(); } }

    function endTurn() {
      if (timer) { window.clearInterval(timer); }
      phase = 'turnend';
      scores[turn] += correct;
      SFX.play(correct > 0 ? 'score' : 'lose');
      UI.vibrate(20);
      wordEl.textContent = T('hs_turnscore') + ' ' + correct;
      countEl.textContent = T('hs_skipped') + ' ' + skipped;
      catEl.textContent = '';
      render();
      if (round >= ROUNDS_EACH * 2) {
        over = true;
        window.setTimeout(function () {
          if (dead) { return; }
          var win = scores[0] === scores[1] ? -1 : (scores[0] > scores[1] ? 0 : 1);
          api.finish({
            outcome: win === -1 ? 'draw' : (win === 0 ? 'win' : 'lose'),
            title: win === -1 ? T('hs_draw') : (teamName(win) + ' ' + T('hs_wins')),
            sub: teamName(0) + ' ' + scores[0] + '  ·  ' + teamName(1) + ' ' + scores[1]
          });
        }, 1400);
        return;
      }
      startEl.textContent = T('hs_next') + ' ' + teamName(1 - turn);
      startEl.style.display = '';
    }

    function nextTurn() {
      round++;
      turn = 1 - turn;
      phase = 'ready';
      cur = null;
      render();
    }

    okEl.onclick = function () {
      if (phase !== 'play' || over) { return; }
      correct++;
      SFX.play('coin');
      UI.vibrate(8);
      nextCard();
      countEl.textContent = T('hs_correct') + ' ' + correct + '  ·  ' + T('hs_skipped') + ' ' + skipped;
    };
    skipEl.onclick = function () {
      if (phase !== 'play' || over) { return; }
      skipped++;
      SFX.play('flip');
      nextCard();
      countEl.textContent = T('hs_correct') + ' ' + correct + '  ·  ' + T('hs_skipped') + ' ' + skipped;
    };
    startEl.onclick = function () {
      if (over || dead) { return; }
      if (phase === 'ready') { startTurn(); return; }
      if (phase === 'turnend') { nextTurn(); return; }
    };

    buildDeck();
    render();

    return {
      hint: function () { UI.toast(T('hs_tip')); },
      destroy: function () {
        dead = true;
        over = true;
        if (timer) { window.clearInterval(timer); }
      }
    };
  }
};
