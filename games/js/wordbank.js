/* Word bank for the word games: ten categories, Arabic and English, single words only.
   Written for this app (no third-party list, no licence to carry). ES5 only.
   Arabic matching normalises alef/ya/ta-marbuta forms, so the written form stays correct. */
var WordBank = (function () {
  var CATS = [
    {
      key: 'fruit', ar: 'فواكه', en: 'Fruit',
      w: {
        ar: ['تفاح', 'موز', 'برتقال', 'عنب', 'مانجو', 'فراولة', 'خوخ', 'كمثرى', 'رمان', 'تين', 'ليمون', 'بطيخ', 'أناناس', 'كرز'],
        en: ['apple', 'banana', 'orange', 'grape', 'mango', 'peach', 'pear', 'lemon', 'melon', 'cherry', 'fig', 'plum', 'guava', 'apricot']
      }
    },
    {
      key: 'animal', ar: 'حيوانات', en: 'Animals',
      w: {
        ar: ['أسد', 'فيل', 'قطة', 'كلب', 'حصان', 'جمل', 'تمساح', 'زرافة', 'قرد', 'دب', 'ثعلب', 'أرنب', 'نمر', 'غزال'],
        en: ['lion', 'elephant', 'cat', 'dog', 'horse', 'camel', 'monkey', 'bear', 'fox', 'rabbit', 'tiger', 'deer', 'wolf', 'goat']
      }
    },
    {
      key: 'country', ar: 'بلاد', en: 'Countries',
      w: {
        ar: ['مصر', 'فرنسا', 'اليابان', 'البرازيل', 'كندا', 'إيطاليا', 'تركيا', 'المغرب', 'الهند', 'الصين', 'إسبانيا', 'كينيا', 'النرويج', 'تونس'],
        en: ['egypt', 'france', 'japan', 'brazil', 'canada', 'italy', 'turkey', 'morocco', 'india', 'china', 'spain', 'kenya', 'norway', 'tunisia']
      }
    },
    {
      key: 'job', ar: 'مهن', en: 'Jobs',
      w: {
        ar: ['طبيب', 'مهندس', 'معلم', 'طباخ', 'نجار', 'حداد', 'صيدلي', 'محامي', 'طيار', 'سائق', 'خباز', 'حلاق', 'مزارع', 'شرطي'],
        en: ['doctor', 'engineer', 'teacher', 'cook', 'carpenter', 'baker', 'driver', 'pilot', 'lawyer', 'farmer', 'barber', 'nurse', 'dentist', 'plumber']
      }
    },
    {
      key: 'food', ar: 'أكل', en: 'Food',
      w: {
        ar: ['مكرونة', 'كشري', 'بيتزا', 'شوربة', 'سلطة', 'أرز', 'خبز', 'جبن', 'زيتون', 'عسل', 'بطاطس', 'فول', 'كباب', 'شاي'],
        en: ['pasta', 'pizza', 'soup', 'salad', 'bread', 'cheese', 'honey', 'rice', 'olive', 'potato', 'kebab', 'cake', 'juice', 'tea']
      }
    },
    {
      key: 'sport', ar: 'رياضة', en: 'Sports',
      w: {
        ar: ['سباحة', 'جري', 'ملاكمة', 'تنس', 'مصارعة', 'تزلج', 'رماية', 'جمباز', 'كاراتيه', 'هوكي', 'كريكيت', 'بيسبول', 'ركوب', 'غولف'],
        en: ['football', 'swimming', 'running', 'boxing', 'tennis', 'wrestling', 'skiing', 'archery', 'hockey', 'cricket', 'baseball', 'cycling', 'judo', 'golf']
      }
    },
    {
      key: 'body', ar: 'جسم', en: 'Body',
      w: {
        ar: ['يد', 'رجل', 'عين', 'أنف', 'فم', 'أذن', 'قلب', 'كبد', 'رئة', 'معدة', 'كتف', 'ركبة', 'ظهر', 'شعر'],
        en: ['hand', 'leg', 'eye', 'nose', 'mouth', 'ear', 'heart', 'liver', 'lung', 'stomach', 'shoulder', 'knee', 'back', 'hair']
      }
    },
    {
      key: 'tool', ar: 'أدوات', en: 'Tools',
      w: {
        ar: ['مفتاح', 'مطرقة', 'مفك', 'منشار', 'مسطرة', 'قلم', 'مقص', 'مسمار', 'سلم', 'فرشاة', 'مكنسة', 'سكين', 'ملعقة', 'مثقاب'],
        en: ['key', 'hammer', 'saw', 'ruler', 'pen', 'scissors', 'nail', 'ladder', 'brush', 'broom', 'knife', 'spoon', 'wrench', 'drill']
      }
    },
    {
      key: 'color', ar: 'ألوان', en: 'Colours',
      w: {
        ar: ['أحمر', 'أزرق', 'أخضر', 'أصفر', 'أسود', 'أبيض', 'برتقالي', 'بنفسجي', 'وردي', 'بني', 'رمادي', 'ذهبي', 'فضي', 'سماوي'],
        en: ['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'pink', 'brown', 'grey', 'gold', 'silver', 'orange', 'violet']
      }
    },
    {
      key: 'nature', ar: 'طبيعة', en: 'Nature',
      w: {
        ar: ['شمس', 'قمر', 'نجم', 'بحر', 'جبل', 'نهر', 'شجرة', 'زهرة', 'مطر', 'ثلج', 'سحاب', 'صحراء', 'غابة', 'بركان'],
        en: ['sun', 'moon', 'star', 'sea', 'mountain', 'river', 'tree', 'flower', 'rain', 'snow', 'cloud', 'desert', 'forest', 'volcano']
      }
    }
  ];

  /* Arabic letters that Arabic players treat as one letter when guessing */
  var AR_MAP = {
    '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0671': '\u0627',
    '\u0649': '\u064A', '\u0629': '\u0647', '\u0624': '\u0648', '\u0626': '\u064A'
  };
  var AR_LETTERS = ['ا', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي'];
  var EN_LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
    'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z'];

  function norm(ch) {
    return AR_MAP[ch] || ch;
  }
  function normWord(w) {
    var out = '', i;
    for (i = 0; i < w.length; i++) { out += norm(w.charAt(i)); }
    return out;
  }
  function letters(lang) {
    return lang === 'ar' ? AR_LETTERS.slice() : EN_LETTERS.slice();
  }
  function catName(cat, lang) {
    return lang === 'ar' ? cat.ar : cat.en;
  }
  /* one random word, with the category that owns it */
  function pick(lang, minLen, maxLen) {
    var pool = [], i, j, k, list, w;
    for (i = 0; i < CATS.length; i++) {
      list = CATS[i].w[lang];
      for (j = 0; j < list.length; j++) {
        w = list[j];
        if (w.length >= (minLen || 0) && w.length <= (maxLen || 99)) { pool.push({ word: w, cat: CATS[i] }); }
      }
    }
    if (!pool.length) { return null; }
    return pool[Math.floor(Math.random() * pool.length)];
  }
  /* every word of one category, for the grid games */
  function byCat(catKey, lang) {
    var i;
    for (i = 0; i < CATS.length; i++) {
      if (CATS[i].key === catKey) { return CATS[i].w[lang].slice(); }
    }
    return [];
  }
  return {
    cats: CATS, letters: letters, norm: norm, normWord: normWord,
    catName: catName, pick: pick, byCat: byCat
  };
})();
