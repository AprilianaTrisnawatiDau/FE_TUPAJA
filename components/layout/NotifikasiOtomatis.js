"use client";
import { useEffect } from "react";
import { aktifkanNotifikasi, dengarNotifikasi, firebaseSiap } from "@/lib/notifikasi";
import { useStore } from "@/lib/store";
import { getToken } from "@/services/api";

/* Setelah admin login: ambil FCM token Firebase lalu daftarkan ke BE secara otomatis
   (tanpa tombol lonceng). Notifikasi saat halaman terbuka tetap tampil di atas layar
   lewat PantauPesanan; saat web admin ditutup / di belakang, Firebase menampilkan
   notifikasi sistem lewat service worker. */
export default function NotifikasiOtomatis() {
  const { kirimNotifikasi } = useStore();

  // Push dari BE saat halaman admin sedang dibuka (Firebase tidak menampilkan
  // notifikasi sistem untuk tab yang aktif) -> tampilkan sebagai kotak hitam di atas
  useEffect(() => {
    if (!firebaseSiap()) return;
    let berhenti = () => {};
    dengarNotifikasi((payload) => {
      const n = payload.notification || payload.data || {};
      const judul = n.title || "Notifikasi";
      kirimNotifikasi({
        jenis: /bayar|pembayaran/i.test(judul) ? "bayar" : /validasi|tunai/i.test(judul) ? "validasi" : "pesanan",
        judul,
        pesan: n.body || "",
      });
    }).then((f) => (berhenti = f));
    return () => berhenti();
  }, [kirimNotifikasi]);

  useEffect(() => {
    if (!getToken() || !firebaseSiap() || typeof Notification === "undefined") return;
    // cukup sekali per sesi login
    if (sessionStorage.getItem("warungTupaja_fcmTerdaftar")) return;

    const daftar = () =>
      aktifkanNotifikasi()
        .then((token) => {
          sessionStorage.setItem("warungTupaja_fcmTerdaftar", "1");
          console.log("FCM Token (kirim ke tim BE bila perlu):", token);
        })
        .catch((e) => console.warn("Notifikasi Firebase belum aktif:", e.message));

    if (Notification.permission === "granted") {
      daftar();
    } else if (Notification.permission === "default") {
      // izin masih ditanyakan (pop-up dari tombol Login): tunggu sebentar lalu coba lagi
      const t = setTimeout(() => Notification.permission === "granted" && daftar(), 6000);
      return () => clearTimeout(t);
    }
  }, []);

  return null;
}
