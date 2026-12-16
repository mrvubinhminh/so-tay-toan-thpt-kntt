const CACHE_NAME = "kntt-math-handbook-pwa-v25";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.svg",
  "./icon-512.svg",
  "./du-lieu-json/math-global/channels.json",
  "./du-lieu-json/math-global/keywords.json",
  "./du-lieu-json/math-global/websites.json",
  "./du-lieu-json/math-global/grade-4.json",
  "./du-lieu-json/math-global/grade-5.json",
  "./du-lieu-json/math-global/grade-6.json",
  "./du-lieu-json/math-global/grade-7.json",
  "./du-lieu-json/math-global/grade-8.json",
  "./du-lieu-json/math-global/grade-9.json",
  "./du-lieu-json/math-global/grade-10.json",
  "./du-lieu-json/math-global/grade-11.json",
  "./du-lieu-json/math-global/grade-12.json",
  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css",
  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js",
  "https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js",
  "https://cdn.jsdelivr.net/npm/modern-screenshot@4.6.0/dist/index.js",
  "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css",
  "https://cdn.tailwindcss.com"
];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of CORE_ASSETS) {
        try {
          await cache.add(url);
        } catch (err) {
          // Ignore individual CDN pre-cache hiccups so SW still installs cleanly
        }
      }
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => (key !== CACHE_NAME ? caches.delete(key) : Promise.resolve()))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (!url.protocol.startsWith("http")) return;

  // Network-First for HTML navigation so web deployments auto-update immediately when online,
  // while falling back seamlessly to offline cache when Wi-Fi/4G is off!
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  // Cache-First + Stale-While-Revalidate for fonts, KaTeX WOFF2, icons, scripts, and CSS
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
