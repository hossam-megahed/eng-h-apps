/* Brawlbots: two bots, one arena, missile aim and jumps, turn by turn against the computer. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.brawlbots = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var cfg = {
      easy: { hp: 100, aim: 0.55, dmg: 10, pace: 1500 },
      medium: { hp: 110, aim: 0.68, dmg: 13, pace: 1200 },
      hard: { hp: 120, aim: 0.82, dmg: 16, pace: 950 }
    }[diff] || { hp: 110, aim: 0.68, dmg: 13, pace: 1200 };

    var meHp = cfg.hp, foeHp = cfg.hp, over = false, turn = 'me', busy = false;
    var aiming = false, aimVal = 0, aimDir = 1, aimTimer = null, aiTimer = null, jumped = false;
    var myShots = 0, myHits = 0;

    function status() {
      if (over) { return; }
      var who = turn === 'me' ? UI.t('your_turn') : UI.t('ai_turn');
      api.status(UI.t('bw_you') + ' ' + meHp + '  ·  ' + UI.t('bw_foe') + ' ' + foeHp + '  ·  ' + who);
    }

    function botSvg(mine, hurt) {
      var body = mine ? '#4ED07C' : '#E86A5D';
      var dark = mine ? '#1E6F3A' : '#8A3A2E';
      return '<svg viewBox="0 0 60 70" width="60" height="70">' +
        '<rect x="14" y="22" width="32" height="30" rx="7" fill="' + body + '"/>' +
        '<rect x="22" y="8" width="16" height="14" rx="5" fill="' + dark + '"/>' +
        '<circle cx="26" cy="15" r="2.6" fill="#0E1420"/><circle cx="34" cy="15" r="2.6" fill="#0E1420"/>' +
        '<rect x="8" y="30" width="8" height="16" rx="4" fill="' + dark + '"/>' +
        '<rect x="44" y="30" width="8" height="16" rx="4" fill="' + dark + '"/>' +
        '<rect x="18" y="52" width="9" height="12" rx="4" fill="' + dark + '"/>' +
        '<rect x="33" y="52" width="9" height="12" rx="4" fill="' + dark + '"/>' +
        (hurt ? '<circle cx="30" cy="37" r="12" fill="rgba(240,123,123,0.45)"/>' : '') +
        '</svg>';
    }

    function bar(hp, cls) {
      var pct = Math.max(0, Math.round((hp / cfg.hp) * 100));
      return '<div class="bw-bar ' + cls + '"><i style="width:' + pct + '%"></i></div>';
    }

    function render() {
      var html = '<div class="bw-wrap">';
      html += '<div class="bw-side"><div class="bw-name">' + UI.esc(UI.t('bw_foe')) + '</div>' +
        bar(foeHp, 'bw-bar-foe') + '<div class="bw-hp" dir="ltr">' + foeHp + ' / ' + cfg.hp + '</div></div>';
      html += '<div class="bw-arena" id="bwArena">' +
        '<div class="bw-bot bw-bot-foe" id="bwFoe">' + botSvg(false, false) + '</div>' +
        '<div class="bw-mid" id="bwMid"></div>' +
        '<div class="bw-bot bw-bot-me" id="bwMe">' + botSvg(true, false) + '</div>' +
        '</div>';
      html += '<div class="bw-side"><div class="bw-name">' + UI.esc(UI.t('bw_you')) + '</div>' +
        bar(meHp, 'bw-bar-me') + '<div class="bw-hp" dir="ltr">' + meHp + ' / ' + cfg.hp + '</div></div>';
      if (aiming) {
        html += '<div class="bw-aim"><div class="bw-aim-track" id="bwTrack"><i id="bwMark"></i><b class="bw-centre"></b></div>' +
          '<button type="button" class="bw-fire" id="bwFire">' + UI.esc(UI.t('bw_fire')) + '</button></div>';
      } else {
        html += '<div class="bw-actions">' +
          '<button type="button" class="bw-btn' + (turn === 'me' && !over ? '' : ' bw-off') + '" id="bwMissile">' + UI.esc(UI.t('bw_missile')) + '</button>' +
          '<button type="button" class="bw-btn bw-btn-ghost' + (turn === 'me' && !over ? '' : ' bw-off') + '" id="bwJump">' + UI.esc(UI.t('bw_jump')) + '</button>' +
          '</div>';
      }
      html += '</div>';
      root.innerHTML = html;
      if (root.parentNode && root.parentNode.className.indexOf('bw-host') < 0) {
        root.parentNode.className += ' bw-host';
      }
      var mb = root.querySelector('#bwMissile');
      if (mb) { mb.onclick = function () { startAim(); }; }
      var jb = root.querySelector('#bwJump');
      if (jb) { jb.onclick = function () { doJump(); }; }
      var fb = root.querySelector('#bwFire');
      if (fb) { fb.onclick = function () { fire(); }; }
      if (aiming) { placeMark(); }
    }

    function placeMark() {
      var mk = root.querySelector('#bwMark');
      if (mk) { mk.style.left = Math.round(aimVal * 100) + '%'; }
    }

    function startAim() {
      if (over || turn !== 'me' || busy) { return; }
      aiming = true; aimVal = 0; aimDir = 1;
      render();
      if (aimTimer) { window.clearInterval(aimTimer); }
      aimTimer = window.setInterval(function () {
        aimVal += 0.022 * aimDir;
        if (aimVal >= 1) { aimVal = 1; aimDir = -1; }
        if (aimVal <= 0) { aimVal = 0; aimDir = 1; }
        placeMark();
      }, 16);
    }

    function fire() {
      if (!aiming) { return; }
      aiming = false;
      if (aimTimer) { window.clearInterval(aimTimer); aimTimer = null; }
      /* the closer the marker stops to the middle, the harder the hit */
      var off = Math.abs(aimVal - 0.5) * 2;
      var power = Math.max(0.25, 1 - off);
      var dmg = Math.round(cfg.dmg * (0.7 + power * 1.5));
      var hit = Math.random() < (0.55 + power * 0.4);
      myShots++;
      if (hit) { myHits++; foeHp = Math.max(0, foeHp - dmg); UI.beep('score'); }
      else { UI.beep('lose'); }
      shootAnim(true, hit);
      render(); status();
      if (foeHp === 0) { win(); return; }
      turn = 'foe';
      render(); status();
      aiTimer = window.setTimeout(aiTurn, 850);
    }

    function doJump() {
      if (over || turn !== 'me' || busy) { return; }
      jumped = true;
      UI.beep('tap');
      var meEl = root.querySelector('#bwMe');
      if (meEl) { meEl.className += ' bw-leap'; }
      turn = 'foe';
      status();
      aiTimer = window.setTimeout(aiTurn, 800);
    }

    function shootAnim(mine, hit) {
      var arena = root.querySelector('#bwArena');
      if (!arena) { return; }
      var shot = document.createElement('div');
      shot.className = 'bw-shot' + (mine ? '' : ' bw-shot-foe') + (hit ? ' bw-shot-hit' : '');
      arena.appendChild(shot);
      window.setTimeout(function () {
        if (shot && shot.parentNode) { shot.parentNode.removeChild(shot); }
      }, 520);
    }

    function aiTurn() {
      if (over) { return; }
      var hit = Math.random() < cfg.aim;
      var dmg = Math.round(cfg.dmg * (0.8 + Math.random() * 0.7));
      if (jumped) { dmg = Math.round(dmg * 0.45); jumped = false; }
      if (hit) { meHp = Math.max(0, meHp - dmg); UI.beep('lose'); }
      shootAnim(false, hit);
      render(); status();
      if (meHp === 0) { lose(); return; }
      turn = 'me';
      render(); status();
    }

    function win() {
      over = true;
      if (aiTimer) { window.clearTimeout(aiTimer); }
      if (aimTimer) { window.clearInterval(aimTimer); }
      var title = UI.t('you_win');
      api.status(title + '  ·  ' + UI.t('bw_you') + ' ' + meHp + '  ·  ' + UI.t('bw_foe') + ' 0', 'status-win');
      api.finish({ outcome: 'win', title: title, sub: UI.t('bw_you') + ' ' + meHp + '  ·  ' + UI.t('bw_foe') + ' 0' });
    }

    function lose() {
      over = true;
      if (aiTimer) { window.clearTimeout(aiTimer); }
      if (aimTimer) { window.clearInterval(aimTimer); }
      var title = UI.t('you_lose');
      api.status(title + '  ·  ' + UI.t('bw_you') + ' 0  ·  ' + UI.t('bw_foe') + ' ' + foeHp, 'status-lose');
      api.finish({ outcome: 'lose', title: title, sub: UI.t('bw_you') + ' 0  ·  ' + UI.t('bw_foe') + ' ' + foeHp });
    }

    window.__bwState = function () {
      return { me: meHp, foe: foeHp, turn: turn, over: over, aiming: aiming, jumped: jumped, shots: myShots, hits: myHits };
    };
    window.__bwAim = function () { startAim(); };
    window.__bwFireAt = function (v) { if (!aiming) { startAim(); } aimVal = v; fire(); };
    window.__bwJump = function () { doJump(); };
    window.__bwAi = function () { aiTurn(); };

    render(); status();

    return {
      hint: function () { UI.toast(UI.t('bw_hint')); },
      destroy: function () {
        over = true;
        if (aiTimer) { window.clearTimeout(aiTimer); }
        if (aimTimer) { window.clearInterval(aimTimer); }
      }
    };
  }
};
