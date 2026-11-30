"use client";
import { useEffect, useRef } from "react";
import { rupiah } from "@/lib/format";
import { useStore } from "@/lib/store";
import { getToken } from "@/services/api";
import { getOrdersAdmin } from "@/services/adminService";
import { cetakOtomatisAktif, mintaCetak, sudahTercetak, tandaiTercetak } from "@/lib/cetakOtomatis";

/* Memantau pesanan dari backend setiap beberapa detik lalu memunculkan
   notifikasi di layar admin (tanpa Firebase):
   - Pesanan Baru
   - Validasi Pembayaran Tunai (pesanan CASH belum dibayar)
   - Pembayaran Masuk (QRIS berhasil dibayar) */
const JEDA = 8000;
export const EVENT_PESANAN = "warungTupaja_pesananBerubah";

const meja = (o) => o.tableNumber ?? o.table?.number ?? o.table ?? "-";
const nama = (o) => o.customerName || "Pelanggan";

export default function PantauPesanan() {
  const { kirimNotifikasi } = useStore();
  const lama = useRef(null); // Map id -> { status, paymentStatus }

  useEffect(() => {
    let berhenti = false;

    async function cek() {
      if (!getToken()) return;
      let daftar;
      try {
        daftar = await getOrdersAdmin();
      } catch {
        return; // koneksi gagal: coba lagi di putaran berikutnya
      }
      if (berhenti || !Array.isArray(daftar)) return;

      const sebelum = lama.current;
      const sekarang = new Map(daftar.map((o) => [o.id, { status: o.status, paymentStatus: o.paymentStatus }]));
      lama.current = sekarang;
      if (!sebelum) return; // putaran pertama hanya mencatat, tidak memunculkan notifikasi

      let berubah = false;
      for (const o of daftar) {
        const dulu = sebelum.get(o.id);
        if (!dulu) {
          berubah = true;
          kirimNotifikasi({
            jenis: "pesanan",
            judul: "Pesanan Baru",
            pesan: `Meja ${meja(o)} · ${nama(o)} · ${rupiah(o.total)}`,
          });
          if (o.paymentMethod === "CASH" && o.status === "Menunggu_pembayaran") {
            kirimNotifikasi({
              jenis: "validasi",
              judul: "Validasi Pembayaran Tunai",
              pesan: `Meja ${meja(o)} menunggu pembayaran ${rupiah(o.total)} di kasir`,
            });
          }
          continue;
        }
        // QRIS: dari belum dibayar menjadi berhasil
        if (
          o.paymentMethod === "QRIS" &&
          dulu.status === "Menunggu_pembayaran" &&
          o.status !== "Menunggu_pembayaran" &&
          o.status !== "Batal"
        ) {
          berubah = true;
          kirimNotifikasi({
            jenis: "bayar",
            judul: "Pembayaran Masuk",
            pesan: `${rupiah(o.total)} dari ${nama(o)} (QRIS) · Meja ${meja(o)}`,
          });
          // QRIS sudah dibayar -> struk dicetak otomatis (Tunai dicetak manual oleh admin)
          if (cetakOtomatisAktif() && !sudahTercetak(o.id)) {
            tandaiTercetak(o.id);
            mintaCetak(o);
          }
        } else if (dulu.status !== o.status || dulu.paymentStatus !== o.paymentStatus) {
          berubah = true;
        }
      }
      // beri tahu halaman (Pesanan / Dashboard) supaya memuat ulang data
      if (berubah) window.dispatchEvent(new Event(EVENT_PESANAN));
    }

    cek();
    const t = setInterval(cek, JEDA);
    return () => {
      berhenti = true;
      clearInterval(t);
    };
  }, [kirimNotifikasi]);

  return null;
}
