/* Screens: home, games, profile, friends, chat, ai, settings, developer. ES5 only. */
var Screens = (function () {
  var catFilter = 'all';

  function coinsPill() {
    var s = Store.get();
    var lv = Store.levelInfo();
    return '<div class="pills">' +
      '<div class="pill pill-lvl" dir="ltr">' + UI.icon('star', 12) + ' ' + lv.level + '</div>' +
      '<div class="pill pill-coins" dir="ltr">' + s.coins + ' ' + UI.icon('coin', 13) + '</div>' +
      '</div>';
  }

  function topbar() {
    return '<div class="topbar"><div class="brand">' +
      '<img src="assets/logo_small.png" alt="Stein Games">' +
      '<span class="brand-name">Stein Games</span></div>' + coinsPill() + '</div>';
  }

  function bottomnav(active) {
    var items = [
      { id: 'home', ico: 'home', lbl: 'nav_home' },
      { id: 'games', ico: 'games', lbl: 'nav_games' },
      { id: 'friends', ico: 'friends', lbl: 'nav_friends' },
      { id: 'chat', ico: 'chat', lbl: 'nav_chat' },
      { id: 'profile', ico: 'profile', lbl: 'nav_me' }
    ];
    var html = '<div class="bottomnav">', i;
    for (i = 0; i < items.length; i++) {
      html += '<button type="button" class="navitem' + (items[i].id === active ? ' navitem-on' : '') +
        '" data-nav="' + items[i].id + '"><span class="navico">' + UI.icon(items[i].ico, 22) + '</span>' +
        '<span class="navlbl">' + UI.esc(UI.t(items[i].lbl)) + '</span></button>';
    }
    html += '</div>';
    return html;
  }

  function bindNav() {
    var navs = document.querySelectorAll('.bottomnav');
    if (!navs.length) { return; }
    var nav = navs[0];
    nav.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== nav && !el.getAttribute('data-nav')) { el = el.parentNode; }
      if (!el || el === nav) { return; }
      navTo(el.getAttribute('data-nav'));
    };
  }

  function navTo(name) {
    var cur = UI.current();
    UI.resetStack();
    if (cur && cur.name === name) { UI.replace(name, {}); }
    else { UI.go(name, {}); }
  }

  var NEW_IDS = { tennis: 1, checkers: 1, 'air-hockey': 1, 'football-penalty': 1,
    block_puzzle: 1, reaction: 1, ludo: 1, bowling: 1, 'pool-8-ball': 1, 'pool-9-ball': 1 };

  function badgeFor(g) {
    var s = Store.get();
    var st = s.played[g.id];
    if (NEW_IDS[g.id]) { return '<span class="hcard-badge hcard-new">' + UI.esc(UI.t('badge_new')) + '</span>'; }
    if (st && st.played) { return '<span class="hcard-badge" dir="ltr">' + st.wins + '/' + st.played + '</span>'; }
    return '';
  }

  function artCard(g, featured) {
    return '<button type="button" class="hcard' + (featured ? ' hcard-feat' : '') + '" data-game="' + g.id + '">' +
      '<div class="hcard-art">' + CardArt.art(g.icon || g.id, g.cat) + '</div>' +
      '<div class="hcard-shade"></div>' +
      badgeFor(g) +
      '<div class="hcard-name">' + UI.esc(UI.gameMetaText(g.id, 'n')) + '</div>' +
      (featured ? '<div class="hcard-desc">' + UI.esc(UI.gameMetaText(g.id, 'd')) + '</div>' : '') +
      '</button>';
  }

  function gameCard(g) { return artCard(g, false); }

  function bindGames(container) {
    container.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== container && !el.getAttribute('data-game')) { el = el.parentNode; }
      if (!el || el === container) { return; }
      UI.go('game', { id: el.getAttribute('data-game') });
    };
  }

  /* ---------------- home ---------------- */
  var homeFilter = 'all', homeSort = 0;

  function homeList() {
    var out = [], i;
    for (i = 0; i < Games.list.length; i++) {
      var g = Games.list[i];
      if (homeFilter === 'new') { if (NEW_IDS[g.id]) { out.push(g); } }
      else if (homeFilter !== 'all') { if (g.cat === homeFilter) { out.push(g); } }
      else { out.push(g); }
    }
    if (homeSort === 1) {
      var st = Store.get();
      out.sort(function (a, b) {
        var pa = (st.played[a.id] && st.played[a.id].played) || 0;
        var pb = (st.played[b.id] && st.played[b.id].played) || 0;
        return pb - pa;
      });
    }
    return out;
  }

  function homeCats() {
    var seen = {}, out = [], i;
    for (i = 0; i < Games.list.length; i++) {
      var c = Games.list[i].cat;
      if (!seen[c]) { seen[c] = 1; out.push(c); }
    }
    return ['all', 'new'].concat(out);
  }

  function home() {
    var s = Store.get();
    var list = homeList();
    var featured = list.length ? list[0] : null;
    var rest = list.slice(1);

    var html = '<div class="hbar">' +
      '<button type="button" class="hbar-av" id="hbAvatar"><img src="assets/logo_small.png" alt="Stein Apps"></button>' +
      '<div class="hbar-title">Stein Games</div>' +
      '<button type="button" class="hbar-sort" id="hbSort">' + UI.icon('sort', 20) + '</button>' +
      '</div>';

    html += '<div class="hchips" id="hchips">';
    var cats = homeCats(), i;
    for (i = 0; i < cats.length; i++) {
      var c = cats[i];
      var label = c === 'all' ? UI.t('cat_all') : (c === 'new' ? UI.t('badge_new') : UI.t('cat_' + c));
      if (label === 'cat_' + c) { label = c; }
      var hnum = c === 'all' ? '<b class="hchip-n">' + Games.list.length + '</b>' : '';
      html += '<button type="button" class="hchip' + (homeFilter === c ? ' hchip-on' : '') + '" data-cat="' + c + '">' +
        '<span class="hchip-ic">' + UI.icon('cat_' + c, 15) + '</span>' + UI.esc(label) + hnum + '</button>';
    }
    html += '</div>';

    if (featured) {
      html += '<div class="hfeed">' + artCard(featured, true);
      html += '<div class="hgrid">';
      for (i = 0; i < rest.length; i++) { html += artCard(rest[i], false); }
      html += '</div></div>';
    } else {
      html += '<div class="wrap"><div class="card center muted mt14">' + UI.esc(UI.t('no_games')) + '</div></div>';
    }

    var claimed = s.daily.claimedToday;
    var reward = Store.dailyRewardAmount();
    html += '<div class="wrap mt14"><div class="hrow">' +
      '<div class="hrow-ico">' + UI.icon('coin', 18) + '</div>' +
      '<div class="grow"><div class="hrow-t">' + UI.esc(UI.t('daily_reward')) + '</div>' +
      '<div class="hrow-s">' + UI.esc(UI.t('daily_reward_sub')) + '</div></div>' +
      (claimed ? '<span class="badge badge-gold">' + UI.esc(UI.t('claimed')) + '</span>' :
        '<button type="button" class="btn btn-gold btn-sm" id="claimDaily">+' + reward + '</button>') +
      '</div></div>';

    html += '<div class="wrap"><button type="button" class="btn btn-ghost btn-block mt10" id="seeMissions">' +
      UI.esc(UI.t('missions')) + ' &nbsp;·&nbsp; ' + UI.esc(UI.t('see_all')) + '</button></div>';

    html += '<div class="wrap"><div class="powered">Powered by Stein Apps</div></div>';

    html += bottomnav('home');
    UI.setRoot(html, 'home', {});

    bindNav();
    var sortBtn = document.getElementById('hbSort');
    if (sortBtn) {
      sortBtn.onclick = function () {
        homeSort = homeSort === 0 ? 1 : 0;
        UI.toast(homeSort === 1 ? UI.t('sort_played') : UI.t('sort_default'));
        render('home', {});
      };
    }
    var av = document.getElementById('hbAvatar');
    if (av) { av.onclick = function () { navTo('profile'); }; }
    var chips = document.getElementById('hchips');
    if (chips) {
      chips.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== chips && !el.getAttribute('data-cat')) { el = el.parentNode; }
        if (!el || el === chips) { return; }
        homeFilter = el.getAttribute('data-cat');
        render('home', {});
      };
    }
    bindGames(document.getElementById('app'));
    var cd = document.getElementById('claimDaily');
    if (cd) {
      cd.onclick = function () {
        var amt = Store.claimDaily();
        if (amt) { UI.beep('coin'); UI.toast('+' + amt + ' ' + UI.t('coins_short')); }
        render('home', {});
      };
    }
    var sm = document.getElementById('seeMissions');
    if (sm) { sm.onclick = function () { navTo('profile'); }; }
  }

  /* ---------------- games list ---------------- */
  function games() {
    var html = topbar();
    html += '<div class="wrap">';
    html += '<div class="section-head"><div class="h1">' + UI.esc(UI.t('games_title')) + '</div>' +
      '<div class="muted">' + Games.list.length + ' ' + UI.esc(UI.t('games_count')) + '</div></div>';
    html += '<div class="catrow" id="catrow">';
    var cats = homeCats();
    var i;
    for (i = 0; i < cats.length; i++) {
      var lab = cats[i] === 'all' ? UI.t('cat_all') : (cats[i] === 'new' ? UI.t('badge_new') : UI.t('cat_' + cats[i]));
      var gnum = cats[i] === 'all' ? '<b class="hchip-n">' + Games.list.length + '</b>' : '';
      html += '<button type="button" class="hchip' + (catFilter === cats[i] ? ' hchip-on' : '') +
        '" data-cat="' + cats[i] + '"><span class="hchip-ic">' + UI.icon('cat_' + cats[i], 15) + '</span>' +
        UI.esc(lab) + gnum + '</button>';
    }
    html += '</div>';
    html += '<div class="hgrid mt10" id="allGames">';
    for (i = 0; i < Games.list.length; i++) {
      if (catFilter === 'all' || (catFilter === 'new' ? NEW_IDS[Games.list[i].id] : Games.list[i].cat === catFilter)) {
        html += gameCard(Games.list[i]);
      }
    }
    html += '</div></div>';
    html += bottomnav('games');
    UI.setRoot(html, 'games', {});

    bindNav();
    var cr = document.getElementById('catrow');
    cr.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== cr && !el.getAttribute('data-cat')) { el = el.parentNode; }
      if (!el || el === cr) { return; }
      catFilter = el.getAttribute('data-cat');
      render('games', {});
    };
    bindGames(document.getElementById('allGames'));
  }

  /* ---------------- profile ---------------- */
  function profile() {
    var s = Store.get();
    var lv = Store.levelInfo();
    var avatars = I18N.ar.avatars;
    var prices = [0, 150, 250, 400, 550, 700, 900, 1200];

    var html = topbar();
    html += '<div class="wrap">';
    html += '<div class="card mt14 center">' +
      '<div class="avatar" style="width:64px;height:64px;font-size:30px;margin:0 auto">' + avatars[s.avatar || 0] + '</div>' +
      '<div class="h2 mt10">' + UI.esc(s.name || UI.t('hello')) + '</div>' +
      '<div class="muted">' + UI.esc(UI.t('level')) + ' ' + lv.level + ' · ' + s.coins + ' ' + UI.esc(UI.t('coins_short')) + '</div>' +
      '<div class="progress mt10"><div class="progress-fill" style="width:' + lv.pct + '%"></div></div>' +
      '<div class="muted mt6">XP <span dir="ltr">' + lv.xpIn + ' / ' + lv.need + '</span></div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('xp_left').replace('{n}', (lv.need - lv.xpIn)).replace('{l}', (lv.level + 1))) + '</div>' +
      '</div>';

    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('name_label')) + '</div>' +
      '<div class="row"><input class="input" id="nameInput" type="text" maxlength="20" value="' +
      UI.esc(s.name || '') + '"><button type="button" class="btn btn-gold btn-sm" id="saveName" style="margin-left:8px">' +
      UI.esc(UI.t('save')) + '</button></div></div>';

    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('stats')) + '</div>' +
      '<div class="statrow">' +
      '<div class="stat-box"><div class="stat-num">' + s.stats.played + '</div><div class="stat-lbl">' + UI.esc(UI.t('played')) + '</div></div>' +
      '<div class="stat-box"><div class="stat-num gold">' + s.stats.wins + '</div><div class="stat-lbl">' + UI.esc(UI.t('wins')) + '</div></div>' +
      '<div class="stat-box"><div class="stat-num">' + s.stats.losses + '</div><div class="stat-lbl">' + UI.esc(UI.t('losses')) + '</div></div>' +
      '<div class="stat-box"><div class="stat-num">' + s.stats.draws + '</div><div class="stat-lbl">' + UI.esc(UI.t('draws')) + '</div></div>' +
      '</div>';
    html += '<div class="list-row"><span class="muted">' + UI.esc(UI.t('win_rate')) + '</span><b>' +
      (s.stats.played ? Math.round((s.stats.wins / s.stats.played) * 100) : 0) + '%</b></div>';
    var i;
    for (i = 0; i < Games.list.length; i++) {
      var g = Games.list[i], st = s.played[g.id];
      if (st && st.played) {
        html += '<div class="list-row"><span class="row"><span style="margin-left:6px">' + UI.gameIcon(g.icon, 20) + '</span>' +
          UI.esc(UI.gameMetaText(g.id, 'n')) + '</span>' +
          '<span class="muted" dir="ltr">' + st.wins + ' / ' + st.played + '</span></div>';
      }
    }
    html += '</div>';

    /* achievements */
    var achKeys = ['first_win', 'win5', 'win20', 'all_games', 'streak3', 'level5', 'perfect_xo', 'snake15', 's2048', 'sudoku_win', 'ck_hard', 'bp_500', 'rx_220'];
    var lang = s.lang || 'ar';
    var achPack = (I18N[lang] || I18N.ar).ach;
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('achievements')) + '</div>';
    for (i = 0; i < achKeys.length; i++) {
      var key = achKeys[i];
      var got = !!s.ach[key];
      html += '<div class="list-row"><div class="list-left"><div class="avatar" style="opacity:' + (got ? 1 : 0.4) + '">' +
        UI.icon(got ? 'trophy' : 'lock', 20) + '</div><div><div class="h3" style="font-weight:600">' + UI.esc(achPack[key].n) + '</div>' +
        '<div class="muted">' + UI.esc(achPack[key].d) + '</div></div></div>' +
        (got ? '<span class="badge badge-gold">' + UI.esc(UI.t('unlocked')) + '</span>' : '') + '</div>';
    }
    html += '</div>';

    /* avatar shop */
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('shop')) + '</div><div class="games-grid">';
    for (i = 0; i < avatars.length; i++) {
      var owned = s.owned.indexOf(i) >= 0;
      var equipped = s.avatar === i;
      html += '<div class="gamecard" style="width:calc(25% - 10px);padding:8px">' +
        '<div style="font-size:24px">' + avatars[i] + '</div>' +
        (equipped ? '<div class="badge badge-gold">' + UI.esc(UI.t('equipped')) + '</div>' :
          (owned ? '<button type="button" class="btn btn-sm mt6" data-useav="' + i + '">' + UI.esc(UI.t('use')) + '</button>' :
            '<button type="button" class="btn btn-sm mt6" data-buyav="' + i + '" data-price="' + prices[i] + '"><span dir="ltr">' + prices[i] + ' ' + UI.icon('coin', 11) + '</span></button>')) +
        '</div>';
    }
    html += '</div></div>';

    html += '<div class="card"><div class="list-row" id="goSettings" style="border:0"><span>' + UI.esc(UI.t('settings_title')) + '</span><span>›</span></div>' +
      '<div class="list-row" id="goDev" style="border:0"><span>' + UI.esc(UI.t('dev_title')) + '</span><span>›</span></div></div>';
    html += '</div>';
    html += bottomnav('profile');
    UI.setRoot(html, 'profile', {});

    bindNav();
    var sn = document.getElementById('saveName');
    sn.onclick = function () {
      var inp = document.getElementById('nameInput');
      Store.get().name = (inp.value || '').substring(0, 20);
      Store.save();
      UI.toast(UI.t('save'));
      render('profile', {});
    };
    var buys = document.querySelectorAll('[data-buyav]');
    for (i = 0; i < buys.length; i++) {
      buys[i].onclick = (function (btn) {
        return function () {
          var idx = parseInt(btn.getAttribute('data-buyav'), 10);
          var price = parseInt(btn.getAttribute('data-price'), 10);
          if (Store.buyAvatar(idx, price)) {
            UI.beep('coin');
            render('profile', {});
          } else {
            UI.toast(UI.t('not_enough'));
          }
        };
      })(buys[i]);
    }
    var uses = document.querySelectorAll('[data-useav]');
    for (i = 0; i < uses.length; i++) {
      uses[i].onclick = (function (btn) {
        return function () {
          Store.get().avatar = parseInt(btn.getAttribute('data-useav'), 10);
          Store.save();
          render('profile', {});
        };
      })(uses[i]);
    }
    document.getElementById('goSettings').onclick = function () { UI.go('settings', {}); };
    document.getElementById('goDev').onclick = function () { UI.go('dev', {}); };
  }

  /* ---------------- friends (demo) ---------------- */
  function friends() {
    var html = topbar();
    html += '<div class="wrap">';
    html += '<div class="section-head"><div class="h1">' + UI.esc(UI.t('friends_title')) + '</div>' +
      '<span class="demo-tag">' + UI.esc(UI.t('demo')) + '</span></div>';
    html += '<div class="soon-box"><div class="h3">' + UI.esc(UI.t('friends_soon_title')) + '</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('friends_soon_body')) + '</div></div>';
    var demo = [
      { n: 'Omar', g: '🎮', s: 'online' },
      { n: 'Nour', g: '🎲', s: '5m' },
      { n: 'Yara', g: '♟', s: '1h' }
    ];
    html += '<div class="card">';
    var i;
    for (i = 0; i < demo.length; i++) {
      html += '<div class="list-row"><div class="list-left"><div class="avatar">' + demo[i].g + '</div>' +
        '<div><div class="h3" style="font-weight:600">' + UI.esc(demo[i].n) + '</div>' +
        '<div class="muted">' + UI.esc(demo[i].s) + '</div></div></div>' +
        '<span class="muted">' + UI.esc(UI.t('soon')) + '</span></div>';
    }
    html += '</div>';
    html += '<button type="button" class="btn btn-ghost btn-block" id="addF">' + UI.esc(UI.t('add_friend')) + '. ' + UI.esc(UI.t('soon')) + '</button>';
    html += '</div>';
    html += bottomnav('friends');
    UI.setRoot(html, 'friends', {});
    bindNav();
    document.getElementById('addF').onclick = function () { UI.toast(UI.t('soon')); };
  }

  /* ---------------- chat (demo) ---------------- */
  function chat() {
    var html = topbar();
    html += '<div class="wrap">';
    html += '<div class="section-head"><div class="h1">' + UI.esc(UI.t('chat_title')) + '</div>' +
      '<span class="demo-tag">' + UI.esc(UI.t('demo')) + '</span></div>';
    html += '<div class="soon-box"><div class="h3">' + UI.esc(UI.t('chat_soon_title')) + '</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('chat_soon_body')) + '</div></div>';
    html += '<div class="card">' +
      '<div class="chat-line"><div class="bubble">' + UI.esc('مستعد لمباراة XO؟') + '</div></div>' +
      '<div class="chat-line" style="justify-content:flex-end"><div class="bubble bubble-me">' + UI.esc('يلا، بس أنا هبدأ') + '</div></div>' +
      '<div class="chat-line"><div class="bubble">' + UI.esc('تمام 😄') + '</div></div>' +
      '<div class="chat-input"><input class="input" id="chatIn" type="text" placeholder="' + UI.esc(UI.t('type_message')) + '">' +
      '<button type="button" class="btn btn-sm btn-gold" id="chatSend" style="margin-left:8px">' + UI.esc(UI.t('send')) + '</button></div>' +
      '</div></div>';
    html += bottomnav('chat');
    UI.setRoot(html, 'chat', {});
    bindNav();
    document.getElementById('chatSend').onclick = function () { UI.toast(UI.t('soon')); };
  }

  /* ---------------- Stein AI ---------------- */
  function ai() {
    var html = topbar();
    html += '<div class="wrap">';
    html += '<div class="section-head"><div class="h1">' + UI.esc(UI.t('ai_title')) + '</div></div>';
    html += '<div class="card"><div class="muted">' + UI.esc(UI.t('ai_sub')) + '</div></div>';
    html += '<div class="row mt6" style="flex-wrap:wrap">' +
      '<button type="button" class="btn btn-gold btn-sm" id="aiRec" style="margin:0 4px 8px 4px">' + UI.esc(UI.t('ai_recommend')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="aiRules" style="margin:0 4px 8px 4px">' + UI.esc(UI.t('ai_rules')) + '</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="aiTune" style="margin:0 4px 8px 4px">' + UI.esc(UI.t('ai_tune')) + '</button>' +
      '</div>';
    html += '<div id="aiOut"></div>';
    html += '<div class="card muted mt10">' + UI.esc(UI.t('ai_note')) + '</div>';
    html += '</div>';
    html += bottomnav('home');
    UI.setRoot(html, 'ai', {});
    bindNav();

    var out = document.getElementById('aiOut');
    document.getElementById('aiRec').onclick = function () {
      var recs = SteinAI.recommend();
      var h = '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('ai_recommend')) + '</div>';
      var i;
      for (i = 0; i < recs.length; i++) {
        var g = Games.byId[recs[i].id];
        h += '<div class="list-row"><div class="list-left"><div class="avatar">' + g.icon + '</div>' +
          '<div><div class="h3" style="font-weight:600">' + UI.esc(UI.gameMetaText(g.id, 'n')) + '</div>' +
          '<div class="muted">' + UI.esc(recs[i].reason) + '</div></div></div>' +
          '<button type="button" class="btn btn-sm btn-gold" data-play="' + g.id + '">' + UI.esc(UI.t('play_now')) + '</button></div>';
      }
      h += '</div>';
      out.innerHTML = h;
      var btns = out.querySelectorAll('[data-play]');
      var k;
      for (k = 0; k < btns.length; k++) {
        btns[k].onclick = (function (b) {
          return function () { UI.go('game', { id: b.getAttribute('data-play') }); };
        })(btns[k]);
      }
    };
    document.getElementById('aiRules').onclick = function () {
      out.innerHTML = '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('ai_rules')) + '</div>' +
        SteinAI.rulesPicker() + '<div id="rulesOut" class="muted mt6"></div></div>';
      var picker = out.querySelector('.chiprow');
      picker.onclick = function (ev) {
        var el = ev.target;
        while (el && el !== picker && !el.getAttribute('data-rules')) { el = el.parentNode; }
        if (!el || el === picker) { return; }
        var gid = el.getAttribute('data-rules');
        document.getElementById('rulesOut').innerHTML = '<b>' + UI.esc(UI.gameMetaText(gid, 'n')) + '</b><br>' + UI.esc(SteinAI.rulesFor(gid));
      };
    };
    document.getElementById('aiTune').onclick = function () {
      out.innerHTML = '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('ai_tune')) + '</div>' +
        '<div class="muted">' + SteinAI.tuneText() + '</div></div>';
    };
  }

  /* ---------------- settings ---------------- */
  function settings() {
    var s = Store.get();
    var html = '<div class="topbar"><button type="button" class="btn btn-sm btn-ghost" id="sBack">' +
      UI.esc(UI.t('back')) + '</button><div class="gtitle">' + UI.esc(UI.t('settings_title')) + '</div>' +
      '<div style="width:52px"></div></div>';
    html += '<div class="wrap">';

    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('language')) + '</div><div class="chiprow">' +
      '<button type="button" class="chip' + (s.lang === 'ar' ? ' chip-on' : '') + '" data-lang="ar">' + UI.esc(UI.t('arabic')) + '</button>' +
      '<button type="button" class="chip' + (s.lang === 'en' ? ' chip-on' : '') + '" data-lang="en">English</button>' +
      '</div></div>';

    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('theme')) + '</div><div class="chiprow">' +
      '<button type="button" class="chip' + (s.theme === 'dark' ? ' chip-on' : '') + '" data-theme="dark">' + UI.esc(UI.t('dark')) + '</button>' +
      '<button type="button" class="chip' + (s.theme === 'light' ? ' chip-on' : '') + '" data-theme="light">' + UI.esc(UI.t('light')) + '</button>' +
      '</div><div class="muted">' + UI.esc(UI.t('theme_note')) + '</div></div>';

    function toggleRow(key, label, sub) {
      var on = !!s[key];
      return '<div class="list-row"><div><div class="h3" style="font-weight:600">' + UI.esc(label) + '</div>' +
        (sub ? '<div class="muted">' + UI.esc(sub) + '</div>' : '') + '</div>' +
        '<button type="button" class="btn btn-sm ' + (on ? 'btn-gold' : 'btn-ghost') + '" data-toggle="' + key + '">' +
        UI.esc(on ? UI.t('on') : UI.t('off')) + '</button></div>';
    }

    var volPct = Math.round((typeof s.volume === 'number' ? s.volume : 0.7) * 100);
    html += '<div class="card">' +
      toggleRow('sound', UI.t('sound'), '') +
      toggleRow('vibrate', UI.t('vibration'), '') +
      toggleRow('battery', UI.t('battery'), UI.t('battery_sub')) +
      '<div class="list-row" style="border:0;display:block"><div class="h3" style="font-weight:600;margin-bottom:6px">' +
      UI.esc(UI.t('sound_volume')) + '</div><div class="volrow">' +
      '<input id="volRange" class="volrange" type="range" min="0" max="100" step="5" value="' + volPct + '">' +
      '<span class="badge" id="volVal" dir="ltr">' + volPct + '%</span></div></div>' +
      '</div>';

    html += '<div class="card"><div class="list-row"><div><div class="h3" style="font-weight:600">' +
      UI.esc(UI.t('cloud_save')) + '</div><div class="muted">' + UI.esc(UI.t('storage_note')) + '</div></div>' +
      '<span class="badge">' + UI.esc(UI.t('soon')) + '</span></div>' +
      '<div class="list-row"><div><div class="h3" style="font-weight:600">' + UI.esc(UI.t('settings_games')) + '</div>' +
      '<div class="muted">' + UI.esc(UI.t('built_in')) + '</div></div>' +
      '<span class="badge">' + Games.list.length + '</span></div></div>';

    html += '<div class="card"><button type="button" class="btn btn-block" id="resetBtn" style="color:#F07B7B">' +
      UI.esc(UI.t('reset_data')) + '</button></div>';
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('dev_title')) + '</div>' +
      '<div class="muted">Stein Apps</div>' +
      '<div class="list-row" id="appsRow"><span>Stein Apps</span><span>›</span></div>' +
      '<div class="list-row" id="aboutRow"><span>' +
      UI.esc(UI.t('dev_founder_row')) + '</span><span>›</span></div>' +
      '<div class="list-row" id="licRow" style="border:0"><span>' +
      UI.esc(UI.t('lic_title')) + '</span><span>›</span></div></div>';
    html += '</div>';
    UI.setRoot(html, 'settings', {});
    document.getElementById('sBack').onclick = function () { UI.back(); };

    var wrap = document.querySelector('.wrap');
    wrap.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== wrap && !el.getAttribute('data-lang') && !el.getAttribute('data-theme') && !el.getAttribute('data-toggle')) { el = el.parentNode; }
      if (!el || el === wrap) { return; }
      var lang = el.getAttribute('data-lang'), theme = el.getAttribute('data-theme'), tg = el.getAttribute('data-toggle');
      if (lang) { Store.get().lang = lang; Store.save(); UI.applyTheme(); render('settings', {}); }
      else if (theme) { Store.get().theme = theme; Store.save(); UI.applyTheme(); render('settings', {}); }
      else if (tg) { Store.get()[tg] = !Store.get()[tg]; Store.save(); render('settings', {}); }
    };
    var volRange = document.getElementById('volRange');
    if (volRange) {
      volRange.oninput = function () {
        var v = parseInt(volRange.value, 10) / 100;
        if (isNaN(v)) { v = 0.7; }
        Store.get().volume = v;
        var lbl = document.getElementById('volVal');
        if (lbl) { lbl.innerHTML = volRange.value + '%'; }
      };
      volRange.onchange = function () {
        Store.save();
        if (window.SFX) { SFX.play('score'); }
      };
    }
    document.getElementById('resetBtn').onclick = function () {
      var m = UI.modal({
        title: UI.t('reset_data'),
        body: UI.t('reset_confirm'),
        actions: '<button type="button" class="btn btn-ghost" id="rCancel">' + UI.esc(UI.t('cancel')) + '</button>' +
          '<button type="button" class="btn btn-gold" id="rOk">' + UI.esc(UI.t('ok')) + '</button>'
      });
      document.getElementById('rCancel').onclick = function () { m.close(); };
      document.getElementById('rOk').onclick = function () {
        m.close();
        Store.reset();
        UI.applyTheme();
        UI.resetStack();
        render('home', {});
        UI.toast(UI.t('ok'));
      };
    };
    document.getElementById('aboutRow').onclick = function () { UI.go('dev', {}); };
    var appsRowEl = document.getElementById('appsRow');
    if (appsRowEl) { appsRowEl.onclick = function () { UI.go('devapp', {}); }; }
    document.getElementById('licRow').onclick = function () { UI.go('licenses', {}); };
  }

  /* ---------------- developer ---------------- */
  var DEV_LINKS = [
    { k: 'fb', url: 'https://www.facebook.com/share/1A6xPcqRA9/', label: 'Facebook' },
    { k: 'ig', url: 'https://www.instagram.com/7os.h1?gwpx=MXhka2Nqc2x6YW9xZA==', label: 'Instagram' },
    { k: 'li', url: 'https://www.linkedin.com/in/hossam-megahed-828a95177?utm_source=share_via&utm_content=profile&utm_medium=member_android', label: 'LinkedIn' },
    { k: 'mail', url: 'mailto:hosamk2000@gmail.com', label: 'Email' }
  ];

  function devIcon(k) {
    if (k === 'fb') {
      return '<svg viewBox="0 0 24 24" class="fd-svg"><path d="M13.6 21v-7.1h2.4l.36-2.8h-2.76V9.3c0-.81.22-1.36 1.38-1.36h1.47V5.43c-.25-.03-1.13-.11-2.15-.11-2.13 0-3.58 1.3-3.58 3.69v2.06H8.28v2.8h2.44V21z"/></svg>';
    }
    if (k === 'ig') {
      return '<svg viewBox="0 0 24 24" class="fd-svg"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17.1" cy="6.9" r="1.1"/></svg>';
    }
    if (k === 'li') {
      return '<svg viewBox="0 0 24 24" class="fd-svg"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7.9 10.3v6.1M7.9 7.6v.1M11.6 16.4v-3.6c0-1.1.9-2 2-2s2 .9 2 2v3.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" class="fd-svg"><rect x="3" y="5.5" width="18" height="13" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.6 7l8.4 6 8.4-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  }

  function openLink(url) {
    try {
      if (window.NativeBridge && window.NativeBridge.openUrl) { window.NativeBridge.openUrl(url); return; }
    } catch (e) { /* fall through */ }
    try { window.open(url, '_blank'); } catch (e2) { UI.toast(url); }
  }

  function dev() {
    var VERSION = (window.APP_VERSION || '0.1.0');
    var interests = [UI.t('fd_i1'), UI.t('fd_i2'), UI.t('fd_i3'), UI.t('fd_i4'), UI.t('fd_i5'), UI.t('fd_i6'), UI.t('fd_i7')];
    var li = '', i;
    for (i = 0; i < interests.length; i++) { li += '<li>' + UI.esc(interests[i]) + '</li>'; }
    var links = '', j;
    for (j = 0; j < DEV_LINKS.length; j++) {
      links += '<button type="button" class="fd-link" data-url="' + DEV_LINKS[j].url + '">' +
        devIcon(DEV_LINKS[j].k) + '<span>' + UI.esc(DEV_LINKS[j].label) + '</span></button>';
    }

    var html = '<div class="topbar"><button type="button" class="btn btn-sm btn-ghost" id="dBack">' +
      UI.esc(UI.t('back')) + '</button><div class="gtitle">' + UI.esc(UI.t('dev_title')) + '</div>' +
      '<div style="width:52px"></div></div>';
    html += '<div class="wrap"><div class="devbox mt10">' +
      '<div class="fd-portrait"><img src="assets/founder.jpg" alt="Eng. Hossam Megahed"></div>' +
      '<div class="fd-name">' + UI.esc(UI.t('fd_name')) + '</div>' +
      '<div class="fd-role">' + UI.esc(UI.t('fd_role')) + '</div>' +
      '<div class="fd-body">' + UI.esc(UI.t('fd_intro')) + '</div>' +
      '<ul class="fd-list">' + li + '</ul>' +
      '<div class="fd-body">' + UI.esc(UI.t('fd_vision')) + '</div>' +
      '<div class="fd-body">' + UI.esc(UI.t('fd_appline')) + '</div>' +
      '<div class="fd-quote">“' + UI.esc(UI.t('fd_quote')) + '”</div>' +
      '<div class="fd-quote-by">— ' + UI.esc(UI.t('fd_name')) + '</div>' +
      '<div class="fd-hand">' + UI.esc(UI.t('fd_sign')) + '</div>' +
      '<div class="fd-made">' + UI.esc(UI.t('fd_made')) + '</div>' +
      '<div class="fd-contact"><div class="fd-contact-t">' + UI.esc(UI.t('fd_contact')) + '</div>' +
      '<div class="fd-contact-n">' + UI.esc(UI.t('fd_name')) + '</div>' +
      '<div class="fd-owner">' + UI.esc(UI.t('fd_owner')) + '</div>' +
      '<div class="fd-contact-s">' + UI.esc(UI.t('fd_contact_sub')) + '</div>' +
      '<div class="fd-links">' + links + '</div></div>' +
      '<div class="muted mt14 center"><span dir="ltr">© 2026 Stein Apps</span> · ' + UI.esc(UI.t('dev_rights')) + '</div>' +
      '</div>';
    html += '<div class="card mt14"><div class="h3 mb6">' + UI.esc(UI.t('about_app')) + '</div>' +
      '<div class="muted"><span dir="ltr">Stein Games v' + UI.esc(VERSION) + '</span> · ' + (Games.list ? Games.list.length : 0) + ' ' + UI.esc(UI.t('games_count')) + '</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('dev_publisher')) + ' · Stein Apps</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('built_in')) + '</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('storage_note')) + '</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('words_credit')) + '</div></div>';
    html += '</div>';
    UI.setRoot(html, 'dev', {});
    document.getElementById('dBack').onclick = function () { UI.back(); };
    var btns = document.querySelectorAll('.fd-link'), k;
    for (k = 0; k < btns.length; k++) {
      btns[k].onclick = function () { openLink(this.getAttribute('data-url')); };
    }
  }


  /* ---------------- Stein Apps (developer page) ---------------- */
  var STEIN_APPS = ['Stein Viewer', 'Stein Browser', 'Stein Games', 'Stein Weather',
    'Stein Downloader', 'Maya Panel', 'Rio AI', 'Hos AI'];

  function devapp() {
    var i, rows = '', links = '';
    for (i = 0; i < STEIN_APPS.length; i++) {
      rows += '<div class="list-row"' + (i === STEIN_APPS.length - 1 ? ' style="border:0"' : '') +
        '><span>' + UI.esc(STEIN_APPS[i]) + '</span></div>';
    }
    for (i = 0; i < DEV_LINKS.length; i++) {
      links += '<button type="button" class="fd-link" data-url="' + UI.esc(DEV_LINKS[i].url) + '" aria-label="' +
        UI.esc(DEV_LINKS[i].label) + '">' + devIcon(DEV_LINKS[i].k) + '</button>';
    }
    var html = '<div class="topbar"><button type="button" class="btn btn-sm btn-ghost" id="aBack">' +
      UI.esc(UI.t('back')) + '</button><div class="gtitle">Stein Apps</div>' +
      '<div style="width:52px"></div></div>';
    html += '<div class="wrap"><div class="card mt10"><div class="h3">Stein Apps</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('devapp_role')) + '</div></div>';
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('devapp_apps')) + '</div>' + rows + '</div>';
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('devapp_site')) + '</div>' +
      '<div class="list-row" id="siteRow" style="border:0"><span dir="ltr" style="font-size:12px">hossam-megahed.github.io/eng-h-apps</span><span>›</span></div></div>';
    html += '<div class="card"><div class="fd-links">' + links + '</div></div>';
    html += '<div class="muted mt14 center"><span dir="ltr">© 2026 Stein Apps</span> · ' + UI.esc(UI.t('dev_rights')) + '</div>';
    html += '</div>';
    UI.setRoot(html, 'devapp', {});
    document.getElementById('aBack').onclick = function () { UI.back(); };
    document.getElementById('siteRow').onclick = function () { openLink(SITE_URL); };
    var btns = document.querySelectorAll('.fd-link'), k;
    for (k = 0; k < btns.length; k++) {
      btns[k].onclick = function () { openLink(this.getAttribute('data-url')); };
    }
  }

  var SITE_URL = 'https://hossam-megahed.github.io/eng-h-apps/';

  function isAndroid() { return /Android/i.test(navigator.userAgent); }


  /* ---------------- licences ---------------- */
  function licenses() {
    var MIT = 'MIT License\n\nCopyright (c) Liam Brummitt and contributors.\n\n' +
      'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and ' +
      'associated documentation files (the "Software"), to deal in the Software without restriction, including ' +
      'without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell ' +
      'copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the ' +
      'following conditions:\n\nThe above copyright notice and this permission notice shall be included in all ' +
      'copies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ' +
      'ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR ' +
      'A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ' +
      'ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, ' +
      'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.';

    var html = '<div class="topbar"><button type="button" class="btn btn-sm btn-ghost" id="lBack">' +
      UI.esc(UI.t('back')) + '</button><div class="gtitle">' + UI.esc(UI.t('lic_title')) + '</div>' +
      '<div style="width:52px"></div></div>';
    html += '<div class="wrap">';
    html += '<div class="card mt10"><div class="h3 mb6">' + UI.esc(UI.t('lic_libs')) + '</div>' +
      '<div class="h3" style="font-weight:600">Matter.js 0.20.0. MIT</div>' +
      '<div class="muted mt6">' + UI.esc(UI.t('lic_engine')) + '</div>' +
      '<pre class="lic-text">' + UI.esc(MIT) + '</pre></div>';
    html += '<div class="card"><div class="h3 mb6">' + UI.esc(UI.t('lic_art')) + '</div>' +
      '<div class="muted">' + UI.esc(UI.t('lic_art_body')) + '</div></div>';
    html += '<div class="card"><div class="muted">' + UI.esc(UI.t('lic_note')) + '</div></div>';
    html += '</div>';
    UI.setRoot(html, 'licenses', {});
    document.getElementById('lBack').onclick = function () { UI.back(); };
  }

  /* ---------------- dispatcher ---------------- */
  function render(name, params, isBack) {
    if (name !== 'game') { GamesShell.unmount(); }
    if (name === 'home') { home(); }
    else if (name === 'games') { games(); }
    else if (name === 'game') { GamesShell.screen(params || {}); }
    else if (name === 'profile') { profile(); }
    else if (name === 'friends') { friends(); }
    else if (name === 'chat') { chat(); }
    else if (name === 'ai') { ai(); }
    else if (name === 'settings') { settings(); }
    else if (name === 'dev') { dev(); }
    else if (name === 'devapp') { devapp(); }
    else if (name === 'licenses') { licenses(); }
    else { home(); }
  }

  return { render: render, navTo: navTo };
})();
