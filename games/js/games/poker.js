/* Texas Hold'em: you against three computers. Real betting rounds, a 7-card
   hand evaluator, side pots when someone is all-in. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.poker = {
  start: function (root, opts, api) {
    var SUITS = ['s', 'h', 'd', 'c'];
    var SCOL = { s: '#22303F', h: '#E8453C', d: '#E8453C', c: '#22303F' };
    var RANK_TXT = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    var HAND_NAMES = {
      ar: ['كارت عالي', 'زوج', 'زوجين', 'ثلاثة', 'ستريت', 'فلاش', 'فُل هاوس', 'أربعة', 'ستريت فلاش', 'رويال فلاش'],
      en: ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush']
    };
    var NAMES_AR = ['أنت', 'نديم', 'ليلي', 'سيف'];
    var NAMES_EN = ['You', 'Nadim', 'Layla', 'Seif'];

    var SB = 10, BB = 20, START_CHIPS = 1000;
    var players = [], deck = [], board = [], pot = 0, stage = 0, toAct = 0;
    var currentBet = 0, minRaise = BB, handOver = false, waitingHuman = false;
    var feed = '', over = false, reveal = false, community = [];
    var lastWinner = [];

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }
    function handName(r) { return (isAr() ? HAND_NAMES.ar : HAND_NAMES.en)[r]; }

    function buildDeck() {
      var d = [], s, r;
      for (s = 0; s < 4; s++) {
        for (r = 2; r <= 14; r++) { d.push({ r: r, s: SUITS[s] }); }
      }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function draw() { return deck.pop(); }

    /* ---------- hand evaluation ---------- */
    function eval5(cs) {
      var rs = [], i, counts = {}, flush = true, suit = cs[0].s;
      for (i = 0; i < 5; i++) {
        rs.push(cs[i].r);
        counts[cs[i].r] = (counts[cs[i].r] || 0) + 1;
        if (cs[i].s !== suit) { flush = false; }
      }
      rs.sort(function (a, b) { return b - a; });
      var uniq = [], k;
      for (k = 0; k < 5; k++) { if (uniq.indexOf(rs[k]) < 0) { uniq.push(rs[k]); } }
      var straight = false, high = 0;
      if (uniq.length === 5) {
        if (uniq[0] - uniq[4] === 4) { straight = true; high = uniq[0]; }
        else if (uniq[0] === 14 && uniq[1] === 5 && uniq[4] === 2) { straight = true; high = 5; }
      }
      var groups = [], rk;
      for (rk in counts) {
        if (counts.hasOwnProperty(rk)) { groups.push({ r: parseInt(rk, 10), n: counts[rk] }); }
      }
      groups.sort(function (a, b) { return b.n - a.n || b.r - a.r; });
      var rank, tie = [];
      if (straight && flush) { rank = (high === 14) ? 9 : 8; tie = [high]; }
      else if (groups[0].n === 4) { rank = 7; tie = [groups[0].r, groups[1].r]; }
      else if (groups[0].n === 3 && groups[1] && groups[1].n === 2) { rank = 6; tie = [groups[0].r, groups[1].r]; }
      else if (flush) { rank = 5; tie = rs.slice(0); }
      else if (straight) { rank = 4; tie = [high]; }
      else if (groups[0].n === 3) {
        rank = 3; tie = [groups[0].r];
        var rest = [], j;
        for (j = 0; j < 5; j++) { if (rs[j] !== groups[0].r) { rest.push(rs[j]); } }
        tie = tie.concat(rest);
      } else if (groups[0].n === 2 && groups[1] && groups[1].n === 2) {
        rank = 2; tie = [groups[0].r, groups[1].r];
        var kick = 0, m;
        for (m = 0; m < 5; m++) { if (rs[m] !== groups[0].r && rs[m] !== groups[1].r) { kick = rs[m]; } }
        tie = tie.concat([kick]);
      } else if (groups[0].n === 2) {
        rank = 1; tie = [groups[0].r];
        var rr = [], n2;
        for (n2 = 0; n2 < 5; n2++) { if (rs[n2] !== groups[0].r) { rr.push(rs[n2]); } }
        tie = tie.concat(rr);
      } else { rank = 0; tie = rs.slice(0); }
      return { rank: rank, tie: tie };
    }

    function best7(cards) {
      var best = null, i, j, k, l, m, combos = [];
      if (cards.length < 5) { return { rank: 0, tie: [0] }; }
      for (i = 0; i < cards.length - 4; i++) {
        for (j = i + 1; j < cards.length - 3; j++) {
          for (k = j + 1; k < cards.length - 2; k++) {
            for (l = k + 1; l < cards.length - 1; l++) {
              for (m = l + 1; m < cards.length; m++) {
                combos.push([cards[i], cards[j], cards[k], cards[l], cards[m]]);
              }
            }
          }
        }
      }
      for (i = 0; i < combos.length; i++) {
        var v = eval5(combos[i]);
        if (!best || cmp(v, best) > 0) { best = v; }
      }
      return best;
    }

    function cmp(a, b) {
      if (a.rank !== b.rank) { return a.rank - b.rank; }
      var i;
      for (i = 0; i < Math.min(a.tie.length, b.tie.length); i++) {
        if (a.tie[i] !== b.tie[i]) { return a.tie[i] - b.tie[i]; }
      }
      return 0;
    }

    /* ---------- layout ---------- */
    root.innerHTML = '<div class="pk-wrap">' +
      '<div class="pk-table">' +
      '<div class="pk-opps">' +
      '<div class="pk-opp" id="pkp1"></div><div class="pk-opp" id="pkp2"></div><div class="pk-opp" id="pkp3"></div>' +
      '</div>' +
      '<div class="pk-pot" id="pkpot" dir="ltr">0</div>' +
      '<div class="pk-board" id="pkboard"></div>' +
      '<div class="pk-feed" id="pkfeed"></div>' +
      '</div>' +
      '<div class="pk-me"><div class="pk-hole" id="pkhole"></div>' +
      '<div class="pk-meta"><span id="pkstack"></span><span id="pkbety"></span>' +
      '<span id="pkhand" class="pk-handname"></span></div></div>' +
      '<div class="pk-actions" id="pkact"></div>' +
      '</div>';

    var actEl = root.querySelector('#pkact');
    var boardEl = root.querySelector('#pkboard');
    var holeEl = root.querySelector('#pkhole');
    var potEl = root.querySelector('#pkpot');
    var feedEl = root.querySelector('#pkfeed');

    var FACE_COL = ['#E8B84B', '#4E9BF5', '#B98CF0', '#3FA96A'];
    function face(i) {
      var c = FACE_COL[i % 4];
      return '<svg class="pk-face" viewBox="0 0 40 40" width="28" height="28">' +
        '<circle cx="20" cy="20" r="19" fill="' + c + '"/>' +
        '<circle cx="20" cy="19" r="13" fill="#F6DFC0"/>' +
        '<circle cx="15.5" cy="17" r="2.1" fill="#22303F"/>' +
        '<circle cx="24.5" cy="17" r="2.1" fill="#22303F"/>' +
        '<path d="M14 24q6 5 12 0" stroke="#22303F" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M7 33q13-8 26 0" fill="' + c + '" opacity="0.85"/></svg>';
    }

    function cardHtml(c, hidden) {
      if (hidden) { return '<span class="pk-card pk-back"></span>'; }
      var red = (c.s === 'h' || c.s === 'd');
      var sym = c.s === 's' ? '♠' : (c.s === 'h' ? '♥' : (c.s === 'd' ? '♦' : '♣'));
      return '<span class="pk-card' + (red ? ' pk-red' : '') + '">' +
        '<span class="pk-r">' + RANK_TXT[c.r - 2] + '</span><span class="pk-s">' + sym + '</span></span>';
    }

    function render() {
      var i;
      for (i = 1; i <= 3; i++) {
        var el = root.querySelector('#pkp' + i);
        if (!el) { continue; }
        var p = players[i];
        var active = (!p.folded && p.chips >= 0 && toAct === i && !handOver) ? ' pk-opp-on' : '';
        el.className = 'pk-opp' + active + (p.folded ? ' pk-opp-out' : '');
        el.innerHTML = '<span class="pk-av">' + face(i) + '</span>' +
          '<span class="pk-oinfo"><span class="pk-oname">' + UI.esc(pname(i)) + '</span>' +
          '<span class="pk-ochips" dir="ltr">' + p.chips + '</span></span>' +
          '<span class="pk-ocards">' + (p.cards.length && !p.folded ? cardHtml(p.cards[0], !reveal) + cardHtml(p.cards[1], !reveal) : '') + '</span>' +
          (p.bet > 0 ? '<span class="pk-bet" dir="ltr">' + p.bet + '</span>' : '');
      }
      if (boardEl) {
        var bh = '', k;
        for (k = 0; k < board.length; k++) { bh += cardHtml(board[k], false); }
        boardEl.innerHTML = bh;
      }
      if (holeEl) {
        var me = players[0], hh = '';
        for (k = 0; k < me.cards.length; k++) { hh += cardHtml(me.cards[k], false); }
        holeEl.innerHTML = hh;
      }
      if (potEl) { potEl.innerHTML = String(pot); }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      var st = root.querySelector('#pkstack');
      if (st) { st.innerHTML = UI.esc(UI.t('pk_your_chips')) + ': <span dir="ltr">' + players[0].chips + '</span>'; }
      var bt = root.querySelector('#pkbety');
      if (bt) { bt.innerHTML = UI.esc(UI.t('pk_your_bet')) + ': <span dir="ltr">' + players[0].bet + '</span>'; }
      var hn = root.querySelector('#pkhand');
      if (hn) {
        var cards = players[0].cards.concat(board);
        hn.innerHTML = (players[0].cards.length === 2 && board.length >= 3) ? handName(best7(cards).rank) : '';
      }
      if (!over) { api.status(UI.t('pk_pot') + ' ' + pot + '  ·  ' + UI.t('pk_stage_' + stage)); }
    }

    function chips(i, n, label) {
      players[i].chips -= n;
      players[i].bet += n;
      players[i].total = (players[i].total || 0) + n;
      pot += n;
      if (label) { feed = pname(i) + ' ' + label + ' ' + n; }
    }

    /* ---------- game flow ---------- */
    function newHand() {
      deck = shuffle(buildDeck());
      board = []; community = []; pot = 0; stage = 0; handOver = false; reveal = false;
      currentBet = 0; minRaise = BB; lastWinner = [];
      var i;
      for (i = 0; i < 4; i++) {
        players[i].cards = []; players[i].bet = 0; players[i].total = 0;
        players[i].folded = false; players[i].allIn = false;
      }
      for (i = 0; i < 4; i++) { players[i].cards = [draw(), draw()]; }
      var sbP = 1, bbP = 2;
      chips(sbP, Math.min(SB, players[sbP].chips));
      chips(bbP, Math.min(BB, players[bbP].chips));
      currentBet = BB;
      toAct = 3;
      feed = UI.t('pk_newhand');
      render();
      window.setTimeout(step, 700);
    }

    function activePlayers() {
      var out = [], i;
      for (i = 0; i < 4; i++) { if (!players[i].folded && !players[i].allIn) { out.push(i); } }
      return out;
    }
    function inHand() {
      var out = [], i;
      for (i = 0; i < 4; i++) { if (!players[i].folded) { out.push(i); } }
      return out;
    }

    function step() {
      if (over || handOver) { return; }
      if (inHand().length === 1) { award([inHand()[0]]); return; }
      if (toAct === 0) { renderHuman(); return; }
      if (players[toAct].folded || players[toAct].allIn) { toAct = (toAct + 1) % 4; window.setTimeout(step, 120); return; }
      render();
      window.setTimeout(aiAct, 650 + Math.random() * 500);
    }

    function roundDone() {
      var i;
      for (i = 0; i < 4; i++) {
        if (players[i].folded || players[i].allIn) { continue; }
        if (players[i].bet < currentBet) { return false; }
      }
      return true;
    }

    function nextStage() {
      var i;
      for (i = 0; i < 4; i++) { players[i].bet = 0; }
      currentBet = 0; minRaise = BB;
      if (stage === 0) { board.push(draw()); board.push(draw()); board.push(draw()); stage = 1; }
      else if (stage === 1) { board.push(draw()); stage = 2; }
      else if (stage === 2) { board.push(draw()); stage = 3; }
      else { showdown(); return; }
      toAct = 1;
      feed = UI.t('pk_stage_' + stage);
      render();
      if (activePlayers().length <= 1) { nextStage(); return; }
      window.setTimeout(step, 600);
    }

    function advance(fromIdx) {
      if (roundDone()) { nextStage(); return; }
      toAct = (fromIdx + 1) % 4;
      step();
    }

    function humanAct(kind, amount) {
      if (!waitingHuman || handOver) { return; }
      waitingHuman = false;
      var p = players[0];
      if (kind === 'fold') { p.folded = true; feed = UI.t('pk_you_fold'); UI.beep('reject'); }
      else if (kind === 'check') { feed = UI.t('pk_you_check'); UI.beep('tap'); }
      else if (kind === 'call') {
        var need = Math.min(currentBet - p.bet, p.chips);
        chips(0, need);
        feed = UI.t('pk_you_call') + ' ' + need;
        UI.beep('place');
      } else if (kind === 'raise') {
        var raise = Math.min(amount, p.chips);
        chips(0, raise);
        currentBet = Math.max(currentBet, p.bet);
        minRaise = Math.max(minRaise, raise);
        feed = UI.t('pk_you_raise') + ' ' + raise;
        UI.beep('coin');
      }
      if (p.chips <= 0) { p.allIn = true; }
      render();
      window.setTimeout(function () { advance(0); }, 320);
    }

    function renderHuman() {
      waitingHuman = true;
      var p = players[0];
      var toCall = Math.max(0, currentBet - p.bet);
      var html = '';
      html += '<button type="button" class="btn btn-ghost btn-sm" data-a="fold">' + UI.esc(UI.t('pk_fold')) + '</button>';
      if (toCall > 0) {
        html += '<button type="button" class="btn btn-blue btn-sm" data-a="call">' + UI.esc(UI.t('pk_call')) +
          ' <span dir="ltr">' + Math.min(toCall, p.chips) + '</span></button>';
      } else {
        html += '<button type="button" class="btn btn-blue btn-sm" data-a="check">' + UI.esc(UI.t('pk_check')) + '</button>';
      }
      var raiseAmt = Math.min(p.chips, Math.max(currentBet * 2, BB * 2));
      html += '<button type="button" class="btn btn-gold btn-sm" data-a="raise">' + UI.esc(UI.t('pk_raise')) +
        ' <span dir="ltr">' + raiseAmt + '</span></button>';
      if (actEl) {
        actEl.innerHTML = html;
        actEl.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== actEl && !el.getAttribute('data-a')) { el = el.parentNode; }
          if (!el || el === actEl) { return; }
          var a = el.getAttribute('data-a');
          if (a === 'raise') { humanAct('raise', raiseAmt); }
          else { humanAct(a); }
        };
      }
      render();
    }

    function aiAct() {
      if (over || handOver) { return; }
      var i = toAct, p = players[i];
      if (p.folded || p.allIn) { advance(i); return; }
      var toCall = Math.max(0, currentBet - p.bet);
      var cards = p.cards.concat(board);
      var strength = 0;
      if (board.length >= 3) {
        var v = best7(cards);
        strength = v.rank * 10 + (v.tie[0] || 0) / 3;
      } else {
        /* pre-flop: pairs and high cards */
        var hi = Math.max(p.cards[0].r, p.cards[1].r);
        strength = (p.cards[0].r === p.cards[1].r ? 26 : 6) + (hi - 8) * 1.6;
      }
      var potOdds = toCall / (pot + toCall || 1);
      var aggression = 0.35 + (strength / 90);
      var r = Math.random();
      if (toCall > 0 && r < potOdds * 0.9 && strength < 14) {
        p.folded = true; feed = pname(i) + ' ' + UI.t('pk_folded'); UI.beep('tap');
        render(); window.setTimeout(function () { advance(i); }, 220);
        return;
      }
      if (r < aggression * 0.5 && strength > 12 && p.chips > toCall + BB) {
        var raise = Math.min(p.chips, Math.max(currentBet * 2, BB * 2));
        chips(i, raise);
        currentBet = Math.max(currentBet, p.bet);
        feed = pname(i) + ' ' + UI.t('pk_raised') + ' ' + raise;
        UI.beep('place');
      } else if (toCall > 0) {
        var need = Math.min(toCall, p.chips);
        chips(i, need);
        feed = pname(i) + ' ' + UI.t('pk_called') + ' ' + need;
        UI.beep('place');
      } else {
        feed = pname(i) + ' ' + UI.t('pk_checked');
      }
      if (p.chips <= 0) { p.allIn = true; }
      render();
      window.setTimeout(function () { advance(i); }, 260);
    }

    function showdown() {
      reveal = true;
      handOver = true;
      var live = inHand(), i;
      var scored = [];
      for (i = 0; i < live.length; i++) {
        scored.push({ i: live[i], v: best7(players[live[i]].cards.concat(board)) });
      }
      scored.sort(function (a, b) { return cmp(b.v, a.v); });
      var bestV = scored[0].v;
      var winners = [], k;
      for (k = 0; k < scored.length; k++) { if (cmp(scored[k].v, bestV) === 0) { winners.push(scored[k].i); } }
      feed = UI.t('pk_showdown') + ' · ' + handName(bestV.rank) + ' · ' + winners.map(pname).join(' + ');
      award(winners, scored);
    }

    function award(winners, scored) {
      handOver = true;
      var i, j;
      if (!scored || winners.length === 1) {
        players[winners[0]].chips += pot;
        feed = pname(winners[0]) + ' ' + UI.t('pk_won') + ' ' + pot;
      } else {
        /* side pots: one layer per distinct contribution level */
        var levels = [], seen = {};
        for (i = 0; i < 4; i++) {
          var t = players[i].total || 0;
          if (t > 0 && !seen[t]) { seen[t] = 1; levels.push(t); }
        }
        levels.sort(function (a, b) { return a - b; });
        var prev = 0, parts = [];
        for (i = 0; i < levels.length; i++) {
          var lvl = levels[i], slice = 0;
          for (j = 0; j < 4; j++) {
            var cj = players[j].total || 0;
            var part = Math.min(cj, lvl) - Math.min(cj, prev);
            if (part > 0) { slice += part; }
          }
          var elig = [];
          for (j = 0; j < 4; j++) {
            if ((players[j].total || 0) >= lvl && !players[j].folded) { elig.push(j); }
          }
          if (slice > 0 && elig.length > 0) {
            var best = null, win2 = [], k;
            for (k = 0; k < scored.length; k++) {
              if (elig.indexOf(scored[k].i) < 0) { continue; }
              if (!best || cmp(scored[k].v, best) > 0) { best = scored[k].v; win2 = [scored[k].i]; }
              else if (cmp(scored[k].v, best) === 0) { win2.push(scored[k].i); }
            }
            if (win2.length) {
              var share = Math.floor(slice / win2.length), rem = slice - share * win2.length;
              for (k = 0; k < win2.length; k++) { players[win2[k]].chips += share; }
              if (rem) { players[win2[0]].chips += rem; }
              parts.push({ amount: slice, winners: win2 });
            }
          }
          prev = lvl;
        }
        lastWinner = winners;
        var txt = [];
        for (i = 0; i < parts.length; i++) {
          txt.push(parts[i].winners.map(pname).join(' + ') + ' ' + UI.t('pk_won') + ' ' + parts[i].amount);
        }
        feed = txt.join('  ·  ');
      }
      lastWinner = winners;
      pot = 0;
      render();
      UI.beep('win');
      var meWin = winners.indexOf(0) >= 0;
      if (players[0].chips <= 0) { finish(false); return; }
      var alive = 0, j;
      for (j = 0; j < 4; j++) { if (players[j].chips > 0) { alive++; } }
      if (alive === 1 && players[0].chips > 0) { finish(true); return; }
      window.setTimeout(function () { if (!over) { newHand(); } }, 1800);
    }

    function finish(won) {
      over = true;
      var title = won ? UI.t('you_win') : UI.t('you_lose');
      api.status(title + ' · ' + players[0].chips, won ? 'status-win' : 'status-lose');
      api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: UI.t('pk_chips') + ': ' + players[0].chips });
    }

    players = [];
    var n;
    for (n = 0; n < 4; n++) {
      players.push({ name: pname(n), chips: START_CHIPS, cards: [], bet: 0, folded: false, allIn: false });
    }
    render();
    newHand();

    return {
      hint: function () { UI.toast(UI.t('pk_hint')); },
      destroy: function () { over = true; }
    };
  }
};
