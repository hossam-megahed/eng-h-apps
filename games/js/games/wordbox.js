/* Wordbox: make words from the letters on the tray before the clock and the rival. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.wordbox = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { letters: 9, secs: 120, aiWords: 5 },
      medium: { letters: 9, secs: 100, aiWords: 7 },
      hard: { letters: 10, secs: 80, aiWords: 9 }
    }[diff] || { letters: 9, secs: 100, aiWords: 7 };

    var letters = [], used = [], current = '', found = [], score = 0, aiScore = 0, aiLeft = cfg.aiWords;
    var left = cfg.secs, over = false, timer = null, aiTimer = null;

    /* build a tray from a real word plus a couple of extra letters so it always has answers */
    function buildTray() {
      var pool = WordList.common || WordList.words, guard = 0, base = null;
      var rare = 'jqxzvwky';
      while (guard++ < 500) {
        var w = pool[Math.floor(Math.random() * pool.length)];
        if (w.length !== 5) { continue; }
        var ok = true, hasVowel = false, i2;
        for (i2 = 0; i2 < w.length; i2++) {
          var ch = w.charAt(i2);
          if (rare.indexOf(ch) >= 0) { ok = false; }
          if ('aeiou'.indexOf(ch) >= 0) { hasVowel = true; }
        }
        if (!ok || !hasVowel) { continue; }
        base = w;
        break;
      }
      if (!base) { base = 'stone'; }
      var arr = base.split(''), extra = 'aeiourstnlc'.split(''), i;
      while (arr.length < cfg.letters) {
        arr.push(extra[Math.floor(Math.random() * extra.length)]);
      }
      for (i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = arr[i];
        arr[i] = arr[j]; arr[j] = t;
      }
      letters = arr;
      used = [];
      for (i = 0; i < letters.length; i++) { used.push(false); }
    }

    function canMake(word) {
      var counts = {}, i, c;
      for (i = 0; i < letters.length; i++) {
        c = letters[i];
        counts[c] = (counts[c] || 0) + 1;
      }
      for (i = 0; i < word.length; i++) {
        c = word.charAt(i);
        if (!counts[c]) { return false; }
        counts[c]--;
      }
      return true;
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('wb_you') + ' ' + score + '  ·  ' + UI.t('wb_rival') + ' ' + aiScore +
        '  ·  ' + UI.t('wb_time') + ' ' + left + ' ' + UI.t('wb_sec'));
    }

    function render() {
      var html = '<div class="wb-wrap">';
      html += '<div class="wb-word" id="wbWord">' + (current ? UI.esc(current) : '<span class="wb-hint">' + UI.esc(UI.t('wb_pick')) + '</span>') + '</div>';
      html += '<div class="wb-tray" id="wbTray">';
      var i;
      for (i = 0; i < letters.length; i++) {
        html += '<button type="button" class="wb-tile' + (used[i] ? ' wb-tile-off' : '') + '" data-i="' + i + '">' + letters[i].toUpperCase() + '</button>';
      }
      html += '</div>';
      html += '<div class="wb-actions">' +
        '<button type="button" class="wb-btn" id="wbClear">' + UI.esc(UI.t('wb_clear')) + '</button>' +
        '<button type="button" class="wb-btn wb-btn-go" id="wbSend">' + UI.esc(UI.t('wb_send')) + '</button>' +
        '</div>';
      html += '<div class="wb-list" id="wbList">';
      for (i = 0; i < found.length; i++) {
        html += '<span class="wb-chip">' + UI.esc(found[i]) + '</span>';
      }
      html += '</div></div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('wb-host') < 0) {
        root.parentNode.className += ' wb-host';
      }
      var tray = root.querySelector('#wbTray');
      if (tray) {
        tray.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== tray && !el.getAttribute('data-i')) { el = el.parentNode; }
          if (!el || el === tray) { return; }
          var k = parseInt(el.getAttribute('data-i'), 10);
          if (used[k]) { return; }
          used[k] = true;
          current += letters[k];
          UI.beep('tap');
          render();
        };
      }
      var clr = root.querySelector('#wbClear');
      if (clr) { clr.onclick = function () { clearWord(); }; }
      var send = root.querySelector('#wbSend');
      if (send) { send.onclick = function () { submit(); }; }
    }

    function clearWord() {
      if (over) { return; }
      current = '';
      var i;
      for (i = 0; i < used.length; i++) { used[i] = false; }
      render();
    }

    function submit() {
      if (over) { return; }
      var w = current.toLowerCase();
      if (w.length < 3) { UI.toast(UI.t('wb_short')); return; }
      if (found.indexOf(w) >= 0) { UI.toast(UI.t('wb_again')); clearWord(); return; }
      if (!WordList.has(w)) { UI.toast(UI.t('wb_no')); UI.beep('lose'); clearWord(); return; }
      found.push(w);
      score += w.length * 2;
      UI.beep('score');
      clearWord();
      status();
    }

    function tick() {
      if (over) { return; }
      left--;
      if (left <= 0) { left = 0; finish(); return; }
      status();
    }

    function aiStep() {
      if (over) { return; }
      aiLeft--;
      /* the rival scores a short word every few seconds */
      aiScore += 4 + Math.floor(Math.random() * 4);
      status();
      if (aiLeft <= 0) { finish(); }
    }

    function finish() {
      over = true;
      if (timer) { window.clearInterval(timer); }
      if (aiTimer) { window.clearInterval(aiTimer); }
      var win = score > aiScore;
      var drawRes = score === aiScore;
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      api.status(title + '  ·  ' + UI.t('wb_you') + ' ' + score + '  ·  ' + UI.t('wb_rival') + ' ' + aiScore,
        drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title,
        sub: UI.t('wb_you') + ' ' + score + '  ·  ' + UI.t('wb_rival') + ' ' + aiScore });
    }

    window.__wbState = function () {
      return { letters: letters.slice(0), used: used.slice(0), current: current, found: found.slice(0),
        score: score, ai: aiScore, left: left, over: over };
    };
    window.__wbPick = function (i) {
      if (over || used[i]) { return; }
      used[i] = true; current += letters[i]; render();
    };
    window.__wbSubmit = function () { submit(); };
    window.__wbType = function (w) { current = w; submit(); };
    window.__wbAi = function () { aiStep(); };
    window.__wbTick = function (n) { var i; for (i = 0; i < n; i++) { tick(); } };

    buildTray();
    render();
    status();
    timer = window.setInterval(tick, 1000);
    aiTimer = window.setInterval(aiStep, Math.round((cfg.secs * 1000) / (cfg.aiWords + 1)));

    return {
      hint: function () { UI.toast(UI.t('wb_hint')); },
      destroy: function () {
        over = true;
        if (timer) { window.clearInterval(timer); }
        if (aiTimer) { window.clearInterval(aiTimer); }
      }
    };
  }
};
