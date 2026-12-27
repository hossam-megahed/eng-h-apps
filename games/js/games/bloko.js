/* Blocks: fit your 21 pieces, corner to corner, never edge to edge. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bloko = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    var N = 14;
    var START = [{ r: 0, c: 0 }, { r: 13, c: 13 }];   /* one corner each */
    var ART = [
      ['X'],
      ['XX'],
      ['XXX'],
      ['X./XX'],
      ['XXXX'],
      ['XX/XX'],
      ['XXX/.X.'],
      ['X./X./XX'],
      ['.XX/XX.'],
      ['.XX/XX./.X.'],
      ['XXXXX'],
      ['X./X./X./XX'],
      ['XX/XX/X.'],
      ['.X/.X/XX/X.'],
      ['XXX/.X./.X.'],
      ['X.X/XXX'],
      ['X../X../XXX'],
      ['X../XX./.XX'],
      ['.X./XXX/.X.'],
      ['.X/XX/.X/.X'],
      ['XX./.X./.XX']
    ];
    var SHAPES = [], ORI = [];       /* ORI[i] = list of orientations, each an array of [r,c] */
    var B = [], used = [[], []], turn = 1, over = false, passCount = 0;
    var sel = -1, oriIdx = 0, ghost = null, aiTimer = null;

    function parse(art) {
      var rows = typeof art === 'string' ? art.split('/') : art;
      var out = [], r, c;
      for (r = 0; r < rows.length; r++) {
        for (c = 0; c < rows[r].length; c++) {
          if (rows[r].charAt(c) === 'X') { out.push([r, c]); }
        }
      }
      return out;
    }
    function norm(cells) {
      var mr = 99, mc = 99, i, out = [];
      for (i = 0; i < cells.length; i++) {
        if (cells[i][0] < mr) { mr = cells[i][0]; }
        if (cells[i][1] < mc) { mc = cells[i][1]; }
      }
      for (i = 0; i < cells.length; i++) { out.push([cells[i][0] - mr, cells[i][1] - mc]); }
      out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      return out;
    }
    function key(cells) {
      var s = [], i;
      for (i = 0; i < cells.length; i++) { s.push(cells[i][0] + ',' + cells[i][1]); }
      return s.join(';');
    }
    function rot(cells) { var i, o = []; for (i = 0; i < cells.length; i++) { o.push([cells[i][1], -cells[i][0]]); } return norm(o); }
    function flip(cells) { var i, o = []; for (i = 0; i < cells.length; i++) { o.push([cells[i][0], -cells[i][1]]); } return norm(o); }
    function orientations(base) {
      var seen = {}, out = [], cur = norm(base), k, i, f;
      for (k = 0; k < 2; k++) {
        for (i = 0; i < 4; i++) {
          var kk = key(cur);
          if (!seen[kk]) { seen[kk] = 1; out.push(cur); }
          cur = rot(cur);
        }
        cur = flip(base);
      }
      return out;
    }
    function buildShapes() {
      var i;
      for (i = 0; i < ART.length; i++) {
        SHAPES.push(parse(ART[i][0]));
        ORI.push(orientations(parse(ART[i][0])));
      }
    }

    function idx(r, c) { return r * N + c; }

    function reset() {
      var i;
      B = [];
      for (i = 0; i < N * N; i++) { B.push(0); }
      used = [[], []];
      turn = 1; over = false; passCount = 0; sel = -1; oriIdx = 0; ghost = null;
      render();
      status();
    }

    function cellsAt(p, cells, r0, c0) {
      var out = [], i;
      for (i = 0; i < cells.length; i++) { out.push([r0 + cells[i][0], c0 + cells[i][1]]); }
      return out;
    }

    function fits(p, cells, r0, c0) {
      var abs = cellsAt(p, cells, r0, c0), i, r, c;
      for (i = 0; i < abs.length; i++) {
        r = abs[i][0]; c = abs[i][1];
        if (r < 0 || r >= N || c < 0 || c >= N) { return false; }
        if (B[idx(r, c)] !== 0) { return false; }
      }
      if (!used[p - 1].length) {
        var st = START[p - 1], hit = false;
        for (i = 0; i < abs.length; i++) {
          if (abs[i][0] === st.r && abs[i][1] === st.c) { hit = true; }
        }
        return hit;
      }
      var corner = false;
      for (i = 0; i < abs.length; i++) {
        r = abs[i][0]; c = abs[i][1];
        var nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
        var k;
        for (k = 0; k < 4; k++) {
          var rr = nb[k][0], cc = nb[k][1];
          if (rr >= 0 && rr < N && cc >= 0 && cc < N && B[idx(rr, cc)] === p) { return false; }
        }
        var dg = [[r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]];
        for (k = 0; k < 4; k++) {
          var r2 = dg[k][0], c2 = dg[k][1];
          if (r2 >= 0 && r2 < N && c2 >= 0 && c2 < N && B[idx(r2, c2)] === p) { corner = true; }
        }
      }
      return corner;
    }

    function anyMove(p) {
      var i, o, r, c;
      for (i = 0; i < SHAPES.length; i++) {
        if (used[p - 1].indexOf(i) >= 0) { continue; }
        for (o = 0; o < ORI[i].length; o++) {
          var cells = ORI[i][o];
          for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
              if (fits(p, cells, r, c)) { return true; }
            }
          }
        }
      }
      return false;
    }

    function score(p) {
      var i, n = 0;
      for (i = 0; i < N * N; i++) { if (B[i] === p) { n++; } }
      return n;
    }

    function render() {
      var r, c, html = '<div class="bk-wrap">';
      var gset = {};
      if (sel >= 0 && ghost) {
        var gc = cellsAt(1, ORI[sel][oriIdx], ghost.r, ghost.c), gi;
        for (gi = 0; gi < gc.length; gi++) {
          if (gc[gi][0] >= 0 && gc[gi][0] < N && gc[gi][1] >= 0 && gc[gi][1] < N) {
            if (B[idx(gc[gi][0], gc[gi][1])] !== 0) { continue; }
            gset[gc[gi][0] + ',' + gc[gi][1]] = ghost.ok ? 1 : 2;
          }
        }
      }
      html += '<div class="bk-grid" id="bkGrid">';
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          var v = B[idx(r, c)], cls = 'bk-cell';
          if (v === 1) { cls += ' bk-p1'; } else if (v === 2) { cls += ' bk-p2'; }
          if ((r === START[0].r && c === START[0].c) || (r === START[1].r && c === START[1].c)) { cls += ' bk-start'; }
          if (gset[r + ',' + c]) { cls += (gset[r + ',' + c] === 1 ? ' bk-ghost' : ' bk-bad'); }
          html += '<button type="button" class="' + cls + '" data-r="' + r + '" data-c="' + c + '"></button>';
        }
      }
      html += '</div>';
      html += '<div class="bk-bottom"><div class="bk-ctrl">' +
        '<button type="button" class="btn btn-ghost bk-btn" id="bkRot">' + UI.t('bk_rotate') + '</button>' +
        '<button type="button" class="btn btn-ghost bk-btn" id="bkFlip">' + UI.t('bk_flip') + '</button>' +
        '</div><div class="bk-tray" id="bkTray">';
      var i;
      for (i = 0; i < SHAPES.length; i++) {
        var mine = used[0].indexOf(i) >= 0;
        html += '<button type="button" class="bk-piece' + (mine ? ' bk-gone' : '') + (sel === i ? ' bk-sel' : '') + '" data-p="' + i + '">' +
          '<span class="bk-shape" style="grid-template-columns:repeat(' + wOf(SHAPES[i]) + ',7px);grid-template-rows:repeat(' + hOf(SHAPES[i]) + ',7px)">' +
          dots(SHAPES[i]) + '</span></button>';
      }
      html += '</div></div>';
      html += '</div>';
      root.innerHTML = html;
      var g = root.querySelector('#bkGrid');
      g.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== g && !el.getAttribute('data-r')) { el = el.parentNode; }
        if (!el || el === g) { return; }
        place(parseInt(el.getAttribute('data-r'), 10), parseInt(el.getAttribute('data-c'), 10));
      };
      var tr = root.querySelector('#bkTray');
      tr.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== tr && !el.getAttribute('data-p')) { el = el.parentNode; }
        if (!el || el === tr) { return; }
        var p = parseInt(el.getAttribute('data-p'), 10);
        if (used[0].indexOf(p) >= 0) { return; }
        sel = p; oriIdx = 0; ghost = null; UI.beep('tap'); render();
      };
      root.querySelector('#bkRot').onclick = function () { if (sel >= 0) { oriIdx = (oriIdx + 1) % ORI[sel].length; ghost = null; UI.beep('tap'); render(); } };
      root.querySelector('#bkFlip').onclick = function () { if (sel >= 0) { oriIdx = (oriIdx + 2) % ORI[sel].length; ghost = null; UI.beep('tap'); render(); } };
    }

    function wOf(cells) { var i, m = 0; for (i = 0; i < cells.length; i++) { if (cells[i][1] > m) { m = cells[i][1]; } } return m + 1; }
    function hOf(cells) { var i, m = 0; for (i = 0; i < cells.length; i++) { if (cells[i][0] > m) { m = cells[i][0]; } } return m + 1; }
    function dots(cells) {
      var w = wOf(cells), h = hOf(cells), set = {}, i, out = '', r, c;
      for (i = 0; i < cells.length; i++) { set[cells[i][0] + ',' + cells[i][1]] = 1; }
      for (r = 0; r < h; r++) {
        for (c = 0; c < w; c++) {
          out += '<span class="bk-d' + (set[r + ',' + c] ? ' bk-on' : '') + '"></span>';
        }
      }
      return out;
    }

    function status() {
      if (over) { return; }
      var left = SHAPES.length - used[0].length;
      var who = turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      var sc = twoP ? UI.t('res_p1') + ' ' + score(1) + '  ·  ' + UI.t('res_p2') + ' ' + score(2)
                    : UI.t('bk_sq_you') + ' ' + score(1) + '  ·  ' + UI.t('bk_sq_foe') + ' ' + score(2);
      api.status(sc + '  ·  ' + who + '  ·  ' + UI.t('bk_left') + ' ' + left);
    }

    function place(r, c) {
      if (over || turn !== 1 || sel < 0) { return; }
      var cells = ORI[sel][oriIdx];
      if (!fits(1, cells, r, c)) { ghost = { r: r, c: c, ok: false }; UI.beep('tap'); render(); return; }
      if (!ghost || ghost.r !== r || ghost.c !== c || !ghost.ok) {
        ghost = { r: r, c: c, ok: true };
        UI.beep('tap');
        render();
        return;
      }
      commit(1, sel, cells, r, c);
      UI.beep('score');
      UI.vibrate(12);
      sel = -1; oriIdx = 0; ghost = null;
      turn = 2;
      render(); status();
      if (!twoP) { aiTimer = window.setTimeout(aiPlay, 480); }
    }

    function commit(p, piece, cells, r0, c0) {
      var abs = cellsAt(p, cells, r0, c0), i;
      for (i = 0; i < abs.length; i++) { B[idx(abs[i][0], abs[i][1])] = p; }
      used[p - 1].push(piece);
      passCount = 0;
    }

    function endTurn(p) {
      if (!anyMove(1) && !anyMove(2)) { finish(); return; }
      if (!anyMove(p === 1 ? 2 : 1)) {
        turn = p;                      /* opponent cannot move, so this player goes again */
        passCount++;
        if (passCount > 3) { finish(); return; }
        status();
        if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 420); }
        return;
      }
      turn = p === 1 ? 2 : 1;
      status();
      if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 420); }
    }

    function finish() {
      over = true;
      var a = score(1), b = score(2);
      var win = a > b, draw = a === b;
      var title = draw ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + a + ' - ' + b, draw ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: draw ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: a + ' - ' + b });
    }

    function bestMove(p) {
      var best = null, bestV = -1e9, i, o, r, c;
      for (i = 0; i < SHAPES.length; i++) {
        if (used[p - 1].indexOf(i) >= 0) { continue; }
        for (o = 0; o < ORI[i].length; o++) {
          var cells = ORI[i][o];
          for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
              if (!fits(p, cells, r, c)) { continue; }
              var v = cells.length * 2 + cornerCount(p, cells, r, c) * 1.5 - (diff === 'hard' ? edgeCount(cells, r, c) : 0);
              if (diff === 'easy') { v = cells.length + Math.random() * 14; }
              else if (diff === 'medium') { v += Math.random() * 4; }
              if (v > bestV) { bestV = v; best = { piece: i, o: o, r: r, c: c, cells: cells }; }
            }
          }
        }
      }
      return best;
    }
    function cornerCount(p, cells, r0, c0) {
      var abs = cellsAt(p, cells, r0, c0), n = 0, i, k;
      for (i = 0; i < abs.length; i++) {
        var r = abs[i][0], c = abs[i][1];
        var dg = [[r - 1, c - 1], [r - 1, c + 1], [r + 1, c - 1], [r + 1, c + 1]];
        for (k = 0; k < 4; k++) {
          var r2 = dg[k][0], c2 = dg[k][1];
          if (r2 >= 0 && r2 < N && c2 >= 0 && c2 < N && B[idx(r2, c2)] === 0) { n++; }
        }
      }
      return n;
    }
    function edgeCount(cells, r0, c0) {
      var i, n = 0;
      for (i = 0; i < cells.length; i++) {
        var r = r0 + cells[i][0], c = c0 + cells[i][1];
        if (r === 0 || r === N - 1 || c === 0 || c === N - 1) { n++; }
      }
      return n;
    }

    function aiPlay() {
      if (over || turn !== 2 || twoP) { return; }
      var mv = bestMove(2);
      if (!mv) { endTurn(2); return; }
      commit(2, mv.piece, mv.cells, mv.r, mv.c);
      UI.beep('tap');
      render(); status();
      endTurn(2);
    }

    function connected(cells) {
      var seen = {}, stack = [0], i, k, n = 1;
      var set = {};
      for (i = 0; i < cells.length; i++) { set[cells[i][0] + ',' + cells[i][1]] = i; }
      seen[0] = 1;
      while (stack.length) {
        var cur = cells[stack.pop()];
        var nb = [[cur[0] - 1, cur[1]], [cur[0] + 1, cur[1]], [cur[0], cur[1] - 1], [cur[0], cur[1] + 1]];
        for (k = 0; k < 4; k++) {
          var j = set[nb[k][0] + ',' + nb[k][1]];
          if (j !== undefined && !seen[j]) { seen[j] = 1; n++; stack.push(j); }
        }
      }
      return n === cells.length;
    }
    window.__bk2Oris = function (i) { return JSON.stringify({art: ART[i], shape: SHAPES[i], ori: ORI[i]}); };
    window.__bk2Check = function () {
      var bad = [], i, o;
      for (i = 0; i < ORI.length; i++) {
        for (o = 0; o < ORI[i].length; o++) {
          if (ORI[i][o].length !== SHAPES[i].length) { bad.push(i + ':' + o + ' size'); }
          if (!connected(ORI[i][o])) { bad.push(i + ':' + o + ' split'); }
        }
      }
      return bad;
    };
    window.__bk2Auto = function () {
      if (over || turn !== 1) { return false; }
      var i, o, r, c;
      for (i = 0; i < SHAPES.length; i++) {
        if (used[0].indexOf(i) >= 0) { continue; }
        for (o = 0; o < ORI[i].length; o++) {
          for (r = 0; r < N; r++) {
            for (c = 0; c < N; c++) {
              if (fits(1, ORI[i][o], r, c)) {
                commit(1, i, ORI[i][o], r, c);
                render(); status();
                turn = 2;
                if (!twoP) { aiTimer = window.setTimeout(aiPlay, 60); }
                return true;
              }
            }
          }
        }
      }
      endTurn(1);
      return false;
    };
    window.__bk2State = function () { return { me: score(1), foe: score(2), turn: turn, over: over, left: SHAPES.length - used[0].length }; };
    window.__bk2Pick = function (i, o) { sel = i; oriIdx = o || 0; render(); };
    window.__bk2Place = function (r, c) { place(r, c); };
    window.__bk2AI = function () { aiPlay(); };

    buildShapes();
    reset();

    return {
      hint: function () { UI.toast(UI.t('bk_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
