// Service worker: offline app shell + Android share target.
const BUILD_VERSION = "__BUILD_VERSION__";
const APP_CACHE = `oar-app-${BUILD_VERSION}`;
const SHARE_INBOX_CACHE = "oar-share-inbox-v1";   // must match js/config.js
const SHARE_TARGET_PATH = "share-target";          // must match manifest share_target.action
const SHARE_FORM_FIELD = "screenshots";            // must match manifest share_target.params.files.name
const SHARE_REDIRECT = "./?shared=1";
const HTTP_SEE_OTHER = 303;
const APP_SHELL = [
  "./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png",
  "./js/main.js", "./js/config.js", "./js/format.js", "./js/storage.js", "./js/calculation.js",
  "./js/extraction.js", "./js/routing.js", "./js/orders.js", "./js/ui.js", "./js/share-inbox.js",
  "./js/transit.js", "./js/planner.js", "./js/tour-view.js", "./js/tour-map.js", "./js/address-fields.js", "./js/mode-chips.js",
  "./vendor/leaflet.js", "./vendor/leaflet.css",
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(APP_CACHE).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("oar-app-") && key !== APP_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function receiveShare(request) {
  const form = await request.formData();
  const inbox = await caches.open(SHARE_INBOX_CACHE);
  const stamp = Date.now();
  let index = 0;
  for (const file of form.getAll(SHARE_FORM_FIELD)) {
    if (!(file instanceof File)) continue;
    await inbox.put(`./inbox/${stamp}-${index++}`, new Response(file, { headers: { "content-type": file.type } }));
  }
  return Response.redirect(SHARE_REDIRECT, HTTP_SEE_OTHER);
}

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method === "POST" && url.pathname.endsWith(`/${SHARE_TARGET_PATH}`)) {
    event.respondWith(receiveShare(event.request));
    return;
  }
  if (event.request.method !== "GET" || url.origin !== location.origin) return;   // API, OSM: always network
  // Network first for the app shell so updates arrive; cache as offline fallback.
  // "no-cache" revalidates with the server, so the browser's HTTP cache (GitHub Pages: 10 min) cannot mix old and new files.
  event.respondWith(
    fetch(event.request, { cache: "no-cache" })
      .then(response => {
        const copy = response.clone();
        caches.open(APP_CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
