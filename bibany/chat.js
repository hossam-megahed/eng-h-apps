/* El-Bibany chat — منطق المحادثة (نفس قاعدة المعرفة ونفس محرك الردود بتاع التطبيق) */
(function () {
  'use strict';
  var LS = 'elbibany_chat_v1', LSC = 'elbibany_complaints_v1';
  var $ = function (s) { return document.querySelector(s); };
  var R = window.SEED_KB.restaurants[0];
  var ST = { msgs: [], greeted: false, lastBranch: null, name: '', asked: false };

  function save() { try { localStorage.setItem(LS, JSON.stringify(ST)); } catch (e) {} }
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(LS) || 'null');
      if (d && d.msgs) ST = d;
    } catch (e) {}
  }
  function clock() {
    var d = new Date(), h = d.getHours(), m = d.getMinutes(), ap = h < 12 ? 'ص' : 'م';
    h = h % 12 || 12;
    return h + ':' + (m < 10 ? '0' + m : m) + ' ' + ap;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function wa(text) { return 'https://wa.me/201206666255?text=' + encodeURIComponent(text); }

  /* ---------- رسم ---------- */
  function bubbleHtml(m) {
    var body = esc(m.text).replace(/\n/g, '<br>');
    var acts = '';
    if (m.actions && m.actions.length) {
      acts = '<div class="act">' + m.actions.map(function (a) {
        return '<a href="' + esc(a.href) + '"' + (a.target ? ' target="_blank" rel="noopener"' : '') + '>' + a.icon + ' ' + esc(a.label) + '</a>';
      }).join('') + '</div>';
    }
    if (m.card) {
      acts = '<div class="card-lite"><b>' + esc(m.card.title) + '</b><div>' + esc(m.card.line1) + '</div><div dir="ltr" style="text-align:start">' + esc(m.card.line2) + '</div></div>' + acts;
    }
    return '<div class="row ' + m.who + '"><div class="bub">' + body + acts +
      '<div class="t">' + esc(m.time) + (m.who === 'user' ? ' <span class="tick">✓✓</span>' : '') + '</div></div></div>';
  }

  function render() {
    var c = $('#chat');
    c.innerHTML = '<div class="day">كبابجي البيباني · محادثة</div>' +
      ST.msgs.map(function (m) { return bubbleHtml(m); }).join('');
    requestAnimationFrame(function () { c.scrollTop = c.scrollHeight + 999; });
  }

  function push(who, text, opts) {
    var m = { who: who, text: text, time: clock() };
    if (opts) { m.actions = opts.actions; m.card = opts.card; }
    ST.msgs.push(m); save(); render();
  }

  function typing() {
    var c = $('#chat');
    var d = document.createElement('div');
    d.className = 'row bot'; d.id = 'typingRow';
    d.innerHTML = '<div class="bub" style="padding:0"><div class="typing"><i></i><i></i><i></i></div></div>';
    c.appendChild(d); c.scrollTop = c.scrollHeight;
  }
  function untype() { var t = $('#typingRow'); if (t) t.remove(); }

  /* ---------- الترحيب ---------- */
  function welcome(name) {
    var txt = window.Engine.fill(R.templates.welcome, { name: name || 'فندم' });
    push('bot', txt, { actions: [{ label: 'المنيو', href: R.linktree, target: 1, icon: '🍽️' }] });
  }

  /* ---------- الرد ---------- */
  function reply(userText) {
    typing();
    setTimeout(function () {
      untype();
      var a = window.Engine.analyze(userText, R, { greeted: true, lastBranch: ST.lastBranch }, 0);
      var acts = [], card = null;

      if (a.branch) ST.lastBranch = a.branch;

      if (a.intent === 'order' || a.intent === 'delivery') {
        acts.push({ label: 'اطلب على واتساب', href: wa('أنا عايز أطلب من كبابجي البيباني:\n' + userText), target: 1, icon: '🛵' });
      } else if (a.intent === 'branch' && a.branch) {
        var b = R.branches.filter(function (x) { return x.name === a.branch; })[0];
        card = { title: '📍 فرع ' + b.name, line1: b.address, line2: b.phones.slice(0, 3).join(' · ') };
        acts.push({ label: 'افتح الخريطة', href: b.maps, target: 1, icon: '🗺️' });
        acts.push({ label: 'اتصل', href: 'tel:' + b.phones[0].replace(/-/g, ''), icon: '📞' });
      } else if (a.intent === 'complaint') {
        logComplaint(userText);
        acts.push({ label: 'كلّم خدمة العملاء', href: wa('شكوى من عميل عبر الشات:\n' + userText), target: 1, icon: '💬' });
      } else if (a.escalate) {
        acts.push({ label: 'كلّمنا على واتساب', href: wa('استفسار من عميل عبر الشات:\n' + userText), target: 1, icon: '💬' });
      } else if (a.intent === 'menu') {
        acts.push({ label: 'افتح المنيو', href: R.linktree, target: 1, icon: '🍽️' });
      } else if (a.intent === 'hours') {
        acts.push({ label: 'الفروع والمواعيد', href: R.linktree, target: 1, icon: '📍' });
      }

      push('bot', a.reply, { actions: acts.length ? acts : null, card: card });
    }, 550 + Math.random() * 350);
  }

  function logComplaint(text) {
    try {
      var list = JSON.parse(localStorage.getItem(LSC) || '[]');
      var phone = (text.match(/(01\d{9})/) || [])[1] || '';
      list.push({ at: new Date().toISOString(), text: text, contact: phone, state: 'new' });
      localStorage.setItem(LSC, JSON.stringify(list.slice(-100)));
    } catch (e) {}
  }

  /* ---------- الإرسال ---------- */
  function send(text) {
    text = (text || '').trim();
    if (!text) return;
    push('user', text);
    $('#txt').value = '';
    $('#txt').style.height = 'auto';

    // أول رسالة: لو كتب اسمه، نرحب بيه باسمه
    if (!ST.greeted) {
      ST.greeted = true;
      var looksName = text.split(/\s+/).length <= 3 && window.Engine.detect(text).id === 'unknown' && !/\d/.test(text);
      if (looksName) {
        ST.name = text;
        save();
        typing();
        setTimeout(function () { untype(); welcome(ST.name); }, 600);
        return;
      }
    }
    reply(text);
  }

  /* ---------- شيت ---------- */
  function sheet(open) {
    $('#sheet').classList.toggle('open', !!open);
  }

  function infoSheet() {
    $('#sheetIn').innerHTML =
      '<h3>عن المساعد</h3>' +
      '<p>أنا مساعد آلي لخدمة عملاء ' + esc(R.name) + ' 🤖 برد على أسئلتك عن المنيو والفروع والمواعيد والعروض والطلبات.</p>' +
      '<ul>' + R.rules.slice(0, 8).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p>📱 الرقم الموحد والواتساب: <b>' + esc(R.phone) + '</b></p>' +
      '<p>⏰ المواعيد: ' + esc(R.hours.text) + '</p>' +
      '<p>🔗 كل حاجة عن المطعم: <a href="' + esc(R.linktree) + '" target="_blank" rel="noopener">' + esc(R.linktree) + '</a></p>' +
      '<a class="btn" href="' + wa('أهلاً، عايز أستفسر') + '" target="_blank" rel="noopener">كلّمنا على واتساب</a>' +
      '<button class="btn" id="newChat" style="color:#ffb3b3;border-color:rgba(255,92,92,.4);background:rgba(255,92,92,.1)">محادثة جديدة</button>' +
      '<p class="credit">Powered by Stein Apps &amp; MediaStein Agency</p>';
    $('#newChat').onclick = function () {
      ST = { msgs: [], greeted: false, lastBranch: null, name: '', asked: false };
      save(); sheet(false); render(); welcome(ST.name);
    };
    sheet(true);
  }

  /* ---------- تشغيل ---------- */
  function boot() {
    load();
    if (!ST.msgs.length) welcome(ST.name);
    else render();

    $('#send').onclick = function () { send($('#txt').value); };
    $('#txt').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send($('#txt').value); }
    });
    $('#txt').addEventListener('input', function () {
      this.style.height = 'auto';
      this.style.height = Math.min(110, this.scrollHeight) + 'px';
    });
    document.querySelectorAll('.chip').forEach(function (c) {
      c.onclick = function () { send(c.dataset.t); };
    });
    $('#menuBtn').onclick = infoSheet;
    $('#sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') sheet(false); });
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
