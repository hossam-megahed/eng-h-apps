/* Bullsh*t (Cheat): play cards face down claiming the next rank in order,
   anyone can call your bluff. First to empty their hand wins. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bullshit = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var NAMES_AR = ['أنت', 'سيف', 'نديم', 'ليلي'];
    function femIdx(i) { return i === 3; }
    var NAMES_EN = ['You', 'Seif', 'Nadim', 'Layla'];
    var FACE_COL = ['#E8B84B', '#3FA96A', '#4E9BF5', '#B98CF0'];

    var hands = [[], [], [], []], pile = [], turn = 0, claimIdx = 0;
    var sel = [], over = false, feed = '', busy = false, lastPlay = null, roundNo = 1;

    function T(k) { return UI.t(k); }
    function pname(i) { return (Store.get().lang || 'ar') === 'ar' ? NAMES_AR[i] : NAMES_EN[i]; }
    function ri(c) { return RANKS.indexOf(c.r); }

    function buildDeck() {
      var d = [], s, r;
      for (s = 0; s < 4; s++) { for (r = 0; r < 13; r++) { d.push({ r: RANKS[r], s: SUITS[s] }); } }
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

    root.innerHTML = '<div class="ht-wrap bs-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps" id="bsopps"></div>' +
      '<div class="ht-mid"><div class="bs-pile" id="bspile"></div>' +
      '<div class="ht-feed" id="bsfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="bshand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="bsbadge"></span>' +
      '<button type="button" class="sp-go" id="bsplay">' + T('bs_play') + '</button>' +
      '<button type="button" class="un-catch" id="bsliar">' + T('bs_liar') + '</button></div>' +
      '<div class="ht-scores" id="bsscores"></div>' +
      '</div>';

    var opsEl = root.querySelector('#bsopps');
    var handEl = root.querySelector('#bshand');
    var pileEl = root.querySelector('#bspile');
    var feedEl = root.querySelector('#bsfeed');
    var badgeEl = root.querySelector('#bsbadge');
    var scoresEl = root.querySelector('#bsscores');

    function face(i) {
      var c = FACE_COL[i % 4];
      return '<svg class="ht-face" viewBox="0 0 40 40" width="24" height="24">' +
        '<circle cx="20" cy="20" r="19" fill="' + c + '"/><circle cx="20" cy="19" r="13" fill="#F6DFC0"/>' +
        '<circle cx="15.5" cy="17" r="2.1" fill="#22303F"/><circle cx="24.5" cy="17" r="2.1" fill="#22303F"/>' +
        '<path d="M14 24q6 5 12 0" stroke="#22303F" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M7 33q13-8 26 0" fill="' + c + '" opacity="0.85"/></svg>';
    }
    function cardHtml(c, small) {
      var red = (c.s === '♥' || c.s === '♦');
      return '<span class="ht-card' + (small ? ' ht-card-sm' : '') + (red ? ' ht-red' : '') + '">' +
        '<span class="ht-r">' + c.r + '</span><span class="ht-s">' + c.s + '</span></span>';
    }

    function render() {
      var i, html = '';
      for (i = 1; i <= 3; i++) {
        var on = (turn === i && !over) ? ' ht-opp-on' : '';
        html += '<div class="ht-opp' + on + '">' +
          '<span class="ht-av">' + face(i) + '</span>' +
          '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(i)) + '</span>' +
          '<span class="ht-ocount" dir="ltr">' + hands[i].length + '</span></span></div>';
      }
      if (opsEl) { opsEl.innerHTML = html; }
      if (pileEl) {
        pileEl.innerHTML = '<span class="bs-lbl">' + T('bs_claim') + '</span>' +
          '<span class="bs-rank" dir="ltr">' + RANKS[claimIdx] + '</span>' +
          '<span class="bs-count">' + T('bs_inpile') + ' <b dir="ltr">' + pile.length + '</b></span>';
      }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      if (badgeEl) {
        badgeEl.innerHTML = over ? '' : (turn === 0 ? T('bs_your_turn') : T('gf_turn') + ' ' + pname(turn));
        badgeEl.className = 'ht-badge';
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('bs_pick') + ' <b dir="ltr">' + sel.length + '</b> · ' + T('gr_round') + ' <b>' + roundNo + '</b>';
      }
      var mine = sortHand(hands[0]), hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var on2 = sel.indexOf(rows[r2][j]) >= 0;
          hh += '<button type="button" class="ht-hbtn' + (on2 ? ' ht-sel' : '') +
            '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' + cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (!over) {
        api.status(T('bs_your_cards') + ' ' + hands[0].length + '  ·  ' + T('bs_claim') + ' ' + RANKS[claimIdx]);
      }
    }

    function deal() {
      var deck = shuffle(buildDeck()), i;
      hands = [[], [], [], []];
      for (i = 0; i < 52; i++) { hands[i % 4].push(deck[i]); }
      pile = []; sel = []; over = false; busy = false; lastPlay = null;
      claimIdx = 0;
      turn = 0;
      feed = T('bs_start');
      render();
    }

    function play(p, cards) {
      var i;
      for (i = 0; i < cards.length; i++) {
        var k = hands[p].indexOf(cards[i]);
        if (k >= 0) { hands[p].splice(k, 1); pile.push(cards[i]); }
      }
      lastPlay = { p: p, cards: cards.slice(0), claim: RANKS[claimIdx], truthful: cards.every(function (c) { return c.r === RANKS[claimIdx]; }) };
      feed = pname(p) + ' ' + T(femIdx(p) ? 'bs_put_f' : 'bs_put') + ' <b dir="ltr">' + cards.length +
        '</b> ' + T(cards.length === 1 ? 'bs_card1' : 'bs_cards') + ' ' + T('bs_on') + ' <b dir="ltr">' + RANKS[claimIdx] + '</b>';
      UI.beep('place');
      sel = [];
      claimIdx = (claimIdx + 1) % 13;
      render();
      if (hands[p].length === 0) { window.setTimeout(function () { endRound(p); }, 500); return; }
      turn = (p + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 900); }
    }

    function challenge(by) {
      if (!lastPlay) { return; }
      var lp = lastPlay, i;
      var liar = !lp.truthful;
      var taker = liar ? lp.p : by;
      var cards = pile.slice(0);
      pile = [];
      for (i = 0; i < cards.length; i++) { hands[taker].push(cards[i]); }
      feed = (liar ? T('bs_was_lying') : T('bs_was_true')) + '  ·  ' + pname(taker) +
        ' ' + T(femIdx(taker) ? 'bs_took_f' : 'bs_took') + ' <b dir="ltr">' + cards.length + '</b>';
      UI.beep(liar ? 'score' : 'reject');
      lastPlay = null;
      render();
      /* the player who took the pile starts the next round */
      turn = taker;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 900); }
    }

    function endRound(winner) {
      over = true;
      var won = winner === 0;
      var title = won ? T('you_win') : pname(winner) + ' ' + T(femIdx(winner) ? 'lu_won_f' : 'lu_won');
      feed = pname(winner) + ' ' + T('bs_out');
      render();
      UI.beep('score');
      api.status(title, won ? 'status-win' : 'status-lose');
      api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: T('bs_sub') });
    }

    function aiTurn() {
      if (over || turn === 0 || busy) { return; }
      var p = turn, claim = RANKS[claimIdx], i, matching = [], others = [];
      /* does the computer call a bluff? */
      if (lastPlay && lastPlay.p !== p) {
        var suspicious = (lastPlay.cards.length >= 3 && Math.random() < 0.6) ||
          (lastPlay.cards.length === 2 && Math.random() < 0.25);
        if (suspicious) { challenge(p); return; }
      }
      for (i = 0; i < hands[p].length; i++) {
        if (hands[p][i].r === claim) { matching.push(hands[p][i]); } else { others.push(hands[p][i]); }
      }
      var cards;
      if (matching.length) {
        cards = matching.slice(0, Math.min(2, matching.length));
      } else {
        /* bluff with up to two low cards */
        others.sort(function (a, b) { return ri(a) - ri(b); });
        cards = others.slice(0, Math.min(2, others.length));
      }
      if (!cards.length) { challenge(p); return; }
      play(p, cards);
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over || turn !== 0) { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        var at = sel.indexOf(card);
        if (at >= 0) { sel.splice(at, 1); }
        else if (sel.length < 4) { sel.push(card); }
        else { UI.toast(T('bs_max')); }
        UI.beep('tap');
        render();
      };
    }
    var playBtn = root.querySelector('#bsplay');
    if (playBtn) {
      playBtn.onclick = function () {
        if (over || turn !== 0) { return; }
        if (!sel.length) { UI.toast(T('bs_pick')); UI.beep('reject'); return; }
        play(0, sel.slice(0));
      };
    }
    var liarBtn = root.querySelector('#bsliar');
    if (liarBtn) {
      liarBtn.onclick = function () {
        if (over) { return; }
        if (!lastPlay || lastPlay.p === 0) { UI.toast(T('bs_nothing')); UI.beep('reject'); return; }
        challenge(0);
      };
    }

    deal();

    return {
      hint: function () { UI.toast(T('bs_hint')); },
      destroy: function () { over = true; }
    };
  }
};
