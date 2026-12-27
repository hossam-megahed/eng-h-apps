/* Stein Card. the official UNO rules: 108 cards, effects, UNO call and penalty,
   "catch" button, points to 500. Four players, you against three computers.
   ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.cards = {
  start: function (root, opts, api) {
    var COLS = ['red', 'yellow', 'green', 'blue'];
    var COL_HEX = { red: '#E8453C', yellow: '#E8B84B', green: '#3FA96A', blue: '#4E9BF5' };
    var NAMES_AR = ['أنت', 'نديم', 'ليلي', 'سيف'];
    function femIdx(i) { return i === 2; }
    var NAMES_EN = ['You', 'Nadim', 'Layla', 'Seif'];
    var FACE_COL = ['#E8B84B', '#4E9BF5', '#B98CF0', '#3FA96A'];
    var TARGET = 500;

    var deck = [], discard = [], hands = [[], [], [], []];
    var turn = 0, dir = 1, cur = null, over = false, busy = false, phase = 'play';
    var scores = [0, 0, 0, 0], roundNo = 0, roundPts = [0, 0, 0, 0];
    var feed = '', pendingWild = -1, unoWindow = -1, calledUno = [false, false, false, false];
    var sortMode = 0; /* 0 = colour, 1 = number */
    var drawnCard = null;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }
    function T(k) { return UI.t(k); }

    /* ---------- deck ---------- */
    function buildDeck() {
      var d = [], ci, k, v, i;
      for (ci = 0; ci < 4; ci++) {
        d.push({ c: COLS[ci], v: '0' });
        for (v = 1; v <= 9; v++) { d.push({ c: COLS[ci], v: String(v) }); d.push({ c: COLS[ci], v: String(v) }); }
        for (k = 0; k < 2; k++) {
          d.push({ c: COLS[ci], v: 'skip' });
          d.push({ c: COLS[ci], v: 'rev' });
          d.push({ c: COLS[ci], v: 'd2' });
        }
      }
      for (i = 0; i < 4; i++) { d.push({ c: null, v: 'wild' }); d.push({ c: null, v: 'w4' }); }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function drawOne() {
      if (window.__unDebug) {
        var tot = deck.length + discard.length, ii;
        for (ii = 0; ii < 4; ii++) { tot += hands[ii].length; }
        window.__unDebug.push({ deck: deck.length, discard: discard.length, total: tot, reshuffled: !deck.length });
      }
      if (!deck.length) {
        if (discard.length <= 1) { return null; }
        var top = discard.pop();
        deck = shuffle(discard.slice(0));
        discard = [top];
        feed = T('un_reshuffle');
        UI.toast(T('un_reshuffle'));
      }
      return deck.pop();
    }

    /* ---------- card labels ---------- */
    function label(c) {
      if (c.v === 'skip') { return '⊘'; }
      if (c.v === 'rev') { return '⇄'; }
      if (c.v === 'd2') { return '+2'; }
      if (c.v === 'w4') { return '+4'; }
      if (c.v === 'wild') { return '★'; }
      return c.v;
    }
    function longLabel(c) {
      if (c.v === 'skip') { return T('un_skip'); }
      if (c.v === 'rev') { return T('un_rev'); }
      if (c.v === 'd2') { return '+2'; }
      if (c.v === 'w4') { return '+4'; }
      if (c.v === 'wild') { return T('un_wild'); }
      return c.v;
    }
    function cardHtml(c, small) {
      if (!c) { return ''; }
      var cls = 'un-card' + (small ? ' un-card-sm' : '');
      if (c.c) { cls += ' un-' + c.c; }
      else { cls += ' un-wildc'; }
      var body;
      if (c.v === 'wild' || c.v === 'w4') {
        body = '<span class="un-oval un-oval-w"><span class="un-quad"><i style="background:' + COL_HEX.red +
          '"></i><i style="background:' + COL_HEX.yellow + '"></i><i style="background:' + COL_HEX.green +
          '"></i><i style="background:' + COL_HEX.blue + '"></i></span></span>' +
          (c.v === 'w4' ? '<span class="un-plus" dir="ltr">+4</span>' : '');
      } else {
        body = '<span class="un-oval"><span class="un-num" dir="ltr">' + label(c) + '</span></span>';
      }
      return '<span class="' + cls + '"><span class="un-tl" dir="ltr">' + label(c) + '</span>' + body +
        '<span class="un-br" dir="ltr">' + label(c) + '</span></span>';
    }

    /* ---------- setup ---------- */
    root.innerHTML = '<div class="un-wrap">' +
      '<div class="un-table">' +
      '<div class="un-opps" id="unops"></div>' +
      '<div class="un-mid"><div class="un-pile" id="unpile"></div>' +
      '<div class="un-dirn" id="undir"></div>' +
      '<div class="un-feed" id="unfeed"></div></div>' +
      '</div>' +
      '<div class="un-hand" id="unhand"></div>' +
      '<div class="un-bar"><button type="button" class="un-uno" id="ununo">UNO</button>' +
      '<button type="button" class="un-draw" id="undraw">' + T('un_draw') + '</button>' +
      '<button type="button" class="un-pass" id="unpass">' + T('un_passbtn') + '</button>' +
      '<button type="button" class="un-catch" id="uncatch">' + T('un_catch') + '</button></div>' +
      '<div class="un-bar2"><button type="button" class="btn btn-ghost btn-sm" id="unsort">' + T('un_sort') + '</button></div>' +
      '<div class="un-scores" id="unscores"></div>' +
      '<div class="un-picker" id="unpicker" hidden><div class="un-picker-in" id="unpickerin"></div></div>' +
      '</div>';

    var opsEl = root.querySelector('#unops');
    var handEl = root.querySelector('#unhand');
    var pileEl = root.querySelector('#unpile');
    var feedEl = root.querySelector('#unfeed');
    var dirEl = root.querySelector('#undir');
    var scoresEl = root.querySelector('#unscores');
    var pickerEl = root.querySelector('#unpicker');
    var pickerIn = root.querySelector('#unpickerin');

    function face(i) {
      var c = FACE_COL[i % 4];
      return '<svg class="un-face" viewBox="0 0 40 40" width="24" height="24">' +
        '<circle cx="20" cy="20" r="19" fill="' + c + '"/><circle cx="20" cy="19" r="13" fill="#F6DFC0"/>' +
        '<circle cx="15.5" cy="17" r="2.1" fill="#22303F"/><circle cx="24.5" cy="17" r="2.1" fill="#22303F"/>' +
        '<path d="M14 24q6 5 12 0" stroke="#22303F" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M7 33q13-8 26 0" fill="' + c + '" opacity="0.85"/></svg>';
    }

    function sortedHand(p) {
      var h = hands[p].slice(0);
      if (sortMode === 0) {
        h.sort(function (a, b) {
          var ca = a.c ? COLS.indexOf(a.c) : 4, cb = b.c ? COLS.indexOf(b.c) : 4;
          if (ca !== cb) { return ca - cb; }
          return rankOf(a) - rankOf(b);
        });
      } else {
        h.sort(function (a, b) { return rankOf(a) - rankOf(b) || (a.c ? COLS.indexOf(a.c) : 4) - (b.c ? COLS.indexOf(b.c) : 4); });
      }
      return h;
    }
    function rankOf(c) {
      var order = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', 'd2', 'wild', 'w4'];
      return order.indexOf(c.v);
    }

    function render() {
      var i, html = '';
      for (i = 1; i <= 3; i++) {
        var on = (turn === i && !over) ? ' un-opp-on' : '';
        html += '<div class="un-opp' + on + '">' +
          '<span class="un-av">' + face(i) + '</span>' +
          '<span class="un-oinfo"><span class="un-oname">' + UI.esc(pname(i)) + '</span>' +
          '<span class="un-ocount" dir="ltr">' + hands[i].length + '</span></span>' +
          (calledUno[i] && hands[i].length === 1 ? '<span class="un-unoflag">UNO</span>' : '') +
          '</div>';
      }
      if (opsEl) { opsEl.innerHTML = html; }
      if (pileEl) {
        pileEl.innerHTML = '<span class="un-piler" style="box-shadow:0 0 0 3px ' +
          (cur ? COL_HEX[cur] : '#445') + '">' + cardHtml(discard[discard.length - 1], false) + '</span>';
      }
      if (dirEl) { dirEl.innerHTML = dir > 0 ? '↻' : '↺'; }
      if (feedEl) { feedEl.innerHTML = UI.esc(feed); }
      var mine = sortedHand(0), hh = '', j, rows = [], per, r2;
      per = mine.length <= 8 ? mine.length : Math.ceil(mine.length / 2);
      for (j = 0; j < mine.length; j += per) { rows.push(mine.slice(j, j + per)); }
      for (r2 = 0; r2 < rows.length; r2++) {
        hh += '<div class="ht-row">';
        for (j = 0; j < rows[r2].length; j++) {
          var playable = !over && turn === 0 && !busy && phase === 'play' && canPlay(0, rows[r2][j], true);
          hh += '<button type="button" class="un-hbtn' + (playable ? '' : ' un-dim') + '" data-idx="' +
            hands[0].indexOf(rows[r2][j]) + '">' + cardHtml(rows[r2][j], true) + '</button>';
        }
        hh += '</div>';
      }
      if (handEl) { handEl.innerHTML = hh; }
      if (scoresEl) {
        var s = T('un_round') + ' <b dir="ltr">' + roundNo + '</b>';
        for (i = 0; i < 4; i++) { s += ' · <span class="un-sc' + (i === 0 ? ' un-sc-you' : '') + '">' + UI.esc(pname(i)) + ' <b dir="ltr">' + scores[i] + '</b></span>'; }
        scoresEl.innerHTML = s;
      }
      if (!over) {
        var who = turn === 0 ? T('gf_your_turn') : T('gf_turn') + ' ' + pname(turn);
        api.status(T('un_match') + '  ·  ' + who + '  ·  ' + T('un_you') + ' ' + scores[0]);
      }
    }

    /* ---------- rules ---------- */
    function hasPlayable(p) {
      var i;
      for (i = 0; i < hands[p].length; i++) { if (canPlay(p, hands[p][i], true)) { return true; } }
      return false;
    }

    function canPlay(p, card, silent) {
      if (!cur) { return true; }
      if (card.v === 'wild') { return true; }
      if (card.v === 'w4') {
        var i, has = false;
        for (i = 0; i < hands[p].length; i++) { if (hands[p][i].c === cur) { has = true; } }
        if (has) {
          if (!silent && p === 0) { UI.toast(T('un_w4_no')); UI.beep('reject'); }
          return false;
        }
        return true;
      }
      return card.c === cur || card.v === discard[discard.length - 1].v;
    }

    function startRound() {
      roundNo++;
      deck = shuffle(buildDeck());
      discard = [];
      hands = [[], [], [], []];
      calledUno = [false, false, false, false];
      roundPts = [0, 0, 0, 0];
      over = false; busy = false; phase = 'play'; dir = 1; pendingWild = -1; unoWindow = -1; drawnCard = null;
      var i, k;
      for (i = 0; i < 4; i++) { for (k = 0; k < 7; k++) { hands[i].push(deck.pop()); } }
      if (window.__unTestDeck) { deck.length = Math.min(deck.length, window.__unTestDeck); }
      var first = deck.pop();
      while (first && first.v === 'w4') { deck.unshift(first); first = deck.pop(); }
      discard = [first];
      cur = first.c;
      turn = 0;
      feed = T('un_start');
      if (first.v === 'wild') {
        /* first player picks the colour */
        pendingWild = 0;
        openPicker(0);
      } else if (first.v === 'skip') {
        feed = pname(0) + ' ' + T('un_was_skipped');
        turn = 1;
      } else if (first.v === 'rev') {
        dir = -1; turn = 3;
        feed = T('un_rev_first');
      } else if (first.v === 'd2') {
        hands[0].push(drawOne()); hands[0].push(drawOne());
        feed = pname(0) + ' ' + T('un_d2_first');
        turn = 1;
      }
      render();
      if (turn !== 0 && pendingWild < 0) { window.setTimeout(aiTurn, 800); }
    }

    function openPicker(who) {
      if (who !== 0) {
        /* the computer picks the colour it holds most of */
        var best = COLS[0], bestN = -1, i, k;
        for (i = 0; i < 4; i++) {
          var n = 0;
          for (k = 0; k < hands[who].length; k++) { if (hands[who][k].c === COLS[i]) { n++; } }
          if (n > bestN) { bestN = n; best = COLS[i]; }
        }
        cur = best;
        pendingWild = -1;
        feed = pname(who) + ' ' + T('un_picked') + ' ' + T('col_' + best);
        render();
        window.setTimeout(aiTurn, 700);
        return;
      }
      pendingWild = who;
      var html = '', j;
      for (j = 0; j < 4; j++) {
        html += '<button type="button" class="un-pick" data-col="' + COLS[j] + '" style="background:' + COL_HEX[COLS[j]] + '">' +
          T('col_' + COLS[j]) + '</button>';
      }
      pickerIn.innerHTML = '<div class="un-pickt">' + T('un_pick_col') + '</div><div class="un-picks">' + html + '</div>';
      pickerEl.hidden = false;
      render();
    }
    if (pickerIn) {
      pickerIn.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== pickerIn && !el.getAttribute('data-col')) { el = el.parentNode; }
        if (!el || !el.getAttribute) { return; }
        var col = el.getAttribute('data-col');
        if (!col) { return; }
        pickerEl.hidden = true;
        cur = col;
        var who = pendingWild;
        pendingWild = -1;
        UI.beep('tap');
        feed = pname(who) + ' ' + T('un_picked') + ' ' + T('col_' + col);
        render();
        afterPlay(who);
      };
    }

    function playCard(p, card, chosenCol) {
      var idx = hands[p].indexOf(card);
      if (idx < 0) { return; }
      hands[p].splice(idx, 1);
      discard.push(card);
      if (card.c) { cur = card.c; }
      if (chosenCol) { cur = chosenCol; }
      UI.beep('place');
      UI.vibrate(10);
      drawnCard = null;
      if (hands[p].length === 1 && p !== 0) { calledUno[p] = true; feed = pname(p) + ' UNO!'; }
      if (hands[p].length === 1 && p === 0) {
        calledUno[0] = false;
        unoWindow = 0;
      }
      render();
      if (card.v === 'wild' || card.v === 'w4') {
        openPicker(p);
        return;
      }
      afterPlay(p);
    }

    function afterPlay(p) {
      var top = discard[discard.length - 1];
      if (hands[p].length === 0) { window.setTimeout(function () { endRound(p); }, 400); return; }
      var next = (p + dir + 4) % 4;
      if (top.v === 'skip') {
        feed = pname(next) + ' ' + T('un_skipped');
        next = (next + dir + 4) % 4;
      } else if (top.v === 'rev') {
        dir = -dir;
        feed = T('un_rev_played');
        if (hands.length === 2) { next = (p + dir + 4) % 4; }
      } else if (top.v === 'd2' || top.v === 'w4') {
        var n = top.v === 'd2' ? 2 : 4, k, c;
        for (k = 0; k < n; k++) { c = drawOne(); if (c) { hands[next].push(c); } }
        calledUno[next] = false;
        feed = pname(next) + ' ' + T('un_drew') + ' ' + n;
        next = (next + dir + 4) % 4;
      } else {
        feed = (p === 0 ? T('un_you_played') : pname(p) + ' ' + T('un_played')) + ' ' + longLabel(top);
      }
      if (unoWindow >= 0) {
        /* the human had a window to call; if they did not, an opponent catches them */
        if (!calledUno[0] && hands[0].length === 1) {
          var catchers = [1, 2, 3], ci, catches = false;
          for (ci = 0; ci < 3; ci++) { if (Math.random() < 0.55) { catches = true; } }
          if (catches) {
            hands[0].push(drawOne()); hands[0].push(drawOne());
            feed = pname(1) + ' ' + T('un_caught') + '. +2';
            UI.beep('reject');
          }
        }
        unoWindow = -1;
      }
      turn = next;
      render();
      if (turn === 0 && !hasPlayable(0)) {
        feed = T('un_must_draw');
        render();
      }
      if (turn !== 0) { window.setTimeout(aiTurn, 800); }
    }

    function aiTurn() {
      if (over || turn === 0 || pendingWild >= 0) { return; }
      var p = turn, i, playable = [], card;
      for (i = 0; i < hands[p].length; i++) {
        if (canPlay(p, hands[p][i], true)) { playable.push(hands[p][i]); }
      }
      if (!playable.length) {
        var c = drawOne();
        if (c) { hands[p].push(c); }
        render();
        if (c && canPlay(p, c, true)) {
          feed = pname(p) + ' ' + T('un_drew_play');
          render();
          window.setTimeout(function () { playCard(p, c); }, 700);
          return;
        }
        feed = pname(p) + ' ' + T('un_pass');
        turn = (p + dir + 4) % 4;
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 750); }
        return;
      }
      /* prefer a plain colour card, keep the wilds for later */
      playable.sort(function (a, b) { return rankOf(a) - rankOf(b); });
      card = playable[0];
      for (i = 0; i < playable.length; i++) { if (playable[i].c && playable[i].v !== 'w4') { card = playable[i]; break; } }
      if (hands[p].length === 2) {
        /* going down to one: call it */
        calledUno[p] = true;
      }
      playCard(p, card);
    }

    /* ---------- scoring ---------- */
    function points(c) {
      if (c.v === 'wild' || c.v === 'w4') { return 50; }
      if (c.v === 'skip' || c.v === 'rev' || c.v === 'd2') { return 20; }
      return parseInt(c.v, 10) || 0;
    }
    function endRound(winner) {
      var i, k, total = 0;
      for (i = 0; i < 4; i++) {
        if (i === winner) { continue; }
        for (k = 0; k < hands[i].length; k++) { total += points(hands[i][k]); }
      }
      scores[winner] += total;
      roundPts[winner] = total;
      feed = pname(winner) + ' ' + T('un_won_round') + ' +' + total;
      UI.beep('score');
      render();
      if (scores[winner] >= TARGET) {
        over = true;
        var won = winner === 0;
        var title = won ? T('you_win') : pname(winner) + ' ' + T(femIdx(winner) ? 'lu_won_f' : 'lu_won');
        api.status(title + '  ' + scores.join(' - '), won ? 'status-win' : 'status-lose');
        api.finish({ outcome: won ? 'win' : 'lose', title: title, sub: T('un_you') + ': ' + scores[0] });
        return;
      }
      window.setTimeout(function () { if (!over) { startRound(); } }, 2000);
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (over || turn !== 0 || busy || pendingWild >= 0 || phase !== 'play') { return; }
        var el = ev.target;
        while (el && el !== handEl && el.getAttribute('data-idx') === null) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        var idx = parseInt(el.getAttribute('data-idx'), 10);
        var card = hands[0][idx];
        if (!card) { return; }
        if (!canPlay(0, card)) { return; }
        playCard(0, card);
      };
    }
    var drawBtn = root.querySelector('#undraw');
    if (drawBtn) {
      drawBtn.onclick = function () {
        if (over || turn !== 0 || pendingWild >= 0 || phase !== 'play') { return; }
        if (hasPlayable(0)) { UI.toast(T('un_has_play')); UI.beep('reject'); return; }
        var c = drawOne();
        UI.beep('flip');
        if (c) { hands[0].push(c); drawnCard = c; }
        if (c && canPlay(0, c, true)) {
          feed = T('un_drew_one') + ' ' + label(c) + ' ' + T('un_play_or_pass');
          render();
          return;
        }
        drawnCard = null;
        feed = T('un_drew_none');
        turn = (turn + dir + 4) % 4;
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 800); }
      };
    }
    var passBtn = root.querySelector('#unpass');
    if (passBtn) {
      passBtn.onclick = function () {
        if (over || turn !== 0 || !drawnCard) { return; }
        drawnCard = null;
        feed = pname(0) + ' ' + T('un_pass');
        turn = (turn + dir + 4) % 4;
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 800); }
      };
    }
    var unoBtn = root.querySelector('#ununo');
    if (unoBtn) {
      unoBtn.onclick = function () {
        if (over) { return; }
        if (turn !== 0 && unoWindow !== 0) { UI.toast(T('un_not_yet')); UI.beep('reject'); return; }
        if (hands[0].length === 2 || (unoWindow === 0 && hands[0].length === 1)) {
          calledUno[0] = true;
          unoWindow = -1;
          feed = 'UNO!';
          UI.beep('tap');
          render();
        } else {
          UI.toast(T('un_uno_early'));
          UI.beep('reject');
        }
      };
    }
    var catchBtn = root.querySelector('#uncatch');
    if (catchBtn) {
      catchBtn.onclick = function () {
        var i, caught = -1;
        for (i = 1; i <= 3; i++) { if (hands[i].length === 1 && !calledUno[i]) { caught = i; } }
        if (caught < 0) { UI.toast(T('un_nocatch')); UI.beep('reject'); return; }
        hands[caught].push(drawOne()); hands[caught].push(drawOne());
        calledUno[caught] = true;
        feed = pname(caught) + ' ' + T('un_caught') + '. +2';
        UI.beep('score');
        render();
      };
    }
    var sortBtn = root.querySelector('#unsort');
    if (sortBtn) {
      sortBtn.onclick = function () {
        sortMode = sortMode ? 0 : 1;
        UI.beep('tap');
        render();
      };
    }

    startRound();

    return {
      hint: function () { UI.toast(T('un_hint')); },
      destroy: function () { over = true; }
    };
  }
};
