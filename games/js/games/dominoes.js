/* Dominoes (double-six, 28 tiles) - vs computer or two players. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.dominoes = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var boneyard = [], hands = { 1: [], 2: [] }, chain = [], turn = 1, over = false, passes = 0;
    var aiTimer = null;
    var MATCH = Games.impl.dominoes._match;
    if (!api.isRemount || !MATCH) { MATCH = { p1: 0, p2: 0 }; Games.impl.dominoes._match = MATCH; }
    var a, b, i;

    for (a = 0; a <= 6; a++) { for (b = a; b <= 6; b++) { boneyard.push([a, b]); } }
    for (i = boneyard.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = boneyard[i]; boneyard[i] = boneyard[j]; boneyard[j] = t;
    }
    for (i = 0; i < 7; i++) { hands[1].push(boneyard.pop()); hands[2].push(boneyard.pop()); }

    root.innerHTML = '' +
      '<div class="dom-wrap">' +
      '<div class="dom-info"><span id="domai"></span><span id="domyard"></span></div>' +
      '<div class="dom-chain" id="domchain"></div>' +
      '<div class="dom-info"><span id="domyou"></span><span id="domends"></span></div>' +
      '<div class="dom-hand" id="domhand"></div>' +
      '<div class="row mt10"><button type="button" class="btn btn-block" id="domdraw">' + UI.esc(UI.t('draw_tile')) + '</button></div>' +
      '<div class="row mt6"><button type="button" class="btn btn-ghost btn-block" id="dompass">' + UI.esc(UI.t('pass')) + '</button></div>' +
      '</div>';
    var newTileAt = -1;
    var chainEl = root.querySelector('#domchain');
    var handEl = root.querySelector('#domhand');
    var drawBtn = root.querySelector('#domdraw');
    var passBtn = root.querySelector('#dompass');
    var aiEl = root.querySelector('#domai');
    var yardEl = root.querySelector('#domyard');
    var youEl = root.querySelector('#domyou');
    var endsEl = root.querySelector('#domends');

    function curHand() { return twoP ? turn : 1; }

    function pipsHtml(n) {
      var layout = {
        0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8],
        4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
      };
      var on = layout[n] || [], k, html = '';
      for (k = 0; k < 9; k++) {
        html += '<span class="dom-pip" style="visibility:' + (on.indexOf(k) >= 0 ? 'visible' : 'hidden') + '"></span>';
      }
      return '<span class="dom-half">' + html + '</span>';
    }

    function tileHtml(t, extraCls, dataAttr) {
      return '<button type="button" class="dom-tile' + (extraCls || '') + '" ' + (dataAttr || '') + '>' +
        pipsHtml(t[0]) + pipsHtml(t[1]) + '</button>';
    }

    function leftEnd() { return chain.length ? chain[0][0] : -1; }
    function rightEnd() { return chain.length ? chain[chain.length - 1][1] : -1; }

    function canPlay(t) {
      if (!chain.length) { return true; }
      return t[0] === leftEnd() || t[1] === leftEnd() || t[0] === rightEnd() || t[1] === rightEnd();
    }

    function handTotal(player) {
      var sum = 0, k;
      for (k = 0; k < hands[player].length; k++) { sum += hands[player][k][0] + hands[player][k][1]; }
      return sum;
    }

    function hasPlayable(player) {
      var k;
      for (k = 0; k < hands[player].length; k++) { if (canPlay(hands[player][k])) { return true; } }
      return false;
    }

    function render() {
      var html = '', k;
      for (k = 0; k < chain.length; k++) {
        var cls = ' dom-on-table' + (k === newTileAt ? ' fx-tile-drop' : '');
        if (k === 0) { cls += ' dom-endl'; }
        if (k === chain.length - 1) { cls += ' dom-endr'; }
        html += tileHtml(chain[k], cls, '');
      }
      newTileAt = -1;
      if (!chain.length) { html = '<div class="muted">' + UI.esc(UI.t('pick_cell')) + '</div>'; }
      chainEl.innerHTML = html;

      var hand = hands[curHand()];
      var hh = '', k2, canMove = false;
      for (k2 = 0; k2 < hand.length; k2++) {
        var t = hand[k2];
        var playable = (!over && canPlay(t));
        if (playable) { canMove = true; }
        hh += tileHtml(t, playable ? ' dom-playable' : ' dom-dim', 'data-k="' + k2 + '"');
      }
      handEl.innerHTML = hh;

      var other = twoP ? (turn === 1 ? 2 : 1) : 2;
      aiEl.innerHTML = UI.esc(twoP ? (other === 1 ? UI.t('p1_turn') : UI.t('p2_turn')) : UI.t('ai_turn')) + ': ' + hands[other].length;
      yardEl.innerHTML = UI.esc(UI.t('boneyard')) + ': ' + boneyard.length +
        '  \u00b7  ' + UI.esc(UI.t('score_label')) + ' <span dir="ltr"><b>' + MATCH.p1 + '</b> - <b>' + MATCH.p2 + '</b></span>';
      youEl.innerHTML = UI.esc(twoP ? (turn === 1 ? UI.t('p1_turn') : UI.t('p2_turn')) : UI.t('your_turn')) + ': ' + hand.length;
      endsEl.innerHTML = chain.length
        ? ('<span class="dom-ends-pill"><span class="dom-ends-lbl">' + UI.esc(UI.t('open_ends')) +
           '</span> <span dir="ltr"><b>' + leftEnd() + '</b> | <b>' + rightEnd() + '</b></span></span>')
        : '';

      if (over) {
        drawBtn.style.display = 'none';
        passBtn.style.display = 'none';
        return;
      }
      api.status(twoP ? (turn === 1 ? UI.t('p1_turn') : UI.t('p2_turn')) : (turn === 1 ? UI.t('your_turn') : UI.t('ai_turn')));
      var isMyTurn = twoP || turn === 1;
      drawBtn.style.display = (isMyTurn && !canMove && boneyard.length) ? 'block' : 'none';
      passBtn.style.display = (isMyTurn && !canMove) ? 'block' : 'none';
    }

    function scoreLine() {
      return UI.t('score_label') + ' ' + MATCH.p1 + ' - ' + MATCH.p2;
    }

    function checkEnd() {
      if (hands[1].length === 0) {
        over = true;
        MATCH.p1 += handTotal(2);
        var msg = twoP ? UI.t('p1_wins') : UI.t('you_win');
        render();
        api.status(msg, 'status-win');
        UI.beep('win'); UI.vibrate(30);
        api.finish({ outcome: 'win', title: msg, sub: scoreLine() });
        return true;
      }
      if (hands[2].length === 0) {
        over = true;
        MATCH.p2 += handTotal(1);
        var msg2 = twoP ? UI.t('p2_wins') : UI.t('you_lose');
        render();
        api.status(msg2, 'status-lose');
        UI.beep('lose');
        api.finish({ outcome: twoP ? 'win' : 'lose', title: msg2, sub: scoreLine() });
        return true;
      }
      if (passes >= 2 && !boneyard.length) {
        over = true;
        var mine = handTotal(1), theirs = handTotal(2);
        var title, outcome;
        if (mine < theirs) { title = twoP ? UI.t('p1_wins') : UI.t('you_win'); outcome = 'win'; }
        else if (theirs < mine) { title = twoP ? UI.t('p2_wins') : UI.t('you_lose'); outcome = twoP ? 'win' : 'lose'; }
        else { title = UI.t('draw'); outcome = 'draw'; }
        if (mine < theirs) { MATCH.p1 += theirs; }
        else if (theirs < mine) { MATCH.p2 += mine; }
        render();
        api.status(UI.t('blocked') + '. ' + title, outcome === 'win' ? 'status-win' : 'status-lose');
        api.finish({ outcome: outcome, title: title, sub: UI.t('pips') + ': ' + mine + ' / ' + theirs + '  ·  ' + scoreLine() });
        return true;
      }
      return false;
    }

    function playTile(player, handIdx, side) {
      var t = hands[player][handIdx];
      if (!t) { return; }
      hands[player].splice(handIdx, 1);
      if (!chain.length) {
        chain.push([t[0], t[1]]);
      } else if (side === 'left') {
        if (t[1] === leftEnd()) { chain.unshift([t[0], t[1]]); }
        else { chain.unshift([t[1], t[0]]); }
      } else {
        if (t[0] === rightEnd()) { chain.push([t[0], t[1]]); }
        else { chain.push([t[1], t[0]]); }
      }
      newTileAt = (side === 'left' && chain.length > 1) ? 0 : (chain.length - 1);
      passes = 0;
      UI.beep('place'); UI.vibrate(10);
    }

    function nextTurn() {
      if (over) { return; }
      if (twoP) { turn = turn === 1 ? 2 : 1; render(); return; }
      turn = 2;
      render();
      aiTimer = window.setTimeout(aiTurn, 550);
    }

    function pickAiTile() {
      var best = -1, bestScore = -1, k;
      for (k = 0; k < hands[2].length; k++) {
        var t = hands[2][k];
        if (!canPlay(t)) { continue; }
        var score = t[0] + t[1];
        if (diff === 'hard') { score += (t[0] === t[1]) ? 4 : 0; }
        if (diff === 'easy' && Math.random() < 0.35) { continue; }
        if (score > bestScore) { bestScore = score; best = k; }
      }
      return best;
    }

    function aiTurn() {
      if (over) { return; }
      var guard = 0;
      while (!hasPlayable(2) && boneyard.length && guard < 30) {
        hands[2].push(boneyard.pop());
        guard++;
      }
      var idx = pickAiTile();
      if (idx < 0) {
        passes++;
        render();
        if (checkEnd()) { return; }
        turn = 1;
        render();
        return;
      }
      var t = hands[2][idx];
      var side = 'right';
      if (chain.length) {
        if (t[0] === rightEnd() || t[1] === rightEnd()) { side = 'right'; }
        else { side = 'left'; }
      }
      playTile(2, idx, side);
      render();
      if (checkEnd()) { return; }
      turn = 1;
      render();
    }

    function humanPlay(k) {
      if (over) { return; }
      var player = curHand();
      var t = hands[player][k];
      if (!t || !canPlay(t)) { UI.vibrate(8); return; }
      var side = 'right';
      if (chain.length) {
        if (t[0] === rightEnd() || t[1] === rightEnd()) { side = 'right'; }
        else { side = 'left'; }
      }
      playTile(player, k, side);
      render();
      if (checkEnd()) { return; }
      nextTurn();
    }

    handEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== handEl && el.getAttribute('data-k') === null) { el = el.parentNode; }
      if (!el || el === handEl) { return; }
      humanPlay(parseInt(el.getAttribute('data-k'), 10));
    };

    drawBtn.onclick = function () {
      if (over) { return; }
      if (!boneyard.length) { return; }
      if (!twoP && turn !== 1) { return; }
      hands[curHand()].push(boneyard.pop());
      UI.beep('tap');
      render();
    };

    passBtn.onclick = function () {
      if (over) { return; }
      if (!twoP && turn !== 1) { return; }
      if (hasPlayable(curHand())) { UI.beep('reject'); UI.toast(UI.t('correct')); return; }
      passes++;
      render();
      if (checkEnd()) { return; }
      nextTurn();
    };

    /* opening: highest double starts and is played first */
    (function opening() {
      var bestP = 0, bestV = -1, k;
      for (k = 0; k < hands[1].length; k++) {
        var t1 = hands[1][k];
        if (t1[0] === t1[1] && t1[0] > bestV) { bestV = t1[0]; bestP = 1; }
      }
      for (k = 0; k < hands[2].length; k++) {
        var t2 = hands[2][k];
        if (t2[0] === t2[1] && t2[0] > bestV) { bestV = t2[0]; bestP = 2; }
      }
      if (bestV >= 0) {
        var h = hands[bestP], idx = -1;
        for (k = 0; k < h.length; k++) { if (h[k][0] === h[k][1] && h[k][0] === bestV) { idx = k; } }
        if (idx >= 0) {
          var tile = h.splice(idx, 1)[0];
          chain.push([tile[0], tile[1]]);
          turn = (bestP === 1) ? 2 : 1;
        }
      } else {
        turn = 1;
      }
    })();

    render();
    if (!twoP && turn === 2) { aiTimer = window.setTimeout(aiTurn, 700); }

    return {
      destroy: function () { if (aiTimer) { window.clearTimeout(aiTimer); } handEl.onclick = null; },
      hint: function () {
        if (over || (!twoP && turn !== 1)) { return; }
        var k, found = -1;
        for (k = 0; k < hands[curHand()].length; k++) { if (canPlay(hands[curHand()][k])) { found = k; break; } }
        if (found >= 0) {
          var el = handEl.children[found];
          if (el) { el.style.boxShadow = '0 0 0 3px #4ED07C'; }
        }
      }
    };
  }
};
