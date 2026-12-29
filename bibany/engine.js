/* Stein AutoReply — محرك الردود (نسخة تجريبية 0.1.0، شغال أوفلاين بالكامل)
   بيقرا رسالة العميل، يحدد النية، ويبني الرد من قوالب المطعم المعتمدة في قاعدة المعرفة.
   قواعد الردود من تعليمات المهندس: مصري مهذب، «حضرتك» و«يا فندم»، إيموجي المطعم،
   من غير علامات استفهام، ومن غير اختراع أي سعر أو عرض. */
window.Engine = (function () {
  'use strict';

  var AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  var KEEP_LATIN = /^(menu|price|delivery|offer|offers|order|hello|hi|thanks|ok|okay|bot|ai|robot)$/;

  function normalize(s) {
    s = (s || '').toString().toLowerCase();
    s = s.replace(/[٠-٩]/g, function (d) { return AR_DIGITS.indexOf(d); });
    s = s.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
         .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
         .replace(/[\u064B-\u0652\u0670\u0640]/g, '');
    s = s.replace(/[^\w\u0600-\u06FF]+/g, ' ');
    s = s.replace(/[a-z0-9']+/g, function (tok) {
      if (KEEP_LATIN.test(tok)) return tok;
      return tok
        .replace(/3/g, 'ع').replace(/7/g, 'ح').replace(/5/g, 'خ').replace(/2/g, 'ء')
        .replace(/9/g, 'ص').replace(/6/g, 'ط').replace(/4/g, 'ث').replace(/8/g, 'ق');
    });
    s = s.replace(/\s+/g, ' ').trim();
    return ' ' + s + ' ';
  }

  /* مسافة تعديل واحدة: بتغطي الأخطاء الإملائية البسيطة */
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else { i++; j++; }
    }
    return true;
  }

  function hasKeyword(padded, tokens, kw) {
    if (!kw) return false;
    if (kw.indexOf(' ') !== -1) return padded.indexOf(kw) !== -1;
    if (padded.indexOf(' ' + kw + ' ') !== -1) return true;
    if (kw.length >= 4 && padded.indexOf(kw) !== -1) return true;
    if (kw.length >= 4) {
      for (var i = 0; i < tokens.length; i++) {
        if (Math.abs(tokens[i].length - kw.length) <= 1 && near(tokens[i], kw)) return true;
      }
    }
    return false;
  }

  var INTENTS = [
    { id: 'identity', label: 'سؤال عن المساعد', pri: 12, kw: ['بوت', 'روبوت', 'انت مين', 'مين معايا', 'انت انسان', 'ذكاء اصطناعي', 'مساعد الي', 'bot', 'robot', 'ai'] },
    { id: 'complaint', label: 'شكوى', pri: 10, esc: true, kw: ['شكوي', 'شكوى', 'زفت', 'وحش', 'سيء', 'سيئه', 'مش عاجب', 'مش عاجبني', 'بارد', 'بارده', 'مش حلو', 'اتاخر', 'متاخر', 'غلط', 'استرجاع', 'ارجع الطلب', 'مرتجع', 'مش راضي', 'refund', 'complaint', 'zaft', 'mesh 3ageb', 'bad', 'مقرف', 'هشتكي', 'مستاء'] },
    { id: 'catering', label: 'عزومة ومناسبات', pri: 8, esc: true, kw: ['عزومه', 'عزومة', 'فرح', 'مناسبه', 'مناسبة', 'بوفيه', 'حفله', 'حفلة', 'catering', '3azoma', 'عزيمه', 'عزيمة'] },
    { id: 'order', label: 'أوردر', pri: 7, kw: ['عايز اطلب', 'اطلب', 'اوردر', 'order', 'طلبي', 'عاوز اطلب', 'محتاج اطلب', 'هطلب', 'اطلب منكم'] },
    { id: 'price', label: 'سعر', pri: 6, kw: ['بكام', 'كام', 'السعر', 'سعر', 'اسعار', 'اسعاركم', 'تمن', 'price', 'bekam', 'bkam', 'kam', 'بكم'] },
    { id: 'menu', label: 'منيو', pri: 5, kw: ['منيو', 'المنيو', 'قائمه', 'قائمة', 'menu', 'menio', 'عندكم ايه', 'عندكو ايه'] },
    { id: 'offers', label: 'عروض', pri: 5, kw: ['عرض', 'عروض', 'خصم', 'تخفيض', 'offer', 'offers', '3ared', '3orod', '5asm', 'ديسكاونت'] },
    { id: 'branch', label: 'فروع', pri: 5, kw: ['فرع', 'فروع', 'فين', 'عنوان', 'مكان', 'مكانكم', 'location', 'branch', 'far3', 'fro3', 'fen', '3enwan', 'خريطه'] },
    { id: 'hours', label: 'مواعيد', pri: 5, kw: ['مواعيد', 'بتفتحوا', 'بتقفلوا', 'مفتوح', 'امتي', 'امتى', 'hours', 'mawa3id', 'btefta7o', 'فاتحين', 'تقفلوا'] },
    { id: 'delivery', label: 'دليفري', pri: 5, kw: ['دليفري', 'توصيل', 'بيوصل', 'delivery', 'delivry', 'tawsil', 'توصيلكم', 'بتوصلوا'] },
    { id: 'payment', label: 'دفع', pri: 4, kw: ['فيزا', 'كاش', 'فودافون كاش', 'payment', 'visa', 'cash', 'انستاباي', 'instapay', 'محفظه'] },
    { id: 'thanks', label: 'شكر', pri: 3, kw: ['شكرا', 'شكرن', 'تسلم', 'thanks', 'thx', 'shokran', 'ميرسي'] },
    { id: 'greeting', label: 'سلام', pri: 2, kw: ['السلام عليكم', 'سلام عليكم', 'مرحبا', 'هاي', 'ازيك', 'ازيكم', 'صباح الخير', 'مساء الخير', 'hello', 'hi', 'ahlan', 'salam', 'اهلا'] }
  ];

  for (var _i = 0; _i < INTENTS.length; _i++) {
    INTENTS[_i].kwN = INTENTS[_i].kw.map(function (k) { return normalize(k).trim(); });
  }

  function detect(text) {
    var padded = normalize(text);
    var tokens = padded.trim().split(' ');
    var best = null, bestScore = 0;
    for (var i = 0; i < INTENTS.length; i++) {
      var it = INTENTS[i], hits = 0;
      for (var k = 0; k < it.kwN.length; k++) {
        if (hasKeyword(padded, tokens, it.kwN[k])) hits++;
      }
      if (!hits) continue;
      var score = hits * 10 + it.pri;
      if (score > bestScore) { bestScore = score; best = { it: it, hits: hits }; }
    }
    if (!best) return { id: 'unknown', label: 'غير واضح', conf: 0.2, esc: true };
    return { id: best.it.id, label: best.it.label, conf: Math.min(0.96, 0.6 + 0.12 * best.hits), esc: !!best.it.esc };
  }

  /* ---------- أدوات ---------- */
  function fill(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) {
      return vars[k] != null ? vars[k] : m;
    });
  }
  function branchByName(r, text) {
    var n = normalize(text), list = r.branches || [];
    for (var i = 0; i < list.length; i++) {
      var bn = normalize(list[i].name).trim();
      if (bn && n.indexOf(bn) !== -1) return list[i];
    }
    // «المعادي» لوحدها = زهراء المعادي، و«القبة» = حدائق القبة
    var alias = { 'المعادي': 'زهراء', 'القبه': 'حدائق', 'الهضبه': 'الهضبة', 'المقطم': 'المقطم' };
    for (var a in alias) {
      if (n.indexOf(a) !== -1) {
        for (var j = 0; j < list.length; j++) if (list[j].name.indexOf(alias[a]) !== -1) return list[j];
      }
    }
    return null;
  }
  function phonesOf(b) {
    return '📞 ' + (b.phones || []).join('\n📞 ');
  }
  function knownPrices(r) {
    return (r.menu || []).filter(function (m) { return m.name && m.price; });
  }

  /* ---------- بناء الرد ---------- */
  function build(intent, r, text, ctx, variant) {
    var T = r.templates || {};
    var out = { text: '', attach: null, escalate: false, reason: '', order: false, complaint: false, branch: null };
    var v = variant || 0;

    if (intent === 'identity') {
      out.text = 'أنا مساعد آلي لخدمة عملاء ' + r.name + ' 🤖\n\nتحت أمرك في أي حاجة، ولو حبيت تكلم حد من الفريق:\n' + r.phone + ' ❤️';
      return out;
    }

    if (intent === 'complaint') {
      out.escalate = true; out.complaint = true;
      out.reason = 'شكوى — اتسجلت واتحوّلت للإدارة';
      out.text = T.complaint;
      return out;
    }

    if (intent === 'catering') {
      out.escalate = true;
      out.reason = 'طلب مناسبات — بيتحول لخدمة العملاء';
      out.text = T.unknown;
      return out;
    }

    if (intent === 'greeting') {
      out.text = ctx && ctx.greeted ? (T.greeting || '') : (T.greeting || '');
      return out;
    }

    if (intent === 'thanks') {
      out.text = T.thanks;
      return out;
    }

    if (intent === 'menu') {
      if (r.images && r.images.menu && r.images.menu.real) out.attach = r.images.menu.src;
      out.text = T.menu;
      return out;
    }

    if (intent === 'order' || intent === 'delivery') {
      out.order = true;
      out.text = T.order;
      return out;
    }

    if (intent === 'hours') {
      out.text = T.hours;
      return out;
    }

    if (intent === 'branch') {
      var b = branchByName(r, text) || (ctx && ctx.lastBranch ? (r.branches || []).filter(function (x) { return x.name === ctx.lastBranch; })[0] : null);
      if (b) {
        out.branch = b.name;
        out.text = fill(T.branch, { branch: b.name, address: b.address, maps: b.maps, phones: phonesOf(b) });
      } else {
        out.text = T.branches;
      }
      return out;
    }

    if (intent === 'price') {
      var known = knownPrices(r);
      if (known.length) {
        out.text = 'أهلاً بحضرتك يا فندم ❤️\n\n' + known.slice(0, 8).map(function (m) {
          return '✅ ' + m.name + ': ' + m.price;
        }).join('\n') + '\n\nوللطلبات:\n' + r.phone;
      } else {
        out.escalate = true;
        out.reason = 'مفيش أسعار مسجلة — توجيه للرقم الموحد';
        out.text = T.price;
      }
      return out;
    }

    if (intent === 'offers') {
      var offs = (r.offers || []).filter(function (o) { return o.text; });
      if (offs.length) {
        out.text = 'أهلاً بحضرتك يا فندم ❤️\n\n' + offs.map(function (o) {
          return '🔥 ' + o.text + (o.until ? ' — لحد ' + o.until : '');
        }).join('\n') + '\n\nوللطلبات:\n' + r.phone;
        if (r.images && r.images.offers && r.images.offers.real) out.attach = r.images.offers.src;
      } else {
        out.escalate = true;
        out.reason = 'مفيش عروض مسجلة — توجيه للرقم الموحد';
        out.text = T.offers;
      }
      return out;
    }

    out.escalate = true;
    out.reason = 'سؤال محتاج خدمة العملاء';
    out.text = T.unknown;
    return out;
  }

  function analyze(text, r, ctx, variant) {
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    var d = detect(text);
    var rep = build(d.id, r, text, ctx || {}, variant || 0);
    var t1 = (window.performance && performance.now) ? performance.now() : Date.now();
    return {
      intent: d.id, label: d.label, conf: Math.round(d.conf * 100) / 100,
      reply: rep.text || '', attach: rep.attach, escalate: rep.escalate, reason: rep.reason,
      order: rep.order, complaint: rep.complaint, branch: rep.branch,
      ms: Math.max(1, Math.round(t1 - t0))
    };
  }

  /* قرار الوضع: off / manual / auto / hybrid — والأدمن بيتولى المحادثة فبيتوقف التلقائي */
  function decide(mode, a, conv) {
    if (conv && conv.adminTakeover) return 'admin';
    if (mode === 'off') return 'off';
    if (a.escalate) return 'escalate';
    if (mode === 'manual') return 'suggest';
    if (mode === 'auto') return 'auto';
    return a.conf >= 0.7 ? 'auto' : 'escalate';
  }

  return { analyze: analyze, detect: detect, decide: decide, normalize: normalize, fill: fill, branchByName: branchByName };
})();
