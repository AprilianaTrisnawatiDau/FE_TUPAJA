"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCustomerMenu, getOrders } from "@/services/customerService";
import { gambarCadangan } from "@/lib/gambarCadangan";
import { useIsClient } from "../../../hooks/useIsClient";
import { sedangRefund } from "@/lib/pembatalan";
import styles from "./tracking.module.css";

// pesanan Selesai disembunyikan 10 detik setelah terlihat selesai
const LAMA_TAMPIL_SELESAI = 10000;
const KUNCI_SELESAI = "warungTupaja_selesaiDilihat";

function bacaSelesai() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_SELESAI) || "{}");
  } catch {
    return {};
  }
}

// catat kapan tiap pesanan pertama kali terlihat berstatus Selesai
function catatSelesai(daftar) {
  const catatan = bacaSelesai();
  daftar.forEach((o) => {
    if (o.status === "Selesai" && !catatan[o.id]) catatan[o.id] = Date.now();
  });
  try {
    localStorage.setItem(KUNCI_SELESAI, JSON.stringify(catatan));
  } catch {}
  return catatan;
}

// metode bayar pesanan: dari BE (bila ada) atau catatan saat checkout
function metodeBayar(order) {
  if (order.paymentMethod) return order.paymentMethod;
  try {
    return JSON.parse(localStorage.getItem("warungTupaja_metodeBayar") || "{}")[order.id] || "CASH";
  } catch {
    return "CASH";
  }
}

function formatRupiah(value) {
  return `Rp${Number(value || 0).toLocaleString("id-ID")}`;
}

// Map status backend ke label UI
function labelStatus(status) {
  switch (status) {
    case "Menunggu_pembayaran":
      return "Menunggu Pembayaran";
    case "Menunggu":
      return "Menunggu";
    case "Proses":
      return "Proses";
    case "Selesai":
      return "Selesai";
    case "Batal":
      return "Batal";
    default:
      return status;
  }
}

// Kelas badge CSS sesuai status
function kelasStatus(status, styles) {
  if (status === "Menunggu_pembayaran" || status === "Menunggu") {
    return styles.menunggu;
  }
  if (status === "Proses") return styles.proses;
  return styles.selesai;
}

