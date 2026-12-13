/* global self, caches */
const CACHE_NAME = "tracedrop-v3";
const SHARE_CACHE_NAME = "tracedrop-share-v1";
const PRECACHE_URLS = ["/", "/manifest.webmanifest", "/icon.svg", "/icon-192.png", "/icon-512.png"];
const MAX_SHARE_FILES = 5;
const MAX_SHARE_BYTES = 50 * 1024 * 1024;

async function handleShareTarget(req) {
  try {
    const formData = await req.formData();
    const files = [];
    for (const value of formData.getAll("chat")) {
      if (value && typeof value === "object" && typeof value.arrayBuffer === "function") {
        files.push(value);
      }
    }
    if (files.length === 0) {
      const text = formData.get("text");
      if (typeof text === "string" && text.length > 0) {
        files.push(new Blob([text], { type: "text/plain" }));
      }
    }

    const limited = [];
    let totalBytes = 0;
    for (const file of files.slice(0, MAX_SHARE_FILES)) {
      const size = typeof file.size === "number" ? file.size : 0;
      if (totalBytes + size > MAX_SHARE_BYTES) break;
      totalBytes += size;
      limited.push(file);
    }

    await caches.delete(SHARE_CACHE_NAME);
    const cache = await caches.open(SHARE_CACHE_NAME);
    const meta = limited.map((file) => ({
      name: typeof file.name === "string" && file.name ? file.name : "shared-chat.txt",
      type: typeof file.type === "string" && file.type ? file.type : "text/plain",
    }));
    for (let i = 0; i < limited.length; i += 1) {
      await cache.put("/_shared/file-" + i, new Response(limited[i]));
    }
    await cache.put(
      "/_shared/meta.json",
      new Response(JSON.stringify({ files: meta }), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  } catch {
    // Ignore share-storage errors; still redirect home so the user is not stuck.
  }
  return Response.redirect(new URL("/?shared=1", self.location.origin).toString(), 303);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const discovered = [];
      try {
        const response = await fetch("/");
        if (response && response.ok) {
          const copy = response.clone();
          const html = await response.text();
          const pattern = /(?:href|src)\s*=\s*["'](\/assets\/[^"'\s]+)["']/g;
          let match;
          while ((match = pattern.exec(html)) !== null) {
            discovered.push(match[1]);
          }
          await cache.put("/", copy);
        }
      } catch {
        // Offline install fetch failed; precache below will retry each URL.
      }
      try {
        const manifestResponse = await fetch("/manifest.webmanifest");
        if (manifestResponse && manifestResponse.ok) {
          await cache.put("/manifest.webmanifest", manifestResponse.clone());
        }
      } catch {
        // Precached below via cache.add.
      }
      const urls = [...new Set([...PRECACHE_URLS, ...discovered])];
      await Promise.all(
        urls.map(async (url) => {
          try {
            await cache.add(url);
          } catch {
            // One missing asset must not abort the whole install.
          }
        }),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("tracedrop-") && key !== CACHE_NAME && key !== SHARE_CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (req.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShareTarget(req));
    return;
  }

  if (req.method !== "GET") return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(async (response) => {
          if (response && response.status === 200 && !response.redirected) {
            const copy = response.clone();
            const cache = await caches.open(CACHE_NAME);
            await cache.put("/", copy);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match("/");
          return (
            cached ??
            new Response("Offline — please reopen once with internet to cache TraceDrop.", {
              status: 503,
              headers: { "Content-Type": "text/plain" },
            })
          );
        }),
    );
    return;
  }

  if (url.pathname.startsWith("/assets/") || req.destination === "worker") {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(req, copy);
            });
          }
          return response;
        });
      }),
    );
  }
});
