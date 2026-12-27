/* Truco: three cards each, best of three tricks, and the stake climbs from one
   to three, six, nine and twelve when someone calls. First to twelve wins. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.truco = {
  start: function (root, opts, api) {
    /* rank order for truco: 3 is the highest, 4 the lowest */
    var RANKS = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var TARGET = 12;
    var STAKES = [1, 3, 6, 9, 12];

    var hands = [[], []], played = [[], []], scores = [0, 0], roundNo = 0;
    var turn = 0, trickNo = 0, tricks = [0, 0], stake = 1, stakeIdx = 0;
    var phase = 'play', over = false, feed = '', pendingCall = 0, leader = 0;
    var roundValue = 1, lastWinner = -1, busy = false;

    function T(k) { return UI.t(k); }
    function pname(i) { return i === 0 ? T('gr_you') : T('gr_ai'); }
    function ri(c) { return RANKS.indexOf(c.r); }

    function buildDeck() {
      var d = [], s, r;
      for (s = 0; s < 4; s++) { for (r = 0; r < 10; r++) { d.push({ r: RANKS[r], s: SUITS[s] }); } }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function sortHand(h) { return h.slice(0).sort(function (a, b) { return ri(b) - ri(a); }); }

    root.innerHTML = '<div class="ht-wrap tr-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps"><div class="ht-opp" id="tropp"></div></div>' +
      '<div class="ht-mid"><div class="tr-table" id="trtable"></div>' +
      '<div class="ht-feed" id="trfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="trhand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="trbadge"></span>' +
      '<button type="button" class="sp-go" id="trtruco">' + T('tr_truco') + '</button>' +
      '<button type="button" class="un-pass" id="trrun">' + T('tr_run') + '</button></div>' +
      '<div class="ht-scores" id="trscores"></div>' +
      '</div>';

    var oppEl = root.querySelector('#tropp');
    var handEl = root.querySelector('#trhand');
    var tableEl = root.querySelector('#trtable');
    var feedEl = root.querySelector('#trfeed');
    var badgeEl = root.querySelector('#trbadge');
    var scoresEl = root.querySelector('#trscores');
    var trucoBtn = root.querySelector('#trtruco');
    var runBtn = root.querySelector('#trrun');

    function cardHtml(c, small) {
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
      if (tableEl) {
        var html = '<span class="tr-stake">' + T('tr_stake') + ' <b dir="ltr">' + stake + '</b></span>' +
          '<span class="tr-played">';
        var i;
        for (i = 0; i < 2; i++) {
          html += '<span class="tr-side">';
          if (played[i].length) {
            html += '<span class="tr-who">' + UI.esc(pname(i)) + '</span>' + cardHtml(played[i][played[i].length - 1], true);
          }
          html += '</span>';
        }
        html += '</span>';
        tableEl.innerHTML = html;
      }
      if (feedEl) { feedEl.innerHTML = feed; }
      if (badgeEl) {
        var txt = '';
        if (!over) {
          if (pendingCall > 0) { txt = T('tr_asked'); }
          else { txt = turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(1); }
        }
        badgeEl.innerHTML = txt;
        badgeEl.className = 'ht-badge';
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('gr_round') + ' <b>' + roundNo + '</b> · ' + UI.esc(pname(0)) +
          ' <b dir="ltr">' + scores[0] + '</b> · ' + UI.esc(pname(1)) + ' <b dir="ltr">' + scores[1] + '</b>' +
          ' · ' + T('cb_to') + ' <b dir="ltr">' + TARGET + '</b>';
      }
      if (trucoBtn) {
        if (pendingCall === 2) {
          trucoBtn.style.display = '';
          trucoBtn.innerHTML = T('tr_accept') + ' ' + STAKES[Math.min(STAKES.length - 1, stakeIdx + 1)];
        } else if (pendingCall === 1) {
          trucoBtn.style.display = 'none';
        } else {
          trucoBtn.style.display = '';
          trucoBtn.innerHTML = T('tr_call') + ' ' + STAKES[Math.min(STAKES.length - 1, stakeIdx + 1)];
        }
      }
      if (runBtn) { runBtn.style.display = (pendingCall > 0) ? '' : 'none'; }
      var mine = sortHand(hands[0]), hh = '', j;
      for (j = 0; j < mine.length; j++) {
        var can = (phase === 'play' && turn === 0 && !over && pendingCall === 0);
        hh += '<button type="button" class="ht-hbtn' + (can ? '' : ' ht-dim') +
          '" data-idx="' + hands[0].indexOf(mine[j]) + '">' + cardHtml(mine[j], true) + '</button>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (!over) {
        api.status(T('gr_round') + ' ' + roundNo + '  ·  ' + pname(0) + ' ' + scores[0] + '  ·  ' +
          pname(1) + ' ' + scores[1] + '  ·  ' + T('tr_value') + ' ' + stake);
      }
    }

    function deal() {
      roundNo++;
      var deck = shuffle(buildDeck()), i;
      hands = [[], []];
      for (i = 0; i < 3; i++) { hands[0].push(deck.pop()); }
      for (i = 0; i < 3; i++) { hands[1].push(deck.pop()); }
      played = [[], []]; trickNo = 0; tricks = [0, 0]; stake = 1; stakeIdx = 0;
      over = false; pendingCall = 0; phase = 'play'; busy = false;
      leader = roundNo % 2 === 1 ? 0 : 1;
      turn = leader;
      feed = T('tr_dealt');
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 800); }
    }

    function playCard(p, card) {
      var idx = hands[p].indexOf(card);
      if (idx < 0) { return; }
      if (played[0].length && played[1].length) { played = [[], []]; }
      hands[p].splice(idx, 1);
      played[p].push(card);
      UI.beep('place');
      render();
      if (played[0].length && played[1].length) {
        window.setTimeout(resolveTrick, 600);
        return;
      }
      turn = 1 - p;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 700); }
    }

    function resolveTrick() {
      var a = played[0][played[0].length - 1], b = played[1][played[1].length - 1];
      var winner;
      if (ri(a) > ri(b)) { winner = 0; }
      else if (ri(b) > ri(a)) { winner = 1; }
      else { winner = leader; } /* ties go to the hand that led */
      tricks[winner]++;
      lastWinner = winner;
      feed = pname(winner) + ' ' + T('tr_took') + '  ·  <b dir="ltr">' + tricks[0] + ' - ' + tricks[1] + '</b>';
      trickNo++;
      UI.beep('score');
      render();
      if (tricks[winner] === 2 || trickNo === 3) {
        window.setTimeout(function () { endRound(winner); }, 700);
        return;
      }
      leader = winner;
      turn = winner;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 700); }
    }

    function endRound(winner) {
      over = true;
      scores[winner] += stake;
      feed = pname(winner) + ' ' + T('tr_won') + ' <b dir="ltr">' + stake + '</b>';
      render();
      if (scores[0] >= TARGET || scores[1] >= TARGET) {
        var won = scores[0] >= TARGET;
        var title = won ? T('you_win') : T('tr_lost');
        api.status(title + '  ' + scores[0] + ' - ' + scores[1], won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: scores[0] + ' - ' + scores[1] });
        return;
      }
      window.setTimeout(function () { if (!over) { deal(); } }, 2200);
    }

    function aiTurn() {
      if (over || turn !== 1 || busy) { return; }
      /* maybe call truco */
      if (pendingCall === 0 && stakeIdx < STAKES.length - 1 && hands[1].length <= 2 && Math.random() < 0.35) {
        callTruco(1);
        return;
      }
      var hand = hands[1], i, pick = hand[0];
      /* play the strongest card when behind in tricks, the weakest when ahead */
      var strong = hand[0];
      for (i = 1; i < hand.length; i++) { if (ri(hand[i]) > ri(strong)) { strong = hand[i]; } }
      var weak = hand[0];
      for (i = 1; i < hand.length; i++) { if (ri(hand[i]) < ri(weak)) { weak = hand[i]; } }
      pick = (tricks[1] > tricks[0]) ? weak : strong;
      playCard(1, pick);
    }

    function callTruco(p) {
      if (over || stakeIdx >= STAKES.length - 1) { return; }
      pendingCall = p === 0 ? 1 : 2;
      feed = pname(p) + ' ' + T('tr_called') + ' <b dir="ltr">' + STAKES[stakeIdx + 1] + '</b>';
      render();
      if (p === 0) { window.setTimeout(aiAnswer, 900); }
    }

    function aiAnswer() {
      if (over || pendingCall !== 1) { return; }
      /* accept when holding a strong hand, otherwise run */
      var best = 0, i;
      for (i = 0; i < hands[1].length; i++) { if (ri(hands[1][i]) > best) { best = ri(hands[1][i]); } }
      var accepts = (best >= 7) || (tricks[1] > 0) || Math.random() < 0.35;
      if (accepts) {
        stakeIdx++;
        stake = STAKES[stakeIdx];
        pendingCall = 0;
        feed = pname(1) + ' ' + T('tr_accepted') + ' <b dir="ltr">' + stake + '</b>';
        UI.beep('tap');
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 700); }
      } else {
        pendingCall = 0;
        over = true;
        scores[0] += stake;
        feed = pname(1) + ' ' + T('tr_ran') + '  ·  ' + T('gr_you') + ' +' + stake;
        render();
        UI.beep('score');
        if (scores[0] >= TARGET) {
          api.status(T('you_win'), 'status-win');
          api.finish({ outcome: 'win', title: T('you_win'), sub: scores[0] + ' - ' + scores[1] });
          return;
        }
        window.setTimeout(function () { if (!over) { deal(); } }, 2000);
      }
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over || turn !== 0 || pendingCall > 0 || phase !== 'play') { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        playCard(0, card);
      };
    }
    if (trucoBtn) {
      trucoBtn.onclick = function () {
        if (over) { return; }
        if (pendingCall === 2) {
          stakeIdx++;
          stake = STAKES[stakeIdx];
          pendingCall = 0;
          feed = pname(0) + ' ' + T('tr_accepted') + ' <b dir="ltr">' + stake + '</b>';
          UI.beep('tap');
          render();
          if (turn !== 0) { window.setTimeout(aiTurn, 700); }
          return;
        }
        if (turn !== 0 || pendingCall > 0) { return; }
        if (stakeIdx >= STAKES.length - 1) { UI.toast(T('tr_max')); UI.beep('reject'); return; }
        callTruco(0);
      };
    }
    if (runBtn) {
      runBtn.onclick = function () {
        if (pendingCall !== 2 || over) { return; }
        pendingCall = 0;
        over = true;
        scores[1] += stake;
        feed = pname(0) + ' ' + T('tr_you_ran') + '  ·  ' + pname(1) + ' +' + stake;
        render();
        if (scores[1] >= TARGET) {
          api.status(T('tr_lost'), 'status-lose');
          api.finish({ outcome: 'lose', title: T('tr_lost'), sub: scores[0] + ' - ' + scores[1] });
          return;
        }
        window.setTimeout(function () { if (!over) { deal(); } }, 2000);
      };
    }

    if (window.__trTest) { window.__trRank = RANKS.slice(0); window.__trRi = ri; }
    deal();

    return {
      hint: function () { UI.toast(T('tr_hint')); },
      destroy: function () { over = true; }
    };
  }
};
