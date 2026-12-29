/* Word Scramble (خربطة الحروف): rebuild the scrambled word before the clock runs out. ES5 only.
   Words come from the app's own WordBank, so the hint is the word's category. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.scramble = {
  start: function (root, opts, api) {
    var diff = (opts && opts.diff) || 'medium';
    var ROUNDS = 6;
    var SECS = diff === 'easy' ? 60 : (diff === 'hard' ? 25 : 40);
    var NEED = diff === 'easy' ? 4 : (diff === 'hard' ? 4 : 4);

    var lang = 'ar';
    var entry = null, word = '', tiles = [], slots = [], wrongSlots = [];
    var round = 1, wins = 0, left = SECS, timer = null, over = false, busy = false, dead = false;
    var skips = diff === 'easy' ? 3 : (diff === 'hard' ? 1 : 2);

    function T(k) { return UI.t(k); }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = rnd(i + 1); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }

    root.innerHTML = '<div class="sc-wrap">' +
      '<div class="sc-top"><span class="sc-chip" id="scround"></span>' +
      '<span class="sc-chip sc-cat" id="sccat"></span>' +
      '<span class="sc-chip sc-time" id="sctime" dir="ltr"></span></div>' +
      '<div class="sc-slots" id="scslots"></div>' +
      '<div class="sc-tiles" id="sctiles"></div>' +
      '<div class="sc-bar">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="scskip">' + UI.esc(T('sc_skip')) + '</button>' +
      '<span class="sc-skipn" id="scskipn"></span>' +
      '</div>' +
      '</div>';

    var slotsEl = root.querySelector('#scslots');
    var tilesEl = root.querySelector('#sctiles');
    var roundEl = root.querySelector('#scround');
    var catEl = root.querySelector('#sccat');
    var timeEl = root.querySelector('#sctime');
    var skipEl = root.querySelector('#scskip');
    var skipnEl = root.querySelector('#scskipn');

    function newWord() {
      lang = (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en';
      var pick = WordBank.pick(lang, 4, 8);
      entry = pick;
      word = pick.word;
      var chars = word.split(''), shuffled = shuffle(chars.slice()), guard = 0;
      while (shuffled.join('') === word && guard < 20) { shuffled = shuffle(chars.slice()); guard++; }
      tiles = [];
      var i;
      for (i = 0; i < shuffled.length; i++) { tiles.push({ ch: shuffled[i], used: false }); }
      slots = [];
      for (i = 0; i < word.length; i++) { slots.push(null); }
      wrongSlots = [];
      left = SECS;
      busy = false;
      render();
      startTimer();
    }

    function render() {
      var i, html = '', ch;
      for (i = 0; i < slots.length; i++) {
        ch = slots[i];
        /* a slot holds {t: tileIndex, ch: letter}, so print its letter and never the object */
        html += '<button type="button" class="sc-slot' + (ch ? ' sc-full' : '') + (wrongSlots[i] ? ' sc-bad' : '') +
          '" data-i="' + i + '">' + (ch ? UI.esc(ch.ch) : '') + '</button>';
      }
      slotsEl.innerHTML = html;
      slotsEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      var ss = slotsEl.querySelectorAll('.sc-slot'), k;
      for (k = 0; k < ss.length; k++) { ss[k].onclick = onSlot; }

      html = '';
      for (i = 0; i < tiles.length; i++) {
        html += '<button type="button" class="sc-tile' + (tiles[i].used ? ' sc-used' : '') +
          '" data-t="' + i + '">' + UI.esc(tiles[i].ch) + '</button>';
      }
      tilesEl.innerHTML = html;
      var ts = tilesEl.querySelectorAll('.sc-tile'), j;
      for (j = 0; j < ts.length; j++) { ts[j].onclick = onTile; }

      roundEl.textContent = T('sc_word') + ' ' + round + '/' + ROUNDS;
      catEl.textContent = WordBank.catName(entry.cat, lang);
      timeEl.textContent = left + 's';
      timeEl.className = 'sc-chip sc-time' + (left <= 10 ? ' sc-low' : '');
      skipnEl.textContent = T('sc_skips') + ' ' + skips;
      skipEl.disabled = skips <= 0 || busy;
      api.status(T('sc_build'), '');
    }

    function startTimer() {
      if (timer) { window.clearInterval(timer); }
      timer = window.setInterval(function () {
        if (dead || over || busy) { return; }
        left--;
        if (left <= 0) { left = 0; render(); timeUp(); return; }
        render();
      }, 1000);
    }

    function onTile() {
      if (over || busy) { return; }
      var i = parseInt(this.getAttribute('data-t'), 10);
      if (tiles[i].used) { return; }
      var s = -1, k;
      for (k = 0; k < slots.length; k++) { if (slots[k] === null) { s = k; break; } }
      if (s < 0) { return; }
      tiles[i].used = true;
      slots[s] = { t: i, ch: tiles[i].ch };
      SFX.play('tap');
      wrongSlots = [];
      render();
      checkFull();
    }

    function onSlot() {
      if (over || busy) { return; }
      var i = parseInt(this.getAttribute('data-i'), 10);
      if (!slots[i]) { return; }
      tiles[slots[i].t].used = false;
      slots[i] = null;
      wrongSlots = [];
      SFX.play('flip');
      render();
    }

    function filled() {
      var k;
      for (k = 0; k < slots.length; k++) { if (!slots[k]) { return false; } }
      return true;
    }

    function checkFull() {
      if (!filled()) { return; }
      var made = '', k;
      for (k = 0; k < slots.length; k++) { made += slots[k].ch; }
      if (WordBank.normWord(made) === WordBank.normWord(word)) { solve(); return; }
      busy = true;
      wrongSlots = [];
      for (k = 0; k < slots.length; k++) { wrongSlots.push(true); }
      render();
      SFX.play('reject');
      UI.vibrate(25);
      window.setTimeout(function () {
        if (dead) { return; }
        var i;
        for (i = 0; i < slots.length; i++) {
          if (slots[i]) { tiles[slots[i].t].used = false; }
          slots[i] = null;
        }
        wrongSlots = [];
        busy = false;
        render();
      }, 520);
    }

    function solve() {
      busy = true;
      wins++;
      if (timer) { window.clearInterval(timer); }
      SFX.play('win');
      UI.vibrate(20);
      slotsEl.className = 'sc-slots sc-ok';
      api.status(T('sc_got') + '  ' + word, 'status-win');
      window.setTimeout(function () { if (!dead) { nextWord(); } }, 950);
    }

    function timeUp() {
      busy = true;
      if (timer) { window.clearInterval(timer); }
      SFX.play('lose');
      UI.vibrate(30);
      api.status(T('sc_was') + ' ' + word, 'status-lose');
      var i;
      for (i = 0; i < slots.length; i++) { slots[i] = { t: -1, ch: word.charAt(i) }; }
      slotsEl.className = 'sc-slots sc-miss';
      render();
      window.setTimeout(function () { if (!dead) { nextWord(); } }, 1400);
    }

    function nextWord() {
      if (dead) { return; }
      round++;
      slotsEl.className = 'sc-slots';
      if (round > ROUNDS) { finishGame(); return; }
      newWord();
    }

    function finishGame() {
      over = true;
      if (timer) { window.clearInterval(timer); }
      var won = wins >= NEED;
      api.finish({
        outcome: won ? 'win' : 'lose',
        title: won ? T('sc_win') : T('sc_lose'),
        sub: T('sc_solved') + ' ' + wins + ' ' + T('sc_of') + ' ' + ROUNDS
      });
    }

    skipEl.onclick = function () {
      if (over || busy || skips <= 0) { return; }
      skips--;
      SFX.play('flip');
      UI.toast(T('sc_was') + ' ' + word);
      busy = true;
      if (timer) { window.clearInterval(timer); }
      window.setTimeout(function () { if (!dead) { nextWord(); } }, 700);
    };

    newWord();

    return {
      hint: function () {
        if (over || busy) { UI.toast(UI.t('hint_used')); return; }
        /* put the next letter in place: the first slot that is empty or wrong */
        var k, i;
        for (k = 0; k < slots.length; k++) {
          if (!slots[k] || slots[k].ch !== word.charAt(k)) { break; }
        }
        if (k >= slots.length) { return; }
        var want = word.charAt(k);
        for (i = 0; i < tiles.length; i++) {
          if (!tiles[i].used && tiles[i].ch === want) {
            if (slots[k]) { tiles[slots[k].t].used = false; }
            tiles[i].used = true;
            slots[k] = { t: i, ch: want };
            wrongSlots = [];
            SFX.play('place');
            render();
            checkFull();
            return;
          }
        }
        UI.toast(T('sc_cat_hint') + ' ' + WordBank.catName(entry.cat, lang));
      },
      destroy: function () {
        dead = true;
        over = true;
        if (timer) { window.clearInterval(timer); }
      }
    };
  }
};
