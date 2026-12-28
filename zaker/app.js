/* ================= ذَكِر | Zaker — app logic ================= */
'use strict';
var APP_VERSION = '0.5.0';
var N = (window.ZakerNative || null);
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function el(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function fmt(h, m) {
  h = ((h % 24) + 24) % 24;
  m = m || 0;
  if (S && S.timeFmt === '24') return pad2(h) + ':' + pad2(m);
  var h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ':' + pad2(m) + ' ' + (h < 12 ? 'ص' : 'م');
}
function fmtHour(h) { return fmt(h, 0); }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }


/* ---------- icon set (inline SVG, 1.8 stroke, currentColor) ---------- */
var ICO = {
  quran: '<path d="M12 6.2C9.4 4.9 6.2 4.7 3.2 6v12.2c3-1.3 6.2-1.1 8.8.2 2.6-1.3 5.8-1.5 8.8-.2V6c-3-1.3-6.2-1.1-8.8.2Z"/><path d="M12 6.2v12.2"/>',
  prayer: '<path d="M4.8 20v-7.4c0-1.1.6-2.1 1.6-2.7L12 6.2l5.6 3.7c1 .6 1.6 1.6 1.6 2.7V20"/><path d="M9.7 20v-3.2a2.3 2.3 0 0 1 4.6 0V20"/><path d="M12 6.2V4.4M10.6 4.4h2.8"/>',
  qibla: '<circle cx="12" cy="12" r="8.4"/><path d="m14.9 9.1-1.6 4.2-4.2 1.6 1.6-4.2 4.2-1.6Z"/><path d="M12 3.6v1.6M12 18.8v1.6M3.6 12h1.6M18.8 12h1.6"/>',
  adhkar: '<path d="M12 19.4s-6.6-4-6.6-8.4a3.6 3.6 0 0 1 6.6-2.2 3.6 3.6 0 0 1 6.6 2.2c0 4.4-6.6 8.4-6.6 8.4Z"/>',
  tasbih: '<path d="M5.6 14a7 7 0 0 1 12.8 0"/><circle cx="6.1" cy="14.6" r="1.55"/><circle cx="8.4" cy="10.6" r="1.55"/><circle cx="12" cy="9.1" r="1.55"/><circle cx="15.6" cy="10.6" r="1.55"/><circle cx="17.9" cy="14.6" r="1.55"/><path d="M12 15.9v2.2"/><circle cx="12" cy="19.4" r="1.15"/>',
  cal: '<rect x="3.6" y="5.4" width="16.8" height="15" rx="2.4"/><path d="M3.6 9.6h16.8M8.2 3.4v3.4M15.8 3.4v3.4"/><path d="M8 13.4h.02M12 13.4h.02M16 13.4h.02M8 16.8h.02M12 16.8h.02"/>',
  bell: '<path d="M18.2 16.2H5.8l1.1-1.6V10a5.1 5.1 0 0 1 10.2 0v4.6l1.1 1.6Z"/><path d="M10.2 19.2a2 2 0 0 0 3.6 0"/>',
  gear: '<path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"/><path d="M19.2 12.9c.05-.3.08-.6.08-.9s-.03-.6-.08-.9l1.9-1.4-1.9-3.3-2.2.9a7.4 7.4 0 0 0-1.55-.9L15.1 3.6h-3.8l-.35 2.2c-.55.23-1.07.53-1.55.9l-2.2-.9-1.9 3.3 1.9 1.4c-.05.3-.08.6-.08.9s.03.6.08.9l-1.9 1.4 1.9 3.3 2.2-.9c.48.37 1 .67 1.55.9l.35 2.2h3.8l.35-2.2c.55-.23 1.07-.53 1.55-.9l2.2.9 1.9-3.3-1.9-1.4Z"/>',
  home: '<path d="M4.4 10.6 12 4.2l7.6 6.4V19a1.4 1.4 0 0 1-1.4 1.4H5.8A1.4 1.4 0 0 1 4.4 19v-8.4Z"/><path d="M9.8 20.4v-5.6h4.4v5.6"/>',
  search: '<circle cx="11" cy="11" r="6.4"/><path d="m15.8 15.8 4 4"/>',
  bookmark: '<path d="M6.6 4.6h10.8v15.2L12 15.8l-5.4 4V4.6Z"/>',
  chevron: '<path d="m14.4 7.2-4.8 4.8 4.8 4.8"/>',
  dev: '<circle cx="12" cy="8.6" r="3.6"/><path d="M4.8 20.2c0-3.6 3.2-6 7.2-6s7.2 2.4 7.2 6"/>',
  mail: '<rect x="3.2" y="5.6" width="17.6" height="12.8" rx="2.2"/><path d="m3.8 7.2 8.2 5.8 8.2-5.8"/>',
  github: '<path d="M9.4 20.2c-3.6 1-3.6-1.9-5-2.4m10 4.4v-3.3c0-1 .1-1.4-.5-2 2.3-.3 4.5-1.2 4.5-5a4 4 0 0 0-1.1-2.8 3.7 3.7 0 0 0-.1-2.8s-.9-.3-3 1.1a10.3 10.3 0 0 0-5.4 0C6.7 4.9 5.8 5.2 5.8 5.2a3.7 3.7 0 0 0-.1 2.8A4 4 0 0 0 4.6 10.8c0 3.8 2.2 4.7 4.5 5-.6.6-.6 1.2-.5 2v3.4"/>',
  globe: '<circle cx="12" cy="12" r="8.4"/><path d="M3.6 12h16.8M12 3.6c2.2 2.3 3.3 5.2 3.3 8.4s-1.1 6.1-3.3 8.4c-2.2-2.3-3.3-5.2-3.3-8.4S9.8 5.9 12 3.6Z"/>',
  stein: '<path d="M12 3.2 20.8 12 12 20.8 3.2 12 12 3.2Z"/><path d="M12 7.6 16.4 12 12 16.4 7.6 12 12 7.6Z"/>',
  info: '<circle cx="12" cy="12" r="8.4"/><path d="M12 11v5.4M12 7.9h.02"/>',
  shield: '<path d="M12 3.6 5.2 6.4v5.2c0 4.2 2.9 7.3 6.8 8.8 3.9-1.5 6.8-4.6 6.8-8.8V6.4L12 3.6Z"/>',
  share: '<path d="M12 15.6V4.8m0 0L8.4 8.4M12 4.8l3.6 3.6"/><path d="M5.6 13.2v5.4a1.4 1.4 0 0 0 1.4 1.4h10a1.4 1.4 0 0 0 1.4-1.4v-5.4"/>',
  star: '<path d="m12 4.4 2.3 4.9 5.3.7-3.9 3.7.9 5.3-4.6-2.5-4.6 2.5.9-5.3L4.4 10l5.3-.7L12 4.4Z"/>',
  refresh: '<path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1"/><path d="M19.6 4.6v4.2h-4.2"/>',
  theme: '<path d="M15.6 3.8a8.4 8.4 0 1 0 4.6 14.9 9.1 9.1 0 0 1-4.6-14.9Z"/>',
  location: '<path d="M12 20.4s6-5.3 6-9.6a6 6 0 1 0-12 0c0 4.3 6 9.6 6 9.6Z"/><circle cx="12" cy="10.6" r="2.2"/>',
  clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3.2 1.9"/>',
  calc: '<rect x="4.4" y="3.6" width="15.2" height="16.8" rx="2.2"/><path d="M8 8h8M8 12h.02M12 12h.02M16 12h.02M8 15.6h.02M12 15.6h.02M16 15.6h.02"/>',
  book: '<path d="M5.2 5.2h9a2.6 2.6 0 0 1 2.6 2.6v11H7.8a2.6 2.6 0 0 1-2.6-2.6V5.2Z"/><path d="M7.8 15.6h9"/>',
  sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 4v1.8M12 18.2V20M4 12h1.8M18.2 12H20M6.6 6.6 7.9 7.9M16.1 16.1l1.3 1.3M6.6 17.4l1.3-1.3M16.1 7.9l1.3-1.3"/>',
  hands: '<path d="M8.4 12.6V6.4a1.4 1.4 0 0 1 2.8 0v5.2"/><path d="M11.2 11.4V5.4a1.4 1.4 0 0 1 2.8 0v6"/><path d="M14 11.6V7.4a1.4 1.4 0 0 1 2.8 0v7.2c0 3.2-2.2 5.4-5.4 5.4s-5.4-2.2-5.4-5.4v-2.4a1.4 1.4 0 0 1 2.8 0"/>',
  facebook: '<path d="M14.6 8.4h2.2V5.4h-2.2c-2.2 0-3.6 1.4-3.6 3.6v1.6H9v3h2v7h3v-7h2.2l.4-3h-2.6V9.2c0-.5.2-.8.6-.8Z"/>',
  instagram: '<rect x="4.4" y="4.4" width="15.2" height="15.2" rx="4.4"/><circle cx="12" cy="12" r="3.6"/><path d="M16.6 7.4h.02"/>',
  linkedin: '<path d="M6.6 9.6v8.8M6.6 6.4v.02"/><path d="M11 18.4v-4.6a2.6 2.6 0 0 1 5.2 0v4.6"/><path d="M11 9.6v8.8"/>',
  play: '<path d="M8.6 5.6 18.4 12 8.6 18.4V5.6Z"/>',
  pause: '<path d="M9.2 5.6v12.8M14.8 5.6v12.8"/>',
  stop: '<rect x="6.4" y="6.4" width="11.2" height="11.2" rx="2"/>',
  download: '<path d="M12 4.4v10.8m0 0 4-4m-4 4-4-4"/><path d="M5.4 18.4h13.2"/>',
  speed: '<path d="M12 12 15.6 8.4"/><circle cx="12" cy="12" r="8"/><path d="M12 4v1.6"/>',
  tasbihBeads: '<circle cx="12" cy="12" r="2.2"/><path d="M12 4.4v2.6M12 17v2.6M4.4 12h2.6M17 12h2.6M6.6 6.6l1.8 1.8M15.6 15.6l1.8 1.8M6.6 17.4l1.8-1.8M15.6 8.4l1.8-1.8"/>'
};
function svgIcon(name, size) {
  var d = ICO[name] || ICO.stein;
  var sz = size || 24;
  return '<svg viewBox="0 0 24 24" width="' + sz + '" height="' + sz + '" fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
}

/* ---------- storage ---------- */
var DEF = {
  lang: 'ar', theme: 'auto', method: 'egypt', madhab: 1,
  lat: 30.0131, lon: 31.2089, locName: 'الجيزة، مصر', autoLoc: true,
  adj: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  hijriOffset: 0, fontScale: 1, tasbihTarget: 33, tasbihDhikr: 0, dhikrCat: 'fajr', dhikrIdx: 0, dhikrSound: false,
  wird: { on: true, mode: 'pages', target: 4, hour: 20 },
  tfMode: 'all', tfOne: 'muyassar', timeFmt: '12',
  prayerOn: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  adhkarRem: { on: false, every: 120, from: 8, to: 22, dhikr: 0 },
  notif: { prayer: true, pre: true, preMin: 5, adhkar: true, istighfar: false, friday: true, fasting: true, white: true, quran: true, quranHour: 20 },
  pre: { fajr: { on: true, min: 15, type: 'both' }, dhuhr: { on: true, min: 10, type: 'vib' }, asr: { on: true, min: 10, type: 'vib' }, maghrib: { on: true, min: 10, type: 'both' }, isha: { on: true, min: 10, type: 'vib' } },
  reciter: 'Alafasy_128kbps', audMode: 'online', audSpeed: 1,
  wirdPos: { s: 2, a: 1 },
  lastRead: null, bookmark: null, favs: [], wirdTarget: 4, wirdDate: null, wirdDone: 0
};
function loadS() {
  var s = {};
  try { s = JSON.parse(localStorage.getItem('zaker.settings') || '{}'); } catch (e) { s = {}; }
  var o = JSON.parse(JSON.stringify(DEF));
  for (var k in o) { if (s[k] !== undefined) o[k] = (typeof o[k] === 'object' && o[k] && !Array.isArray(o[k])) ? Object.assign({}, o[k], s[k]) : s[k]; }
  return o;
}
var S = loadS();
function save() { try { localStorage.setItem('zaker.settings', JSON.stringify(S)); } catch (e) {} }
function stat(k, v) { try { var d = JSON.parse(localStorage.getItem('zaker.stats') || '{}'); d[k] = v; localStorage.setItem('zaker.stats', JSON.stringify(d)); } catch (e) {} }
function statGet(k, d) { try { var x = JSON.parse(localStorage.getItem('zaker.stats') || '{}'); return x[k] === undefined ? d : x[k]; } catch (e) { return d; } }
function todayKey() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }

/* ---------- i18n ---------- */
var L = {
  ar: {
    home: 'الرئيسية', quran: 'المصحف', remind: 'التذكيرات', settings: 'الإعدادات',
    next: 'الصلاة القادمة', remain: 'متبقي', fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر',
    asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', greet: 'السلام عليكم ورحمة الله وبركاته',
    resume: 'استكمل قراءة القرآن', start: 'ابدأ قراءة القرآن', pickSurah: 'افتح المصحف واختر سورة',
    page: 'صفحة', surah: 'سورة', tiles_quran: 'القرآن الكريم', tiles_prayer: 'مواقيت الصلاة',
    tiles_qibla: 'اتجاه القبلة', tiles_adhkar: 'الأذكار والأدعية', tiles_tasbih: 'السبحة', tiles_cal: 'التقويم الهجري',
    tiles_dhikr: 'عداد الأذكار', dhikr: 'عداد الأذكار', dToday: 'اليوم', dStreak: 'سلسلة',
    adhkar: 'الأذكار', tasbih: 'السبحة', cal: 'التقويم', about: 'حول', stein: 'Stein Apps',
    save: 'حفظ', cancel: 'إلغاء', reset: 'إعادة ضبط', search: 'بحث', close: 'إغلاق',
    surahs: 'السور', juzs: 'الأجزاء', pages: 'الصفحات', bookmark: 'العلامة', favs: 'المفضلة',
    today: 'اليوم', done: 'تم', remaining: 'الباقي', apply: 'تطبيق', target: 'الهدف',
    noResult: 'لا يوجد نتائج', loading: 'جارٍ التحميل…'
  },
  en: {
    home: 'Home', quran: 'Quran', remind: 'Reminders', settings: 'Settings',
    next: 'Next prayer', remain: 'in', fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr',
    asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', greet: 'Peace be upon you',
    resume: 'Continue reading', start: 'Start reading the Quran', pickSurah: 'Open the Quran and pick a surah',
    page: 'Page', surah: 'Surah', tiles_quran: 'The Quran', tiles_prayer: 'Prayer times',
    tiles_qibla: 'Qibla', tiles_adhkar: 'Adhkar & Duas', tiles_tasbih: 'Tasbih', tiles_cal: 'Hijri calendar',
    tiles_dhikr: 'Adhkar counter', dhikr: 'Adhkar counter', dToday: 'Today', dStreak: 'Streak',
    adhkar: 'Adhkar', tasbih: 'Tasbih', cal: 'Calendar', about: 'About', stein: 'Stein Apps',
    save: 'Save', cancel: 'Cancel', reset: 'Reset', search: 'Search', close: 'Close',
    surahs: 'Surahs', juzs: 'Juz', pages: 'Pages', bookmark: 'Bookmark', favs: 'Favourites',
    today: 'Today', done: 'Done', remaining: 'left', apply: 'Apply', target: 'Target',
    noResult: 'Nothing found', loading: 'Loading…'
  }
};
function t(k) { return (L[S.lang] && L[S.lang][k]) || L.ar[k] || k; }

/* ---------- theme / lang ---------- */
function applyTheme() {
  var m = S.theme;
  if (m === 'auto') m = (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', m);
  try { document.querySelector('meta[name=theme-color]').setAttribute('content', m === 'dark' ? '#0b1512' : '#185B46'); } catch (e) {}
}
function applyLang() {
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  $$('#nav button').forEach(function (b) { b.lastElementChild.previousElementSibling.textContent = t(b.dataset.nav); });
}

/* ---------- prayer times ---------- */
var METHODS = {
  mwl: { n: 'Muslim World League', ar: 'رابطة العالم الإسلامي', f: 18, i: 17 },
  isna: { n: 'ISNA (North America)', ar: 'الجمعية الإسلامية لأمريكا الشمالية', f: 15, i: 15 },
  egypt: { n: 'Egyptian General Authority', ar: 'الهيئة المصرية العامة للمساحة', f: 19.5, i: 17.5 },
  makkah: { n: 'Umm al-Qura, Makkah', ar: 'أم القرى – مكة المكرمة', f: 18.5, i: 0, iv: 90 },
  karachi: { n: 'University of Islamic Sciences, Karachi', ar: 'جامعة العلوم الإسلامية – كراتشي', f: 18, i: 18 },
  dubai: { n: 'Dubai', ar: 'دبي', f: 18.2, i: 18.2 },
  kuwait: { n: 'Kuwait', ar: 'الكويت', f: 18, i: 17.5 },
  qatar: { n: 'Qatar', ar: 'قطر', f: 18, i: 0, iv: 90 },
  singapore: { n: 'Singapore / MUIS', ar: 'سنغافورة', f: 20, i: 18 },
  turkey: { n: 'Turkey (Diyanet)', ar: 'تركيا', f: 18, i: 17 },
  tehran: { n: 'Tehran', ar: 'طهران', f: 17.7, i: 14 },
  france: { n: 'France (UOIF)', ar: 'فرنسا', f: 12, i: 12 }
};
var D2R = Math.PI / 180, R2D = 180 / Math.PI;
function sinD(x) { return Math.sin(x * D2R); }
function cosD(x) { return Math.cos(x * D2R); }
function tanD(x) { return Math.tan(x * D2R); }
function asinD(x) { return Math.asin(clamp(x, -1, 1)) * R2D; }
function acosD(x) { return Math.acos(clamp(x, -1, 1)) * R2D; }
function atan2D(y, x) { return Math.atan2(y, x) * R2D; }
function fixA(a) { a = a - 360 * Math.floor(a / 360); return a < 0 ? a + 360 : a; }

function sunPos(jd) {
  var d = jd - 2451545.0;
  var g = fixA(357.529 + 0.98560028 * d);
  var q = fixA(280.459 + 0.98564736 * d);
  var Ls = fixA(q + 1.915 * sinD(g) + 0.020 * sinD(2 * g));
  var e = 23.439 - 0.00000036 * d;
  var RA = fixA(atan2D(cosD(e) * sinD(Ls), cosD(Ls))) / 15;
  var decl = asinD(sinD(e) * sinD(Ls));
  var eqt = q / 15 - RA;
  if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
  return { decl: decl, eqt: eqt };
}
function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
}
function prayerTimes(date, lat, lon, methodKey, madhab, adj) {
  var mth = METHODS[methodKey] || METHODS.egypt;
  var jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - lon / (15 * 24);
  var sp = sunPos(jd);
  var tz = -date.getTimezoneOffset() / 60;
  var dhuhr = 12 + tz - lon / 15 - sp.eqt;
  function T(angle) {
    var c = (sinD(-angle) - sinD(lat) * sinD(sp.decl)) / (cosD(lat) * cosD(sp.decl));
    if (c > 1 || c < -1) return NaN;
    return acosD(c) / 15;
  }
  var tSun = T(0.833), tFajr = T(mth.f), tIsha = mth.iv ? mth.iv / 60 : T(mth.i);
  var asrAlt = Math.atan(1 / (madhab + Math.tan(Math.abs(lat - sp.decl) * D2R))) * R2D;
  var tAsr = T(-asrAlt);
  var night = (tSun * 2);
  if (isNaN(tFajr)) tFajr = night / 7;
  if (isNaN(tIsha)) tIsha = night / 7;
  if (isNaN(tAsr)) tAsr = night / 5;
  var r = {
    fajr: dhuhr - tFajr, sunrise: dhuhr - tSun, dhuhr: dhuhr,
    asr: dhuhr + tAsr, maghrib: dhuhr + tSun,
    isha: (mth.iv ? (dhuhr + tSun + mth.iv / 60) : (dhuhr + tIsha))
  };
  if (r.isha < r.maghrib + 0.5) r.isha = r.maghrib + 0.75;
  var out = {};
  Object.keys(r).forEach(function (k) { out[k] = r[k] + ((adj && adj[k]) || 0) / 60; });
  return out;
}
function toDate(base, hours) {
  var d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setTime(d.getTime() + Math.round(hours * 3600 * 1000));
  return d;
}
function todayTimes(dayOffset) {
  var base = new Date();
  if (dayOffset) base = new Date(base.getTime() + dayOffset * 86400000);
  var raw = prayerTimes(base, S.lat, S.lon, S.method, S.madhab, S.adj);
  var o = {};
  Object.keys(raw).forEach(function (k) { o[k] = toDate(base, raw[k]); });
  return o;
}
var PKEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];

/* ---------- hijri ---------- */
var HM_AR = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
var HM_EN = ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada I', 'Jumada II', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qada', 'Dhul Hijja'];
function hijriOf(date) {
  var d = new Date(date.getTime());
  d.setDate(d.getDate() + (S.hijriOffset || 0));
  try {
    var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
    var p = f.formatToParts(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12)));
    var o = {};
    p.forEach(function (x) { if (x.type !== 'literal') o[x.type] = parseInt(x.value, 10); });
    if (o.day && o.month && o.year) return { d: o.day, m: o.month, y: o.year };
  } catch (e) {}
  // arithmetic fallback (Kuwaiti algorithm)
  var jd = Math.floor(julian(d.getFullYear(), d.getMonth() + 1, d.getDate())) + 0.5;
  var l0 = jd - 1948440 + 10632, n = Math.floor((l0 - 1) / 10631);
  l0 = l0 - 10631 * n + 354;
  var j = Math.floor((10985 - l0) / 5316) * Math.floor((50 * l0) / 17719) + Math.floor(l0 / 5670) * Math.floor((43 * l0) / 15238);
  l0 = l0 - Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) - Math.floor(j / 16) * Math.floor((15238 * j) / 43) + 29;
  var m = Math.floor((24 * l0) / 709), dd = l0 - Math.floor((709 * m) / 24), y = 30 * n + j - 30;
  return { d: dd, m: m, y: y };
}
function hijriStr(h) { return h.d + ' ' + (S.lang === 'ar' ? HM_AR[h.m - 1] : HM_EN[h.m - 1]) + ' ' + h.y + ' هـ'; }
function hijriToGreg(h) {
  // binary search on gregorian date matching hijri
  var lo = new Date(2000, 0, 1).getTime(), hi = new Date(2100, 0, 1).getTime();
  for (var i = 0; i < 60; i++) {
    var mid = Math.floor((lo + hi) / 2), hh = hijriOf(new Date(mid));
    if (hh.y < h.y || (hh.y === h.y && (hh.m < h.m || (hh.m === h.m && hh.d < h.d)))) lo = mid; else hi = mid;
  }
  var r = new Date(hi); r.setHours(0, 0, 0, 0); return r;
}
var EVENTS = [
  { m: 1, d: 1, ar: 'رأس السنة الهجرية', en: 'Islamic New Year' },
  { m: 1, d: 10, ar: 'يوم عاشوراء', en: 'Ashura' },
  { m: 3, d: 12, ar: 'المولد النبوي', en: 'Mawlid an-Nabi' },
  { m: 7, d: 27, ar: 'الإسراء والمعراج', en: 'Isra & Miraj' },
  { m: 8, d: 15, ar: 'ليلة النصف من شعبان', en: 'Mid-Shaban' },
  { m: 9, d: 1, ar: 'أول رمضان', en: 'First of Ramadan' },
  { m: 9, d: 27, ar: 'ليلة القدر (المرجحة)', en: 'Laylat al-Qadr (likely)' },
  { m: 10, d: 1, ar: 'عيد الفطر', en: 'Eid al-Fitr' },
  { m: 12, d: 9, ar: 'يوم عرفة', en: 'Day of Arafah' },
  { m: 12, d: 10, ar: 'عيد الأضحى', en: 'Eid al-Adha' }
];

