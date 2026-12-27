/* Nine Men's Morris (سيجة): 24 points, 9 men each, mills, moving and flying. ES5 only.
   Rules: three phases (place, move, fly), a mill removes an enemy man, a man inside a mill
   is safe unless every enemy man is inside a mill. Own code, own SVG board. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.morris = {
  start: function (root, opts, api) {
    /* point index -> grid position on a 0..6 lattice, three rings joined by four spokes */
    var PTS = [
      [0, 0], [3, 0], [6, 0], [6, 3], [6, 6], [3, 6], [0, 6], [0, 3],
      [1, 1], [3, 1], [5, 1], [5, 3], [5, 5], [3, 5], [1, 5], [1, 3],
      [2, 2], [3, 2], [4, 2], [4, 3], [4, 4], [3, 4], [2, 4], [2, 3]
    ];
    var ADJ = [
      [1, 7], [0, 2, 9], [1, 3], [2, 4, 11], [3, 5], [4, 6, 13], [5, 7], [6, 0, 15],
      [9, 15], [8, 10, 1], [9, 11], [10, 12, 3], [11, 13], [12, 14, 5], [13, 15], [14, 8, 7],
      [17, 23], [16, 18, 9], [17, 19], [18, 20, 11], [19, 21], [20, 22, 13], [21, 23], [22, 16, 15]
    ];
    var MILLS = [
      [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
      [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
      [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
      [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23]
    ];
    var PMILL = [];
    (function () {
      var i, j;
      for (i = 0; i < 24; i++) { PMILL.push([]); }
      for (i = 0; i < MILLS.length; i++) {
        for (j = 0; j < 3; j++) { PMILL[MILLS[i][j]].push(i); }
      }
    })();

    var two = !!(opts && opts.mode === 'two');
    var diff = (opts && opts.diff) || 'medium';

    var board = [], hand = [9, 9];
    var turn = 0, sel = -1, capPhase = false, over = false, busy = false;
    var lastTo = -1, lastFrom = -1, hintTo = -1, feed = '', dead = false;
    var quiet = 0;                 /* plies since the last capture, for the draw rule */
    var moves = 0;

    function isAr() { return (Store.get().lang || 'ar') === 'ar'; }
    function T(k) { return UI.t(k); }
    function pname(i) {
      if (i === 0) { return T('mo_you'); }
      return two ? T('mo_p2') : T('mo_rival');
    }
    function xy(p) {
      return { x: 10 + PTS[p][0] * (80 / 6), y: 10 + PTS[p][1] * (80 / 6) };
    }

    /* ---------- rules engine ---------- */
    function countOf(b, who) {
      var i, n = 0;
      for (i = 0; i < 24; i++) { if (b[i] === who) { n++; } }
      return n;
    }
    function inMillSet(b, who) {
      var set = {}, i, m;
      for (i = 0; i < MILLS.length; i++) {
        m = MILLS[i];
        if (b[m[0]] === who && b[m[1]] === who && b[m[2]] === who) {
          set[m[0]] = 1; set[m[1]] = 1; set[m[2]] = 1;
        }
      }
      return set;
    }
    function millCount(b, who) {
      var i, m, n = 0;
      for (i = 0; i < MILLS.length; i++) {
        m = MILLS[i];
        if (b[m[0]] === who && b[m[1]] === who && b[m[2]] === who) { n++; }
      }
      return n;
    }
    function threatCount(b, who) {
      var i, m, n = 0, mine, empty;
      for (i = 0; i < MILLS.length; i++) {
        m = MILLS[i];
        mine = 0; empty = 0;
        if (b[m[0]] === who) { mine++; } else if (b[m[0]] < 0) { empty++; }
        if (b[m[1]] === who) { mine++; } else if (b[m[1]] < 0) { empty++; }
        if (b[m[2]] === who) { mine++; } else if (b[m[2]] < 0) { empty++; }
        if (mine === 2 && empty === 1) { n++; }
      }
      return n;
    }
    function makesMill(b, p, who) {
      var list = PMILL[p], i, m;
      for (i = 0; i < list.length; i++) {
        m = MILLS[list[i]];
        if (b[m[0]] === who && b[m[1]] === who && b[m[2]] === who) { return true; }
      }
      return false;
    }
    function capturable(b, opp) {
      var safe = inMillSet(b, opp), out = [], i;
      for (i = 0; i < 24; i++) { if (b[i] === opp && !safe[i]) { out.push(i); } }
      if (!out.length) {
        for (i = 0; i < 24; i++) { if (b[i] === opp) { out.push(i); } }
      }
      return out;
    }
    function empties(b) {
      var out = [], i;
      for (i = 0; i < 24; i++) { if (b[i] < 0) { out.push(i); } }
      return out;
    }
    function mobility(b, who) {
      var n = 0, i, j, list;
      if (countOf(b, who) === 3) { return empties(b).length; }
      for (i = 0; i < 24; i++) {
        if (b[i] !== who) { continue; }
        list = ADJ[i];
        for (j = 0; j < list.length; j++) { if (b[list[j]] < 0) { n++; } }
      }
      return n;
    }

    /* every legal move, each one already carrying the board it produces */
    function genMoves(b, h, who) {
      var out = [], i, j, k, b2, b3, caps, dests, d, fly;
      if (h[who] > 0) {
        for (i = 0; i < 24; i++) {
          if (b[i] >= 0) { continue; }
          b2 = b.slice(); b2[i] = who;
          if (makesMill(b2, i, who)) {
            caps = capturable(b2, 1 - who);
            for (k = 0; k < caps.length; k++) {
              b3 = b2.slice(); b3[caps[k]] = -1;
              out.push({ from: -1, to: i, cap: caps[k], b: b3 });
            }
            if (!caps.length) { out.push({ from: -1, to: i, cap: -1, b: b2 }); }
          } else {
            out.push({ from: -1, to: i, cap: -1, b: b2 });
          }
        }
        return out;
      }
      fly = countOf(b, who) === 3;
      for (i = 0; i < 24; i++) {
        if (b[i] !== who) { continue; }
        dests = fly ? empties(b) : ADJ[i];
        for (j = 0; j < dests.length; j++) {
          d = dests[j];
          if (b[d] >= 0) { continue; }
          b2 = b.slice(); b2[i] = -1; b2[d] = who;
          if (makesMill(b2, d, who)) {
            caps = capturable(b2, 1 - who);
            for (k = 0; k < caps.length; k++) {
              b3 = b2.slice(); b3[caps[k]] = -1;
              out.push({ from: i, to: d, cap: caps[k], b: b3 });
            }
            if (!caps.length) { out.push({ from: i, to: d, cap: -1, b: b2 }); }
          } else {
            out.push({ from: i, to: d, cap: -1, b: b2 });
          }
        }
      }
      return out;
    }

    /* ---------- search ---------- */
    var t0 = 0, tcap = 700;
    function evalBoard(b, h, who) {
      var me = who, op = 1 - who;
      var mine = countOf(b, me) + h[me], theirs = countOf(b, op) + h[op];
      var s = (mine - theirs) * 100;
      s += (millCount(b, me) - millCount(b, op)) * 45;
      s += (threatCount(b, me) - threatCount(b, op)) * 9;
      if (h[0] === 0 && h[1] === 0) { s += (mobility(b, me) - mobility(b, op)) * 4; }
      return s;
    }
    function nega(b, h, who, depth, alpha, beta) {
      if (new Date().getTime() - t0 > tcap) { return evalBoard(b, h, who); }
      var p0 = countOf(b, 0) + h[0], p1 = countOf(b, 1) + h[1];
      if (p0 < 3) { return who === 0 ? 90000 : -90000; }
      if (p1 < 3) { return who === 1 ? 90000 : -90000; }
      if (depth <= 0) { return evalBoard(b, h, who); }
      var list = genMoves(b, h, who), i, h2, v, best = -999999;
      if (!list.length) { return -90000; }
      for (i = 0; i < list.length; i++) {
        h2 = [h[0], h[1]];
        if (list[i].from < 0) { h2[who] -= 1; }
        v = -nega(list[i].b, h2, 1 - who, depth - 1, -beta, -alpha);
        if (v > best) { best = v; }
        if (best > alpha) { alpha = best; }
        if (alpha >= beta) { break; }
      }
      return best;
    }
    function pickAi(who) {
      var list = genMoves(board, hand, who), i, h2, v;
      if (!list.length) { return null; }
      if (diff === 'easy' && Math.random() < 0.35) {
        return list[Math.floor(Math.random() * list.length)];
      }
      var depth = diff === 'hard' ? 4 : (diff === 'medium' ? 2 : 1);
      tcap = diff === 'hard' ? 1200 : (diff === 'medium' ? 700 : 300);
      t0 = new Date().getTime();
      var bestV = -999999, best = [];
      for (i = 0; i < list.length; i++) {
        h2 = [hand[0], hand[1]];
        if (list[i].from < 0) { h2[who] -= 1; }
        v = depth <= 1 ? evalBoard(list[i].b, h2, who) : -nega(list[i].b, h2, 1 - who, depth - 1, -999999, 999999);
        /* the weaker levels should still take a mill when one is offered */
        if (list[i].cap >= 0) { v += 60; }
        if (v > bestV) { bestV = v; best = [list[i]]; }
        else if (v === bestV) { best.push(list[i]); }
      }
      return best[Math.floor(Math.random() * best.length)];
    }

    /* ---------- screen ---------- */
    var linePts = (function () {
      var d = '', k;
      function seg(a, b) {
        var A = xy(a), B = xy(b);
        return 'M' + A.x.toFixed(2) + ' ' + A.y.toFixed(2) + 'L' + B.x.toFixed(2) + ' ' + B.y.toFixed(2);
      }
      for (k = 0; k < 3; k++) {
        var i2;
        var c = [];
        for (i2 = 0; i2 < 8; i2++) { c.push(k * 8 + i2); }
        for (i2 = 0; i2 < 8; i2++) { d += seg(c[i2], c[(i2 + 1) % 8]); }
      }
      d += seg(1, 9) + seg(9, 17) + seg(3, 11) + seg(11, 19) +
        seg(5, 13) + seg(13, 21) + seg(7, 15) + seg(15, 23);
      return d;
    })();

    function boardSvg() {
      var s = '<svg class="mo-board" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<path class="mo-line" d="' + linePts + '"/>';
      var i, p;
      for (i = 0; i < 24; i++) {
        p = xy(i);
        s += '<g class="mo-pt" data-p="' + i + '">' +
          '<circle class="mo-hit" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="6.6"/>' +
          '<circle class="mo-node" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="1.5"/>' +
          '<circle class="mo-ring" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="6.1"/>' +
          '<circle class="mo-capr" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="6.1"/>' +
          '<circle class="mo-dest" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="2.5"/>' +
          '<circle class="mo-piece" cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2) + '" r="4.6"/>' +
          '</g>';
      }
      s += '</svg>';
      return s;
    }

    root.innerHTML = '<div class="mo-wrap">' +
      '<div class="mo-top">' +
      '<span class="mo-chip mo-c0"><span class="mo-dot mo-dot0"></span>' +
      '<span id="moN0"></span><b id="moH0" dir="ltr">9</b><span class="mo-lb" id="moL0"></span></span>' +
      '<span class="mo-chip mo-c1"><span class="mo-dot mo-dot1"></span>' +
      '<span id="moN1"></span><b id="moH1" dir="ltr">9</b><span class="mo-lb" id="moL1"></span></span>' +
      '</div>' +
      boardSvg() +
      '<div class="mo-feed" id="mofeed"></div>' +
      '</div>';

    var svgEl = root.querySelector('.mo-board');
    var feedEl = root.querySelector('#mofeed');
    var groups = [], gi;
    for (gi = 0; gi < 24; gi++) { groups.push(svgEl.querySelector('[data-p="' + gi + '"]')); }

    function reset() {
      var i;
      board = [];
      for (i = 0; i < 24; i++) { board.push(-1); }
      hand = [9, 9];
      turn = 0; sel = -1; capPhase = false; over = false; busy = false;
      lastTo = -1; lastFrom = -1; hintTo = -1; quiet = 0; moves = 0;
      feed = T('mo_begin');
    }

    function destSet() {
      var set = {}, i, j, list, fly, who = turn;
      if (capPhase || over) { return set; }
      if (!two && who === 1) { return set; }
      if (hand[who] > 0) {
        for (i = 0; i < 24; i++) { if (board[i] < 0) { set[i] = 1; } }
        return set;
      }
      if (sel < 0) { return set; }
      fly = countOf(board, who) === 3;
      if (fly) {
        for (i = 0; i < 24; i++) { if (board[i] < 0) { set[i] = 1; } }
        return set;
      }
      list = ADJ[sel];
      for (j = 0; j < list.length; j++) { if (board[list[j]] < 0) { set[list[j]] = 1; } }
      return set;
    }

    function canCapture(p) {
      if (!capPhase) { return false; }
      var caps = capturable(board, 1 - turn), i;
      for (i = 0; i < caps.length; i++) { if (caps[i] === p) { return true; } }
      return false;
    }

    function render() {
      var i, el, cls, v, dset = destSet();
      for (i = 0; i < 24; i++) {
        v = board[i];
        cls = 'mo-pt';
        if (v === 0) { cls += ' mo-occ mo-p0'; }
        else if (v === 1) { cls += ' mo-occ mo-p1'; }
        if (i === sel) { cls += ' mo-sel'; }
        if (i === lastTo) { cls += ' mo-last'; }
        if (i === lastFrom) { cls += ' mo-last'; }
        if (i === hintTo) { cls += ' mo-hint'; }
        if (dset[i] && v < 0) { cls += ' mo-dest'; }
        if (canCapture(i)) { cls += ' mo-cap'; }
        el = groups[i];
        if (el.getAttribute('data-cls') !== cls) {
          el.setAttribute('class', cls);
          el.setAttribute('data-cls', cls);
        }
      }
      var n0 = countOf(board, 0), n1 = countOf(board, 1);
      root.querySelector('#moN0').textContent = pname(0);
      root.querySelector('#moN1').textContent = pname(1);
      root.querySelector('#moH0').textContent = hand[0] > 0 ? hand[0] : n0;
      root.querySelector('#moH1').textContent = hand[1] > 0 ? hand[1] : n1;
      root.querySelector('#moL0').textContent = hand[0] > 0 ? T('mo_hand') : T('mo_on');
      root.querySelector('#moL1').textContent = hand[1] > 0 ? T('mo_hand') : T('mo_on');
      feedEl.textContent = feed;

      var phaseTxt = '';
      if (!over) {
        if (!two && turn === 1) { phaseTxt = T('mo_thinks'); }
        else if (capPhase) { phaseTxt = T('mo_take'); }
        else if (hand[turn] > 0) { phaseTxt = T('mo_put'); }
        else if (countOf(board, turn) === 3) { phaseTxt = T('mo_fly'); }
        else { phaseTxt = sel < 0 ? T('mo_pick') : T('mo_go'); }
      }
      api.status(T('mo_you') + ' ' + n0 + '  ·  ' + pname(1) + ' ' + n1 + (phaseTxt ? '  ·  ' + phaseTxt : ''),
        turn === 1 ? 'status-dim' : '');
    }

    function flash(p, kind) {
      var el = groups[p];
      el.setAttribute('class', el.getAttribute('class') + ' ' + kind);
      window.setTimeout(function () {
        if (dead) { return; }
        var c = el.getAttribute('class') || '';
        el.setAttribute('class', c.replace(' ' + kind, ''));
        el.setAttribute('data-cls', el.getAttribute('class'));
      }, 240);
    }

    function checkEnd() {
      /* a player only loses on numbers once every man is out of the hand */
      var n0 = countOf(board, 0) + hand[0], n1 = countOf(board, 1) + hand[1];
      if (n1 < 3) { finish(0, 'men'); return true; }
      if (n0 < 3) { finish(1, 'men'); return true; }
      if (quiet >= 100) { finish(-1, 'draw'); return true; }
      return false;
    }

    function finish(winner, why) {
      over = true;
      busy = false;
      capPhase = false;
      sel = -1;
      render();
      var title, outcome;
      if (winner === -1) {
        outcome = 'draw';
        title = T('mo_draw');
        SFX.play('tap');
      } else if (winner === 0) {
        outcome = 'win';
        title = T('mo_win');
        SFX.play('win');
      } else {
        outcome = 'lose';
        title = T('mo_lose');
        SFX.play('lose');
      }
      var sub = T('mo_you') + ' ' + countOf(board, 0) + '  ·  ' + pname(1) + ' ' + countOf(board, 1);
      if (why === 'blocked') { sub = winner === 0 ? T('mo_blocked_rival') : T('mo_blocked_you'); }
      if (why === 'men') { sub = winner === 0 ? T('mo_two_left') : T('mo_you_two'); }
      api.finish({ outcome: outcome, title: title, sub: sub });
    }

    function stuck(who) {
      return genMoves(board, hand, who).length === 0;
    }

    function nextTurn(who) {
      if (checkEnd()) { return; }
      turn = 1 - who;
      sel = -1;
      if (stuck(turn)) { finish(1 - turn, 'blocked'); return; }
      if (two) { feed = turn === 0 ? T('mo_turn') : T('mo_turn2'); }
      render();
      if (turn === 1 && !two) {
        busy = true;
        window.setTimeout(aiTurn, 520);
      }
    }

    function applyHuman(p) {
      if (over || busy) { return; }
      var who = turn;
      if (!two && turn !== 0) { return; }
      hintTo = -1;
      if (capPhase) {
        if (!canCapture(p)) { SFX.play('reject'); return; }
        board[p] = -1;
        flash(p, 'mo-out');
        SFX.play('eat');
        capPhase = false;
        quiet = 0;
        moves++;
        feed = T('mo_took') + ' ' + pname(1 - who);
        if (checkEnd()) { return; }
        nextTurn(who);
        return;
      }
      if (hand[who] > 0) {
        if (board[p] >= 0) { SFX.play('reject'); return; }
        board[p] = who;
        hand[who]--;
        lastFrom = -1;
        lastTo = p;
        flash(p, 'mo-in');
        SFX.play('place');
        moves++;
        quiet++;
        if (makesMill(board, p, who)) {
          capPhase = true;
          feed = T('mo_mill');
          SFX.play('score');
          render();
          return;
        }
        nextTurn(who);
        return;
      }
      if (board[p] === who) {
        if (sel === p) { sel = -1; SFX.play('tap'); render(); return; }
        sel = p;
        SFX.play('select');
        feed = T('mo_pickdest');
        render();
        return;
      }
      if (sel < 0) { SFX.play('reject'); return; }
      var legal = false, list = countOf(board, who) === 3 ? empties(board) : ADJ[sel], i;
      for (i = 0; i < list.length; i++) { if (list[i] === p) { legal = true; } }
      if (!legal || board[p] >= 0) { SFX.play('reject'); feed = T('mo_bad'); render(); return; }
      var from = sel;
      board[from] = -1;
      board[p] = who;
      sel = -1;
      lastFrom = from;
      lastTo = p;
      flash(p, 'mo-in');
      SFX.play('move');
      moves++;
      quiet++;
      if (makesMill(board, p, who)) {
        capPhase = true;
        feed = T('mo_mill');
        SFX.play('score');
        render();
        return;
      }
      nextTurn(who);
    }

    function aiTurn() {
      if (dead || over) { return; }
      var mv = pickAi(1);
      if (!mv) { finish(0, 'blocked'); return; }
      var hadMill = mv.cap >= 0;
      if (mv.from >= 0) { board[mv.from] = -1; }
      board[mv.to] = 1;
      if (hand[1] > 0) { hand[1]--; }
      lastFrom = mv.from;
      lastTo = mv.to;
      flash(mv.to, 'mo-in');
      SFX.play(mv.from >= 0 ? 'move' : 'place');
      moves++;
      quiet++;
      if (hadMill) {
        board[mv.cap] = -1;
        quiet = 0;
        flash(mv.cap, 'mo-out');
        SFX.play('eat');
        feed = pname(1) + ' ' + T('mo_made_mill');
      } else {
        feed = pname(1) + ' ' + (mv.from >= 0 ? T('mo_moved') : T('mo_placed'));
      }
      busy = false;
      if (checkEnd()) { return; }
      turn = 0;
      sel = -1;
      if (stuck(0)) { finish(1, 'blocked'); return; }
      render();
    }

    svgEl.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== svgEl && !el.getAttribute('data-p')) { el = el.parentNode; }
      if (!el || el === svgEl) { return; }
      var p = parseInt(el.getAttribute('data-p'), 10);
      if (isNaN(p)) { return; }
      applyHuman(p);
    };

    reset();
    render();
    if (turn === 1 && !two) { busy = true; window.setTimeout(aiTurn, 640); }

    return {
      hint: function () {
        if (over || turn !== 0 || capPhase) { UI.toast(UI.t('hint_used')); return; }
        var list = genMoves(board, hand, 0), i, h2, v, bestV = -999999, best = null;
        t0 = new Date().getTime();
        tcap = 700;
        for (i = 0; i < list.length; i++) {
          h2 = [hand[0], hand[1]];
          if (list[i].from < 0) { h2[0] -= 1; }
          v = -nega(list[i].b, h2, 1, 2, -999999, 999999);
          if (v > bestV) { bestV = v; best = list[i]; }
        }
        if (!best) { UI.toast(UI.t('hint_used')); return; }
        if (best.from >= 0) { sel = best.from; }
        hintTo = best.to;
        feed = T('mo_hintline');
        render();
        UI.toast(UI.t('mo_hintshown'));
      },
      destroy: function () { dead = true; }
    };
  }
};
