/* Hearts: four players, passing, broken hearts, shooting the moon, game to 100.
   You against three computers. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.hearts = {
  start: function (root, opts, api) {
    var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var NAMES_AR = ['أنت', 'نديم', 'ليلي', 'سيف'];
    function femIdx(i) { return i === 2; }
    var NAMES_EN = ['You', 'Nadim', 'Layla', 'Seif'];
    var FACE_COL = ['#E8B84B', '#4E9BF5', '#B98CF0', '#3FA96A'];
    var PASS_DIR = ['left', 'right', 'across', 'none'];

    var hands = [[], [], [], []], scores = [0, 0, 0, 0], handNo = 0;
    var trick = [], trickLead = -1, turn = 0, over = false, busy = false;
    var heartsBroken = false, passMode = false, passSel = [], phase = 'pass';
    var msg = '', feed = '', taken = [[], [], [], []], firstTrick = true;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }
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
      '<div class="ht-opps" id="htops"></div>' +
      '<div class="ht-mid"><div class="ht-trick" id="httrick"></div>' +
      '<div class="ht-feed" id="htfeed"></div></div>' +
      '</div>' +
      '<div class="ht-hand" id="hthand"></div>' +
      '<div class="ht-bar"><span class="ht-badge" id="htbadge"></span>' +
      '<span class="ht-scores" id="htscores" dir="ltr"></span></div>' +
      '</div>';

    var opsEl = root.querySelector('#htops');
    var handEl = root.querySelector('#hthand');
    var trickEl = root.querySelector('#httrick');
    var feedEl = root.querySelector('#htfeed');
    var badgeEl = root.querySelector('#htbadge');
    var scoresEl = root.querySelector('#htscores');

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

    function render() {
      var i, html = '';
      for (i = 1; i <= 3; i++) {
        var active = (turn === i && !over && phase === 'play') ? ' ht-opp-on' : '';
        html += '<div class="ht-opp' + active + '">' +
          '<span class="ht-av">' + face(i) + '</span>' +
          '<span class="ht-oinfo"><span class="ht-oname">' + UI.esc(pname(i)) + '</span>' +
          '<span class="ht-ocount" dir="ltr">' + hands[i].length + '</span></span>' +
          '<span class="ht-oscore" dir="ltr">' + scores[i] + '</span></div>';
      }
      if (opsEl) { opsEl.innerHTML = html; }
      if (trickEl) {
        var th = '', k;
        for (k = 0; k < trick.length; k++) {
          th += '<span class="ht-play"><span class="ht-who">' + UI.esc(pname(trick[k].p)) + '</span>' +
            cardHtml(trick[k].c, true) + '</span>';
        }
        trickEl.innerHTML = th || '<span class="ht-empty">' + UI.esc(UI.t('ht_trick')) + '</span>';
      }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed || msg); }
      if (badgeEl) {
        var txt = '';
        if (phase === 'pass') { txt = UI.t('ht_pass_' + PASS_DIR[handNo % 4]); }
        else if (!over) { txt = turn === 0 ? UI.t('gf_your_turn') : UI.t('gf_turn') + ' ' + pname(turn); }
        badgeEl.innerHTML = txt;
        badgeEl.className = 'ht-badge' + ((turn === 0 && !over && phase === 'play') ? ' ht-badge-on' : '');
      }
      if (scoresEl) {
        scoresEl.innerHTML = UI.t('ht_you') + ' <b dir="ltr">' + scores[0] + '</b>  ·  ' + UI.t('ht_to100');
      }
      /* hand */
      var mine = hands[0].slice(0);
      mine.sort(function (a, b) {
        if (a.s !== b.s) { return SUITS.indexOf(a.s) - SUITS.indexOf(b.s); }
        return rv(a) - rv(b);
      });
      var hh = '', j, rows = [], per, r2;
      per = mine.length <= 7 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var sel = passSel.indexOf(rows[r2][j]) >= 0;
          var can = (phase === 'pass' && !over) || (phase === 'play' && turn === 0 && !busy && legalCards(0).indexOf(rows[r2][j]) >= 0);
          hh += '<button type="button" class="ht-hbtn' + (sel ? ' ht-sel' : '') + (can ? '' : ' ht-dim') +
            '" data-idx="' + hands[0].indexOf(rows[r2][j]) + '">' + cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (!over) {
        api.status(UI.t('ht_hand') + ' ' + (handNo + 1) + '  ·  ' + UI.t('ht_you') + ' ' + scores[0] +
          (heartsBroken ? '  ·  ' + UI.t('ht_broken') : ''));
      }
    }

    function startHand() {
      var deck = shuffle(buildDeck()), i, k;
      hands = [[], [], [], []];
      for (i = 0; i < 52; i++) { hands[i % 4].push(deck[i]); }
      for (i = 0; i < 4; i++) {
        hands[i].sort(function (a, b) {
          if (a.s !== b.s) { return SUITS.indexOf(a.s) - SUITS.indexOf(b.s); }
          return rv(a) - rv(b);
        });
      }
      trick = []; heartsBroken = false; passSel = []; over = false; busy = false;
      var dir = PASS_DIR[handNo % 4];
      if (dir === 'none') { phase = 'play'; startTrick(); }
      else {
        phase = 'pass';
        feed = '';
        aiPass(dir);
      }
      render();
    }

    function aiPass(dir) {
      var i;
      for (i = 1; i <= 3; i++) {
        /* pass the highest cards, and the queen of spades first */
        var sorted = hands[i].slice(0);
        sorted.sort(function (a, b) { return scoreOf(b) - scoreOf(a); });
        hands[i]._give = sorted.slice(0, 3);
      }
    }

    function scoreOf(c) {
      if (c.s === '♠' && c.r === 'Q') { return 40; }
      if (c.s === '♥') { return 20 + rv(c); }
      return rv(c);
    }

    function targetOf(from, dir) {
      if (dir === 'left') { return (from + 1) % 4; }
      if (dir === 'right') { return (from + 3) % 4; }
      if (dir === 'across') { return (from + 2) % 4; }
      return from;
    }

    function doPass() {
      var dir = PASS_DIR[handNo % 4], i, k;
      var gives = [passSel.slice(0), [], [], []];
      for (i = 1; i <= 3; i++) { gives[i] = hands[i]._give || []; }
      for (i = 0; i < 4; i++) {
        hands[i] = hands[i].filter(function (c) { return gives[i].indexOf(c) < 0; });
      }
      for (i = 0; i < 4; i++) {
        var to = targetOf(i, dir);
        for (k = 0; k < gives[i].length; k++) { hands[to].push(gives[i][k]); }
      }
      for (i = 0; i < 4; i++) {
        hands[i].sort(function (a, b) {
          if (a.s !== b.s) { return SUITS.indexOf(a.s) - SUITS.indexOf(b.s); }
          return rv(a) - rv(b);
        });
      }
      passSel = []; phase = 'play';
      for (i = 0; i < 4; i++) { hands[i]._give = null; }
      feed = UI.t('ht_passed');
      UI.beep('place');
      render();
      startTrick();
    }

    function startTrick() {
      if (over) { return; }
      trick = [];
      trickLead = -1;
      firstTrick = true;
      if (hands[0].length === 13) {
        /* first trick of the hand: the 2 of clubs leads */
        var i, k;
        for (i = 0; i < 4; i++) {
          for (k = 0; k < hands[i].length; k++) {
            if (hands[i][k].s === '♣' && hands[i][k].r === '2') { turn = i; }
          }
        }
      }
      render();
      if (turn !== 0) { window.setTimeout(aiPlay, 700); }
    }

    function legalCards(p) {
      var out = [], i;
      var hand = hands[p];
      if (!hand.length) { return out; }
      if (trick.length === 0) {
        /* leading: no hearts until broken, and no Q♠ start */
        var nonHeart = [], onlyHearts = true;
        for (i = 0; i < hand.length; i++) {
          if (hand[i].s !== '♥') { nonHeart.push(hand[i]); onlyHearts = false; }
        }
        if (heartsBroken || onlyHearts) { return hand.slice(0); }
        return nonHeart;
      }
      var lead = trick[0].c.s;
      for (i = 0; i < hand.length; i++) { if (hand[i].s === lead) { out.push(hand[i]); } }
      if (out.length) { return out; }
      /* void in the led suit: anything, but not hearts or Q♠ on the first trick */
      if (firstTrick) {
        var safe = [];
        for (i = 0; i < hand.length; i++) {
          if (hand[i].s !== '♥' && !(hand[i].s === '♠' && hand[i].r === 'Q')) { safe.push(hand[i]); }
        }
        if (safe.length) { return safe; }
      }
      return hand.slice(0);
    }

    function playCard(p, card) {
      var idx = hands[p].indexOf(card);
      if (idx < 0) { return; }
      if (trick.length === 0) { feed = ''; }
      hands[p].splice(idx, 1);
      trick.push({ p: p, c: card });
      if (card.s === '♥') { heartsBroken = true; }
      UI.beep('place');
      UI.vibrate(8);
      render();
      if (trick.length === 4) { window.setTimeout(resolveTrick, 650); return; }
      turn = (p + 1) % 4;
      render();
      if (turn !== 0) { window.setTimeout(aiPlay, 620); }
    }

    function resolveTrick() {
      var lead = trick[0].c.s, best = 0, i;
      for (i = 1; i < 4; i++) {
        if (trick[i].c.s === lead && rv(trick[i].c) > rv(trick[best].c)) { best = i; }
      }
      var winner = trick[best].p, k;
      for (k = 0; k < 4; k++) { taken[winner].push(trick[k].c); }
      feed = pname(winner) + ' ' + (winner === 2 ? UI.t('ht_took_f') : UI.t('ht_took'));
      firstTrick = false;
      busy = true;
      render();
      /* keep the four cards and the winner line on the table for a moment */
      window.setTimeout(function () {
        trick = [];
        feed = '';
        busy = false;
        turn = winner;
        render();
        if (hands[0].length === 0 && hands[1].length === 0 && hands[2].length === 0 && hands[3].length === 0) {
          scoreHand();
          return;
        }
        if (turn !== 0) { window.setTimeout(aiPlay, 550); }
      }, 1700);
    }

    function aiPlay() {
      if (over || turn === 0 || phase !== 'play') { return; }
      var p = turn, legal = legalCards(p);
      if (!legal.length) { return; }
      var pick = legal[0], i;
      var lead = trick.length ? trick[0].c.s : null;
      if (!lead) {
        /* leading: lowest non-heart, or the queen if that is all that is left */
        pick = legal[0];
        for (i = 0; i < legal.length; i++) {
          if (legal[i].s !== '♥' && scoreOf(legal[i]) < scoreOf(pick)) { pick = legal[i]; }
        }
      } else {
        var winning = trick[0].c, winnerIdx = 0;
        for (i = 1; i < trick.length; i++) {
          if (trick[i].c.s === lead && rv(trick[i].c) > rv(winning)) { winning = trick[i].c; }
        }
        var canWin = false;
        for (i = 0; i < legal.length; i++) {
          if (legal[i].s === lead && rv(legal[i]) > rv(winning)) { canWin = true; }
        }
        if (canWin) {
          /* dump the highest dangerous card if we are going to win anyway */
          pick = legal[0];
          for (i = 0; i < legal.length; i++) { if (scoreOf(legal[i]) > scoreOf(pick)) { pick = legal[i]; } }
        } else {
          pick = legal[0];
          for (i = 0; i < legal.length; i++) { if (scoreOf(legal[i]) < scoreOf(pick)) { pick = legal[i]; } }
        }
      }
      playCard(p, pick);
    }

    function scoreHand() {
      var i, k, round = [0, 0, 0, 0];
      for (i = 0; i < 4; i++) {
        for (k = 0; k < taken[i].length; k++) {
          if (taken[i][k].s === '♥') { round[i] += 1; }
          if (taken[i][k].s === '♠' && taken[i][k].r === 'Q') { round[i] += 13; }
        }
      }
      var shooter = -1;
      for (i = 0; i < 4; i++) { if (round[i] === 26) { shooter = i; } }
      if (shooter >= 0) {
        for (i = 0; i < 4; i++) { scores[i] += (i === shooter) ? 0 : 26; }
        feed = pname(shooter) + ' ' + UI.t('ht_moon');
      } else {
        for (i = 0; i < 4; i++) { scores[i] += round[i]; }
        feed = UI.t('ht_round') + ' ' + round.join(' - ');
      }
      UI.beep('score');
      render();
      var worst = 0;
      for (i = 0; i < 4; i++) { if (scores[i] >= 100) { worst = 1; } }
      if (worst) {
        var best = scores[0], bi = 0;
        for (i = 1; i < 4; i++) { if (scores[i] < best) { best = scores[i]; bi = i; } }
        over = true;
        var won = bi === 0;
        var title = won ? UI.t('you_win') : pname(bi) + ' ' + UI.t(femIdx(bi) ? 'lu_won_f' : 'lu_won');
        api.status(title + '  ' + scores.join(' - '), won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: UI.t('ht_you') + ': ' + scores[0] });
        return;
      }
      handNo++;
      taken = [[], [], [], []];
      window.setTimeout(function () { if (!over) { startHand(); } }, 2200);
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
        if (phase === 'pass') {
          var at = passSel.indexOf(card);
          if (at >= 0) { passSel.splice(at, 1); }
          else if (passSel.length < 3) { passSel.push(card); }
          UI.beep('tap');
          render();
          if (passSel.length === 3) {
            window.setTimeout(doPass, 260);
          }
          return;
        }
        if (turn !== 0 || busy) { return; }
        if (legalCards(0).indexOf(card) < 0) { UI.beep('reject'); return; }
        busy = true;
        playCard(0, card);
        busy = false;
      };
    }

    startHand();

    return {
      hint: function () { UI.toast(UI.t('ht_hint')); },
      destroy: function () { over = true; }
    };
  }
};