/* ---------- qibla ---------- */
var KAABA = { lat: 21.4224779, lon: 39.8251832 };
function qiblaBearing(lat, lon) {
  var p1 = lat * D2R, p2 = KAABA.lat * D2R, dl = (KAABA.lon - lon) * D2R;
  var b = Math.atan2(Math.sin(dl), Math.cos(p1) * Math.tan(p2) - Math.sin(p1) * Math.cos(dl)) * R2D;
  return fixA(b);
}
function distToKaaba(lat, lon) {
  var R = 6371, dLat = (KAABA.lat - lat) * D2R, dLon = (KAABA.lon - lon) * D2R;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat * D2R) * Math.cos(KAABA.lat * D2R) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/* ---------- router ---------- */
var stack = [];
function show(id, opts) {
  opts = opts || {};
  var cur = $('.view.active');
  if (cur && cur.id === id && !opts.force) return;
  if (cur && cur.id === 'v-qibla' && id !== 'v-qibla' && N && N.stopCompass) { try { N.stopCompass(); } catch (e) {} }
  if (cur && cur.id === 'v-read' && id !== 'v-read') wirdReaderClose();
  $$('.view').forEach(function (v) { v.classList.remove('active'); });
  var v = $('#' + id); if (v) v.classList.add('active');
  if (!opts.replace && cur && cur.id !== 'v-home') stack.push(cur.id);
  window.scrollTo(0, 0);
  if (id !== 'v-home') {
    var isTab = ['v-quran', 'v-remind', 'v-settings'].indexOf(id) >= 0;
    if (isTab) stack = [];
  }
}
function back() {
  var id = stack.pop();
  if (id) { $$('.view').forEach(function (v) { v.classList.remove('active'); }); var v = $('#' + id); if (v) v.classList.add('active'); window.scrollTo(0, 0); return true; }
  return false;
}
window.__back = function () { return back(); };
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-back]'); if (b) { back(); return; }
  var g = e.target.closest('[data-go]'); if (g) { routeGo(g.dataset.go); }
});
function navTo(id) {
  $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.nav === ({ 'v-home': 'home', 'v-quran': 'quran', 'v-remind': 'remind', 'v-settings': 'settings' })[id]); });
  show(id, { replace: true, force: true });
}
$$('#nav button').forEach(function (b) {
  b.addEventListener('click', function () {
    var m = { home: 'v-home', quran: 'v-quran', remind: 'v-remind', settings: 'v-settings' };
    navTo(m[b.dataset.nav]);
    if (b.dataset.nav === 'quran') renderQuran();
    if (b.dataset.nav === 'remind') renderReminders();
    if (b.dataset.nav === 'settings') renderSettings();
  });
});

/* ---------- home ---------- */
var TILE = [
  { k: 'quran', ic: 'quran', go: 'quran' },
  { k: 'prayer', ic: 'prayer', go: 'prayer' },
  { k: 'qibla', ic: 'qibla', go: 'qibla' },
  { k: 'adhkar', ic: 'adhkar', go: 'adhkar' },
  { k: 'tasbih', ic: 'tasbih', go: 'tasbih' },
  { k: 'cal', ic: 'cal', go: 'cal' }
];
function renderTiles() {
  var g = $('#tiles'); g.innerHTML = '';
  TILE.forEach(function (x) {
    var d = el('button', 'tile');
    d.innerHTML = '<div class="ic">' + svgIcon(x.ic, 30) + '</div><div class="nm">' + t('tiles_' + x.k) + '</div>';
    d.onclick = function () { routeGo(x.go); };
    g.appendChild(d);
  });
  if (ADHKAR) {
    var dcat = dCat(), dp = dPct(), dstr = dLoad().streak.n;
    var dt = el('button', 'tile wide');
    dt.innerHTML = '<div class="ring">' + wirdRing(dp, 58) + '</div>' +
      '<div class="tt" style="flex:1;min-width:0"><b style="font-size:14px;display:block">' + t('tiles_dhikr') + '</b>' +
      '<span class="muted" style="font-size:12px;display:block;margin-top:3px">' + (dp >= 100 ? 'تمّ ✓ ' + dcat.n : 'أذكار ' + dcat.n + ' · ' + dp + '%') + '</span>' +
      '<span class="muted" style="font-size:11.5px;display:block;margin-top:2px">' + (dstr > 0 ? '🔥 ' + t('dStreak') + ' ' + dstr + ' يوم' : 'ابدأ عدّادك النهاردة') + '</span></div>' +
      '<div class="chev">‹</div>';
    dt.onclick = function () { routeGo('dhikr'); };
    g.appendChild(dt);
  }
  var wg = wirdGoal(), wv = wirdValue(), pct = Math.min(100, Math.round(wv * 100 / Math.max(1, wg.target)));
  var st = wirdStreak();
  var w = el('button', 'tile wide');
  w.innerHTML = '<div class="ring">' + wirdRing(pct, 58) + '</div>' +
    '<div class="tt" style="flex:1;min-width:0"><b style="font-size:14px;display:block">الورد اليومي</b>' +
    '<span class="muted" style="font-size:12px;display:block;margin-top:3px">' + (pct >= 100 ? 'تم ✓ ' + wv + ' من ' + wg.target + ' ' + wirdModeLabel(wg.mode) : wirdProgressText()) + '</span>' +
    '<span class="muted" style="font-size:11.5px;display:block;margin-top:2px">' + (st > 0 ? '🔥 سلسلة ' + st + ' يوم' : 'ابدأ سلسلتك النهاردة') + '</span></div>' +
    '<div class="chev">‹</div>';
  w.onclick = function () { routeGo('wird'); };
  g.appendChild(w);
}
function routeGo(k) {
  if (k === 'quran') { navTo('v-quran'); renderQuran(); }
  else if (k === 'prayer') { renderPrayer(); show('v-prayer'); }
  else if (k === 'qibla') { show('v-qibla'); startQibla(); }
  else if (k === 'adhkar') { renderAdhkar(); show('v-adhkar'); }
  else if (k === 'dhikr') { renderDhikr(); show('v-dhikr'); }
  else if (k === 'tasbih') { renderTasbih(); show('v-tasbih'); }
  else if (k === 'cal') { renderCal(); show('v-cal'); }
  else if (k === 'wird') { renderWird(); show('v-wird'); }
  else if (k === 'remind') { navTo('v-remind'); renderReminders(); }
  else if (k === 'settings') { navTo('v-settings'); renderSettings(); }
  else if (k === 'about') subAbout();
  else if (k === 'stein') subStein();
  else if (k === 'privacy') subPrivacy();
  else if (k === 'location') subLocation();
  else if (k === 'calc') subCalc();
  else if (k === 'notif') subNotif();
  else if (k === 'clock') subClock();
  else if (k === 'appearance') subAppearance();
  else if (k === 'quran-set') subQuranSet();
  else if (k === 'audio-set') subAudio();
  else if (k === 'update') checkUpdate();
  else if (k === 'dev') subDeveloper();
  else if (k === 'contact') subContact();
}
function nextPrayer() {
  var now = new Date(), tt = todayTimes(0);
  for (var i = 0; i < PKEYS.length; i++) {
    var k = PKEYS[i];
    if (k === 'sunrise') continue;
    if (tt[k] > now) return { key: k, at: tt[k], times: tt };
  }
  var tm = todayTimes(1);
  return { key: 'fajr', at: tm.fajr, times: tm, tomorrow: true };
}
function renderHome() {
  renderTiles();
  var np = nextPrayer(), tt = np.times;
  $('#next-lbl').textContent = t('next');
  $('#next-name').textContent = t(np.key);
  $('#next-time').textContent = fmt(np.at.getHours(), np.at.getMinutes());
  var box = $('#times'); box.innerHTML = '';
  PKEYS.forEach(function (k) {
    var d = el('div', 't' + (k === np.key ? ' now' : ''));
    d.innerHTML = '<div class="n">' + t(k) + '</div><div class="v">' + fmt(tt[k].getHours(), tt[k].getMinutes()) + '</div>';
    box.appendChild(d);
  });
  var h = hijriOf(new Date());
  $('#greet').textContent = t('greet') + ' · ' + h.d + ' ' + (S.lang === 'ar' ? HM_AR[h.m - 1] : HM_EN[h.m - 1]);
  var lr = S.lastRead;
  if (lr && QURAN) {
    var su = QURAN.surahs[lr.s - 1];
    $('#resume-title').textContent = t('resume');
    $('#resume-sub').textContent = (S.lang === 'ar' ? sPlain(su) : su.en) + ' • ' + t('page') + ' ' + lr.p;
  } else {
    $('#resume-title').textContent = t('start');
    $('#resume-sub').textContent = t('pickSurah');
  }
  $('#resume').onclick = function () {
    if (S.lastRead) openPage(S.lastRead.p); else { navTo('v-quran'); renderQuran(); }
  };
  tickCountdown();
}
function tickCountdown() {
  var np = nextPrayer();
  var ms = np.at - new Date();
  if (ms < 0) ms = 0;
  var s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  $('#cd').textContent = pad2(hh) + ':' + pad2(mm) + ':' + pad2(ss);
}
setInterval(function () {
  if ($('#v-home').classList.contains('active')) tickCountdown();
}, 1000);

/* ---------- quran ---------- */
var QURAN = window.QURAN_DATA || null;
var SURAH_NAMES = ["سورة الفاتحة", "سورة البقرة", "سورة آل عمران", "سورة النساء", "سورة المائدة", "سورة الأنعام", "سورة الأعراف", "سورة الأنفال", "سورة التوبة", "سورة يونس", "سورة هود", "سورة يوسف", "سورة الرعد", "سورة إبراهيم", "سورة الحجر", "سورة النحل", "سورة الإسراء", "سورة الكهف", "سورة مريم", "سورة طه", "سورة الأنبياء", "سورة الحج", "سورة المؤمنون", "سورة النور", "سورة الفرقان", "سورة الشعراء", "سورة النمل", "سورة القصص", "سورة العنكبوت", "سورة الروم", "سورة لقمان", "سورة السجدة", "سورة الأحزاب", "سورة سبإ", "سورة فاطر", "سورة يس", "سورة الصافات", "سورة ص", "سورة الزمر", "سورة غافر", "سورة فصلت", "سورة الشورى", "سورة الزخرف", "سورة الدخان", "سورة الجاثية", "سورة الأحقاف", "سورة محمد", "سورة الفتح", "سورة الحجرات", "سورة ق", "سورة الذاريات", "سورة الطور", "سورة النجم", "سورة القمر", "سورة الرحمن", "سورة الواقعة", "سورة الحديد", "سورة المجادلة", "سورة الحشر", "سورة الممتحنة", "سورة الصف", "سورة الجمعة", "سورة المنافقون", "سورة التغابن", "سورة الطلاق", "سورة التحريم", "سورة الملك", "سورة القلم", "سورة الحاقة", "سورة المعارج", "سورة نوح", "سورة الجن", "سورة المزمل", "سورة المدثر", "سورة القيامة", "سورة الإنسان", "سورة المرسلات", "سورة النبإ", "سورة النازعات", "سورة عبس", "سورة التكوير", "سورة الانفطار", "سورة المطففين", "سورة الانشقاق", "سورة البروج", "سورة الطارق", "سورة الأعلى", "سورة الغاشية", "سورة الفجر", "سورة البلد", "سورة الشمس", "سورة الليل", "سورة الضحى", "سورة الشرح", "سورة التين", "سورة العلق", "سورة القدر", "سورة البينة", "سورة الزلزلة", "سورة العاديات", "سورة القارعة", "سورة التكاثر", "سورة العصر", "سورة الهمزة", "سورة الفيل", "سورة قريش", "سورة الماعون", "سورة الكوثر", "سورة الكافرون", "سورة النصر", "سورة المسد", "سورة الإخلاص", "سورة الفلق", "سورة الناس"];
function sName(sn){ return SURAH_NAMES[sn-1] || ''; }
function sPlain(s){ return sName(s.n) || String(s.name||''); }
var PAGES = null, AYAPAGE = null;
function buildPages() {
  if (PAGES || !QURAN) return;
  PAGES = {}; AYAPAGE = {};
  QURAN.surahs.forEach(function (s) {
    AYAPAGE[s.n] = {};
    s.ayahs.forEach(function (a) {
      (PAGES[a.p] = PAGES[a.p] || []).push({ s: s.n, sn: s.name, a: a.n, t: a.t });
      AYAPAGE[s.n][a.n] = a.p;
    });
  });
}
function normAr(x) {
  return (x || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
}
var qTab = 'surah';
function renderQuran() {
  buildPages();
  if (!QURAN) { $('#q-list').innerHTML = '<div class="empty">' + t('loading') + '</div>'; return; }
  $$('#q-tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.qt === qTab); });
  var box = $('#q-list'); box.innerHTML = '';
  if (qTab === 'surah') {
    if (S.lastRead) {
      var rb = el('div', 'card');
      rb.style.cssText = 'margin:10px 16px 0;padding:12px 14px;display:flex;align-items:center;gap:10px';
      rb.innerHTML = '<div style="flex:1;min-width:0"><b style="font-size:14.5px">كمّل من صفحة ' + S.lastRead.p + '</b>' +
        '<div class="muted">' + pageLabel(S.lastRead.p) + '</div></div><div style="color:var(--gold);font-size:22px">‹</div>';
      rb.onclick = function () { openPage(S.lastRead.p); };
      box.appendChild(rb);
    }
    if (S.bookmark) {
      var bk = el('div', 'card');
      bk.style.cssText = 'margin:8px 16px 0;padding:12px 14px;display:flex;align-items:center;gap:10px';
      bk.innerHTML = '<div style="flex:1;min-width:0"><b style="font-size:14.5px">علامتك — صفحة ' + S.bookmark.p + '</b>' +
        '<div class="muted">' + pageLabel(S.bookmark.p) + '</div></div><div style="color:var(--gold);font-size:22px">‹</div>';
      bk.onclick = function () { openPage(S.bookmark.p); };
      box.appendChild(bk);
    }
    var w = el('div', 'search');
    w.innerHTML = '<span>⌕</span><input id="q-find" placeholder="' + t('search') + ' سورة أو آية…">';
    box.appendChild(w);
    var dbox = el('div', 'wrap');
  var drow = el('div', 'row');
  drow.innerHTML = '<div class="ic">' + svgIcon('tasbih', 20) + '</div><div class="tt"><b>' + t('tiles_dhikr') + '</b><span>هدف وعدّاد لكل ذكر — أذكار الصلاة والصباح والمساء</span></div><div class="chev">‹</div>';
  drow.onclick = function () { routeGo('dhikr'); };
  dbox.appendChild(drow); box.appendChild(dbox);
  var list = el('div', 'wrap');
    QURAN.surahs.forEach(function (s) {
      var r = el('div', 'row');
      r.innerHTML = '<div class="ic" style="font-size:13px;font-weight:700">' + s.n + '</div><div class="tt"><b>' + sPlain(s) + '</b><span>' + s.en + ' • ' + s.ayahs.length + ' آية</span></div><div class="chev">‹</div>';
      r.onclick = function () { openSurah(s.n); };
      var have = dlHave(s.n, curReciter());
      var busy = DL && DL.state === 'running' && DL.surah === s.n && DL.reciter === curReciter();
      var db = el('button', 'dlbtn' + (have ? ' have' : '') + (busy ? ' busy' : ''));
      db.type = 'button';
      db.textContent = busy ? ((DL.pct || 0) + '%') : (have ? '✓' : '⤓');
      db.setAttribute('aria-label', have ? ('محفوظة — ' + sPlain(s)) : ('تحميل ' + sPlain(s)));
      db.onclick = function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        if (!nativeAudio()) { toastMsg('التحميل متاح في تطبيق أندرويد'); return; }
        if (busy) { try { N.dlCancel(); } catch (e) {} DL = null; renderQuran(); renderDl(); return; }
        if (have) {
          try { N.dlDelete(JSON.stringify({ surah: s.n, reciter: curReciter() })); } catch (e) {}
          dlItems(true); toastMsg('اتمسح تحميل ' + sPlain(s)); renderQuran(); renderDl(); return;
        }
        dlStart(s.n, curReciter());
      };
      r.insertBefore(db, r.querySelector('.chev'));
      list.appendChild(r);
    });
    box.appendChild(list);
    var inp = $('#q-find', box);
    inp.addEventListener('input', function () {
      var q = normAr(inp.value.trim());
      var rows = $$('.row', list);
      QURAN.surahs.forEach(function (s, i) {
        var hit = !q || normAr(s.name).indexOf(q) >= 0 || s.en.toLowerCase().indexOf(q) >= 0 || String(s.n) === q;
        rows[i].style.display = hit ? '' : 'none';
      });
      var old = $('#q-hits'); if (old) old.remove();
      if (q.length >= 3) {
        var hits = searchAyahs(q, 40);
        if (hits.length) {
          var hb = el('div', 'wrap');
          hb.id = 'q-hits';
          hb.appendChild(el('div', 'row', '<div class="tt"><b>نتائج في الآيات (' + hits.length + ')</b></div>'));
          hits.forEach(function (h) {
            var r = el('div', 'row');
            r.innerHTML = '<div class="tt"><b class="q" style="font-size:16px">' + h.t.slice(0, 90) + '…</b><span>' + sName(h.s) + ' • آية ' + h.a + '</span></div>';
            r.onclick = function () { openPage(h.p, h.s, h.a); };
            hb.appendChild(r);
          });
          box.insertBefore(hb, list);
        }
      }
    });
  } else if (qTab === 'juz') {
    var jw = el('div', 'wrap');
    for (var j = 1; j <= 30; j++) {
      var r = el('div', 'row');
      r.innerHTML = '<div class="ic">' + j + '</div><div class="tt"><b>الجزء ' + j + '</b><span>' + juzRange(j) + '</span></div><div class="chev">‹</div>';
      (function (jj) { r.onclick = function () { openPage(juzStartPage(jj)); }; })(j);
      jw.appendChild(r);
    }
    box.appendChild(jw);
  } else if (qTab === 'page') {
    var pw = el('div', 'wrap');
    for (var p = 1; p <= 604; p++) {
      var r2 = el('div', 'row');
      r2.innerHTML = '<div class="ic">' + p + '</div><div class="tt"><b>' + t('page') + ' ' + p + '</b><span>' + pageLabel(p) + '</span></div><div class="chev">‹</div>';
      (function (pp) { r2.onclick = function () { openPage(pp); }; })(p);
      pw.appendChild(r2);
    }
    box.appendChild(pw);
  } else {
    var bw = el('div', 'wrap');
    if (S.bookmark) {
      var bm = el('div', 'row');
      bm.innerHTML = '<div class="ic">❖</div><div class="tt"><b>' + t('bookmark') + ' • ' + t('page') + ' ' + S.bookmark.p + '</b><span>' + pageLabel(S.bookmark.p) + '</span></div><div class="chev">‹</div>';
      bm.onclick = function () { openPage(S.bookmark.p); };
      bw.appendChild(bm);
    }
    if (S.lastRead) {
      var lm = el('div', 'row');
      lm.innerHTML = '<div class="ic">◷</div><div class="tt"><b>آخر قراءة • ' + t('page') + ' ' + S.lastRead.p + '</b><span>' + pageLabel(S.lastRead.p) + '</span></div><div class="chev">‹</div>';
      lm.onclick = function () { openPage(S.lastRead.p); };
      bw.appendChild(lm);
    }
    if (!bw.children.length) bw.appendChild(el('div', 'empty', 'لا توجد علامة مرجعية بعد'));
    box.appendChild(bw);
  }
}
$$('#q-tabs button').forEach(function (b) {
  b.onclick = function () { qTab = b.dataset.qt; renderQuran(); };
});
function searchAyahs(q, lim) {
  var out = [];
  for (var i = 0; i < QURAN.surahs.length && out.length < lim; i++) {
    var s = QURAN.surahs[i];
    for (var j = 0; j < s.ayahs.length; j++) {
      var a = s.ayahs[j];
      if (normAr(a.t).indexOf(q) >= 0) { out.push({ s: s.n, sn: s.name, a: a.n, t: a.t, p: a.p }); if (out.length >= lim) break; }
    }
  }
  return out;
}
function pageLabel(p) {
  var ay = (PAGES && PAGES[p]) || [];
  if (!ay.length) return '';
  return sName(ay[0].s) + ' • آية ' + ay[0].a;
}
function juzStartPage(j) {
  for (var i = 0; i < QURAN.surahs.length; i++) {
    var s = QURAN.surahs[i];
    for (var k = 0; k < s.ayahs.length; k++) if (s.ayahs[k].j === j) return s.ayahs[k].p;
  }
  return 1;
}
function juzRange(j) {
  var first = null, last = null;
  QURAN.surahs.forEach(function (s) { s.ayahs.forEach(function (a) { if (a.j === j) { if (!first) first = { s: s, a: a }; last = { s: s, a: a }; } }); });
  if (!first) return '';
  return first.s.name + ' ' + first.a.n + ' — ' + last.s.name + ' ' + last.a.n;
}
var reader = { page: 1, fontScale: null };
function openPage(p, hlS, hlA) {
  reader.page = clamp(p || 1, 1, 604);
  renderPage(hlS, hlA);
  show('v-read');
  wirdReaderOpen();
}
function renderPage(hlS, hlA) {
  buildPages();
  var ay = PAGES[reader.page] || [];
  $('#r-title').textContent = t('page') + ' ' + reader.page;
  var fs = (S.fontScale || 1);
  var body = $('#r-body');
  var head = '';
  if (ay.length && ay[0].a === 1) head = '<div class="center" style="font-size:' + (22 * fs) + 'px;color:var(--green);margin:4px 0 12px;font-weight:700">' + sName(ay[0].s) + '</div>';
  var txt = ay.map(function (a) {
    var mark = (hlS && a.s === hlS && a.a === hlA) ? 'background:rgba(182,152,80,.28);border-radius:6px;' : '';
    return '<span class="ay" data-s="' + a.s + '" data-a="' + a.a + '" style="' + mark + '">' + a.t +
      ' <span style="font-family:inherit;font-size:.62em;color:var(--gold)">﴿' + a.a + '﴾</span> </span>';
  }).join(' ');
  var bm = (S.bookmark && S.bookmark.p === reader.page);
  var chip = '<div style="display:flex;align-items:center;justify-content:space-between;margin:2px 0 10px">' +
    '<span class="muted">' + t('page') + ' ' + reader.page + ' / 604</span>' +
    '<button class="chip' + (bm ? ' on' : '') + '" id="r-bm" style="display:inline-flex;gap:6px;align-items:center">' + svgIcon('bookmark', 16) + (bm ? 'محفوظة' : 'احفظ الصفحة') + '</button></div>';
  body.innerHTML = chip + head + '<div class="q" style="font-size:' + (23 * fs) + 'px;line-height:2.35;text-align:justify;direction:rtl">' + txt + '</div>' +
    '<div class="muted center" style="margin:18px 0 8px">' + t('page') + ' ' + reader.page + ' / 604 · اسحب لليمين أو لليسار لتقليب الصفحة</div>';
  try {
    $$('#r-body .ay').forEach(function (node) {
      var timer = null, moved = false;
      node.addEventListener('touchstart', function () {
        moved = false;
        timer = setTimeout(function () {
          timer = null;
          if (!moved) ayahSheet(parseInt(node.dataset.s, 10), parseInt(node.dataset.a, 10));
        }, 480);
      }, { passive: true });
      node.addEventListener('touchmove', function () { moved = true; if (timer) { clearTimeout(timer); timer = null; } }, { passive: true });
      node.addEventListener('touchend', function () { if (timer) { clearTimeout(timer); timer = null; } });
      node.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        ayahSheet(parseInt(node.dataset.s, 10), parseInt(node.dataset.a, 10));
      });
    });
  } catch (e) {}
  var bmb = $('#r-bm');
  if (bmb) bmb.onclick = function () {
    if (S.bookmark && S.bookmark.p === reader.page) S.bookmark = null;
    else S.bookmark = { p: reader.page, at: Date.now() };
    save(); renderPage(); if (N) N.toast(S.bookmark ? 'تم حفظ الصفحة ' + reader.page : 'تم حذف العلامة');
  };
  S.lastRead = { p: reader.page, s: ay.length ? ay[0].s : 1, a: ay.length ? ay[0].a : 1, at: Date.now() };
  save();
  wirdAddPage(reader.page);
  if (AUD.on) { markAyah(AUD.surah, AUD.ayah, false); renderABar(); }
}
var lastSurah = 0;
function openSurah(n) {
  buildPages();
  var s = QURAN.surahs[n - 1];
  var p = s.ayahs[0].p;
  lastSurah = n;
  openPage(p);
}
function turnPage(dir) {
  lastSurah = 0;
  var np = reader.page + dir;
  if (np < 1 || np > 604) return;
  reader.page = np;
  renderPage();
  var b = $('#r-body');
  if (b) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = 'pageIn .28s ease-out'; }
  window.scrollTo(0, 0);
}
function toggleRBar(force) {
  var bar = $('#r-bar'); if (!bar) return;
  var show = force === undefined ? !bar.classList.contains('show') : force;
  bar.classList.toggle('show', show);
}
(function bindReader() {
  var pb = $('#r-play');
  if (pb) pb.onclick = function () {
    var ay = (PAGES && PAGES[reader.page]) || [];
    var s = ay.length ? ay[0].s : 1, a = ay.length ? ay[0].a : 1;
    if (lastSurah && (AYAPAGE[lastSurah] || {})[1] === reader.page) { s = lastSurah; a = 1; }
    if (AUD.on && AUD.surah === s) { audToggle(); return; }   /* same surah: pause/resume */
    if (AUD.on) audStop();                                    /* another surah: stop it, then start this one */
    audStart(s, a);
  };
  var dbtn = $('#r-dl');
  if (dbtn) dbtn.onclick = function () { subAudio(); };
  var ab = $('#a-toggle'); if (ab) ab.onclick = function () { audToggle(); };
  var ap = $('#a-prev'); if (ap) ap.onclick = function () { audStep(-1, false); };
  var an = $('#a-next'); if (an) an.onclick = function () { audStep(1, false); };
  var asp = $('#a-speed'); if (asp) asp.onclick = function () { audSpeed(); };
  var arec = $('#a-rec'); if (arec) arec.onclick = function () { subReciters(); };
  var prev = $('#r-prev'), next = $('#r-next');
  if (prev) prev.onclick = function () { turnPage(-1); };
  if (next) next.onclick = function () { turnPage(1); };
  var sx = 0, sy = 0, st = 0, moved = false;
  function start(e) { var t = e.changedTouches ? e.changedTouches[0] : e; sx = t.clientX; sy = t.clientY; st = Date.now(); moved = false; }
  function end(e) {
    var t = e.changedTouches ? e.changedTouches[0] : e;
    var dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 55 && Math.abs(dy) < 70) { turnPage(dx > 0 ? -1 : 1); return; }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && Date.now() - st < 350) toggleRBar();
  }
  var body = $('#r-body');
  if (body) {
    body.addEventListener('touchstart', start, { passive: true });
    body.addEventListener('touchend', end, { passive: true });
    body.addEventListener('mousedown', start);
    body.addEventListener('mouseup', end);
  }
})();
$('#r-font').onclick = function () {
  S.fontScale = (S.fontScale || 1) >= 1.6 ? 0.9 : (S.fontScale || 1) + 0.15; save(); renderPage();
};
$('#q-search-btn').onclick = function () { qTab = 'surah'; renderQuran(); setTimeout(function () { var i = $('#q-find'); if (i) i.focus(); }, 100); };


