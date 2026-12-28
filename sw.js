/* Stein Apps service worker: fresh HTML when online, offline shell as a fallback */
const CACHE = "eng-h-apps-v85";
const SHELL = [
  "./", "./index.html", "./apps.html", "./app.html", "./story.html", "./founder.html", "./developer.html", "./developer-en.html",
  "./ai.html", "./support.html", "./contact.html", "./privacy.html", "./terms.html",
  "./404.html", "./apps.json", "./manifest.webmanifest", "./assets/site.css", "./assets/site.js",
  "./assets/founder.jpg", "./assets/developer.jpg", "./assets/stein-viewer-logo-62ff32da.png", "./assets/stein-flash-logo-85aad1d0.png", "./assets/stein-weather-logo-0ac2d7b8.png", "./assets/stein-apps-icon-192-v5-b2f5abbe.png", "./assets/toha-logo-v2.png", "./assets/stein-badge.png",
  "./assets/icon-192-v6-6c3632ba.png", "./assets/icon-512-v6-096fe01c.png", "./assets/mark-96-v6-e5caba15.png", "./assets/mark-192-v6-1c6e06ff.png", "./assets/favicon-v6-9833957a.svg", "./assets/brand-540-v5-6e94d253.webp", "./assets/og-v4.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(new Request(url, { cache: "reload" })).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

/* On a new version: drop every older cache, take over the open tabs, then reload
   them once so a phone sitting on a stale shell lands on the new page. */
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () {
      return self.clients.claim();
    }).then(function () {
      return self.clients.matchAll({ type: "window" }).then(function (list) {
        return Promise.all(list.map(function (client) {
          try { return client.navigate(client.url); } catch (e) { return null; }
        }));
      });
    })
  );
});

function networkFirst(request, fallback) {
  /* no-cache: revalidate with the server so a stale copy never wins while online */
  return fetch(request, { cache: "no-cache" }).then(function (response) {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
    }
    return response;
  }).catch(function () {
    return caches.match(request, { ignoreSearch: true }).then(function (hit) {
      return hit || (fallback ? caches.match(fallback, { ignoreSearch: true }) : undefined);
    });
  });
}

self.addEventListener("fetch", function (event) {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate" || url.pathname.endsWith(".html") || url.pathname.endsWith("/")) {
    event.respondWith(networkFirst(request, "./index.html"));
    return;
  }
  if (url.pathname.endsWith("/apps.json") || url.pathname.endsWith("/manifest.webmanifest")) {
    event.respondWith(networkFirst(request));
    return;
  }
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(request).then(function (response) {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      });
    })
  );
});
