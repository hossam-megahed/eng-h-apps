/* Spelldown: four secret five-letter words, both players share the tries. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.spelldown = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { aiSkill: 0.35, aiDelay: 900 },
      medium: { aiSkill: 0.6, aiDelay: 700 },
      hard: { aiSkill: 0.85, aiDelay: 500 }
    }[diff] || { aiSkill: 0.6, aiDelay: 700 };
    var TRIES = 6, BOARDS = 4;
    var words = [], guesses = [], revealed = [], solved = [], scores = { 1: 0, 2: 0 };
    var active = 0, typed = '', turn = 1, over = false, busy = false, log = '', round = 0;

    function fiveLetterPool() {
      var out = [], i;
      for (i = 0; i < WordList.words.length; i++) {
        if (WordList.words[i].length === 5) { out.push(WordList.words[i]); }
      }
      return out;
    }

    var pool = null;

    function pickWord() {
      if (!pool) { pool = fiveLetterPool(); }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function blankReveal() {
      return { pos: ['', '', '', '', ''], letters: {} };
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('sd_you') + ' ' + scores[1] + '  ·  ' + UI.t('sd_foe') + ' ' + scores[2] +
        '  ·  ' + UI.t('sd_open') + ' ' + openBoards());
    }

    function openBoards() {
      var i, n = 0;
      for (i = 0; i < BOARDS; i++) { if (!closed(i)) { n++; } }
      return n;
    }

    function closed(i) {
      return solved[i] || guesses[i].length >= TRIES;
    }

    /* the classic clue colours, computed on the whole guess at once */
    function clues(guess, secret) {
      var out = ['', '', '', ''], used = [], i, k;
      out = ['grey', 'grey', 'grey', 'grey', 'grey'];
      for (i = 0; i < 5; i++) {
        if (guess.charAt(i) === secret.charAt(i)) { out[i] = 'green'; used.push(i); }
      }
      for (i = 0; i < 5; i++) {
        if (out[i] === 'green') { continue; }
        var ch = guess.charAt(i);
        for (k = 0; k < 5; k++) {
          if (used.indexOf(k) >= 0) { continue; }
          if (secret.charAt(k) === ch && out[k] !== 'green') { out[i] = 'yellow'; used.push(k); break; }
        }
      }
      return out;
    }

    /* only a first reveal of a letter or a spot scores */
    function scoreGuess(b, guess, cl) {
      var pts = 0, i, ch;
      for (i = 0; i < 5; i++) {
        ch = guess.charAt(i);
        if (cl[i] === 'green') {
          var known = revealed[b].pos[i] === ch;
          var seenLetter = revealed[b].letters[ch] === 1;
          if (!known) {
            pts += seenLetter ? 10 : 15;
            revealed[b].pos[i] = ch;
            revealed[b].letters[ch] = 1;
          }
        } else if (cl[i] === 'yellow') {
          if (!revealed[b].letters[ch]) { pts += 5; revealed[b].letters[ch] = 1; }
        }
      }
      return pts;
    }

    function render() {
      var html = '<div class="sd-wrap">';
      html += '<div class="sd-boards" id="sdBoards">';
      var i;
      for (i = 0; i < BOARDS; i++) {
        var cls = 'sd-chip' + (i === active ? ' sd-chip-on' : '') + (closed(i) ? ' sd-chip-done' : '');
        html += '<button type="button" class="' + cls + '" data-b="' + i + '">' +
          (i + 1) + '<i>' + (solved[i] ? '✓' : (TRIES - guesses[i].length)) + '</i></button>';
      }
      html += '</div>';
      html += '<div class="sd-grid" dir="ltr">';
      var r, c;
      for (r = 0; r < TRIES; r++) {
        var g = guesses[active][r];
        for (c = 0; c < 5; c++) {
          var ch = '', k = '';
          if (g) { ch = g.word.charAt(c); k = ' sd-' + g.clues[c]; }
          else if (r === guesses[active].length && c < typed.length) { ch = typed.charAt(c); k = ' sd-typed'; }
          html += '<span class="sd-cell' + k + '">' + UI.esc(ch.toUpperCase()) + '</span>';
        }
      }
      html += '</div>';
      html += '<div class="sd-log" id="sdLog">' + UI.esc(log || UI.t('sd_type')) + '</div>';
      var rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
      html += '<div class="sd-keys" id="sdKeys" dir="ltr">';
      for (r = 0; r < rows.length; r++) {
        html += '<div class="sd-krow">';
        if (r === 2) { html += '<button type="button" class="sd-key sd-key-w" data-k="enter">' + UI.esc(UI.t('sd_send')) + '</button>'; }
        for (c = 0; c < rows[r].length; c++) {
          html += '<button type="button" class="sd-key" data-k="' + rows[r].charAt(c) + '">' + rows[r].charAt(c).toUpperCase() + '</button>';
        }
        if (r === 2) { html += '<button type="button" class="sd-key sd-key-w" data-k="del">⌫</button>'; }
        html += '</div>';
      }
      html += '</div></div>';
      root.innerHTML = html;
      root.querySelector('#sdBoards').onclick = function (ev) {
        var el = ev.target;
        while (el && el.getAttribute && el.getAttribute('data-b') === null) { el = el.parentNode; }
        if (!el || !el.getAttribute) { return; }
        var b = parseInt(el.getAttribute('data-b'), 10);
        if (closed(b) || turn !== 1 || over) { return; }
        active = b; typed = ''; render();
      };
      root.querySelector('#sdKeys').onclick = function (ev) {
        var el = ev.target;
        if (!el.getAttribute || el.getAttribute('data-k') === null) { return; }
        key(el.getAttribute('data-k'));
      };
    }

    function setLog(t) { log = t; var el = root.querySelector('#sdLog'); if (el) { el.textContent = t; } }

    function key(k) {
      if (over || busy || turn !== 1 || closed(active)) { return; }
      if (k === 'enter') { submit(); return; }
      if (k === 'del') { typed = typed.substring(0, typed.length - 1); render(); return; }
      if (typed.length >= 5) { return; }
      typed += k;
      render();
    }

    function validWord(w) { return w.length === 5 && WordList.has(w); }

    function submit() {
      if (typed.length !== 5) { setLog(UI.t('sd_short')); return; }
      if (!validWord(typed)) { setLog(UI.t('sd_notword')); UI.beep('lose'); return; }
      var i;
      for (i = 0; i < guesses[active].length; i++) {
        if (guesses[active][i].word === typed) { setLog(UI.t('sd_again')); return; }
      }
      var guess = typed;
      typed = '';
      playGuess(1, active, guess);
    }

    function playGuess(who, b, guess) {
      var secret = words[b];
      var cl = clues(guess, secret);
      var pts = scoreGuess(b, guess, cl);
      guesses[b].push({ word: guess, clues: cl, who: who });
      var done = guess === secret;
      if (done) {
        solved[b] = true;
        if (who === 1 || pts >= 0) { pts += 20; }
        scores[who] += pts;
        UI.beep('score');
        setLog(UI.t('sd_solved') + ' ' + guess.toUpperCase() + ' +' + pts);
      } else {
        scores[who] += pts;
        UI.beep(pts > 0 ? 'score' : 'tap');
        setLog((who === 1 ? UI.t('sd_yours') : UI.t('sd_foes')) + ' ' + (pts > 0 ? '+' + pts : '0'));
      }
      render(); status();
      if (allClosed()) { finish(); return; }
      if (done || closed(b)) {
        var next = firstOpen();
        if (next >= 0) { active = next; }
      }
      turn = who === 1 ? 2 : 1;
      if (turn === 2) {
        busy = true;
        window.setTimeout(aiTurn, cfg.aiDelay);
      } else {
        busy = false;
      }
    }

    function firstOpen() {
      var i;
      for (i = 0; i < BOARDS; i++) { if (!closed(i)) { return i; } }
      return -1;
    }

    function allClosed() {
      var i;
      for (i = 0; i < BOARDS; i++) { if (!closed(i)) { return false; } }
      return true;
    }

    /* the computer guesses a word that still fits what is already known */
    function aiTurn() {
      if (over) { return; }
      var b = active;
      if (closed(b)) { b = firstOpen(); if (b < 0) { finish(); return; } active = b; }
      var guess = pickAiGuess(b);
      if (!guess) {
        turn = 1; busy = false; render(); return;
      }
      playGuess(2, b, guess);
    }

    function pickAiGuess(b) {
      var rev = revealed[b], tries = 0, candidate;
      var used = {}, i;
      for (i = 0; i < guesses[b].length; i++) { used[guesses[b][i].word] = 1; }
      while (tries++ < 400) {
        candidate = pickWord();
        if (used[candidate]) { continue; }
        var ok = true, k;
        for (k = 0; k < 5; k++) {
          if (rev.pos[k] && candidate.charAt(k) !== rev.pos[k]) { ok = false; }
        }
        if (!ok) { continue; }
        for (k in rev.letters) {
          if (rev.letters.hasOwnProperty(k) && candidate.indexOf(k) < 0) { ok = false; }
        }
        if (ok && Math.random() <= cfg.aiSkill + 0.35) { return candidate; }
      }
      return pickWord();
    }

    function finish() {
      if (over) { return; }
      over = true;
      var win = scores[1] > scores[2], drawRes = scores[1] === scores[2];
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      var sub = UI.t('sd_you') + ' ' + scores[1] + '  ·  ' + UI.t('sd_foe') + ' ' + scores[2];
      api.status(title + '  ·  ' + sub, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: sub });
    }

    window.__sdState = function () {
      return { words: words.slice(0), guesses: guesses.map(function (g) { return g.slice(0); }),
        scores: { 1: scores[1], 2: scores[2] }, active: active, turn: turn, over: over, solved: solved.slice(0) };
    };
    window.__sdType = function (w) { typed = w; };
    window.__sdSubmit = function () { submit(); };
    window.__sdKey = function (k) { key(k); };

    var i;
    for (i = 0; i < BOARDS; i++) {
      words.push(pickWord());
      guesses.push([]);
      revealed.push(blankReveal());
      solved.push(false);
    }
    render();
    status();

    return {
      hint: function () { UI.toast(UI.t('sd_hint')); },
      destroy: function () { over = true; }
    };
  }
};