/* ---------- تلاوة صوتية ---------- */
var RECITERS = [
  { d: 'Alafasy_128kbps', ar: 'مشاري العفاسي' },
  { d: 'Abdul_Basit_Murattal_192kbps', ar: 'عبد الباسط (مرتل)' },
  { d: 'Abdul_Basit_Mujawwad_128kbps', ar: 'عبد الباسط (مجود)' },
  { d: 'Husary_128kbps', ar: 'محمود خليل الحصري' },
  { d: 'Husary_Mujawwad_64kbps', ar: 'الحصري (مجود)' },
  { d: 'MaherAlMuaiqly128kbps', ar: 'ماهر المعيقلي' },
  { d: 'Abdurrahmaan_As-Sudais_192kbps', ar: 'عبد الرحمن السديس' },
  { d: 'Saood_ash-Shuraym_128kbps', ar: 'سعود الشريم' },
  { d: 'Yasser_Ad-Dussary_128kbps', ar: 'ياسر الدوسري' },
  { d: 'ahmed_ibn_ali_al_ajamy_128kbps', ar: 'أحمد العجمي' },
  { d: 'Ghamadi_40kbps', ar: 'سعد الغامدي' },
  { d: 'Hani_Rifai_192kbps', ar: 'هاني الرفاعي' },
  { d: 'Minshawy_Murattal_128kbps', ar: 'محمد صديق المنشاوي' },
  { d: 'Hudhaify_128kbps', ar: 'علي الحذيفي' },
  { d: 'Muhammad_Ayyoub_128kbps', ar: 'محمد أيوب' },
  { d: 'Nasser_Alqatami_128kbps', ar: 'ناصر القطامي' },
  { d: 'Abu_Bakr_Ash-Shaatree_128kbps', ar: 'أبو بكر الشاطري' },
  { d: 'Salah_Al_Budair_128kbps', ar: 'صلاح البدير' },
  { d: 'Abdullah_Basfar_192kbps', ar: 'عبد الله بصفر' },
  { d: 'aziz_alili_128kbps', ar: 'عزيز العليلي' },
  { d: 'khalefa_al_tunaiji_64kbps', ar: 'خليفة الطنيجي' }
];
var LOGO_FALLBACK = 'data:image/webp;base64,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';
var AUD = { on: false, playing: false, surah: 1, ayah: 1, pos: 0, dur: 0, el: null, nxt: null, speed: 1 };
var AUD_OWNER = null;                    /* the only element allowed to make sound */
var AUD_LAST_START = 0, AUD_LAST_KEY = ''; /* double-start guard */
function pad3(n) { return ('00' + n).slice(-3); }
function recName(d) { for (var i = 0; i < RECITERS.length; i++) { if (RECITERS[i].d === d) return RECITERS[i].ar; } return d; }
function recUrl(d, s, a) { return 'https://everyayah.com/data/' + d + '/' + pad3(s) + pad3(a) + '.mp3'; }
function nativeAudio() { return !!(N && N.audioPlay); }
/* Stop every player we own except `keep`. One source of sound, always. */
function audSilence(keep) {
  var els = [AUD.el, AUD.nxt, AUD_OWNER];
  for (var i = 0; i < els.length; i++) {
    var e = els[i];
    if (!e || e === keep) continue;
    try { e.onended = null; e.onerror = null; e.ontimeupdate = null; e.pause(); e.removeAttribute('src'); } catch (x) {}
  }
  if (AUD.nxt !== keep) AUD.nxt = null;
  if (AUD_OWNER !== keep) AUD_OWNER = null;
}
function toastMsg(m) { if (N && N.toast) N.toast(m); }
function surahAyahs(s) { try { return QURAN.surahs[s - 1].ayahs.length; } catch (e) { return 0; } }
function ayahPage(s, a) { buildPages(); return (AYAPAGE[s] && AYAPAGE[s][a]) || 1; }
function curReciter() { return S.reciter || RECITERS[0].d; }

function audStart(s, a) {
  if (!QURAN) { toastMsg('المصحف لسه بيتحمّل'); return; }
  if (s) AUD.surah = s;
  if (a) AUD.ayah = a;
  var key = AUD.surah + ':' + AUD.ayah + ':' + curReciter();
  var now = Date.now();
  if (key === AUD_LAST_KEY && now - AUD_LAST_START < 700) return; /* same start twice in a row */
  AUD_LAST_KEY = key; AUD_LAST_START = now;
  AUD.on = true; AUD.playing = true;
  AUD.speed = S.audSpeed || 1;
  if (nativeAudio()) {
    try { N.audioStop(); } catch (e) {}   /* kill anything still alive before starting */
    N.audioPlay(JSON.stringify({ surah: AUD.surah, ayah: AUD.ayah, reciter: curReciter(), mode: S.audMode || 'online', speed: AUD.speed }));
  } else if (window.ZakerNative) {
    /* the app has no native player available: say so instead of opening a second path */
    AUD.playing = false; renderABar(); toastMsg('تعذّر تشغيل التلاوة — أعد فتح التطبيق');
    return;
  } else {
    webPlay();
  }
  followAyah(true); renderABar();
}
function mkAudio() {
  var a = new Audio();
  a.preload = 'auto';
  return a;
}
function webPrefetch() {
  try {
    var total = surahAyahs(AUD.surah);
    if (AUD.ayah >= total) { AUD.nxt = null; return; }
    var want = recUrl(curReciter(), AUD.surah, AUD.ayah + 1);
    if (AUD.nxt && AUD.nxt.src && AUD.nxt.src.indexOf(want) >= 0) return;
    var n = mkAudio();
    n.src = want;
    try { n.load(); } catch (e) {}
    AUD.nxt = n;
  } catch (e) {}
}
function webPlay() {
  if (window.ZakerNative) return;   /* inside the app only the native service may play */
  try {
    audSilence(null);
    var el = mkAudio();
    AUD.el = el; AUD_OWNER = el;
    el.onended = function () { webNext(); };
    el.onerror = function () { AUD.playing = false; renderABar(); toastMsg('تعذّر تشغيل التلاوة — تحقق من الاتصال'); };
    el.ontimeupdate = function () { AUD.pos = el.currentTime || 0; AUD.dur = el.duration || 0; };
    el.src = recUrl(curReciter(), AUD.surah, AUD.ayah);
    try { el.playbackRate = AUD.speed; } catch (e) {}
    var p = el.play();
    if (p && p.catch) p.catch(function () { AUD.playing = false; renderABar(); });
    webPrefetch();
  } catch (e) {}
}
/* the next ayah is already buffered, so the switch is immediate */
function webNext() {
  var total = surahAyahs(AUD.surah);
  if (AUD.ayah >= total) { audStop(); return; }
  var want = recUrl(curReciter(), AUD.surah, AUD.ayah + 1);
  AUD.ayah = AUD.ayah + 1;
  var use = (AUD.nxt && AUD.nxt.src && AUD.nxt.src.indexOf(want) >= 0) ? AUD.nxt : null;
  AUD.nxt = null;
  if (use) {
    var old = AUD.el;
    AUD.el = use; AUD_OWNER = use;
    AUD.el.onended = function () { webNext(); };
    AUD.el.onerror = function () { AUD.playing = false; renderABar(); toastMsg('تعذّر تشغيل التلاوة — تحقق من الاتصال'); };
    AUD.el.ontimeupdate = function () { AUD.pos = AUD.el.currentTime || 0; AUD.dur = AUD.el.duration || 0; };
    try { AUD.el.playbackRate = AUD.speed; } catch (e) {}
    try { if (old) { old.onended = null; old.pause(); old.removeAttribute('src'); } } catch (e) {}
    try { var q = AUD.el.play(); if (q && q.catch) q.catch(function () {}); } catch (e) {}
  } else {
    webPlay();
  }
  followAyah(true); renderABar();
  webPrefetch();
}
function audToggle() {
  if (!AUD.on) { audStart(AUD.surah, AUD.ayah); return; }
  if (AUD.playing) {
    AUD.playing = false;
    if (nativeAudio()) N.audioPause();
    else if (AUD.el) { try { AUD.el.pause(); } catch (e) {} }
  } else {
    AUD.playing = true;
    if (nativeAudio()) N.audioResume();
    else if (AUD.el && AUD.el.src) { audSilence(AUD.el); try { AUD.el.play(); } catch (e) {} webPrefetch(); }
    else webPlay();
  }
  renderABar();
}
function audStop() {
  AUD.playing = false; AUD.on = false; AUD.pos = 0;
  AUD_LAST_KEY = ''; AUD_LAST_START = 0;   /* a start after stop is always allowed */
  if (nativeAudio()) { try { N.audioStop(); } catch (e) {} }
  audSilence(null);
  markAyah(0, 0); renderABar();
}
function audStep(dir, auto) {
  var total = surahAyahs(AUD.surah);
  var n = AUD.ayah + dir;
  if (n < 1) return;
  if (n > total) { if (auto) audStop(); return; }
  AUD.ayah = n;
  if (AUD.playing) {
    if (nativeAudio()) N.audioSeek(JSON.stringify({ surah: AUD.surah, ayah: n }));
    else webPlay();
  }
  followAyah(true); renderABar();
}
function audSpeed() {
  var steps = [0.75, 1, 1.25, 1.5];
  var i = steps.indexOf(AUD.speed);
  AUD.speed = steps[(i + 1) % steps.length];
  S.audSpeed = AUD.speed; save();
  if (nativeAudio()) N.audioSpeed(AUD.speed);
  else if (AUD.el) { try { AUD.el.playbackRate = AUD.speed; } catch (e) {} }
  renderABar();
}
function followAyah(scroll) {
  if (!AUD.surah) return;
  var p = ayahPage(AUD.surah, AUD.ayah);
  var v = $('#v-read');
  if (v && v.classList.contains('active') && reader.page !== p) { reader.page = p; renderPage(); }
  markAyah(AUD.surah, AUD.ayah, scroll);
}
function markAyah(s, a, scroll) {
  $$('.ay').forEach(function (x) { x.classList.remove('on'); });
  if (!s) return;
  var node = $('.ay[data-s="' + s + '"][data-a="' + a + '"]');
  if (!node) return;
  node.classList.add('on');
  if (scroll) { try { node.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
}
function renderABar() {
  var bar = $('#a-bar'); if (!bar) return;
  bar.classList.toggle('show', !!AUD.on);
  var tg = $('#a-toggle'); if (tg) tg.innerHTML = svgIcon(AUD.playing ? 'pause' : 'play', 20);
  var pb = $('#r-play'); if (pb) pb.innerHTML = svgIcon(AUD.playing ? 'pause' : 'play', 20);
  var rec = $('#a-rec'); if (rec) rec.textContent = recName(curReciter());
  var sub = $('#a-sub');
  if (sub) {
    var sn = QURAN ? sPlain(QURAN.surahs[AUD.surah - 1]) : '';
    sub.textContent = sn + ' · آية ' + AUD.ayah;
  }
  var sp = $('#a-speed'); if (sp) sp.textContent = (AUD.speed === 1 ? '1×' : AUD.speed + '×');
}
window.__onAudio = function (o) {
  try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { return; }
  if (o.surah) AUD.surah = o.surah;
  if (o.ayah) AUD.ayah = o.ayah;
  if (o.playing !== undefined) { AUD.playing = o.playing; if (o.playing) AUD.on = true; }
  if (o.pos != null) AUD.pos = o.pos;
  if (o.dur) AUD.dur = o.dur;
  if (o.err) toastMsg(o.err);
  if (o.ayah) followAyah(true);
  renderABar();
};
window.__onAyah = function (o) {
  try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { return; }
  if (o && o.ayah) { AUD.ayah = o.ayah; if (o.surah) AUD.surah = o.surah; AUD.on = true; AUD.playing = true; followAyah(true); renderABar(); }
};
window.__onDl = function (o) {
  try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { return; }
  DL = o || {};
  if (DL.state === 'done') { dlItems(true); toastMsg('خلص التحميل — السورة بقت محفوظة'); }
  if (DL.state === 'error') toastMsg('تعذّر التحميل — جرّب تاني');
  renderDl();
  try { if ($('#v-quran').classList.contains('active')) renderQuran(); } catch (e) {}
};


/* ---------- الشبكة ---------- */
var NET = { online: (typeof navigator.onLine === 'boolean' ? navigator.onLine : true) };
function netRender() {
  var all = document.querySelectorAll('.net-chip');
  for (var i = 0; i < all.length; i++) {
    all[i].textContent = NET.online ? 'أونلاين' : 'أوفلاين';
    all[i].className = 'net-chip ' + (NET.online ? 'on' : 'off');
  }
}
function netChip() {
  var c = document.createElement('span');
  c.className = 'net-chip ' + (NET.online ? 'on' : 'off');
  c.textContent = NET.online ? 'أونلاين' : 'أوفلاين';
  return c;
}
function mountNetChip() {
  try {
    var host = document.querySelector('.hero-top');
    if (host && !host.querySelector('.net-chip')) host.appendChild(netChip());
  } catch (e) {}
}
window.addEventListener('online', function () { NET.online = true; netRender(); });
window.addEventListener('offline', function () { NET.online = false; netRender(); });
window.__onNet = function (o) {
  try { if (typeof o === 'string') o = JSON.parse(o); } catch (e) { return; }
  if (o && typeof o.online === 'boolean') { NET.online = o.online; netRender(); }
};

/* ---------- كاش التحميلات ---------- */
var DLC = null;
function dlItems(refresh) { if (refresh || !DLC) DLC = dlList(); return DLC; }
function dlHave(s, r) {
  var a = dlItems();
  for (var i = 0; i < a.length; i++) { if (a[i].surah === s && a[i].reciter === r) return a[i]; }
  return null;
}
function dlTotal() { var a = dlItems(), t = 0; for (var i = 0; i < a.length; i++) t += (a[i].bytes || 0); return t; }

/* ---------- التفسير والحديث ---------- */
var TAFSIR = [
  { k: 'muyassar', name: 'الميسّر', kind: 'alquran', id: 'ar.muyassar', short: true },
  { k: 'mukhtasar', name: 'المختصر', kind: 'spa5k', id: 'ar-tafsir-al-mukhtasar', short: true },
  { k: 'jalalayn', name: 'الجلالين', kind: 'alquran', id: 'ar.jalalayn' },
  { k: 'ibnkathir', name: 'ابن كثير', kind: 'spa5k', id: 'ar-tafsir-ibn-kathir' },
  { k: 'tabari', name: 'الطبري', kind: 'spa5k', id: 'ar-tafsir-al-tabari' },
  { k: 'qurtubi', name: 'القرطبي', kind: 'alquran', id: 'ar.qurtubi' },
  { k: 'ibnabbas', name: 'ابن عباس — تنوير المقباس', kind: 'alquran', id: 'ar.miqbas' }
];
var SRC_LINE = {
  alquran: 'المصدر: api.alquran.cloud',
  spa5k: 'المصدر: quran.com · qul.tarteel.ai (spa5k/tafsir_api)'
};
var tfState = { s: 1, a: 1, tab: 'tafsir', mode: 'all', one: 'muyassar' };
var tfTexts = {};      // key -> text (loaded this session)
var tfOpen = {};       // key -> expanded (long text)
var tfToken = 0;
function ayahText(s, a) {
  try {
    var it = QURAN.surahs[s - 1].ayahs[a - 1];
    if (!it) return '';
    return typeof it === 'string' ? it : (it.t || '');
  } catch (e) { return ''; }
}
function tfKey(k, s, a) { return 'tf:' + k + ':' + s + ':' + a; }
function tfCached(k, s, a) { try { return localStorage.getItem(tfKey(k, s, a)); } catch (e) { return null; } }
function tfStore(k, s, a, txt) { try { localStorage.setItem(tfKey(k, s, a), txt); } catch (e) {} }
function tfSrc(k) { for (var i = 0; i < TAFSIR.length; i++) if (TAFSIR[i].k === k) return TAFSIR[i]; return TAFSIR[0]; }
function tfUrl(src, s, a) {
  if (src.kind === 'spa5k') return 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/' + src.id + '/' + s + '/' + a + '.json';
  return 'https://api.alquran.cloud/v1/ayah/' + s + ':' + a + '/' + src.id;
}
function tfFetch(src, s, a) {
  return fetch(tfUrl(src, s, a), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (d) {
      var t = src.kind === 'spa5k' ? (d && d.text) : (d && d.data && d.data.text);
      if (!t) throw 0;
      return String(t).trim();
    });
}
function tfClean(t) {
  return String(t || '')
    .replace(/\[\s*\[[^\]]*\]\s*\]/g, ' ')
    .replace(/\[\[[^\]]*\]\]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function ayahSheet(s, a) {
  closeSheet();
  var wrap = el('div', 'sheet-back');
  wrap.id = 'ay-sheet';
  var box = el('div', 'sheet');
  box.appendChild(el('div', 'sheet-t', 'آية ' + a + ' · ' + sName(s)));
  var items = [
    ['📖', 'تفسير الآية', function () { closeSheet(); openTafsir(s, a); }],
    ['📋', 'نسخ الآية', function () { closeSheet(); copyAyah(s, a); }],
    ['↗', 'مشاركة', function () { closeSheet(); shareAyah(s, a); }]
  ];
  if (AUD.on) items.push(['▶', 'تشغيل من هنا', function () { closeSheet(); audStart(s, a); }]);
  items.forEach(function (it) {
    var r = el('div', 'sheet-row');
    r.innerHTML = '<span class="si">' + it[0] + '</span><span>' + it[1] + '</span>';
    r.onclick = it[2];
    box.appendChild(r);
  });
  wrap.appendChild(box);
  wrap.onclick = function (e) { if (e.target === wrap) closeSheet(); };
  document.body.appendChild(wrap);
}
function closeSheet() { var s = $('#ay-sheet'); if (s) s.remove(); }

function ayahLine(s, a) { return ayahText(s, a) + ' ﴿' + a + '﴾ — ' + sName(s); }
function copyAyah(s, a) {
  var txt = ayahLine(s, a);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function () { toastMsg('اتنسخت الآية'); })
      .catch(function () { toastMsg('تعذّر النسخ'); });
  } else toastMsg('تعذّر النسخ');
}
function shareAyah(s, a) {
  var txt = ayahLine(s, a);
  if (navigator.share) navigator.share({ text: txt }).catch(function () {});
  else copyAyah(s, a);
}

