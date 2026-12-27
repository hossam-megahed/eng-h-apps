/* FreeCell: 8 columns, 4 free cells, 4 foundations, tap a card then tap where it goes. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.freecell = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = [
      { s: '\u2660', k: 'spades', red: false },
      { s: '\u2665', k: 'hearts', red: true },
      { s: '\u2666', k: 'diamonds', red: true },
      { s: '\u2663', k: 'clubs', red: false }
    ];

    var cols = [[], [], [], [], [], [], [], []];
    var cells = [null, null, null, null];
    var founds = [[], [], [], []];
    var sel = null, moves = 0, over = false, hist = [], feed = '';

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function T(k) { return UI.t(k); }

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
    function rv(c) { return RANKS.indexOf(c.r); }

    function deal() {
      var d = shuffle(build()), i;
      cols = [[], [], [], [], [], [], [], []];
      cells = [null, null, null, null];
      founds = [[], [], [], []];
      sel = null; moves = 0; over = false; hist = [];
      feed = T('fc_hint');
      for (i = 0; i < 52; i++) { cols[i % 8].push(d.pop()); }
    }

    function snapshot() {
      var st = { cols: [], cells: [], founds: [], moves: moves };
      var i, j;
      for (i = 0; i < 8; i++) {
        st.cols[i] = [];
        for (j = 0; j < cols[i].length; j++) { st.cols[i].push(cols[i][j]); }
      }
      for (i = 0; i < 4; i++) { st.cells[i] = cells[i]; st.founds[i] = founds[i].slice(); }
      return st;
    }
    function restore(st) {
      var i, j;
      for (i = 0; i < 8; i++) {
        cols[i] = [];
        for (j = 0; j < st.cols[i].length; j++) { cols[i].push(st.cols[i][j]); }
      }
      for (i = 0; i < 4; i++) { cells[i] = st.cells[i]; founds[i] = st.founds[i].slice(); }
      moves = st.moves;
      sel = null;
    }

    function seqLen(ci, idx) {
      var c = cols[ci], n = 1, i;
      for (i = idx; i < c.length - 1; i++) {
        var a = c[i], b = c[i + 1];
        if (rv(a) !== rv(b) + 1 || a.red === b.red) { return 0; }
        n++;
      }
      return n;
    }
    function freeCells() { var i, n = 0; for (i = 0; i < 4; i++) { if (!cells[i]) { n++; } } return n; }
    function emptyCols() { var i, n = 0; for (i = 0; i < 8; i++) { if (!cols[i].length) { n++; } } return n; }
    function capacity() {
      var f = freeCells(), e = emptyCols();
      return (f + 1) * (e + 1);
    }
    function foundationIndex(card) { var i; for (i = 0; i < 4; i++) { if (SUITS[i].s === card.s) { return i; } } return 0; }
    function canFound(card) {
      var fi = foundationIndex(card);
      var f = founds[fi];
      if (!f.length) { return card.r === 'A'; }
      var t = f[f.length - 1];
      return t.s === card.s && rv(card) === rv(t) + 1;
    }
    function canStack(card, col) {
      if (!col.length) { return true; }
      var t = col[col.length - 1];
      return t.red !== card.red && rv(t) === rv(card) + 1;
    }

    root.innerHTML = '<div class="fc-wrap">' +
      '<div class="fc-top" id="fctop"></div>' +
      '<div class="fc-table" id="fctable"></div>' +
      '<div class="fc-feed" id="fcfeed"></div>' +
      '<div class="fc-bar"><button type="button" class="btn btn-ghost btn-sm" id="fcundo">' + UI.esc(T('fc_undo')) + '</button>' +
      '<span class="fc-moves" id="fcmoves"></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="fcauto">' + UI.esc(T('fc_auto')) + '</button></div>' +
      '</div>';

    var topEl = root.querySelector('#fctop');
    var tableEl = root.querySelector('#fctable');
    var feedEl = root.querySelector('#fcfeed');
    var movesEl = root.querySelector('#fcmoves');

    function cardHtml(c, cls) {
      return '<div class="fc-card' + (c.red ? ' fc-red' : '') + (cls ? ' ' + cls : '') + '">' +
        '<span class="fc-tl">' + UI.esc(c.r) + c.s + '</span>' +
        '<span class="fc-big">' + c.s + '</span></div>';
    }

    function render() {
      var i, j, html = '';
      html += '<div class="fc-row">';
      for (i = 0; i < 4; i++) {
        var c = cells[i];
        html += '<button type="button" class="fc-slot' + (c ? ' fc-filled' : '') + (sel && sel.kind === 'cell' && sel.i === i ? ' fc-sel' : '') +
          '" data-drop="cell" data-i="' + i + '">' + (c ? cardHtml(c, sel && sel.kind === 'cell' && sel.i === i ? 'fc-selc' : '') : '') + '</button>';
      }
      for (i = 0; i < 4; i++) {
        var f = founds[i];
        var topc = f.length ? f[f.length - 1] : null;
        html += '<button type="button" class="fc-slot fc-fnd" data-drop="found" data-i="' + i + '">' +
          (topc ? cardHtml(topc, '') : '<span class="fc-fndmark">' + SUITS[i].s + '</span>') + '</button>';
      }
      html += '</div>';
      topEl.innerHTML = html;

      var maxLen = 1;
      for (i = 0; i < 8; i++) { if (cols[i].length > maxLen) { maxLen = cols[i].length; } }
      var overlap = Math.max(21, Math.min(26, Math.floor((300 - 44) / Math.max(1, maxLen - 1))));

      html = '<div class="fc-cols">';
      for (i = 0; i < 8; i++) {
        html += '<div class="fc-col" data-drop="col" data-i="' + i + '" style="height:' + ((maxLen - 1) * overlap + 46) + 'px">';
        if (!cols[i].length) { html += '<div class="fc-empty"></div>'; }
        for (j = 0; j < cols[i].length; j++) {
          var isSel = sel && sel.kind === 'col' && sel.i === i && j >= sel.idx;
          html += '<button type="button" class="fc-card' + (cols[i][j].red ? ' fc-red' : '') +
            (isSel ? ' fc-selc' : '') + '" data-pick="1" data-i="' + i + '" data-j="' + j + '"' +
            ' style="top:' + (j * overlap) + 'px">' +
            '<span class="fc-tl">' + UI.esc(cols[i][j].r) + cols[i][j].s + '</span>' +
            '<span class="fc-big">' + cols[i][j].s + '</span></button>';
        }
        html += '</div>';
      }
      html += '</div>';
      tableEl.innerHTML = html;

      feedEl.textContent = feed;
      movesEl.textContent = T('fc_moves') + ' ' + moves;

      var picks = tableEl.querySelectorAll('[data-pick]'), k;
      for (k = 0; k < picks.length; k++) {
        picks[k].onclick = function (ev) {
          ev.stopPropagation();
          onPick(parseInt(this.getAttribute('data-i'), 10), parseInt(this.getAttribute('data-j'), 10));
        };
      }
      var drops = root.querySelectorAll('[data-drop]');
      for (k = 0; k < drops.length; k++) {
        drops[k].onclick = function (ev) {
          ev.stopPropagation();
          onDrop(this.getAttribute('data-drop'), parseInt(this.getAttribute('data-i'), 10));
        };
      }
      api.status(T('fc_status') + '  ·  ' + T('fc_moves') + ' ' + moves, over ? 'status-win' : '');
    }

    function onPick(ci, idx) {
      if (over) { return; }
      var c = cols[ci][idx];
      if (!c) { return; }
      if (sel && sel.kind === 'col' && sel.i === ci && sel.idx === idx) { sel = null; SFX.play('tap'); render(); return; }
      var n = seqLen(ci, idx);
      if (n === 0) { SFX.play('reject'); feed = T('fc_bad_seq'); render(); return; }
      SFX.play('tap');
      sel = { kind: 'col', i: ci, idx: idx, n: n };
      feed = T('fc_picked') + ' ' + c.r + c.s;
      render();
    }

    function takeSel() {
      if (!sel) { return null; }
      if (sel.kind === 'cell') {
        var c = cells[sel.i];
        cells[sel.i] = null;
        return [c];
      }
      var out = [], i;
      for (i = sel.idx; i < cols[sel.i].length; i++) { out.push(cols[sel.i][i]); }
      cols[sel.i].length = sel.idx;
      return out;
    }

    function putBack(cards, where, i) {
      var j;
      if (where === 'cell') { cells[i] = cards[0]; return; }
      if (where === 'col') { for (j = 0; j < cards.length; j++) { cols[i].push(cards[j]); } }
    }

    function onDrop(where, i) {
      if (over) { return; }
      if (!sel) {
        if (where === 'cell' && cells[i]) { sel = { kind: 'cell', i: i }; SFX.play('tap'); render(); }
        return;
      }
      if (where === 'cell') {
        if (cells[i]) { SFX.play('reject'); return; }
        if (sel.kind !== 'cell' && sel.n > 1) { SFX.play('reject'); feed = T('fc_one_only'); render(); return; }
        hist.push(snapshot());
        var cards = takeSel();
        cells[i] = cards[0];
        moves++; sel = null; SFX.play('place'); feed = ''; render(); return;
      }
      if (where === 'found') {
        if (sel.kind === 'col' && sel.n > 1) { SFX.play('reject'); feed = T('fc_one_only'); render(); return; }
        var cd = sel.kind === 'cell' ? cells[sel.i] : cols[sel.i][cols[sel.i].length - 1];
        if (!cd || foundationIndex(cd) !== i || !canFound(cd)) { SFX.play('reject'); feed = T('fc_bad_found'); render(); return; }
        hist.push(snapshot());
        var cc = takeSel();
        founds[i].push(cc[0]);
        moves++; sel = null; SFX.play('place'); feed = '';
        render();
        checkWin();
        return;
      }
      if (where === 'col') {
        var moving = sel.kind === 'cell' ? [cells[sel.i]] : cols[sel.i].slice(sel.idx);
        var first = moving[0];
        if (sel.kind === 'col' && sel.i === i) { sel = null; render(); return; }
        if (!canStack(first, cols[i])) { SFX.play('reject'); feed = T('fc_bad_place'); render(); return; }
        if (sel.kind === 'col' && sel.n > 1 && sel.n > capacity()) {
          SFX.play('reject'); feed = T('fc_no_room') + ' ' + capacity(); render(); return;
        }
        hist.push(snapshot());
        var mv = takeSel();
        var k;
        for (k = 0; k < mv.length; k++) { cols[i].push(mv[k]); }
        moves++; sel = null; SFX.play('place'); feed = '';
        render();
      }
    }

    function autoPlay() {
      if (over) { return; }
      var did = false, i, guard = 0;
      while (guard++ < 60) {
        var moved = false;
        for (i = 0; i < 4; i++) {
          if (cells[i] && canFound(cells[i])) {
            founds[foundationIndex(cells[i])].push(cells[i]);
            cells[i] = null; moves++; moved = true; did = true; break;
          }
        }
        if (moved) { continue; }
        for (i = 0; i < 8; i++) {
          if (cols[i].length) {
            var t = cols[i][cols[i].length - 1];
            if (canFound(t)) {
              founds[foundationIndex(t)].push(cols[i].pop());
              moves++; moved = true; did = true; break;
            }
          }
        }
        if (!moved) { break; }
      }
      if (did) { SFX.play('place'); sel = null; render(); checkWin(); }
      else { SFX.play('reject'); feed = T('fc_auto_none'); render(); }
    }

    function checkWin() {
      var total = 0, i;
      for (i = 0; i < 4; i++) { total += founds[i].length; }
      if (total === 52) {
        over = true;
        SFX.play('win');
        render();
        api.finish({ outcome: 'win', title: T('fc_win'), sub: T('fc_moves') + ' ' + moves });
      }
    }

    root.querySelector('#fcundo').onclick = function () {
      if (!hist.length) { SFX.play('reject'); return; }
      restore(hist.pop());
      SFX.play('tap');
      feed = T('fc_undone');
      render();
    };
    root.querySelector('#fcauto').onclick = autoPlay;

    deal();
    render();
  }
};
