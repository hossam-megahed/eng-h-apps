/* Klondike solitaire: seven columns, four foundations, draw one. Tap to pick up and tap to drop.
   Solo puzzle, no timer pressure. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.solitaire = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♠', '♥', '♦', '♣'];
    var stock = [], waste = [], found = [[], [], [], []], cols = [[], [], [], [], [], [], []];
    var sel = null, moves = 0, over = false, hist = [], msg = '';

    function T(k) { return UI.t(k); }
    function red(c) { return c.s === '♥' || c.s === '♦'; }
    function ri(c) { return RANKS.indexOf(c.r); }

    function deal() {
      var deck = [], i, s, r;
      for (s = 0; s < 4; s++) { for (r = 0; r < 13; r++) { deck.push({ r: RANKS[r], s: SUITS[s], up: false }); } }
      for (i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      stock = []; waste = []; found = [[], [], [], []]; cols = [[], [], [], [], [], [], []];
      for (i = 0; i < 7; i++) {
        for (r = 0; r <= i; r++) {
          var c = deck.pop();
          c.up = (r === i);
          cols[i].push(c);
        }
      }
      stock = deck;
      sel = null; moves = 0; over = false; hist = [];
      msg = T('sl_pick');
    }

    root.innerHTML = '<div class="sl-wrap">' +
      '<div class="sl-top">' +
      '<button type="button" class="sl-stock" id="slstock"><span class="sl-sback"></span><b id="slscount" dir="ltr">0</b></button>' +
      '<div class="sl-waste" id="slwaste"></div>' +
      '<div class="sl-found" id="slfound"></div>' +
      '</div>' +
      '<div class="sl-board" id="slboard"></div>' +
      '<div class="sl-bar"><button type="button" class="sl-undo" id="slundo">' + T('sl_undo') + '</button>' +
      '<button type="button" class="sl-new" id="slnew">' + T('sl_new') + '</button></div>' +
      '</div>';

    var stockEl = root.querySelector('#slstock'), wasteEl = root.querySelector('#slwaste');
    var foundEl = root.querySelector('#slfound'), boardEl = root.querySelector('#slboard');
    var sCountEl = root.querySelector('#slscount');

    function cardHtml(c, cls, sel) {
      if (!c.up) { return '<span class="sl-card sl-back ' + (cls || '') + '"></span>'; }
      return '<span class="sl-card' + (red(c) ? ' sl-red' : '') + (sel ? ' sl-sel' : '') + ' ' + (cls || '') + '">' +
        '<i>' + c.r + '</i><b>' + c.s + '</b></span>';
    }

    function render() {
      var i, j, h;
      sCountEl.innerHTML = String(stock.length);
      h = '';
      if (waste.length) {
        var w = waste[waste.length - 1];
        h = cardHtml(w, 'sl-wtop', sel && sel.src === 'waste');
      } else {
        h = '';
      }
      wasteEl.innerHTML = h;
      h = '';
      for (i = 0; i < 4; i++) {
        var top = found[i].length ? found[i][found[i].length - 1] : null;
        h += '<span class="sl-fslot">' + (top ? cardHtml(top, 'sl-ftop', sel && sel.src === 'found' && sel.i === i)
          : '<span class="sl-fmark">' + SUITS[i] + '</span>') + '</span>';
      }
      foundEl.innerHTML = h;

      h = '';
      for (i = 0; i < 7; i++) {
        var col = cols[i], down = 0, up = 0, k;
        for (k = 0; k < col.length; k++) { if (col[k].up) { up++; } else { down++; } }
        var height = down * 9 + Math.max(0, up - 1) * 20 + 58;
        h += '<div class="sl-col" data-col="' + i + '" style="height:' + height + 'px">';
        var top = 0;
        for (k = 0; k < col.length; k++) {
          var isSel = sel && sel.src === 'col' && sel.i === i && k >= sel.k;
          h += '<span class="sl-abs" style="top:' + top + 'px">' + cardHtml(col[k], 'sl-tcard', isSel) + '</span>';
          top += col[k].up ? 20 : 9;
        }
        h += '</div>';
      }
      boardEl.innerHTML = h;

      if (!over) {
        var done = found[0].length + found[1].length + found[2].length + found[3].length;
        api.status(T('sl_found') + ' ' + done + '/52  ·  ' + T('sl_moves') + ' ' + moves);
      }
    }

    function snapshot() {
      var copy = JSON.stringify({ s: stock, w: waste, f: found, c: cols });
      hist.push(copy);
      if (hist.length > 40) { hist.shift(); }
    }

    function restore() {
      if (!hist.length) { SFX.play('reject'); return; }
      var st = JSON.parse(hist.pop());
      stock = st.s; waste = st.w; found = st.f; cols = st.c;
      sel = null; msg = T('sl_pick');
      SFX.play('tap');
      render();
    }

    function flipTops() {
      var i;
      for (i = 0; i < 7; i++) {
        var col = cols[i];
        if (col.length && !col[col.length - 1].up) { col[col.length - 1].up = true; }
      }
    }

    function canTableau(card, colIdx) {
      var col = cols[colIdx];
      if (!col.length) { return card.r === 'K'; }
      var top = col[col.length - 1];
      if (!top.up) { return false; }
      return red(top) !== red(card) && ri(card) === ri(top) - 1;
    }
    function canFound(card, fIdx) {
      var f = found[fIdx];
      if (!f.length) { return card.r === 'A'; }
      var top = f[f.length - 1];
      return top.s === card.s && ri(card) === ri(top) + 1;
    }

    function takeSelected() {
      if (!sel) { return null; }
      if (sel.src === 'waste') {
        return { cards: [waste[waste.length - 1]], from: 'waste' };
      }
      if (sel.src === 'found') {
        var f = found[sel.i];
        return { cards: [f[f.length - 1]], from: 'found', i: sel.i };
      }
      if (sel.src === 'col') {
        return { cards: cols[sel.i].slice(sel.k), from: 'col', i: sel.i, k: sel.k };
      }
      return null;
    }

    function removeTaken(t) {
      if (t.from === 'waste') { waste.pop(); }
      else if (t.from === 'found') { found[t.i].pop(); }
      else { cols[t.i].length = t.k; }
    }

    function tryDrop(target) {
      var t = takeSelected();
      if (!t || !t.cards.length) { return false; }
      var card = t.cards[0];
      if (target.kind === 'found') {
        if (t.cards.length !== 1 || !canFound(card, target.i)) { SFX.play('reject'); return false; }
        snapshot();
        removeTaken(t);
        found[target.i].push(card);
        moves++; sel = null; SFX.play('place');
        flipTops(); render(); checkWin();
        return true;
      }
      if (target.kind === 'col') {
        if (!canTableau(card, target.i)) { SFX.play('reject'); return false; }
        if (t.from === 'col' && t.i === target.i) { sel = null; render(); return false; }
        snapshot();
        removeTaken(t);
        var k;
        for (k = 0; k < t.cards.length; k++) { cols[target.i].push(t.cards[k]); }
        moves++; sel = null; SFX.play('place');
        flipTops(); render(); checkWin();
        return true;
      }
      return false;
    }

    function checkWin() {
      var total = found[0].length + found[1].length + found[2].length + found[3].length;
      if (total === 52 && !over) {
        over = true;
        SFX.play('win');
        api.finish({ outcome: 'win', title: T('sl_won'), sub: T('sl_moves') + ' ' + moves });
      }
    }

    function onBoardClick(ev) {
      var el = ev.target;
      if (over) { return; }
      var colEl = null, node = el;
      while (node && node !== boardEl) {
        if (node.getAttribute && node.getAttribute('data-col') !== null && node.getAttribute('data-col') !== undefined) { colEl = node; break; }
        node = node.parentNode;
      }
      if (!colEl) { return; }
      var ci = parseInt(colEl.getAttribute('data-col'), 10);
      /* which card inside the column was tapped */
      var abs = null, n2 = el;
      while (n2 && n2 !== colEl) {
        if (n2.className && String(n2.className).indexOf('sl-abs') >= 0) { abs = n2; break; }
        n2 = n2.parentNode;
      }
      var kIdx = -1;
      if (abs) {
        var kids = colEl.querySelectorAll('.sl-abs'), z;
        for (z = 0; z < kids.length; z++) { if (kids[z] === abs) { kIdx = z; break; } }
      }
      if (kIdx < 0) {
        if (sel) { tryDrop({ kind: 'col', i: ci }); }
        return;
      }
      var card = cols[ci][kIdx];
      if (!card.up) {
        if (sel) { tryDrop({ kind: 'col', i: ci }); }
        return;
      }
      if (sel) {
        var t = takeSelected();
        if (t && t.from === 'col' && t.i === ci) { sel = null; render(); return; }
        if (tryDrop({ kind: 'col', i: ci })) { return; }
      }
      sel = { src: 'col', i: ci, k: kIdx };
      SFX.play('tap');
      render();
    }

    boardEl.addEventListener('click', onBoardClick, false);

    wasteEl.addEventListener('click', function () {
      if (over) { return; }
      if (!waste.length) { return; }
      if (sel && sel.src === 'waste') { sel = null; render(); return; }
      sel = { src: 'waste' };
      SFX.play('tap');
      render();
    }, false);

    foundEl.addEventListener('click', function (ev) {
      if (over) { return; }
      var el = ev.target, slot = null, n = el;
      while (n && n !== foundEl) {
        if (n.className && String(n.className).indexOf('sl-fslot') >= 0) { slot = n; break; }
        n = n.parentNode;
      }
      if (!slot) { return; }
      var kids = foundEl.querySelectorAll('.sl-fslot'), z, fi = -1;
      for (z = 0; z < kids.length; z++) { if (kids[z] === slot) { fi = z; break; } }
      if (fi < 0) { return; }
      if (sel) {
        if (sel.src === 'found' && sel.i === fi) { sel = null; render(); return; }
        tryDrop({ kind: 'found', i: fi });
        return;
      }
      if (found[fi].length) { sel = { src: 'found', i: fi }; SFX.play('tap'); render(); }
    }, false);

    stockEl.addEventListener('click', function () {
      if (over) { return; }
      if (!stock.length && !waste.length) { SFX.play('reject'); return; }
      if (stock.length) {
        var c = stock.pop();
        c.up = true;
        waste.push(c);
        SFX.play('flip');
      } else {
        var i;
        for (i = waste.length - 1; i >= 0; i--) {
          var w = waste[i];
          w.up = false;
          stock.push(w);
        }
        waste = [];
        SFX.play('flip');
      }
      sel = null;
      render();
    }, false);

    root.querySelector('#slundo').onclick = function () { if (!over) { restore(); } };
    root.querySelector('#slnew').onclick = function () { if (!over) { deal(); SFX.play('tap'); render(); } };

    window.__slForce = function (spec) {
      /* test helper: set a known layout */
      function mk(str) {
        var out = [], i;
        for (i = 0; i < str.length; i += 2) {
          out.push({ r: RANKS[parseInt(str.charAt(i), 10)], s: SUITS[parseInt(str.charAt(i + 1), 10)], up: true });
        }
        return out;
      }
      stock = []; waste = []; found = [[], [], [], []]; cols = [[], [], [], [], [], [], []];
      var k;
      for (k = 0; k < 7; k++) { cols[k] = mk(spec.cols[k] || ''); }
      waste = mk(spec.waste || '');
      sel = null; moves = 0; over = false; hist = [];
      render();
      return window.__slState();
    };
    window.__slState = function () {
      return { stock: stock.length, waste: waste.length, found: [found[0].length, found[1].length, found[2].length, found[3].length],
        cols: cols.map(function (c) { return c.length; }), moves: moves, over: over };
    };
    window.__slAuto = function () {
      /* send every playable card to its foundation, for testing the win path */
      var changed = true, guard = 0;
      while (changed && guard++ < 200) {
        changed = false;
        var i;
        if (waste.length) {
          var w = waste[waste.length - 1], f;
          for (f = 0; f < 4; f++) { if (canFound(w, f)) { found[f].push(waste.pop()); changed = true; break; } }
        }
        for (i = 0; i < 7; i++) {
          var col = cols[i];
          if (!col.length) { continue; }
          var t = col[col.length - 1], g;
          for (g = 0; g < 4; g++) { if (canFound(t, g)) { found[g].push(col.pop()); changed = true; break; } }
          if (col.length && !col[col.length - 1].up) { col[col.length - 1].up = true; }
        }
        if (changed) { moves++; }
      }
      render();
      checkWin();
      return window.__slState();
    };

    deal();
    render();
    return { destroy: function () { } };
  }
};
