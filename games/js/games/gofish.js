/* Go Fish: ask, fish, collect books. You against three computers. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.gofish = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♠', '♥', '♦', '♣'];
    var NAMES_AR = ['أنت', 'نديم', 'ليلي', 'سيف'];
    function femIdx(i) { return i === 2; }
    var NAMES_EN = ['You', 'Nadim', 'Layla', 'Seif'];
    var FACE_COL = ['#E8B84B', '#4E9BF5', '#B98CF0', '#3FA96A'];

    var deck = [], hands = [[], [], [], []], books = [0, 0, 0, 0];
    var turn = 0, over = false, busy = false, selRank = null, msg = '', feed = '';

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function pname(i) { return (isAr() ? NAMES_AR : NAMES_EN)[i]; }

    function buildDeck() {
      var d = [], r, s;
      for (r = 0; r < 13; r++) {
        for (s = 0; s < 4; s++) { d.push({ r: RANKS[r], s: SUITS[s] }); }
      }
      return d;
    }
    function shuffle(a) {
      var i, j, t;
      for (i = a.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
      return a;
    }
    function draw() { return deck.length ? deck.pop() : null; }

    root.innerHTML = '<div class="gf-wrap">' +
      '<div class="gf-table">' +
      '<div class="gf-opps" id="gfops"></div>' +
      '<div class="gf-mid"><div class="gf-pond" id="gfpond"><span class="gf-pond-ico">' + UI.icon('cat_cards', 22) + '</span>' +
      '<span class="gf-pond-n" id="gfpondn" dir="ltr">0</span></div>' +
      '<div class="gf-feed" id="gffeed"></div></div>' +
      '</div>' +
      '<div class="gf-handwrap"><div class="gf-hand" id="gfhand"></div></div>' +
      '<div class="gf-bar"><span class="gf-badge" id="gfbadge"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="gfsort">' + UI.esc(UI.t('gf_sort')) + '</button></div>' +
      '</div>';

    var opsEl = root.querySelector('#gfops');
    var handEl = root.querySelector('#gfhand');
    var feedEl = root.querySelector('#gffeed');
    var badgeEl = root.querySelector('#gfbadge');
    var pondEl = root.querySelector('#gfpondn');

    function face(i) {
      var c = FACE_COL[i % 4];
      return '<svg class="gf-face" viewBox="0 0 40 40" width="26" height="26">' +
        '<circle cx="20" cy="20" r="19" fill="' + c + '"/><circle cx="20" cy="19" r="13" fill="#F6DFC0"/>' +
        '<circle cx="15.5" cy="17" r="2.1" fill="#22303F"/><circle cx="24.5" cy="17" r="2.1" fill="#22303F"/>' +
        '<path d="M14 24q6 5 12 0" stroke="#22303F" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        '<path d="M7 33q13-8 26 0" fill="' + c + '" opacity="0.85"/></svg>';
    }

    function cardHtml(c, small) {
      var red = (c.s === '♥' || c.s === '♦');
      return '<span class="gf-card' + (small ? ' gf-card-sm' : '') + (red ? ' gf-red' : '') + '">' +
        '<span class="gf-r">' + c.r + '</span><span class="gf-s">' + c.s + '</span></span>';
    }

    function fem(i) { return i === 2; }
    function vb(i, m, f) { return fem(i) ? f : m; }
    function fl(a, b) {
      return '<span class="gf-fl">' + a + '</span>' + (b ? '<span class="gf-fl">' + b + '</span>' : '');
    }
    function rk(r) { return '<b dir="ltr" class="gf-rk">' + r + '</b>'; }

    function booksOf(i) {
      var n = 0, r, k;
      for (r = 0; r < 13; r++) {
        var count = 0;
        for (k = 0; k < hands[i].length; k++) { if (hands[i][k].r === RANKS[r]) { count++; } }
        if (count >= 4) { n++; }
      }
      return n;
    }

    function collectBooks(i) {
      var r, k, removed = 0;
      for (r = 0; r < 13; r++) {
        var idx = [];
        for (k = 0; k < hands[i].length; k++) { if (hands[i][k].r === RANKS[r]) { idx.push(k); } }
        if (idx.length === 4) {
          for (k = idx.length - 1; k >= 0; k--) { hands[i].splice(idx[k], 1); }
          books[i]++;
          removed++;
        }
      }
      return removed;
    }

    function render() {
      var i, html = '';
      for (i = 1; i <= 3; i++) {
        var active = (turn === i && !over) ? ' gf-opp-on' : '';
        html += '<button type="button" class="gf-opp' + active + '" data-ask="' + i + '">' +
          '<span class="gf-av">' + face(i) + '</span>' +
          '<span class="gf-oinfo"><span class="gf-oname">' + UI.esc(pname(i)) + '</span>' +
          '<span class="gf-ocount" dir="ltr">' + hands[i].length + '</span></span>' +
          '<span class="gf-obooks">' + UI.t('gf_books') + ' <b dir="ltr">' + books[i] + '</b></span></button>';
      }
      if (opsEl) { opsEl.innerHTML = html; }
      if (pondEl) { pondEl.innerHTML = String(deck.length); }
      if (feedEl) { feedEl.innerHTML = feed || UI.esc(msg); }
      if (badgeEl) {
        badgeEl.innerHTML = over ? '' : (turn === 0 ? UI.t('gf_your_turn') : UI.t('gf_turn') + ' ' + pname(turn));
        badgeEl.className = 'gf-badge' + (turn === 0 && !over ? ' gf-badge-on' : '');
      }
      /* your hand, grouped by rank */
      var mine = hands[0].slice(0), order = {};
      for (i = 0; i < mine.length; i++) {
        if (!order[mine[i].r]) { order[mine[i].r] = []; }
        order[mine[i].r].push(mine[i]);
      }
      var hh = '', r;
      for (r = 0; r < 13; r++) {
        var grp = order[RANKS[r]];
        if (!grp) { continue; }
        var cls = 'gf-grp' + (selRank === RANKS[r] ? ' gf-grp-sel' : '');
        var ok = (turn === 0 && !over && !busy);
        hh += '<button type="button" class="' + cls + (ok ? '' : ' gf-dim') + '" data-rank="' + RANKS[r] + '">' +
          cardHtml(grp[0], true) +
          (grp.length > 1 ? '<span class="gf-multi" dir="ltr">×' + grp.length + '</span>' : '') + '</button>';
      }
      if (handEl) { handEl.innerHTML = hh || '<span class="muted">' + UI.esc(UI.t('gf_empty')) + '</span>'; }
      if (!over) {
        api.status(UI.t('gf_hand') + ' ' + hands[0].length + '  ·  ' + UI.t('gf_books') + ': ' + UI.t('you') + ' ' + books[0] + '  ·  ' +
          pname(1) + ' ' + books[1] + '  ·  ' + pname(2) + ' ' + books[2] + '  ·  ' + pname(3) + ' ' + books[3]);
      }
    }

    function start() {
      deck = shuffle(buildDeck());
      hands = [[], [], [], []];
      books = [0, 0, 0, 0];
      var i, k;
      for (i = 0; i < 4; i++) {
        for (k = 0; k < 5; k++) {
          var c = draw();
          if (c) { hands[i].push(c); }
        }
      }
      for (i = 0; i < 4; i++) { collectBooks(i); }
      turn = 0; over = false; selRank = null;
      feed = UI.t('gf_start');
      render();
    }

    function endCheck() {
      var empty = true, i;
      for (i = 0; i < 4; i++) { if (hands[i].length > 0) { empty = false; } }
      if (deck.length === 0 && empty) {
        over = true;
        var best = 0, bi = 0;
        for (i = 0; i < 4; i++) { if (books[i] > best) { best = books[i]; bi = i; } }
        var tie = false;
        for (i = 0; i < 4; i++) { if (i !== bi && books[i] === best) { tie = true; } }
        var won = (bi === 0 && !tie);
        var title = tie ? UI.t('draw') : (won ? UI.t('you_win') : pname(bi) + ' ' + UI.t(femIdx(bi) ? 'lu_won_f' : 'lu_won'));
        api.status(title, won ? 'status-win' : (tie ? '' : 'status-lose'));
        api.finish({ outcome: won ? 'win' : (tie ? 'draw' : 'lose'), title: title, sub: UI.t('gf_books') + ': ' + books.join(' - ') });
        render();
        return true;
      }
      return false;
    }

    function ask(from, target, rank) {
      busy = true;
      var got = [], i;
      for (i = hands[target].length - 1; i >= 0; i--) {
        if (hands[target][i].r === rank) { got.push(hands[target].splice(i, 1)[0]); }
      }
      if (got.length) {
        for (i = 0; i < got.length; i++) { hands[from].push(got[i]); }
        var whoA = from === 0 ? UI.t('gf_you_asked') : pname(from) + ' ' + vb(from, (target === 0 ? UI.t('gf_ask_v0') : UI.t('gf_ask_v')), (target === 0 ? UI.t('gf_ask_v0_f') : UI.t('gf_ask_v_f'))) + ' ' + (target === 0 ? UI.t('gf_you_obj') : pname(target));
        var l2g;
        if (target === 0) { l2g = UI.t('gf_you_gave'); }
        else if (from === 0) { l2g = pname(target) + ' ' + vb(target, UI.t('gf_gave_you'), UI.t('gf_gave_you_f')); }
        else { l2g = pname(target) + ' ' + vb(target, UI.t('gf_gave'), UI.t('gf_gave_f')); }
        feed = fl(UI.esc(whoA) + ' ' + rk(rank), UI.esc(l2g) + ' <b dir="ltr">' + got.length + '</b>.');
        UI.beep('place');
        collectBooks(from);
        render();
        window.setTimeout(function () {
          busy = false;
          if (endCheck()) { return; }
          if (from === 0) { render(); } else { window.setTimeout(aiTurn, 700); }
        }, 500);
        return;
      }
      /* go fish */
      var c = draw();
      var whoB = from === 0 ? UI.t('gf_you_asked') : pname(from) + ' ' + vb(from, (target === 0 ? UI.t('gf_ask_v0') : UI.t('gf_ask_v')), (target === 0 ? UI.t('gf_ask_v0_f') : UI.t('gf_ask_v_f'))) + ' ' + (target === 0 ? UI.t('gf_you_obj') : pname(target));
      var l2 = target === 0 ? UI.esc(UI.t('gf_you_none')) : UI.esc(pname(target) + ' ' + vb(target, UI.t('gf_none'), UI.t('gf_none_f')));
      if (c) { l2 += '. ' + UI.esc(from === 0 ? UI.t('gf_you_fished') : pname(from) + ' ' + vb(from, UI.t('gf_fished'), UI.t('gf_fished_f'))); }
      feed = fl(UI.esc(whoB) + ' ' + rk(rank), l2);
      if (c) {
        hands[from].push(c);
        if (c.r === rank) { feed += '<span class="gf-fl">' + UI.esc(UI.t('gf_lucky')) + '</span>'; }
      }
      UI.beep('flip');
      collectBooks(from);
      render();
      window.setTimeout(function () {
        busy = false;
        if (endCheck()) { return; }
        var keep = c && c.r === rank;
        if (from === 0 && keep) { render(); return; }
        turn = (turn + 1) % 4;
        selRank = null;
        render();
        if (turn !== 0) { window.setTimeout(aiTurn, 800); }
      }, 700);
    }

    function aiTurn() {
      if (over || turn === 0) { return; }
      var me2 = hands[turn];
      if (!me2.length) { turn = (turn + 1) % 4; render(); window.setTimeout(aiTurn, 400); return; }
      /* ask for the rank they hold most of, aimed at someone who may have it */
      var counts = {}, i, bestRank = me2[0].r, bestN = 0;
      for (i = 0; i < me2.length; i++) {
        counts[me2[i].r] = (counts[me2[i].r] || 0) + 1;
        if (counts[me2[i].r] > bestN) { bestN = counts[me2[i].r]; bestRank = me2[i].r; }
      }
      var target = (turn + 1) % 4;
      if (target === turn) { target = (turn + 2) % 4; }
      if (Math.random() < 0.35) {
        target = 1 + Math.floor(Math.random() * 3);
        if (target === turn) { target = (target % 3) + 1; }
      }
      ask(turn, target, bestRank);
    }

    /* ---------- input ---------- */
    if (handEl) {
      handEl.onclick = function (ev) {
        if (turn !== 0 || over || busy) { return; }
        var el = ev.target;
        while (el && el !== handEl && !el.getAttribute('data-rank')) { el = el.parentNode; }
        if (!el || el === handEl) { return; }
        selRank = el.getAttribute('data-rank');
        UI.beep('select');
        render();
        UI.toast(UI.t('gf_pick_player'));
      };
    }
    if (opsEl) {
      opsEl.onclick = function (ev) {
        if (turn !== 0 || over || busy) { return; }
        var el = ev.target;
        while (el && el !== opsEl && !el.getAttribute('data-ask')) { el = el.parentNode; }
        if (!el || el === opsEl) { return; }
        if (!selRank) { UI.toast(UI.t('gf_pick_rank')); return; }
        var t = parseInt(el.getAttribute('data-ask'), 10);
        ask(0, t, selRank);
        selRank = null;
      };
    }
    var sortBtn = root.querySelector('#gfsort');
    if (sortBtn) {
      sortBtn.onclick = function () {
        hands[0].sort(function (a, b) {
          var ia = RANKS.indexOf(a.r), ib = RANKS.indexOf(b.r);
          return ia - ib;
        });
        UI.beep('tap');
        render();
      };
    }

    start();

    return {
      hint: function () { UI.toast(UI.t('gf_hint')); },
      destroy: function () { over = true; }
    };
  }
};
