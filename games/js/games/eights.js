/* Crazy Eights (الثمانيات): match suit or rank, eights are wild, first out wins the round. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.eights = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = [
      { s: '\u2660', k: 'spades', red: false },
      { s: '\u2665', k: 'hearts', red: true },
      { s: '\u2666', k: 'diamonds', red: true },
      { s: '\u2663', k: 'clubs', red: false }
    ];
    var TARGET = 100;
    var two = !!(opts && opts.mode === 'two');
    var diff = (opts && opts.diff) || 'normal';

    var deck = [], stock = [], discard = [], hands = [[], []];
    var activeSuit = null, turn = 0, over = false, busy = false, phase = 'play', drewThisTurn = false;
    var scores = [0, 0], roundNo = 1, feed = '', drawnIdx = -1;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function T(k) { return UI.t(k); }
    function pname(i) {
      if (i === 0) { return T('ce_you'); }
      return two ? T('ce_p2') : T('ce_rival');
    }
    function suitObj(ch) { var i; for (i = 0; i < 4; i++) { if (SUITS[i].s === ch) { return SUITS[i]; } } return SUITS[0]; }
    function suitName(ch) { return T('ce_s_' + suitObj(ch).k); }

    function build() {
      var d = [], r, s;
      for (r = 0; r < RANKS.length; r++) {
        for (s = 0; s < 4; s++) { d.push({ r: RANKS[r], s: SUITS[s].s, red: SUITS[s].red }); }
      }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function top() { return discard[discard.length - 1] || null; }
    function canPlay(c) {
      var t = top();
      if (!t) { return true; }
      if (c.r === '8') { return true; }
      if (t.r === '8') { return activeSuit ? c.s === activeSuit : true; }
      return c.s === t.s || c.r === t.r;
    }
    function points(c) {
      if (c.r === '8') { return 50; }
      if (c.r === 'K' || c.r === 'Q' || c.r === 'J') { return 10; }
      if (c.r === 'A') { return 1; }
      return parseInt(c.r, 10);
    }
    function handPoints(h) { var i, n = 0; for (i = 0; i < h.length; i++) { n += points(h[i]); } return n; }

    function deal() {
      deck = shuffle(build());
      hands = [[], []];
      discard = [];
      activeSuit = null;
      drawnIdx = -1;
      var i;
      for (i = 0; i < 5; i++) { hands[0].push(deck.pop()); hands[1].push(deck.pop()); }
      var first = deck.pop();
      while (first && first.r === '8') { deck.unshift(first); first = deck.pop(); }
      discard.push(first);
      stock = deck;
      turn = roundNo % 2 === 1 ? 0 : 1;
      phase = 'play';
      over = false;
      busy = false;
      drewThisTurn = false;
      feed = T('ce_start');
    }

    root.innerHTML = '<div class="ce-wrap">' +
      '<div class="ce-top"><span class="ce-pname" id="ceoppname"></span>' +
      '<span class="ce-oppcards" id="ceoppcards"></span></div>' +
      '<div class="ce-mid">' +
      '<button type="button" class="ce-stock" id="cestock"><span class="ce-stockn" id="cestockn" dir="ltr">0</span>' +
      '<span class="ce-stockl">' + UI.esc(T('ce_stock')) + '</span></button>' +
      '<div class="ce-pilewrap"><div class="ce-pile" id="cepile"></div>' +
      '<div class="ce-suit" id="cesuit"></div></div>' +
      '</div>' +
      '<div class="ce-feed" id="cefeed"></div>' +
      '<div class="ce-hand" id="cehand"></div>' +
      '<div class="ce-bar"><span class="ce-score" id="cescore"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="cepass" style="display:none">' + UI.esc(T('ce_passbtn')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="cesort">' + UI.esc(T('ce_sort')) + '</button></div>' +
      '</div>';

    var oppNameEl = root.querySelector('#ceoppname');
    var oppCardsEl = root.querySelector('#ceoppcards');
    var stockEl = root.querySelector('#cestock');
    var stockNEl = root.querySelector('#cestockn');
    var pileEl = root.querySelector('#cepile');
    var suitEl = root.querySelector('#cesuit');
    var feedEl = root.querySelector('#cefeed');
    var handEl = root.querySelector('#cehand');
    var scoreEl = root.querySelector('#cescore');

    var sortMode = 0;

    function cardHtml(c, idx, playable) {
      var lab = c.r + c.s;
      return '<button type="button" class="ce-card' + (c.red ? ' ce-red' : '') +
        (playable ? ' ce-ok' : '') + '" data-i="' + idx + '">' +
        '<span class="ce-tl">' + UI.esc(lab) + '</span>' +
        '<span class="ce-big">' + c.s + '</span>' +
        '<span class="ce-br">' + UI.esc(lab) + '</span></button>';
    }

    function render() {
      var t = top(), i;
      oppNameEl.textContent = pname(1);
      var oc = '';
      for (i = 0; i < Math.min(hands[1].length, 8); i++) { oc += '<span class="ce-mini"></span>'; }
      oppCardsEl.innerHTML = oc + '<span class="ce-oppn" dir="ltr">' + hands[1].length + '</span>';

      stockNEl.textContent = stock.length;
      stockEl.disabled = over || busy || turn !== 0 || phase !== 'play' || drewThisTurn;
      var passEl = root.querySelector('#cepass');
      if (passEl) { passEl.style.display = (drewThisTurn && turn === 0 && !over && phase === 'play') ? '' : 'none'; }

      pileEl.innerHTML = t ? cardHtml(t, -1, false) : '';
      if (t && t.r === '8' && activeSuit) {
        suitEl.innerHTML = '<span class="ce-suitb' + (suitObj(activeSuit).red ? ' ce-redt' : '') + '">' +
          activeSuit + '</span>';
      } else { suitEl.innerHTML = ''; }

      feedEl.textContent = feed;

      var mine = hands[0].slice();
      var order = [];
      for (i = 0; i < mine.length; i++) { order.push(i); }
      if (sortMode === 0) {
        order.sort(function (a, b) {
          var ca = mine[a], cb = mine[b];
          if (ca.s !== cb.s) { return ca.s < cb.s ? -1 : 1; }
          return RANKS.indexOf(ca.r) - RANKS.indexOf(cb.r);
        });
      } else {
        order.sort(function (a, b) {
          var ca = mine[a], cb = mine[b];
          var d = RANKS.indexOf(ca.r) - RANKS.indexOf(cb.r);
          if (d !== 0) { return d; }
          return ca.s < cb.s ? -1 : 1;
        });
      }
      var html = '';
      for (i = 0; i < order.length; i++) {
        html += cardHtml(mine[order[i]], order[i], (turn === 0 && phase === 'play' && !over) ? canPlay(mine[order[i]]) : false);
      }
      handEl.innerHTML = html;

      var btns = handEl.querySelectorAll('.ce-card'), k;
      for (k = 0; k < btns.length; k++) {
        btns[k].onclick = function () { onCard(parseInt(this.getAttribute('data-i'), 10)); };
      }

      scoreEl.innerHTML = T('ce_round') + ' <span dir="ltr">' + roundNo + '</span>' +
        ' · ' + UI.esc(pname(0)) + ' <span dir="ltr">' + scores[0] + '</span>' +
        ' · ' + UI.esc(pname(1)) + ' <span dir="ltr">' + scores[1] + '</span>';

      api.status(T('ce_goal') + ' ' + TARGET + '  ·  ' + pname(0) + ' ' + scores[0] + '  ·  ' + pname(1) + ' ' + scores[1],
        turn === 0 ? '' : 'status-dim');
    }

    function drawOne() {
      if (!stock.length) {
        if (discard.length > 1) {
          var t = discard.pop();
          stock = shuffle(discard);
          discard = [t];
        } else { return null; }
      }
      return stock.length ? stock.pop() : null;
    }

    function playCard(who, idx, chosenSuit) {
      var c = hands[who].splice(idx, 1)[0];
      discard.push(c);
      drawnIdx = -1;
      if (c.r === '8') { activeSuit = chosenSuit || null; }
      SFX.play('place');
      pileEl.className = 'ce-pile ce-drop';
      window.setTimeout(function () { pileEl.className = 'ce-pile'; }, 240);
      if (!hands[who].length) { endRound(who); return true; }
      return false;
    }

    function onCard(i) {
      if (over || busy || turn !== 0 || phase !== 'play') { return; }
      drewThisTurn = false;
      var c = hands[0][i];
      if (!c) { return; }
      if (!canPlay(c)) { SFX.play('reject'); feed = T('ce_bad'); render(); return; }
      if (c.r === '8') { phase = 'pickSuit'; drewThisTurn = false; render(); showSuitPicker(); return; }
      SFX.play('tap');
      var done = playCard(0, i, null);
      if (done) { return; }
      drewThisTurn = false;
      turn = 1;
      feed = pname(1) + ' ' + T('ce_thinks');
      render();
      window.setTimeout(aiTurn, 620);
    }

    function showSuitPicker() {
      var box = document.createElement('div');
      box.className = 'ce-pick';
      var i, html = '<div class="ce-pickt">' + UI.esc(T('ce_pick_suit')) + '</div><div class="ce-pickrow">';
      for (i = 0; i < 4; i++) {
        html += '<button type="button" class="ce-pickb' + (SUITS[i].red ? ' ce-redt' : '') + '" data-s="' +
          SUITS[i].s + '">' + SUITS[i].s + '</button>';
      }
      html += '</div>';
      box.innerHTML = html;
      root.appendChild(box);
      var bs = box.querySelectorAll('.ce-pickb'), k;
      for (k = 0; k < bs.length; k++) {
        bs[k].onclick = function () {
          var s = this.getAttribute('data-s');
          box.parentNode.removeChild(box);
          var idx = -1, j;
          for (j = 0; j < hands[0].length; j++) { if (hands[0][j].r === '8') { idx = j; break; } }
          if (idx < 0) { phase = 'play'; render(); return; }
          phase = 'play';
          SFX.play('tap');
          var done = playCard(0, idx, s);
          feed = T('ce_you_suit') + ' ' + suitName(s);
          if (done) { return; }
          turn = 1;
          render();
          window.setTimeout(aiTurn, 620);
        };
      }
    }

    function bestSuit(hand) {
      var cnt = {}, i, best = null, bestN = -1;
      for (i = 0; i < hand.length; i++) {
        if (hand[i].r === '8') { continue; }
        cnt[hand[i].s] = (cnt[hand[i].s] || 0) + 1;
      }
      for (i = 0; i < 4; i++) {
        var n = cnt[SUITS[i].s] || 0;
        if (n > bestN) { bestN = n; best = SUITS[i].s; }
      }
      return best || SUITS[0].s;
    }

    function aiTurn() {
      if (over) { return; }
      var playable = [], i;
      for (i = 0; i < hands[1].length; i++) { if (canPlay(hands[1][i])) { playable.push(i); } }
      if (!playable.length) {
        var got = drawOne();
        if (got) {
          hands[1].push(got);
          SFX.play('flip');
          feed = pname(1) + ' ' + T('ce_drew_one');
          if (canPlay(got)) {
            var gi = hands[1].length - 1;
            var suit = got.r === '8' ? bestSuit(hands[1]) : null;
            var doneD = playCard(1, gi, suit);
            if (doneD) { return; }
            turn = 0;
            render();
            return;
          }
          render();
          turn = 0;
          feed = T('ce_your_turn');
          render();
          return;
        }
        feed = pname(1) + ' ' + T('ce_pass');
        turn = 0;
        render();
        return;
      }
      var pick = playable[0];
      if (diff !== 'easy') {
        /* keep eights for later: prefer a plain match on the active suit */
        var plain = [];
        for (i = 0; i < playable.length; i++) {
          if (hands[1][playable[i]].r !== '8') { plain.push(playable[i]); }
        }
        if (plain.length) {
          var active = (top() && top().r === '8') ? activeSuit : (top() ? top().s : null);
          var same = [];
          for (i = 0; i < plain.length; i++) {
            if (hands[1][plain[i]].s === active) { same.push(plain[i]); }
          }
          pick = same.length ? same[0] : plain[0];
          if (diff === 'hard' && same.length > 1) {
            same.sort(function (a, b) { return points(hands[1][a]) - points(hands[1][b]); });
            pick = same[same.length - 1];
          }
        }
      }
      var card = hands[1][pick];
      var chosen = card.r === '8' ? bestSuit(hands[1]) : null;
      feed = pname(1) + ' ' + T('ce_played') + ' ' + card.r + card.s;
      var done = playCard(1, pick, chosen);
      if (done) { return; }
      turn = 0;
      if (card.r === '8' && chosen) { feed += ' · ' + T('ce_you_suit') + ' ' + suitName(chosen); }
      render();
    }

    function endRound(who) {
      over = true;
      var pts = handPoints(hands[1 - who]);
      scores[who] += pts;
      SFX.play(who === 0 ? 'win' : 'lose');
      render();
      if (scores[who] >= TARGET) {
        var won = who === 0;
        api.finish({
          outcome: won ? 'win' : 'lose',
          title: won ? T('ce_win') : T('ce_lose'),
          sub: pname(0) + ' ' + scores[0] + '  ·  ' + pname(1) + ' ' + scores[1]
        });
        return;
      }
      feed = (who === 0 ? T('ce_round_you') : T('ce_round_rival')) + ' +' + pts;
      window.setTimeout(function () {
        roundNo++;
        deal();
        render();
      }, 1500);
    }

    function doDraw() {
      if (over || busy || turn !== 0 || phase !== 'play' || drewThisTurn) { return; }
      drewThisTurn = true;
      var got = drawOne();
      if (!got) {
        SFX.play('reject');
        feed = T('ce_stock_empty');
        turn = 1;
        render();
        window.setTimeout(aiTurn, 620);
        return;
      }
      hands[0].push(got);
      SFX.play('flip');
      if (canPlay(got)) {
        drawnIdx = hands[0].length - 1;
        feed = T('ce_drew_playable');
        render();
        return;
      }
      feed = T('ce_drew_one');
      turn = 1;
      render();
      window.setTimeout(aiTurn, 620);
    }

    stockEl.onclick = doDraw;
    root.querySelector('#cepass').onclick = function () {
      if (over || turn !== 0 || phase !== 'play') { return; }
      drewThisTurn = false;
      SFX.play('tap');
      feed = T('ce_your_turn');
      turn = 1;
      render();
      window.setTimeout(aiTurn, 620);
    };
    root.querySelector('#cesort').onclick = function () {
      sortMode = sortMode === 0 ? 1 : 0;
      SFX.play('tap');
      render();
    };

    deal();
    render();
    if (turn === 1) { window.setTimeout(aiTurn, 700); }
  }
};