function openTafsir(s, a) {
  tfState.s = s; tfState.a = a;
  tfState.tab = 'tafsir';
  tfState.mode = S.tfMode === 'one' ? 'one' : 'all';
  tfState.one = S.tfOne || 'muyassar';
  tfTexts = {}; tfOpen = {}; tfToken++;
  var b = subShell('تفسير الآية');
  b.id = 'tf-body';
  renderTafsir();
}

function renderTafsir() {
  var b = $('#tf-body'); if (!b) return;
  var s = tfState.s, a = tfState.a;
  var h = '<div class="wrap">';
  h += '<div class="tf-ayah">' + ayahText(s, a) + ' <span class="tf-num">﴿' + a + '﴾</span></div>';
  h += '<div class="tf-chips" id="tf-tabs">' +
    '<button class="chip' + (tfState.tab === 'tafsir' ? ' on' : '') + '" data-tab="tafsir">تفسير</button>' +
    '<button class="chip' + (tfState.tab === 'hadith' ? ' on' : '') + '" data-tab="hadith">حديث</button></div>';
  h += '</div>';
  b.innerHTML = h;
  $$('[data-tab]', b).forEach(function (x) {
    x.onclick = function () { tfState.tab = x.dataset.tab; renderTafsir(); };
  });
  if (tfState.tab === 'hadith') { renderHadith(b); return; }

  var secs = tfState.mode === 'one' ? [tfSrc(tfState.one)] : TAFSIR;
  var chips = '<div class="wrap"><div class="tf-chips" style="flex-wrap:wrap">' +
    '<button class="chip' + (tfState.mode === 'all' ? ' on' : '') + '" data-mode="all">كل المصادر</button>' +
    TAFSIR.map(function (t) { return '<button class="chip' + (tfState.mode === 'one' && tfState.one === t.k ? ' on' : '') + '" data-one="' + t.k + '">' + t.name + '</button>'; }).join('') +
    '</div></div>';
  b.insertAdjacentHTML('beforeend', chips);
  $$('[data-mode]', b).forEach(function (x) { x.onclick = function () { tfState.mode = 'all'; S.tfMode = 'all'; save(); renderTafsir(); }; });
  $$('[data-one]', b).forEach(function (x) {
    x.onclick = function () { tfState.mode = 'one'; tfState.one = x.dataset.one; S.tfMode = 'one'; S.tfOne = x.dataset.one; save(); renderTafsir(); };
  });
  var host = el('div', 'wrap');
  host.id = 'tf-list';
  b.appendChild(host);
  var token = tfToken;
  secs.forEach(function (src) {
    var card = el('div', 'card');
    card.style.cssText = 'padding:14px;margin-top:12px';
    card.id = 'tfs-' + src.k;
    card.innerHTML = '<div class="tf-h">' + src.name + '</div><div class="tf-src">' + SRC_LINE[src.kind] + '</div>' +
      '<div class="tf-body-t" id="tft-' + src.k + '"><span class="tf-skel"></span><span class="tf-skel"></span></div>';
    host.appendChild(card);
    var cached = tfCached(src.k, s, a);
    if (cached) { tfShow(src, cached, false); return; }
    if (!NET.online) {
      var o = $('#tft-' + src.k);
      if (o) o.innerHTML = '<span class="muted">مش محفوظ على الجهاز ومفيش إنترنت.</span>';
      return;
    }
    tfFetch(src, s, a).then(function (txt) {
      if (token !== tfToken) return;
      var t = tfClean(txt);
      if (!t) throw 0;
      tfStore(src.k, s, a, t);
      tfShow(src, t, false);
    }).catch(function () {
      if (token !== tfToken) return;
      var c = $('#tfs-' + src.k);
      if (c) c.remove();
    });
  });
  var foot = el('div', 'muted center');
  foot.style.cssText = 'font-size:11.5px;line-height:1.8;padding:14px 6px 22px';
  foot.textContent = 'كل تفسير بيتحمّل لوحده وبيتحفظ على جهازك أول ما يفتح، فبيرجع يشتغل أوفلاين. المصادر: api.alquran.cloud و quran.com (qul.tarteel.ai).';
  b.appendChild(foot);
}

function tfShow(src, text, expanded) {
  var o = $('#tft-' + src.k); if (!o) return;
  var long = text.length > 700;
  var shown = (long && !expanded) ? text.slice(0, 700).replace(/\s+\S*$/, '') + '…' : text;
  var html = '<div class="tf-text">' + esc(shown) + '</div>';
  if (long) html += '<button class="btn ghost tf-more" style="padding:8px;margin-top:8px">' + (expanded ? 'اقرأ أقل' : 'اقرأ المزيد (' + Math.round(text.length / 1000 * 10) / 10 + ' ألف حرف)') + '</button>';
  o.innerHTML = html;
  var btn = o.querySelector('.tf-more');
  if (btn) btn.onclick = function () { tfOpen[src.k] = !tfOpen[src.k]; tfShow(src, text, !!tfOpen[src.k]); };
}

function renderHadith(b) {
  var s = tfState.s, a = tfState.a;
  var host = el('div', 'wrap');
  host.style.marginTop = '12px';
  b.appendChild(host);
  var DB = window.BUKHARI;
  var nums = (DB && DB.map && DB.map[s + ':' + a]) || [];
  var head = el('div', 'muted');
  head.style.cssText = 'font-size:12px;line-height:1.9;padding:2px 4px 8px';
  head.textContent = 'صحيح البخاري — الأحاديث اللي فيها نص الآية. الرقم على ترقيم sunnah.com.';
  host.appendChild(head);
  if (!nums.length) {
    var none = el('div', 'card');
    none.style.cssText = 'padding:16px';
    none.innerHTML = '<div class="tf-h">لا يوجد حديث في صحيح البخاري فيه نص هذه الآية</div>' +
      '<div class="muted" style="margin-top:6px;line-height:1.8">مفيش حديث في الكتاب بيروي نص الآية دي، فمش بنحط حديث مش مناسب. جرّب تبويب «تفسير» — ابن كثير والطبري بينقلوا الأحاديث والآثار جوه التفسير.</div>';
    host.appendChild(none);
    return;
  }
  nums.slice(0, 8).forEach(function (n) {
    var rec = (DB.h && DB.h[n]) || null;
    var txt = rec ? rec[2] : '';
    var bookName = rec ? rec[1] : '';
    var card = el('div', 'card');
    card.style.cssText = 'padding:14px;margin-top:10px';
    var short = txt.length > 520;
    card.innerHTML = '<div class="tf-h">صحيح البخاري — حديث ' + n + '</div>' +
      '<div class="tf-src">صحيح البخاري · رقم ' + n + ' على sunnah.com</div>' +
      '<div class="tf-text" id="bh-' + n + '">' + esc(short ? txt.slice(0, 520).replace(/\s+\S*$/, '') + '…' : txt) + '</div>' +
      (short ? '<button class="btn ghost" data-bh="' + n + '" style="padding:8px;margin-top:8px">اقرأ الحديث كامل</button>' : '') +
      '<button class="btn ghost" data-bho="' + n + '" style="padding:8px;margin-top:8px">افتح على sunnah.com</button>';
    host.appendChild(card);
    var more = card.querySelector('[data-bh]');
    if (more) more.onclick = function () {
      var o = $('#bh-' + n); if (o) o.textContent = txt;
      more.remove();
    };
    card.querySelector('[data-bho]').onclick = function () {
      var u = 'https://sunnah.com/bukhari:' + n;
      if (N && N.openUrl) N.openUrl(u); else window.open(u, '_blank');
    };
  });
  if (nums.length > 8) {
    var rest = el('div', 'muted center');
    rest.style.padding = '10px';
    rest.textContent = 'فيه ' + (nums.length - 8) + ' أحاديث كمان لهذه الآية على sunnah.com';
    host.appendChild(rest);
  }
}

/* ---------- التحميل ---------- */
var DL = null;
function dlStart(surah, reciter) {
  if (!nativeAudio()) { toastMsg('التحميل للأوفلاين متاح في تطبيق أندرويد فقط'); return; }
  DL = { state: 'running', surah: surah, reciter: reciter, pct: 0 };
  N.dlStart(JSON.stringify({ surah: surah, reciter: reciter }));
  renderDl();
  try { if ($('#v-quran').classList.contains('active')) renderQuran(); } catch (e) {}
}
function dlList() {
  if (!nativeAudio()) return [];
  try { return JSON.parse(N.dlList() || '[]'); } catch (e) { return []; }
}
function fmtSize(b) { b = b || 0; return b > 1048576 ? (b / 1048576).toFixed(1) + ' م.ب' : Math.round(b / 1024) + ' ك.ب'; }
function renderDl() {
  var box = $('#dl-box'); if (!box) return;
  var h = '';
  if (DL && DL.state === 'running') {
    h += '<div class="card" style="padding:14px;margin-bottom:12px">' +
      '<div style="display:flex;justify-content:space-between;margin-bottom:8px"><b>جاري تحميل ' + sPlain(QURAN.surahs[DL.surah - 1]) + '</b><span class="muted">' + (DL.pct || 0) + '%</span></div>' +
      '<div style="height:8px;border-radius:6px;background:var(--line);overflow:hidden"><div style="height:100%;width:' + (DL.pct || 0) + '%;background:var(--green)"></div></div>' +
      '<button class="btn ghost" id="dl-cancel" style="margin-top:10px;padding:9px">إلغاء</button></div>';
  }
  var items = dlList();
  if (!items.length) {
    h += '<div class="muted center" style="margin:14px 0">لا توجد سور محمّلة على الجهاز.</div>';
  } else {
    h += '<div class="wrap">';
    items.forEach(function (it, i) {
      h += '<div class="row" data-dl="' + i + '"><div class="ic">' + svgIcon('quran', 20) + '</div>' +
        '<div class="tt"><b>' + sPlain(QURAN.surahs[it.surah - 1]) + '</b><span>' + recName(it.reciter) + ' · ' + fmtSize(it.bytes) + '</span></div>' +
        '<div class="chev">✕</div></div>';
    });
    h += '</div>';
  }
  box.innerHTML = h;
  var c = $('#dl-cancel');
  if (c) c.onclick = function () { if (N) N.dlCancel(); DL = null; renderDl(); };
  $$('[data-dl]', box).forEach(function (r) {
    r.onclick = function () {
      var it = items[parseInt(r.dataset.dl, 10)];
      if (!it) return;
      if (N) N.dlDelete(JSON.stringify({ surah: it.surah, reciter: it.reciter }));
      setTimeout(renderDl, 300);
    };
  });
}
function subAudio() {
  var b = subShell('التلاوة والصوت');
  var g = el('div', 'wrap');
  var r1 = el('div', 'row');
  r1.innerHTML = '<div class="ic">' + svgIcon('dev', 20) + '</div><div class="tt"><b>القارئ</b><span>' + recName(curReciter()) + '</span></div><div class="chev">‹</div>';
  r1.onclick = function () { subReciters(); };
  g.appendChild(r1);
  var r2 = el('div', 'row');
  var on = (S.audMode || 'online') === 'online';
  r2.innerHTML = '<div class="ic">' + svgIcon('download', 20) + '</div><div class="tt"><b>وضع التشغيل</b><span>' + (on ? 'أونلاين — بدون تحميل' : 'أوفلاين — من الملفات المحمّلة') + '</span></div><div class="chev">‹</div>';
  r2.onclick = function () {
    S.audMode = (S.audMode === 'online') ? 'offline' : 'online'; save(); subAudio();
  };
  g.appendChild(r2);
  b.appendChild(g);

  var c = el('div', 'wrap');
  c.style.marginTop = '14px';
  var head = el('div', 'muted');
  head.style.cssText = 'margin:0 4px 8px;font-size:12.5px';
  head.textContent = 'تحميل السور للاستماع بدون إنترنت';
  c.appendChild(head);
  var tot = el('div', 'dl-total');
  tot.innerHTML = '<span>المحمّل على الجهاز: ' + fmtSize(dlTotal()) + '</span>';
  var da = el('button', 'chip');
  da.textContent = 'مسح الكل';
  da.onclick = function () {
    if (!nativeAudio()) { toastMsg('التحميل متاح في تطبيق أندرويد'); return; }
    var items = dlItems();
    items.forEach(function (it) { try { N.dlDelete(JSON.stringify({ surah: it.surah, reciter: it.reciter })); } catch (e) {} });
    setTimeout(function () { dlItems(true); subAudio(); toastMsg('اتمسح كل التحميلات'); }, 500);
  };
  tot.appendChild(da);
  c.appendChild(tot);
  var box = el('div', '');
  box.id = 'dl-box';
  c.appendChild(box);
  b.appendChild(c);

  var cur = el('div', 'wrap');
  cur.style.marginTop = '10px';
  var dbtn = el('button', 'btn');
  var sn = QURAN ? sPlain(QURAN.surahs[(S.lastRead && S.lastRead.s ? S.lastRead.s : 1) - 1]) : '';
  var curSurah = (S.lastRead && S.lastRead.s) ? S.lastRead.s : 1;
  dbtn.textContent = nativeAudio() ? ('تحميل ' + sn) : 'التحميل متاح في تطبيق أندرويد';
  dbtn.onclick = function () {
    if (!nativeAudio()) { toastMsg('افتح التطبيق على أندرويد لتحميل السور'); return; }
    dlStart(curSurah, curReciter());
  };
  cur.appendChild(dbtn);
  b.appendChild(cur);
  b.appendChild(el('div', 'muted center', 'الصوت بيتشغّل من everyayah.com. في أندرويد بيكمل في الخلفية مع إشعار تحكّم، وفي الويب لازم الصفحة تفضل مفتوحة.'));
  renderDl();
}
function subReciters() {
  var b = subShell('القارئ');
  var g = el('div', 'wrap');
  RECITERS.forEach(function (r) {
    var row = el('div', 'row');
    var sel = curReciter() === r.d;
    row.innerHTML = '<div class="ic">' + svgIcon('dev', 20) + '</div><div class="tt"><b>' + r.ar + '</b><span>' + r.d.replace(/_/g, ' ') + '</span></div><div class="chev">' + (sel ? '✓' : '') + '</div>';
    row.onclick = function () {
      S.reciter = r.d; save(); toastMsg('القارئ: ' + r.ar);
      if (AUD.on) { audStop(); }
      subAudio();
    };
    g.appendChild(row);
  });
  b.appendChild(g);
}

/* ---------- prayer view ---------- */
function renderPrayer() {
  var tt = todayTimes(0), np = nextPrayer();
  $('#p-loc').textContent = S.locName + '  (' + S.lat.toFixed(3) + ', ' + S.lon.toFixed(3) + ')';
  var box = $('#p-list'); box.innerHTML = '';
  PKEYS.forEach(function (k) {
    var d = el('div', 'row');
    d.style.borderBottom = '1px solid var(--line)';
    d.innerHTML = '<div class="ic">' + svgIcon(k === 'sunrise' ? 'sun' : 'clock', 20) + '</div><div class="tt"><b>' + t(k) + '</b></div><div style="font-weight:700;direction:ltr">' + fmt(tt[k].getHours(), tt[k].getMinutes()) + '</div>';
    if (k === np.key) d.style.background = 'rgba(182,152,80,.12)';
    box.appendChild(d);
  });
  var m = METHODS[S.method];
  $('#p-method').textContent = (S.lang === 'ar' ? m.ar : m.n) + ' • ' + (S.madhab === 2 ? 'حنفي' : 'شافعي/مالكي/حنبلي');
  $('#p-calc-sub').textContent = S.lang === 'ar' ? m.ar : m.n;
  $('#p-loc-sub').textContent = S.autoLoc ? 'تلقائي عبر GPS' : 'يدوي';
}

/* ---------- qibla ---------- */
var qibla = { heading: 0, offset: 0, listening: false, native: false, acc: 0, noSensor: false, seen: false };
function qbState(msg, color) {
  var e = $('#qb-state'); if (!e) return;
  e.textContent = msg || '';
  e.style.color = color || '';
}
function startQibla() {
  var b = qiblaBearing(S.lat, S.lon);
  $('#qb-deg').textContent = Math.round(b) + '°';
  $('#qb-dist').textContent = 'المسافة إلى الكعبة: ' + distToKaaba(S.lat, S.lon).toLocaleString('en-US') + ' كم';
  drawQibla(b, qibla.heading);
  qibla.seen = false;
  if (N && N.startCompass) {
    qibla.native = true;
    try { N.startCompass(S.lat, S.lon); } catch (e) {}
    qbState('جارٍ قراءة حساسات الهاتف…');
    return;
  }
  if (window.ZAKER_WEB && typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
    try { DeviceOrientationEvent.requestPermission().catch(function () {}); } catch (e) {}
  }
  if (!qibla.listening) {
    qibla.listening = true;
    window.addEventListener('deviceorientationabsolute', onOrient, true);
    window.addEventListener('deviceorientation', onOrient, true);
  }
  qbState('نسخة الويب: البوصلة تعمل على الهاتف فقط');
}
/* native compass stream from the Android sensors (true north, declination applied) */
window.__onHeading = function (o) {
  if (!o) return;
  if (o.h == null || o.h < 0) {
    qibla.noSensor = true;
    qbState('الهاتف مافيهوش حساس بوصلة — استخدم الزاوية المكتوبة فوق واتجه ناحية الشمال');
    return;
  }
  qibla.noSensor = false;
  qibla.seen = true;
  var target = fixA(o.h + qibla.offset);
  var diff = ((target - qibla.heading + 540) % 360) - 180;
  qibla.heading = fixA(qibla.heading + diff * 0.3);
  var bearing = qiblaBearing(S.lat, S.lon);
  drawQibla(bearing, qibla.heading);
  var off = Math.abs(((bearing - qibla.heading + 540) % 360) - 180);
  var hint = $('#qb-hint');
  if (hint) {
    if (off < 6) { hint.textContent = 'أنت في اتجاه القبلة ✓'; hint.style.color = 'var(--green)'; }
    else { hint.textContent = (off < 180 ? 'لف يمين ' : 'لف شمال ') + Math.round(off) + '°'; hint.style.color = ''; }
  }
  qbState('اتجاه الهاتف: ' + Math.round(qibla.heading) + '° · ' + (o.acc >= 3 ? 'حساسات مدموجة' : 'حساسات منفصلة') + (qibla.offset ? ' · معايرة ' + qibla.offset + '°' : ''));
};
function onOrient(e) {
  var h = null;
  if (e.webkitCompassHeading != null) h = e.webkitCompassHeading;
  else if (e.alpha != null) h = 360 - e.alpha;
  if (h == null) return;
  qibla.heading = fixA(h + qibla.offset);
  drawQibla(qiblaBearing(S.lat, S.lon), qibla.heading);
  $('#qb-deg').textContent = Math.round(qiblaBearing(S.lat, S.lon)) + '°';
}
function drawQibla(bearing, heading) {
  var c = $('#qibla-canvas'); if (!c) return;
  var g = c.getContext('2d'), W = c.width, H = c.height, cx = W / 2, cy = H / 2, R = W / 2 - 20;
  g.clearRect(0, 0, W, H);
  var dark = document.documentElement.getAttribute('data-theme') === 'dark';
  // dial
  g.save(); g.translate(cx, cy); g.rotate((-heading) * D2R);
  g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.fillStyle = dark ? '#13211d' : '#ffffff'; g.fill();
  g.lineWidth = 6; g.strokeStyle = '#B69850'; g.stroke();
  for (var i = 0; i < 72; i++) {
    var a = i * 5 * D2R, big = i % 9 === 0;
    g.beginPath(); g.moveTo(Math.sin(a) * (R - 8), -Math.cos(a) * (R - 8));
    g.lineTo(Math.sin(a) * (R - (big ? 34 : 18)), -Math.cos(a) * (R - (big ? 34 : 18)));
    g.strokeStyle = big ? '#B69850' : 'rgba(24,91,70,.35)'; g.lineWidth = big ? 4 : 2; g.stroke();
  }
  var dirs = [['ش', 0], ['ق', 90], ['ج', 180], ['غ', 270]];
  g.font = 'bold 30px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  dirs.forEach(function (d) {
    var a = d[1] * D2R;
    g.fillStyle = d[1] === 0 ? '#B69850' : (dark ? '#9fb3ac' : '#185B46');
    g.fillText(d[0], Math.sin(a) * (R - 58), -Math.cos(a) * (R - 58));
  });
  // qibla arrow
  g.save(); g.rotate(bearing * D2R);
  g.beginPath(); g.moveTo(0, -R + 24); g.lineTo(-26, 30); g.lineTo(0, 8); g.lineTo(26, 30); g.closePath();
  g.fillStyle = '#185B46'; g.fill();
  g.beginPath(); g.arc(0, -R + 46, 12, 0, Math.PI * 2); g.fillStyle = '#B69850'; g.fill();
  g.restore();
  g.restore();
  // fixed pointer
  g.save(); g.translate(cx, cy);
  g.beginPath(); g.moveTo(0, -R - 4); g.lineTo(-16, -R + 26); g.lineTo(16, -R + 26); g.closePath();
  g.fillStyle = '#B69850'; g.fill();
  g.restore();
}
$('#qb-cal').onclick = function () {
  qibla.offset = fixA(qibla.offset + 15);
  if (N) N.toast('معايرة: +15° (اضبط حتى يتطابق الشمال مع المؤشر)');
};
$('#qb-refresh').onclick = function () { askLocation(function () { startQibla(); }); };

