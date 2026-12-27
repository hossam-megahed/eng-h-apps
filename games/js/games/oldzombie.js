/* Old Zombie (old maid): one queen is taken out, everyone throws their pairs and
   then draws blind from the next hand. Whoever is left holding the lonely queen loses. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.oldzombie = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♣', '♦', '♠', '♥'];

    var hands = [[], []], over = false, turn = 0, feed = '', busy = false;
    var drawnCard = null, pairs = [0, 0], zombie = 'Q';

    function T(k) { return UI.t(k); }
    function pname(i) { return i === 0 ? T('gr_you') : T('gr_ai'); }
    function ri(c) { return RANKS.indexOf(c.r); }

    function buildDeck() {
      var d = [], s, r;
      for (s = 0; s < 4; s++) {
        for (r = 0; r < 13; r++) {
          /* leave exactly three queens in the deck: the odd one is the zombie */
          if (RANKS[r] === 'Q' && SUITS[s] === '♠') { continue; }
          d.push({ r: RANKS[r], s: SUITS[s] });
        }
      }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function sortHand(h) {
      return h.slice(0).sort(function (a, b) {
        if (a.r !== b.r) { return ri(a) - ri(b); }
        return SUITS.indexOf(a.s) - SUITS.indexOf(b.s);
      });
    }

    root.innerHTML = '<div class="ht-wrap oz-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps"><div class="ht-opp" id="ozopp"></div></div>' +
      '<div class="ht-mid"><div class="oz-mid" id="ozmid"></div>' +
      '<div class="ht-feed" id="ozfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="ozhand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="ozbadge"></span>' +
      '<button type="button" class="sp-go" id="ozdraw">' + T('oz_draw') + '</button></div>' +
      '<div class="ht-scores" id="ozscores"></div>' +
      '</div>';

    var oppEl = root.querySelector('#ozopp');
    var handEl = root.querySelector('#ozhand');
    var midEl = root.querySelector('#ozmid');
    var feedEl = root.querySelector('#ozfeed');
    var badgeEl = root.querySelector('#ozbadge');
    var scoresEl = root.querySelector('#ozscores');
    var drawBtn = root.querySelector('#ozdraw');

    function cardHtml(c, small, back) {
      if (back) {
        return '<span class="ht-card' + (small ? ' ht-card-sm' : '') + ' oz-back"></span>';
      }
      var red = (c.s === '♥' || c.s === '♦');
      return '<span class="ht-card' + (small ? ' ht-card-sm' : '') + (red ? ' ht-red' : '') + '">' +
        '<span class="ht-r">' + c.r + '</span><span class="ht-s">' + c.s + '</span></span>';
    }

    function render() {
      if (oppEl) {
        oppEl.className = 'ht-opp' + (turn === 1 && !over ? ' ht-opp-on' : '');
        oppEl.innerHTML = '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(1)) + '</span>' +
          '<span class="ht-ocount" dir="ltr">' + hands[1].length + '</span>' +
          '<span class="cb-cards">' + T('cb_cards') + '</span></span>';
      }
      if (midEl) {
        midEl.innerHTML = drawnCard ? '<span class="oz-drawn">' + T('oz_got') + '</span>' + cardHtml(drawnCard, true)
          : '<span class="ht-empty">' + T('oz_hidden') + '</span>';
      }
      if (feedEl) { feedEl.innerHTML = feed; }
      if (badgeEl) {
        badgeEl.innerHTML = over ? '' : (turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(1));
        badgeEl.className = 'ht-badge';
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('oz_pairs') + ' ' + UI.esc(pname(0)) + ' <b dir="ltr">' + pairs[0] + '</b> · ' +
          UI.esc(pname(1)) + ' <b dir="ltr">' + pairs[1] + '</b>';
      }
      var mine = sortHand(hands[0]), hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          hh += '<button type="button" class="ht-hbtn' + (over ? ' ht-dim' : '') +
            '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' + cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (drawBtn) { drawBtn.style.display = (turn === 0 && !over) ? '' : 'none'; }
      if (!over) {
        api.status(T('oz_cards') + ' ' + hands[0].length + '  ·  ' + T('oz_pairs') + ' ' + pairs[0] +
          '  ·  ' + pname(1) + ' ' + hands[1].length);
      }
    }

    function throwPairs(p) {
      var counts = {}, i, rk, removed = 0;
      for (i = 0; i < hands[p].length; i++) {
        rk = hands[p][i].r;
        counts[rk] = (counts[rk] || 0) + 1;
      }
      for (rk in counts) {
        if (!counts.hasOwnProperty(rk)) { continue; }
        var n = Math.floor(counts[rk] / 2), k;
        for (k = 0; k < n; k++) {
          var idx1 = -1, idx2 = -1, j;
          for (j = 0; j < hands[p].length; j++) {
            if (hands[p][j].r === rk) {
              if (idx1 < 0) { idx1 = j; } else if (idx2 < 0) { idx2 = j; }
            }
          }
          if (idx2 >= 0) {
            hands[p].splice(idx2, 1);
            hands[p].splice(idx1, 1);
            pairs[p]++;
            removed++;
          }
        }
      }
      return removed;
    }

    function deal() {
      var deck = shuffle(buildDeck()), i;
      hands = [[], []];
      pairs = [0, 0];
      drawnCard = null;
      over = false; busy = false;
      for (i = 0; i < deck.length; i++) { hands[i % 2].push(deck[i]); }
      throwPairs(0); throwPairs(1);
      turn = 0;
      feed = T('oz_dealt');
      render();
    }

    function drawFromOpponent() {
      if (over || turn !== 0 || busy) { return; }
      if (!hands[1].length) { endGame(); return; }
      var idx = Math.floor(Math.random() * hands[1].length);
      var card = hands[1].splice(idx, 1)[0];
      drawnCard = card;
      hands[0].push(card);
      UI.beep('flip');
      var made = throwPairs(0);
      feed = made ? T('oz_matched') : T('oz_nomatch');
      if (made) { UI.beep('score'); }
      render();
      if (!hands[0].length) { window.setTimeout(endGame, 600); return; }
      turn = 1;
      render();
      window.setTimeout(aiTurn, 900);
    }

    function aiTurn() {
      if (over || turn !== 1) { return; }
      if (!hands[0].length) { endGame(); return; }
      var idx = Math.floor(Math.random() * hands[0].length);
      var card = hands[0].splice(idx, 1)[0];
      hands[1].push(card);
      drawnCard = card;
      var made = throwPairs(1);
      feed = pname(1) + ' ' + (made ? T('oz_ai_matched') : T('oz_ai_nomatch'));
      if (made) { UI.beep('score'); }
      render();
      if (!hands[1].length || !hands[0].length) { window.setTimeout(endGame, 600); return; }
      turn = 0;
      render();
    }

    function endGame() {
      over = true;
      var youEmpty = hands[0].length === 0;
      var won = youEmpty;
      var title = won ? T('you_win') : T('oz_lost');
      feed = won ? T('oz_you_clean') : T('oz_you_zombie');
      render();
      UI.beep(won ? 'score' : 'reject');
      api.status(title, won ? 'status-win' : 'status-lose');
      api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: T('oz_pairs') + ': ' + pairs[0] + ' - ' + pairs[1] });
    }

    if (handEl) { handEl.onclick = function () { }; }
    if (drawBtn) { drawBtn.onclick = drawFromOpponent; }

    deal();

    return {
      hint: function () { UI.toast(T('oz_hint')); },
      destroy: function () { over = true; }
    };
  }
};
