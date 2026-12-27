/* Spades: four players in two partnerships, bidding, spades always trump,
   bags and a game to 500. You and Nadim against Seif and Layla. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.spades = {
  start: function (root, opts, api) {
    var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var NAMES_AR = ['أنت', 'سيف', 'نديم', 'ليلي'];
    var NAMES_EN = ['You', 'Seif', 'Nadim', 'Layla'];
    var FACE_COL = ['#E8B84B', '#3FA96A', '#4E9BF5', '#B98CF0'];
    var TEAM = [0, 1, 0, 1];
    var TARGET = 500, LOSE_AT = -200;

    var hands = [[], [], [], []], bids = [null, null, null, null];
    var tricksWon = [0, 0, 0, 0], teamScore = [0, 0], teamBags = [0, 0];
    var trick = [], turn = 0, leader = 0, phase = 'bid', over = false, busy = false;
    var spadesBroken = false, dealer = 3, handNo = 0, feed = '', bidSel = 0;
    var lastTrick = [];

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }
    function T(k) { return UI.t(k); }
    function rv(c) { return RANKS.indexOf(c.r); }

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

    root.innerHTML = '<div class="ht-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps" id="spops"></div>' +
      '<div class="ht-mid"><div class="ht-trick" id="sptrick"></div>' +
      '<div class="ht-feed" id="spfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="sphand"></div>' +
      '<div class="ht-bar" id="spbar"><span class="ht-badge" id="spbadge"></span>' +
      '<span class="ht-scores" id="spscores" dir="ltr"></span></div>' +
      '<div class="sp-bid" id="spbid" hidden><span class="sp-bidt">' + T('sp_your_bid') + '</span>' +
      '<button type="button" class="sp-step" id="spminus">−</button>' +
      '<b class="sp-bidn" id="spbidn" dir="ltr">0</b>' +
      '<button type="button" class="sp-step" id="spplus">+</button>' +
      '<button type="button" class="sp-go" id="spgo">' + T('sp_ok') + '</button></div>' +
      '</div>';

    var opsEl = root.querySelector('#spops');
    var handEl = root.querySelector('#sphand');
    var trickEl = root.querySelector('#sptrick');
    var feedEl = root.querySelector('#spfeed');
    var badgeEl = root.querySelector('#spbadge');
    var scoresEl = root.querySelector('#spscores');
    var bidEl = root.querySelector('#spbid');
    var bidnEl = root.querySelector('#spbidn');

    function face(i) {
      var c = FACE_COL[i % 4];
      return '<svg class="ht-face" viewBox="0 0 40 40" width="26" height="26">' +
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
    function sortHand(h) {
      return h.slice(0).sort(function (a, b) {
        if (a.s !== b.s) { return SUITS.indexOf(a.s) - SUITS.indexOf(b.s); }
        return rv(a) - rv(b);
      });
    }

    function render() {
      var i, html = '';
      for (i = 1; i <= 3; i++) {
        var on = (turn === i && !over && phase === 'play') ? ' ht-opp-on' : '';
        html += '<div class="ht-opp' + on + '">' +
          '<span class="ht-av">' + face(i) + '</span>' +
          '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(i)) +
          (TEAM[i] === 0 ? ' ★' : '') + '</span>' +
          '<span class="ht-ocount" dir="ltr">' + (bids[i] === null ? '.' : bids[i] + ' / ' + tricksWon[i]) + '</span></span>' +
          '</div>';
      }
      if (opsEl) { opsEl.innerHTML = html; }
      if (trickEl) {
        var th = '', k;
        for (k = 0; k < trick.length; k++) {
          th += '<span class="ht-play"><span class="ht-who">' + UI.esc(pname(trick[k].p)) + '</span>' +
            cardHtml(trick[k].c, true) + '</span>';
        }
        trickEl.innerHTML = th || '<span class="ht-empty">' + UI.esc(T('ht_trick')) + '</span>';
      }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      if (badgeEl) {
        var txt = '';
        if (phase === 'bid') { txt = turn === 0 ? T('sp_bid_now') : T('sp_bidding') + ' ' + pname(turn); }
        else if (!over) { txt = turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(turn); }
        badgeEl.innerHTML = txt;
        badgeEl.className = 'ht-badge' + ((turn === 0 && !over) ? ' ht-badge-on' : '');
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('sp_you') + ' <b dir="ltr">' + (bids[0] === null ? '.' : bids[0]) + '/' +
          tricksWon[0] + '</b> · ' + T('sp_us') + ' <b dir="ltr">' + teamScore[0] + '</b> (' + T('sp_bags') + ' ' +
          teamBags[0] + ') · ' + T('sp_them') + ' <b dir="ltr">' + teamScore[1] + '</b> (' + T('sp_bags') + ' ' +
          teamBags[1] + ')';
      }
      var mine = sortHand(hands[0]), hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var can = (phase === 'play' && turn === 0 && !busy && !over && legalCards(0).indexOf(rows[r2][j]) >= 0);
          hh += '<button type="button" class="ht-hbtn' + (can ? '' : ' ht-dim') +
            '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' + cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (bidEl) { bidEl.hidden = !(phase === 'bid' && turn === 0 && !over); }
      if (bidnEl) { bidnEl.innerHTML = String(bidSel); }
      if (!over) {
        api.status(T('sp_hand') + ' ' + (handNo + 1) + '  ·  ' + T('sp_us') + ' ' + teamScore[0] +
          '  ·  ' + T('sp_them') + ' ' + teamScore[1]);
      }
    }

    function deal() {
      handNo++;
      var deck = shuffle(buildDeck()), i;
      hands = [[], [], [], []];
      for (i = 0; i < 52; i++) { hands[i % 4].push(deck[i]); }
      bids = [null, null, null, null];
      tricksWon = [0, 0, 0, 0];
      trick = []; lastTrick = [];
      spadesBroken = false; over = false; busy = false;
      phase = 'bid';
      dealer = (dealer + 1) % 4;
      turn = (dealer + 1) % 4;
      bidSel = 0;
      feed = T('sp_deal');
      render();
      if (turn !== 0) { window.setTimeout(aiBid, 800); }
    }

    function aiBid() {
      if (phase !== 'bid' || turn === 0) { return; }
      var p = turn, h = hands[p], i, sp = 0, high = 0, k;
      for (i = 0; i < h.length; i++) {
        if (h[i].s === '♠') { sp++; if (rv(h[i]) >= 11) { high++; } }
        else if (rv(h[i]) >= 11) { high += 0.5; }
      }
      var b = Math.round(sp * 0.75 + high - 0.5);
      if (b < 0) { b = 0; }
      if (b > 13) { b = 13; }
      bids[p] = b;
      feed = pname(p) + ' ' + T('sp_bid') + ' ' + b;
      UI.beep('tap');
      nextBid();
    }

    function nextBid() {
      var k;
      for (k = 0; k < 4; k++) { if (bids[k] === null) { break; } }
      if (k === 4) {
        phase = 'play';
        turn = (dealer + 1) % 4;
        leader = turn;
        feed = T('sp_play_on');
        render();
        if (turn !== 0) { window.setTimeout(aiPlay, 800); }
        return;
      }
      turn = (turn + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiBid, 700); }
    }

    function legalCards(p) {
      var hand = hands[p], out = [], i, onlySpades = true;
      if (!hand.length) { return out; }
      if (trick.length === 0) {
        for (i = 0; i < hand.length; i++) { if (hand[i].s !== '♠') { onlySpades = false; } }
        if (spadesBroken || onlySpades) { return hand.slice(0); }
        var safe = [];
        for (i = 0; i < hand.length; i++) { if (hand[i].s !== '♠') { safe.push(hand[i]); } }
        return safe.length ? safe : hand.slice(0);
      }
      var lead = trick[0].c.s;
      for (i = 0; i < hand.length; i++) { if (hand[i].s === lead) { out.push(hand[i]); } }
      if (out.length) { return out; }
      return hand.slice(0);
    }

    function playCard(p, card) {
      if (trick.length === 0) { feed = ''; }
      var idx = hands[p].indexOf(card);
      if (idx < 0) { return; }
      hands[p].splice(idx, 1);
      trick.push({ p: p, c: card });
      if (card.s === '♠') { spadesBroken = true; }
      UI.beep('place');
      UI.vibrate(8);
      render();
      if (trick.length === 4) { window.setTimeout(resolveTrick, 600); return; }
      turn = (p + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiPlay, 600); }
    }

    function resolveTrick() {
      var lead = trick[0].c.s, best = 0, i, k;
      for (i = 1; i < 4; i++) {
        var c = trick[i].c, b = trick[best].c;
        var cSpade = c.s === '♠', bSpade = b.s === '♠';
        if (cSpade && !bSpade) { best = i; }
        else if (cSpade && bSpade) { if (rv(c) > rv(b)) { best = i; } }
        else if (!cSpade && !bSpade && c.s === lead && b.s === lead) { if (rv(c) > rv(b)) { best = i; } }
      }
      var winner = trick[best].p;
      tricksWon[winner]++;
      lastTrick = trick.slice(0);
      feed = pname(winner) + ' ' + T('sp_took') + '  ·  ' + T('sp_round_tricks') + ' ' + tricksWon[winner];
      busy = true;
      render();
      window.setTimeout(function () {
        trick = [];
        feed = '';
        busy = false;
        turn = winner;
        leader = winner;
        render();
        if (hands[0].length === 0) { scoreHand(); return; }
        if (turn !== 0) { window.setTimeout(aiPlay, 550); }
      }, 1600);
    }

    function aiPlay() {
      if (over || turn === 0 || phase !== 'play') { return; }
      var p = turn, legal = legalCards(p), i, pick;
      if (!legal.length) { return; }
      var lead = trick.length ? trick[0].c.s : null;
      if (!lead) {
        /* leading: prefer a high card in a suit we are long in, else low spade */
        pick = legal[0];
        for (i = 0; i < legal.length; i++) {
          if (legal[i].s !== '♠' && rv(legal[i]) >= 11) { pick = legal[i]; break; }
        }
        if (pick === legal[0]) {
          for (i = 0; i < legal.length; i++) { if (rv(legal[i]) < rv(pick)) { pick = legal[i]; } }
        }
      } else {
        /* who is winning right now? */
        var best = 0, j;
        for (j = 1; j < trick.length; j++) {
          var c = trick[j].c, b = trick[best].c;
          var cs = c.s === '♠', bs = b.s === '♠';
          if (cs && !bs) { best = j; }
          else if (cs && bs && rv(c) > rv(b)) { best = j; }
          else if (!cs && !bs && c.s === lead && b.s === lead && rv(c) > rv(b)) { best = j; }
        }
        var partnerAhead = (TEAM[trick[best].p] === TEAM[p]);
        pick = legal[0];
        if (partnerAhead) {
          for (i = 0; i < legal.length; i++) { if (rv(legal[i]) < rv(pick)) { pick = legal[i]; } }
        } else {
          var winning = trick[best].c;
          var canBeat = false;
          for (i = 0; i < legal.length; i++) {
            if (legal[i].s === lead && rv(legal[i]) > rv(winning) && winning.s !== '♠') { canBeat = true; }
            if (legal[i].s === '♠' && winning.s !== '♠') { canBeat = true; }
          }
          if (canBeat) {
            for (i = 0; i < legal.length; i++) {
              if ((legal[i].s === lead || legal[i].s === '♠') && rv(legal[i]) > rv(pick) && legal[i].s !== '♥') { pick = legal[i]; }
            }
            var beaters = [], k;
            for (k = 0; k < legal.length; k++) {
              if ((legal[k].s === lead || legal[k].s === '♠') && rv(legal[k]) > rv(winning)) { beaters.push(legal[k]); }
            }
            if (beaters.length) {
              pick = beaters[0];
              for (k = 0; k < beaters.length; k++) { if (rv(beaters[k]) < rv(pick)) { pick = beaters[k]; } }
            }
          } else {
            for (i = 0; i < legal.length; i++) { if (rv(legal[i]) < rv(pick)) { pick = legal[i]; } }
          }
        }
      }
      playCard(p, pick);
    }

    function scoreHand() {
      var t, i, handPts = [0, 0], bidSum = [0, 0], nils = [0, 0], nilFail = [0, 0];
      for (i = 0; i < 4; i++) {
        if (bids[i] === 0) {
          if (tricksWon[i] === 0) { nils[TEAM[i]]++; }
          else { nilFail[TEAM[i]]++; }
        } else {
          bidSum[TEAM[i]] += bids[i];
        }
      }
      var lines = [];
      for (t = 0; t < 2; t++) {
        var teamTricks = 0;
        for (i = 0; i < 4; i++) { if (TEAM[i] === t) { teamTricks += tricksWon[i]; } }
        var delta = 0;
        if (bidSum[t] > 0 || nils[t] > 0 || nilFail[t] > 0) {
          if (teamTricks >= bidSum[t]) {
            delta += bidSum[t] * 10;
            var bags = teamTricks - bidSum[t];
            teamBags[t] += bags;
            delta += bags;
            if (teamBags[t] >= 10) { delta -= 100; teamBags[t] -= 10; }
          } else {
            delta -= bidSum[t] * 10;
          }
        }
        delta += nils[t] * 100 - nilFail[t] * 100;
        if (window.__spDebug) {
          window.__spDebug.push({ hand: handNo, team: t, bids: bids.slice(0), tricks: tricksWon.slice(0),
            bidSum: bidSum[t], teamTricks: teamTricks, bagsBefore: teamBags[t], delta: delta,
            scoreBefore: teamScore[t], scoreAfter: teamScore[t] + delta });
        }
        teamScore[t] += delta;
        handPts[t] = delta;
        lines.push((t === 0 ? T('sp_us') : T('sp_them')) + ' ' + (delta >= 0 ? '+' : '') + delta);
      }
      feed = lines.join('  ·  ');
      UI.beep('score');
      render();
      if (teamScore[0] >= TARGET || teamScore[1] >= TARGET || teamScore[0] <= LOSE_AT || teamScore[1] <= LOSE_AT) {
        over = true;
        var won = (teamScore[0] > teamScore[1]);
        var title = won ? T('you_win') : T('sp_lost');
        api.status(title + '  ' + teamScore[0] + ' - ' + teamScore[1], won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: teamScore[0] + ' - ' + teamScore[1] });
        return;
      }
      window.setTimeout(function () { if (!over) { deal(); } }, 2400);
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over || phase !== 'play' || turn !== 0 || busy) { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        if (legalCards(0).indexOf(card) < 0) { UI.beep('reject'); return; }
        playCard(0, card);
      };
    }
    var minusBtn = root.querySelector('#spminus');
    var plusBtn = root.querySelector('#spplus');
    var goBtn = root.querySelector('#spgo');
    if (minusBtn) {
      minusBtn.onclick = function () { if (bidSel > 0) { bidSel--; UI.beep('tap'); render(); } };
    }
    if (plusBtn) {
      plusBtn.onclick = function () { if (bidSel < 13) { bidSel++; UI.beep('tap'); render(); } };
    }
    if (goBtn) {
      goBtn.onclick = function () {
        if (phase !== 'bid' || turn !== 0 || over) { return; }
        bids[0] = bidSel;
        feed = pname(0) + ' ' + T('sp_bid') + ' ' + bidSel;
        UI.beep('place');
        nextBid();
      };
    }

    deal();

    return {
      hint: function () { UI.toast(T('sp_hint')); },
      destroy: function () { over = true; }
    };
  }
};