/* ---------- adhkar ---------- */
var ADHKAR = window.ADHKAR_DATA || null;
var aFavOnly = false;
function renderAdhkar() {
  if (!ADHKAR) { $('#a-list').innerHTML = '<div class="empty">' + t('loading') + '</div>'; return; }
  var box = $('#a-list'); box.innerHTML = '';
  var top = el('div', 'chips');
  var c1 = el('button', 'chip' + (aFavOnly ? '' : ' on'), 'كل الأذكار');
  var c2 = el('button', 'chip' + (aFavOnly ? ' on' : ''), '♥ ' + t('favs'));
  c1.onclick = function () { aFavOnly = false; renderAdhkar(); };
  c2.onclick = function () { aFavOnly = true; renderAdhkar(); };
  top.appendChild(c1); top.appendChild(c2); box.appendChild(top);
  var list = el('div', 'wrap');
  ADHKAR.chapters.forEach(function (ch, i) {
    var isFav = S.favs.indexOf(i) >= 0;
    if (aFavOnly && !isFav) return;
    var r = el('div', 'row');
    r.innerHTML = '<div class="ic">' + svgIcon(isFav ? 'adhkar' : 'hands', 20) + '</div><div class="tt"><b>' + ch.name + '</b><span>' + ch.items.length + ' ذكر</span></div><div class="chev">‹</div>';
    r.onclick = function () { openChapter(i); };
    list.appendChild(r);
  });
  box.appendChild(list);
}
var curChapter = null;
function openChapter(i) {
  curChapter = i;
  var ch = ADHKAR.chapters[i];
  $('#a-title').textContent = ch.name;
  var body = $('#a-body'); body.innerHTML = '';
  var head = el('div', 'card');
  head.style.padding = '12px 14px';
  head.innerHTML = '<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;font-weight:700">' + ch.name + '</div>' +
    '<button class="chip' + (S.favs.indexOf(i) >= 0 ? ' on' : '') + '" id="ch-fav">♥ ' + t('favs') + '</button></div>';
  if ([24, 26, 27, 28].indexOf(i) >= 0) {
    var dc = null;
    for (var q = 0; q < DCATS.length; q++) if (DCATS[q].ch === i) { dc = DCATS[q]; break; }
    if (dc) {
      var dbtn = el('button', 'btn', 'افتح في العداد');
      dbtn.style.marginTop = '10px';
      dbtn.onclick = function () { S.dhikrCat = dc.k; S.dhikrIdx = 0; save(); renderDhikr(); show('v-dhikr'); };
      body.appendChild(dbtn);
    }
  }
  body.appendChild(head);
  head.querySelector('#ch-fav').onclick = function () {
    var k = S.favs.indexOf(i);
    if (k >= 0) S.favs.splice(k, 1); else S.favs.push(i);
    save(); this.classList.toggle('on');
  };
  ch.items.forEach(function (it, k) {
    var c = el('div', 'card');
    c.style.marginTop = '12px'; c.style.padding = '14px';
    var cnt = statGet('adh.' + i + '.' + k, 0);
    c.innerHTML = '<div class="q" style="font-size:19px;line-height:2">' + it.t + '</div>' +
      (it.r ? '<div class="muted" style="margin-top:8px">المصدر: ' + it.r + '</div>' : '') +
      '<div style="display:flex;align-items:center;gap:10px;margin-top:12px">' +
      '<button class="btn" style="width:auto;padding:10px 18px" data-inc>عدد ' + it.c + '</button>' +
      '<div style="flex:1"></div><div class="muted" data-cnt>' + cnt + ' / ' + it.c + '</div></div>';
    body.appendChild(c);
    c.querySelector('[data-inc]').onclick = function () {
      var v = statGet('adh.' + i + '.' + k, 0) + 1;
      stat('adh.' + i + '.' + k, v);
      c.querySelector('[data-cnt]').textContent = v + ' / ' + it.c;
      if (N) N.vibrate(12);
      if (v === it.c) { if (N) { N.vibrate(80); N.toast('تم ✓'); } }
    };
  });
  show('v-adhkar-ch');
}
$('#a-fav').onclick = function () { aFavOnly = !aFavOnly; renderAdhkar(); };

/* ---------- tasbih ---------- */
var DHIKR = ['سُبْحَانَ اللهِ', 'الْحَمْدُ لِلَّهِ', 'اللهُ أَكْبَرُ', 'لَا إِلَهَ إِلَّا اللهُ', 'أَسْتَغْفِرُ اللهَ', 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ'];
var tasbih = { count: 0 };
function renderTasbih() {
  var c = $('#t-dhikr'); c.innerHTML = '';
  DHIKR.forEach(function (d, i) {
    var b = el('button', 'chip' + (i === S.tasbihDhikr ? ' on' : ''), d);
    b.onclick = function () { S.tasbihDhikr = i; save(); renderTasbih(); };
    c.appendChild(b);
  });
  tasbih.count = statGet('tasbih.' + todayKey(), 0);
  $('#t-count').textContent = tasbih.count;
  $('#t-target').textContent = 'من ' + S.tasbihTarget;
  var tot = statGet('tasbih.total', 0);
  $('#t-today').textContent = 'اليوم: ' + tasbih.count + ' • الإجمالي: ' + tot;
}
$('#t-btn').onclick = function () {
  tasbih.count++;
  stat('tasbih.' + todayKey(), tasbih.count);
  stat('tasbih.total', statGet('tasbih.total', 0) + 1);
  $('#t-count').textContent = tasbih.count;
  if (N) N.vibrate(tasbih.count % S.tasbihTarget === 0 ? 90 : 10);
  if (tasbih.count % S.tasbihTarget === 0 && N) N.toast('تم ' + tasbih.count + ' ✓');
  var tot = statGet('tasbih.total', 0);
  $('#t-today').textContent = 'اليوم: ' + tasbih.count + ' • الإجمالي: ' + tot;
};
$('#t-reset').onclick = function () { stat('tasbih.' + todayKey(), 0); tasbih.count = 0; renderTasbih(); };
$('#t-minus').onclick = function () { tasbih.count = Math.max(0, tasbih.count - 1); stat('tasbih.' + todayKey(), tasbih.count); renderTasbih(); };
$('#t-set').onclick = function () {
  var v = prompt('العدد المستهدف', String(S.tasbihTarget));
  if (v) { S.tasbihTarget = clamp(parseInt(v, 10) || 33, 1, 10000); save(); renderTasbih(); }
};


/* ---------- dhikr counter (عداد الأذكار) ---------- */
var DCATS = [
  { k: 'fajr', n: 'الفجر', ch: 24 },
  { k: 'dhuhr', n: 'الظهر', ch: 24 },
  { k: 'asr', n: 'العصر', ch: 24 },
  { k: 'maghrib', n: 'المغرب', ch: 24 },
  { k: 'isha', n: 'العشاء', ch: 24 },
  { k: 'morning', n: 'الصباح', ch: 26 },
  { k: 'evening', n: 'المساء', ch: 27 },
  { k: 'sleep', n: 'النوم', ch: 28 }
];
var DPRAYER = [{"s": "أستغفر الله","t": "أَسْتَغْفِرُ اللَّهَ","g": 3,"r": "مسلم 1/ 414"},{"s": "اللهم أنت السلام","t": "اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الجَلَالِ وَالإِكْرَامِ","g": 1,"r": "مسلم 1/ 414"},{"s": "لا مانع لما أعطيت","t": "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ وَلَا مُعْطِيَ لِمَا مَنَعْتَ وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ","g": 1,"r": "البخاري 1/ 255 ومسلم 1/ 414"},{"s": "سبحان الله","t": "سُبْحَانَ اللَّهُ","g": 33,"r": "مسلم 1/ 418"},{"s": "الحمد لله","t": "الحَمْدُ لِلَّهِ","g": 33,"r": "مسلم 1/ 418"},{"s": "الله أكبر","t": "اللَّهُ أَكْبَرُ","g": 33,"r": "مسلم 1/ 418"},{"s": "تمام المائة","t": "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ المُلْكُ وَلَهُ الحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ","g": 1,"r": "مسلم 1/ 418 — تمام المائة"},{"s": "آية الكرسي","t": "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ\r\n{اللّهُ لاَ إِلَـهَ إِلاَّ هُوَ الْحَيُّ الْقَيُّومُ لاَ تَأْخُذُهُ سِنَةٌ وَلاَ نَوْمٌ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الأَرْضِ مَن ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلاَّ بِإِذْنِهِ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ وَلاَ يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلاَّ بِمَا شَاء وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالأَرْضَ وَلاَ يَؤُودُهُ حِفْظُهُمَا وَهُوَ الْعَلِيُّ الْعَظِيمُ}","g": 1,"r": "من قرأها دبر كل صلاة لم يمنعه من دخول الجنة إلا أن يموت . والنسائي في عمل اليوم والليلة برقم 100، وابن السني برقم 121 وصححه الجامع 5/ 339 وسلسلة الأحاديث الصحيحة 2/ 697 برقم 972"},{"s": "المعوذات","t": "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\r\n{قُلْ هُوَ اللَّهُ أَحَدٌ * اللَّهُ الصَّمَدُ * لَمْ يَلِدْ وَلَمْ يُولَدْ * وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ}\r\n\r\nبِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\r\n{قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ * مِن شَرِّ مَا خَلَقَ * وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ * وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ * وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ}\r\n\r\nبِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ\r\n{قُلْ أَعُوذُ بِرَبِّ النَّاسِ * مَلِكِ النَّاسِ * إِلَهِ النَّاسِ * مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ * الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ * مِنَ الْجِنَّةِ وَالنَّاسِ}","g": 1,"r": "أبو داود 2/ 86 والنسائي 3/ 68 وانظر صحيح التّرمذي 2/ 8 والسور الثلاث يقال لها المعوذات وانظر فتح الباري 9/ 62"}];
var DMSG = [
  'ما شاء الله — تمّ الهدف ✓',
  'كمّلته، ربنا يتقبّل منك',
  'ذكرٌ خفيف على اللسان، عظيم في الميزان',
  'نور على نور ✨',
  'أحسنت، خطوة جديدة في طريقك',
  'واصل، الباقي قريب'
];
var D = null, dTimer = null;
function dLoad() {
  if (D) return D;
  var o = null;
  try { o = JSON.parse(localStorage.getItem('zaker.dhikr') || 'null'); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') o = {};
  if (!o.counts || typeof o.counts !== 'object') o.counts = {};
  if (typeof o.total !== 'number') o.total = 0;
  if (!o.streak || typeof o.streak !== 'object') o.streak = { n: 0, last: '' };
  if (o.day !== todayKey()) { o.day = todayKey(); o.counts = {}; }
  D = o;
  return D;
}
function dSave() { try { localStorage.setItem('zaker.dhikr', JSON.stringify(dLoad())); } catch (e) {} }
function dCat() {
  for (var i = 0; i < DCATS.length; i++) if (DCATS[i].k === S.dhikrCat) return DCATS[i];
  return DCATS[0];
}
function dItems(cat) {
  if (cat.ch === 24) return DPRAYER;
  var ch = ADHKAR && ADHKAR.chapters ? ADHKAR.chapters[cat.ch] : null;
  if (!ch) return [];
  return ch.items.map(function (it) { return { s: '', t: it.t, g: it.c || 1, r: it.r || '' }; });
}
function dArr(k, make) {
  var d = dLoad();
  if (!d.counts[k]) { if (!make) return []; d.counts[k] = []; }
  return d.counts[k];
}
function dVal(i) { var a = dArr(dCat().k, false); return a[i] || 0; }
function dSet(i, v) { var a = dArr(dCat().k, true); a[i] = v; }
function dShort(it) {
  if (it.s) return it.s;
  var w = String(it.t || '').replace(/[\r\n]+/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\s+/g, ' ').trim().split(' ');
  var s = w.slice(0, 3).join(' ');
  if (s.length > 22) s = s.slice(0, 21) + '…';
  else if (w.length > 3) s += '…';
  return s;
}
function dCatDone(cat) {
  var its = dItems(cat), a = dLoad().counts[cat.k] || [];
  if (!its.length) return false;
  for (var i = 0; i < its.length; i++) if ((a[i] || 0) < its[i].g) return false;
  return true;
}
function dPct() {
  var its = dItems(dCat()), a = dArr(dCat().k, false), tot = 0, got = 0;
  for (var i = 0; i < its.length; i++) { tot += its[i].g; got += Math.min(a[i] || 0, its[i].g); }
  return tot ? Math.round(got * 100 / tot) : 0;
}
function dDayTotal() {
  var d = dLoad(), s = 0, k, i;
  for (k in d.counts) if (d.counts.hasOwnProperty(k)) for (i = 0; i < d.counts[k].length; i++) s += (d.counts[k][i] || 0);
  return s;
}
function dStageIdx(p) {
  if (p >= 100) return 4;
  if (p >= 75) return 3;
  if (p >= 50) return 2;
  if (p >= 25) return 1;
  return 0;
}
function dStage(p) {
  if (p >= 100) return 'مكتمل ✓';
  if (p >= 75) return 'مصقول';
  if (p >= 50) return 'يلمع';
  if (p >= 25) return 'ينير';
  return 'صافي';
}
function dTouchDay() {
  var d = dLoad(), tk = todayKey();
  if (d.streak.last === tk) return;
  var y = new Date(); y.setDate(y.getDate() - 1);
  var yk = y.getFullYear() + '-' + pad2(y.getMonth() + 1) + '-' + pad2(y.getDate());
  d.streak.n = (d.streak.last === yk) ? (d.streak.n + 1) : 1;
  d.streak.last = tk;
}
function dBeep() {
  if (!S.dhikrSound) return;
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    dBeep.ac = dBeep.ac || new AC();
    var a = dBeep.ac, o = a.createOscillator(), g = a.createGain();
    o.type = 'sine'; o.frequency.value = 640;
    g.gain.value = 0.05; o.connect(g); g.connect(a.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.12);
    o.stop(a.currentTime + 0.14);
  } catch (e) {}
}
function dBanner(msg) {
  var b = $('#d-banner');
  if (!b) return;
  b.textContent = msg;
  b.className = 'd-banner show';
  if (dTimer) clearTimeout(dTimer);
  dTimer = setTimeout(function () { b.className = 'd-banner'; }, 3400);
}
function renderDhikr() {
  if (!ADHKAR) return;
  var cat = dCat(), its = dItems(cat);
  if (!its.length) return;
  if (typeof S.dhikrIdx !== 'number' || S.dhikrIdx >= its.length || S.dhikrIdx < 0) S.dhikrIdx = 0;
  var a = dArr(cat.k, false);
  var tabs = $('#d-tabs'); tabs.innerHTML = '';
  DCATS.forEach(function (c) {
    var b = el('button', 'chip' + (c.k === cat.k ? ' on' : ''), c.n + (dCatDone(c) ? ' ✓' : ''));
    b.onclick = function () { S.dhikrCat = c.k; S.dhikrIdx = 0; save(); renderDhikr(); };
    tabs.appendChild(b);
  });
  var row = $('#d-items'); row.innerHTML = '';
  its.forEach(function (it, i) {
    var v = Math.min(a[i] || 0, it.g);
    var b = el('button', 'chip d-item' + (i === S.dhikrIdx ? ' on' : '') + (v >= it.g ? ' done' : ''));
    b.innerHTML = '<span class="lb">' + esc(dShort(it)) + '</span><span class="cv">' + v + '/' + it.g + '</span>';
    b.onclick = function () { S.dhikrIdx = i; save(); renderDhikr(); };
    row.appendChild(b);
  });
  setTimeout(function () {
    var sel = tabs.querySelector('.chip.on'), its2 = row.querySelector('.chip.on');
    try { if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    try { if (its2) its2.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
  }, 30);
  var it = its[S.dhikrIdx];
  var qb = $('#d-text');
  qb.innerHTML = esc(it.t).replace(/\r?\n/g, '<br>');
  qb.scrollTop = 0;
  qb.classList.toggle('long', qb.scrollHeight > qb.clientHeight + 4);
  $('#d-src').textContent = it.r ? 'المصدر: ' + it.r : '';
  var pctCat = dPct();
  var pct = it.g ? Math.round(Math.min(a[S.dhikrIdx] || 0, it.g) * 100 / it.g) : 0;
  var arc = $('#d-arc');
  arc.setAttribute('pathLength', '100');
  arc.setAttribute('stroke-dasharray', '100');
  arc.setAttribute('stroke-dashoffset', String(100 - pct));
  $('#d-count').textContent = Math.min(a[S.dhikrIdx] || 0, it.g);
  $('#d-goal').textContent = 'من ' + it.g;
  $('#d-stage').textContent = dStage(pctCat);
  $('#d-sound').classList.toggle('on', !!S.dhikrSound);
  $('#d-stats').textContent = 'الورد ' + pctCat + '% · اليوم ' + dDayTotal() + ' ذكر · ' + t('dStreak') + ' ' + dLoad().streak.n + ' يوم';
}
function dhikrAdd(n) {
  var cat = dCat(), its = dItems(cat);
  if (!its.length) return;
  var i = S.dhikrIdx, it = its[i];
  var pctBefore = dPct();
  var before = dVal(i);
  var v = clamp(before + n, 0, it.g);
  if (v === before) { if (n > 0 && before >= it.g) dBanner('تمّ هذا الذكر ✓ — انتقل للي بعده'); return; }
  dSet(i, v);
  var d = dLoad();
  if (n > 0) { d.total += 1; dTouchDay(); }
  var justDone = (n > 0 && v >= it.g && before < it.g);
  var catDone = (n > 0 && dCatDone(cat));
  dSave();
  renderDhikr();
  if (n > 0) {
    if (N) N.vibrate(justDone ? 70 : 10);
    if (justDone) dBeep();
    if (catDone) {
      dBanner('تمّ ورد «' + cat.n + '» بالكامل ✓ — تقبّل الله منك');
      if (N) { N.vibrate(120); if (N.toast) N.toast('تمّ ورد ' + cat.n + ' ✓'); }
    } else if (justDone) {
      dBanner(DMSG[Math.floor(Math.random() * DMSG.length)]);
    } else if (dStageIdx(dPct()) > dStageIdx(pctBefore)) {
      dBanner('وصلت لمحطة «' + dStage(dPct()) + '» ✨');
    }
  }
}
$('#d-say').onclick = function () { dhikrAdd(1); };
$('#d-undo').onclick = function () { dhikrAdd(-1); };
var dArm = 0;
$('#d-reset').onclick = function () {
  var cat = dCat(), now = Date.now();
  if (now - dArm > 3000) {
    dArm = now;
    dBanner('اضغط ↺ تاني لتصفير عدّاد «' + cat.n + '»');
    return;
  }
  dArm = 0;
  var d = dLoad(); d.counts[cat.k] = []; dSave(); S.dhikrIdx = 0; save(); renderDhikr();
  dBanner('تم تصفير عدّاد «' + cat.n + '»');
};
$('#d-sound').onclick = function () {
  S.dhikrSound = !S.dhikrSound; save();
  this.classList.toggle('on', !!S.dhikrSound);
  if (S.dhikrSound) dBeep();
};

/* ---------- calendar ---------- */
function renderCal() {
  var h = hijriOf(new Date());
  $('#c-hijri').textContent = hijriStr(h);
  var g = new Date();
  $('#c-greg').textContent = g.toLocaleDateString(S.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  $('#c-offset').textContent = (S.hijriOffset > 0 ? '+' : '') + S.hijriOffset;
  var ram = hijriToGreg({ y: h.y + (h.m > 9 ? 1 : 0), m: 9, d: 1 });
  var days = Math.ceil((ram - new Date(g.getFullYear(), g.getMonth(), g.getDate())) / 86400000);
  $('#c-ramadan').textContent = days > 0 ? 'باقي ' + days + ' يومًا على رمضان' : 'رمضان مبارك';
  var ev = $('#c-events'); ev.innerHTML = '';
  var list = EVENTS.map(function (e) {
    var y = h.y + (e.m > h.m || (e.m === h.m && e.d >= h.d) ? 0 : 1);
    var dt = hijriToGreg({ y: y, m: e.m, d: e.d });
    return { e: e, dt: dt, days: Math.ceil((dt - new Date(g.getFullYear(), g.getMonth(), g.getDate())) / 86400000) };
  }).sort(function (a, b) { return a.days - b.days; });
  list.forEach(function (x) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="ic">' + svgIcon(x.days === 0 ? 'star' : 'cal', 20) + '</div><div class="tt"><b>' + (S.lang === 'ar' ? x.e.ar : x.e.en) + '</b><span>' + x.dt.toLocaleDateString(S.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span></div><div class="muted">' + (x.days === 0 ? 'اليوم' : x.days + ' يوم') + '</div>';
    ev.appendChild(r);
  });
  var wk = $('#c-week'); wk.innerHTML = '';
  var dow = g.getDay();
  var rows = [
    { d: 1, ar: 'صيام الاثنين', en: 'Monday fast' },
    { d: 4, ar: 'صيام الخميس', en: 'Thursday fast' },
    { d: 5, ar: 'قراءة سورة الكهف', en: 'Surah al-Kahf' }
  ];
  rows.forEach(function (x) {
    var diff = (x.d - dow + 7) % 7;
    var r = el('div', 'row');
    r.innerHTML = '<div class="ic">' + svgIcon(diff === 0 ? 'star' : 'clock', 20) + '</div><div class="tt"><b>' + (S.lang === 'ar' ? x.ar : x.en) + '</b><span>' + (diff === 0 ? 'اليوم' : 'بعد ' + diff + ' يوم') + '</span></div>';
    wk.appendChild(r);
  });
  var wh = el('div', 'row');
  wh.innerHTML = '<div class="ic">' + svgIcon('cal', 20) + '</div><div class="tt"><b>الأيام البيض (13–15)</b><span>من كل شهر هجري</span></div>';
  wk.appendChild(wh);
}

/* ---------- adhkar interval reminders ---------- */
var ADH_DHIKR = [
  { t: 'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ العَظِيم', short: 'سبحان الله وبحمده', r: 'البخاري ومسلم' },
  { t: 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ المُلْكُ وَلَهُ الحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِير', short: 'لا إله إلا الله وحده', r: 'البخاري ومسلم' },
  { t: 'أَسْتَغْفِرُ اللهَ وَأَتُوبُ إِلَيْه', short: 'أستغفر الله وأتوب إليه', r: 'البخاري' },
  { t: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّد', short: 'اللهم صلِّ على محمد', r: 'المسند' },
  { t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِالله', short: 'لا حول ولا قوة إلا بالله', r: 'البخاري ومسلم' },
  { t: 'سُبْحَانَ اللهِ وَالحَمْدُ لِلَّهِ وَلَا إِلَهَ إِلَّا اللهُ وَاللهُ أَكْبَر', short: 'سبحان الله والحمد لله…', r: 'مسلم' },
  { t: 'حَسْبِيَ اللهُ وَنِعْمَ الوَكِيل', short: 'حسبي الله ونعم الوكيل', r: 'البخاري' },
  { t: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيث', short: 'يا حي يا قيوم برحمتك أستغيث', r: 'الترمذي' }
];
function adhkarRemCfg() {
  var d = DEF.adhkarRem, c = S.adhkarRem || {};
  return {
    on: c.on === true,
    every: [30, 60, 120, 180, 240].indexOf(parseInt(c.every, 10)) >= 0 ? parseInt(c.every, 10) : d.every,
    from: (c.from == null ? d.from : clamp(parseInt(c.from, 10), 0, 23)),
    to: (c.to == null ? d.to : clamp(parseInt(c.to, 10), 1, 24)),
    dhikr: clamp(parseInt(c.dhikr, 10) || 0, 0, ADH_DHIKR.length - 1)
  };
}
function adhkarRemDhikr() { return ADH_DHIKR[adhkarRemCfg().dhikr] || ADH_DHIKR[0]; }
function setAdhkarRem(patch) {
  S.adhkarRem = Object.assign(adhkarRemCfg(), patch);
  save();
  applyPlan();
  subAdhkarRem();
}
function adhkarRemCount() {
  var c = adhkarRemCfg();
  var span = (c.to - c.from) * 60;
  return span > 0 ? Math.floor(span / c.every) : 0;
}

/* ---------- reminders + notifications ---------- */
var REM = [
  { k: 'prayer', ar: 'مواقيت الصلاة', en: 'Prayer times', d: 'إشعار عند دخول الوقت' },
  { k: 'pre', ar: 'تذكير قبل الصلاة', en: 'Pre-prayer reminder', d: 'قبل الموعد بـ' + S.notif.preMin + ' دقيقة' },
  { k: 'adhkar', ar: 'أذكار الصباح والمساء', en: 'Morning & evening adhkar', d: 'بعد الفجر وبعد العصر' },
  { k: 'friday', ar: 'سورة الكهف يوم الجمعة', en: 'Friday Kahf', d: 'صباح الجمعة' },
  { k: 'fasting', ar: 'صيام الاثنين والخميس', en: 'Mon/Thu fasting', d: 'ليلة كل يوم صيام' },
  { k: 'white', ar: 'الأيام البيض', en: 'White days', d: '13–15 هجري' },
  { k: 'istighfar', ar: 'الاستغفار والتسبيح', en: 'Istighfar', d: 'منتصف النهار' }
];
function renderReminders() {
  var box = $('#rem-list'); box.innerHTML = '';
  REM.forEach(function (r) {
    var row = el('div', 'row');
    var on = !!S.notif[r.k];
    row.innerHTML = '<div class="tt"><b>' + (S.lang === 'ar' ? r.ar : r.en) + '</b><span>' + r.d + '</span></div>' +
      '<div class="seg" style="width:96px"><button class="' + (on ? 'on' : '') + '" data-v="1">مفعّل</button><button class="' + (!on ? 'on' : '') + '" data-v="0">إيقاف</button></div>';
    box.appendChild(row);
    $$('[data-v]', row).forEach(function (b) {
      b.onclick = function () { S.notif[r.k] = b.dataset.v === '1'; save(); renderReminders(); };
    });
  });
  var st = (N && N.info) ? JSON.parse(N.info() || '{}') : {};
  $('#rem-status').textContent = window.ZAKER_WEB
    ? 'نسخة الويب: التذكيرات المجدولة غير مدعومة — الإعدادات محفوظة لكن التنبيه يعمل في تطبيق أندرويد.'
    : (st.notif === false ? 'إشعارات التطبيق متوقفة من إعدادات الهاتف' : 'التذكيرات تُجدول لـ14 يومًا وتُحدَّث عند فتح التطبيق');
}
var PRAY5 = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
var ALERT_TYPES = [
  { k: 'vib', ar: 'اهتزاز', en: 'Vibrate', vib: true, snd: false },
  { k: 'snd', ar: 'صوت', en: 'Sound', vib: false, snd: true },
  { k: 'both', ar: 'اهتزاز + صوت', en: 'Vibrate + sound', vib: true, snd: true },
  { k: 'silent', ar: 'صامت', en: 'Silent', vib: false, snd: false }
];
function alertType(k) { for (var i = 0; i < ALERT_TYPES.length; i++) if (ALERT_TYPES[i].k === k) return ALERT_TYPES[i]; return ALERT_TYPES[0]; }
function preCfg(k) {
  var d = DEF.pre[k];
  var c = (S.pre && S.pre[k]) || d;
  return { on: c.on !== false, min: (typeof c.min === 'number' ? c.min : d.min), type: c.type || d.type };
}
function setPre(k, patch) {
  S.pre = S.pre || JSON.parse(JSON.stringify(DEF.pre));
  var c = preCfg(k);
  S.pre[k] = { on: patch.on !== undefined ? patch.on : c.on, min: patch.min !== undefined ? patch.min : c.min, type: patch.type || c.type };
  save();
}
function buildPlan() {
  var items = [], id = 100;
  var base = new Date();
  for (var d = 0; d < 14; d++) {
    var day = new Date(base.getTime() + d * 86400000);
    var tt = (function (off) { var b = new Date(base.getTime() + off * 86400000); var raw = prayerTimes(b, S.lat, S.lon, S.method, S.madhab, S.adj); var o = {}; Object.keys(raw).forEach(function (k) { o[k] = toDate(b, raw[k]); }); return o; })(d);
    if (S.notif.prayer) {
      PRAY5.forEach(function (k) {
        if (S.prayerOn && S.prayerOn[k] === false) return;
        items.push({ id: id++, at: tt[k].getTime(), title: t(k) + ' — ' + fmt(tt[k].getHours(), tt[k].getMinutes()), body: 'حان وقت صلاة ' + t(k) + ' · ذَكِر', ch: 'prayer' });
      });
    }
    if (S.notif.pre) {
      PRAY5.forEach(function (k) {
        var c = preCfg(k);
        if (!c.on) return;
        var mins = c.min;
        var label = mins > 0 ? ('بعد ' + mins + ' دقيقة: ' + t(k)) : ('اقترب وقت ' + t(k));
        items.push({
          id: id++, at: tt[k].getTime() - mins * 60000, title: label,
          body: 'استعد لصلاة ' + t(k) + ' — ' + fmt(tt[k].getHours(), tt[k].getMinutes()),
          ch: 'pre', vib: alertType(c.type).vib ? 1 : 0, snd: alertType(c.type).snd ? 1 : 0
        });
      });
    }
    if (S.notif.adhkar) {
      items.push({ id: id++, at: tt.fajr.getTime() + 25 * 60000, title: 'أذكار الصباح', body: 'ابدأ يومك بأذكار الصباح 🤍', ch: 'adhkar' });
      items.push({ id: id++, at: tt.asr.getTime() + 25 * 60000, title: 'أذكار المساء', body: 'لا تنسَ أذكار المساء 🤍', ch: 'adhkar' });
    }
    if (S.notif.friday && day.getDay() === 5) items.push({ id: id++, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0).getTime(), title: 'سورة الكهف', body: 'من قرأ سورة الكهف يوم الجمعة أضاء له من النور', ch: 'quran' });
    if (S.notif.fasting && (day.getDay() === 0 || day.getDay() === 3)) items.push({ id: id++, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21, 0).getTime(), title: 'صيام الغد', body: day.getDay() === 0 ? 'غدًا الاثنين — لا تنسَ الصيام' : 'غدًا الخميس — لا تنسَ الصيام', ch: 'adhkar' });
    var ar = adhkarRemCfg();
    if (ar.on) {
      var d0 = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0);
      for (var mm = ar.from * 60; mm < ar.to * 60; mm += ar.every) {
        var at = d0.getTime() + mm * 60000;
        items.push({ id: id++, at: at, title: 'ذكر — ' + adhkarRemDhikr().short, body: adhkarRemDhikr().t, ch: 'adhkar_hi' });
      }
    }
    var wg = wirdGoal();
    if (wg.on) items.push({ id: id++, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), wg.hour, 0).getTime(), title: 'وردك اليومي', body: 'هدفك النهاردة ' + wg.target + ' ' + wirdModeLabel(wg.mode) + ' — كمّل وردك 🤍', ch: 'wird' });
    if (S.notif.istighfar) items.push({ id: id++, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 13, 0).getTime(), title: 'استغفر الله', body: 'أكثر من الاستغفار في يومك', ch: 'adhkar' });
    if (S.notif.white) {
      var hh = hijriOf(day);
      if (hh.d >= 13 && hh.d <= 15) items.push({ id: id++, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 21, 30).getTime(), title: 'صيام الأيام البيض', body: 'غدًا ' + hh.d + ' من الشهر — من الأيام البيض', ch: 'adhkar' });
    }
  }
  var now = Date.now();
  return items.filter(function (x) { return x.at > now + 60000; }).sort(function (a, b) { return a.at - b.at; });
}
$('#rem-apply').onclick = function () {
  if (window.ZAKER_WEB) { $('#rem-status').textContent = 'نسخة الويب: الإشعارات المجدولة غير مدعومة (خصوصًا على iPhone). ثبّت تطبيق أندرويد لتصلك مواقيت الصلاة بإشعار.'; return; }
  if (!N) { $('#rem-status').textContent = 'الإشعارات تعمل داخل التطبيق فقط على هذا الجهاز'; return; }
  var plan = buildPlan();
  N.schedule(JSON.stringify(plan));
  $('#rem-status').textContent = 'تم جدولة ' + plan.length + ' تذكيرًا';
  if (N.toast) N.toast('تم تفعيل ' + plan.length + ' تذكيرًا');
};
window.__onNotifPerm = function (ok) { if (ok && N) N.schedule(JSON.stringify(buildPlan())); };

