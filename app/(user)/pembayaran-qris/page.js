
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getOrders } from "@/services/customerService";
import styles from "./pembayaran-qris.module.css";
import { ClientOnly } from "../../../hooks/useIsClient";

function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString("id-ID")}`;
}

function PembayaranQrisContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const orderId = searchParams.get("orderId");

  // Data payment asli dari backend, disimpan saat checkout
  const [payment, setPayment] = useState(() => {
    try {
      const saved = localStorage.getItem("warungTupaja_lastPayment");
      return saved ? JSON.parse(saved) : null;
    } catch {
      // data payment tidak valid -> biarkan null
      return null;
    }
  });

  const [showModal, setShowModal] = useState(false);

  // Polling getOrders: cek apakah paymentStatus sudah "Berhasil"
  useEffect(() => {
    let dibatalkan = false;

    async function cekPembayaran() {
      try {
        const daftar = await getOrders();
        if (dibatalkan) return;
        const target = (Array.isArray(daftar) ? daftar : []).find(
          (order) => String(order.id) === String(orderId)
        );

        if (target && target.paymentStatus === "Berhasil") {
          setShowModal(true);
        }
      } catch {
        // polling gagal -> coba lagi pada interval berikutnya
      }
    }

    if (!orderId) return;
    cekPembayaran();
    const interval = setInterval(cekPembayaran, 8000);

    return () => {
      dibatalkan = true;
      clearInterval(interval);
    };
  }, [orderId]);

  function handleSelesai() {
    localStorage.removeItem("warungTupaja_cart");
    localStorage.removeItem("warungTupaja_catatan");
    router.push("/tracking");
  }


  return (
    <main className={styles.page}>
      <div className={styles.mobileFrame}>
        <div className={styles.screen}>
          <div className={styles.qrisBgCream}></div>

          <div className={styles.qrisWrapper}>
            <header className={styles.pageHeader}>
              <Link
                href="/checkout"
                className={styles.btnBack}
                aria-label="Kembali ke Checkout"
              >
                <i className="fa-solid fa-arrow-left"></i>
              </Link>
              Pembayaran
            </header>

            <div className={styles.qrisContainer}>
              {payment ? (
                <>
                  <div className={styles.qrisCard}>
                    <div className={styles.qrisLogo}>
                      <i className="fa-solid fa-qrcode"></i>
                      QRIS
                    </div>

                    <div className={styles.qrisNamaWarung}>
                      Warung Tupaja
                    </div>

                    {/* QR Code asli dari backend */}
                    <img
                      src={payment.qrCodeUrl}
                      alt="QRIS Code"
                      className={styles.qrisCodeImg}
                    />

                    <div className={styles.qrisTotal}>
                      Total Pembayaran
                    </div>

                    <div className={styles.qrisHarga}>
                      {formatRupiah(payment.amount)}
                    </div>
                  </div>

                  <p className={styles.qrisInstruction}>
                    Scan QR Code di atas untuk melakukan pembayaran.
                  </p>
                </>
              ) : (
                <p>Data pembayaran tidak ditemukan.</p>
              )}
            </div>

            {showModal && (
              <>
                <div className={styles.overlayBg}></div>

                <div
                  className={styles.modalQris}
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="qris-success-title"
                >
                  <h3 id="qris-success-title">
                    Pembayaran Berhasil!
                  </h3>

                  <button type="button" onClick={handleSelesai}>
                    Ok
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export default function PembayaranQrisPage() {
  return (
    <Suspense fallback={null}>
      <ClientOnly>
        <PembayaranQrisContent />
      </ClientOnly>
    </Suspense>
  );
}
