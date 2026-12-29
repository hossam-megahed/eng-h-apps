/* Game registry + game screen shell. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.list = [
  { id: 'xo', icon: 'xo', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'connect4', icon: 'connect4', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'dominoes', icon: 'dominoes', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'ludo', icon: 'ludo', cat: 'board', modes: ['ai', 'two', 'four'], diff: true },
  { id: 'backgammon', icon: 'backgammon', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'chess', icon: 'chess', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'memory', icon: 'memory', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'sudoku', icon: 'sudoku', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'g2048', icon: 'g2048', cat: 'puzzle', modes: ['solo'], diff: false },
  { id: 'snake', icon: 'snake', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'pool-8-ball', icon: 'pool-8-ball', cat: 'sports', modes: ['two', 'ai'], diff: true },
  { id: 'pool-9-ball', icon: 'pool-9-ball', cat: 'sports', modes: ['two', 'ai'], diff: true },
  { id: 'table-tennis', icon: 'table-tennis', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'bowling', icon: 'bowling', cat: 'sports', modes: ['solo'], diff: true },
  { id: 'checkers', icon: 'checkers', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'air-hockey', icon: 'air-hockey', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'football-penalty', icon: 'football-penalty', cat: 'sports', modes: ['ai'], diff: true },
  { id: 'block_puzzle', icon: 'block_puzzle', cat: 'puzzle', modes: ['solo'], diff: false },
  { id: 'reaction', icon: 'reaction', cat: 'arcade', modes: ['solo'], diff: false },
  { id: 'tennis', icon: 'tennis', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'cards', icon: 'cards', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'poker', icon: 'poker', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'gofish', icon: 'gofish', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'hearts', icon: 'hearts', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'spades', icon: 'spades', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'bigtwo', icon: 'bigtwo', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'ginrummy', icon: 'ginrummy', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'cribbage', icon: 'cribbage', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'bullshit', icon: 'bullshit', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'truco', icon: 'truco', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'oldzombie', icon: 'oldzombie', cat: 'cards', modes: ['ai'], diff: true },
  { id: 'minigolf', icon: 'minigolf', cat: 'board', modes: ['solo'], diff: true },
  { id: 'tablesoccer', icon: 'tablesoccer', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'carrom', icon: 'carrom', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'disco', icon: 'disco', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'darts', icon: 'darts', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'archery', icon: 'archery', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'basketball', icon: 'basketball', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'cuppong', icon: 'cuppong', cat: 'sports', modes: ['ai', 'two'], diff: true },
  { id: 'seabattle', icon: 'seabattle', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'mancala', icon: 'mancala', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'dotsboxes', icon: 'dotsboxes', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'reversi', icon: 'reversi', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'bloko', icon: 'bloko', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'go', icon: 'go', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'minesweepers', icon: 'minesweepers', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'matchit', icon: 'matchit', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'bubblebay', icon: 'bubblebay', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'diceparty', icon: 'diceparty', cat: 'board', modes: ['solo'], diff: true },
  { id: 'bounce', icon: 'bounce', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'matchmonsters', icon: 'matchmonsters', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'brawlbots', icon: 'brawlbots', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'plox', icon: 'plox', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'blitzleague', icon: 'blitzleague', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'skeeball', icon: 'skeeball', cat: 'sports', modes: ['solo'], diff: true },
  { id: 'wordbox', icon: 'wordbox', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'literati', icon: 'literati', cat: 'board', modes: ['solo'], diff: true },
  { id: 'bingo', icon: 'bingo', cat: 'board', modes: ['solo'], diff: true },
  { id: 'conquest', icon: 'conquest', cat: 'board', modes: ['solo'], diff: true },
  { id: 'legions', icon: 'legions', cat: 'board', modes: ['solo'], diff: true },
  { id: 'bankroll', icon: 'bankroll', cat: 'board', modes: ['solo'], diff: true },
  { id: 'spelldown', icon: 'spelldown', cat: 'words', modes: ['solo'], diff: true },
  { id: 'blackjack', icon: 'blackjack', cat: 'cards', modes: ['solo'], diff: true },
  { id: 'gomoku', icon: 'gomoku', cat: 'board', modes: ['ai'], diff: true },
  { id: 'solitaire', icon: 'solitaire', cat: 'cards', modes: ['solo'], diff: false },
  { id: 'mastermind', icon: 'mastermind', cat: 'puzzle', modes: ['solo'], diff: true },
  { id: 'eights', icon: 'eights', cat: 'cards', modes: ['ai', 'two'], diff: true },
  { id: 'freecell', icon: 'freecell', cat: 'cards', modes: ['solo'], diff: false },
  { id: 'morris', icon: 'morris', cat: 'board', modes: ['ai', 'two'], diff: true },
  { id: 'breaker', icon: 'breaker', cat: 'arcade', modes: ['solo'], diff: true },
  { id: 'hangman', icon: 'hangman', cat: 'words', modes: ['solo'], diff: true },
  { id: 'wordsearch', icon: 'wordsearch', cat: 'words', modes: ['solo'], diff: true },
  { id: 'scramble', icon: 'scramble', cat: 'words', modes: ['solo'], diff: true },
  { id: 'wordbomb', icon: 'wordbomb', cat: 'party', modes: ['two'], diff: false },
  { id: 'headsup', icon: 'headsup', cat: 'party', modes: ['two'], diff: false },
  { id: 'quiznight', icon: 'quiznight', cat: 'party', modes: ['two'], diff: false }
];

(function () {
  var i;
  Games.byId = {};
  for (i = 0; i < Games.list.length; i++) { Games.byId[Games.list[i].id] = Games.list[i]; }
})();

var GamesShell = (function () {
  var inst = null, curId = null, curOpts = null, finished = false, prevLevel = 1, remounting = false;
  var boardEl = null, rootEl = null;

  function modeLabel(m) {
    if (m === 'ai') { return UI.t('mode_ai'); }
    if (m === 'two') { return UI.t('mode_two'); }
    if (m === 'four') { return UI.t('mode_four'); }
    return UI.t('mode_solo');
  }
  function diffLabel(d) {
    if (d === 'easy') { return UI.t('diff_easy'); }
    if (d === 'hard') { return UI.t('diff_hard'); }
    return UI.t('diff_medium');
  }

  function screen(params) {
    unmount();
    curId = params.id;
    var meta = Games.byId[curId];
    if (!meta) { Screens.render('games', {}); return; }
    curOpts = {
      mode: params.mode || (meta.modes.indexOf('ai') >= 0 ? 'ai' : 'solo'),
      diff: params.diff || 'medium'
    };
    if (meta.modes.indexOf(curOpts.mode) < 0) { curOpts.mode = meta.modes[0]; }
    finished = false;
    prevLevel = Store.levelInfo().level;
    var s = Store.get();

    var chips = '<div class="chiprow">';
    var i;
    if (meta.modes.length > 1) {
      for (i = 0; i < meta.modes.length; i++) {
        chips += '<button type="button" class="chip' + (curOpts.mode === meta.modes[i] ? ' chip-on' : '') +
          '" data-mode="' + meta.modes[i] + '">' + UI.esc(modeLabel(meta.modes[i])) + '</button>';
      }
    }
    chips += '</div>';
    if (meta.diff && curOpts.mode !== 'two') {
      chips += '<div class="chiprow">';
      var diffs = ['easy', 'medium', 'hard'], k;
      for (k = 0; k < diffs.length; k++) {
        chips += '<button type="button" class="chip' + (curOpts.diff === diffs[k] ? ' chip-on' : '') +
          '" data-diff="' + diffs[k] + '">' + UI.esc(diffLabel(diffs[k])) + '</button>';
      }
      chips += '</div>';
    }

    var html = '<div class="topbar">' +
      '<button type="button" class="btn btn-sm btn-ghost" id="gBack">' + UI.esc(UI.t('back')) + '</button>' +
      '<div class="row"><span class="gicon-sm">' + UI.gameIcon(curId, 26) + '</span><span class="gtitle">' +
      UI.esc(UI.gameMetaText(curId, 'n')) + '</span></div>' +
      '<div class="pill pill-coins" dir="ltr">' + s.coins + ' ' + UI.icon('coin', 13) + '</div>' +
      '</div>' +
      '<div class="wrap mt6">' + chips + '</div>' +
      '<div class="gboard"><div id="gresult"></div><div id="gameboard"></div></div>' +
      '<div class="gfoot">' +
      '<button type="button" class="btn btn-ghost" id="gRestart">' + UI.esc(UI.t('restart')) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="gHint">' + UI.esc(UI.t('hint')) + '</button>' +
      '</div>';

    rootEl = document.getElementById('app');
    rootEl.innerHTML = html;
    /* the bottom nav is hidden during a game, so the 78px app padding is dead space that only adds scroll */
    rootEl.classList.add('app-game');

    var backBtn = document.getElementById('gBack');
    var restartBtn = document.getElementById('gRestart');
    var hintBtn = document.getElementById('gHint');
    backBtn.onclick = function () { UI.back(); };
    restartBtn.onclick = function () { remount(); };
    hintBtn.onclick = function () {
      if (inst && inst.hint) { inst.hint(); }
      else { UI.toast(UI.t('hint_used')); }
    };

    var chipWrap = rootEl.querySelector('.wrap');
    chipWrap.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== chipWrap && !el.getAttribute('data-mode') && !el.getAttribute('data-diff')) { el = el.parentNode; }
      if (!el || el === chipWrap) { return; }
      var m = el.getAttribute('data-mode'), d = el.getAttribute('data-diff');
      if (m) { curOpts.mode = m; }
      if (d) { curOpts.diff = d; }
      screen({ id: curId, mode: curOpts.mode, diff: curOpts.diff });
    };

    mountGame();
  }

  function fitBoard() {
    var board = document.getElementById('gameboard');
    var foot = document.querySelector('.gfoot');
    if (!board || !foot) { return; }
    var inner = board.firstElementChild;
    if (!inner) { return; }
    board.style.height = '';
    board.style.overflow = '';
    inner.style.transform = '';
    var top = board.getBoundingClientRect().top;
    var avail = window.innerHeight - top - foot.getBoundingClientRect().height - 14;
    var h = inner.getBoundingClientRect().height;
    if (avail > 120 && h > avail + 2) {
      var k = Math.max(0.55, avail / h);
      inner.style.transformOrigin = 'top center';
      inner.style.transform = 'scale(' + k.toFixed(4) + ')';
      board.style.height = Math.round(h * k) + 'px';
      board.style.overflow = 'hidden';
    }
  }
  window.GamesFit = fitBoard;
  if (!window.__gamesFitBound) {
    window.__gamesFitBound = true;
    window.addEventListener('resize', function () { window.setTimeout(fitBoard, 120); });
  }

  function mountGame() {
    boardEl = document.getElementById('gameboard');
    if (!boardEl) { return; }
    var api = {
      isRemount: remounting,
      status: function (text, cls) {
        var el = document.getElementById('gamestatus');
        if (!el) {
          el = document.createElement('div');
          el.id = 'gamestatus';
          el.className = 'statusbar';
          boardEl.parentNode.insertBefore(el, boardEl);
        }
        el.className = 'statusbar' + (cls ? ' ' + cls : '');
        /* a bare "5 - 3" in the status bar leaves the player guessing which number is theirs */
        if (text.indexOf(UI.t('res_you')) < 0 && text.indexOf(UI.t('res_p1')) < 0) {
          text = text.replace(/(\d+)\s+-\s+(\d+)/, function (m, a, b) {
            return (curOpts && curOpts.mode === 'two')
              ? UI.t('res_p1') + ' ' + a + '  ·  ' + UI.t('res_p2') + ' ' + b
              : UI.t('res_you') + ' ' + a + '  ·  ' + UI.t('res_rival') + ' ' + b;
          });
        }
        el.innerHTML = UI.esc(text);
      },
      finish: function (result) { onFinish(result); }
    };
    try {
      inst = Games.impl[curId].start(boardEl, curOpts, api);
      window.setTimeout(fitBoard, 80);
    } catch (e) {
      inst = null;
      UI.showErr('game start failed: ' + (e && e.message ? e.message : e));
      boardEl.innerHTML = '<div class="card center">' + UI.esc(UI.t('soon')) + '</div>';
    }
  }

  function onFinish(result) {
    if (finished) { return; }
    var bEl = document.getElementById('gameboard');
    if (bEl) { bEl.style.display = 'none'; }
    var sEl = document.getElementById('gamestatus');
    if (sEl) { sEl.style.display = 'none'; }
    var fEl = document.querySelector('.gfoot');
    if (fEl) { fEl.style.display = 'none'; }   /* the result card owns its own buttons */
    finished = true;
    var rewards = Store.recordGame(curId, result.outcome, { mode: curOpts.mode, diff: curOpts.diff });
    var box = document.getElementById('gresult');
    if (!box) { return; }
    var lv = Store.levelInfo();
    var titleColor = result.outcome === 'win' ? '#4ED07C' : (result.outcome === 'lose' ? '#F07B7B' : '#E8B84B');
    /* a bare "3 - 2" leaves the player guessing which number is theirs, so label both sides */
    var subText = result.sub || '';
    var mScore = /^(\d+)\s*-\s*(\d+)$/.exec(subText);
    if (mScore) {
      subText = (curOpts && curOpts.mode === 'two')
        ? UI.t('res_p1') + ' ' + mScore[1] + '  ·  ' + UI.t('res_p2') + ' ' + mScore[2]
        : UI.t('res_you') + ' ' + mScore[1] + '  ·  ' + UI.t('res_rival') + ' ' + mScore[2];
    }
    var lvlUp = lv.level > prevLevel ?
      '<div class="muted mt6 gold">' + UI.esc(UI.t('level_up')) + '. ' + UI.esc(UI.t('level')) + ' ' + lv.level + '</div>' : '';
    box.innerHTML = '<div class="card" style="border-color:#2A4470">' +
      '<div class="center">' +
      '<div class="result-icon">' + UI.gameIcon(curId, 54) + '</div>' +
      '<div class="result-big" style="color:' + titleColor + '">' + UI.esc(result.title || '') + '</div>' +
      (subText ? '<div class="muted" id="gresSub">' + UI.esc(subText) + '</div>' : '') +
      '<div class="result-row"><div class="result-pill" dir="ltr">+' + rewards.coins + ' ' + UI.icon('coin', 14) + '</div>' +
      '<div class="result-pill result-pill-blue" dir="ltr">+' + rewards.xp + ' XP</div></div>' +
      lvlUp +
      '</div>' +
      '<div class="row mt14">' +
      '<button type="button" class="btn btn-gold" id="rAgain" style="flex:1;margin:0 4px">' + UI.esc(UI.t('again')) + '</button>' +
      '<button type="button" class="btn btn-ghost" id="rAll" style="flex:1;margin:0 4px">' + UI.esc(UI.t('all_games')) + '</button>' +
      '</div></div>';
    /* centre the card between the header and the bottom of the screen */
    var cardEl = box.querySelector('.card');
    var tb = document.querySelector('.topbar');
    if (cardEl) {
      var topLimit = tb ? tb.getBoundingClientRect().bottom : 0;
      var rc = cardEl.getBoundingClientRect();
      var delta = Math.round((window.innerHeight - rc.height) / 2 - rc.top);
      if (rc.height + topLimit + 8 > window.innerHeight) { delta = 0; }
      if (delta < 0) { delta = 0; }
      cardEl.style.marginTop = delta + 'px';
    }
    var again = document.getElementById('rAgain'), all = document.getElementById('rAll');
    if (again) { again.onclick = function () { remount(); }; }
    if (all) { all.onclick = function () { UI.back(); }; }
    if (result.outcome === 'win') { UI.beep('win'); }
    else if (result.outcome === 'lose') { UI.beep('lose'); }
    if (window.FX) {
      FX.screenIn(box);
      var card = box.querySelector('.card');
      if (card) { FX.pop(card); }
      if (result.outcome === 'win') { FX.confetti(70); }
      else if (result.outcome === 'lose') { FX.shake(card); }
    }
    window.scrollTo(0, 0);
  }

  function remount() {
    unmount();
    var fEl2 = document.querySelector('.gfoot');
    if (fEl2) { fEl2.style.display = ''; }
    var bEl2 = document.getElementById('gameboard');
    if (bEl2) { bEl2.style.display = ''; }
    finished = false;
    remounting = true;
    var box = document.getElementById('gresult');
    if (box) { box.innerHTML = ''; }
    var st = document.getElementById('gamestatus');
    if (st) { st.parentNode.removeChild(st); }
    mountGame();
    remounting = false;
  }

  function unmount() {
    var appEl = document.getElementById('app');
    if (appEl) { appEl.classList.remove('app-game'); }
    if (window.FX) { FX.clear(); }
    if (inst && inst.destroy) {
      try { inst.destroy(); } catch (e) { /* ignore */ }
    }
    inst = null;
    finished = false;
  }

  return { screen: screen, unmount: unmount, remount: remount };
})();
