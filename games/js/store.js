/* Stein Games - local state, coins, XP, missions, achievements. ES5 only. */
var Store = (function () {
  var KEY = 'stein_games_state_v1';
  var bridge = window.NativeBridge || null;
  var S = null;

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function yesterdayKey() {
    var d = new Date();
    d.setDate(d.getDate() - 1);
    return ymd(d);
  }

  function defaults() {
    return {
      v: 1,
      lang: 'ar',
      theme: 'dark',
      sound: true,
      volume: 0.7,
      vibrate: true,
      battery: false,
      coins: 120,
      xp: 0,
      avatar: 0,
      owned: [0],
      name: '',
      created: new Date().getTime(),
      played: {},
      stats: { played: 0, wins: 0, losses: 0, draws: 0 },
      best: { snake: 0, g2048: 0, memoryMoves: 0, sudokuTime: 0 },
      daily: { last: '', streak: 0, claimedToday: false },
      missions: { date: '', prog: { play3: 0, win2: 0, variety: [] }, claimed: {} },
      ach: {},
      seenMissions: false
    };
  }

  function merge(base, loaded) {
    var k;
    for (k in loaded) {
      if (loaded.hasOwnProperty(k)) {
        if (loaded[k] !== null && typeof loaded[k] === 'object' && !(loaded[k] instanceof Array) &&
            base[k] && typeof base[k] === 'object' && !(base[k] instanceof Array)) {
          merge(base[k], loaded[k]);
        } else {
          base[k] = loaded[k];
        }
      }
    }
    return base;
  }

  function load() {
    var raw = null;
    try {
      if (bridge && bridge.load) { raw = bridge.load(); }
      else { raw = window.localStorage.getItem(KEY); }
    } catch (e) { raw = null; }
    S = defaults();
    if (raw) {
      try { merge(S, JSON.parse(raw)); } catch (e2) { S = defaults(); }
    }
    rollDay();
    return S;
  }

  function save() {
    var raw;
    try { raw = JSON.stringify(S); } catch (e) { return; }
    try {
      if (bridge && bridge.save) { bridge.save(raw); }
      else { window.localStorage.setItem(KEY, raw); }
    } catch (e2) { /* ignore */ }
  }

  /* Reset daily missions when the date changes */
  function rollDay() {
    var t = todayKey();
    if (!S.missions || S.missions.date !== t) {
      S.missions = { date: t, prog: { play3: 0, win2: 0, variety: [] }, claimed: {} };
    }
    if (S.daily.last !== t) { S.daily.claimedToday = false; }
  }

  function get() { if (!S) { load(); } return S; }

  function levelInfo() {
    var s = get();
    var lvl = 1 + Math.floor(s.xp / 200);
    var inLevel = s.xp % 200;
    return { level: lvl, xpIn: inLevel, need: 200, pct: Math.round((inLevel / 200) * 100) };
  }

  function addCoins(n) { var s = get(); s.coins += n; if (s.coins < 0) { s.coins = 0; } save(); }
  function spend(n) {
    var s = get();
    if (s.coins < n) { return false; }
    s.coins -= n; save(); return true;
  }
  function addXp(n) {
    var before = levelInfo().level;
    var s = get();
    s.xp += n; save();
    var after = levelInfo().level;
    return after > before ? after : 0;
  }

  function missionDefs() {
    return [
      { id: 'play3', goal: 3, reward: 60 },
      { id: 'win2', goal: 2, reward: 80 },
      { id: 'variety', goal: 2, reward: 50 }
    ];
  }
  function missionProgress(id) {
    var s = get();
    if (id === 'variety') { return s.missions.prog.variety.length; }
    return s.missions.prog[id] || 0;
  }
  function missionClaimed(id) { var s = get(); return !!s.missions.claimed[id]; }
  function claimMission(id) {
    var defs = missionDefs(), i, d = null;
    for (i = 0; i < defs.length; i++) { if (defs[i].id === id) { d = defs[i]; } }
    if (!d) { return 0; }
    if (missionClaimed(id)) { return 0; }
    if (missionProgress(id) < d.goal) { return 0; }
    get().missions.claimed[id] = true;
    addCoins(d.reward);
    return d.reward;
  }

  function dailyRewardAmount() {
    var s = get();
    var next = (s.daily.last === yesterdayKey()) ? s.daily.streak + 1 : 1;
    return 40 + 10 * Math.min(next, 7);
  }
  function claimDaily() {
    var s = get();
    if (s.daily.claimedToday) { return 0; }
    var amount = dailyRewardAmount();
    if (s.daily.last === yesterdayKey()) { s.daily.streak = s.daily.streak + 1; }
    else { s.daily.streak = 1; }
    s.daily.last = todayKey();
    s.daily.claimedToday = true;
    s.coins += amount;
    save();
    checkAch();
    return amount;
  }

  /* outcome: 'win' | 'lose' | 'draw'; ctx: {mode, diff, gameId, score} */
  function recordGame(gameId, outcome, ctx) {
    var s = get();
    ctx = ctx || {};
    if (!s.played[gameId]) { s.played[gameId] = { played: 0, wins: 0 }; }
    s.played[gameId].played += 1;
    s.stats.played += 1;
    if (outcome === 'win') { s.stats.wins += 1; s.played[gameId].wins += 1; }
    else if (outcome === 'lose') { s.stats.losses += 1; }
    else { s.stats.draws += 1; }

    s.missions.prog.play3 = (s.missions.prog.play3 || 0) + 1;
    if (outcome === 'win') { s.missions.prog.win2 = (s.missions.prog.win2 || 0) + 1; }
    var v = s.missions.prog.variety || [];
    if (v.indexOf(gameId) < 0) { v.push(gameId); s.missions.prog.variety = v; }

    var coins = outcome === 'win' ? 40 : (outcome === 'draw' ? 15 : 6);
    var xp = outcome === 'win' ? 30 : (outcome === 'draw' ? 12 : 6);
    s.coins += coins;
    s.xp += xp;
    save();
    var lvlUp = 0;
    var lv = levelInfo().level;
    if (lv > (ctx.prevLevel || 1)) { lvlUp = lv; }
    checkAch();
    return { coins: coins, xp: xp, level: levelInfo() };
  }

  function unlockAch(id) {
    var s = get();
    if (s.ach[id]) { return false; }
    s.ach[id] = new Date().getTime();
    save();
    return true;
  }
  function checkAch() {
    var s = get(), newly = [];
    if (s.stats.wins >= 1 && unlockAch('first_win')) { newly.push('first_win'); }
    if (s.stats.wins >= 5 && unlockAch('win5')) { newly.push('win5'); }
    if (s.stats.wins >= 20 && unlockAch('win20')) { newly.push('win20'); }
    var all = true, k;
    for (k in Games.byId) {
      if (Games.byId.hasOwnProperty(k) && !s.played[k]) { all = false; }
    }
    if (all && unlockAch('all_games')) { newly.push('all_games'); }
    if (s.daily.streak >= 3 && unlockAch('streak3')) { newly.push('streak3'); }
    if (levelInfo().level >= 5 && unlockAch('level5')) { newly.push('level5'); }
    return newly;
  }

  function buyAvatar(idx, price) {
    var s = get();
    if (s.owned.indexOf(idx) >= 0) { return true; }
    if (s.coins < price) { return false; }
    s.coins -= price;
    s.owned.push(idx);
    s.avatar = idx;
    save();
    return true;
  }

  function reset() {
    S = defaults();
    save();
  }

  return {
    load: load, save: save, get: get, levelInfo: levelInfo,
    addCoins: addCoins, spend: spend, addXp: addXp,
    missionDefs: missionDefs, missionProgress: missionProgress,
    missionClaimed: missionClaimed, claimMission: claimMission,
    dailyRewardAmount: dailyRewardAmount, claimDaily: claimDaily,
    recordGame: recordGame, unlockAch: unlockAch, checkAch: checkAch,
    buyAvatar: buyAvatar, reset: reset, todayKey: todayKey
  };
})();
