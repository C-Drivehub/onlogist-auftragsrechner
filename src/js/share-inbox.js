// Reads screenshots that Android's share sheet delivered via the service worker.
import { SHARE_INBOX_CACHE, SHARE_QUERY_PARAM } from "./config.js";

export const wasOpenedByShare = () => new URLSearchParams(location.search).has(SHARE_QUERY_PARAM);

export async function takeSharedFiles() {
  if (!("caches" in window)) return [];
  const cache = await caches.open(SHARE_INBOX_CACHE);
  const requests = await cache.keys();
  const files = [];
  for (const request of requests) {
    const response = await cache.match(request);
    const blob = await response.blob();
    files.push(new File([blob], request.url.split("/").pop(), { type: blob.type || "image/png" }));
    await cache.delete(request);
  }
  history.replaceState(null, "", location.pathname);
  return files;
}
