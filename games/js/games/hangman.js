/* Hangman (المشنقة): guess the word letter by letter, six misses and the figure is done. ES5 only.
   Words come from the app's own WordBank (ten categories, Arabic and English). */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.hangman = {
  start: function (root, opts, api) {
    var diff = (opts && opts.diff) || 'medium';
    var ALLOWED = diff === 'easy' ? 8 : (diff === 'hard' ? 5 : 6);
    var ROUNDS = 5;

    var lang = 'ar';
    var entry = null, word = '', norm = '', guessed = {}, wrong = 0;
    var round = 1, wins = 0, over = false, busy = false, dead = false;
    var hintUsed = false;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function T(k) { return UI.t(k); }

    root.innerHTML = '<div class="hm-wrap">' +
      '<div class="hm-top">' +
      '<span class="hm-chip" id="hmround"></span>' +
      '<span class="hm-chip hm-cat" id="hmcat"></span>' +
      '<span class="hm-chip hm-miss" id="hmmiss"></span>' +
      '</div>' +
      '<svg class="hm-art" viewBox="0 0 120 150" xmlns="http://www.w3.org/2000/svg">' +
      '<g class="hm-frame">' +
      '<path d="M14 142h64" />' +
      '<path d="M34 142V18" />' +
      '<path d="M34 18h44" />' +
      '<path d="M78 18v16" />' +
      '<path d="M34 40l16-16" />' +
      '</g>' +
      '<g class="hm-part hm-p1"><circle cx="78" cy="46" r="12"/></g>' +
      '<g class="hm-part hm-p2"><path d="M78 58v34"/></g>' +
      '<g class="hm-part hm-p3"><path d="M78 66l-16 14"/></g>' +
      '<g class="hm-part hm-p4"><path d="M78 66l16 14"/></g>' +
      '<g class="hm-part hm-p5"><path d="M78 92l-13 20"/></g>' +
      '<g class="hm-part hm-p6"><path d="M78 92l13 20"/></g>' +
      '<g class="hm-part hm-p7"><circle cx="73" cy="43" r="1.8" class="hm-eye"/></g>' +
      '<g class="hm-part hm-p8"><circle cx="83" cy="43" r="1.8" class="hm-eye"/></g>' +
      '</svg>' +
      '<div class="hm-word" id="hmword"></div>' +
      '<div class="hm-keys" id="hmkeys"></div>' +
      '</div>';

    var wordEl = root.querySelector('#hmword');
    var keysEl = root.querySelector('#hmkeys');
    var roundEl = root.querySelector('#hmround');
    var catEl = root.querySelector('#hmcat');
    var missEl = root.querySelector('#hmmiss');
    var artParts = [];
    var i;
    for (i = 1; i <= 8; i++) { artParts.push(root.querySelector('.hm-p' + i)); }

    function letters() { return WordBank.letters(lang); }

    function newWord() {
      var lng = (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en';
      lang = lng;
      var pick = WordBank.pick(lang, 3, 9);
      entry = pick;
      word = pick.word;
      norm = WordBank.normWord(word);
      guessed = {};
      wrong = 0;
      hintUsed = false;
      renderKeys();
      renderWord();
      renderArt();
      renderHud();
    }

    function solvedLetters() {
      var out = {}, i, ch;
      for (i = 0; i < word.length; i++) {
        ch = WordBank.norm(word.charAt(i));
        if (guessed[ch]) { out[i] = true; }
      }
      return out;
    }
    function isSolved() {
      var i;
      for (i = 0; i < norm.length; i++) { if (!guessed[norm.charAt(i)]) { return false; } }
      return true;
    }

    function renderWord() {
      var html = '', i, ch, shown, cls;
      for (i = 0; i < word.length; i++) {
        ch = word.charAt(i);
        shown = !!guessed[WordBank.norm(ch)];
        cls = 'hm-slot' + (shown ? ' hm-on' : '');
        html += '<span class="' + cls + '">' + (shown ? UI.esc(ch) : '') + '</span>';
      }
      wordEl.innerHTML = html;
      wordEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
    }

    function renderKeys() {
      var ls = letters(), html = '', i, ch, cls;
      for (i = 0; i < ls.length; i++) {
        ch = ls[i];
        cls = 'hm-key';
        if (guessed[ch] === 1) { cls += ' hm-good'; }
        else if (guessed[ch] === 2) { cls += ' hm-bad'; }
        html += '<button type="button" class="' + cls + '" data-k="' + ch + '"' +
          (guessed[ch] ? ' disabled' : '') + '>' + UI.esc(ch) + '</button>';
      }
      keysEl.innerHTML = html;
      var bs = keysEl.querySelectorAll('.hm-key'), k;
      for (k = 0; k < bs.length; k++) {
        bs[k].onclick = function () { guess(this.getAttribute('data-k')); };
      }
    }

    function renderArt() {
      var i;
      for (i = 0; i < 8; i++) {
        var on = (i < wrong) && (i < ALLOWED);
        artParts[i].setAttribute('class', 'hm-part hm-p' + (i + 1) + (on ? ' hm-drawn' : ''));
      }
    }

    function renderHud() {
      roundEl.textContent = T('hm_round') + ' ' + round + '/' + ROUNDS;
      catEl.textContent = WordBank.catName(entry.cat, lang);
      var left = ALLOWED - wrong;
      missEl.innerHTML = T('hm_left') + ' <b dir="ltr">' + left + '</b>';
      api.status(T('hm_ask'), '');
    }

    function guess(ch) {
      if (over || busy || guessed[ch]) { return; }
      var hit = norm.indexOf(ch) >= 0;
      guessed[ch] = hit ? 1 : 2;
      if (hit) {
        SFX.play('place');
        UI.vibrate(8);
        renderWord();
        renderKeys();
        if (isSolved()) { winRound(); }
        return;
      }
      wrong++;
      SFX.play('reject');
      UI.vibrate(18);
      renderArt();
      renderKeys();
      renderHud();
      if (wrong >= ALLOWED) { loseRound(); }
    }

    function winRound() {
      busy = true;
      wins++;
      SFX.play('win');
      wordEl.className = 'hm-word hm-solved';
      api.status(T('hm_solved') + '  ·  ' + T('hm_won') + ' ' + wins, 'status-win');
      window.setTimeout(function () {
        if (dead) { return; }
        nextRound();
      }, 1200);
    }

    function loseRound() {
      busy = true;
      SFX.play('lose');
      /* show the word the player missed */
      var i, ch;
      for (i = 0; i < word.length; i++) {
        ch = word.charAt(i);
        guessed[WordBank.norm(ch)] = 1;
      }
      renderWord();
      renderKeys();
      api.status(T('hm_missed') + ' ' + word, 'status-lose');
      window.setTimeout(function () {
        if (dead) { return; }
        nextRound();
      }, 1700);
    }

    function nextRound() {
      if (dead) { return; }
      round++;
      busy = false;
      wordEl.className = 'hm-word';
      if (round > ROUNDS) {
        over = true;
        var won = wins >= Math.ceil(ROUNDS / 2);
        api.finish({
          outcome: won ? 'win' : 'lose',
          title: won ? T('hm_win') : T('hm_lose'),
          sub: T('hm_won') + ' ' + wins + ' ' + T('hm_of') + ' ' + ROUNDS
        });
        return;
      }
      newWord();
    }

    newWord();

    return {
      hint: function () {
        if (over || busy) { UI.toast(UI.t('hint_used')); return; }
        if (hintUsed) { UI.toast(UI.t('hm_hint_used')); return; }
        var pool = [], i, ch;
        for (i = 0; i < norm.length; i++) {
          ch = norm.charAt(i);
          if (!guessed[ch]) { pool.push(ch); }
        }
        if (!pool.length) { return; }
        hintUsed = true;
        var pick = pool[Math.floor(Math.random() * pool.length)];
        UI.toast(UI.t('hm_hint_gave') + ' ' + pick);
        guess(pick);
      },
      destroy: function () { dead = true; }
    };
  }
};
