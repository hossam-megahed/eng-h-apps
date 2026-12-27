/* Literati: tile bag, rack of seven, build words on the board. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.literati = {
  start: function (root, opts, api) {
    var N = 15;
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { aiTries: 60, aiBias: 0.6 },
      medium: { aiTries: 140, aiBias: 1 },
      hard: { aiTries: 260, aiBias: 1.4 }
    }[diff] || { aiTries: 140, aiBias: 1 };
    var VAL = { a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5, l: 1, m: 3,
      n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4, w: 4, x: 8, y: 4, z: 10 };
    var BAG_COUNTS = 'aaaaaaaaabbccddddeeeeeeeeeeeeffggghhiiiiiiiiijkllllmmnnnnnnooooooooppqrrrrrrssssttttttuuuuvvwwxyyz';
    /* 0 none, 1 double letter, 2 triple letter, 3 double word, 4 triple word */
    var PREM = buildPremiums();

    var board = [], rack = [], bag = '', placed = [], selected = -1, myScore = 0, aiScore = 0;
    var over = false, busy = false, lastWords = '';

    function buildPremiums() {
      var m = [], r, c;
      for (r = 0; r < N; r++) {
        m.push([]);
        for (c = 0; c < N; c++) { m[r].push(0); }
      }
      function set(r, c, v) { if (r >= 0 && r < N && c >= 0 && c < N) { m[r][c] = v; } }
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          var d = Math.abs(7 - r) + Math.abs(7 - c);
          if (d === 0) { set(r, c, 3); }
          else if (d === 7 && (r === 0 || r === 7 || r === 14) && (c === 0 || c === 7 || c === 14)) { set(r, c, 4); }
          else if (d === 14) { set(r, c, 4); }
        }
      }
      var dl = [[0, 3], [0, 11], [2, 6], [2, 8], [3, 0], [3, 7], [3, 14], [6, 2], [6, 6], [6, 8], [6, 12],
        [7, 3], [7, 11], [8, 2], [8, 6], [8, 8], [8, 12], [11, 0], [11, 7], [11, 14], [12, 6], [12, 8], [14, 3], [14, 11]];
      var tl = [[1, 5], [1, 9], [5, 1], [5, 5], [5, 9], [5, 13], [9, 1], [9, 5], [9, 9], [9, 13], [13, 5], [13, 9]];
      var i;
      for (i = 0; i < dl.length; i++) { if (!m[dl[i][0]][dl[i][1]]) { set(dl[i][0], dl[i][1], 1); } }
      for (i = 0; i < tl.length; i++) { if (!m[tl[i][0]][tl[i][1]]) { set(tl[i][0], tl[i][1], 2); } }
      return m;
    }

    function emptyBoard() {
      var b = [], r, c;
      for (r = 0; r < N; r++) { b.push([]); for (c = 0; c < N; c++) { b[r].push(''); } }
      return b;
    }

    function drawFromBag(n) {
      var out = '', i;
      for (i = 0; i < n && bag.length; i++) {
        out += bag.charAt(bag.length - 1);
        bag = bag.substring(0, bag.length - 1);
      }
      return out;
    }

    function refillRack() {
      while (rack.length < 7) {
        var t = drawFromBag(1);
        if (!t) { break; }
        rack += t;
      }
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('lt_you') + ' ' + myScore + '  ·  ' + UI.t('lt_rival') + ' ' + aiScore +
        '  ·  ' + UI.t('lt_bag') + ' ' + bag.length + (lastWords ? '  ·  ' + lastWords : ''));
    }

    function letterValue(ch) { return VAL[ch] || 0; }

    function wordAt(r, c, dr, dc) {
      var w = '', rr = r, cc = c;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc]) { rr -= dr; cc -= dc; }
      rr += dr; cc += dc;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc]) {
        w += board[rr][cc];
        rr += dr; cc += dc;
      }
      return w;
    }

    /* checks a set of newly placed tiles and returns {ok, score, words} */
    function evaluate() {
      if (!placed.length) { return { ok: false, why: 'lt_place' }; }
      var rows = {}, cols = {}, i, p;
      for (i = 0; i < placed.length; i++) {
        p = placed[i];
        rows[p.r] = 1; cols[p.c] = 1;
      }
      var sameRow = Object.keys(rows).length === 1;
      var sameCol = Object.keys(cols).length === 1;
      if (!sameRow && !sameCol) { return { ok: false, why: 'lt_line' }; }
      /* the new tiles must sit next to each other with no gaps */
      var minr = 99, maxr = -1, minc = 99, maxc = -1;
      for (i = 0; i < placed.length; i++) {
        p = placed[i];
        if (p.r < minr) { minr = p.r; }
        if (p.r > maxr) { maxr = p.r; }
        if (p.c < minc) { minc = p.c; }
        if (p.c > maxc) { maxc = p.c; }
      }
      var span = sameRow ? (maxc - minc + 1) : (maxr - minr + 1);
      if (span !== placed.length) { return { ok: false, why: 'lt_gap' }; }
      var r, c, filled = 0;
      for (r = 0; r < N; r++) { for (c = 0; c < N; c++) { if (board[r][c]) { filled++; } } }
      var isFirst = filled === placed.length;
      if (isFirst) {
        var touchesCentre = false;
        for (i = 0; i < placed.length; i++) {
          if (placed[i].r === 7 && placed[i].c === 7) { touchesCentre = true; }
        }
        if (!touchesCentre) { return { ok: false, why: 'lt_centre' }; }
      } else {
        var touches = false;
        for (i = 0; i < placed.length; i++) {
          p = placed[i];
          if ((p.r > 0 && board[p.r - 1][p.c] && !isNew(p.r - 1, p.c)) ||
              (p.r < N - 1 && board[p.r + 1][p.c] && !isNew(p.r + 1, p.c)) ||
              (p.c > 0 && board[p.r][p.c - 1] && !isNew(p.r, p.c - 1)) ||
              (p.c < N - 1 && board[p.r][p.c + 1] && !isNew(p.r, p.c + 1))) { touches = true; }
        }
        if (!touches) { return { ok: false, why: 'lt_touch' }; }
      }
      /* collect every word the move makes */
      var words = [], seen = {}, k;
      var start = sameRow ? { r: minr, c: minc, dr: 0, dc: 1 } : { r: minr, c: minc, dr: 1, dc: 0 };
      var main = wordAt(start.r, start.c, start.dr, start.dc);
      if (main.length >= 2) { words.push(main); seen[main] = 1; }
      for (i = 0; i < placed.length; i++) {
        p = placed[i];
        var cross = sameRow ? wordAt(p.r, p.c, 1, 0) : wordAt(p.r, p.c, 0, 1);
        if (cross.length >= 2 && !seen[cross]) { words.push(cross); seen[cross] = 1; }
      }
      for (k = 0; k < words.length; k++) {
        if (!WordList.has(words[k])) { return { ok: false, why: 'lt_word', word: words[k] }; }
      }
      /* score: premiums apply to the new tiles only */
      var score = 0, mult = 1;
      for (k = 0; k < words.length; k++) {
        var w = words[k], sum = 0, idx;
        for (idx = 0; idx < w.length; idx++) { sum += letterValue(w.charAt(idx)); }
        score += sum;
      }
      for (i = 0; i < placed.length; i++) {
        p = placed[i];
        var prem = PREM[p.r][p.c];
        if (prem === 1) { score += letterValue(board[p.r][p.c]); }
        else if (prem === 2) { score += letterValue(board[p.r][p.c]) * 2; }
        else if (prem === 3) { mult *= 2; }
        else if (prem === 4) { mult *= 3; }
      }
      score *= mult;
      if (placed.length === 7) { score += 50; }
      return { ok: true, score: score, words: words };
    }

    function isNew(r, c) {
      var i;
      for (i = 0; i < placed.length; i++) { if (placed[i].r === r && placed[i].c === c) { return true; } }
      return false;
    }

    function render() {
      var html = '<div class="lt-wrap"><canvas id="ltc" class="lt-canvas"></canvas>';
      html += '<div class="lt-rack" id="ltRack">';
      var i;
      for (i = 0; i < rack.length; i++) {
        html += '<button type="button" class="lt-tile' + (i === selected ? ' lt-tile-on' : '') + '" data-t="' + i + '">' +
          rack.charAt(i).toUpperCase() + '<b>' + letterValue(rack.charAt(i)) + '</b></button>';
      }
      html += '</div>';
      html += '<div class="lt-actions">' +
        '<button type="button" class="lt-btn" id="ltRecall">' + UI.esc(UI.t('lt_recall')) + '</button>' +
        '<button type="button" class="lt-btn lt-btn-go" id="ltPlay">' + UI.esc(UI.t('lt_play')) + '</button>' +
        '</div></div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('lt-host') < 0) {
        root.parentNode.className += ' lt-host';
      }
      var rk = root.querySelector('#ltRack');
      if (rk) {
        rk.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== rk && !el.getAttribute('data-t')) { el = el.parentNode; }
          if (!el || el === rk) { return; }
          selected = parseInt(el.getAttribute('data-t'), 10);
          render();
        };
      }
      var rc = root.querySelector('#ltRecall');
      if (rc) { rc.onclick = function () { recall(); }; }
      var pl = root.querySelector('#ltPlay');
      if (pl) { pl.onclick = function () { play(); }; }
      setupCanvas();
      draw();
    }

    function cellAt(ev) {
      var rect = cv.getBoundingClientRect();
      var t = (ev.touches && ev.touches[0]) ? ev.touches[0] : ev;
      var x = (t.clientX - rect.left) * (W / rect.width);
      var y = (t.clientY - rect.top) * (H / rect.height);
      var c = Math.floor((x - BX) / CELL), r = Math.floor((y - BY) / CELL);
      if (r < 0 || r >= N || c < 0 || c >= N) { return null; }
      return { r: r, c: c };
    }

    function placeAt(r, c) {
      if (over || busy) { return; }
      if (board[r][c]) { return; }
      if (selected < 0 || selected >= rack.length) { UI.toast(UI.t('lt_pick')); return; }
      var ch = rack.charAt(selected);
      board[r][c] = ch;
      placed.push({ r: r, c: c, ch: ch, from: selected });
      rack = rack.substring(0, selected) + rack.substring(selected + 1);
      selected = -1;
      UI.beep('tap');
      render();
    }

    function recall() {
      if (over || busy) { return; }
      var i;
      for (i = 0; i < placed.length; i++) {
        board[placed[i].r][placed[i].c] = '';
        rack += placed[i].ch;
      }
      placed = [];
      selected = -1;
      render();
    }

    function play() {
      if (over || busy) { return; }
      var res = evaluate();
      if (!res.ok) {
        UI.toast(UI.t(res.why));
        UI.beep('lose');
        return;
      }
      myScore += res.score;
      lastWords = res.words.join(', ') + ' +' + res.score;
      placed = [];
      selected = -1;
      refillRack();
      UI.beep('score');
      render(); status();
      if (!bag.length && !rack.length) { finish(); return; }
      aiTurn();
    }

    var W = 340, H = 340, CELL = 21, BX = 12, BY = 12;
    var cv = null, ctx = null, dpr = 1;

    function setupCanvas() {
      cv = root.querySelector('#ltc');
      if (!cv) { return; }
      ctx = cv.getContext('2d');
      dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
      cv.addEventListener('mousedown', function (ev) {
        ev.preventDefault();
        var p = cellAt(ev);
        if (p) { placeAt(p.r, p.c); }
      });
      cv.addEventListener('touchstart', function (ev) {
        ev.preventDefault();
        var p = cellAt(ev);
        if (p) { placeAt(p.r, p.c); }
      }, { passive: false });
    }

    function draw() {
      if (!ctx) { return; }
      ctx.fillStyle = '#0B1626';
      ctx.fillRect(0, 0, W, H);
      var r, c;
      for (r = 0; r < N; r++) {
        for (c = 0; c < N; c++) {
          var x = BX + c * CELL, y = BY + r * CELL;
          var prem = PREM[r][c];
          ctx.fillStyle = prem === 3 ? '#8A3A5A' : prem === 4 ? '#8A3A2E' : prem === 1 ? '#2A4A6A' : prem === 2 ? '#2F5F7F' : '#1B2A44';
          ctx.fillRect(x, y, CELL - 1, CELL - 1);
          ctx.strokeStyle = 'rgba(150,180,220,0.22)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, y + 0.5, CELL - 2, CELL - 2);
          if (board[r][c]) {
            ctx.fillStyle = '#F3EAD8';
            ctx.fillRect(x + 1, y + 1, CELL - 3, CELL - 3);
            ctx.fillStyle = '#1A1F2B';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(board[r][c].toUpperCase(), x + CELL / 2 - 0.5, y + CELL / 2 + 4);
          }
        }
      }
      ctx.strokeStyle = 'rgba(232,184,75,0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(BX + 7 * CELL, BY + 7 * CELL, CELL - 1, CELL - 1);
    }

    function aiTurn() {
      if (over) { return; }
      busy = true;
      window.setTimeout(function () {
        if (over) { return; }
        var move = findAiMove();
        if (!move) {
          /* nothing to play: pass and let the player carry on */
          lastWords = UI.t('lt_pass');
          busy = false;
          render(); status();
          return;
        }
        var i;
        for (i = 0; i < move.tiles.length; i++) {
          board[move.tiles[i].r][move.tiles[i].c] = move.tiles[i].ch;
        }
        aiScore += move.score;
        lastWords = UI.t('lt_rival') + ' +' + move.score;
        busy = false;
        render(); status();
        if (!bag.length && !rack.length) { finish(); return; }
      }, 700);
    }

    /* the computer tries its rack against the list and takes the best legal move it can find */
    function findAiMove() {
      var candidates = [], i;
      for (i = 0; i < WordList.words.length; i++) {
        var w = WordList.words[i];
        if (w.length > 7) { continue; }
        candidates.push(w);
      }
      var best = null, tries = 0;
      for (i = 0; i < candidates.length && tries < cfg.aiTries; i++) {
        var word = candidates[i];
        if (!canSpell(word)) { continue; }
        tries++;
        var placements = tryWord(word);
        if (placements && (!best || placements.score * cfg.aiBias > best.score * cfg.aiBias)) { best = placements; }
      }
      return best;
    }

    function canSpell(word) {
      var pool = rack.split(''), i, k;
      for (i = 0; i < word.length; i++) {
        k = pool.indexOf(word.charAt(i));
        if (k < 0) { return false; }
        pool.splice(k, 1);
      }
      return true;
    }

    function tryWord(word) {
      var dirs = [[0, 1], [1, 0]], d, r, c, i;
      var anyTile = false, rr, cc;
      for (rr = 0; rr < N; rr++) { for (cc = 0; cc < N; cc++) { if (board[rr][cc]) { anyTile = true; } } }
      for (d = 0; d < 2; d++) {
        var dr = dirs[d][0], dc = dirs[d][1];
        for (r = 0; r < N; r++) {
          for (c = 0; c < N; c++) {
            var endR = r + dr * (word.length - 1), endC = c + dc * (word.length - 1);
            if (endR >= N || endC >= N) { continue; }
            var ok = true, tiles = [], pool = rack.split(''), uses = 0;
            for (i = 0; i < word.length; i++) {
              var pr = r + dr * i, pc = c + dc * i;
              if (board[pr][pc]) {
                if (board[pr][pc] !== word.charAt(i)) { ok = false; break; }
              } else {
                var k = pool.indexOf(word.charAt(i));
                if (k < 0) { ok = false; break; }
                pool.splice(k, 1);
                tiles.push({ r: pr, c: pc, ch: word.charAt(i) });
                uses++;
              }
            }
            if (!ok || !uses) { continue; }
            if (!anyTile) {
              if (r > 7 || c > 7 || endR < 7 || endC < 7) { continue; }
            } else {
              var touches = false;
              for (i = 0; i < tiles.length; i++) {
                var t = tiles[i];
                if ((t.r > 0 && board[t.r - 1][t.c]) || (t.r < N - 1 && board[t.r + 1][t.c]) ||
                    (t.c > 0 && board[t.r][t.c - 1]) || (t.c < N - 1 && board[t.r][t.c + 1])) { touches = true; }
              }
              if (!touches) { continue; }
            }
            /* score it on a scratch copy */
            var saved = placed, savedRack = rack;
            var put = [], j;
            for (j = 0; j < tiles.length; j++) {
              board[tiles[j].r][tiles[j].c] = tiles[j].ch;
              put.push({ r: tiles[j].r, c: tiles[j].c, ch: tiles[j].ch });
            }
            placed = put;
            rack = pool.join('');
            var ev = evaluate();
            placed = saved;
            rack = savedRack;
            for (j = 0; j < tiles.length; j++) { board[tiles[j].r][tiles[j].c] = ''; }
            if (ev.ok) { return { tiles: tiles, score: ev.score }; }
          }
        }
      }
      return null;
    }

    function finish() {
      over = true;
      var win = myScore > aiScore;
      var drawRes = myScore === aiScore;
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      api.status(title + '  ·  ' + UI.t('lt_you') + ' ' + myScore + '  ·  ' + UI.t('lt_rival') + ' ' + aiScore,
        drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title,
        sub: UI.t('lt_you') + ' ' + myScore + '  ·  ' + UI.t('lt_rival') + ' ' + aiScore });
    }

    window.__ltState = function () {
      return { board: board.map(function (row) { return row.slice(0); }), rack: rack, bag: bag.length,
        placed: placed.slice(0), me: myScore, foe: aiScore, over: over, selected: selected };
    };
    window.__ltPlace = function (r, c, t) { selected = t; placeAt(r, c); };
    window.__ltRecall = function () { recall(); };
    window.__ltPlay = function () { play(); };
    window.__ltEval = function () { return evaluate(); };
    window.__ltAiMove = function () { return findAiMove(); };

    board = emptyBoard();
    bag = BAG_COUNTS;
    /* shuffle the bag so two games never run the same way */
    var arr = bag.split(''), i;
    for (i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), tmp = arr[i];
      arr[i] = arr[j]; arr[j] = tmp;
    }
    bag = arr.join('');
    rack = '';
    refillRack();

    render();
    status();

    return {
      hint: function () { UI.toast(UI.t('lt_hint')); },
      destroy: function () { over = true; }
    };
  }
};
