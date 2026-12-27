/* Mastermind: break a four-peg colour code in ten guesses. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.mastermind = {
  start: function (root, opts, api) {
    var diff = opts.diff || 'medium';
    var COLORS = ['#E86A5D', '#E8B84B', '#4ED07C', '#6FB1E8', '#B98CFF', '#F2F5F9'];
    var N = 4, ROWS = diff === 'easy' ? 8 : 10, tries = 0, over = false;
    var secret = [], cur = [], rows = [];

    function T(k) { return UI.t(k); }
    function pickSecret() {
      var s = [], i;
      for (i = 0; i < N; i++) { s.push(Math.floor(Math.random() * COLORS.length)); }
      return s;
    }
    function score(guess, code) {
      var black = 0, white = 0, usedG = [0, 0, 0, 0], usedC = [0, 0, 0, 0], i, j;
      for (i = 0; i < N; i++) {
        if (guess[i] === code[i]) { black++; usedG[i] = 1; usedC[i] = 1; }
      }
      for (i = 0; i < N; i++) {
        if (usedG[i]) { continue; }
        for (j = 0; j < N; j++) {
          if (usedC[j] || guess[i] !== code[j]) { continue; }
          white++; usedC[j] = 1; break;
        }
      }
      return { black: black, white: white };
    }

    secret = pickSecret();

    root.innerHTML = '<div class="md-wrap">' +
      '<div class="md-secret" id="mmsecret"></div>' +
      '<div class="md-rows" id="mmrows"></div>' +
      '<div class="md-pal" id="mmpal"></div>' +
      '<div class="md-bar"><button type="button" class="md-go" id="mmgo">' + T('mm_check') + '</button>' +
      '<button type="button" class="md-del" id="mmdel">' + T('mm_clear') + '</button></div>' +
      '</div>';

    var secretEl = root.querySelector('#mmsecret'), rowsEl = root.querySelector('#mmrows');
    var palEl = root.querySelector('#mmpal');
    var goEl = root.querySelector('#mmgo'), delEl = root.querySelector('#mmdel');

    function pegHtml(ci, cls) {
      if (ci === null || ci === undefined || ci < 0) { return '<span class="md-peg md-peg-empty ' + (cls || '') + '"></span>'; }
      return '<span class="md-peg ' + (cls || '') + '" style="background:' + COLORS[ci] + '"></span>';
    }

    function render() {
      var i, j, h = '';
      h = '<span class="md-lbl">' + T('mm_code') + '</span>';
      for (i = 0; i < N; i++) { h += pegHtml(over ? secret[i] : null, 'md-peg-q'); }
      secretEl.innerHTML = h;

      h = '';
      for (i = 0; i < ROWS; i++) {
        var r = rows[i];
        h += '<div class="md-row' + (i === tries && !over ? ' md-row-on' : '') + '">';
        h += '<span class="md-num">' + (i + 1) + '</span>';
        for (j = 0; j < N; j++) {
          h += pegHtml(r ? r.guess[j] : (i === tries && !over ? (cur[j] === undefined ? null : cur[j]) : null), r ? '' : 'md-peg-cur');
        }
        if (r) {
          var k, fb = '';
          for (k = 0; k < r.black; k++) { fb += '<span class="md-fb md-fb-b"></span>'; }
          for (k = 0; k < r.white; k++) { fb += '<span class="md-fb md-fb-w"></span>'; }
          for (k = r.black + r.white; k < N; k++) { fb += '<span class="md-fb md-fb-n"></span>'; }
          h += '<span class="md-fbs">' + fb + '</span>';
        } else {
          h += '<span class="md-fbs"></span>';
        }
        h += '</div>';
      }
      rowsEl.innerHTML = h;

      h = '';
      for (i = 0; i < COLORS.length; i++) {
        h += '<button type="button" class="md-palbtn" data-c="' + i + '" style="background:' + COLORS[i] + '"></button>';
      }
      palEl.innerHTML = h;

      goEl.disabled = cur.length < N || over;
      goEl.className = 'md-go' + (cur.length < N || over ? ' md-go-off' : '');

      if (!over) {
        api.status(T('mm_try') + ' ' + (tries + 1) + '/' + ROWS);
      }
    }

    palEl.onclick = function (ev) {
      var el = ev.target;
      if (!el || !el.getAttribute) { return; }
      var c = el.getAttribute('data-c');
      if (c === null || over) { return; }
      if (cur.length >= N) { SFX.play('reject'); return; }
      cur.push(parseInt(c, 10));
      SFX.play('tap');
      render();
    };
    delEl.onclick = function () {
      if (over) { return; }
      cur.pop();
      SFX.play('tap');
      render();
    };
    goEl.onclick = function () {
      if (over || cur.length < N) { return; }
      var sc = score(cur, secret);
      rows[tries] = { guess: cur.slice(0), black: sc.black, white: sc.white };
      tries++;
      cur = [];
      SFX.play('place');
      if (sc.black === N) {
        over = true;
        render();
        SFX.play('win');
        api.finish({ outcome: 'win', title: T('mm_solved'), sub: T('mm_try') + ' ' + tries + '/' + ROWS });
        return;
      }
      if (tries >= ROWS) {
        over = true;
        render();
        SFX.play('lose');
        api.finish({ outcome: 'lose', title: T('mm_failed'), sub: T('mm_code') + ' ' + T('mm_shown') });
        return;
      }
      render();
    };

    window.__mmState = function () { return { secret: secret.slice(0), cur: cur.slice(0), tries: tries, over: over, rows: rows.length }; };
    window.__mmSolve = function () {
      var k;
      for (k = 0; k < N; k++) { cur.push(secret[k]); }
      render();
      goEl.onclick();
      return window.__mmState();
    };

    render();
    return { destroy: function () { } };
  }
};
