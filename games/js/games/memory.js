/* Memory match - solo brain game. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.memory = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var COLS = diff === 'easy' ? 3 : 4;
    var PAIRS = diff === 'easy' ? 6 : (diff === 'medium' ? 8 : 10);
    var SYMBOLS = ['\u2605', '\u25CF', '\u25B2', '\u25A0', '\u2665', '\u2666', '\u2663', '\u2660', '\u25C6', '\u271A'];
    var cards = [], open = [], matched = 0, moves = 0, lock = false, over = false;
    var startTime = new Date().getTime(), timerId = null, elapsed = 0;

    var deck = [], i;
    for (i = 0; i < PAIRS; i++) { deck.push(i); deck.push(i); }
    /* shuffle */
    for (i = deck.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
    }
    for (i = 0; i < deck.length; i++) { cards.push({ sym: SYMBOLS[deck[i] % SYMBOLS.length], open: false, done: false }); }

    root.innerHTML = '<div class="mem-grid" id="memgrid"></div>';
    var gridEl = root.querySelector('#memgrid');

    function status() {
      api.status(UI.t('moves') + ': ' + moves + '  ·  ' + UI.t('time') + ': ' + elapsed + 's  ·  ' +
        matched + '/' + PAIRS);
    }

    var prevOpen = [];
    function render() {
      var html = '', k;
      for (k = 0; k < cards.length; k++) {
        var c = cards[k];
        var cls = 'mem-card';
        if (c.done) { cls += ' mem-done'; }
        else if (c.open) { cls += ' mem-open'; }
        if (c.open && !prevOpen[k]) { cls += ' fx-card-flip'; }
        html += '<div class="mem-cell" style="width:' + (100 / COLS) + '%"><button type="button" class="' + cls +
          '" data-k="' + k + '"><span class="mem-face">' + c.sym + '</span></button></div>';
      }
      gridEl.innerHTML = html;
      prevOpen = [];
      for (k = 0; k < cards.length; k++) { prevOpen[k] = cards[k].open; }
      status();
    }

    function tickTimer() {
      elapsed = Math.round((new Date().getTime() - startTime) / 1000);
      status();
    }

    function finishWin() {
      over = true;
      if (timerId) { window.clearInterval(timerId); timerId = null; }
      UI.beep('win'); UI.vibrate(30);
      var bestMoves = Store.get().best.memoryMoves || 0;
      if (!bestMoves || moves < bestMoves) { Store.get().best.memoryMoves = moves; Store.save(); }
      api.status(UI.t('you_win') + '. ' + UI.t('moves') + ': ' + moves, 'status-win');
      api.finish({ outcome: 'win', title: UI.t('you_win'), sub: UI.t('moves') + ': ' + moves + ' · ' + UI.t('time') + ': ' + elapsed + 's' });
    }

    function flip(k) {
      if (over || lock) { return; }
      var c = cards[k];
      if (!c || c.open || c.done) { return; }
      c.open = true;
      open.push(k);
      UI.beep('flip'); UI.vibrate(8);
      render();
      if (open.length < 2) { return; }
      moves++;
      var a = cards[open[0]], b2 = cards[open[1]];
      if (a.sym === b2.sym) {
        a.done = true; b2.done = true;
        matched++;
        open = [];
        UI.beep('score');
        render();
        if (matched >= PAIRS) { finishWin(); }
      } else {
        lock = true;
        window.setTimeout(function () {
          a.open = false; b2.open = false;
          open = [];
          lock = false;
          render();
        }, 620);
      }
    }

    gridEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== gridEl && el.getAttribute('data-k') === null) { el = el.parentNode; }
      if (!el || el === gridEl) { return; }
      flip(parseInt(el.getAttribute('data-k'), 10));
    };

    render();
    timerId = window.setInterval(tickTimer, 1000);

    return {
      destroy: function () {
        if (timerId) { window.clearInterval(timerId); timerId = null; }
        gridEl.onclick = null;
      },
      hint: function () {
        if (over || lock || open.length >= 2) { return; }
        /* reveal a matching pair briefly */
        var k, seen = {}, pair = null;
        for (k = 0; k < cards.length; k++) {
          if (cards[k].done || cards[k].open) { continue; }
          if (seen[cards[k].sym] !== undefined) { pair = [seen[cards[k].sym], k]; break; }
          seen[cards[k].sym] = k;
        }
        if (!pair) { return; }
        cards[pair[0]].open = true; cards[pair[1]].open = true;
        render();
        window.setTimeout(function () {
          if (cards[pair[0]] && !cards[pair[0]].done) { cards[pair[0]].open = false; }
          if (cards[pair[1]] && !cards[pair[1]].done) { cards[pair[1]].open = false; }
          render();
        }, 900);
      }
    };
  }
};
