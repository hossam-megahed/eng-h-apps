/* Mancala (kalah): six pits a side, sow counter-clockwise, extra turn on your store. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.mancala = {
  start: function (root, opts, api) {
    var twoP = opts.mode === 'two';
    var diff = opts.diff || 'medium';
    /* pits 0-5 = mine (left to right as seen), 6 = my store, 7-12 = rival pits, 13 = rival store */
    var P = [], over = false, turn = 1, aiTimer = null, anim = false;

    function reset() {
      P = [];
      var i;
      for (i = 0; i < 14; i++) { P.push(i === 6 || i === 13 ? 0 : 4); }
      turn = 1; over = false;
      render();
      status();
    }

    function myPits() { return [0, 1, 2, 3, 4, 5]; }
    function foePits() { return [7, 8, 9, 10, 11, 12]; }
    function storeOf(who) { return who === 1 ? 6 : 13; }
    function pitOwner(i) { return (i >= 0 && i <= 6) ? 1 : 2; }

    function render() {
      var html = '<div class="mk-wrap">';
      html += '<div class="mk-store" id="mkS2"><span>' + P[13] + '</span></div>';
      html += '<div class="mk-mid">';
      html += '<div class="mk-lbl">' + UI.esc(UI.t('mk_row_foe')) + '</div>';
      html += '<div class="mk-row" id="mkFoe">';
      var i;
      for (i = 12; i >= 7; i--) {
        html += '<button type="button" class="mk-pit' + (P[i] ? '' : ' mk-empty') + '" data-pit="' + i + '">' + P[i] + '</button>';
      }
      html += '</div>';
      html += '<div class="mk-row" id="mkMine">';
      for (i = 0; i <= 5; i++) {
        html += '<button type="button" class="mk-pit mk-mine' + (P[i] ? '' : ' mk-empty') + '" data-pit="' + i + '">' + P[i] + '</button>';
      }
      html += '</div>';
      html += '<div class="mk-lbl">' + UI.esc(UI.t('mk_row_me')) + '</div></div>';
      html += '<div class="mk-store mk-store-me" id="mkS1"><span>' + P[6] + '</span></div>';
      html += '</div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('mk-host') < 0) {
        root.parentNode.className += ' mk-host';
      }
      var mine = root.querySelector('#mkMine');
      if (mine) {
        mine.onclick = function (ev) {
          var el = ev.target;
          while (el && el !== mine && !el.getAttribute('data-pit')) { el = el.parentNode; }
          if (!el || el === mine) { return; }
          humanPlay(parseInt(el.getAttribute('data-pit'), 10));
        };
      }
    }

    function status() {
      if (over) { return; }
      var who = turn === 1 ? (twoP ? UI.t('p1_turn') : UI.t('your_turn')) : (twoP ? UI.t('p2_turn') : UI.t('ai_turn'));
      api.status(who + '  ·  ' + P[6] + ' - ' + P[13]);
    }

    /* sow from pit i for player who; returns the last pit index */
    function sow(i, who) {
      var stones = P[i], last = i;
      P[i] = 0;
      var skip = who === 1 ? 13 : 6;
      while (stones > 0) {
        i = (i + 1) % 14;
        if (i === skip) { continue; }
        P[i]++;
        stones--;
        last = i;
      }
      return last;
    }

    function play(i, who, done) {
      var last = sow(i, who);
      var store = storeOf(who);
      var extra = last === store;
      /* capture: last stone lands in an empty pit on your own side, opposite pit is not empty */
      if (!extra && pitOwner(last) === who && P[last] === 1) {
        var opp = who === 1 ? 7 + (5 - last) : 5 - (last - 7);
        if (P[opp] > 0) {
          P[store] += P[opp] + 1;
          P[opp] = 0;
          P[last] = 0;
          UI.beep('score');
        }
      } else {
        UI.beep('tap');
      }
      render();
      if (sideEmpty(1) || sideEmpty(2)) { finish(); return; }
      if (extra) { status(); if (who === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 480); } return; }
      turn = who === 1 ? 2 : 1;
      status();
      if (turn === 2 && !twoP) { aiTimer = window.setTimeout(aiPlay, 480); }
    }

    function sideEmpty(who) {
      var pits = who === 1 ? myPits() : foePits(), i;
      for (i = 0; i < pits.length; i++) { if (P[pits[i]] > 0) { return false; } }
      return true;
    }

    function finish() {
      var i;
      for (i = 0; i <= 5; i++) { P[6] += P[i]; P[i] = 0; }
      for (i = 7; i <= 12; i++) { P[13] += P[i]; P[i] = 0; }
      render();
      over = true;
      var win = P[6] > P[13];
      var drawRes = P[6] === P[13];
      var title = drawRes ? UI.t('draw') : (win ? (twoP ? UI.t('p1_wins') : UI.t('you_win')) : (twoP ? UI.t('p2_wins') : UI.t('you_lose')));
      api.status(title + '  ' + P[6] + ' - ' + P[13], drawRes ? 'status-draw' : (win ? 'status-win' : 'status-lose'));
      api.finish({ outcome: drawRes ? 'draw' : (win ? 'win' : 'lose'), title: title, sub: P[6] + ' - ' + P[13] });
    }

    /* the computer scores each legal pit and takes the best, with a little noise on easy */
    function aiPlay() {
      if (over || turn !== 2) { return; }
      var pits = foePits(), best = -1, bestVal = -1e9, i;
      for (i = 0; i < pits.length; i++) {
        if (P[pits[i]] === 0) { continue; }
        var val = valueOf(pits[i]);
        if (diff === 'easy') { val += Math.random() * 3 - 1.5; }
        else if (diff === 'hard') { val += Math.random() * 0.3; }
        if (val > bestVal) { bestVal = val; best = pits[i]; }
      }
      if (best < 0) { finish(); return; }
      play(best, 2);
    }

    function valueOf(i) {
      var save = P.slice(0);
      var last = sow(i, 2);
      var store = 13;
      var val = P[store] - save[store];
      if (last === store) { val += 3; }
      if (pitOwner(last) === 2 && P[last] === 1) {
        var opp = 5 - (last - 7);
        if (P[opp] > 0) { val += (P[opp] + 1) * 1.4; }
      }
      P = save;
      return val;
    }

    function humanPlay(i) {
      if (over || turn !== 1 || anim) { return; }
      if (P[i] === 0) { return; }
      anim = true;
      play(i, 1);
      anim = false;
    }

    window.__mkState = function () { return { pits: P.slice(0), turn: turn, over: over }; };
    window.__mkPlay = function (i) { humanPlay(i); };

    reset();

    return {
      hint: function () { UI.toast(UI.t('mk_hint')); },
      destroy: function () { over = true; if (aiTimer) { window.clearTimeout(aiTimer); } }
    };
  }
};
