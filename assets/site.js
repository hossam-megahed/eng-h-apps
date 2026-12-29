/* Stein Apps - site behaviour: language, theme, data rendering, PWA */
(function () {
  "use strict";

  var LS_LANG = "eng-h-lang";
  var LS_THEME = "eng-h-theme";
  var SS_SPLASH = "eng-h-splash";
  var state = { lang: "ar", theme: "dark", data: null, filter: { q: "", cat: "" } };

  var UI = {
    ar: {
      apps: "تطبيقات", releases: "إصدارات", categories: "أقسام", languages: "لغات",
      download: "تحميل", details: "التفاصيل", share: "مشاركة", copied: "تم نسخ الرابط",
      version: "الإصدار", size: "الحجم", updated: "آخر تحديث", released: "تاريخ الإصدار",
      category: "القسم", os: "نظام التشغيل", requirements: "المتطلبات", fileName: "اسم الملف",
      checksum: "بصمة SHA-256", bytes: "بايت", noResults: "ما في تطبيقات مطابقة. جرّب كلمة تانية.",
      loadError: "ما قدرنا نحمّل قائمة التطبيقات. حدّث الصفحة وحاول مرة تانية.",
      notFound: "ما لقينا هالتطبيق.", all: "الكل", whatsNew: "ما الجديد", features: "المزايا",
      history: "سجل الإصدارات", install: "طريقة التثبيت", about: "عن التطبيق", privacy: "سياسة الخصوصية",
      screenshots: "صور من التطبيق", downloads: "تنزيل", visits: "زيارة", beta: "نسخة تجريبية", browse: "تصفّح كل التطبيقات", latest: "أحدث الإصدارات", featured: "تطبيق مميّز",
      web: "جرّب على الويب",
      appCount: function (n) { return n === 1 ? "تطبيق واحد" : n === 2 ? "تطبيقان" : (n >= 3 && n <= 10 ? n + " تطبيقات" : n + " تطبيقًا"); },
      counts: { apps: ["تطبيق", "تطبيق واحد", "تطبيقان", "تطبيقات", "تطبيقاً"], releases: ["إصدار", "إصدار واحد", "إصداران", "إصدارات", "إصداراً"], categories: ["قسم", "قسم واحد", "قسمان", "أقسام", "قسماً"], languages: ["لغة", "لغة واحدة", "لغتان", "لغات", "لغة"] }
    },
    en: {
      apps: "Apps", releases: "Releases", categories: "Categories", languages: "Languages",
      download: "Download", details: "Details", share: "Share", copied: "Link copied",
      version: "Version", size: "Size", updated: "Last updated", released: "Released",
      category: "Category", os: "Supported OS", requirements: "Requirements", fileName: "File name",
      checksum: "SHA-256", bytes: "bytes", noResults: "No matching apps. Try another word.",
      loadError: "Could not load the app list. Refresh and try again.",
      notFound: "App not found.", all: "All", whatsNew: "What's new", features: "Features",
      history: "Version history", install: "How to install", about: "About this app", privacy: "Privacy policy",
      screenshots: "Screenshots", downloads: "downloads", visits: "visits", beta: "Beta", browse: "Browse all apps", latest: "Latest releases", featured: "Featured app",
      web: "Try on the web",
      appCount: function (n) { return n === 1 ? "1 app" : n + " apps"; },
      counts: { apps: ["App", "App", "Apps", "Apps", "Apps"], releases: ["Release", "Release", "Releases", "Releases", "Releases"], categories: ["Category", "Category", "Categories", "Categories", "Categories"], languages: ["Language", "Language", "Languages", "Languages", "Languages"] }
    }
  };

  function t(key) { return UI[state.lang][key]; }
  function txt(el, value) { if (el) el.textContent = value; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function attr(sel, name, value) { var n = document.querySelector(sel); if (n) n.setAttribute(name, value); }

  function detectLang() {
    try { var saved = localStorage.getItem(LS_LANG); if (saved === "ar" || saved === "en") return saved; } catch (e) {}
    var nav = (navigator.language || navigator.userLanguage || "ar").toLowerCase();
    return nav.indexOf("ar") === 0 ? "ar" : "en";
  }
  function detectTheme() {
    try { var saved = localStorage.getItem(LS_THEME); if (saved === "dark" || saved === "light") return saved; } catch (e) {}
    try { if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) return "light"; } catch (e) {}
    return "dark";
  }

  function fmtBytes(n) {
    if (typeof n !== "number") return "";
    return n.toLocaleString("en-US") + " " + t("bytes");
  }
  function fmtSize(n) {
    if (typeof n !== "number") return "";
    var kb = n / 1024;
    if (state.lang === "ar") {
      if (n < 1024) return n + " بايت";
      return kb >= 1024 ? (kb / 1024).toFixed(1) + " ميجابايت" : Math.round(kb) + " كيلوبايت";
    }
    if (n < 1024) return n + " bytes";
    return kb >= 1024 ? (kb / 1024).toFixed(1) + " MB" : Math.round(kb) + " KB";
  }
  function fmtDate(iso) {
    if (!iso) return "";
    var p = String(iso).split("-");
    if (p.length !== 3) return iso;
    if (state.lang === "ar") return Number(p[2]) + "/" + Number(p[1]) + "/" + p[0];
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return months[Number(p[1]) - 1] + " " + Number(p[2]) + ", " + p[0];
  }
  function loc(obj) { return obj ? (obj[state.lang] || obj.en || obj.ar || "") : ""; }

  /* ---------------- theme + language ---------------- */
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#F4F8FD" : "#061525");
    var btn = document.getElementById("themeToggle");
    if (btn) {
      btn.setAttribute("aria-label", theme === "dark" ? (state.lang === "ar" ? "الوضع النهاري" : "Switch to light mode") : (state.lang === "ar" ? "الوضع الليلي" : "Switch to dark mode"));
      btn.setAttribute("title", btn.getAttribute("aria-label"));
    }
    try { localStorage.setItem(LS_THEME, theme); } catch (e) {}
  }
  function toggleTheme() { applyTheme(state.theme === "dark" ? "light" : "dark"); }

  function applyLang(lang, remember) {
    state.lang = lang;
    var html = document.documentElement;
    html.setAttribute("lang", lang);
    html.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    html.setAttribute("data-lang", lang);
    if (remember) { try { localStorage.setItem(LS_LANG, lang); } catch (e) {} }

    Array.prototype.forEach.call(document.querySelectorAll("[data-ar][data-en]"), function (node) {
      var v = node.getAttribute("data-" + lang);
      if (v != null) node.textContent = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-ar-label][data-en-label]"), function (node) {
      var v = node.getAttribute("data-" + lang + "-label");
      if (v != null) node.setAttribute("aria-label", v);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-ar-alt][data-en-alt]"), function (node) {
      var a = node.getAttribute("data-" + lang + "-alt");
      if (a != null) node.setAttribute("alt", a);
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-ar-placeholder][data-en-placeholder]"), function (node) {
      var v = node.getAttribute("data-" + lang + "-placeholder");
      if (v != null) node.setAttribute("placeholder", v);
    });
    var body = document.body;
    var title = body.getAttribute("data-title-" + lang);
    if (title) document.title = title;
    var desc = body.getAttribute("data-desc-" + lang);
    if (desc) { attr('meta[name="description"]', "content", desc); attr('meta[property="og:description"]', "content", desc); }
    var ogt = body.getAttribute("data-title-" + lang);
    if (ogt) attr('meta[property="og:title"]', "content", ogt);

    Array.prototype.forEach.call(document.querySelectorAll(".lang-switch button"), function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-set-lang") === lang ? "true" : "false");
    });
    applyTheme(state.theme);
    render();
  }

  /* ---------------- data ---------------- */
  /* Base URL of the site root, so pages served from a sub-directory
     (for example /rio-ai/) resolve apps.json and image paths correctly. */
  var DATA_BASE = (function () {
    var s = document.currentScript, list = document.getElementsByTagName("script"), i;
    if (!s || !s.src) {
      for (i = list.length - 1; i >= 0; i--) { if (/site\.js/.test(list[i].src)) { s = list[i]; break; } }
    }
    try { return s && s.src ? new URL("../", s.src).href : new URL("./", location.href).href; }
    catch (e) { return new URL("./", location.href).href; }
  })();
  function asset(p) {
    try { return new URL(p, DATA_BASE).href; } catch (e) { return p; }
  }
  function loadData() {
    if (state.data) return Promise.resolve(state.data);
    return fetch(asset("apps.json"), { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (json) { state.data = json; return json; })
      .catch(function (err) { state.error = err; return null; });
  }
  function categories() { return (state.data && state.data.categories) || []; }
  function apps() { return (state.data && state.data.apps) || []; }
  function catName(id) {
    var c = categories().filter(function (x) { return x.id === id; })[0];
    return c ? loc(c) : id;
  }
  function totalReleases() {
    return apps().reduce(function (n, a) { return n + ((a.history && a.history.length) || 0) + 1; }, 0);
  }
  function usedCategories() {
    var ids = {};
    apps().forEach(function (a) { (a.categories || []).forEach(function (c) { ids[c] = true; }); });
    return categories().filter(function (c) { return ids[c.id]; });
  }
  function sortedApps() {
    return apps().slice().sort(function (a, b) { return String(b.updated || "").localeCompare(String(a.updated || "")); });
  }

  /* ---------------- cards ---------------- */
  function appCard(app, featured) {
    var card = el("article", "app-card" + (featured ? " featured" : ""));
    var top = el("div", "top");
    var logo = el("img", "logo");
    logo.src = asset(app.logo || "assets/stein-viewer-logo-62ff32da.png");
    logo.alt = loc(app.name) + " logo";
    logo.loading = "lazy";
    logo.width = featured ? 96 : 58; logo.height = featured ? 96 : 58;
    var head = el("div", "head");
    head.appendChild(el("h3", null, loc(app.name)));
    if (app.tagline) head.appendChild(el("p", "tag", loc(app.tagline)));
    top.appendChild(logo); top.appendChild(head);
    card.appendChild(top);

    var desc = el("p", "desc", loc(app.shortDesc));
    card.appendChild(desc);

    var meta = el("p", "meta");
    if (app.beta) meta.appendChild(el("span", "pill pill-beta", t("beta")));
    if (app.version) meta.appendChild(el("span", "pill", t("version") + " " + app.version));
    if (app.size) meta.appendChild(el("span", "pill", fmtSize(app.size)));
    if (app.updated) meta.appendChild(el("span", "pill", t("updated") + " " + fmtDate(app.updated)));
    (app.categories || []).slice(0, 2).forEach(function (c) { meta.appendChild(el("span", "pill", catName(c))); });
    card.appendChild(meta);

    var foot = el("div", "foot");
    if (dlHref(app)) {
      var dl = el("a", "btn btn-primary btn-sm");
      dl.href = dlHref(app);
      if (app.fileName) dl.setAttribute("download", app.fileName);
      dl.appendChild(el("span", null, t("download")));
      dl.appendChild(svgIcon("download"));
      foot.appendChild(dl);
    }
    if (webHref(app)) {
      var web = el("a", "btn btn-ghost btn-sm");
      web.href = webHref(app);
      web.target = "_blank";
      web.rel = "noopener";
      web.appendChild(el("span", null, t("web")));
      web.appendChild(svgIcon("globe"));
      foot.appendChild(web);
    }
    foot.appendChild(dlCount(app));
    var more = el("a", "btn btn-ghost btn-sm", t("details"));
    more.href = "app.html?id=" + encodeURIComponent(app.id);
    foot.appendChild(more);
    card.appendChild(foot);
    return card;
  }

  function svgIcon(name) {
    var paths = {
      download: '<path d="M12 3v12m0 0l4-4m-4 4l-4-4M5 21h14"/>',
      share: '<path d="M8.7 10.7l6.6-3.4M8.7 13.3l6.6 3.4"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 3 2.6 15 0 18M12 3c-2.6 3-2.6 15 0 18"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'
    };
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = paths[name] || "";
    return svg;
  }

  /* ---------------- renderers ---------------- */
  function render() {
    var page = document.body.getAttribute("data-page");
    if (!page) return;
    if (!state.data) {
      if (state.error) {
        var target = document.getElementById("loadError");
        if (target) { target.hidden = false; txt(target, t("loadError")); }
      }
      return;
    }
    syncHeaderDownload();
    if (page === "home") renderHome();
    if (page === "apps") renderAppsPage();
    if (page === "developer") renderDeveloper();
    if (page === "app") renderAppPage();
  }

  function countLabel(n, kind) {
    var forms = UI[state.lang].counts[kind];
    var idx = n === 1 ? 1 : n === 2 ? 2 : (n >= 3 && n <= 10) ? 3 : 4;
    return forms[idx];
  }

  function renderStats() {
    var box = document.getElementById("stats");
    if (!box) return;
    box.textContent = "";
    var items = [
      [apps().length, countLabel(apps().length, "apps")],
      [totalReleases(), countLabel(totalReleases(), "releases")],
      [usedCategories().length, countLabel(usedCategories().length, "categories")],
      [2, countLabel(2, "languages")]
    ];
    items.forEach(function (pair) {
      var s = el("div", "stat");
      s.appendChild(el("b", null, pair[0].toLocaleString("en-US")));
      s.appendChild(el("span", null, pair[1]));
      box.appendChild(s);
    });
    if (live.downloads != null) {
      var d = el("div", "stat");
      d.appendChild(el("b", null, fmtNum(live.downloads)));
      d.appendChild(el("span", null, liveLabel("downloads", live.downloads)));
      box.appendChild(d);
    }
    if (live.visits != null) {
      var v = el("div", "stat");
      v.appendChild(el("b", null, fmtNum(live.visits)));
      v.appendChild(el("span", null, liveLabel("visits", live.visits)));
      box.appendChild(v);
    }
  }

  // ---- live numbers: real only, hidden when they cannot be read ----
  var RELEASES_API = "https://api.github.com/repos/hossam-megahed/eng-h-apps/releases?per_page=100";
  var VISITS_API = "https://abacus.jasoncameron.dev/";
  var VISITS_KEY = "enghapps/site-visits";
  var SS_DL = "eng-h-dlstats";
  var SS_VISIT = "eng-h-visited";
  var live = { downloads: null, perApp: {}, visits: null };

  function dlHref(app) { return app.downloadUrl || app.file; }

  /* optional browser build of the app */
  function webHref(app) { return app.webUrl || ""; }

  function fmtNum(n) { try { return n.toLocaleString("en-US"); } catch (e) { return String(n); } }

  function liveLabel(key, n) {
    if (state.lang === "en" && n === 1) return key === "visits" ? "visit" : "download";
    return t(key);
  }

  function perAppCount(app) {
    var prefix = app.releasePrefix;
    if (!prefix || !live.perApp) return null;
    var total = 0, seen = false;
    Object.keys(live.perApp).forEach(function (name) {
      if (name.indexOf(prefix) === 0) { total += live.perApp[name]; seen = true; }
    });
    return (seen && total > 0) ? total : null; /* a real zero stays hidden, same as no data */
  }

  function dlCount(app) {
    var span = el("span", "dl-count");
    span.setAttribute("data-dl-app", app.id);
    var n = perAppCount(app);
    if (n == null) { span.hidden = true; }
    else { span.textContent = fmtNum(n) + " " + liveLabel("downloads", n); }
    return span;
  }

  function refreshCounts() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-dl-app]"), function (span) {
      var app = apps().filter(function (a) { return a.id === span.getAttribute("data-dl-app"); })[0];
      if (!app) return;
      var n = perAppCount(app);
      if (n == null) { span.hidden = true; span.textContent = ""; }
      else { span.hidden = false; span.textContent = fmtNum(n) + " " + liveLabel("downloads", n); }
    });
  }

  function loadDownloadCounts(done) {
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(SS_DL) || "null"); } catch (e) { cached = null; }
    if (cached && cached.at && (Date.now() - cached.at) < 600000 && cached.perApp) {
      live.downloads = cached.total; live.perApp = cached.perApp; done(); return;
    }
    fetch(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (list) {
        if (!Array.isArray(list)) throw new Error("shape");
        var perApp = {}, total = 0;
        list.forEach(function (rel) {
          (rel.assets || []).forEach(function (a) {
            perApp[a.name] = (perApp[a.name] || 0) + (a.download_count || 0);
            total += (a.download_count || 0);
          });
        });
        live.downloads = total; live.perApp = perApp;
        try { sessionStorage.setItem(SS_DL, JSON.stringify({ at: Date.now(), total: total, perApp: perApp })); } catch (e) {}
        done();
      })
      .catch(function () { /* stay hidden, never print a fake number */ });
  }

  function loadVisits(done) {
    var seen = false;
    try { seen = sessionStorage.getItem(SS_VISIT) === "1"; } catch (e) { seen = false; }
    fetch(VISITS_API + (seen ? "get/" : "hit/") + VISITS_KEY)
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (d) {
        if (!d || typeof d.value !== "number") throw new Error("shape");
        live.visits = d.value;
        try { sessionStorage.setItem(SS_VISIT, "1"); } catch (e) {}
        done();
      })
      .catch(function () { /* stay hidden */ });
  }

  function initLiveStats() {
    var onChange = function () {
      if (document.body.getAttribute("data-page") === "home") renderStats();
      refreshCounts();
    };
    loadDownloadCounts(onChange);
    loadVisits(onChange);
  }

  function renderChips(container, current, onPick) {
    if (!container) return;
    container.textContent = "";
    var all = el("button", "chip", t("all"));
    all.type = "button";
    all.setAttribute("aria-pressed", current ? "false" : "true");
    all.addEventListener("click", function () { onPick(""); });
    container.appendChild(all);
    usedCategories().forEach(function (c) {
      var b = el("button", "chip", loc(c));
      b.type = "button";
      b.setAttribute("aria-pressed", current === c.id ? "true" : "false");
      b.addEventListener("click", function () { onPick(c.id); });
      container.appendChild(b);
    });
  }

  function filteredApps() {
    var q = (state.filter.q || "").trim().toLowerCase();
    var cat = state.filter.cat || "";
    return sortedApps().filter(function (a) {
      if (cat && (a.categories || []).indexOf(cat) === -1) return false;
      if (!q) return true;
      var hay = [loc(a.name), loc(a.shortDesc), loc(a.tagline), a.version || ""].join(" ").toLowerCase();
      (a.categories || []).forEach(function (c) { hay += " " + catName(c).toLowerCase(); });
      return hay.indexOf(q) !== -1;
    });
  }

  function renderGrid(container, list, featuredFirst) {
    if (!container) return;
    container.textContent = "";
    if (!list.length) {
      container.appendChild(el("p", "empty-state", t("noResults")));
      return;
    }
    list.forEach(function (a, i) {
      var card = appCard(a, featuredFirst && i === 0);
      card.classList.add("enter");
      card.style.animationDelay = Math.min(i, 8) * 45 + "ms";
      container.appendChild(card);
    });
  }

  function renderHome() {
    renderStats();
    var featuredBox = document.getElementById("featured");
    if (featuredBox) {
      featuredBox.textContent = "";
      var feat = apps().filter(function (a) { return a.featured; })[0] || sortedApps()[0];
      if (feat) featuredBox.appendChild(appCard(feat, true));
    }
    var latest = document.getElementById("latest");
    if (latest) renderGrid(latest, sortedApps().slice(0, 3), false);
    var grid = document.getElementById("homeGrid");
    if (grid) renderGrid(grid, filteredApps(), false);
    var chips = document.getElementById("homeChips");
    if (chips) {
      renderChips(chips, state.filter.cat, function (id) {
        state.filter.cat = id;
        renderHome();
      });
    }
    var input = document.getElementById("homeSearch");
    if (input && input.value !== state.filter.q) input.value = state.filter.q;
    renderNews();
  }

  function renderNews() {
    var box = document.getElementById("news");
    if (!box) return;
    var items = (state.data && state.data.news) || [];
    box.textContent = "";
    items.forEach(function (n) {
      var li = el("li");
      var time = el("time", null, fmtDate(n.date));
      time.setAttribute("datetime", n.date);
      li.appendChild(time);
      li.appendChild(el("p", null, loc(n)));
      box.appendChild(li);
    });
  }

  function renderAppsPage() {
    var grid = document.getElementById("appsGrid");
    if (grid) renderGrid(grid, filteredApps(), false);
    var chips = document.getElementById("appsChips");
    if (chips) renderChips(chips, state.filter.cat, function (id) { state.filter.cat = id; renderAppsPage(); });
    var input = document.getElementById("appsSearch");
    if (input && input.value !== state.filter.q) input.value = state.filter.q;
    var count = document.getElementById("appsCount");
    if (count) count.textContent = t("appCount")(filteredApps().length);
  }

  function syncHeaderDownload() {
    var link = document.querySelector(".header-dl");
    if (!link) return;
    var app = apps().filter(function (a) { return a.featured; })[0] || apps()[0];
    if (!app) return;
    link.href = dlHref(app);
    if (app.fileName) link.setAttribute("download", app.fileName);
    var label = (state.lang === "ar" ? "تحميل " : "Download ") + loc(app.name) + (app.version ? " " + app.version : "");
    link.setAttribute("aria-label", label);
    link.setAttribute("data-ar-label", label);
    link.setAttribute("data-en-label", label);
    var span = link.querySelector(".dl-text span");
    if (span) span.textContent = state.lang === "ar" ? "تحميل" : "Download";
  }

  function renderDeveloper() {
    var grid = document.getElementById("devApps");
    if (!grid) return;
    grid.textContent = "";
    sortedApps().forEach(function (a) { grid.appendChild(appCard(a)); });
  }

  function specRow(list, label, value, extra) {
    var li = el("li");
    li.appendChild(el("b", null, label));
    var span = el("span", null, value);
    if (extra) span.title = extra;
    li.appendChild(span);
    list.appendChild(li);
  }

  function renderAppPage() {
    var id = new URLSearchParams(location.search).get("id") || document.body.getAttribute("data-app-id");
    var app = apps().filter(function (a) { return a.id === id; })[0];
    var root = document.getElementById("appRoot");
    if (!root) return;
    if (!app) {
      location.replace("apps.html");
      return;
    }
    document.title = loc(app.name) + " · Stein Apps";
    attr('meta[name="description"]', "content", loc(app.shortDesc));
    attr('meta[property="og:title"]', "content", loc(app.name) + " · Stein Apps");
    attr('meta[property="og:description"]', "content", loc(app.shortDesc));

    root.textContent = "";
    var hero = el("div", "app-hero");
    var logo = el("img", "logo");
    logo.src = asset(app.logo); logo.alt = loc(app.name) + " logo"; logo.width = 112; logo.height = 112;
    var head = el("div");
    head.appendChild(el("h1", null, loc(app.name)));
    if (app.tagline) head.appendChild(el("p", "tagline", loc(app.tagline)));
    var facts = el("div", "facts");
    if (app.beta) facts.appendChild(el("span", "pill pill-beta", t("beta")));
    if (app.version) facts.appendChild(el("span", "pill", t("version") + " " + app.version));
    if (app.size) facts.appendChild(el("span", "pill", fmtSize(app.size)));
    if (app.updated) facts.appendChild(el("span", "pill", t("updated") + " " + fmtDate(app.updated)));
    (app.categories || []).forEach(function (c) { facts.appendChild(el("span", "pill", catName(c))); });
    head.appendChild(facts);
    var cta = el("div", "hero-cta");
    cta.style.marginTop = "16px";
    if (dlHref(app)) {
      var dl = el("a", "btn btn-primary");
      dl.href = dlHref(app);
      if (app.fileName) dl.setAttribute("download", app.fileName);
      dl.appendChild(el("span", null, t("download") + (app.size ? " · " + fmtSize(app.size) : "")));
      dl.appendChild(svgIcon("download"));
      cta.appendChild(dl);
    }
    if (webHref(app)) {
      var webLink = el("a", "btn btn-ghost");
      webLink.href = webHref(app);
      webLink.target = "_blank";
      webLink.rel = "noopener";
      webLink.appendChild(el("span", null, t("web")));
      webLink.appendChild(svgIcon("globe"));
      cta.appendChild(webLink);
    }
    cta.appendChild(dlCount(app));
    var share = el("button", "btn btn-ghost", t("share"));
    share.type = "button";
    share.appendChild(svgIcon("share"));
    share.addEventListener("click", function () { doShare(app); });
    cta.appendChild(share);
    head.appendChild(cta);
    hero.appendChild(logo); hero.appendChild(head);
    root.appendChild(hero);

    var grid = el("div", "detail-grid");
    var main = el("div");
    var about = el("section", "panel");
    about.appendChild(el("h2", null, t("about")));
    var longDesc = loc(app.longDesc);
    String(longDesc).split("\n\n").forEach(function (p) { about.appendChild(el("p", null, p)); });
    main.appendChild(about);

    var featList = app.features ? (app.features[state.lang] || app.features.en || app.features.ar || []) : [];
    if (featList.length) {
      var featBox = el("section", "panel");
      featBox.style.marginTop = "16px";
      featBox.appendChild(el("h2", null, t("features")));
      var ul = el("ul");
      featList.forEach(function (f) { ul.appendChild(el("li", null, f)); });
      featBox.appendChild(ul);
      main.appendChild(featBox);
    }
    var wnList = app.whatsNew ? (app.whatsNew[state.lang] || app.whatsNew.en || app.whatsNew.ar || []) : [];
    if (wnList.length) {
      var wn = el("section", "panel");
      wn.style.marginTop = "16px";
      wn.appendChild(el("h2", null, t("whatsNew") + " · " + app.version));
      var ul2 = el("ul");
      wnList.forEach(function (f) { ul2.appendChild(el("li", null, f)); });
      wn.appendChild(ul2);
      main.appendChild(wn);
    }
    if (app.history && app.history.length) {
      var hist = el("section", "panel");
      hist.style.marginTop = "16px";
      hist.appendChild(el("h2", null, t("history")));
      app.history.forEach(function (h) {
        var row = el("div");
        row.style.padding = "10px 0";
        row.style.borderTop = "1px solid var(--line)";
        var title = el("strong", null, h.version + " · " + fmtDate(h.date));
        row.appendChild(title);
        var hNotes = h.notes ? (h.notes[state.lang] || h.notes.en || h.notes.ar || null) : null;
        if (hNotes && hNotes.length) {
          var ul3 = el("ul");
          hNotes.forEach(function (n) { ul3.appendChild(el("li", null, n)); });
          row.appendChild(ul3);
        } else if (h.size || h.sha256) {
          var hMeta = el("p", null, [h.size ? fmtSize(h.size) : "", h.file ? String(h.file).split("/").pop() : ""].filter(Boolean).join(" · "));
          hMeta.style.margin = "4px 0 0"; hMeta.style.color = "var(--muted)"; hMeta.style.fontSize = ".85rem";
          if (h.sha256) hMeta.title = h.sha256;
          row.appendChild(hMeta);
        }
        hist.appendChild(row);
      });
      main.appendChild(hist);
    }
    grid.appendChild(main);

    var side = el("aside");
    var specs = el("section", "panel");
    specs.appendChild(el("h2", null, t("details")));
    var list = el("ul", "spec");
    specRow(list, t("version"), app.version || "-");
    specRow(list, t("released"), fmtDate(app.released));
    specRow(list, t("updated"), fmtDate(app.updated));
    specRow(list, t("size"), fmtSize(app.size), fmtBytes(app.size));
    specRow(list, t("os"), loc(app.os));
    specRow(list, t("category"), (app.categories || []).map(catName).join(" · "));
    specRow(list, t("fileName"), app.fileName || "-");
    if (app.sha256) specRow(list, t("checksum"), app.sha256.slice(0, 16) + "…", app.sha256);
    specs.appendChild(list);
    side.appendChild(specs);

    var reqList = app.requirements ? (app.requirements[state.lang] || app.requirements.en || app.requirements.ar || []) : [];
    if (reqList.length) {
      var req = el("section", "panel");
      req.style.marginTop = "16px";
      req.appendChild(el("h2", null, t("requirements")));
      var ul4 = el("ul");
      reqList.forEach(function (r) { ul4.appendChild(el("li", null, r)); });
      req.appendChild(ul4);
      side.appendChild(req);
    }

    var instList = app.install ? (app.install[state.lang] || app.install.en || app.install.ar || []) : [];
    if (instList.length) {
      var inst = el("section", "panel");
      inst.style.marginTop = "16px";
      inst.appendChild(el("h2", null, t("install")));
      var steps = el("ol", "steps");
      instList.forEach(function (st) { steps.appendChild(el("li", null, st)); });
      inst.appendChild(steps);
      var priv = el("a", "btn btn-ghost btn-sm", t("privacy"));
      priv.href = "privacy.html";
      priv.style.marginTop = "14px";
      inst.appendChild(priv);
      side.appendChild(inst);
    }
    grid.appendChild(side);
    root.appendChild(grid);

    var devHref = state.lang === "ar" ? "developer.html" : "developer-en.html";
    var dev = el("section", "panel");
    dev.style.marginTop = "20px";
    var dh3 = el("h3");
    dh3.style.margin = "0 0 6px";
    var dname = el("a", null, state.lang === "ar" ? "طوّره المهندس حسام مجاهد" : "Developed by Eng. Hossam Megahed");
    dname.href = devHref; dname.style.color = "inherit";
    dh3.appendChild(dname);
    dev.appendChild(dh3);
    var drole = el("p", "role", state.lang === "ar" ? "مؤسس Stein Apps ومطوّر تطبيقاتها" : "Founder of Stein Apps and developer of its apps");
    drole.style.color = "var(--muted)"; drole.style.margin = "0 0 12px"; drole.style.fontSize = ".9rem";
    dev.appendChild(drole);
    var dlink = el("a", "btn btn-ghost btn-sm", state.lang === "ar" ? "الملف الكامل للمطوّر" : "Full developer profile");
    dlink.href = devHref;
    dev.appendChild(dlink);
    root.appendChild(dev);

    if (Array.isArray(app.screenshots) && app.screenshots.length) {
      var shots = el("section", "section");
      var h = el("div", "section-head");
      h.appendChild(el("h2", null, t("screenshots")));
      shots.appendChild(h);
      var box = el("div", "shots");
      app.screenshots.forEach(function (s) {
        var fig = el("figure");
        var im = el("img");
        im.src = asset(s.src || s);
        var cap = s.cap ? loc(s.cap) : "";
        im.alt = loc(app.name) + (cap ? " — " + cap : " screenshot");
        im.loading = "lazy";
        im.width = 232;
        fig.appendChild(im);
        if (cap) fig.appendChild(el("figcaption", null, cap));
        box.appendChild(fig);
      });
      shots.appendChild(box);
      root.appendChild(shots);
    }
  }

  function doShare(app) {
    var url = location.href;
    var data = { title: loc(app.name) + " · Stein Apps", text: loc(app.shortDesc), url: url };
    if (navigator.share) {
      navigator.share(data).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast(t("copied")); }, function () {});
    }
  }
  function toast(msg) {
    var host = document.getElementById("toast");
    if (!host) return;
    host.textContent = "";
    var box = el("div", null, msg);
    host.appendChild(box);
    requestAnimationFrame(function () { box.classList.add("on"); });
    setTimeout(function () { box.classList.remove("on"); }, 2200);
  }

  /* ---------------- boot ---------------- */
  /* ---------------- light scroll reveal (once, transform + opacity only) ---------------- */
  function initReveal() {
    try {
      if (!("IntersectionObserver" in window)) return;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      var els = Array.prototype.slice.call(document.querySelectorAll(
        ".section, .stats, .slogan-band, .founder-band, .app-hero, .detail-grid, .two-col > .panel, .foot-grid > div"));
      if (!els.length) return;
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) { entries[i].target.classList.add("in"); io.unobserve(entries[i].target); }
        }
      }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
      els.forEach(function (el, i) {
        el.classList.add("rv");
        el.style.transitionDelay = (Math.min(i, 3) * 60) + "ms";
        io.observe(el);
      });
      // Failsafe: if the observer misses elements that are already on screen, show them anyway.
      setTimeout(function () {
        els.forEach(function (el) {
          if (el.classList.contains("in")) return;
          var r = el.getBoundingClientRect();
          if (r.top < window.innerHeight * 0.94 && r.bottom > 0) el.classList.add("in");
        });
      }, 1200);
    } catch (e) {}
  }

  function boot() {
    var lockLang = document.body.getAttribute("data-lock-lang");
    state.lang = (lockLang === "ar" || lockLang === "en") ? lockLang : detectLang();
    state.theme = detectTheme();
    document.documentElement.setAttribute("data-theme", state.theme);

    var toggle = document.getElementById("themeToggle");
    if (toggle) toggle.addEventListener("click", toggleTheme);
    Array.prototype.forEach.call(document.querySelectorAll("[data-set-lang]"), function (b) {
      b.addEventListener("click", function () {
        var want = b.getAttribute("data-set-lang");
        var alt = document.body.getAttribute("data-alt-href");
        if (alt && want !== state.lang) { try { localStorage.setItem(LS_LANG, want); } catch (e) {} location.href = alt; return; }
        applyLang(want, true);
      });
    });
    var menu = document.getElementById("menuBtn");
    var nav = document.getElementById("primaryNav");
    if (menu && nav) {
      menu.addEventListener("click", function () {
        var open = nav.classList.toggle("open");
        menu.setAttribute("aria-expanded", open ? "true" : "false");
      });
    }

    var params = new URLSearchParams(location.search);
    if (params.get("q")) state.filter.q = params.get("q");
    if (params.get("cat")) state.filter.cat = params.get("cat");

    ["homeSearch", "appsSearch"].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", function () {
        state.filter.q = input.value;
        if (document.body.getAttribute("data-page") === "home") renderHome(); else renderAppsPage();
      });
    });

    applyLang(state.lang, false);
    loadData().then(function () { render(); });
    initLiveStats();

    initReveal();

    var year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());

    var splash = document.getElementById("splash");
    if (splash) {
      var seen = false;
      try { seen = sessionStorage.getItem(SS_SPLASH) === "1"; } catch (e) {}
      if (seen) { splash.parentNode.removeChild(splash); }
      else {
        try { sessionStorage.setItem(SS_SPLASH, "1"); } catch (e) {}
        var hide = function () { splash.classList.add("hide"); setTimeout(function () { if (splash.parentNode) splash.parentNode.removeChild(splash); }, 600); };
        setTimeout(hide, 1100);
        splash.addEventListener("click", hide);
      }
    }

    if ("serviceWorker" in navigator && location.protocol === "https:") {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register(asset("sw.js"), { scope: DATA_BASE }).catch(function () {});
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
