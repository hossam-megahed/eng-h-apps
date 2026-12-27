/* Big Two (Chinese poker): 3 is the lowest card, 2 the highest, suits break ties,
   singles / pairs / triples / five-card hands, pass when you cannot beat it. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bigtwo = {
  start: function (root, opts, api) {
    var RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
    var SUITS = ['♦', '♣', '♥', '♠'];
    var NAMES_AR = ['أنت', 'سيف', 'نديم', 'ليلي'];
    function femIdx(i) { return i === 3; }
    var NAMES_EN = ['You', 'Seif', 'Nadim', 'Layla'];
    var FACE_COL = ['#E8B84B', '#3FA96A', '#4E9BF5', '#B98CF0'];
    var TYPE_NAME = { single: 'bt_single', pair: 'bt_pair', triple: 'bt_triple', straight: 'bt_straight', flush: 'bt_flush', full: 'bt_full', four: 'bt_four', sflush: 'bt_sflush' };
    var TYPE_RANK = { straight: 1, flush: 2, full: 3, four: 4, sflush: 5 };
    var TARGET = 100;

    var hands = [[], [], [], []], sel = [], turn = 0, table = null, tableWho = -1;
    var passCount = 0, over = false, busy = false, feed = '', scores = [0, 0, 0, 0];
    var roundNo = 0, lastWin = 0, firstPlay = true, buried = 0;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }
    function T(k) { return UI.t(k); }
    function ri(c) { return RANKS.indexOf(c.r); }
    function si(c) { return SUITS.indexOf(c.s); }
    function power(c) { return ri(c) * 4 + si(c); }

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
    function sortHand(h) { return h.slice(0).sort(function (a, b) { return power(a) - power(b); }); }

    root.innerHTML = '<div class="ht-wrap bt-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps" id="btops"></div>' +
      '<div class="ht-mid"><div class="bt-table" id="bttable"></div>' +
      '<div class="ht-feed" id="btfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="bthand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="btbadge"></span>' +
      '<button type="button" class="sp-go" id="btplay">' + T('bt_play') + '</button>' +
      '<button type="button" class="un-pass" id="btpass">' + T('bt_pass') + '</button></div>' +
      '<div class="ht-scores" id="btscores"></div>' +
      '</div>';

    var opsEl = root.querySelector('#btops');
    var handEl = root.querySelector('#bthand');
    var tableEl = root.querySelector('#bttable');
    var feedEl = root.querySelector('#btfeed');
    var badgeEl = root.querySelector('#btbadge');
    var scoresEl = root.querySelector('#btscores');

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

    /* ---------- combo detection ---------- */
    function combo(cards) {
      var n = cards.length, i, same = true, ranks = {}, rk, cnt;
      if (n === 1) { return { type: 'single', n: 1, hi: power(cards[0]), cards: cards }; }
      for (i = 1; i < n; i++) { if (cards[i].r !== cards[0].r) { same = false; } }
      if (n === 2) { return same ? { type: 'pair', n: 2, hi: power(cards[0]), cards: cards } : null; }
      if (n === 3) { return same ? { type: 'triple', n: 3, hi: power(cards[0]), cards: cards } : null; }
      if (n !== 5) { return null; }
      for (i = 0; i < 5; i++) { rk = cards[i].r; ranks[rk] = (ranks[rk] || 0) + 1; }
      var counts = [], keys = [], k;
      for (k in ranks) { if (ranks.hasOwnProperty(k)) { counts.push(ranks[k]); keys.push(k); } }
      counts.sort(function (a, b) { return b - a; });
      var allSameSuit = true;
      for (i = 1; i < 5; i++) { if (cards[i].s !== cards[0].s) { allSameSuit = false; } }
      var idxs = [];
      for (i = 0; i < 5; i++) { idxs.push(ri(cards[i])); }
      idxs.sort(function (a, b) { return a - b; });
      var straight = true;
      for (i = 1; i < 5; i++) { if (idxs[i] !== idxs[i - 1] + 1) { straight = false; } }
      if (idxs[4] === 12) { straight = false; } /* a 2 cannot be in a straight */
      var hiCard = cards[0];
      for (i = 1; i < 5; i++) { if (power(cards[i]) > power(hiCard)) { hiCard = cards[i]; } }
      if (straight && allSameSuit) { return { type: 'sflush', n: 5, hi: power(hiCard), cards: cards }; }
      if (counts[0] === 4) {
        var quad = null;
        for (k in ranks) { if (ranks.hasOwnProperty(k) && ranks[k] === 4) { quad = k; } }
        return { type: 'four', n: 5, hi: ri(quad), cards: cards };
      }
      if (counts[0] === 3 && counts[1] === 2) {
        var trip = null;
        for (k in ranks) { if (ranks.hasOwnProperty(k) && ranks[k] === 3) { trip = k; } }
        return { type: 'full', n: 5, hi: ri(trip), cards: cards };
      }
      if (allSameSuit) { return { type: 'flush', n: 5, hi: power(hiCard), cards: cards }; }
      if (straight) { return { type: 'straight', n: 5, hi: ri(hiCard), cards: cards }; }
      return null;
    }

    function beats(a, b) {
      if (!a) { return false; }
      if (!b) { return true; }
      if (a.n !== b.n) { return false; }
      if (a.type !== b.type) { return false; }
      if (a.n === 5) {
        if (TYPE_RANK[a.type] !== TYPE_RANK[b.type]) { return false; }
        return a.hi > b.hi;
      }
      return a.hi > b.hi;
    }

    function combosOf(hand) {
      /* all playable combos of a hand, cheapest first (bounded) */
      var out = [], i, j, k, l, m, byRank = {}, rk, list;
      for (i = 0; i < hand.length; i++) {
        out.push([hand[i]]);
        rk = hand[i].r;
        if (!byRank[rk]) { byRank[rk] = []; }
        byRank[rk].push(hand[i]);
      }
      for (rk in byRank) {
        if (!byRank.hasOwnProperty(rk)) { continue; }
        list = byRank[rk];
        if (list.length >= 2) { out.push([list[0], list[1]]); }
        if (list.length >= 3) { out.push([list[0], list[1], list[2]]); }
      }
      /* five-card hands: only from the sorted hand, capped for speed */
      var sorted = sortHand(hand), five = [];
      for (i = 0; i < sorted.length; i++) {
        for (j = i + 1; j < sorted.length; j++) {
          for (k = j + 1; k < sorted.length; k++) {
            for (l = k + 1; l < sorted.length; l++) {
              for (m = l + 1; m < sorted.length; m++) {
                var c = [sorted[i], sorted[j], sorted[k], sorted[l], sorted[m]];
                if (combo(c)) { five.push(c); }
              }
            }
          }
        }
      }
      five.sort(function (a, b) {
        var ca = combo(a), cb = combo(b);
        return (TYPE_RANK[ca.type] - TYPE_RANK[cb.type]) || (ca.hi - cb.hi);
      });
      out = out.concat(five);
      out.sort(function (a, b) {
        var ca = combo(a), cb = combo(b);
        if (ca.n !== cb.n) { return ca.n - cb.n; }
        if (ca.type !== cb.type) { return (TYPE_RANK[ca.type] || 0) - (TYPE_RANK[cb.type] || 0); }
        return ca.hi - cb.hi;
      });
      return out;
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
      if (tableEl) {
        if (table && table.cards) {
          var th = '<span class="bt-who">' + UI.esc(pname(tableWho)) + ' · ' + UI.esc(T(TYPE_NAME[table.type])) + '</span><span class="bt-cards">', k;
          for (k = 0; k < table.cards.length; k++) { th += cardHtml(table.cards[k], true); }
          th += '</span>';
          tableEl.innerHTML = th;
        } else {
          tableEl.innerHTML = '<span class="ht-empty">' + UI.esc(T('bt_free')) + '</span>';
        }
      }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      if (badgeEl) {
        badgeEl.innerHTML = over ? '' : (turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(turn));
        badgeEl.className = 'ht-badge' + (turn === 0 && !over ? ' ht-badge-on' : '');
      }
      if (scoresEl) {
        var s = T('bt_round') + ' <b>' + roundNo + '</b>';
        for (i = 0; i < 4; i++) { s += ' · ' + UI.esc(pname(i)) + ' <b dir="ltr">' + scores[i] + '</b>'; }
        scoresEl.innerHTML = s;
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
        api.status(T('bt_round') + ' ' + roundNo + '  ·  ' + T('bt_you') + ' ' + scores[0] + '  ·  ' + T('bt_goal') + ' ' + TARGET);
      }
    }

    function deal() {
      roundNo++;
      var deck = shuffle(buildDeck()), i, k;
      hands = [[], [], [], []];
      for (i = 0; i < 52; i++) { hands[i % 4].push(deck[i]); }
      for (i = 0; i < 4; i++) { hands[i] = sortHand(hands[i]); }
      sel = []; table = null; tableWho = -1; passCount = 0; over = false; busy = false; firstPlay = true; buried = 0;
      /* the holder of the 3 of diamonds starts */
      for (i = 0; i < 4; i++) {
        for (k = 0; k < hands[i].length; k++) {
          if (hands[i][k].r === '3' && hands[i][k].s === '♦') { turn = i; }
        }
      }
      feed = turn === 0 ? T('bt_you_start') : pname(turn) + ' ' + T('bt_starts');
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 800); }
    }

    function hasThreeD(cards) {
      var i;
      for (i = 0; i < cards.length; i++) { if (cards[i].r === '3' && cards[i].s === '♦') { return true; } }
      return false;
    }

    function playCombo(p, cards) {
      var c = combo(cards), i;
      if (firstPlay && !hasThreeD(cards)) { return; }
      for (i = 0; i < cards.length; i++) {
        var idx = hands[p].indexOf(cards[i]);
        if (idx >= 0) { hands[p].splice(idx, 1); }
      }
      if (table && table.cards) { buried += table.cards.length; }
      table = c;
      tableWho = p;
      passCount = 0;
      firstPlay = false;
      if (window.__btDebug) {
        window.__btDebug.push({ p: p, type: c.type, cards: cards.length, mine: hands[0].length,
          opps: [hands[1].length, hands[2].length, hands[3].length], onTable: c.cards.length, buried: buried });
      }
      feed = pname(p) + ' ' + T('bt_played') + ' ' + T(TYPE_NAME[c.type]);
      sel = [];
      UI.beep('place');
      UI.vibrate(8);
      render();
      if (hands[p].length === 0) { window.setTimeout(function () { endRound(p); }, 500); return; }
      turn = (p + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 700); }
    }

    function passTurn(p) {
      passCount++;
      feed = pname(p) + ' ' + T('bt_passed');
      if (passCount >= 3) {
        /* the last player to play takes the lead */
        table = null;
        tableWho = -1;
        passCount = 0;
        turn = p;
        feed = T('bt_newtrick') + ' ' + pname(p);
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 700); }
        return;
      }
      turn = (p + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiTurn, 650); }
    }

    function aiTurn() {
      if (over || turn === 0) { return; }
      var p = turn, all = combosOf(hands[p]), i, pick = null;
      for (i = 0; i < all.length; i++) {
        var c = combo(all[i]);
        if (!c) { continue; }
        if (firstPlay && !hasThreeD(all[i])) { continue; }
        if (beats(c, table)) { pick = all[i]; break; }
      }
      if (!pick) { passTurn(p); return; }
      playCombo(p, pick);
    }

    function endRound(winner) {
      var i, pts = 0;
      for (i = 0; i < 4; i++) {
        if (i !== winner) { pts += hands[i].length; }
      }
      scores[winner] += pts;
      lastWin = winner;
      feed = pname(winner) + ' ' + T('bt_won') + ' +' + pts;
      UI.beep('score');
      var i2, best = -1, bi = 0;
      for (i2 = 0; i2 < 4; i2++) { if (scores[i2] > best) { best = scores[i2]; bi = i2; } }
      if (best >= TARGET) {
        over = true;
        var won = bi === 0;
        var title = won ? T('you_win') : pname(bi) + ' ' + T(femIdx(bi) ? 'lu_won_f' : 'lu_won');
        render();
        api.status(title + '  ' + scores.join(' - '), won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: T('bt_you') + ': ' + scores[0] });
        return;
      }
      render();
      window.setTimeout(function () { if (!over) { deal(); } }, 2200);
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
        if (at >= 0) { sel.splice(at, 1); } else { sel.push(card); }
        UI.beep('tap');
        render();
      };
    }
    var playBtn = root.querySelector('#btplay');
    if (playBtn) {
      playBtn.onclick = function () {
        if (over || turn !== 0) { return; }
        if (!sel.length) { UI.toast(T('bt_pick')); UI.beep('reject'); return; }
        if (firstPlay && !hasThreeD(sel)) { UI.toast(T('bt_three_d')); UI.beep('reject'); return; }
        var c = combo(sel);
        if (!c) { UI.toast(T('bt_bad')); UI.beep('reject'); return; }
        if (!beats(c, table)) { UI.toast(T('bt_low')); UI.beep('reject'); return; }
        playCombo(0, sel.slice(0));
      };
    }
    var passBtn = root.querySelector('#btpass');
    if (passBtn) {
      passBtn.onclick = function () {
        if (over || turn !== 0) { return; }
        if (!table) { UI.toast(T('bt_must')); UI.beep('reject'); return; }
        sel = [];
        passTurn(0);
      };
    }

    deal();

    return {
      hint: function () { UI.toast(T('bt_hint')); },
      destroy: function () { over = true; }
    };
  }
};