/* ---------- settings ---------- */
var SITE = 'https://hossam-megahed.github.io/eng-h-apps/';
var APPS_JSON = SITE + 'apps.json';
function row(ic, title, sub, go) {
  var r = el('div', 'row');
  r.innerHTML = '<div class="ic">' + svgIcon(ic, 20) + '</div><div class="tt"><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div><div class="chev">‹</div>';
  if (go) r.onclick = function () { routeGo(go); };
  return r;
}
function renderSettings() {
  var b = $('#s-body'); b.innerHTML = '';
  var g1 = el('div', 'wrap');
  g1.appendChild(row('theme', 'المظهر واللغة', S.theme === 'auto' ? 'تلقائي' : (S.theme === 'dark' ? 'ليلي' : 'نهاري'), 'appearance'));
  g1.appendChild(row('location', 'الموقع الجغرافي', S.locName, 'location'));
  g1.appendChild(row('clock', 'مواقيت الصلاة والحساب', (METHODS[S.method] || {}).ar || '', 'calc'));
  g1.appendChild(row('bell', 'الإشعارات والتذكيرات', '', 'notif'));
  g1.appendChild(row('clock', 'نظام الوقت', S.timeFmt === '24' ? '٢٤ ساعة' : '١٢ ساعة', 'clock'));
  g1.appendChild(row('quran', 'المصحف والقراءة', 'حجم الخط ' + Math.round((S.fontScale || 1) * 100) + '%', 'quran-set'));
  g1.appendChild(row('play', 'التلاوة والصوت', recName(curReciter()) + ' · ' + ((S.audMode || 'online') === 'online' ? 'أونلاين' : 'أوفلاين'), 'audio-set'));
  b.appendChild(g1);
  var g2 = el('div', 'wrap');
  g2.appendChild(row('dev', 'المطوّر', 'Eng. Hossam Megahed', 'dev'));
  g2.appendChild(row('mail', 'تواصل معنا', 'إيميل · GitHub · الموقع', 'contact'));
  g2.appendChild(row('stein', 'Stein Apps', 'التطبيقات والموقع', 'stein'));
  g2.appendChild(row('info', 'حول التطبيق والمطور', 'Eng. Hossam Megahed', 'about'));
  g2.appendChild(row('shield', 'سياسة الخصوصية', '', 'privacy'));
  var sh = row('share', 'مشاركة التطبيق', '', null);
  sh.onclick = function () { if (N) N.share('ذَكِر | Zaker — رفيق المسلم في حياته اليومية\n' + SITE); };
  g2.appendChild(sh);
  var rt = row('star', 'تقييم التطبيق', '', null);
  rt.onclick = function () { if (N) N.rate(); };
  g2.appendChild(rt);
  var up = row('refresh', 'التحقق من التحديثات', 'الإصدار ' + ((N && N.info) ? (JSON.parse(N.info() || '{}').version || '0.2.0') : '0.2.0'), 'update');
  g2.appendChild(up);
  b.appendChild(g2);
  b.appendChild(el('div', 'muted center', 'ذَكِر | Zaker — إصدار 0.3.1 · صدقة جارية 🤍<br>Powered by Stein Apps'));
}
function subShell(title) {
  $('#sub-title').textContent = title;
  var b = $('#sub-body'); b.innerHTML = '';
  show('v-sub');
  return b;
}
function subClock() {
  var b = subShell('نظام الوقت');
  var cur = S.timeFmt === '24' ? '24' : '12';
  var g = el('div', 'wrap');
  var r = el('div', 'row');
  r.innerHTML = '<div class="tt"><b>نظام الوقت</b><span>' + (cur === '24' ? '٢٤ ساعة — 17:17' : '١٢ ساعة — 5:17 م') + '</span></div>' +
    '<div class="seg" style="width:130px"><button data-tf="12" class="' + (cur === '12' ? 'on' : '') + '">١٢ ساعة</button><button data-tf="24" class="' + (cur === '24' ? 'on' : '') + '">٢٤ ساعة</button></div>';
  g.appendChild(r);
  b.appendChild(g);
  $$('[data-tf]', r).forEach(function (x) {
    x.onclick = function () {
      S.timeFmt = x.dataset.tf; save();
      renderHome(); renderPrayer(); subClock(); applyPlan();
      if (N && N.toast) N.toast(S.timeFmt === '24' ? 'نظام الوقت: ٢٤ ساعة' : 'نظام الوقت: ١٢ ساعة');
    };
  });
  var note = el('div', 'pad');
  note.innerHTML = '<div class="muted" style="font-size:12.5px;line-height:1.9;padding:8px 4px">ده بيطبّق على مواقيت الصلاة والعدّاد التنازلي ووقت تذكير الورد وتنبيهات الأذكار وإشعارات الأذان — ومش بيتغيّر مع لغة الجهاز.</div>';
  b.appendChild(note);
}
function subAppearance() {
  var b = subShell('المظهر واللغة');
  var g = el('div', 'wrap');
  ['ar', 'en'].forEach(function (lg) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + (lg === 'ar' ? 'العربية' : 'English') + '</b></div><div class="chev">' + (S.lang === lg ? '✓' : '') + '</div>';
    r.onclick = function () { S.lang = lg; save(); applyLang(); renderSettings(); renderHome(); subAppearance(); };
    g.appendChild(r);
  });
  b.appendChild(g);
  var g2 = el('div', 'wrap');
  [['auto', 'حسب النظام'], ['light', 'نهاري'], ['dark', 'ليلي']].forEach(function (x) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + x[1] + '</b></div><div class="chev">' + (S.theme === x[0] ? '✓' : '') + '</div>';
    r.onclick = function () { S.theme = x[0]; save(); applyTheme(); subAppearance(); };
    g2.appendChild(r);
  });
  b.appendChild(g2);
}
function subLocation() {
  var b = subShell('الموقع الجغرافي');
  var g = el('div', 'wrap');
  var r1 = el('div', 'row');
  r1.innerHTML = '<div class="ic">◎</div><div class="tt"><b>تحديد تلقائي (GPS)</b><span>' + (S.autoLoc ? 'مفعّل' : 'متوقف') + '</span></div><div class="chev">›</div>';
  r1.onclick = function () {
    askLocation(function (lat, lon) {
      if (lat == null) return;
      S.lat = lat; S.lon = lon; S.autoLoc = true;
      S.locName = S.lat.toFixed(3) + ', ' + S.lon.toFixed(3);
      save(); renderPrayer(); subLocation();
      if (N) N.toast('تم تحديث الموقع');
    });
  };
  g.appendChild(r1);
  b.appendChild(g);
  var f = el('div', 'wrap');
  f.innerHTML = '<div style="padding:14px"><div class="muted">إحداثيات يدوية</div>' +
    '<div style="display:flex;gap:8px;margin-top:8px"><input id="in-lat" type="number" step="0.0001" value="' + S.lat + '" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)">' +
    '<input id="in-lon" type="number" step="0.0001" value="' + S.lon + '" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)"></div>' +
    '<input id="in-name" value="' + S.locName + '" style="width:100%;margin-top:8px;padding:10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink)">' +
    '<button class="btn" id="loc-save" style="margin-top:10px">حفظ الموقع</button></div>';
  b.appendChild(f);
  f.querySelector('#loc-save').onclick = function () {
    S.lat = parseFloat($('#in-lat').value) || S.lat;
    S.lon = parseFloat($('#in-lon').value) || S.lon;
    S.locName = $('#in-name').value || S.locName;
    S.autoLoc = false; save(); renderPrayer(); if (N) N.toast('تم الحفظ');
  };
  var cities = [['مكة المكرمة', 21.4225, 39.8262], ['المدينة المنورة', 24.4672, 39.6111], ['القاهرة', 30.0444, 31.2357], ['الجيزة', 30.0131, 31.2089], ['الإسكندرية', 31.2001, 29.9187], ['الرياض', 24.7136, 46.6753], ['دبي', 25.2048, 55.2708], ['الدوحة', 25.2854, 51.531], ['عمان', 31.9539, 35.9106], ['بيروت', 33.8938, 35.5018], ['بغداد', 33.3152, 44.3661], ['الخرطوم', 15.5007, 32.5599], ['إستانبول', 41.0082, 28.9784], ['لندن', 51.5074, -0.1278], ['برلين', 52.52, 13.405], ['نيويورك', 40.7128, -74.006]];
  var cw = el('div', 'wrap');
  cities.forEach(function (c) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + c[0] + '</b><span>' + c[1].toFixed(3) + ', ' + c[2].toFixed(3) + '</span></div>';
    r.onclick = function () { S.lat = c[1]; S.lon = c[2]; S.locName = c[0]; S.autoLoc = false; save(); renderPrayer(); subLocation(); };
    cw.appendChild(r);
  });
  b.appendChild(cw);
}
function subCalc() {
  var b = subShell('طريقة الحساب');
  var g = el('div', 'wrap');
  Object.keys(METHODS).forEach(function (k) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + METHODS[k].ar + '</b><span>' + METHODS[k].n + '</span></div><div class="chev">' + (S.method === k ? '✓' : '') + '</div>';
    r.onclick = function () { S.method = k; save(); renderPrayer(); subCalc(); };
    g.appendChild(r);
  });
  b.appendChild(g);
  var m = el('div', 'wrap');
  [1, 2].forEach(function (v) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + (v === 1 ? 'الجمهور (شافعي/مالكي/حنبلي)' : 'الحنفي') + '</b><span>حساب العصر</span></div><div class="chev">' + (S.madhab === v ? '✓' : '') + '</div>';
    r.onclick = function () { S.madhab = v; save(); renderPrayer(); subCalc(); };
    m.appendChild(r);
  });
  b.appendChild(m);
  var adj = el('div', 'wrap');
  PKEYS.forEach(function (k) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + t(k) + '</b><span>تعديل بالدقائق</span></div><div style="display:flex;gap:6px;align-items:center">' +
      '<button class="chip" data-d="-1">−</button><b style="width:36px;text-align:center;direction:ltr">' + (S.adj[k] || 0) + '</b><button class="chip" data-d="1">+</button></div>';
    adj.appendChild(r);
    $$('[data-d]', r).forEach(function (btn) {
      btn.onclick = function () { S.adj[k] = (S.adj[k] || 0) + parseInt(btn.dataset.d, 10); save(); renderPrayer(); subCalc(); };
    });
  });
  b.appendChild(adj);
}
function subPreAlert() {
  var b = subShell('التنبيه قبل الصلاة');
  var intro = el('div', 'card');
  intro.style.padding = '12px 14px';
  intro.innerHTML = '<div class="muted" style="line-height:1.8">لكل صلاة على حدة: تفعيل التنبيه، الدقائق قبل الأذان (0–60)، ونوع التنبيه. الاهتزاز بيشتغل حتى لو الرنين صامت — ويتوقف بس مع «عدم الإزعاج».</div>';
  b.appendChild(intro);
  PRAY5.forEach(function (k) {
    var c = preCfg(k);
    var card = el('div', 'card');
    card.style.padding = '14px';
    card.style.marginTop = '12px';
    card.innerHTML =
      '<div style="display:flex;align-items:center;gap:10px">' +
        '<div style="flex:1"><b style="font-size:15px">' + t(k) + '</b>' +
        '<div class="muted">' + (c.on ? ('قبل ' + c.min + ' دقيقة · ' + alertType(c.type).ar) : 'متوقف') + '</div></div>' +
        '<div class="seg" style="width:96px"><button data-on="1" class="' + (c.on ? 'on' : '') + '">مفعّل</button><button data-on="0" class="' + (!c.on ? 'on' : '') + '">إيقاف</button></div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;margin-top:12px">' +
        '<span class="muted" style="width:64px">الدقائق</span>' +
        '<button class="chip" data-mm="-5">−5</button><button class="chip" data-mm="-1">−</button>' +
        '<b style="min-width:34px;text-align:center;direction:ltr" data-mins>' + c.min + '</b>' +
        '<button class="chip" data-mm="1">+</button><button class="chip" data-mm="5">+5</button>' +
      '</div>' +
      '<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap">' +
        ALERT_TYPES.map(function (a) { return '<button class="chip' + (a.k === c.type ? ' on' : '') + '" data-ty="' + a.k + '">' + a.ar + '</button>'; }).join('') +
      '</div>' +
      '<button class="btn ghost" data-try="' + k + '" style="margin-top:12px;padding:10px">جرّب التنبيه</button>';
    b.appendChild(card);
    $$('[data-on]', card).forEach(function (x) {
      x.onclick = function () { setPre(k, { on: x.dataset.on === '1' }); applyPlan(); subPreAlert(); };
    });
    $$('[data-mm]', card).forEach(function (x) {
      x.onclick = function () {
        var v = clamp(preCfg(k).min + parseInt(x.dataset.mm, 10), 0, 60);
        setPre(k, { min: v }); applyPlan();
        card.querySelector('[data-mins]').textContent = v;
        card.querySelector('.muted').textContent = 'قبل ' + v + ' دقيقة · ' + alertType(preCfg(k).type).ar;
      };
    });
    $$('[data-ty]', card).forEach(function (x) {
      x.onclick = function () { setPre(k, { type: x.dataset.ty }); applyPlan(); subPreAlert(); };
    });
    card.querySelector('[data-try]').onclick = function () {
      var cc = preCfg(k), at = alertType(cc.type);
      if (window.ZAKER_WEB) { if (N && N.toast) N.toast('نسخة الويب: الاهتزاز والصوت المجدول غير مدعومين — جرّبه في تطبيق أندرويد'); return; }
      if (N && N.testAlert) N.testAlert(at.vib ? 1 : 0, at.snd ? 1 : 0, t(k));
    };
  });
  var act = el('div', 'pad');
  act.innerHTML = '<button class="btn" id="pre-apply" style="margin-top:14px">حفظ وجدولة التذكيرات</button>';
  b.appendChild(act);
  act.querySelector('#pre-apply').onclick = function () {
    if (window.ZAKER_WEB) { if (N && N.toast) N.toast('الإشعارات المجدولة غير مدعومة في نسخة الويب'); return; }
    applyPlan(); if (N && N.toast) N.toast('تم حفظ الإعدادات وجدولة التذكيرات');
  };
}
function applyPlan() {
  if (window.ZAKER_WEB || !N || !N.schedule) return;
  try { N.schedule(JSON.stringify(buildPlan())); } catch (e) {}
}
function subNotif() {
  var b = subShell('الإشعارات');
  if (N && N.askNotifPermission) N.askNotifPermission();
  var pre = el('div', 'wrap');
  var pr = el('div', 'row');
  pr.innerHTML = '<div class="ic">' + svgIcon('bell', 20) + '</div><div class="tt"><b>التنبيه قبل الصلاة</b><span>لكل صلاة: اهتزاز / صوت / صامت، والدقائق قبل الأذان</span></div><div class="chev">‹</div>';
  pr.onclick = function () { subPreAlert(); };
  pre.appendChild(pr);
  b.appendChild(pre);
  /* إشعار الأذان لكل صلاة */
  var adhCard = el('div', 'wrap');
  var head = el('div', 'row');
  head.innerHTML = '<div class="tt"><b>إشعار الأذان لكل صلاة</b><span>شيل علامة أي صلاة مش عايز إشعار عند دخول وقتها</span></div>';
  adhCard.appendChild(head);
  PRAY5.forEach(function (k) {
    var on = !(S.prayerOn && S.prayerOn[k] === false);
    var r = el('div', 'row');
    r.innerHTML = '<div class="tt"><b>' + t(k) + '</b><span>' + (on ? 'إشعار عند الأذان' : 'متوقف') + '</span></div>' +
      '<div class="seg" style="width:96px"><button data-pk="1" class="' + (on ? 'on' : '') + '">مفعّل</button><button data-pk="0" class="' + (!on ? 'on' : '') + '">إيقاف</button></div>';
    adhCard.appendChild(r);
    $$('[data-pk]', r).forEach(function (x) {
      x.onclick = function () {
        S.prayerOn = Object.assign({ fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true }, S.prayerOn || {});
        S.prayerOn[k] = x.dataset.pk === '1';
        save(); applyPlan(); subNotif();
      };
    });
  });
  b.appendChild(adhCard);

  /* تنبيهات الأذكار على فترات */
  var ar = adhkarRemCfg();
  var arRow = el('div', 'wrap');
  var ar1 = el('div', 'row');
  ar1.innerHTML = '<div class="ic">' + svgIcon('adhkar', 20) + '</div><div class="tt"><b>تنبيهات الأذكار على فترات</b><span>' +
    (ar.on ? ('كل ' + ar.every + ' دقيقة من ' + pad2(ar.from) + ':00 لـ' + pad2(ar.to) + ':00 · ' + adhkarRemDhikr().short) : 'متوقف') +
    '</span></div><div class="chev">‹</div>';
  ar1.onclick = function () { subAdhkarRem(); };
  arRow.appendChild(ar1);
  b.appendChild(arRow);

  var g = el('div', 'wrap');
  REM.forEach(function (r) {
    var row2 = el('div', 'row');
    var on = !!S.notif[r.k];
    row2.innerHTML = '<div class="tt"><b>' + r.ar + '</b><span>' + r.d + '</span></div><div class="seg" style="width:96px"><button class="' + (on ? 'on' : '') + '" data-v="1">مفعّل</button><button class="' + (!on ? 'on' : '') + '" data-v="0">إيقاف</button></div>';
    g.appendChild(row2);
    $$('[data-v]', row2).forEach(function (x) { x.onclick = function () { S.notif[r.k] = x.dataset.v === '1'; save(); subNotif(); }; });
  });
  b.appendChild(g);
  var pre = el('div', 'wrap');
  pre.innerHTML = '<div style="padding:14px"><div class="muted">التذكير قبل الصلاة (دقائق) — يتطبق على كل الصلوات</div><div style="display:flex;gap:8px;margin-top:8px">' +
    [5, 10, 15, 20, 30].map(function (v) { return '<button class="chip' + (S.notif.preMin === v ? ' on' : '') + '" data-pm="' + v + '">' + v + '</button>'; }).join('') + '</div></div>';
  b.appendChild(pre);
  $$('[data-pm]', pre).forEach(function (x) {
    x.onclick = function () {
      var v = parseInt(x.dataset.pm, 10);
      S.notif.preMin = v;
      PRAY5.forEach(function (k) { setPre(k, { min: v }); });
      save(); applyPlan(); subNotif();
      if (N && N.toast) N.toast('التنبيه قبل الصلاة بقى ' + v + ' دقيقة لكل الصلوات');
    };
  });
  var act = el('div', 'pad');
  act.innerHTML = '<button class="btn" id="n-apply" style="margin-top:12px">جدولة التذكيرات الآن</button><div class="muted center" style="margin-top:8px">' +
    ((N && N.info) ? (JSON.parse(N.info() || '{}').exact ? 'الإشعارات الدقيقة مدعومة' : 'الإشعارات غير الدقيقة — قد تتأخر دقائق') : '') + '</div>';
  b.appendChild(act);
  act.querySelector('#n-apply').onclick = function () {
    if (window.ZAKER_WEB) { if (N && N.toast) N.toast('الإشعارات المجدولة غير مدعومة في نسخة الويب'); return; }
    if (!N) return;
    var p = buildPlan(); N.schedule(JSON.stringify(p)); N.toast('تم جدولة ' + p.length + ' تذكيرًا');
  };
}
function subAdhkarRem() {
  var b = subShell('تنبيهات الأذكار');
  var c = adhkarRemCfg();
  var intro = el('div', 'card');
  intro.style.cssText = 'padding:12px 14px;margin-bottom:12px';
  intro.innerHTML = '<div class="muted" style="line-height:1.8">التطبيق ينبّهك بالذكر اللي تختاره كل فترة جوه الوقت اللي تحبه، ويسكت بره الوقت ده (ساعات الهدوء). التنبيه بيطلع بارز (heads-up) في قناة مستقلة، وبيتجدول من جديد بعد ريستارت الجهاز.</div>';
  b.appendChild(intro);

  var on = el('div', 'wrap');
  on.innerHTML = '<div class="row"><div class="tt"><b>مفعّل</b><span>' + (c.on ? 'شغّال' : 'متوقف') + '</span></div>' +
    '<div class="seg" style="width:96px"><button data-on="1" class="' + (c.on ? 'on' : '') + '">مفعّل</button><button data-on="0" class="' + (!c.on ? 'on' : '') + '">إيقاف</button></div></div>';
  b.appendChild(on);
  $$('[data-on]', on).forEach(function (x) { x.onclick = function () { setAdhkarRem({ on: x.dataset.on === '1' }); }; });

  var ev = el('div', 'wrap');
  ev.innerHTML = '<div style="padding:14px"><div class="muted">كل قد إيه؟</div><div class="chips" style="margin-top:8px">' +
    [30, 60, 120, 180, 240].map(function (v) { return '<button class="chip' + (c.every === v ? ' on' : '') + '" data-ev="' + v + '">' + (v < 60 ? v + ' د' : (v / 60) + ' س') + '</button>'; }).join('') +
    '</div></div>';
  b.appendChild(ev);
  $$('[data-ev]', ev).forEach(function (x) { x.onclick = function () { setAdhkarRem({ every: parseInt(x.dataset.ev, 10) }); }; });

  var win = el('div', 'wrap');
  win.innerHTML = '<div class="row"><div class="tt"><b>من الساعة</b><span>بداية وقت التنبيه</span></div>' +
      '<div style="display:flex;gap:6px;align-items:center"><button class="chip" data-fh="-1">−</button><b style="min-width:44px;text-align:center;direction:ltr">' + pad2(c.from) + ':00</b><button class="chip" data-fh="1">+</button></div></div>' +
    '<div class="row"><div class="tt"><b>لحد الساعة</b><span>بعدها ساعات هدوء — مفيش تنبيهات</span></div>' +
      '<div style="display:flex;gap:6px;align-items:center"><button class="chip" data-th="-1">−</button><b style="min-width:44px;text-align:center;direction:ltr">' + pad2(c.to) + ':00</b><button class="chip" data-th="1">+</button></div></div>';
  b.appendChild(win);
  $$('[data-fh]', win).forEach(function (x) {
    x.onclick = function () { var v = clamp(c.from + parseInt(x.dataset.fh, 10), 0, c.to - 1); setAdhkarRem({ from: v }); };
  });
  $$('[data-th]', win).forEach(function (x) {
    x.onclick = function () { var v = clamp(c.to + parseInt(x.dataset.th, 10), c.from + 1, 24); setAdhkarRem({ to: v }); };
  });

  var dh = el('div', 'wrap');
  dh.innerHTML = '<div style="padding:14px"><div class="muted">الذكر</div><div class="chips" style="margin-top:8px;flex-wrap:wrap">' +
    ADH_DHIKR.map(function (d, i) { return '<button class="chip' + (c.dhikr === i ? ' on' : '') + '" data-dh="' + i + '">' + d.short + '</button>'; }).join('') +
    '</div></div>';
  b.appendChild(dh);
  $$('[data-dh]', dh).forEach(function (x) { x.onclick = function () { setAdhkarRem({ dhikr: parseInt(x.dataset.dh, 10) }); }; });

  var pv = el('div', 'card');
  pv.style.cssText = 'padding:14px;margin-top:12px';
  pv.innerHTML = '<div class="muted" style="font-size:12px;margin-bottom:6px">هيظهر كده:</div>' +
    '<div style="font-family:\'Amiri Quran\',serif;font-size:17px;line-height:2;direction:rtl">' + adhkarRemDhikr().t + '</div>' +
    '<div class="muted" style="font-size:11.5px;margin-top:6px">المصدر: ' + adhkarRemDhikr().r + '</div>';
  b.appendChild(pv);

  var info = el('div', 'pad');
  info.innerHTML = '<div class="muted center" style="font-size:12.5px;line-height:1.9">' + (c.on ? ('هيبعتلك ' + adhkarRemCount() + ' تنبيه في اليوم بين ' + pad2(c.from) + ':00 و' + fmtHour(c.to)) : 'التنبيهات متوقفة') + '</div>';
  b.appendChild(info);

  var act = el('div', 'pad');
  act.innerHTML = '<button class="btn ghost" id="ar-test" style="margin-top:6px">جرّب التنبيه دلوقتي</button>';
  b.appendChild(act);
  act.querySelector('#ar-test').onclick = function () {
    if (window.ZAKER_WEB || !N) { if (N && N.toast) N.toast('التنبيه المجدول بيشتغل في تطبيق أندرويد'); return; }
    if (N.testNotify) N.testNotify('ذكر', adhkarRemDhikr().t);
  };
}

