/* Legions: place cards on a nine-square battleground and capture the neighbours. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.legions = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { smart: 0.4 },
      medium: { smart: 0.7 },
      hard: { smart: 0.95 }
    }[diff] || { smart: 0.7 };
    var ME = 1, FOE = 2;
    var board = [], hand = [], foeHand = [], turn = ME, sel = -1, over = false, busy = false;
    var placed = 0, log = '';
    var LEGIONS = [
      { n: 'ar_guard', ranks: [9, 7, 6, 4, 2] },
      { n: 'ar_wind', ranks: [8, 7, 5, 3, 1] },
      { n: 'ar_iron', ranks: [10, 6, 5, 4, 1] },
      { n: 'ar_sand', ranks: [9, 8, 4, 2, 1] }
    ];
    var ADJ = [
      [1, 3, 4], [0, 2, 4], [1, 4, 5],
      [0, 4, 6], [0, 1, 2, 3, 5, 6, 7, 8], [2, 4, 8],
      [3, 4, 7], [4, 6, 8], [4, 5, 7]
    ];

    function rankLabel(r) { return r === 10 ? 'A' : String(r); }

    /* a rank of 1 beats an A, otherwise the higher rank wins */
    function beats(att, def) {
      if (att === 1 && def === 10) { return true; }
      if (def === 1 && att === 10) { return false; }
      return att > def;
    }

    function ownerCount(who) {
      var i, n = 0;
      for (i = 0; i < 9; i++) { if (board[i] && board[i].owner === who) { n++; } }
      return n;
    }

    function status() {
      if (over) { return; }
      var txt = UI.t('lg_you') + ' ' + ownerCount(ME) + '  ·  ' + UI.t('lg_foe') + ' ' + ownerCount(FOE) +
        '  ·  ' + (turn === ME ? UI.t('lg_yourturn') : UI.t('lg_foeturn'));
      api.status(txt);
    }

    function render() {
      var html = '<div class="lg-wrap"><div class="lg-board" id="lgBoard">';
      var i, c;
      for (i = 0; i < 9; i++) {
        c = board[i];
        html += '<button type="button" class="lg-cell' + (c ? (c.owner === ME ? ' lg-me' : ' lg-foe') : '') +
          '" data-i="' + i + '">' + (c ? '<b>' + rankLabel(c.rank) + '</b>' : '') + '</button>';
      }
      html += '</div>';
      html += '<div class="lg-hand" id="lgHand">';
      for (i = 0; i < hand.length; i++) {
        html += '<button type="button" class="lg-card' + (i === sel ? ' lg-card-on' : '') + '" data-h="' + i + '">' +
          rankLabel(hand[i]) + '</button>';
      }
      html += '</div>';
      html += '<div class="lg-msg" id="lgMsg">' + UI.esc(log || UI.t('lg_pick')) + '</div>';
      html += '<div class="lg-foe" id="lgFoe"></div></div>';
      root.innerHTML = html;
      var bEl = root.querySelector('#lgBoard');
      bEl.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== bEl && !el.getAttribute('data-i')) { el = el.parentNode; }
        if (!el || el === bEl) { return; }
        place(parseInt(el.getAttribute('data-i'), 10));
      };
      var hEl = root.querySelector('#lgHand');
      hEl.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== hEl && el.getAttribute('data-h') === null) { el = el.parentNode; }
        if (!el || el === hEl) { return; }
        if (turn !== ME || over) { return; }
        sel = parseInt(el.getAttribute('data-h'), 10);
        render();
      };
      var fEl = root.querySelector('#lgFoe');
      if (fEl) { fEl.innerHTML = ''; }
    }

    function setLog(t) { log = t; var el = root.querySelector('#lgMsg'); if (el) { el.textContent = t; } }

    function place(i) {
      if (over || busy || turn !== ME) { return; }
      if (board[i]) { setLog(UI.t('lg_taken')); return; }
      if (sel < 0 || sel >= hand.length) { setLog(UI.t('lg_pick')); return; }
      var rank = hand[sel];
      hand.splice(sel, 1);
      sel = -1;
      board[i] = { owner: ME, rank: rank };
      placed++;
      var took = capture(i, ME);
      setLog(took ? UI.t('lg_took') + ' ' + took : UI.t('lg_placed'));
      UI.beep(took ? 'score' : 'tap');
      render(); status();
      if (placed >= 9) { finish(); return; }
      turn = FOE;
      status();
      busy = true;
      window.setTimeout(aiTurn, 620);
    }

    /* returns how many enemy cards this placement flipped */
    function capture(i, who) {
      var adj = ADJ[i], k, n = 0, other = who === ME ? FOE : ME;
      var mine = board[i];
      for (k = 0; k < adj.length; k++) {
        var t = board[adj[k]];
        if (t && t.owner === other && beats(mine.rank, t.rank)) {
          t.owner = who;
          n++;
        }
      }
      return n;
    }

    function aiTurn() {
      if (over) { return; }
      if (!foeHand.length) { busy = false; return; }
      var pick = 0, cell = -1, i, k;
      var bestScore = -99;
      for (i = 0; i < foeHand.length; i++) {
        for (k = 0; k < 9; k++) {
          if (board[k]) { continue; }
          var s = 0, adj = ADJ[k], j;
          for (j = 0; j < adj.length; j++) {
            var t = board[adj[j]];
            if (!t) { continue; }
            if (t.owner === ME && beats(foeHand[i], t.rank)) { s += 2; }
            if (t.owner === FOE) { s += 0.5; }
          }
          s += Math.random() * (1 - cfg.smart) * 4;
          if (s > bestScore) { bestScore = s; pick = i; cell = k; }
        }
      }
      if (cell < 0) { busy = false; return; }
      var rank = foeHand[pick];
      foeHand.splice(pick, 1);
      board[cell] = { owner: FOE, rank: rank };
      placed++;
      var took = capture(cell, FOE);
      setLog(took ? UI.t('lg_foetook') + ' ' + took : UI.t('lg_foeplaced'));
      render(); status();
      if (placed >= 9) { finish(); return; }
      turn = ME;
      busy = false;
      setLog(UI.t('lg_pick'));
      status();
    }

    function finish() {
      if (over) { return; }
      over = true;
      var mine = ownerCount(ME) + 1; /* blue starts with one bonus point, per the rules */
      var theirs = ownerCount(FOE);
      var win = mine > theirs, drawRes = mine === theirs;
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      var sub = UI.t('lg_you') + ' ' + mine + '  ·  ' + UI.t('lg_foe') + ' ' + theirs;
      api.status(title + '  ·  ' + sub, drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: sub });
    }

    window.__lgState = function () {
      return { board: board.slice(0), hand: hand.slice(0), foeHand: foeHand.slice(0), turn: turn, placed: placed, over: over };
    };
    window.__lgPlace = function (i, h) { sel = h; place(i); };
    window.__lgBeats = function (a, b) { return beats(a, b); };

    var meLegion = LEGIONS[Math.floor(Math.random() * LEGIONS.length)];
    var foeLegion = LEGIONS[Math.floor(Math.random() * LEGIONS.length)];
    hand = meLegion.ranks.slice(0);
    foeHand = foeLegion.ranks.slice(0, 4); /* the starting player places one card more */
    var i, j, t;
    for (i = 0; i < 9; i++) { board.push(null); }

    render();
    status();

    return {
      hint: function () { UI.toast(UI.t('lg_hint')); },
      destroy: function () { over = true; }
    };
  }
};
