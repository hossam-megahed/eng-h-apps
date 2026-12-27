/* Dice Party: five dice, three rolls, thirteen boxes, against the computer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.diceparty = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var CATS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'three', 'four', 'full', 'small', 'large', 'yatzy', 'chance'];
    var dice = [1, 1, 1, 1, 1], keep = [false, false, false, false, false];
    var rollsLeft = 3, myScore = {}, aiScore = {}, turn = 'me', over = false;
    var aiTimer = null, aiTarget = null, aiRolls = 0, aiDice = [1, 1, 1, 1, 1], aiKeep = [false, false, false, false, false];
    var aiErr = diff === 'easy' ? 0.45 : (diff === 'medium' ? 0.2 : 0.05);

    function total(sc) {
      var t = 0, i;
      for (i = 0; i < CATS.length; i++) { if (sc[CATS[i]] !== undefined) { t += sc[CATS[i]]; } }
      return t;
    }

    function countOf(v, arr) {
      var i, n = 0;
      for (i = 0; i < arr.length; i++) { if (arr[i] === v) { n++; } }
      return n;
    }

    function sum(arr) {
      var i, t = 0;
      for (i = 0; i < arr.length; i++) { t += arr[i]; }
      return t;
    }

    function scoreOf(cat, arr) {
      var i, t;
      if (cat.charAt(0) === 'c' && cat.length === 2) { return countOf(parseInt(cat.charAt(1), 10), arr) * parseInt(cat.charAt(1), 10); }
      if (cat === 'three' || cat === 'four') {
        var need = cat === 'three' ? 3 : 4;
        for (i = 1; i <= 6; i++) { if (countOf(i, arr) >= need) { return sum(arr); } }
        return 0;
      }
      if (cat === 'full') {
        var three = 0, two = 0;
        for (i = 1; i <= 6; i++) {
          if (countOf(i, arr) === 3) { three = i; }
          else if (countOf(i, arr) === 2) { two = i; }
        }
        if (three && two) { return 25; }
        /* five of a kind also counts as a full house in most house rules, but keep it strict */
        return 0;
      }
      if (cat === 'small' || cat === 'large') {
        var uniq = {}, k;
        for (i = 0; i < arr.length; i++) { uniq[arr[i]] = 1; }
        var run = 0, best = 0;
        for (k = 1; k <= 6; k++) {
          if (uniq[k]) { run++; if (run > best) { best = run; } } else { run = 0; }
        }
        if (cat === 'small') { return best >= 4 ? 30 : 0; }
        return best >= 5 ? 40 : 0;
      }
      if (cat === 'yatzy') {
        for (i = 1; i <= 6; i++) { if (countOf(i, arr) === 5) { return 50; } }
        return 0;
      }
      if (cat === 'chance') { return sum(arr); }
      return 0;
    }

    function rollDice(arr, kept) {
      var i;
      for (i = 0; i < 5; i++) {
        if (kept && kept[i]) { continue; }
        arr[i] = 1 + Math.floor(Math.random() * 6);
      }
    }

    function status() {
      if (over) { return; }
      var me = total(myScore), foe = total(aiScore);
      if (turn === 'me') {
        api.status(UI.t('dp_you') + ' ' + me + '  ·  ' + UI.t('dp_rival') + ' ' + foe + '  ·  ' + UI.t('dp_rolls') + ' ' + rollsLeft);
      } else {
        api.status(UI.t('dp_you') + ' ' + me + '  ·  ' + UI.t('dp_rival') + ' ' + foe + '  ·  ' + UI.t('ai_turn'));
      }
    }

    function pipSvg(v) {
      var pos = {
        1: [[12, 12]],
        2: [[7, 7], [17, 17]],
        3: [[7, 7], [12, 12], [17, 17]],
        4: [[7, 7], [17, 7], [7, 17], [17, 17]],
        5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]],
        6: [[7, 7], [17, 7], [7, 12], [17, 12], [7, 17], [17, 17]]
      };
      var p = pos[v] || pos[1], i, out = '';
      for (i = 0; i < p.length; i++) { out += '<circle cx="' + p[i][0] + '" cy="' + p[i][1] + '" r="2.5" fill="#1A1F2B"/>'; }
      return '<svg viewBox="0 0 24 24" width="30" height="30">' + out + '</svg>';
    }

    function render() {
      var html = '<div class="dp-wrap">';
      html += '<div class="dp-dice" id="dpDice">';
      var i;
      for (i = 0; i < 5; i++) {
        html += '<div class="dp-die' + (keep[i] ? ' dp-keep' : '') + '" data-d="' + i + '">' + pipSvg(dice[i]) + '</div>';
      }
      html += '</div>';
      html += '<div class="dp-actions">';
      html += '<button type="button" class="dp-roll' + (rollsLeft <= 0 || turn !== 'me' ? ' dp-roll-off' : '') + '" id="dpRoll">' +
        UI.esc(UI.t('dp_roll')) + (turn === 'me' ? ' (' + rollsLeft + ')' : '') + '</button>';
      html += '</div>';
      html += '<div class="dp-legend">' + UI.esc(UI.t('dp_legend')) + '</div>';
      html += '<div class="dp-table" id="dpGrid">';
      var cols = [[0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11, 12]];
      var ci;
      for (ci = 0; ci < cols.length; ci++) {
        html += '<div class="dp-col">';
        var j;
        for (j = 0; j < cols[ci].length; j++) {
          var cat = CATS[cols[ci][j]];
          var mine = myScore[cat], theirs = aiScore[cat];
          var cls = 'dp-cell';
          if (mine !== undefined) { cls += ' dp-done'; }
          html += '<div class="' + cls + '" data-cat="' + cat + '">' +
            '<span class="dp-name">' + UI.esc(UI.t('dp_' + cat)) + '</span>' +
            '<b class="dp-val">' + (mine !== undefined ? mine : '0') + '</b>' +
            '<i class="dp-foe">' + (theirs !== undefined ? theirs : '0') + '</i>' +
            '</div>';
        }
        html += '</div>';
      }
      html += '</div></div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('dp-host') < 0) {
        root.parentNode.className += ' dp-host';
      }
      var diceEl = root.querySelector('#dpDice');
      if (diceEl) {
        diceEl.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== diceEl && !el.getAttribute('data-d')) { el = el.parentNode; }
          if (!el || el === diceEl) { return; }
          if (turn !== 'me' || over || rollsLeft === 3) { return; }
          var d = parseInt(el.getAttribute('data-d'), 10);
          keep[d] = !keep[d];
          UI.beep('tap');
          render();
        };
      }
      var rollBtn = root.querySelector('#dpRoll');
      if (rollBtn) { rollBtn.onclick = function () { myRoll(); }; }
      var grid = root.querySelector('#dpGrid');
      if (grid) {
        grid.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== grid && !el.getAttribute('data-cat')) { el = el.parentNode; }
          if (!el || el === grid) { return; }
          var cat = el.getAttribute('data-cat');
          if (turn !== 'me' || over) { return; }
          if (myScore[cat] !== undefined) { UI.toast(UI.t('dp_taken')); return; }
          if (rollsLeft === 3) { UI.toast(UI.t('dp_roll_first')); return; }
          myScore[cat] = scoreOf(cat, dice);
          UI.beep('score');
          endTurn();
        };
      }
    }

    function myRoll() {
      if (over || turn !== 'me' || rollsLeft <= 0) { return; }
      rollDice(dice, keep);
      rollsLeft--;
      UI.beep('tap');
      render(); status();
    }

    function endTurn() {
      keep = [false, false, false, false, false];
      rollsLeft = 3;
      if (Object.keys(myScore).length >= CATS.length && Object.keys(aiScore).length >= CATS.length) { finish(); return; }
      turn = 'foe';
      render(); status();
      aiTimer = window.setTimeout(aiTurn, 620);
    }

    function aiPickTarget() {
      var best = null, bestVal = -1, i;
      for (i = 0; i < CATS.length; i++) {
        var cat = CATS[i];
        if (aiScore[cat] !== undefined) { continue; }
        var v = scoreOf(cat, aiDice);
        v += Math.random() * aiErr * 20;
        if (v > bestVal) { bestVal = v; best = cat; }
      }
      return best || CATS[0];
    }

    function aiKeepFor(cat) {
      var i, k;
      if (cat.charAt(0) === 'c') {
        var want = parseInt(cat.charAt(1), 10);
        for (i = 0; i < 5; i++) { aiKeep[i] = aiDice[i] === want; }
        return;
      }
      if (cat === 'small' || cat === 'large') {
        var set = cat === 'small' ? [1, 2, 3, 4] : [2, 3, 4, 5, 6];
        for (i = 0; i < 5; i++) { aiKeep[i] = set.indexOf(aiDice[i]) >= 0; }
        return;
      }
      /* keep the most common face for the sets, the whole hand for chance */
      if (cat === 'chance') { for (i = 0; i < 5; i++) { aiKeep[i] = false; } return; }
      var bestFace = 1, bestN = 0;
      for (k = 1; k <= 6; k++) {
        var n = countOf(k, aiDice);
        if (n > bestN) { bestN = n; bestFace = k; }
      }
      for (i = 0; i < 5; i++) { aiKeep[i] = aiDice[i] === bestFace; }
    }

    function aiTurn() {
      if (over) { return; }
      aiRolls = 0;
      aiDice = [1, 1, 1, 1, 1];
      aiKeep = [false, false, false, false, false];
      aiStep();
    }

    function aiStep() {
      if (over) { return; }
      aiTarget = aiPickTarget();
      rollDice(aiDice, aiRolls === 0 ? null : aiKeep);
      aiRolls++;
      if (aiRolls < 3) {
        aiKeepFor(aiTarget);
        aiTimer = window.setTimeout(aiStep, 420);
        return;
      }
      aiScore[aiTarget] = scoreOf(aiTarget, aiDice);
      UI.beep('tap');
      if (Object.keys(myScore).length >= CATS.length && Object.keys(aiScore).length >= CATS.length) { finish(); return; }
      turn = 'me';
      render(); status();
    }

    function finish() {
      over = true;
      if (aiTimer) { window.clearTimeout(aiTimer); }
      var me = total(myScore), foe = total(aiScore);
      var drawRes = me === foe;
      var win = me > foe;
      var title = drawRes ? UI.t('draw') : (win ? UI.t('you_win') : UI.t('you_lose'));
      api.status(title + '  ·  ' + UI.t('dp_you') + ' ' + me + '  ·  ' + UI.t('dp_rival') + ' ' + foe,
        drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title,
        sub: UI.t('dp_you') + ' ' + me + '  ·  ' + UI.t('dp_rival') + ' ' + foe });
    }

    window.__dpState = function () {
      return { dice: dice.slice(0), keep: keep.slice(0), rollsLeft: rollsLeft, turn: turn,
        mine: myScore, foe: aiScore, over: over };
    };
    window.__dpRoll = function () { myRoll(); };
    window.__dpSet = function (arr) { dice = arr.slice(0); render(); };
    window.__dpScore = function (cat) { if (myScore[cat] === undefined && rollsLeft < 3) { myScore[cat] = scoreOf(cat, dice); endTurn(); } };
    window.__dpScoreOf = function (cat, arr) { return scoreOf(cat, arr); };
    window.__dpAiTurn = function () { aiTurn(); };

    render(); status();

    return {
      hint: function () { UI.toast(UI.t('dp_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
