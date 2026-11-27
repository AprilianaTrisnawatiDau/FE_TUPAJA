
"use client";

import { useEffect } from "react";
import Image from "next/image";
import { ensureCustomerSession, getStoreStatus } from "@/services/customerService";
import styles from "../splash.module.css";

export default function SplashPage() {
  useEffect(() => {
    let selesai = false;
    // Ambil status warung dari backend dan simpan ke localStorage
    // supaya halaman lain (home, dll.) bisa membaca secara sinkron.
    async function muat() {
      // batas tunggu 8 detik (lewat ngrok bisa lambat); jangan langsung dianggap tutup
      const timer = setTimeout(() => {
        if (!selesai) {
          selesai = true;
          localStorage.setItem("warungTupaja_status", "buka");
          window.location.replace("/home");
        }
      }, 8000);
      try {
        // /status butuh session pelanggan, jadi pastikan session dibuat dulu.
        // "TB-1" = meja default (seeder); jika URL punya ?qr= akan dipakai dulu.
        await ensureCustomerSession("TB-1");
        const isOpen = await getStoreStatus();
        localStorage.setItem(
          "warungTupaja_status",
          isOpen ? "buka" : "tutup"
        );
      } catch {
        // Gagal fetch (koneksi/BE mati) -> jangan klaim warung tutup;
        // halaman menu akan menampilkan pesan gagal memuat sendiri.
        localStorage.setItem("warungTupaja_status", "buka");
      }
      clearTimeout(timer);
      if (!selesai) {
        selesai = true;
        const status = localStorage.getItem("warungTupaja_status");
        window.location.replace(status === "buka" ? "/home" : "/home?tutup=true");
      }
    }
    muat();
  }, []);

  return (
    <main className={styles.page}>
      <div className={styles.mobileFrame}>
        <div className={styles.splashScreen}>
          <div className={styles.logoWrapper}>
            <Image
              src="/images/logo/Logo.png"
              alt="Logo Warung Tupaja"
              width={200}
              height={100}
              className={styles.logoImage}
              priority
            />
          </div>
        </div>
      </div>
    </main>
  );
}
