/* Blackjack (21): six decks, dealer stands on all seventeens, blackjack pays 3:2.
   Hit, stand or double. You against the dealer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.blackjack = {
  start: function (root, opts, api) {
    var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
    var SUITS = ['♣', '♦', '♠', '♥'];
    var DECKS = 6, START_CASH = 500, MIN_BET = 10;

    var shoe = [], dealer = [], player = [], bankroll = START_CASH;
    var bet = 25, phase = 'bet', doubled = false, over = false, msg = '', lastOutcome = '';
    var busy = false;

    function T(k) { return UI.t(k); }

    function buildShoe() {
      var d = [], i, s, r;
      for (i = 0; i < DECKS; i++) {
        for (s = 0; s < 4; s++) { for (r = 0; r < 13; r++) { d.push({ r: RANKS[r], s: SUITS[s] }); } }
      }
      for (i = d.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t;
      }
      return d;
    }
    function draw() {
      if (shoe.length < 40) { shoe = buildShoe(); }
      return shoe.pop();
    }
    function total(cards) {
      var sum = 0, aces = 0, i;
      for (i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (c.r === 'A') { aces++; sum += 11; }
        else if (c.r === 'J' || c.r === 'Q' || c.r === 'K') { sum += 10; }
        else { sum += parseInt(c.r, 10); }
      }
      while (sum > 21 && aces > 0) { sum -= 10; aces--; }
      return sum;
    }
    function soft(cards) {
      var sum = 0, aces = 0, i;
      for (i = 0; i < cards.length; i++) {
        if (cards[i].r === 'A') { aces++; }
      }
      sum = total(cards);
      return aces > 0 && sum <= 21 && (function () {
        var hard = 0, a;
        for (a = 0; a < cards.length; a++) {
          var c = cards[a];
          if (c.r === 'A') { hard += 1; }
          else if (c.r === 'J' || c.r === 'Q' || c.r === 'K') { hard += 10; }
          else { hard += parseInt(c.r, 10); }
        }
        return hard + 10 === sum;
      })();
    }
    function isNatural(cards) { return cards.length === 2 && total(cards) === 21; }

    root.innerHTML = '<div class="bj-wrap">' +
      '<div class="bj-table">' +
      '<div class="bj-side"><div class="bj-lbl" id="bjdlbl"></div>' +
      '<div class="bj-hand" id="bjdealer"></div><div class="bj-tot" id="bjdtot" dir="ltr">—</div></div>' +
      '<div class="bj-mid" id="bjmsg"></div>' +
      '<div class="bj-side"><div class="bj-lbl" id="bjplbl"></div>' +
      '<div class="bj-hand" id="bjplayer"></div><div class="bj-tot" id="bjptot" dir="ltr">—</div></div>' +
      '</div>' +
      '<div class="bj-bets" id="bjbets"></div>' +
      '<div class="bj-bar" id="bjbar"></div>' +
      '<div class="bj-cash" id="bjcash"></div>' +
      '</div>';

    var dEl = root.querySelector('#bjdealer'), pEl = root.querySelector('#bjplayer');
    var dtEl = root.querySelector('#bjdtot'), ptEl = root.querySelector('#bjptot');
    var msgEl = root.querySelector('#bjmsg'), betsEl = root.querySelector('#bjbets');
    var barEl = root.querySelector('#bjbar'), cashEl = root.querySelector('#bjcash');
    var dlEl = root.querySelector('#bjdlbl'), plEl = root.querySelector('#bjplbl');

    function cardHtml(c, hidden, idx) {
      if (hidden) { return '<span class="bj-card bj-back bj-in"></span>'; }
      var red = (c.s === '♦' || c.s === '♥');
      return '<span class="bj-card bj-in' + (red ? ' bj-red' : '') + '" style="animation-delay:' + (idx * 40) + 'ms">' +
        '<i>' + c.r + '</i><b>' + c.s + '</b></span>';
    }

    function render() {
      var i, h = '';
      var hideHole = (phase === 'play' || phase === 'dealing');
      if (dlEl) { dlEl.innerHTML = UI.esc(T('bj_dealer')); }
      if (plEl) { plEl.innerHTML = UI.esc(T('bj_you')); }
      for (i = 0; i < dealer.length; i++) { h += cardHtml(dealer[i], hideHole && i === 1, i); }
      dEl.innerHTML = h;
      h = '';
      for (i = 0; i < player.length; i++) { h += cardHtml(player[i], false, i); }
      pEl.innerHTML = h;
      dtEl.innerHTML = dealer.length ? (hideHole ? total([dealer[0]]) + ' + ?' : String(total(dealer))) : '—';
      ptEl.innerHTML = player.length ? String(total(player)) : '—';
      msgEl.innerHTML = msg;
      msgEl.className = 'bj-mid' + (lastOutcome ? ' bj-mid-' + lastOutcome : '');

      /* bet chips */
      if (phase === 'bet') {
        var chips = [10, 25, 50, 100], bh = '';
        for (i = 0; i < chips.length; i++) {
          bh += '<button type="button" class="bj-chip' + (bet === chips[i] ? ' bj-chip-on' : '') +
            '" data-bet="' + chips[i] + '">' + chips[i] + '</button>';
        }
        betsEl.innerHTML = bh;
        betsEl.style.display = '';
      } else {
        betsEl.innerHTML = '';
        betsEl.style.display = 'none';
      }

      /* action bar */
      var b = '';
      if (phase === 'bet') {
        b = '<button type="button" class="bj-go" id="bjdeal">' + T('bj_deal') + ' (' + bet + ')</button>';
      } else if (phase === 'play') {
        b = '<button type="button" class="bj-go" id="bjhit">' + T('bj_hit') + '</button>' +
          '<button type="button" class="bj-stand" id="bjstand">' + T('bj_stand') + '</button>' +
          (player.length === 2 && !doubled && bankroll >= bet
            ? '<button type="button" class="bj-dbl" id="bjdbl">' + T('bj_double') + '</button>' : '');
      } else if (phase === 'done') {
        b = '<button type="button" class="bj-go" id="bjnext">' + T('bj_next') + '</button>';
      }
      barEl.innerHTML = b;
      cashEl.innerHTML = phase === 'bet'
        ? T('bj_cash') + ' <b dir="ltr">' + bankroll + '</b>  ·  ' + T('bj_bet') + ' <b dir="ltr">' + bet + '</b>'
        : '';

      if (!over) {
        api.status(T('bj_cash') + ' ' + bankroll + '  ·  ' + T('bj_bet') + ' ' + bet +
          (player.length ? '  ·  ' + T('bj_you') + ' ' + total(player) : ''));
      }
    }

    function wire() {
      barEl.onclick = function (ev) {
        var el = ev.target;
        if (!el || !el.id) { return; }
        if (el.id === 'bjdeal') { deal(); }
        else if (el.id === 'bjhit') { hit(); }
        else if (el.id === 'bjstand') { stand(); }
        else if (el.id === 'bjdbl') { double(); }
        else if (el.id === 'bjnext') { newRound(); }
      };
      betsEl.onclick = function (ev) {
        var el = ev.target;
        if (!el || !el.getAttribute) { return; }
        var v = parseInt(el.getAttribute('data-bet'), 10);
        if (!v || phase !== 'bet') { return; }
        if (v > bankroll) { SFX.play('reject'); msg = T('bj_nomoney'); render(); return; }
        bet = v;
        SFX.play('tap');
        msg = T('bj_pick');
        render();
      };
    }

    function deal() {
      if (phase !== 'bet' || busy) { return; }
      if (bet > bankroll) { SFX.play('reject'); msg = T('bj_nomoney'); render(); return; }
      busy = true;
      bankroll -= bet;
      doubled = false;
      dealer = []; player = [];
      phase = 'dealing';
      msg = T('bj_dealing');
      render();
      SFX.play('flip');
      var step = 0;
      function one() {
        if (step === 0) { player.push(draw()); }
        else if (step === 1) { dealer.push(draw()); }
        else if (step === 2) { player.push(draw()); }
        else if (step === 3) { dealer.push(draw()); }
        step++;
        render();
        if (step < 4) { SFX.play('flip'); window.setTimeout(one, 260); }
        else { window.setTimeout(afterDeal, 320); }
      }
      one();
    }

    function afterDeal() {
      busy = false;
      var pn = isNatural(player), dn = isNatural(dealer);
      if (pn || dn) {
        phase = 'done';
        if (pn && dn) { settle('push', T('bj_both_bj')); }
        else if (pn) { settle('win', T('bj_blackjack')); }
        else { settle('lose', T('bj_dealer_bj')); }
        return;
      }
      phase = 'play';
      msg = T('bj_yourturn');
      render();
    }

    function hit() {
      if (phase !== 'play' || busy) { return; }
      player.push(draw());
      SFX.play('flip');
      render();
      var t = total(player);
      if (t > 21) {
        phase = 'done';
        settle('lose', T('bj_bust') + ' ' + t);
      } else if (t === 21) {
        stand();
      }
    }

    function double() {
      if (phase !== 'play' || busy || player.length !== 2 || bankroll < bet) { return; }
      bankroll -= bet;
      bet = bet * 2;
      doubled = true;
      player.push(draw());
      SFX.play('coin');
      render();
      if (total(player) > 21) {
        phase = 'done';
        settle('lose', T('bj_bust') + ' ' + total(player));
      } else {
        stand();
      }
    }

    function stand() {
      if (phase !== 'play' || busy) { return; }
      busy = true;
      phase = 'dealer';
      msg = T('bj_dealerturn');
      render();
      window.setTimeout(dealerStep, 420);
    }

    function dealerStep() {
      var t = total(dealer);
      if (t < 17) {
        dealer.push(draw());
        SFX.play('flip');
        render();
        window.setTimeout(dealerStep, 460);
        return;
      }
      busy = false;
      phase = 'done';
      var p = total(player), d = t;
      if (d > 21) { settle('win', T('bj_dealer_bust') + ' ' + d); }
      else if (p > d) { settle('win', T('bj_you_win') + ' ' + p + ' - ' + d); }
      else if (p < d) { settle('lose', T('bj_you_lose') + ' ' + p + ' - ' + d); }
      else { settle('push', T('bj_push') + ' ' + p); }
    }

    function settle(kind, text) {
      if (kind === 'win') {
        bankroll += bet * (isNatural(player) && !doubled ? 2.5 : 2);
        lastOutcome = 'win';
        SFX.play('win');
      } else if (kind === 'push') {
        bankroll += bet;
        lastOutcome = 'push';
        SFX.play('coin');
      } else {
        lastOutcome = 'lose';
        SFX.play('lose');
      }
      msg = text;
      render();
      if (bankroll < MIN_BET) { window.setTimeout(function () { finish(); }, 900); }
    }

    function newRound() {
      if (bankroll < MIN_BET) { finish(); return; }
      if (bet > bankroll) { bet = MIN_BET; }
      phase = 'bet';
      dealer = []; player = [];
      lastOutcome = '';
      msg = T('bj_pick');
      render();
    }

    function finish() {
      over = true;
      var won = bankroll > START_CASH;
      api.finish({
        outcome: won ? 'win' : 'lose',
        title: won ? T('you_win') : T('you_lose'),
        sub: T('bj_cash') + ' ' + bankroll
      });
    }

    wire();
    phase = 'bet';
    msg = T('bj_pick');
    render();
    return { destroy: function () { } };
  }
};
