/* Service worker: menampilkan notifikasi saat web admin tertutup / di background */
importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.13.2/firebase-messaging-compat.js");

// config dikirim lewat alamat SW (lihat lib/notifikasi.js)
const config = Object.fromEntries(new URLSearchParams(self.location.search));
firebase.initializeApp(config);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  // kalau BE sudah mengirim "notification", browser menampilkannya sendiri
  if (payload.notification) return;
  const data = payload.data || {};
  self.registration.showNotification(data.title || "Warung Tupaja", {
    body: data.body || "",
    icon: "/images/logo/Logo.png",
    data: { url: data.url || "/admin/pesanan" },
  });
});

// klik notifikasi -> buka halaman pesanan admin
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || payloadUrl(event) || "/admin/pesanan";
  event.waitUntil(clients.openWindow(url));
});

function payloadUrl(event) {
  return event.notification.data?.FCM_MSG?.data?.url;
}
