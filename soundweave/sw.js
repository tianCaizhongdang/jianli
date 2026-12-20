// 声织 SoundWeave · Service Worker
const CACHE = "soundweave-v7.5-17";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png"
];

self.addEventListener("install", function(event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function(cache) { return cache.addAll(ASSETS); })
      .then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(event) {
  event.waitUntil(
    caches.keys()
      .then(function(keys) {
        return Promise.all(keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); }));
      })
      .then(function() { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(event) {
  if (event.request.method !== "GET") return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // 页面导航：优先联网，失败时回退到缓存
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(function(res) {
          var copy = res.clone();
          caches.open(CACHE).then(function(cache) { cache.put(event.request, copy); });
          return res;
        })
        .catch(function() {
          return caches.match(event.request).then(function(r) { return r || caches.match("./index.html"); });
        })
    );
    return;
  }

  // 其他同源资源：缓存优先，后台更新
  event.respondWith(
    caches.match(event.request).then(function(cached) {
      var network = fetch(event.request).then(function(res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function(cache) { cache.put(event.request, copy); });
        }
        return res;
      }).catch(function() { return cached; });
      return cached || network;
    })
  );
});