export default function TrackingPage() {
  const router = useRouter();
  const isClient = useIsClient();
  // Daftar pesanan session ini dari backend
  const [pesanan, setPesanan] = useState([]);
  const [error, setError] = useState("");
  const [sesiSelesai, setSesiSelesai] = useState(false);
  const [fotoMenu, setFotoMenu] = useState({}); // menuId -> coverImage

  // ambil foto asli tiap menu (sekali saja)
  useEffect(() => {
    getCustomerMenu()
      .then((data) => {
        const peta = {};
        (data?.menu || []).forEach((m) => {
          if (m.coverImage) peta[m.id] = m.coverImage;
        });
        setFotoMenu(peta);
      })
      .catch(() => {});
  }, []);
  const [waktuSelesai, setWaktuSelesai] = useState({});
  const [sekarang, setSekarang] = useState(() => Date.now());

  // jam kecil untuk menghitung 10 detik
  useEffect(() => {
    const t = setInterval(() => setSekarang(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Polling getOrders tiap 8 detik
  useEffect(() => {
    let dibatalkan = false;

    async function ambilPesanan() {
      try {
        const data = await getOrders();
        if (!dibatalkan) {
          const daftar = Array.isArray(data) ? data : [];
          setPesanan(daftar);
          setWaktuSelesai(catatSelesai(daftar));
          setError("");
        }
      } catch (err) {
        if (dibatalkan) return;
        // semua pesanan sudah Selesai/Batal -> BE menutup session
        if (err.sesiBerakhir) {
          setSesiSelesai(true);
          clearInterval(interval);
          return;
        }
        setError(err.message || "Gagal memuat pesanan.");
      }
    }

    ambilPesanan();
    const interval = setInterval(ambilPesanan, 8000);

    return () => {
      dibatalkan = true;
      clearInterval(interval);
    };
  }, []);

  function handleBatalkan(orderId) {
    // simpan rincian pesanan untuk halaman "Pembatalan Berhasil"
    const order = pesanan.find((o) => o.id === orderId);
    if (order) {
      try {
        localStorage.setItem(
          "warungTupaja_pesanan_dibatalkan",
          JSON.stringify({
            id: order.id,
            metode: metodeBayar(order),
            total: Number(order.total),
            items: (order.items || []).map((it) => ({
              id: it.menuId,
              name: it.title,
              price: Number(it.price),
              quantity: it.quantity,
              image: fotoMenu[it.menuId] || gambarCadangan(it.title),
            })),
          })
        );
      } catch {}
    }
    router.push(
      `/cancel-modal?orderId=${encodeURIComponent(orderId)}`
    );
  }

  if (!isClient) return null;

  // Sembunyikan pesanan yang dibatalkan dari daftar
  const pesananAktif = pesanan.filter(
    (order) =>
      order.status !== "Batal" &&
      !(
        order.status === "Selesai" &&
        sekarang - (waktuSelesai[order.id] ?? sekarang) > LAMA_TAMPIL_SELESAI
      )
  );

  return (
    <main className={styles.page}>
      <div className={styles.mobileFrame}>
        <div className={styles.screen}>
          <div className={styles.trackingBgCream}></div>

          <div className={styles.trackingWrapper}>
            <header className={styles.pageHeader}>
              <Link
                href="/home"
                className={styles.btnBack}
                aria-label="Kembali ke Home"
              >
                <i className="fa-solid fa-arrow-left"></i>
              </Link>
              Detail Pesanan
            </header>

            <div className={styles.scrollableContent}>
              {sesiSelesai ? (
                <div className={styles.emptyTracking}>
                  <h3>Pesanan Selesai</h3>
                  <p>Terima kasih sudah memesan di Warung Tupaja. Selamat menikmati!</p>
                  <Link href="/splash" className={styles.btnPesanLagi}>
                    Pesan Lagi
                  </Link>
                </div>
              ) : error ? (
                <div className={styles.emptyTracking}>
                  <h3>Terjadi kesalahan</h3>
                  <p>{error}</p>
                </div>
              ) : pesananAktif.length > 0 ? (
                <div className={styles.ordersList}>
                  {pesananAktif.map((order) => (
                    <article className={styles.orderCard} key={order.id}>
                      <div className={styles.tableBanner}>
                        <strong>
                          Pesanan #{order.id}
                        </strong>

                        <div className={styles.antrianSection}>
                          <span>
                            No. Meja : {order.table?.tableNumber || "-"}
                          </span>
                          <span className={styles.antrianDivider}>—</span>
                          <span>Antrian : {order.queue}</span>
                        </div>
                      </div>

                      <div className={styles.trackingList}>
                        {order.items.map((item, index) => (
                          <div
                            className={styles.trackingItem}
                            key={`${order.id}-${item.title}-${index}`}
                          >
                            <img
                              src={fotoMenu[item.menuId] || gambarCadangan(item.title)}
                              alt={item.title}
                            />

                            <div className={styles.trackingDetails}>
                              <h4>{item.title}</h4>
                              <p>
                                Harga&nbsp; : {formatRupiah(item.price)}
                              </p>
                              <p>Jumlah : {item.quantity}</p>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className={styles.trackingFooter}>
                        <div className={styles.footerTopRow}>
                          <span
                            className={`${styles.statusBadge} ${kelasStatus(
                              order.status,
                              styles
                            )}`}
                          >
                            {labelStatus(order.status)}
                          </span>

                          <div className={styles.trackingTotal}>
                            Total :{" "}
                            <strong>{formatRupiah(order.total)}</strong>
                          </div>
                        </div>

                        {/* Aturan BE: pelanggan membatalkan pesanan yang SUDAH DIBAYAR (status Menunggu).
                            Tunai -> refund dikonfirmasi admin, QRIS -> refund otomatis Midtrans.
                            Tunai yang belum dibayar dibatalkan oleh kasir/admin. */}
                        {order.status === "Menunggu_pembayaran" &&
                          metodeBayar(order) === "CASH" && (
                            <p className={styles.infoKasir}>
                              Silakan beritahu ke kasir untuk membayar. Untuk membatalkan pesanan tunai, beritahu ke kasir.
                            </p>
                          )}
                        {order.status === "Menunggu" && sedangRefund(order) && (
                          <p className={styles.infoKasir}>
                            Menunggu konfirmasi pembatalan pesanan dari kasir.
                          </p>
                        )}
                        {order.status === "Menunggu" && !sedangRefund(order) && (
                          <div className={styles.footerBottomRow}>
                            <button
                              type="button"
                              className={styles.btnCancel}
                              onClick={() => handleBatalkan(order.id)}
                            >
                              Batalkan Pesanan
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className={styles.emptyTracking}>
                  <h3>Belum ada pesanan</h3>
                  <p>Silakan kembali ke menu untuk memesan.</p>

                  <Link
                    href="/home"
                    className={styles.btnKembaliMenu}
                  >
                    Kembali ke Menu
                  </Link>
                </div>
              )}
            </div>
          </div>

          <div className={styles.navBgWhite}></div>

          <nav className={styles.bottomNav}>
            <Link href="/home" className={styles.navItem} aria-label="Home">
              <i className="fa-solid fa-house-chimney"></i>
            </Link>

            <Link href="/cart" className={styles.navItem} aria-label="Keranjang">
              <i className="fa-solid fa-cart-shopping"></i>
            </Link>

            <Link
              href="/tracking"
              className={`${styles.navItem} ${styles.trackingNavActive}`}
              aria-label="Tracking"
            >
              <i className="fa-solid fa-file-lines"></i>
            </Link>
          </nav>
        </div>
      </div>
    </main>
  );
}
