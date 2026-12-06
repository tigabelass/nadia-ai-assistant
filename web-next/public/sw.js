// Service Worker ringan agar Nadia bisa di-install sebagai PWA native di Android/iOS
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Selalu ambil data terbaru langsung dari jaringan (tidak men-cache API/data pribadi)
});
