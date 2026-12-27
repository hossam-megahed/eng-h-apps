/* Bingo: 75-ball, a card of 25 squares, numbers are called and you mark them. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bingo = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { gap: 3200, rivals: 1, skill: 0.55, rivalDelay: 2600 },
      medium: { gap: 2600, rivals: 2, skill: 0.72, rivalDelay: 1800 },
      hard: { gap: 2100, rivals: 2, skill: 0.86, rivalDelay: 1200 }
    }[diff] || { gap: 2600, rivals: 2, skill: 0.72, rivalDelay: 1800 };
    var LETTERS = ['B', 'I', 'N', 'G', 'O'];

    var card = [], marked = [], pool = [], called = [], rivals = [];
    var over = false, timer = null, lastCall = null, calls = 0, best = 0;

    function columnNumbers(col) {
      var lo = col * 15 + 1, out = [], i, j, t;
      for (i = 0; i < 15; i++) { out.push(lo + i); }
      for (i = out.length - 1; i > 0; i--) {
        j = Math.floor(Math.random() * (i + 1));
        t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out.slice(0, 5);
    }

    function makeCard() {
      var cols = [], c, r;
      for (c = 0; c < 5; c++) { cols.push(columnNumbers(c)); }
      var out = [];
      for (r = 0; r < 5; r++) {
        out.push([]);
        for (c = 0; c < 5; c++) { out[r].push(cols[c][r]); }
      }
      return out;
    }

    function makeMarks() {
      var m = [], r, c;
      for (r = 0; r < 5; r++) {
        m.push([]);
        for (c = 0; c < 5; c++) { m[r].push(false); }
      }
      m[2][2] = true;
      return m;
    }

    function letterOf(n) { return LETTERS[Math.floor((n - 1) / 15)]; }

    function hasLine(marks) {
      var r, c, i, ok;
      for (r = 0; r < 5; r++) {
        ok = true;
        for (c = 0; c < 5; c++) { if (!marks[r][c]) { ok = false; } }
        if (ok) { return true; }
      }
      for (c = 0; c < 5; c++) {
        ok = true;
        for (r = 0; r < 5; r++) { if (!marks[r][c]) { ok = false; } }
        if (ok) { return true; }
      }
      ok = true;
      for (i = 0; i < 5; i++) { if (!marks[i][i]) { ok = false; } }
      if (ok) { return true; }
      ok = true;
      for (i = 0; i < 5; i++) { if (!marks[i][4 - i]) { ok = false; } }
      return ok;
    }

    function markedCount() {
      var r, c, n = 0;
      for (r = 0; r < 5; r++) { for (c = 0; c < 5; c++) { if (marked[r][c]) { n++; } } }
      return n;
    }

    function closestLine() {
      /* how many squares the player still needs on their best line */
      var bestLeft = 5, r, c, i, left;
      for (r = 0; r < 5; r++) {
        left = 0;
        for (c = 0; c < 5; c++) { if (!marked[r][c]) { left++; } }
        if (left < bestLeft) { bestLeft = left; }
      }
      for (c = 0; c < 5; c++) {
        left = 0;
        for (r = 0; r < 5; r++) { if (!marked[r][c]) { left++; } }
        if (left < bestLeft) { bestLeft = left; }
      }
      left = 0;
      for (i = 0; i < 5; i++) { if (!marked[i][i]) { left++; } }
      if (left < bestLeft) { bestLeft = left; }
      left = 0;
      for (i = 0; i < 5; i++) { if (!marked[i][4 - i]) { left++; } }
      if (left < bestLeft) { bestLeft = left; }
      return bestLeft;
    }

    function status() {
      if (over) { return; }
      var left = pool.length;
      var callTxt = lastCall ? ('\u2066' + letterOf(lastCall) + lastCall + '\u2069') : '-';
      var txt = UI.t('bn_last') + ' ' + callTxt +
        '  ·  ' + UI.t('bn_left') + ' ' + left +
        '  ·  ' + UI.t('bn_need') + ' ' + closestLine();
      api.status(txt);
    }

    function render() {
      var html = '<div class="bn-wrap">';
      html += '<div class="bn-call"><span class="bn-ball" id="bnBall" dir="ltr">' +
        (lastCall ? '<i>' + letterOf(lastCall) + '</i>' + lastCall : '<i>-</i>') + '</span>' +
        '<span class="bn-calllbl">' + UI.esc(UI.t('bn_called')) + '</span></div>';
      html += '<div class="bn-card" id="bnCard">';
      var r, c, n;
      for (r = 0; r < 5; r++) {
        for (c = 0; c < 5; c++) {
          n = card[r][c];
          var free = (r === 2 && c === 2);
          html += '<button type="button" class="bn-cell' + (marked[r][c] ? ' bn-on' : '') + (free ? ' bn-free' : '') +
            '" data-r="' + r + '" data-c="' + c + '">' +
            (free ? UI.esc(UI.t('bn_free')) : n) + '</button>';
        }
      }
      html += '</div>';
      html += '<button type="button" class="bn-shout" id="bnShout">' + UI.esc(UI.t('bn_shout')) + '</button>';
      html += '<div class="bn-rivals" id="bnRivals"></div>';
      html += '</div>';
      root.innerHTML = html;
      var cardEl = root.querySelector('#bnCard');
      cardEl.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== cardEl && !el.getAttribute('data-r')) { el = el.parentNode; }
        if (!el || el === cardEl) { return; }
        var rr = parseInt(el.getAttribute('data-r'), 10), cc = parseInt(el.getAttribute('data-c'), 10);
        tapCell(rr, cc);
      };
      root.querySelector('#bnShout').onclick = function () { shout(); };
      drawRivals();
    }

    function drawRivals() {
      var el = root.querySelector('#bnRivals');
      if (!el) { return; }
      var html = '', i;
      for (i = 0; i < rivals.length; i++) {
        html += '<div class="bn-rival"><span class="bn-dot' + (i ? ' bn-dot2' : '') + '"></span>' +
          UI.esc(UI.t('bn_rival')) + ' ' + (i + 1) + ' · ' + rivals[i].marksCount + ' ' + UI.esc(UI.t('bn_needn')) + '</div>';
      }
      el.innerHTML = html;
    }

    function tapCell(r, c) {
      if (over) { return; }
      if (r === 2 && c === 2) { return; }
      var n = card[r][c];
      if (called.indexOf(n) < 0) { return; }
      marked[r][c] = !marked[r][c];
      UI.beep(marked[r][c] ? 'tap' : 'move');
      var btn = root.querySelector('.bn-cell[data-r="' + r + '"][data-c="' + c + '"]');
      if (btn) { btn.className = 'bn-cell' + (marked[r][c] ? ' bn-on' : ''); }
      status();
    }

    function shout() {
      if (over) { return; }
      if (hasLine(marked)) {
        finish(true);
      } else {
        UI.toast(UI.t('bn_noline'));
        UI.beep('lose');
      }
    }

    function callNumber() {
      if (over) { return; }
      if (!pool.length) { finish(false); return; }
      lastCall = pool.shift();
      calls++;
      called.push(lastCall);
      var ball = root.querySelector('#bnBall');
      if (ball) { ball.innerHTML = '<i>' + letterOf(lastCall) + '</i>' + lastCall; ball.setAttribute('dir', 'ltr'); }
      UI.beep('tap');
      var i;
      for (i = 0; i < rivals.length; i++) { rivalTurn(rivals[i], lastCall); }
      status();
    }

    function rivalTurn(rival, n) {
      if (over) { return; }
      var r, c;
      for (r = 0; r < 5; r++) {
        for (c = 0; c < 5; c++) {
          if (rival.card[r][c] === n && !rival.marks[r][c]) {
            if (Math.random() <= cfg.skill) {
              rival.marks[r][c] = true;
              rival.marksCount = countMarks(rival.marks);
            }
          }
        }
      }
      if (hasLine(rival.marks) && !rival.claimed) {
        rival.claimed = true;
        window.setTimeout(function () {
          if (!over) { finish(false); }
        }, cfg.rivalDelay);
      }
      drawRivals();
    }

    function countMarks(m) {
      var r, c, n = 0;
      for (r = 0; r < 5; r++) { for (c = 0; c < 5; c++) { if (m[r][c]) { n++; } } }
      return n;
    }

    function finish(playerWon) {
      if (over) { return; }
      over = true;
      if (timer) { window.clearInterval(timer); timer = null; }
      var title = playerWon ? UI.t('you_win') : UI.t('you_lose');
      var sub = UI.t('bn_marks') + ' ' + markedCount() + ' / 25  ·  ' + UI.t('bn_calls') + ' ' + calls;
      api.status(title + '  ·  ' + sub, playerWon ? 'status-win' : 'status-lose');
      api.finish({ outcome: playerWon ? 'win' : 'lose', title: title, sub: sub });
    }

    /* expose a little state so the game can be driven in a test */
    window.__bnState = function () {
      return { card: card.map(function (r) { return r.slice(0); }), marked: marked.map(function (r) { return r.slice(0); }),
        called: called.slice(0), last: lastCall, calls: calls, over: over, rivals: rivals.length };
    };
    window.__bnCall = function () { callNumber(); };
    window.__bnTap = function (r, c) { tapCell(r, c); };
    window.__bnShout = function () { shout(); };
    window.__bnAutoLine = function () {
      /* mark a whole row that has been called, for testing the win path */
      var r, c;
      for (r = 0; r < 5; r++) {
        var ok = true;
        for (c = 0; c < 5; c++) { if (called.indexOf(card[r][c]) < 0) { ok = false; } }
        if (ok) {
          for (c = 0; c < 5; c++) { marked[r][c] = true; }
          return true;
        }
      }
      return false;
    };

    card = makeCard();
    marked = makeMarks();
    var i, j, t;
    for (i = 1; i <= 75; i++) { pool.push(i); }
    for (i = pool.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    for (i = 0; i < cfg.rivals; i++) {
      var rc = makeCard();
      rivals.push({ card: rc, marks: makeMarks(), marksCount: 1, claimed: false });
    }

    render();
    status();
    timer = window.setInterval(callNumber, cfg.gap);
    callNumber();

    return {
      hint: function () { UI.toast(UI.t('bn_hint')); },
      destroy: function () { over = true; if (timer) { window.clearInterval(timer); } }
    };
  }
};
