
"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cancelOrder } from "@/services/customerService";
import { tandaiMenungguRefund } from "@/lib/pembatalan";
import styles from "./cancel-modal.module.css";

// Alasan di UI beserta mapping ke enum alasan backend
const alasanPembatalan = [
  {
    label: "Salah memilih menu",
    enum: "Salah_memilih_menu",
  },
  {
    label: "Ingin mengubah pesanan",
    enum: "Ingin_mengubah_menu",
  },
  {
    label: "Waktu tunggu terlalu lama",
    enum: "Waktu_tunggu_terlalu_lama",
  },
  {
    label: "Kesalahan pembayaran",
    enum: "Kesalahan_pembayaran",
  },
];

function CancelModalContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const orderId = searchParams.get("orderId");

  const [alasan, setAlasan] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function handleTutup() {
    router.push("/tracking");
  }

  async function handleKonfirmasi() {
    if (!alasan) {
      setError("Silakan pilih alasan pembatalan terlebih dahulu!");
      return;
    }

    if (!orderId) {
      setError("Pesanan tidak ditemukan.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      // Kirim pembatalan ke backend dengan enum alasan
      await cancelOrder(orderId, alasan);

      // Tunai: refund harus dikonfirmasi kasir -> kembali ke Detail Pesanan
      // dengan keterangan "Menunggu konfirmasi pembatalan pesanan dari kasir"
      let metode = "CASH";
      try {
        metode = JSON.parse(localStorage.getItem("warungTupaja_pesanan_dibatalkan") || "{}").metode || "CASH";
      } catch {}
      if (metode !== "QRIS") {
        tandaiMenungguRefund(orderId);
        router.push("/tracking");
        return;
      }

      router.push(
        `/rincian-pembatalan?orderId=${encodeURIComponent(orderId)}`
      );
    } catch (err) {
      // sudah pernah diajukan -> tampilkan status menunggu, bukan error
      if (/sudah memiliki permintaan pembatalan/i.test(err.message || "")) {
        tandaiMenungguRefund(orderId);
        router.push("/tracking");
        return;
      }
      setError(err.message || "Gagal membatalkan pesanan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.mobileFrame}>
        <div className={styles.screen}>
          <div className={styles.blurredBackground}>
            <div className={styles.trackingBgCream}></div>

            <div className={styles.trackingWrapper}>
              <header className={styles.pageHeader}>
                <div className={styles.btnBack}>
                  <i className="fa-solid fa-arrow-left"></i>
                </div>
                Detail Pesanan
              </header>

              <div className={styles.backgroundContent}>
                <div className={styles.tableBanner}>
                  No. Meja : 1
                </div>

                <div className={styles.trackingItem}>
                  <div className={styles.imagePlaceholder}></div>
                  <div>
                    <h4>Detail Pesanan</h4>
                    <p>Pesanan yang dipilih</p>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.navBgWhite}></div>
            <div className={styles.bottomNav}></div>
          </div>

          <div className={styles.modalOverlay}>
            <div
              className={styles.modalBox}
              role="dialog"
              aria-modal="true"
              aria-labelledby="cancel-title"
            >
              <div className={styles.modalHeader}>
                <h3 id="cancel-title">Pilih Alasan Pembatalan</h3>

             <button
  type="button"
  className={styles.closeBtn}
  onClick={handleTutup}
  aria-label="Tutup"
>
  <i className="fa-solid fa-xmark"></i>
</button>
              </div>

              <div className={styles.radioGroup}>
                {alasanPembatalan.map((item) => (
                  <label className={styles.radioItem} key={item.enum}>
                    <input
                      type="radio"
                      name="alasan"
                      value={item.enum}
                      checked={alasan === item.enum}
                      onChange={() => {
                        setAlasan(item.enum);
                        setError("");
                      }}
                    />

                    <span className={styles.radioCircle}></span>
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              {error && (
                <p className={styles.errorText}>{error}</p>
              )}

              <button
                type="button"
                className={styles.btnKonfirmasi}
                onClick={handleKonfirmasi}
                disabled={submitting}
              >
                {submitting ? "Membatalkan..." : "Konfirmasi"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function CancelModalPage() {
  return (
    <Suspense fallback={null}>
      <CancelModalContent />
    </Suspense>
  );
}
