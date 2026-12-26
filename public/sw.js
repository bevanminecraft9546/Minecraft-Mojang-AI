const CACHE_NAME = "minecraft-mojang-ai-v4";
const SHELL_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/app.ico",
  "/apple-touch-icon.png",
  "/src/assets/images/java_edition_logo_1798211950337.jpg",
  "/src/assets/images/mc_trailer_caves_1798215033259.jpg",
  "/src/assets/images/mc_trailer_end_1798215031438.jpg",
  "/src/assets/images/mc_trailer_nether_1798215029269.jpg",
  "/src/assets/images/mc_trailer_overworld_1798215031478.jpg",
  "/src/assets/images/minecraft_app_icon_1798196043234.jpg",
  "/src/assets/images/minecraft_castle_blueprint_1798196046361.jpg",
  "/src/assets/images/minecraft_hero_diorama_1798196044083.jpg",
  "/src/assets/images/minecraft_redstone_lab_1798196045325.jpg",
];

function buildRetryHtmlResponse() {
  const html = `<!doctype html>
<html lang="en" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Minecraft Mojang AI — Reconnecting</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #141619;
        color: #eef3ee;
        font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
        padding: 24px;
        text-align: center;
      }
      .card {
        max-width: 420px;
        width: 100%;
        background: #1a1e23;
        border: 1px solid #2b342e;
        border-radius: 16px;
        padding: 28px 24px;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      }
      h1 {
        margin: 0 0 8px;
        font-size: 18px;
        color: #7df264;
        letter-spacing: 0.04em;
      }
      p {
        margin: 0 0 18px;
        font-size: 13px;
        line-height: 1.55;
        color: #a9b6ad;
      }
      button {
        border: 0;
        border-radius: 10px;
        background: #3c8527;
        color: #fff;
        font-size: 13px;
        font-weight: 600;
        padding: 10px 18px;
        cursor: pointer;
      }
      button:hover {
        background: #469b2e;
      }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>MINECRAFT MOJANG AI</h1>
      <p>Temporarily reconnecting. Reloading automatically in <span id="sec">4</span>s...</p>
      <button onclick="window.location.reload()">Retry Now</button>
    </div>
    <script>
      var s = 4;
      var el = document.getElementById("sec");
      setInterval(function () {
        s = Math.max(0, s - 1);
        if (el) el.textContent = String(s);
        if (s === 0) window.location.reload();
      }, 1000);
    </script>
  </body>
</html>`;

  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function precacheShellAndBundles() {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(
    SHELL_ASSETS.map(async (url) => {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (res && res.ok) {
          await cache.put(url, res.clone());
        }
      } catch {
        // Ignore missing optional dev/prod file
      }
    })
  );

  // Discover built Vite /assets/* script & style tags from cached root HTML
  try {
    const rootRes = await cache.match("/");
    if (rootRes) {
      const html = await rootRes.clone().text();
      const assetUrls = new Set();
      const attrRegex = /\b(?:src|href)=["']([^"']+)["']/gi;
      let match;
      while ((match = attrRegex.exec(html)) !== null) {
        const candidate = match[1];
        if (
          candidate.startsWith("/") &&
          !candidate.startsWith("//") &&
          !candidate.startsWith("/api/")
        ) {
          assetUrls.add(candidate);
        }
      }
      await Promise.allSettled(
        Array.from(assetUrls).map(async (assetUrl) => {
          try {
            const res = await fetch(assetUrl);
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch {
            // Ignore
          }
        })
      );
    }
  } catch {
    // Ignore HTML parse failure
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(precacheShellAndBundles().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.pathname.startsWith("/api/")) {
    return;
  }

  // Cache Google Fonts stylesheets & font files for offline typography
  if (
    url.origin === "https://fonts.googleapis.com" ||
    url.origin === "https://fonts.gstatic.com"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  const isStaticAsset =
    url.pathname.startsWith("/assets/") ||
    /\.(png|jpg|jpeg|ico|svg|webp|woff2?|css|js|webmanifest)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) {
          // Stale-while-revalidate for non-hashed static files
          if (!url.pathname.startsWith("/assets/")) {
            fetch(request)
              .then((fresh) => {
                if (fresh && fresh.status === 200) {
                  caches.open(CACHE_NAME).then((cache) => cache.put(request, fresh)).catch(() => {});
                }
              })
              .catch(() => {});
          }
          return cached;
        }
        return fetch(request)
          .then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => new Response("Offline", { status: 503 }));
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async (response) => {
        if (response && response.status === 200 && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        }

        if (response && (response.status === 429 || response.status >= 500)) {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached) return cached;

          if (request.mode === "navigate") {
            const cachedRoot = await caches.match("/", { ignoreSearch: true });
            return cachedRoot || buildRetryHtmlResponse();
          }
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreSearch: true });
        if (cached) return cached;

        if (request.mode === "navigate") {
          const cachedRoot = await caches.match("/", { ignoreSearch: true });
          return cachedRoot || buildRetryHtmlResponse();
        }
        return new Response("Offline", { status: 503 });
      })
  );
});
