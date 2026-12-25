/* Web bridge: lets the same app.js run in a browser (PWA) instead of the Android shell. */
(function () {
  window.ZAKER_WEB = true;
  var lastPlan = 0;
  function toast(msg) {
    try {
      var d = document.createElement('div');
      d.textContent = msg;
      d.style.cssText = 'position:fixed;left:50%;bottom:calc(var(--nav-h) + 26px);transform:translateX(-50%);background:#101C19;color:#fff;padding:10px 16px;border-radius:12px;font-size:13px;z-index:99;max-width:80%;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.3)';
      document.body.appendChild(d);
      setTimeout(function () { d.remove(); }, 2600);
    } catch (e) {}
  }
  window.ZakerNative = {
    info: function () {
      return JSON.stringify({ version: '0.3.1', sdk: 0, model: 'متصفح', notif: false, exact: false, pkg: 'web', build: '6' });
    },
    getLocation: function () {
      if (!navigator.geolocation) { window.__onLocation && window.__onLocation({ error: 'unsupported' }); return; }
      navigator.geolocation.getCurrentPosition(
        function (p) { window.__onLocation && window.__onLocation({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, ts: p.timestamp }); },
        function () { window.__onLocation && window.__onLocation({ error: 'denied' }); },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 600000 }
      );
    },
    askNotifPermission: function () { window.__onNotifPerm && window.__onNotifPerm(false); },
    schedule: function (json) { try { localStorage.setItem('zaker.plan', json); lastPlan = JSON.parse(json).length; } catch (e) {} },
    cancelAll: function () { try { localStorage.removeItem('zaker.plan'); } catch (e) {} },
    testNotify: function () { toast('الإشعارات المجدولة غير متاحة في نسخة الويب'); },
    openUrl: function (u) { window.open(u, '_blank', 'noopener'); },
    share: function (txt) {
      if (navigator.share) navigator.share({ title: 'ذَكِر | Zaker', text: txt }).catch(function () {});
      else { navigator.clipboard && navigator.clipboard.writeText(txt); toast('تم النسخ'); }
    },
    mail: function (a, s, b) { location.href = 'mailto:' + a + '?subject=' + encodeURIComponent(s) + '&body=' + encodeURIComponent(b); },
    vibrate: function (ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} },
    toast: toast,
    rate: function () { toast('قيّم ذَكِر من متجر التطبيقات بعد تثبيت نسخة أندرويد'); }
  };
  // service worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  // install hint
  document.addEventListener('DOMContentLoaded', function () {
    var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    var dismissed = false;
    try { dismissed = localStorage.getItem('zaker.installHint') === '1'; } catch (e) {}
    if (standalone || dismissed) return;
    var box = document.getElementById('install-hint');
    if (!box) return;
    setTimeout(function () {
      var ua = navigator.userAgent;
      var txt = document.getElementById('ih-txt');
      if (/iPhone|iPad|iPod/.test(ua)) txt.innerHTML = 'من Safari: زر المشاركة ⤴ ثم «إضافة إلى الشاشة الرئيسية».';
      else if (/Android/.test(ua)) txt.innerHTML = 'من Chrome: قائمة ⋮ ثم «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
      else txt.innerHTML = 'من قائمة المتصفح اختر «تثبيت» أو «إضافة إلى الشاشة الرئيسية».';
      box.style.display = 'block';
    }, 4000);
    var ok = document.getElementById('ih-ok'), no = document.getElementById('ih-no');
    function hide() { document.getElementById('install-hint').style.display = 'none'; try { localStorage.setItem('zaker.installHint', '1'); } catch (e) {} }
    if (ok) ok.onclick = hide;
    if (no) no.onclick = hide;
  });
})();
