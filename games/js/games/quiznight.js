/* Quiz Night (تحدي الأسئلة): two teams, four choices, a timer on every question. ES5 only.
   The questions are written for this app; every answer is a stable, widely known fact. */
var Games = window.Games || { impl: {}, list: [], byId: {} };
window.Games = Games;

Games.impl.quiznight = {
  start: function (root, opts, api) {
    var TARGET = 6;
    var SECS = 20;

    var QA = {
      ar: [
        ['إيه عاصمة اليابان؟', ['طوكيو', 'بكين', 'سيول', 'بانكوك'], 0],
        ['كوكب إيه الأقرب للشمس؟', ['عطارد', 'الزهرة', 'المريخ', 'المشتري'], 0],
        ['المحيط الأكبر في العالم؟', ['الهادي', 'الأطلسي', 'الهندي', 'المتجمد'], 0],
        ['المثلث له كام ضلع؟', ['٣', '٤', '٥', '٦'], 0],
        ['إيه الرمز الكيميائي للدهب؟', ['Au', 'Ag', 'Fe', 'Cu'], 0],
        ['أطول نهر في أفريقيا؟', ['النيل', 'الكونغو', 'النيجر', 'الزمبيزي'], 0],
        ['فريق الكورة في الملعب كام لاعب؟', ['١١', '١٠', '١٢', '٩'], 0],
        ['لو خلطت أزرق وأصفر تطلع إيه؟', ['أخضر', 'بنفسجي', 'برتقالي', 'بني'], 0],
        ['برج إيفل في أنهي بلد؟', ['فرنسا', 'إيطاليا', 'بلجيكا', 'إسبانيا'], 0],
        ['السنة الكبيسة فيها كام يوم؟', ['٣٦٦', '٣٦٥', '٣٦٤', '٣٦٧'], 0],
        ['أسرع حيوان على الأرض؟', ['الفهد', 'الحصان', 'الأسد', 'الغزال'], 0],
        ['أكبر كوكب في المجموعة الشمسية؟', ['المشتري', 'زحل', 'أورانوس', 'نبتون'], 0],
        ['H2O ده إيه؟', ['ماء', 'ملح', 'سكر', 'أكسجين'], 0],
        ['مصر في أنهي قارة؟', ['أفريقيا', 'آسيا', 'أوروبا', 'أمريكا'], 0],
        ['الساعة فيها كام دقيقة؟', ['٦٠', '٥٠', '٧٠', '١٠٠'], 0],
        ['أصغر عدد أولي؟', ['٢', '١', '٣', '٥'], 0],
        ['عاصمة إيطاليا؟', ['روما', 'ميلانو', 'نابولي', 'تورينو'], 0],
        ['أنهي معدن سايل في درجة حرارة الغرفة؟', ['الزئبق', 'الحديد', 'النحاس', 'الرصاص'], 0],
        ['عدد قارات العالم؟', ['٧', '٥', '٦', '٨'], 0],
        ['النبات بياخد أنهي غاز من الهوا؟', ['ثاني أكسيد الكربون', 'أكسجين', 'نيتروجين', 'هيدروجين'], 0]
      ],
      en: [
        ['What is the capital of Japan?', ['Tokyo', 'Beijing', 'Seoul', 'Bangkok'], 0],
        ['Which planet is closest to the sun?', ['Mercury', 'Venus', 'Mars', 'Jupiter'], 0],
        ['What is the largest ocean?', ['Pacific', 'Atlantic', 'Indian', 'Arctic'], 0],
        ['How many sides does a triangle have?', ['3', '4', '5', '6'], 0],
        ['What is the chemical symbol for gold?', ['Au', 'Ag', 'Fe', 'Cu'], 0],
        ['What is the longest river in Africa?', ['Nile', 'Congo', 'Niger', 'Zambezi'], 0],
        ['How many football players start on the pitch per team?', ['11', '10', '12', '9'], 0],
        ['Blue and yellow paint make which colour?', ['Green', 'Purple', 'Orange', 'Brown'], 0],
        ['Which country has the Eiffel Tower?', ['France', 'Italy', 'Belgium', 'Spain'], 0],
        ['How many days in a leap year?', ['366', '365', '364', '367'], 0],
        ['What is the fastest land animal?', ['Cheetah', 'Horse', 'Lion', 'Gazelle'], 0],
        ['Which is the largest planet?', ['Jupiter', 'Saturn', 'Uranus', 'Neptune'], 0],
        ['H2O is what?', ['Water', 'Salt', 'Sugar', 'Oxygen'], 0],
        ['Egypt is on which continent?', ['Africa', 'Asia', 'Europe', 'America'], 0],
        ['How many minutes in an hour?', ['60', '50', '70', '100'], 0],
        ['What is the smallest prime number?', ['2', '1', '3', '5'], 0],
        ['What is the capital of Italy?', ['Rome', 'Milan', 'Naples', 'Turin'], 0],
        ['Which metal is liquid at room temperature?', ['Mercury', 'Iron', 'Copper', 'Lead'], 0],
        ['How many continents are there?', ['7', '5', '6', '8'], 0],
        ['Which gas do plants take in from the air?', ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Hydrogen'], 0]
      ]
    };

    var lang = 'ar', pool = [], idx = 0, q = null, order = [];
    var turn = 0, scores = [0, 0], left = SECS, timer = null;
    var phase = 'ready', over = false, dead = false, answered = -1, qNo = 0;

    function T(k) { return UI.t(k); }
    function rnd(n) { return Math.floor(Math.random() * n); }
    function teamName(i) { return i === 0 ? T('qn_team1') : T('qn_team2'); }

    root.innerHTML = '<div class="qn-wrap">' +
      '<div class="qn-top"><span class="qn-team" id="qnteam"></span>' +
      '<span class="qn-score" id="qnscore" dir="ltr"></span></div>' +
      '<div class="qn-bar"><i id="qnbar"></i></div>' +
      '<div class="qn-q" id="qnq"></div>' +
      '<div class="qn-opts" id="qnopts"></div>' +
      '<div class="qn-feed" id="qnfeed"></div>' +
      '<button type="button" class="btn btn-gold qn-go" id="qngo"></button>' +
      '</div>';

    var teamEl = root.querySelector('#qnteam');
    var scoreEl = root.querySelector('#qnscore');
    var barEl = root.querySelector('#qnbar');
    var qEl = root.querySelector('#qnq');
    var optsEl = root.querySelector('#qnopts');
    var feedEl = root.querySelector('#qnfeed');
    var goEl = root.querySelector('#qngo');

    function buildPool() {
      lang = (Store.get().lang || 'ar') === 'ar' ? 'ar' : 'en';
      var src = QA[lang].slice(), i, j, t;
      for (i = src.length - 1; i > 0; i--) { j = rnd(i + 1); t = src[i]; src[i] = src[j]; src[j] = t; }
      pool = src;
      idx = 0;
    }

    function render() {
      teamEl.textContent = phase === 'ready' ? T('qn_ready_team') : teamName(turn);
      scoreEl.textContent = scores[0] + ' : ' + scores[1];
      var pct = phase === 'play' ? Math.max(0, Math.round((left / SECS) * 100)) : 100;
      barEl.style.width = pct + '%';
      barEl.className = left <= 5 && phase === 'play' ? 'qn-low' : '';
      goEl.style.display = phase === 'play' ? 'none' : '';
      if (phase === 'ready') {
        goEl.textContent = T('qn_start');
        api.status(T('qn_rule') + '  ·  ' + T('qn_target') + ' ' + TARGET, '');
      } else if (phase === 'play') {
        api.status(T('qn_turn') + ' ' + teamName(turn) + '  ·  ' + left + 's', '');
      } else if (phase === 'done') {
        goEl.textContent = T('qn_next');
      }
    }

    function showQuestion() {
      if (idx >= pool.length) { buildPool(); }
      q = pool[idx++];
      qNo++;
      /* shuffle the four options, keeping track of the right one */
      var opts = q[1].slice(), right = opts[q[2]], i, j, t;
      for (i = opts.length - 1; i > 0; i--) { j = rnd(i + 1); t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
      order = opts;
      var html = '', k;
      for (k = 0; k < opts.length; k++) {
        html += '<button type="button" class="qn-opt" data-k="' + k + '">' + UI.esc(opts[k]) + '</button>';
      }
      optsEl.innerHTML = html;
      var bs = optsEl.querySelectorAll('.qn-opt'), m;
      for (m = 0; m < bs.length; m++) { bs[m].onclick = onAnswer; }
      qEl.textContent = q[0];
      qEl.setAttribute('dir', lang === 'ar' ? 'rtl' : 'ltr');
      answered = -1;
      feedEl.textContent = T('qn_qno') + ' ' + qNo;
    }

    function startQuestion() {
      showQuestion();
      phase = 'play';
      left = SECS;
      render();
      if (timer) { window.clearInterval(timer); }
      timer = window.setInterval(function () {
        if (dead || over || phase !== 'play') { return; }
        left--;
        if (left <= 0) { left = 0; render(); timeUp(); return; }
        render();
      }, 1000);
    }

    function markOptions(right) {
      var bs = optsEl.querySelectorAll('.qn-opt'), i;
      for (i = 0; i < bs.length; i++) {
        if (order[i] === right) { bs[i].className = 'qn-opt qn-right'; }
        else if (i === answered) { bs[i].className = 'qn-opt qn-wrong'; }
        bs[i].disabled = true;
      }
    }

    function onAnswer() {
      if (phase !== 'play' || over) { return; }
      if (timer) { window.clearInterval(timer); }
      var k = parseInt(this.getAttribute('data-k'), 10);
      var right = q[1][q[2]];
      answered = k;
      phase = 'done';
      if (order[k] === right) {
        scores[turn]++;
        SFX.play('coin');
        UI.vibrate(12);
        feedEl.textContent = T('qn_correct');
      } else {
        SFX.play('reject');
        UI.vibrate(24);
        feedEl.textContent = T('qn_wrong') + ' ' + right;
      }
      markOptions(right);
      render();
      afterQuestion();
    }

    function timeUp() {
      if (timer) { window.clearInterval(timer); }
      phase = 'done';
      SFX.play('lose');
      feedEl.textContent = T('qn_timeup') + ' ' + q[1][q[2]];
      markOptions(q[1][q[2]]);
      render();
      afterQuestion();
    }

    function afterQuestion() {
      if (scores[0] >= TARGET || scores[1] >= TARGET) {
        over = true;
        var win = scores[0] === scores[1] ? -1 : (scores[0] > scores[1] ? 0 : 1);
        window.setTimeout(function () {
          if (dead) { return; }
          api.finish({
            outcome: win === -1 ? 'draw' : (win === 0 ? 'win' : 'lose'),
            title: win === -1 ? T('qn_draw') : (teamName(win) + ' ' + T('qn_wins')),
            sub: teamName(0) + ' ' + scores[0] + '  ·  ' + teamName(1) + ' ' + scores[1]
          });
        }, 1500);
        return;
      }
      goEl.textContent = T('qn_next');
    }

    goEl.onclick = function () {
      if (over || dead) { return; }
      if (phase === 'ready') { startQuestion(); return; }
      if (phase === 'done') {
        turn = 1 - turn;
        startQuestion();
      }
    };

    buildPool();
    render();

    return {
      hint: function () {
        if (phase !== 'play' || over) { UI.toast(UI.t('hint_used')); return; }
        /* take away two wrong choices */
        var right = q[1][q[2]], bs = optsEl.querySelectorAll('.qn-opt'), i, removed = 0;
        for (i = 0; i < bs.length && removed < 2; i++) {
          if (order[i] !== right) { bs[i].className = 'qn-opt qn-gone'; bs[i].disabled = true; removed++; }
        }
        UI.toast(T('qn_hint'));
      },
      destroy: function () {
        dead = true;
        over = true;
        if (timer) { window.clearInterval(timer); }
      }
    };
  }
};
