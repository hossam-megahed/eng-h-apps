/* Snake - solo arcade. 15 apples to win. ES5 only. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.snake = {
  start: function (root, opts, api) {
    var N = 17;
    var TARGET = 15;
    var diff = opts.diff || 'medium';
    var speed = diff === 'easy' ? 240 : (diff === 'hard' ? 110 : 165);
    var snake = [[8, 8], [8, 9], [8, 10]];
    var dir = [0, -1]; /* row delta, col delta */
    var queue = [];
    var food = null;
    var eaten = 0, over = false, timer = null, paused = false;

    root.innerHTML = '' +
      '<div class="snake-wrap"><div class="snake-grid" id="snkgrid"></div>' +
      '<div class="dpad">' +
      '<div class="dpad-row"><button type="button" class="dpad-btn" data-sdir="up">&#9650;</button></div>' +
      '<div class="dpad-row"><button type="button" class="dpad-btn" data-sdir="left">&#9664;</button>' +
      '<button type="button" class="dpad-btn" data-sdir="pause">&#10074;&#10074;</button>' +
      '<button type="button" class="dpad-btn" data-sdir="right">&#9654;</button></div>' +
      '<div class="dpad-row"><button type="button" class="dpad-btn" data-sdir="down">&#9660;</button></div>' +
      '</div></div>';
    var gridEl = root.querySelector('#snkgrid');

    var cells = [], i;
    for (i = 0; i < N * N; i++) { cells.push(null); }

    function buildGrid() {
      var html = '', k;
      for (k = 0; k < N * N; k++) { html += '<div class="snake-cell"></div>'; }
      gridEl.innerHTML = html;
      var kids = gridEl.children;
      for (k = 0; k < kids.length; k++) { cells[k] = kids[k]; }
    }

    function occupied(r, c) {
      var k;
      for (k = 0; k < snake.length; k++) { if (snake[k][0] === r && snake[k][1] === c) { return true; } }
      return false;
    }

    function placeFood() {
      var tries = 0;
      do {
        food = [Math.floor(Math.random() * N), Math.floor(Math.random() * N)];
        tries++;
      } while (occupied(food[0], food[1]) && tries < 500);
    }

    function render() {
      var k;
      for (k = 0; k < N * N; k++) { if (cells[k]) { cells[k].innerHTML = ''; } }
      for (k = 0; k < snake.length; k++) {
        var idx = snake[k][0] * N + snake[k][1];
        if (cells[idx]) {
          cells[idx].innerHTML = '<div class="snake-body' + (k === 0 ? ' snake-head' : '') + '"></div>';
        }
      }
      if (food) {
        var fi = food[0] * N + food[1];
        if (cells[fi] && !(snake[0][0] === food[0] && snake[0][1] === food[1])) {
          cells[fi].innerHTML = '<div class="snake-body snake-food fx-food-pulse"></div>';
        }
      }
      api.status(UI.t('apples') + ': ' + eaten + '/' + TARGET + '  \u00b7  ' + UI.t('snake_len') + ': ' + snake.length);
    }

    function die() {
      if (over) { return; }
      over = true;
      if (timer) { window.clearInterval(timer); timer = null; }
      if (snake[0]) {
        var idx = snake[0][0] * N + snake[0][1];
        if (cells[idx]) { cells[idx].innerHTML = '<div class="snake-body snake-hit"></div>'; }
      }
      UI.beep('lose'); UI.vibrate(40);
      var best = Store.get().best.snake || 0;
      if (eaten > best) { Store.get().best.snake = eaten; Store.save(); }
      api.status(UI.t('you_lose') + '. ' + UI.t('apples') + ': ' + eaten, 'status-lose');
      api.finish({ outcome: 'lose', title: UI.t('you_lose'), sub: UI.t('apples') + ': ' + eaten });
    }

    function win() {
      over = true;
      if (timer) { window.clearInterval(timer); timer = null; }
      Store.unlockAch('snake15');
      var best = Store.get().best.snake || 0;
      if (eaten > best) { Store.get().best.snake = eaten; Store.save(); }
      UI.beep('win'); UI.vibrate(40);
      api.status(UI.t('you_win') + '. ' + UI.t('apples') + ': ' + eaten, 'status-win');
      api.finish({ outcome: 'win', title: UI.t('you_win'), sub: UI.t('apples') + ': ' + eaten });
    }

    function tick() {
      if (over || paused) { return; }
      if (queue.length) { dir = queue.shift(); }
      var head = snake[0];
      var nr = head[0] + dir[0], nc = head[1] + dir[1];
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) { die(); return; }
      /* tail moves away, so its cell is free unless we grow */
      var tail = snake[snake.length - 1];
      var willEat = (food && food[0] === nr && food[1] === nc);
      if (!willEat) {
        var k;
        for (k = 0; k < snake.length - 1; k++) {
          if (snake[k][0] === nr && snake[k][1] === nc) { die(); return; }
        }
      } else {
        var k2;
        for (k2 = 0; k2 < snake.length; k2++) {
          if (snake[k2][0] === nr && snake[k2][1] === nc) { die(); return; }
        }
      }
      snake.unshift([nr, nc]);
      if (willEat) {
        eaten++;
        UI.beep('eat'); UI.vibrate(12);
        if (eaten >= TARGET) { render(); win(); return; }
        placeFood();
      } else {
        snake.pop();
      }
      render();
    }

    function setDir(name) {
      var nd;
      if (name === 'up') { nd = [-1, 0]; }
      else if (name === 'down') { nd = [1, 0]; }
      else if (name === 'left') { nd = [0, -1]; }
      else if (name === 'right') { nd = [0, 1]; }
      else { return; }
      var last = queue.length ? queue[queue.length - 1] : dir;
      if (last[0] === -nd[0] && last[1] === -nd[1]) { return; } /* no 180 turns */
      if (last[0] === nd[0] && last[1] === nd[1]) { return; }
      if (queue.length < 2) { queue.push(nd); }
    }

    function togglePause() {
      if (over) { return; }
      paused = !paused;
      api.status(paused ? UI.t('paused') : UI.t('apples') + ': ' + eaten + '/' + TARGET + '  ·  ' + UI.t('snake_len') + ': ' + snake.length);
    }

    function onKey(ev) {
      var k = ev.keyCode;
      if (k === 38) { setDir('up'); ev.preventDefault(); }
      else if (k === 40) { setDir('down'); ev.preventDefault(); }
      else if (k === 37) { setDir('left'); ev.preventDefault(); }
      else if (k === 39) { setDir('right'); ev.preventDefault(); }
      else if (k === 32) { togglePause(); ev.preventDefault(); }
    }

    var dpad = root.querySelector('.dpad');
    dpad.onclick = function (ev) {
      var el = ev.target;
      while (el && el !== dpad && el.getAttribute('data-sdir') === null) { el = el.parentNode; }
      if (!el || el === dpad) { return; }
      var a = el.getAttribute('data-sdir');
      if (a === 'pause') { togglePause(); } else { setDir(a); }
    };

    var sx = 0, sy = 0, swiping = false;
    gridEl.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) { return; }
      sx = ev.touches[0].clientX; sy = ev.touches[0].clientY; swiping = true;
    }, false);
    gridEl.addEventListener('touchend', function (ev) {
      if (!swiping) { return; }
      swiping = false;
      var t = ev.changedTouches && ev.changedTouches[0];
      if (!t) { return; }
      var dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) { return; }
      if (Math.abs(dx) > Math.abs(dy)) { setDir(dx > 0 ? 'right' : 'left'); }
      else { setDir(dy > 0 ? 'down' : 'up'); }
    }, false);

    document.addEventListener('keydown', onKey, false);

    buildGrid();
    placeFood();
    render();
    timer = window.setInterval(tick, speed);

    return {
      destroy: function () {
        if (timer) { window.clearInterval(timer); timer = null; }
        document.removeEventListener('keydown', onKey, false);
        dpad.onclick = null;
      }
    };
  }
};
