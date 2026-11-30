"use client";
import { getToken } from "@/services/api";
import { useIsClient } from "@/hooks/useIsClient";
import { Star, Store, Info, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BottomNav from "@/components/layout/BottomNav";
import { DetailPesananModal, StrukModal } from "@/components/modals/OrderModals";
import SalesChart from "@/components/SalesChart";
import Button from "@/components/ui/Button";
import FilterDropdown from "@/components/ui/FilterDropdown";
import FoodImage from "@/components/ui/FoodImage";
import { Modal } from "@/components/ui/Modal";
import {
  getCategoriesAdmin,
  getDashboard,
  getOrdersAdmin,
  getStoreStatusAdmin,
  updateStoreStatusAdmin,
} from "@/services/adminService";
import { pad2, rupiah } from "@/lib/format";

/* Filter dropdown ("Hari"|"Minggu"|"Bulan") -> period backend */
const mapPeriode = { Hari: "today", Minggu: "week", Bulan: "month" };

const labelStatus = {
  Menunggu_pembayaran: { teks: "Belum Bayar", cls: "bg-merah-soft text-merah" },
  Menunggu: { teks: "Menunggu", cls: "bg-gray-200 text-gray-700" },
  Proses: { teks: "Proses", cls: "bg-brand-soft text-brand-dark" },
  Selesai: { teks: "Selesai", cls: "bg-hijau-soft text-hijau" },
  Batal: { teks: "Dibatalkan", cls: "bg-merah-soft text-merah" },
};

/* Format tanggal & jam pesanan */
const fmtTanggal = (d) =>
  new Date(d).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const fmtJam = (d) =>
  new Date(d).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

/* Filter "Hari": penjualan hari ini per jam (08.00 - 22.00) dari daftar pesanan.
   Dihitung sama seperti BE: pesanan tidak batal & pembayaran berhasil. */
function grafikPerJam(pesanan) {
  const hariIni = new Date().toDateString();
  const jamSekarang = new Date().getHours();
  const total = {};
  (pesanan || []).forEach((o) => {
    const t = new Date(o.createdAt);
    if (t.toDateString() !== hariIni || o.status === "Batal" || o.paymentStatus !== "Berhasil") return;
    total[t.getHours()] = (total[t.getHours()] || 0) + Number(o.total || 0);
  });
  const mulai = Math.min(8, ...Object.keys(total).map(Number));
  const akhir = Math.max(22, ...Object.keys(total).map(Number));
  return Array.from({ length: akhir - mulai + 1 }, (_, i) => {
    const jam = mulai + i;
    return { label: String(jam).padStart(2, "0"), total: total[jam] || 0, kosong: jam > jamSekarang };
  });
}

/* Ubah pesanan backend menjadi bentuk yang dipahami DetailPesananModal / StrukModal */
function keModal(o) {
  return {
    ...o,
    meja: o.tableNumber ?? o.table?.number ?? o.table,
    user: o.customerName,
    namaPembeli: o.customerName,
    nomorUrut: o.queue ?? "-",
    tanggal: fmtTanggal(o.createdAt),
    jam: fmtJam(o.createdAt),
    metodeBayar: o.paymentMethod ?? "-",
    tipe: (o.orderType ?? "-").replaceAll("_", " "),
    items: (o.items ?? []).map((it) => ({
      menuId: it.menuId,
      nama: it.menuName ?? it.title,
      jumlah: it.quantity,
      harga: Number(it.subtotal) || 0, // agar total = jumlah subtotal
      kategori: it.category ?? "-",
      catatan: "",
    })),
    total: o.total,
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const isClient = useIsClient();
  const [periode, setPeriode] = useState("Bulan");
  const [dashboard, setDashboard] = useState(null);
  const [warungBuka, setWarungBuka] = useState(true);
  const [error, setError] = useState("");
  const [idMinuman, setIdMinuman] = useState([]);
  const [modalTutup, setModalTutup] = useState(null);
  const [detail, setDetail] = useState(null);
  const [grafikJam, setGrafikJam] = useState([]);
  const [struk, setStruk] = useState(null);

  // Cek token, redirect ke /login jika tidak ada
  useEffect(() => {
    if (!getToken()) router.push("/login");
  }, [router]);

  // Muat data dashboard + status warung dari backend
  useEffect(() => {
    let batal = false;
    async function muat() {
      try {
        const [d, status, kategori, semuaPesanan] = await Promise.all([
          getDashboard(mapPeriode[periode] ?? "month"),
          getStoreStatusAdmin(),
          getCategoriesAdmin().catch(() => []),
          periode === "Hari" ? getOrdersAdmin().catch(() => []) : Promise.resolve([]),
        ]);
        if (batal) return;
        if (periode === "Hari") setGrafikJam(grafikPerJam(semuaPesanan));
        // id kategori minuman, agar Best Seller hanya berisi makanan
        setIdMinuman((kategori || []).filter((k) => /minum/i.test(k.name)).map((k) => k.id));
        setDashboard(d);
        setWarungBuka(status);
        setError("");
      } catch (e) {
        console.error(e);
        if (!batal) setError("Gagal memuat data dashboard.");
      }
    }
    if (getToken()) muat();
    // muat ulang saat ada pesanan baru / berubah (dari PantauPesanan)
    window.addEventListener("warungTupaja_pesananBerubah", muat);
    return () => {
      batal = true;
      window.removeEventListener("warungTupaja_pesananBerubah", muat);
    };
  }, [periode]);

  /* Buka / tutup warung via backend */
  async function ubahStatusWarung(isOpen) {
    setError("");
    try {
      const status = await updateStoreStatusAdmin(isOpen);
      setWarungBuka(status);
    } catch (e) {
      console.error(e);
      setError(`Gagal mengubah status warung: ${e.message || "coba lagi"}`);
    }
    // selalu cocokkan dengan status asli di BE
    try {
      const asli = await getStoreStatusAdmin();
      if (typeof asli === "boolean") {
        setWarungBuka(asli);
        if (asli === isOpen) setError("");
      }
    } catch {}
  }

  const bestSeller = (dashboard?.bestSellerMenu ?? [])
    .filter((m) => !idMinuman.includes(m.categoryId))
    .slice(0, 3);
  const terbaru = (dashboard?.newestOrder ?? []).filter((p) => p.status !== "Batal").slice(0, 4);
  const grafik = periode === "Hari" ? grafikJam : (dashboard?.graphic?.salesOverview ?? []);

  if (!isClient || !getToken()) {
    // token check di atas sudah redirect, cukup render kosong singkat
    return null;
  }

  return (
    <main className="min-h-dvh">
      <header className="bg-brand px-5 pt-6 pb-12 text-white">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="anim-head text-[22px] font-bold">Dashboard</h1>
            <p className="anim-head-2 max-w-[230px] text-[11px] leading-snug text-white/90">
              Pantau penjualan dan pesanan warung secara berkala.
            </p>
          </div>
          <div className="stagger flex gap-1.5 pt-1">
            <button
              onClick={() => setModalTutup(warungBuka ? "konfirmasi" : "ditutup")}
              className="press flex h-6 w-6 items-center justify-center rounded-md bg-white text-teks hover:scale-110"
              aria-label="Tutup warung"
            >
              <Store className="h-4 w-4" strokeWidth={2.4} />
            </button>
            <Link
              href="/admin/profile"
              className="press flex h-6 w-6 items-center justify-center rounded-md bg-white text-teks hover:scale-110"
              aria-label="Profile"
            >
              <UserRound className="h-4 w-4" strokeWidth={2.6} />
            </Link>
          </div>
        </div>
      </header>

      <div className="anim-sheet relative -mt-7 rounded-t-[26px] bg-white px-4 pt-4">
        {error && (
          <p className="mb-2 rounded-md bg-merah-soft px-3 py-1.5 text-[10px] font-semibold text-merah">{error}</p>
        )}
        {!warungBuka && (
          <button
            onClick={() => setModalTutup("ditutup")}
            className="animate-pop press mb-3 flex w-full items-center justify-between rounded-lg bg-merah-soft px-3 py-2 text-[10.5px] font-semibold text-merah"
          >
            <span>Warung sedang ditutup</span>
            <span className="underline">Buka kembali</span>
          </button>
        )}

        {!dashboard ? (
          <p className="py-8 text-center text-[11px] text-teks-muda">Memuat...</p>
        ) : (
          <>
            {/* Grafik */}
            <section className="anim-fade-up rounded-xl border-2 border-garis p-3">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[12px] font-bold">Grafik Penjualan</h2>
                <FilterDropdown value={periode} onChange={setPeriode} />
              </div>
              <div className="rounded-lg border border-garis p-2">
                <p className="text-[7px] font-semibold text-teks-muda">
                  {{ Hari: "Hari ini · per jam", Minggu: "Minggu ini", Bulan: "Bulan ini" }[periode] ?? periode}
                </p>
                <SalesChart periode={periode} data={grafik} />
              </div>
            </section>

            <hr className="my-4 border-t-2 border-brand/60" />

            {/* Best seller */}
            <section>
              <h2 className="mb-2 flex items-center gap-1 text-[12px] font-bold">
                <Star className="h-4 w-4 fill-brand text-brand" /> Menu Best Seller
              </h2>
              <div className="stagger grid grid-cols-3 gap-2.5">
                {bestSeller.map((m) => (
                  <div key={m.id} className="press group overflow-hidden rounded-lg border-2 border-brand p-1.5">
                    <div className="overflow-hidden rounded-md">
                      <FoodImage
                        src={m.coverImage}
                        alt={m.title}
                        className="aspect-square w-full rounded-md transition duration-500 group-hover:scale-110"
                      />
                    </div>
                    <p className="mt-1 text-[8.5px] leading-tight font-bold">{m.title}</p>
                    <p className="text-right text-[7px] text-teks-muda">Terjual {m.totalTerjual}</p>
                  </div>
                ))}
              </div>
            </section>

            <hr className="my-4 border-t-2 border-brand/60" />

            {/* Pesanan terbaru */}
            <section>
              <h2 className="mb-2 text-[12px] font-bold">Pesanan Terbaru</h2>
              <div className="stagger space-y-3">
                {terbaru.map((p) => {
                  const st = labelStatus[p.status] ?? { teks: p.status, cls: "bg-gray-200 text-gray-700" };
                  return (
                    <div key={p.id} className="press rounded-lg border-2 border-brand p-2.5">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-merah text-[9px] font-bold text-white">
                            {pad2(p.queue)}
                          </span>
                          <span className="text-[11px] font-bold">No Meja {pad2(p.tableNumber)}</span>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-bold">{rupiah(p.total)}</p>
                          <p className="text-[7.5px] text-teks-muda">{fmtJam(p.createdAt)}</p>
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center justify-between">
                        <p className="text-[9.5px]">
                          {p.totalQuantity} item - {p.totalMenuType} Jenis Menu
                        </p>
                        <span className={`rounded px-3 py-0.5 text-[8.5px] font-semibold ${st.cls}`}>{st.teks}</span>
                      </div>
                      <button
                        onClick={() => router.push(`/admin/pesanan?order=${p.id}`)}
                        className="mt-2 w-full rounded-md border border-garis py-1 text-[9px] text-gray-600 transition hover:border-brand hover:bg-brand-soft hover:text-brand-dark active:scale-[0.98]"
                      >
                        Lihat Detail Pesanan
                      </button>
                    </div>
                  );
                })}
                {!terbaru.length && (
                  <p className="py-6 text-center text-[11px] text-teks-muda">Belum ada pesanan.</p>
                )}
              </div>
            </section>
          </>
        )}
      </div>

      <BottomNav />

      {/* Modal konfirmasi tutup warung */}
      <Modal
        open={modalTutup === "konfirmasi"}
        onClose={() => setModalTutup(null)}
        className="relative max-w-[280px] text-center"
      >
        <button onClick={() => setModalTutup(null)} className="absolute top-3 right-3" aria-label="Tutup">
          <img src="/images/ikon/silang.png" alt="" className="h-4 w-4 object-contain" />
        </button>
        <img src="/images/ikon/warung-buka.png" alt="" className="anim-wiggle mx-auto h-12 w-auto" />
        <h3 className="mt-1 text-[15px] font-bold">Tutup Warung</h3>
        <p className="text-[10.5px] text-gray-600">Apakah anda yakin ingin menutup warung?</p>
        <div className="mt-3 flex gap-1.5 rounded-md bg-brand-soft p-2 text-left text-[9px] leading-snug text-gray-700">
          <Info className="mt-px h-3.5 w-3.5 shrink-0 text-brand-dark" />
          Pastikan semua pesanan selesai dan tidak ada transaksi yang sedang berlangsung.
        </div>
        <div className="mt-3 flex justify-center gap-3">
          <Button variant="abu" className="min-w-[80px] py-1.5 text-[10.5px]" onClick={() => setModalTutup(null)}>
            Batal
          </Button>
          <Button
            variant="merah"
            className="min-w-[80px] py-1.5 text-[10.5px]"
            onClick={() => {
              ubahStatusWarung(false);
              setModalTutup("ditutup");
            }}
          >
            Tutup Warung
          </Button>
        </div>
      </Modal>

      {/* Modal warung ditutup */}
      <Modal
        open={modalTutup === "ditutup"}
        onClose={() => setModalTutup(null)}
        className="relative max-w-[280px] text-center"
      >
        <button onClick={() => setModalTutup(null)} className="absolute top-3 right-3" aria-label="Tutup">
          <img src="/images/ikon/silang.png" alt="" className="h-4 w-4 object-contain" />
        </button>
        <img src="/images/ikon/warung-tutup.png" alt="" className="anim-wiggle mx-auto h-12 w-auto" />
        <h3 className="mt-1 text-[15px] font-bold">Warung Ditutup</h3>
        <p className="text-[10px] leading-snug text-gray-600">
          Warung saat ini tidak menerima pesanan. Silakan buka kembali warung saat sudah siap menerima pesanan lagi.
        </p>
        <Button
          className="mt-3 px-4 py-1.5 text-[10.5px]"
          onClick={() => {
            ubahStatusWarung(true);
            setModalTutup(null);
          }}
        >
          Buka Kembali Warung
        </Button>
      </Modal>

      <DetailPesananModal
        pesanan={detail}
        onClose={() => setDetail(null)}
        onCetak={() => {
          setStruk(detail);
          setDetail(null);
        }}
      />
      <StrukModal pesanan={struk} onClose={() => setStruk(null)} />
    </main>
  );
}
