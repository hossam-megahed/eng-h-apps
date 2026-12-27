/* Bankroll: a short real-estate board game. Roll, move, buy, collect rent, raise your net worth. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.bankroll = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { goal: 3000, aiHold: 400, aiBuy: 0.6 },
      medium: { goal: 5000, aiHold: 300, aiBuy: 0.85 },
      hard: { goal: 7000, aiHold: 200, aiBuy: 1 }
    }[diff] || { goal: 5000, aiHold: 300, aiBuy: 0.85 };
    var MAX_ROUNDS = 30, SALARY = 200, JAIL_FEE = 150;
    var ME = 1, FOE = 2;
    /* a ring of sixteen spaces: four colour groups, two lucky spaces, jail and the start */
    var SPACES = [
      { t: 'start', n: 'br_start' },
      { t: 'city', n: 'br_c1', g: 'A', price: 200 },
      { t: 'city', n: 'br_c2', g: 'A', price: 220 },
      { t: 'city', n: 'br_c3', g: 'A', price: 240 },
      { t: 'lucky', n: 'br_lucky' },
      { t: 'city', n: 'br_c4', g: 'B', price: 300 },
      { t: 'city', n: 'br_c5', g: 'B', price: 320 },
      { t: 'city', n: 'br_c6', g: 'B', price: 340 },
      { t: 'jail', n: 'br_jail' },
      { t: 'city', n: 'br_c7', g: 'C', price: 420 },
      { t: 'city', n: 'br_c8', g: 'C', price: 450 },
      { t: 'city', n: 'br_c9', g: 'C', price: 480 },
      { t: 'lucky', n: 'br_lucky' },
      { t: 'city', n: 'br_c10', g: 'D', price: 600 },
      { t: 'city', n: 'br_c11', g: 'D', price: 650 },
      { t: 'city', n: 'br_c12', g: 'D', price: 700 }
    ];
    var pos = { 1: 0, 2: 0 }, cash = { 1: 1500, 2: 1500 };
    var own = [], turn = ME, round = 1, over = false, busy = false, log = '', die = 0;
    var pendingBuy = -1, jailTurns = { 1: 0, 2: 0 };

    function rentOf(i) {
      var s = SPACES[i];
      var base = Math.round(s.price * 0.1 / 10) * 10;
      var holder = own[i];
      if (holder) {
        /* owning a whole colour group doubles the rent */
        var full = true, k;
        for (k = 0; k < SPACES.length; k++) {
          if (SPACES[k].t === 'city' && SPACES[k].g === s.g && own[k] !== holder) { full = false; }
        }
        if (full) { base = Math.round(base * 2); }
      }
      return base;
    }

    function netWorth(who) {
      var total = cash[who], i;
      for (i = 0; i < SPACES.length; i++) { if (own[i] === who) { total += SPACES[i].price; } }
      return total;
    }

    function status() {
      if (over) { return; }
      api.status(UI.t('br_you') + ' ' + cash[ME] + '  ·  ' + UI.t('br_net') + ' ' + netWorth(ME) + '/' + cfg.goal +
        '  ·  ' + UI.t('br_foecash') + ' ' + cash[FOE]);
    }

    function name(i) { return UI.t(SPACES[i].n); }

    function render() {
      var html = '<div class="br-wrap"><div class="br-board" id="brBoard">';
      var i, s;
      for (i = 0; i < 16; i++) {
        s = SPACES[i];
        var cls = 'br-cell br-' + s.t;
        if (own[i] === ME) { cls += ' br-mine'; }
        if (own[i] === FOE) { cls += ' br-theirs'; }
        if (pos[ME] === i) { cls += ' br-here'; }
        if (pos[FOE] === i) { cls += ' br-here2'; }
        html += '<div class="' + cls + '" data-i="' + i + '"><span class="br-n">' +
          (s.t === 'city' ? '<i>' + UI.t('br_g' + s.g) + '</i>' : '') + UI.esc(name(i)) + '</span>' +
          (s.t === 'city' ? '<span class="br-p">' + s.price + '</span>' : '') + '</div>';
      }
      html += '</div>';
      html += '<div class="br-panel"><div class="br-log" id="brLog">' + UI.esc(log || UI.t('br_go')) + '</div>';
      html += '<div class="br-row"><button type="button" class="br-btn br-roll" id="brRoll">' +
        UI.esc(UI.t('br_roll')) + (die ? ' (' + die + ')' : '') + '</button>';
      if (pendingBuy >= 0) {
        html += '<button type="button" class="br-btn br-buy" id="brBuy">' + UI.esc(UI.t('br_buy')) + ' ' + SPACES[pendingBuy].price + '</button>';
      }
      html += '</div></div></div>';
      root.innerHTML = html;
      root.querySelector('#brRoll').onclick = function () { rollMove(); };
      var bb = root.querySelector('#brBuy');
      if (bb) { bb.onclick = function () { buy(pendingBuy); }; }
    }

    function setLog(t) { log = t; var el = root.querySelector('#brLog'); if (el) { el.textContent = t; } }

    function rollMove() {
      if (over || busy || turn !== ME || pendingBuy >= 0) { return; }
      busy = true;
      die = 1 + Math.floor(Math.random() * 6);
      setLog(UI.t('br_dice') + ' ' + die);
      UI.beep('tap');
      window.setTimeout(function () { move(ME, die); }, 260);
    }

    function move(who, steps) {
      var from = pos[who];
      var to = (from + steps) % 16;
      if (to < from) { cash[who] += SALARY; setLog(UI.t('br_salary') + ' ' + SALARY); }
      pos[who] = to;
      land(who, to);
    }

    function land(who, i) {
      var s = SPACES[i];
      if (s.t === 'start') {
        cash[who] += SALARY;
        afterLand(who, UI.t('br_salary') + ' ' + SALARY);
        return;
      }
      if (s.t === 'lucky') {
        var gain = [200, 300, -150, -200, 100][Math.floor(Math.random() * 5)];
        cash[who] += gain;
        afterLand(who, UI.t('br_lucky') + ' ' + (gain > 0 ? '+' : '') + gain);
        return;
      }
      if (s.t === 'jail') {
        jailTurns[who] = 3;
        afterLand(who, UI.t('br_jailed'));
        return;
      }
      /* a city */
      if (own[i] === 0 || own[i] === undefined) {
        if (who === ME) {
          if (cash[ME] >= s.price) {
            pendingBuy = i;
            setLog(UI.t('br_offer') + ' ' + name(i) + ' ' + s.price);
            busy = false;
            render(); status();
            return;
          }
          afterLand(who, UI.t('br_nomoney'));
          return;
        }
        /* the computer decides on its own */
        if (cash[FOE] >= s.price + cfg.aiHold && Math.random() <= cfg.aiBuy) {
          own[i] = FOE;
          cash[FOE] -= s.price;
          afterLand(who, UI.t('br_foebought') + ' ' + name(i));
          return;
        }
        afterLand(who, UI.t('br_foepass'));
        return;
      }
      if (own[i] === who) {
        afterLand(who, UI.t('br_ownplace'));
        return;
      }
      var rent = rentOf(i);
      cash[who] -= rent;
      afterLand(who, UI.t('br_rent') + ' ' + rent);
    }

    function afterLand(who, text) {
      setLog(text);
      render(); status();
      if (cash[who] < -500 || netWorth(who) <= 0) { finish(who === ME ? FOE : ME); return; }
      if (netWorth(who) >= cfg.goal) { finish(who); return; }
      if (who === ME) {
        busy = false;
        if (pendingBuy < 0) { window.setTimeout(foeTurn, 700); }
        return;
      }
      nextRound();
    }

    function buy(i) {
      if (pendingBuy < 0) { return; }
      var s = SPACES[i];
      if (cash[ME] < s.price) { pendingBuy = -1; render(); return; }
      own[i] = ME;
      cash[ME] -= s.price;
      pendingBuy = -1;
      UI.beep('score');
      setLog(UI.t('br_bought') + ' ' + name(i));
      render(); status();
      if (netWorth(ME) >= cfg.goal) { finish(ME); return; }
      busy = false;
      window.setTimeout(foeTurn, 700);
    }

    function foeTurn() {
      if (over) { return; }
      busy = true;
      turn = FOE;
      status();
      if (jailTurns[FOE] > 0) {
        jailTurns[FOE]--;
        if (cash[FOE] >= JAIL_FEE && jailTurns[FOE] === 0) { cash[FOE] -= JAIL_FEE; }
        setLog(UI.t('br_foejail'));
        nextRound();
        return;
      }
      die = 1 + Math.floor(Math.random() * 6);
      setLog(UI.t('br_foe') + ' ' + UI.t('br_dice') + ' ' + die);
      window.setTimeout(function () { move(FOE, die); }, 420);
    }

    function nextRound() {
      if (over) { return; }
      round++;
      turn = ME;
      busy = false;
      if (round > MAX_ROUNDS) { finish(netWorth(ME) >= netWorth(FOE) ? ME : FOE); return; }
      setLog(UI.t('br_go'));
      render(); status();
    }

    function finish(winner) {
      if (over) { return; }
      over = true;
      var win = winner === ME;
      var title = win ? UI.t('you_win') : UI.t('you_lose');
      var sub = UI.t('br_net') + ' ' + netWorth(ME) + '  ·  ' + UI.t('br_foe') + ' ' + netWorth(FOE);
      api.status(title + '  ·  ' + sub, win ? 'status-win' : 'status-lose');
      api.finish({ outcome: win ? 'win' : 'lose', title: title, sub: sub });
    }

    window.__brState = function () {
      return { pos: { 1: pos[1], 2: pos[2] }, cash: { 1: cash[1], 2: cash[2] }, own: own.slice(0),
        net: { 1: netWorth(1), 2: netWorth(2) }, round: round, turn: turn, over: over, pendingBuy: pendingBuy, goal: cfg.goal };
    };
    window.__brRoll = function () { rollMove(); };
    window.__brBuy = function () { buy(pendingBuy); };

    var i;
    for (i = 0; i < SPACES.length; i++) { own.push(0); }
    cash[ME] = 1500;
    cash[FOE] = 1600; /* the second player starts with a little more, per the rules */
    render();
    status();

    return {
      hint: function () { UI.toast(UI.t('br_hint')); },
      destroy: function () { over = true; }
    };
  }
};