function subQuranSet() {
  var b = subShell('المصحف والقراءة');
  var g = el('div', 'wrap');
  var r = el('div', 'row');
  r.innerHTML = '<div class="tt"><b>حجم خط المصحف</b><span>' + Math.round((S.fontScale || 1) * 100) + '%</span></div><div style="display:flex;gap:6px"><button class="chip" data-f="-1">−</button><button class="chip" data-f="1">+</button></div>';
  g.appendChild(r);
  $$('[data-f]', r).forEach(function (x) {
    x.onclick = function () { S.fontScale = clamp((S.fontScale || 1) + 0.1 * parseInt(x.dataset.f, 10), 0.8, 2); save(); subQuranSet(); };
  });
  var w = el('div', 'row');
  w.innerHTML = '<div class="tt"><b>الورد اليومي</b><span>' + S.wirdTarget + ' صفحة</span></div><div style="display:flex;gap:6px"><button class="chip" data-w="-1">−</button><button class="chip" data-w="1">+</button></div>';
  g.appendChild(w);
  $$('[data-w]', w).forEach(function (x) { x.onclick = function () { S.wirdTarget = clamp(S.wirdTarget + parseInt(x.dataset.w, 10), 1, 60); save(); subQuranSet(); }; });
  b.appendChild(g);
  var c = el('div', 'wrap');
  var r2 = el('div', 'row');
  r2.innerHTML = '<div class="tt"><b>العلامة المرجعية</b><span>' + (S.bookmark ? 'صفحة ' + S.bookmark.p : 'لا توجد') + '</span></div><div class="chev">' + (S.bookmark ? '✕' : '') + '</div>';
  r2.onclick = function () { S.bookmark = null; save(); subQuranSet(); };
  c.appendChild(r2);
  b.appendChild(c);
}
var CONTACT = {
  email: 'hosamk2000@gmail.com',
  github: 'https://github.com/hossam-megahed',
  site: SITE,
  // نفس قنوات التطبيقات التانية: بتُقرأ من apps.json على الموقع (نفس المصدر) وتُخزَّن للعمل أوفلاين.
  social: [
    { k: 'facebook', label: 'Facebook', ic: 'f', url: 'https://www.facebook.com/share/1A6xPcqRA9/' },
    { k: 'instagram', label: 'Instagram', ic: '◉', url: 'https://www.instagram.com/7os.h1?gwpx=MXhka2Nqc2x6YW9xZA==' },
    { k: 'linkedin', label: 'LinkedIn', ic: 'in', url: 'https://www.linkedin.com/in/hossam-megahed-828a95177?utm_source=share_via&utm_content=profile&utm_medium=member_android' }
  ]
};
function loadSocial() {
  try {
    var c = JSON.parse(localStorage.getItem('zaker.social') || 'null');
    if (c && c.social && c.social.length) CONTACT.social = c.social;
    if (c && c.email) CONTACT.email = c.email;
  } catch (e) {}
  fetch(APPS_JSON, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    var site = d.site || {};
    var so = site.social || {};
    var order = ['facebook', 'instagram', 'linkedin'];
    var out = [];
    var LBL = { facebook: 'Facebook', instagram: 'Instagram', linkedin: 'LinkedIn' };
    order.forEach(function (k) {
      if (so[k]) out.push({ k: k, label: LBL[k] || k, ic: k, url: so[k] });
    });
    if (out.length) CONTACT.social = out;
    if (site.email) CONTACT.email = site.email;
    try { localStorage.setItem('zaker.social', JSON.stringify({ social: CONTACT.social, email: CONTACT.email })); } catch (e) {}
  }).catch(function () {});
}
function cleanUrl(u) {
  try {
    var x = u.replace(/^https?:\/\//, '').split('?')[0].split('#')[0].replace(/\/$/, '');
    x = x.replace(/^www\./, '');
    if (x.indexOf('facebook.com/share/') === 0) return 'صفحة Facebook';
    return x;
  } catch (e) { return u; }
}
function appInfo() { try { return JSON.parse((N && N.info) ? N.info() : '{}'); } catch (e) { return {}; } }
function mailWith(subject, intro) {
  var i = appInfo();
  var body = intro + '\n\n' + '————————————' + '\n' +
    'الإصدار: ' + (i.version || '0.2.1') + '\n' +
    'رقم البناء: ' + (i.build || '4') + '\n' +
    'الجهاز: ' + (i.model || 'غير معروف') + '\n' +
    'أندرويد API: ' + (i.sdk || '-') + '\n' +
    'التطبيق: ' + (i.pkg || 'com.steinapps.zaker');
  if (N && N.mail) N.mail(CONTACT.email, subject, body);
  else location.href = 'mailto:' + CONTACT.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
function subDeveloper() {
  var b = subShell('المطوّر');
  b.innerHTML =
    '<div class="card" style="padding:20px;text-align:center">' +
      '<img src="stein.webp" alt="Stein Apps" style="width:78px;height:78px;border-radius:20px;display:block;margin:0 auto;object-fit:cover;box-shadow:0 6px 16px rgba(16,28,25,.18)">' +
      '<div style="margin-top:12px;font-size:19px;font-weight:700">Eng. Hossam Megahed</div>' +
      '<div class="muted">مهندس الاتصالات والإلكترونيات<br>Telecommunications &amp; Electronics Engineer</div>' +
      '<div style="margin-top:10px;display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(182,152,80,.16);color:var(--gold);font-size:12.5px;font-weight:700">مؤسس Stein Apps</div>' +
    '</div>' +
    '<div class="card" style="padding:16px;margin-top:12px;line-height:1.9">' +
      'أبني تطبيقات صغيرة، سريعة، وتعمل بدون إنترنت — بلا إعلانات ولا تسجيل دخول. ذَكِر جزء من منصة <b>Stein Apps</b> اللي بتجمع تطبيقاتي في مكان واحد.' +
    '</div>' +
    '<div class="card" style="padding:16px;margin-top:12px">' +
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px"><span class="muted">الإصدار</span><b>' + (appInfo().version || '0.2.1') + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13.5px;margin-bottom:6px"><span class="muted">رقم البناء</span><b>' + (appInfo().build || '4') + '</b></div>' +
      '<div style="display:flex;justify-content:space-between;font-size:13.5px"><span class="muted">سنة الإصدار</span><b>2026</b></div>' +
    '</div>' +
    '<div style="display:flex;gap:10px;margin-top:14px">' +
      '<button class="btn ghost" id="dev-contact">تواصل معي</button>' +
      '<button class="btn" id="dev-site">موقع Stein Apps</button>' +
    '</div>';
  b.querySelector('#dev-contact').onclick = function () { subContact(); };
  b.querySelector('#dev-site').onclick = function () { if (N) N.openUrl(CONTACT.site); else location.href = CONTACT.site; };
}
function subContact() {
  var b = subShell('تواصل معنا');
  var rows = el('div', 'wrap');
  function cRow(ic, title, sub, fn) {
    var r = el('div', 'row');
    r.innerHTML = '<div class="ic">' + svgIcon(ic, 20) + '</div><div class="tt"><b>' + title + '</b><span>' + sub + '</span></div><div class="chev">‹</div>';
    r.onclick = fn;
    rows.appendChild(r);
  }
  cRow('mail', 'البريد الإلكتروني', CONTACT.email, function () { mailWith('ذَكِر | Zaker — رسالة من مستخدم', 'السلام عليكم،'); });
  cRow('github', 'GitHub', 'github.com/hossam-megahed', function () { if (N) N.openUrl(CONTACT.github); else location.href = CONTACT.github; });
  cRow('globe', 'موقع Stein Apps', 'hossam-megahed.github.io/eng-h-apps', function () { if (N) N.openUrl(CONTACT.site); else location.href = CONTACT.site; });
  (CONTACT.social || []).forEach(function (c) {
    if (!c.url) return;
    cRow(c.k, c.label, cleanUrl(c.url), function () { if (N) N.openUrl(c.url); else location.href = c.url; });
  });
  b.appendChild(rows);
  var act = el('div', 'wrap');
  act.style.marginTop = '14px';
  var s1 = el('button', 'btn');
  s1.textContent = 'اقتراح';
  s1.style.margin = '0 0 10px';
  s1.onclick = function () { mailWith('اقتراح لتطبيق ذَكِر | Zaker', 'السلام عليكم، عندي اقتراح لتطبيق ذَكِر:\n\n'); };
  var s2 = el('button', 'btn ghost');
  s2.textContent = 'إبلاغ عن مشكلة';
  s2.onclick = function () { mailWith('إبلاغ عن مشكلة — ذَكِر | Zaker', 'السلام عليكم، لقيت مشكلة في تطبيق ذَكِر:\n\nالوصف:\n\nخطوات التكرار:\n1.\n2.\n'); };
  act.appendChild(s1); act.appendChild(s2);
  b.appendChild(act);
  b.appendChild(el('div', 'muted center', 'الرسالة بتتفتح جاهزة على بريدك وفيها إصدار التطبيق ورقم البناء ونوع جهازك تلقائيًا — مش بنجمع أي بيانات.'));
}
function appVersion() {
  try {
    if (N && N.info) {
      var st = JSON.parse(N.info() || '{}');
      if (st.version) return st.version;
    }
  } catch (e) {}
  return window.APP_VERSION || '';
}
function subAbout() {
  var b = subShell('حول التطبيق');
  var logo = (typeof LOGO_FALLBACK === 'string' && LOGO_FALLBACK) ? LOGO_FALLBACK : 'logo.webp';
  b.innerHTML = '<div class="card" style="padding:20px;text-align:center">' +
    '<img src="' + logo + '" alt="ذَكِر" style="width:96px;height:96px;border-radius:22px;display:block;margin:0 auto;background:transparent">' +
    '<div style="font-size:22px;font-weight:700;margin-top:10px">ذَكِر | Zaker</div>' +
    '<div class="muted">Islamic Companion App · إصدار ' + esc(appVersion()) + '</div>' +
    '<div style="margin-top:16px;font-size:15px;font-weight:700">Eng. Hossam Megahed</div>' +
    '<div class="muted">مهندس الاتصالات والإلكترونيات<br>Founder &amp; Developer — Stein Apps</div></div>' +
    '<div class="card" style="padding:16px;margin-top:12px;line-height:1.9">' +
    '<b style="color:var(--green)">صدقة جارية 🤍</b><br>تم تطوير تطبيق ذَكِر ابتغاء وجه الله تعالى، ليكون صدقة جارية وعلمًا ينتفع به، ونسأل الله أن يتقبل هذا العمل وأن يجعله في ميزان حسناتنا وحسنات كل من ساهم في نشره.<br>اللهم اجعل هذا العمل خالصًا لوجهك الكريم.</div>' +
    '<div class="muted center" style="margin-top:14px">© 2026 Stein Apps<br>Designed &amp; Developed by Eng. Hossam Megahed</div>';
}
function subPrivacy() {
  var b = subShell('سياسة الخصوصية');
  b.innerHTML = '<div class="card" style="padding:16px;line-height:1.9">' +
    '<b>ذَكِر لا يجمع أي بيانات شخصية.</b><br>' +
    '• لا تسجيل دخول ولا حساب، ولا إعلانات، ولا أدوات تتبع.<br>' +
    '• الموقع الجغرافي يُستخدم على جهازك فقط لحساب مواقيت الصلاة واتجاه القبلة، ولا يُرسل لأي جهة.<br>' +
    '• كل الإعدادات والعدادات والعلامات محفوظة على جهازك.<br>' +
    '• عند فتح قسم Stein Apps يُطلب ملف التطبيقات من الموقع الرسمي فقط.<br>' +
    '• يمكنك حذف كل بياناتك بحذف التطبيق.</div>';
}
var steinApps = null;
function subStein() {
  var b = subShell('Stein Apps');
  b.innerHTML = '<div class="card" style="padding:16px"><b style="color:var(--green)">منصة Stein Apps</b>' +
    '<div class="muted" style="margin-top:6px;line-height:1.8">منصة تطوير وتحميل التطبيقات والبرامج — تطبيقات خفيفة، بلا إعلانات، تعمل دون إنترنت.</div>' +
    '<button class="btn" id="st-visit" style="margin-top:12px">زيارة الموقع الرسمي</button></div>' +
    '<div class="section-title" style="margin:16px 0 8px"><b>تطبيقات أخرى</b><span class="muted">من الموقع</span></div><div id="st-list"><div class="spin"></div></div>';
  $('#st-visit').onclick = function () { if (N) N.openUrl(SITE); else location.href = SITE; };
  fetch(APPS_JSON, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    steinApps = d;
    var apps = (d.apps || d) || [];
    var box = $('#st-list'); box.innerHTML = '';
    var w = el('div', 'wrap');
    apps.forEach(function (a) {
      if (a.id === 'zaker') return;
      var r = el('div', 'row');
      r.innerHTML = '<div class="ic">' + svgIcon('stein', 20) + '</div><div class="tt"><b>' + (a.name || a.id) + '</b><span>' + (a.version ? 'إصدار ' + a.version : '') + (a.tagline ? ' • ' + a.tagline : '') + '</span></div><div class="chev">‹</div>';
      r.onclick = function () { if (N) N.openUrl(SITE + 'app.html?id=' + a.id); };
      w.appendChild(r);
    });
    box.appendChild(w);
    var dl = el('button', 'btn gold');
    dl.textContent = 'تحميل أحدث إصدار من ذَكِر';
    dl.style.marginTop = '12px';
    dl.onclick = function () { if (N) N.openUrl(SITE + 'app.html?id=zaker'); };
    box.appendChild(dl);
  }).catch(function () {
    $('#st-list').innerHTML = '<div class="empty">تعذّر تحميل قائمة التطبيقات — تحقق من الاتصال<br><br><button class="btn ghost" id="st-retry">حاول تاني</button></div>';
    var rb = $('#st-retry'); if (rb) rb.onclick = subStein;
  });
}
function checkUpdate() {
  if (N) N.toast('جارٍ التحقق…');
  fetch(APPS_JSON, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
    var apps = (d.apps || d) || [];
    var z = apps.filter(function (a) { return a.id === 'zaker'; })[0];
    var v = z && z.version ? z.version : null;
    if (N) N.toast(v ? ('أحدث إصدار على الموقع: ' + v) : 'لا يوجد إصدار منشور بعد');
    if (v && N) { N.openUrl(SITE + 'app.html?id=zaker'); }
  }).catch(function () { if (N) N.toast('تعذّر الاتصال بالموقع'); });
}

