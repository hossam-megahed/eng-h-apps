/* Cribbage for two players: deal six, throw two to the crib, cut a starter,
   peg to thirty-one, then count hands and the crib. First to 121. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.cribbage = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var TARGET = 121;

    var hands = [[], []], crib = [], starter = null, deck = [], kept = [[], []];
    var scores = [0, 0], dealer = 0, phase = 'discard', turn = 0, count = 0;
    var played = [], sel = [], feed = '', over = false, roundNo = 0;
    var lastPeg = 0, goCalled = [false, false];

    function T(k) { return UI.t(k); }
    function pname(i) { return i === 0 ? T('gr_you') : T('gr_ai'); }
    function val(c) {
      if (c.r === 'A') { return 1; }
      if (c.r === 'J' || c.r === 'Q' || c.r === 'K') { return 10; }
      return parseInt(c.r, 10);
    }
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
        if (a.s !== b.s) { return SUITS.indexOf(a.s) - SUITS.indexOf(b.s); }
        return ri(a) - ri(b);
      });
    }

    root.innerHTML = '<div class="ht-wrap cb-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps"><div class="ht-opp" id="cbopp"></div></div>' +
      '<div class="ht-mid"><div class="cb-piles" id="cbpiles"></div>' +
      '<div class="ht-feed" id="cbfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="cbhand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="cbbadge"></span>' +
      '<button type="button" class="sp-go" id="cbplay">' + T('cb_play') + '</button>' +
      '<button type="button" class="un-pass" id="cbgo">' + T('cb_go') + '</button></div>' +
      '<div class="ht-scores" id="cbscores"></div>' +
      '</div>';

    var oppEl = root.querySelector('#cbopp');
    var handEl = root.querySelector('#cbhand');
    var pilesEl = root.querySelector('#cbpiles');
    var feedEl = root.querySelector('#cbfeed');
    var badgeEl = root.querySelector('#cbbadge');
    var scoresEl = root.querySelector('#cbscores');

    function cardHtml(c, small) {
      var red = (c.s === '♥' || c.s === '♦');
      return '<span class="ht-card' + (small ? ' ht-card-sm' : '') + (red ? ' ht-red' : '') + '">' +
        '<span class="ht-r">' + c.r + '</span><span class="ht-s">' + c.s + '</span></span>';
    }

    /* ---------- counting ---------- */
    function countHand(cards) {
      /* cards = 4 hand cards + starter; returns {total, parts[]} */
      var pts = 0, parts = [], i, j, k, sum;
      /* fifteens */
      for (i = 1; i < 32; i++) {
        sum = 0;
        for (j = 0; j < 5; j++) { if (i & (1 << j)) { sum += val(cards[j]); } }
        if (sum === 15) { pts += 2; parts.push('15'); }
      }
      /* pairs and runs of three or more */
      var byRank = {}, rk;
      for (i = 0; i < 5; i++) {
        rk = cards[i].r;
        if (!byRank[rk]) { byRank[rk] = 0; }
        byRank[rk]++;
      }
      for (rk in byRank) {
        if (!byRank.hasOwnProperty(rk)) { continue; }
        if (byRank[rk] === 2) { pts += 2; parts.push('pair'); }
        if (byRank[rk] === 3) { pts += 6; parts.push('three'); }
        if (byRank[rk] === 4) { pts += 12; parts.push('four'); }
      }
      /* runs: longest consecutive rank sequence present, times multiplicities */
      var present = [], seen = {};
      for (i = 0; i < 5; i++) { seen[ri(cards[i])] = (seen[ri(cards[i])] || 0) + 1; }
      for (i = 0; i < 13; i++) { if (seen[i]) { present.push(i); } }
      var bestLen = 0, runStart = -1, idx;
      for (i = 0; i < present.length; i++) {
        var len = 1;
        for (j = i; j + 1 < present.length && present[j + 1] === present[j] + 1; j++) { len++; }
        if (len > bestLen) { bestLen = len; runStart = i; }
      }
      if (bestLen >= 3) {
        var mult = 1;
        for (k = 0; k < bestLen; k++) { mult *= seen[present[runStart + k]]; }
        pts += bestLen * mult;
        parts.push('run' + bestLen);
      }
      /* flush: four in hand, five with the starter */
      var suit = cards[0].s, same = 1;
      for (i = 1; i < 4; i++) { if (cards[i].s === suit) { same++; } }
      if (same === 4) {
        pts += 4; parts.push('flush4');
        if (cards[4].s === suit) { pts += 1; parts.push('flush5'); }
      }
      /* nobs: jack in hand matching the starter suit */
      for (i = 0; i < 4; i++) {
        if (cards[i].r === 'J' && cards[i].s === cards[4].s) { pts += 1; parts.push('nobs'); }
      }
      return { total: pts, parts: parts };
    }

    function render() {
      if (oppEl) {
        var on = (turn === 1 && phase === 'play' && !over) ? ' ht-opp-on' : '';
        oppEl.className = 'ht-opp' + on;
        oppEl.innerHTML = '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(1)) +
          '</span><span class="ht-ocount" dir="ltr">' + hands[1].length + '</span>' +
          '<span class="cb-cards">' + T('cb_cards') + '</span></span>';
      }
      if (pilesEl) {
        var html = '<span class="cb-pile"><span class="cb-lbl">' + T('cb_count') + '</span>' +
          '<span class="cb-num" dir="ltr">' + count + '</span></span>' +
          '<span class="cb-pile"><span class="cb-lbl">' + T('cb_starter') + '</span>' +
          (starter ? cardHtml(starter, true) : '<span class="ht-empty">.</span>') + '</span>' +
          '<span class="cb-pile"><span class="cb-lbl">' + T('cb_crib') + '</span>' +
          '<span class="cb-num" dir="ltr">' + crib.length + '</span></span>';
        pilesEl.innerHTML = html;
      }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      if (badgeEl) {
        var txt = '';
        if (!over) {
          if (phase === 'discard') { txt = T('cb_pick_crib') + ' (' + sel.length + '/2)'; }
          else if (phase === 'play') { txt = turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(1); }
          else { txt = T('cb_counting'); }
        }
        badgeEl.innerHTML = txt;
        badgeEl.className = 'ht-badge';
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('gr_round') + ' <b>' + roundNo + '</b> · ' + UI.esc(pname(0)) +
          ' <b dir="ltr">' + scores[0] + '</b> · ' + UI.esc(pname(1)) + ' <b dir="ltr">' + scores[1] + '</b>' +
          ' · ' + T('cb_dealer') + ' ' + UI.esc(pname(dealer));
      }
      var mine = sortHand(hands[0]), hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var fits = (phase !== 'play') || (count + val(rows[r2][j]) <= 31);
          var can = (phase === 'discard' && !over) || (phase === 'play' && turn === 0 && !over && fits);
          hh += '<button type="button" class="ht-hbtn' + (sel.indexOf(rows[r2][j]) >= 0 ? ' ht-sel' : '') +
            (can ? '' : ' ht-dim') + '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' +
            cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (!over) {
        api.status(T('gr_round') + ' ' + roundNo + '  ·  ' + pname(0) + ' ' + scores[0] + '  ·  ' +
          pname(1) + ' ' + scores[1] + '  ·  ' + T('cb_to') + ' ' + TARGET);
      }
    }

    function deal() {
      roundNo++;
      deck = shuffle(buildDeck());
      hands = [[], []];
      crib = []; starter = null; played = []; count = 0; sel = [];
      goCalled = [false, false];
      phase = 'discard'; over = false;
      var i;
      for (i = 0; i < 6; i++) { hands[0].push(deck.pop()); }
      for (i = 0; i < 6; i++) { hands[1].push(deck.pop()); }
      /* the computer throws two to the crib */
      kept = [[], []];
      var aiSorted = sortHand(hands[1]), worst = aiSorted.slice(0, 2);
      for (i = 0; i < worst.length; i++) {
        var k = hands[1].indexOf(worst[i]);
        if (k >= 0) { hands[1].splice(k, 1); crib.push(worst[i]); }
      }
      kept[1] = hands[1].slice(0);
      feed = T('cb_dealt');
      turn = 0;
      render();
    }

    function startPlay() {
      starter = deck.pop();
      phase = 'play';
      turn = (dealer + 1) % 2;
      count = 0;
      played = [];
      feed = T('cb_starter') + ' ' + starter.r + starter.s;
      render();
      if (turn !== 0) { window.setTimeout(aiPlay, 800); }
    }

    function pegPoints(prevPlayed, card, newCount) {
      var pts = 0, i, same = 1;
      if (newCount === 15) { pts += 2; }
      if (newCount === 31) { pts += 2; }
      /* pairs in a row */
      for (i = prevPlayed.length - 1; i >= 0; i--) {
        if (prevPlayed[i].r === card.r) { same++; } else { break; }
      }
      if (same === 2) { pts += 2; }
      if (same === 3) { pts += 6; }
      if (same === 4) { pts += 12; }
      /* runs in the last cards played */
      var seq = prevPlayed.concat([card]), j, k, run = 0;
      for (k = 3; k <= seq.length; k++) {
        var tail = seq.slice(seq.length - k), ranks = [], ok = true, seen2 = {};
        for (j = 0; j < tail.length; j++) {
          if (seen2[ri(tail[j])]) { ok = false; }
          seen2[ri(tail[j])] = true;
          ranks.push(ri(tail[j]));
        }
        if (!ok) { continue; }
        ranks.sort(function (a, b) { return a - b; });
        var consecutive = true;
        for (j = 1; j < ranks.length; j++) { if (ranks[j] !== ranks[j - 1] + 1) { consecutive = false; } }
        if (consecutive) { run = k; }
      }
      if (run >= 3) { pts += run; }
      return pts;
    }

    function playCard(p, card) {
      var idx = hands[p].indexOf(card);
      if (idx < 0) { return; }
      hands[p].splice(idx, 1);
      var pts = pegPoints(played, card, count + val(card));
      played.push(card);
      count += val(card);
      if (pts) { scores[p] += pts; }
      feed = pname(p) + ' ' + T('cb_played') + ' ' + card.r + card.s + '  ·  ' + T('cb_count') + ' ' + count +
        (pts ? '  ·  +' + pts : '');
      UI.beep('place');
      sel = [];
      render();
      if (hands[0].length === 0 && hands[1].length === 0) {
        window.setTimeout(countHands, 700);
        return;
      }
      /* next player who can still play */
      var next = 1 - p;
      if (count >= 31 || !canPlay(next)) {
        var other = next;
        if (canPlay(other)) {
          feed += '  ·  ' + T('cb_go') + ' ' + pname(p);
          if (count === 31 || count === 15) { scores[p] += 0; }
          count = 0;
          played = [];
          turn = other;
          render();
          if (turn !== 0) { window.setTimeout(aiPlay, 700); }
          return;
        }
        /* both cannot play: last player scores a go */
        scores[p] += 1;
        count = 0;
        played = [];
        turn = 1 - p;
        render();
        if (turn !== 0) { window.setTimeout(aiPlay, 700); }
        return;
      }
      turn = next;
      render();
      if (turn !== 0) { window.setTimeout(aiPlay, 700); }
    }

    function canPlay(p) {
      var i;
      for (i = 0; i < hands[p].length; i++) { if (count + val(hands[p][i]) <= 31) { return true; } }
      return false;
    }

    function aiPlay() {
      if (over || phase !== 'play' || turn !== 1) { return; }
      var i, legal = [];
      for (i = 0; i < hands[1].length; i++) { if (count + val(hands[1][i]) <= 31) { legal.push(hands[1][i]); } }
      if (!legal.length) {
        /* the computer says go */
        var other = 0;
        if (canPlay(other)) {
          feed = pname(1) + ' ' + T('cb_says_go');
          count = 0; played = []; turn = other;
          render();
          return;
        }
        scores[0] += 1;
        count = 0; played = []; turn = 0;
        render();
        return;
      }
      /* pick the card that scores most right now, else the highest */
      var best = legal[0], bestPts = -1;
      for (i = 0; i < legal.length; i++) {
        var pts = pegPoints(played, legal[i], count + val(legal[i]));
        if (pts > bestPts || (pts === bestPts && val(legal[i]) > val(best))) { bestPts = pts; best = legal[i]; }
      }
      playCard(1, best);
    }

    function countHands() {
      phase = 'count';
      var nonDealer = 1 - dealer;
      var h1 = kept[nonDealer].concat([starter]);
      var c1 = countHand(h1);
      scores[nonDealer] += c1.total;
      var h2 = kept[dealer].concat([starter]);
      var c2 = countHand(h2);
      scores[dealer] += c2.total;
      var cc = countHand(crib.concat([starter]));
      scores[dealer] += cc.total;
      feed = pname(nonDealer) + ' ' + c1.total + '  ·  ' + pname(dealer) + ' ' + c2.total +
        '  ·  ' + T('cb_crib') + ' ' + cc.total;
      UI.beep('score');
      render();
      if (scores[0] >= TARGET || scores[1] >= TARGET) {
        over = true;
        var won = scores[0] >= TARGET;
        var title = won ? T('you_win') : T('cb_lost');
        api.status(title + '  ' + scores[0] + ' - ' + scores[1], won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: scores[0] + ' - ' + scores[1] });
        return;
      }
      dealer = 1 - dealer;
      window.setTimeout(function () { if (!over) { deal(); } }, 2600);
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over) { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        if (phase === 'discard') {
          var at = sel.indexOf(card);
          if (at >= 0) { sel.splice(at, 1); }
          else if (sel.length < 2) { sel.push(card); }
          UI.beep('tap');
          render();
          if (sel.length === 2) {
            var i;
            for (i = 0; i < sel.length; i++) {
              var k = hands[0].indexOf(sel[i]);
              if (k >= 0) { hands[0].splice(k, 1); crib.push(sel[i]); }
            }
            kept[0] = hands[0].slice(0);
            sel = [];
            feed = T('cb_threw');
            render();
            window.setTimeout(startPlay, 500);
          }
          return;
        }
        if (phase === 'play' && turn === 0) {
          if (count + val(card) > 31) { UI.toast(T('cb_over31')); UI.beep('reject'); return; }
          playCard(0, card);
        }
      };
    }
    var playBtn = root.querySelector('#cbplay');
    var goBtn = root.querySelector('#cbgo');
    if (playBtn) { playBtn.style.display = 'none'; }
    if (goBtn) {
      goBtn.onclick = function () {
        if (over || phase !== 'play' || turn !== 0) { return; }
        if (canPlay(0)) { UI.toast(T('cb_can_play')); UI.beep('reject'); return; }
        feed = pname(0) + ' ' + T('cb_says_go');
        if (canPlay(1)) {
          count = 0; played = []; turn = 1;
          render();
          window.setTimeout(aiPlay, 700);
        } else {
          scores[1] += 1;
          count = 0; played = []; turn = 0;
          render();
        }
      };
    }

    if (window.__cbTest) { window.__cbCount = countHand; }
    deal();

    return {
      hint: function () { UI.toast(T('cb_hint')); },
      destroy: function () { over = true; }
    };
  }
};
