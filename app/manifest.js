// Manifest aplikasi: supaya web admin bisa "Add to Home Screen" (diinstal seperti aplikasi).
// Wajib untuk notifikasi push di iPhone (iOS 16.4+), membantu juga di Android.
export default function manifest() {
  return {
    name: "Warung Tupaja Admin",
    short_name: "Tupaja Admin",
    description: "Kelola pesanan Warung Tupaja",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#ffe8cc",
    theme_color: "#ff8c22",
    icons: [
      { src: "/images/logo/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/images/logo/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
