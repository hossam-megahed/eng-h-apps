/* Gin Rummy: ten cards each, draw, meld, knock, lay off, gin bonus and a game to 100.
   You against one computer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.ginrummy = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var TARGET = 100;

    var stock = [], discard = [], hands = [[], []], turn = 0, phase = 'draw';
    var scores = [0, 0], roundNo = 0, over = false, feed = '', sel = null;
    var knockedBy = -1, lastMelds = [[], []];

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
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

    /* ---------- melds ---------- */
    function bestMelds(cards) {
      var best = { used: [], dead: 9999, count: 0 };
      function consider(usedArr) {
        var i, dead = 0, count = 0;
        for (i = 0; i < cards.length; i++) {
          if (usedArr[i]) { count++; } else { dead += val(cards[i]); }
        }
        if (count > best.count || (count === best.count && dead < best.dead)) {
          best = { used: usedArr.slice(0), dead: dead, count: count };
        }
      }
      function rec(start, used) {
        var i, j, k, run, set;
        consider(used);
        for (i = start; i < cards.length; i++) {
          if (used[i]) { continue; }
          /* sets: same rank, 3 or 4 cards */
          set = [i];
          for (j = i + 1; j < cards.length && set.length < 4; j++) {
            if (!used[j] && cards[j].r === cards[i].r) { set.push(j); }
          }
          if (set.length >= 3) {
            for (k = 3; k <= set.length; k++) {
              var u2 = used.slice(0), m;
              for (m = 0; m < k; m++) { u2[set[m]] = 1; }
              rec(i + 1, u2);
            }
          }
          /* runs: same suit, consecutive */
          run = [i];
          var need = ri(cards[i]) + 1;
          for (j = i + 1; j < cards.length && need <= 12; j++) {
            if (!used[j] && cards[j].s === cards[i].s && ri(cards[j]) === need) { run.push(j); need++; }
          }
          if (run.length >= 3) {
            for (k = 3; k <= run.length; k++) {
              var u3 = used.slice(0), m2;
              for (m2 = 0; m2 < k; m2++) { u3[run[m2]] = 1; }
              rec(i + 1, u3);
            }
          }
        }
      }
      var init = [], z;
      for (z = 0; z < cards.length; z++) { init.push(0); }
      rec(0, init);
      var melds = [], dead = [], i2;
      for (i2 = 0; i2 < cards.length; i2++) {
        if (best.used[i2]) { melds.push(cards[i2]); } else { dead.push(cards[i2]); }
      }
      return { melds: melds, dead: dead, deadVal: best.dead };
    }

    root.innerHTML = '<div class="ht-wrap gr-wrap">' +
      '<div class="ht-table">' +
      '<div class="ht-opps"><div class="ht-opp" id="gropp"></div></div>' +
      '<div class="ht-mid"><div class="gr-piles" id="grpiles"></div>' +
      '<div class="ht-feed" id="grfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="grhand"></div>' +
      '<div class="gr-dead" id="grdead"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="grbadge"></span>' +
      '<button type="button" class="sp-go" id="grdraw">' + T('gr_draw') + '</button>' +
      '<button type="button" class="un-pass" id="grtake">' + T('gr_take') + '</button>' +
      '<button type="button" class="un-draw" id="grknock">' + T('gr_knock') + '</button></div>' +
      '<div class="ht-scores" id="grscores"></div>' +
      '</div>';

    var oppEl = root.querySelector('#gropp');
    var handEl = root.querySelector('#grhand');
    var pilesEl = root.querySelector('#grpiles');
    var feedEl = root.querySelector('#grfeed');
    var badgeEl = root.querySelector('#grbadge');
    var scoresEl = root.querySelector('#grscores');
    var deadEl = root.querySelector('#grdead');

    function cardHtml(c, small) {
      var red = (c.s === '♥' || c.s === '♦');
      return '<span class="ht-card' + (small ? ' ht-card-sm' : '') + (red ? ' ht-red' : '') + '">' +
        '<span class="ht-r">' + c.r + '</span><span class="ht-s">' + c.s + '</span></span>';
    }

    function render() {
      if (oppEl) {
        var on = (turn === 1 && !over) ? ' ht-opp-on' : '';
        oppEl.className = 'ht-opp' + on;
        oppEl.innerHTML = '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(1)) + '</span>' +
          '<span class="ht-ocount" dir="ltr">' + hands[1].length + '</span></span>';
      }
      if (pilesEl) {
        var top = discard.length ? discard[discard.length - 1] : null;
        pilesEl.innerHTML = '<span class="gr-pile"><span class="gr-lbl">' + T('gr_stock') + '</span>' +
          '<span class="gr-count" dir="ltr">' + stock.length + '</span></span>' +
          '<span class="gr-pile"><span class="gr-lbl">' + T('gr_discard') + '</span>' +
          (top ? cardHtml(top, true) : '<span class="ht-empty">.</span>') + '</span>';
      }
      if (feedEl) { feedEl.innerHTML = feed; }
      if (badgeEl) {
        var txt = '';
        if (!over) {
          if (turn === 0) { txt = phase === 'draw' ? T('gr_your_draw') : T('gr_your_discard'); }
          else { txt = T('gf_turn') + ' ' + pname(1); }
        }
        badgeEl.innerHTML = txt;
        badgeEl.className = 'ht-badge';
      }
      if (scoresEl) {
        scoresEl.innerHTML = T('gr_round') + ' <b>' + roundNo + '</b> · ' + UI.esc(pname(0)) +
          ' <b dir="ltr">' + scores[0] + '</b> · ' + UI.esc(pname(1)) + ' <b dir="ltr">' + scores[1] + '</b>';
      }
      var mine = sortHand(hands[0]), hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var can = (turn === 0 && !over && phase === 'discard');
          hh += '<button type="button" class="ht-hbtn' + (sel === rows[r2][j] ? ' ht-sel' : '') +
            (can ? '' : ' ht-dim') + '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' +
            cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      var bm = bestMelds(hands[0]);
      if (deadEl) {
        deadEl.innerHTML = T('gr_your_dead') + ' <b dir="ltr">' + bm.deadVal + '</b>' +
          (bm.deadVal <= 10 ? ' · ' + T('gr_can_knock') : '');
      }
      if (!over) {
        api.status(T('gr_round') + ' ' + roundNo + '  ·  ' + T('gr_you') + ' ' + scores[0] +
          '  ·  ' + pname(1) + ' ' + scores[1]);
      }
    }

    function deal() {
      roundNo++;
      var deck = shuffle(buildDeck()), i;
      hands = [[], []];
      for (i = 0; i < 10; i++) { hands[0].push(deck.pop()); }
      for (i = 0; i < 10; i++) { hands[1].push(deck.pop()); }
      discard = [deck.pop()];
      stock = deck;
      turn = 0; phase = 'draw'; sel = null; over = false; knockedBy = -1;
      feed = T('gr_start');
      render();
    }

    function drawFromStock() {
      if (over || turn !== 0 || phase !== 'draw') { return; }
      if (!stock.length) { endRound(-1); return; }
      hands[0].push(stock.pop());
      phase = 'discard';
      feed = T('gr_drew');
      UI.beep('flip');
      render();
    }

    function takeDiscard() {
      if (over || turn !== 0 || phase !== 'draw') { return; }
      if (!discard.length) { return; }
      hands[0].push(discard.pop());
      phase = 'discard';
      feed = T('gr_took');
      UI.beep('tap');
      render();
    }

    function discardCard(card, knock) {
      var idx = hands[0].indexOf(card);
      if (idx < 0) { return; }
      hands[0].splice(idx, 1);
      discard.push(card);
      sel = null;
      var bm = bestMelds(hands[0]);
      if (knock) {
        if (bm.deadVal > 10) { UI.toast(T('gr_cant_knock')); UI.beep('reject'); return; }
        knockHand(0, bm);
        return;
      }
      UI.beep('place');
      phase = 'draw';
      turn = 1;
      feed = pname(0) + ' ' + T('gr_discarded');
      render();
      window.setTimeout(aiTurn, 800);
    }

    function knockHand(p, bm) {
      var opp = 1 - p;
      var obm = bestMelds(hands[opp]);
      /* lay off: opponent adds deadwood cards onto the knocker's melds */
      var dead = obm.dead.slice(0), i, j, laid = 0;
      var groups = [];
      var usedFlag = {};
      for (i = 0; i < bm.melds.length; i++) { usedFlag[i] = false; }
      for (i = 0; i < bm.melds.length; i++) {
        if (usedFlag[i]) { continue; }
        var grp = [bm.melds[i]];
        usedFlag[i] = true;
        for (j = i + 1; j < bm.melds.length; j++) {
          if (usedFlag[j]) { continue; }
          if (bm.melds[j].r === bm.melds[i].r) { grp.push(bm.melds[j]); usedFlag[j] = true; }
          else if (bm.melds[j].s === bm.melds[i].s && Math.abs(ri(bm.melds[j]) - ri(bm.melds[i])) <= 2) {
            grp.push(bm.melds[j]); usedFlag[j] = true;
          }
        }
        groups.push(grp);
      }
      for (i = 0; i < dead.length; i++) {
        if (!dead[i]) { continue; }
        for (j = 0; j < groups.length; j++) {
          var g = groups[j], fits = false, m3;
          if (g.length >= 3) {
            for (m3 = 0; m3 < g.length; m3++) { if (g[m3].r === dead[i].r) { fits = true; } }
          }
          if (!fits) {
            var sameSuit = [], minR = 99, maxR = -1;
            for (m3 = 0; m3 < g.length; m3++) { if (g[m3].s === dead[i].s) { sameSuit.push(g[m3]); } }
            if (sameSuit.length >= 2) {
              for (m3 = 0; m3 < sameSuit.length; m3++) {
                if (ri(sameSuit[m3]) < minR) { minR = ri(sameSuit[m3]); }
                if (ri(sameSuit[m3]) > maxR) { maxR = ri(sameSuit[m3]); }
              }
              if (ri(dead[i]) === minR - 1 || ri(dead[i]) === maxR + 1) { fits = true; }
            }
          }
          if (fits) { laid++; dead[i] = null; break; }
        }
      }
      var oppDead = 0;
      for (i = 0; i < dead.length; i++) { if (dead[i]) { oppDead += val(dead[i]); } }
      var mineDead = bm.deadVal;
      var delta;
      if (mineDead === 0) { delta = oppDead + 25; }
      else if (oppDead <= mineDead) { delta = -(oppDead - mineDead) + 25; }
      else { delta = oppDead - mineDead; }
      if (delta > 0) { scores[p] += delta; } else { scores[opp] += -delta; }
      knockedBy = p;
      over = true;
      feed = pname(p) + ' ' + (mineDead === 0 ? T('gr_gin') : T('gr_knocked')) + '  ·  ' +
        T('gr_dead') + ' <b dir="ltr">' + mineDead + ' / ' + oppDead + '</b>  ·  ' +
        '<b dir="ltr">' + (delta >= 0 ? '+' : '') + delta + '</b>';
      UI.beep('score');
      render();
      api.status(T('gr_round') + ' ' + roundNo + '  ·  ' + T('gr_you') + ' ' + scores[0] + '  ·  ' +
        pname(1) + ' ' + scores[1], delta > 0 ? 'status-win' : 'status-lose');
      if (scores[0] >= TARGET || scores[1] >= TARGET) {
        var won = scores[0] > scores[1];
        var title = won ? T('you_win') : T('gr_lost');
        api.status(title + '  ' + scores[0] + ' - ' + scores[1], won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: scores[0] + ' - ' + scores[1] });
        return;
      }
      window.setTimeout(function () { if (!over) { deal(); } }, 2400);
    }

    function endRound(who) {
      over = true;
      var title = who === 0 ? T('you_win') : (who === 1 ? pname(1) + ' ' + T('lu_won') : T('draw'));
      feed = T('gr_stock_empty');
      render();
      api.status(title, who === 0 ? 'status-win' : 'status-lose');
      api.finish({ outcome: who === 0 ? 'win' : 'lose', title: title, sub: scores[0] + ' - ' + scores[1] });
    }

    function aiTurn() {
      if (over || turn !== 1) { return; }
      var bm = bestMelds(hands[1]);
      var top = discard.length ? discard[discard.length - 1] : null;
      var takeIt = false, i;
      if (top) {
        for (i = 0; i < bm.dead.length; i++) {
          if (bm.dead[i].r === top.r || (bm.dead[i].s === top.s && Math.abs(ri(bm.dead[i]) - ri(top)) <= 2)) { takeIt = true; }
        }
      }
      if (takeIt && top) { hands[1].push(discard.pop()); feed = pname(1) + ' ' + T('gr_took'); }
      else if (stock.length) { hands[1].push(stock.pop()); feed = pname(1) + ' ' + T('gr_drew'); }
      else { endRound(0); return; }
      var bm2 = bestMelds(hands[1]);
      /* discard the worst card: highest value card outside the melds */
      var worst = null;
      if (bm2.dead.length) {
        worst = bm2.dead[0];
        for (i = 0; i < bm2.dead.length; i++) { if (val(bm2.dead[i]) > val(worst)) { worst = bm2.dead[i]; } }
      } else {
        worst = hands[1][0];
      }
      var wi = hands[1].indexOf(worst);
      hands[1].splice(wi, 1);
      discard.push(worst);
      UI.beep('place');
      var bm3 = bestMelds(hands[1]);
      if (bm3.deadVal <= 10 && Math.random() < 0.85) {
        knockHand(1, bm3);
        return;
      }
      turn = 0; phase = 'draw';
      feed = pname(1) + ' ' + T('gr_discarded');
      render();
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over || turn !== 0 || phase !== 'discard') { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        if (sel === card) { discardCard(card, false); return; }
        sel = card;
        UI.beep('tap');
        render();
      };
    }
    var drawBtn = root.querySelector('#grdraw');
    var takeBtn = root.querySelector('#grtake');
    var knockBtn = root.querySelector('#grknock');
    if (drawBtn) { drawBtn.onclick = drawFromStock; }
    if (takeBtn) { takeBtn.onclick = takeDiscard; }
    if (knockBtn) {
      knockBtn.onclick = function () {
        if (over || turn !== 0 || phase !== 'discard' || !sel) { UI.toast(T('gr_pick')); UI.beep('reject'); return; }
        discardCard(sel, true);
      };
    }

    deal();

    return {
      hint: function () { UI.toast(T('gr_hint')); },
      destroy: function () { over = true; }
    };
  }
};
