"use client";
// getToken dari Firebase diberi nama lain supaya tidak tertukar dengan getToken (JWT) di services/api.js
import { deleteToken, getToken as ambilTokenFcm, onMessage } from "firebase/messaging";
import { ambilMessaging, firebaseConfig } from "@/lib/firebase";
import { apiFetch } from "@/services/api";

// SESUAIKAN dengan Swagger BE (endpoint untuk menyimpan & menghapus token perangkat)
const ENDPOINT_SIMPAN_TOKEN = "/admin/notifications/register-token";
const ENDPOINT_HAPUS_TOKEN = "/admin/notifications/token"; // belum ada di BE? kalau tidak ada, tidak apa-apa (error diabaikan)

const KUNCI = "warungTupaja_fcmToken";

// Firebase sudah diisi di .env.local?
export function firebaseSiap() {
  const k = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  return !!k && !k.includes("...") && !!process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
}

// Dipanggil dari tombol Login: memunculkan pop-up izin notifikasi browser
export function mintaIzinNotifikasi() {
  try {
    if (firebaseSiap() && typeof Notification !== "undefined" && Notification.permission === "default") {
      Notification.requestPermission();
    }
  } catch {}
}

// Daftarkan service worker sambil mengirim config Firebase (SW tidak bisa membaca .env),
// lalu TUNGGU sampai aktif. Tanpa ini muncul error "no active Service Worker".
async function daftarServiceWorker() {
  const q = new URLSearchParams(firebaseConfig).toString();
  const reg = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${q}`);
  if (reg.active) return reg;
  const sw = reg.installing || reg.waiting;
  if (sw) {
    await new Promise((resolve) => {
      if (sw.state === "activated") return resolve();
      sw.addEventListener("statechange", () => sw.state === "activated" && resolve());
      setTimeout(resolve, 10000); // batas tunggu 10 detik
    });
  }
  return reg;
}

// Minta izin, ambil FCM token, lalu kirim ke BE
export async function aktifkanNotifikasi() {
  if (!process.env.NEXT_PUBLIC_FIREBASE_API_KEY || !process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ||
      process.env.NEXT_PUBLIC_FIREBASE_API_KEY.includes("...")) {
    throw new Error("Data Firebase di .env.local belum diisi (minta ke tim BE), lalu restart npm run dev.");
  }
  const messaging = await ambilMessaging();
  if (!messaging) throw new Error("Browser ini tidak mendukung notifikasi.");

  const izin = await Notification.requestPermission();
  if (izin !== "granted") throw new Error("Izin notifikasi ditolak.");

  const registrasi = await daftarServiceWorker();
  const token = await ambilTokenFcm(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registrasi,
  });
  if (!token) throw new Error("Gagal mendapatkan FCM token.");

  console.log("FCM Token:", token);
  await apiFetch(ENDPOINT_SIMPAN_TOKEN, {
    method: "POST",
    body: JSON.stringify({ token, platform: "web" }),
  });
  localStorage.setItem(KUNCI, token);
  return token;
}

// Hapus token (misalnya saat admin logout)
export async function matikanNotifikasi() {
  const token = localStorage.getItem(KUNCI);
  const messaging = await ambilMessaging();
  if (token) {
    await apiFetch(ENDPOINT_HAPUS_TOKEN, {
      method: "DELETE",
      body: JSON.stringify({ token }),
    }).catch(() => {});
  }
  if (messaging) await deleteToken(messaging).catch(() => {});
  localStorage.removeItem(KUNCI);
}

export function notifikasiAktif() {
  return typeof window !== "undefined" && !!localStorage.getItem(KUNCI);
}

// Notifikasi yang datang saat halaman admin sedang terbuka
export async function dengarNotifikasi(callback) {
  const messaging = await ambilMessaging();
  if (!messaging) return () => {};
  return onMessage(messaging, (payload) => callback(payload));
}
