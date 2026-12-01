
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createOrder } from "@/services/customerService";
import styles from "./checkout.module.css";
import { ClientOnly, bacaStorage } from "../../../hooks/useIsClient";

function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString("id-ID")}`;
}

export default function CheckoutPage() {
  return (
    <ClientOnly>
      <CheckoutContent />
    </ClientOnly>
  );
}

function CheckoutContent() {
  const router = useRouter();


  const [cart] = useState(() => {
    const savedCart = bacaStorage("warungTupaja_cart", []);
    return Array.isArray(savedCart) ? savedCart : [];
  });
  const [nama, setNama] = useState("");
  const [metodePembayaran, setMetodePembayaran] = useState("Tunai");
  const [tipePemesanan, setTipePemesanan] = useState("Makan di Tempat");
  const [catatan, setCatatan] = useState(
    () => localStorage.getItem("warungTupaja_catatan") || ""
  );
  const [showModal, setShowModal] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const totalItems = cart.reduce(
    (total, item) => total + Number(item.quantity || 0),
    0
  );

  const totalPrice = cart.reduce(
    (total, item) =>
      total + Number(item.price || 0) * Number(item.quantity || 0),
    0
  );

  async function kirimPesanan() {
    setSubmitting(true);
    setError("");

    try {
      const data = await createOrder({
       
        customerName: nama.trim(),
        note: catatan || "",
        paymentMethod: metodePembayaran === "QRIS" ? "QRIS" : "CASH",
        orderType:
          tipePemesanan === "Dibungkus" ? "Dibungkus" : "Makan_Ditempat",
        items: cart.map((item) => ({
          menuId: item.id,
          quantity: Number(item.quantity || 0),
        })),
      });

      
      localStorage.setItem("warungTupaja_lastOrder", JSON.stringify({ id: data.id, queue: data.queue, total: data.total }));
      // catat metode bayar tiap pesanan (dipakai halaman Detail Pesanan untuk tombol batal)
      try {
        const metode = JSON.parse(localStorage.getItem("warungTupaja_metodeBayar") || "{}");
        metode[data.id] = metodePembayaran === "QRIS" ? "QRIS" : "CASH";
        localStorage.setItem("warungTupaja_metodeBayar", JSON.stringify(metode));
      } catch {}
      if (data.payment) {
        localStorage.setItem(
          "warungTupaja_lastPayment",
          JSON.stringify(data.payment)
        );
      }

      return data;
    } catch (err) {
      setError(err.message || "Gagal membuat pesanan. Coba lagi.");
      setShowModal(false);
      return null;
    } finally {
      setSubmitting(false);
    }
  }

  // Pesan peringatan di dalam aplikasi (pengganti alert bawaan browser)
  const [peringatan, setPeringatan] = useState("");

  function handleKonfirmasi() {
    const namaTrim = nama.trim();

    if (!namaTrim) {
      setPeringatan("Mohon isi Nama Pelanggan terlebih dahulu!");
      return;
    }

    if (namaTrim.length < 3 || namaTrim.length > 50) {
      setPeringatan("Nama Pelanggan harus 3-50 karakter!");
      return;
    }

    if (cart.length === 0) {
      setPeringatan("Keranjang masih kosong!");
      return;
    }

    setShowModal(true);
  }

  async function handleYa() {
    const pesanan = await kirimPesanan();
    if (!pesanan) return;

    localStorage.removeItem("warungTupaja_catatan");
    setCatatan("");

    if (metodePembayaran === "QRIS") {
      router.push(
        `/pembayaran-qris?orderId=${encodeURIComponent(pesanan.id)}`
      );
      return;
    }

    setPaymentConfirmed(true);
  }

  function handleSelesai() {
    localStorage.removeItem("warungTupaja_cart");
    router.push("/tracking");
  }


  return (
    <main className={styles.page}>
      <div className={styles.mobileFrame}>
        <div className={styles.screen}>
          <div className={styles.checkoutBgCream}></div>

          <div className={styles.checkoutWrapper}>
            <header className={styles.pageHeader}>
              <Link
                href="/cart"
                className={styles.btnBack}
                aria-label="Kembali ke Keranjang"
              >
                <i className="fa-solid fa-arrow-left"></i>
              </Link>
              Check-Out
            </header>

            <div className={styles.scrollableContent}>
              {cart.length === 0 ? (
                <div className={styles.emptyCheckout}>
                  <h3>Keranjang masih kosong</h3>
                  <p>Silakan tambahkan menu terlebih dahulu.</p>
                  <Link href="/home" className={styles.btnKembali}>
                    Lihat Menu
                  </Link>
                </div>
              ) : (
                <div className={styles.checkoutContent}>
                  <div className={styles.formGroup}>
                    <label htmlFor="nama-pelanggan">
                      Nama Pelanggan
                    </label>

                    <input
                      type="text"
                      id="nama-pelanggan"
                      className={styles.formControl}
                      placeholder="Isi nama anda..."
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                    />

                    {!nama.trim() && (
                      <span className={styles.errorText}>
                        *wajib diisi
                      </span>
                    )}

                    {nama.trim() && (nama.trim().length < 3 || nama.trim().length > 50) && (
                      <span className={styles.errorText}>
                        *nama harus 3-50 karakter
                      </span>
                    )}
                  </div>

                  <div className={styles.formGroup}>
                    <label>Metode Pembayaran :</label>

                    <div className={styles.radioGroup}>
                      {["Tunai", "QRIS"].map((metode) => (
                        <button
                          type="button"
                          key={metode}
                          className={`${styles.radioOption} ${
                            metodePembayaran === metode ? styles.selected : ""
                          }`}
                          onClick={() => setMetodePembayaran(metode)}
                        >
                          {metode}
                          <span className={styles.radioCircle}></span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label>Tipe Pemesanan</label>

                    <div className={styles.radioGroup}>
                      {["Makan di Tempat", "Dibungkus"].map((tipe) => (
                        <button
                          type="button"
                          key={tipe}
                          className={`${styles.radioOption} ${
                            tipePemesanan === tipe ? styles.selected : ""
                          }`}
                          onClick={() => setTipePemesanan(tipe)}
                        >
                          {tipe}
                          <span className={styles.radioCircle}></span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {catatan.trim() !== "" && (
                    <div className={styles.formGroup}>
                      <label>Catatan Pesanan :</label>
                      <div className={styles.catatanBox}>
                        &ldquo;{catatan}&rdquo;
                      </div>
                    </div>
                  )}

                  <div className={styles.formGroup}>
                    <label>Ringkasan Pembayaran :</label>

                    <div className={styles.summaryBox}>
                      <div className={styles.summaryRow}>
                        <span>Total Pesanan : {totalItems}</span>
                      </div>

                      <div className={styles.summaryDivider}></div>

                      <div className={styles.summaryRow}>
                        <span>
                          Total Bayar :{" "}
                          <strong>{formatRupiah(totalPrice)}</strong>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <footer className={styles.checkoutFooter}>
                {error && (
                  <p className={styles.errorText}>{error}</p>
                )}
                <button
                  type="button"
                  className={styles.btnKonfirmasi}
                  onClick={handleKonfirmasi}
                  disabled={submitting}
                >
                  {submitting ? "Mengirim..." : "Konfirmasi"}
                </button>
              </footer>
            )}
          </div>

          {peringatan && (
            <div className={styles.overlay}>
              <div className={styles.modalCard}>
                <h3>Perhatian</h3>
                <p>{peringatan}</p>
                <button
                  type="button"
                  className={styles.btnModalOk}
                  onClick={() => {
                    const keKeranjang = peringatan.startsWith("Keranjang");
                    setPeringatan("");
                    if (keKeranjang) router.push("/cart");
                  }}
                >
                  Sesuai
                </button>
              </div>
            </div>
          )}

          {showModal && (
            <div className={styles.overlay}>
              <div className={styles.modalCard}>
                {!paymentConfirmed ? (
                  <>
                    <h3>
                      Apakah kamu ingin melanjutkan pembayaran?
                    </h3>

                    <div className={styles.modalActions}>
                      <button
                        type="button"
                        className={styles.btnModalTidak}
                        onClick={() => setShowModal(false)}
                        disabled={submitting}
                      >
                        Tidak
                      </button>

                      <button
                        type="button"
                        className={styles.btnModalYa}
                        onClick={handleYa}
                        disabled={submitting}
                      >
                        {submitting ? "Mengirim..." : "Ya"}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <h3>Selesaikan Pembayaran!</h3>
                    <p>
                      Silakan pergi ke kasir untuk melakukan pembayaran.
                    </p>

                    <button
                      type="button"
                      className={styles.btnModalOk}
                      onClick={handleSelesai}
                    >
                      Sesuai
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
  