/* ---------- location helper ---------- */
var locCbs = [];
window.__onLocation = function (o) {
  var cb = locCbs.shift();
  if (!o || o.error) { if (cb) cb(null); return; }
  if (cb) cb(o.lat, o.lon, o.acc);
};
function askLocation(cb) {
  if (!N) { if (cb) cb(null); return; }
  locCbs.push(cb);
  N.getLocation();
}


/* ---------- daily wird (الورد اليومي) ---------- */
var WIRD_MODES = [
  { k: 'pages', ar: 'صفحات', en: 'Pages', step: 1, min: 1, max: 60 },
  { k: 'ayahs', ar: 'آيات', en: 'Verses', step: 5, min: 5, max: 300 },
  { k: 'minutes', ar: 'دقائق', en: 'Minutes', step: 5, min: 5, max: 180 }
];
function wirdGoal() {
  var w = S.wird || {};
  var m = 'pages', i;
  for (i = 0; i < WIRD_MODES.length; i++) if (WIRD_MODES[i].k === w.mode) m = w.mode;
  var t = parseInt(w.target, 10);
  if (!t || t < 1) t = m === 'pages' ? 4 : m === 'ayahs' ? 20 : 15;
  return { on: w.on !== false, mode: m, target: t, hour: (w.hour == null ? 20 : parseInt(w.hour, 10)) };
}
function wirdModeLabel(k) { for (var i = 0; i < WIRD_MODES.length; i++) if (WIRD_MODES[i].k === k) return WIRD_MODES[i].ar; return 'صفحات'; }
function wirdModeDef(k) { for (var i = 0; i < WIRD_MODES.length; i++) if (WIRD_MODES[i].k === k) return WIRD_MODES[i]; return WIRD_MODES[0]; }
function wirdLog() { try { return JSON.parse(localStorage.getItem('zaker.wird') || '{}'); } catch (e) { return {}; } }
function wirdPut(o) {
  try {
    var keys = Object.keys(o).sort();
    while (keys.length > 120) { delete o[keys.shift()]; }
    localStorage.setItem('zaker.wird', JSON.stringify(o));
  } catch (e) {}
}
function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function wirdToday() {
  var l = wirdLog(), k = todayKey();
  if (!l[k]) { l[k] = { p: [], m: 0, done: false }; wirdPut(l); }
  return l[k];
}
function pageAyahCount(p) { var a = (window.PAGES || {})[p]; return a ? a.length : 0; }
function wirdValue(day) {
  var g = wirdGoal(), d = day || wirdToday();
  if (g.mode === 'minutes') return Math.round(d.m || 0);
  if (g.mode === 'ayahs') return (d.p || []).reduce(function (s, p) { return s + pageAyahCount(p); }, 0);
  return (d.p || []).length;
}
function wirdProgressText() {
  var g = wirdGoal(), v = wirdValue(), left = Math.max(0, g.target - v);
  if (v >= g.target) return 'تم ورد النهاردة ✓ (' + v + ' ' + wirdModeLabel(g.mode) + ')';
  return v + ' من ' + g.target + ' ' + wirdModeLabel(g.mode) + ' · فاضل ' + left;
}
function wirdMarkDone() {
  var g = wirdGoal(), l = wirdLog(), k = todayKey(), d = l[k] || { p: [], m: 0, done: false };
  if (!d.done && wirdValue(d) >= g.target) {
    d.done = true; d.at = Date.now(); l[k] = d; wirdPut(l);
    if (N && N.toast) N.toast('خلصت ورد النهاردة 🤍');
  }
}
function wirdAddPage(p) {
  var l = wirdLog(), k = todayKey(), d = l[k] || { p: [], m: 0, done: false };
  d.p = d.p || [];
  if (d.p.indexOf(p) < 0 && d.p.length < 80) d.p.push(p);
  l[k] = d; wirdPut(l); wirdMarkDone();
  refreshWirdTile();
}
var wirdSince = 0;
function wirdReaderOpen() { if (!wirdSince) wirdSince = Date.now(); }
function wirdFlush() {
  if (!wirdSince) return;
  var add = (Date.now() - wirdSince) / 60000;
  wirdSince = Date.now();
  if (add <= 0 || add > 45) return;
  var l = wirdLog(), k = todayKey(), d = l[k] || { p: [], m: 0, done: false };
  d.m = (d.m || 0) + add; l[k] = d; wirdPut(l); wirdMarkDone();
}
function wirdReaderClose() { wirdFlush(); wirdSince = 0; }
function wirdStreak() {
  var l = wirdLog(), n = 0, t = new Date();
  if (!(l[dayKey(t)] && l[dayKey(t)].done)) t = new Date(t.getTime() - 86400000);
  while (n < 4000) {
    var k = dayKey(t);
    if (l[k] && l[k].done) { n++; t = new Date(t.getTime() - 86400000); } else break;
  }
  return n;
}
function wirdBest() {
  var l = wirdLog(), keys = Object.keys(l).filter(function (k) { return l[k] && l[k].done; }).sort();
  var best = 0, run = 0, prev = null;
  keys.forEach(function (k) {
    var d = new Date(k + 'T00:00:00');
    if (prev && Math.round((d - prev) / 86400000) === 1) run++; else run = 1;
    prev = d; if (run > best) best = run;
  });
  return best;
}
function ringSvg(pct, size) {
  var r = (size - 8) / 2, c = 2 * Math.PI * r, on = Math.max(0, Math.min(100, pct)) / 100 * c;
  return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '">' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--line)" stroke-width="6"/>' +
    '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (pct >= 100 ? '#e2445c' : 'var(--gold)') + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + on.toFixed(1) + ' ' + c.toFixed(1) + '"/></svg>';
}
var HEART_PATH = 'M12 20.6S4.4 16.1 4.4 10.5A3.9 3.9 0 0 1 12 8.5a3.9 3.9 0 0 1 7.6 2c0 5.6-7.6 10.1-7.6 10.1Z';
function heartSvg(size, done) {
  return '<svg class="w-heart' + (done ? ' done' : '') + '" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" ' +
    'fill="' + (done ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="' + HEART_PATH + '"/></svg>';
}
/* heart that fills from the bottom up with the progress, and never rotates */
function heartFill(size, pct) {
  var p = Math.max(0, Math.min(100, pct));
  var svg = 'position:absolute;left:0;top:0;transform:none';
  var open = '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" style="' + svg + '" aria-hidden="true">';
  return '<span class="hw' + (p >= 100 ? ' done' : '') + '" style="position:relative;display:block;width:' + size + 'px;height:' + size + 'px;line-height:0;color:var(--muted)">' +
    open + '<path d="' + HEART_PATH + '" fill="rgba(120,132,127,.16)" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
    '<span class="hfill" style="position:absolute;left:0;top:0;display:block;width:' + size + 'px;height:' + size + 'px;overflow:hidden;' +
    'clip-path:inset(' + (100 - p) + '% 0 0 0);-webkit-clip-path:inset(' + (100 - p) + '% 0 0 0)">' +
    open + '<path d="' + HEART_PATH + '" fill="#e2445c" stroke="#e2445c" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' +
    '</span>';
}
function wirdRing(pct, size) {
  var done = pct >= 100;
  if (size <= 60) {
    return ringSvg(pct, size) + '<div class="mid">' + heartFill(Math.round(size * 0.58), pct) + '</div>';
  }
  return ringSvg(pct, size) +
    '<div class="mid">' + heartFill(Math.round(size * 0.34), pct) +
    '<b class="pct' + (done ? ' done' : '') + '" style="font-size:' + Math.max(9, Math.round(size * 0.13)) + 'px">' + pct + '%</b></div>';
}
function refreshWirdTile() {
  var w = $('#tiles .tile.wide');
  if (!w) return;
  var g = wirdGoal(), v = wirdValue(), pct = Math.min(100, Math.round(v * 100 / Math.max(1, g.target))), st = wirdStreak();
  var ring = w.querySelector('.ring');
  if (ring) ring.innerHTML = wirdRing(pct, 58);
  var sub = w.querySelectorAll('.muted');
  if (sub[0]) sub[0].textContent = (pct >= 100 ? 'تم ✓ ' + v + ' من ' + g.target + ' ' + wirdModeLabel(g.mode) : wirdProgressText());
  if (sub[1]) sub[1].textContent = st > 0 ? '🔥 سلسلة ' + st + ' يوم' : 'ابدأ سلسلتك النهاردة';
}
function setWird(patch) {
  S.wird = Object.assign(wirdGoal(), patch);
  save();
  renderWird(); refreshWirdTile(); applyPlan();
}
function renderWird() {
  var box = $('#w-body'); if (!box) return;
  var g = wirdGoal(), v = wirdValue(), pct = Math.min(100, Math.round(v * 100 / Math.max(1, g.target)));
  var left = Math.max(0, g.target - v), st = wirdStreak(), best = wirdBest();
  box.innerHTML = '';
  var hero = el('div', 'card');
  hero.style.cssText = 'padding:18px 16px;display:flex;gap:16px;align-items:center';
  hero.innerHTML = '<div class="ring" style="width:96px;height:96px">' + wirdRing(pct, 96) + '</div>' +
    '<div style="flex:1;min-width:0">' +
      '<div style="font-size:16px;font-weight:700">' + (v >= g.target ? 'خلصت ورد النهاردة ✓' : 'وردك النهاردة') + '</div>' +
      '<div class="muted" style="margin-top:4px">' + v + ' من ' + g.target + ' ' + wirdModeLabel(g.mode) + (left ? ' · فاضل ' + left : '') + '</div>' +
      '<div class="muted" style="margin-top:6px;font-size:12.5px">🔥 سلسلة ' + st + ' يوم · أطول سلسلة ' + best + ' يوم</div>' +
    '</div>';
  box.appendChild(hero);

  var go = el('div', 'pad');
  go.style.padding = '12px 0 0';
  go.innerHTML = '<button class="btn" id="w-go">' + (S.lastRead ? 'كمّل من صفحة ' + S.lastRead.p : 'افتح المصحف وابدأ') + '</button>';
  box.appendChild(go);
  go.querySelector('#w-go').onclick = function () {
    if (S.lastRead) openPage(S.lastRead.p); else { navTo('v-quran'); renderQuran(); }
  };

  var modes = el('div', 'wrap');
  modes.style.marginTop = '14px';
  modes.innerHTML = '<div style="padding:14px"><div class="muted">هدف الورد</div><div class="chips" id="w-modes" style="margin-top:8px">' +
    WIRD_MODES.map(function (m) { return '<button class="chip' + (m.k === g.mode ? ' on' : '') + '" data-wm="' + m.k + '">' + m.ar + '</button>'; }).join('') +
    '</div></div>';
  box.appendChild(modes);
  $$('[data-wm]', modes).forEach(function (b) {
    b.onclick = function () {
      var d = wirdModeDef(b.dataset.wm);
      setWird({ mode: d.k, target: d.k === 'pages' ? 4 : d.k === 'ayahs' ? 20 : 15 });
    };
  });

  var tgt = el('div', 'wrap');
  var md = wirdModeDef(g.mode);
  tgt.innerHTML = '<div class="row"><div class="tt"><b>الهدف اليومي</b><span>' + g.target + ' ' + md.ar + '</span></div>' +
    '<div style="display:flex;gap:6px;align-items:center"><button class="chip" data-wt="' + (-md.step) + '">−</button>' +
    '<button class="chip" data-wt="' + md.step + '">+</button></div></div>';
  box.appendChild(tgt);
  $$('[data-wt]', tgt).forEach(function (b) {
    b.onclick = function () { setWird({ target: clamp(g.target + parseInt(b.dataset.wt, 10), md.min, md.max) }); };
  });

  var rem = el('div', 'wrap');
  rem.innerHTML = '<div class="row"><div class="tt"><b>تذكير الورد</b><span>' + (g.on ? 'كل يوم الساعة ' + fmtHour(g.hour) : 'متوقف') + '</span></div>' +
    '<div class="seg" style="width:96px"><button data-wo="1" class="' + (g.on ? 'on' : '') + '">مفعّل</button><button data-wo="0" class="' + (!g.on ? 'on' : '') + '">إيقاف</button></div></div>' +
    '<div class="row"><div class="tt"><b>وقت التذكير</b><span>مرة واحدة في اليوم</span></div>' +
    '<div style="display:flex;gap:6px;align-items:center"><button class="chip" data-wh="-1">−</button><b style="min-width:44px;text-align:center;direction:ltr">' + pad2(g.hour) + ':00</b><button class="chip" data-wh="1">+</button></div></div>';
  box.appendChild(rem);
  $$('[data-wo]', rem).forEach(function (b) { b.onclick = function () { setWird({ on: b.dataset.wo === '1' }); }; });
  $$('[data-wh]', rem).forEach(function (b) { b.onclick = function () { setWird({ hour: (g.hour + parseInt(b.dataset.wh, 10) + 24) % 24 }); }; });

  /* آيات ورد النهاردة + تفسيرها المختصر */
  var wp = S.wirdPos || { s: 2, a: 1 };
  var modeK = g.mode, need = modeK === 'ayahs' ? g.target : modeK === 'pages' ? g.target * 8 : 8;
  need = clamp(need, 3, 12);
  var ayHost = el('div', 'wrap');
  ayHost.style.marginTop = '14px';
  ayHost.innerHTML = '<div style="padding:14px 4px 6px"><b style="font-size:14px">آيات ورد النهاردة</b>' +
    '<div class="muted" style="font-size:12px;margin-top:4px">من ' + sName(wp.s) + ' آية ' + wp.a + ' — ' + need + ' آية مع تفسيرها المختصر</div></div>';
  box.appendChild(ayHost);
  var list = el('div', 'pad');
  list.style.padding = '0';
  ayHost.appendChild(list);
  var picks = [];
  (function () {
    var si = wp.s, ai = wp.a;
    while (picks.length < need && si <= 114) {
      var su = QURAN.surahs[si - 1];
      if (ai > su.ayahs.length) { si++; ai = 1; continue; }
      picks.push({ s: si, a: ai });
      ai++;
    }
  })();
  picks.forEach(function (p) {
    var card = el('div', 'w-ayah');
    card.innerHTML = '<div class="t">' + ayahText(p.s, p.a) + ' <span class="num">﴿' + p.a + '﴾</span></div>' +
      '<div class="tf" id="wtf-' + p.s + '-' + p.a + '">…</div>' +
      '<div style="display:flex;gap:8px;margin-top:8px"><button class="chip" data-full="' + p.s + ':' + p.a + '">التفسير كامل</button></div>';
    list.appendChild(card);
    var o = $('#wtf-' + p.s + '-' + p.a);
    var ck = tfCached('muyassar', p.s, p.a);
    if (ck) { o.textContent = ck; }
    else if (NET.online) {
      tfFetch(tfSrc('muyassar'), p.s, p.a).then(function (t) {
        var c = tfClean(t);
        if (c) { tfStore('muyassar', p.s, p.a, c); if (o) o.textContent = c; }
      }).catch(function () { if (o) o.textContent = 'تعذّر تحميل التفسير — اتأكد من الاتصال.'; });
    } else { o.textContent = 'مفيش إنترنت والتفسير مش محفوظ.'; }
    card.querySelector('[data-full]').onclick = function () {
      var q = this.dataset.full.split(':');
      openTafsir(parseInt(q[0], 10), parseInt(q[1], 10));
    };
  });
  var fin = el('div', 'pad');
  fin.style.padding = '10px 0 0';
  fin.innerHTML = '<button class="btn" id="w-finish">خلصت الآيات دي — انتقل للي بعدها</button>';
  ayHost.appendChild(fin);
  fin.querySelector('#w-finish').onclick = function () {
    var last = picks[picks.length - 1];
    if (last) {
      var ni = last.a + 1, ns = last.s;
      var su = QURAN.surahs[last.s - 1];
      if (ni > su.ayahs.length && last.s < 114) { ns = last.s + 1; ni = 1; }
      S.wirdPos = { s: ns, a: ni };
    }
    picks.forEach(function (p) {
      try { var pg = QURAN.surahs[p.s - 1].ayahs[p.a - 1].p; if (pg) wirdAddPage(pg); } catch (e) {}
    });
    save();
    if (N && N.toast) N.toast('اتحسب في ورد النهاردة 🤍');
    renderWird(); refreshWirdTile();
  };

  var hist = el('div', 'wrap');
  var l = wirdLog(), cells = '';
  for (var i = 6; i >= 0; i--) {
    var d = new Date(Date.now() - i * 86400000), k = dayKey(d), rec = l[k];
    var done = !!(rec && rec.done), part = !!(rec && !rec.done && ((rec.p && rec.p.length) || rec.m));
    cells += '<div style="text-align:center;flex:1">' +
      '<div style="width:30px;height:30px;margin:0 auto;border-radius:50%;display:grid;place-items:center;font-size:13px;border:1px solid var(--line);background:' +
      (done ? 'var(--gold);color:#14211c;font-weight:700' : part ? 'rgba(182,152,80,.18)' : 'transparent') + '">' + (done ? '✓' : part ? '·' : '') + '</div>' +
      '<div class="muted" style="font-size:10.5px;margin-top:4px">' + ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'][d.getDay()] + '</div></div>';
  }
  hist.innerHTML = '<div style="padding:14px"><div class="muted" style="margin-bottom:10px">آخر ٧ أيام</div><div style="display:flex;gap:4px">' + cells + '</div></div>';
  box.appendChild(hist);

  var note = el('div', 'pad');
  note.innerHTML = '<div class="muted center" style="font-size:12px;line-height:1.8;padding:6px 4px 20px">الورد محسوب على جهازك: الصفحات اللي عدّيتها في المصحف، أو آيات الصفحات دي، أو الدقايق اللي قريت فيها. مفيش حساب ولا سيرفر.</div>';
  box.appendChild(note);
}

setInterval(function () {
  if (wirdSince) {
    wirdFlush();
    if ($('#v-wird') && $('#v-wird').classList.contains('active')) renderWird();
    else refreshWirdTile();
  }
}, 20000);

/* ---------- boot ---------- */
function boot() {
  applyTheme();
  applyLang();
  loadSocial();
  renderHome();
  var st = (N && N.info) ? JSON.parse(N.info() || '{}') : {};
  if (!window.ZAKER_WEB && (S.notif.prayer || S.notif.adhkar)) {
    try { if (N && N.schedule) N.schedule(JSON.stringify(buildPlan())); } catch (e) {}
  }
  if (S.autoLoc && N && N.getLocation) {
    locCbs.push(function (lat, lon) {
      if (lat == null) return;
      if (Math.abs(lat - S.lat) > 0.01 || Math.abs(lon - S.lon) > 0.01) {
        S.lat = lat; S.lon = lon; S.locName = lat.toFixed(3) + ', ' + lon.toFixed(3); save();
        if ($('#v-home').classList.contains('active')) renderHome();
      }
    });
    N.getLocation();
  }
  $('#btn-theme').onclick = function () {
    S.theme = S.theme === 'auto' ? 'light' : S.theme === 'light' ? 'dark' : 'auto';
    save(); applyTheme(); if (N) N.toast(S.theme === 'auto' ? 'المظهر: تلقائي' : S.theme === 'dark' ? 'المظهر: ليلي' : 'المظهر: نهاري');
  };
  mountNetChip();
  // Opening screen: the ayah stays ~1.8s, then fades once the app has painted.
  // Hard fallback at 3.2s so it can never stick, and it never reveals a blank screen.
  (function () {
    var sp = $('#splash');
    if (!sp) return;
    var MIN = 1800, MAX = 3200, t0 = Date.now(), gone = false;
    function hideSplash() {
      if (gone) return; gone = true;
      sp.classList.add('hide');
      setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 480);
    }
    function afterPaint() {
      var wait = MIN - (Date.now() - t0);
      setTimeout(hideSplash, wait > 0 ? wait : 0);
    }
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () { requestAnimationFrame(afterPaint); });
    } else { setTimeout(afterPaint, 80); }
    setTimeout(hideSplash, MAX);
  })();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
