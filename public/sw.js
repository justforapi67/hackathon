const CACHE_NAME = "chisyan-shell-v1";

const SHELL_ASSETS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/css/styles.css",
  "/vendor/chart.umd.min.js",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
  "/js/api.js",
  "/js/app.js",
  "/js/i18n.js",
  "/js/components/alerts.js",
  "/js/components/charts.js",
  "/js/components/header.js",
  "/js/components/sensorCard.js",
  "/js/components/sidebar.js",
  "/js/pages/about.js",
  "/js/pages/alertsPage.js",
  "/js/pages/analytics.js",
  "/js/pages/dashboard.js",
  "/js/pages/howItWorks.js",
  "/js/pages/impact.js",
  "/js/pages/performance.js",
  "/js/pages/sensorControls.js",
  "/js/pages/sensorDetail.js",
  "/js/pages/settings.js",
  "/js/pages/whyChisyan.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("chisyan-shell-") && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Strictly network-only for all API requests (never cache telemetry, auth, history, or controls).
  if (url.pathname.startsWith("/api/")) return;

  // Network-first with cache fallback for app shell & static assets.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        if (req.mode === "navigate") {
          return (await caches.match("/index.html")) || Response.error();
        }
        return Response.error();
      })
  );
});
