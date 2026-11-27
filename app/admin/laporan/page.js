"use client";
import { BadgeDollarSign, ClipboardList, Printer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import LaporanPrint from "@/components/LaporanPrint";
import BottomNav from "@/components/layout/BottomNav";
import PageHeader from "@/components/layout/PageHeader";
import FilterDropdown from "@/components/ui/FilterDropdown";
import { getOrdersAdmin } from "@/services/adminService";
import { rupiah } from "@/lib/format";

const teksPeriode = {
  Hari: { periode: "Hari ini", pemasukan: "Pemasukan hari ini", pesanan: "Total Pesanan (hari)" },
  Minggu: { periode: "Minggu ini", pemasukan: "Pemasukan minggu ini", pesanan: "Total Pesanan (minggu)" },
  Bulan: { periode: "Bulan ini", pemasukan: "Pemasukan bulan ini", pesanan: "Total Pesanan (bulan)" },
};

// Hitung batas awal periode (Hari/Minggu/Bulan) dari tanggal sekarang
function batasAwal(periode) {
  const now = new Date();
  if (periode === "Hari") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return d;
  }
  if (periode === "Minggu") {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // mulai Senin
    d.setHours(0, 0, 0, 0);
    return d;
  }
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

export default function LaporanPage() {
  const [periode, setPeriode] = useState("Bulan");
  const [cari, setCari] = useState("");
  const [orders, setOrders] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [pesan, setPesan] = useState("");
  const [cetak, setCetak] = useState(null);

  // Muat semua pesanan dari backend (laporan dihitung di sisi klien)
  useEffect(() => {
    let aktif = true;
    async function muat() {
      try {
        setMemuat(true);
        const data = await getOrdersAdmin();
        if (aktif) setOrders(Array.isArray(data) ? data : []);
      } catch (e) {
        console.error(e);
        if (aktif) setPesan("Gagal memuat laporan penjualan.");
      } finally {
        if (aktif) setMemuat(false);
      }
    }
    muat();
    return () => {
      aktif = false;
    };
  }, []);

  // Agregasi penjualan per menu untuk periode terpilih
  const laporan = useMemo(() => {
    const awal = batasAwal(periode);
    const map = new Map();
    let totalPesanan = 0;
    orders.forEach((o) => {
      const tgl = new Date(o.createdAt);
      // Hanya pesanan yang sudah selesai / pembayaran berhasil pada periode ini
      if (tgl < awal) return;
      if (o.status === "Batal") return;
      if (o.status !== "Selesai" && o.paymentStatus !== "Berhasil") return;
      totalPesanan += 1;
      // BE mengirim daftar item di field "items"; angka dari BE berupa string
      (o.items || o.orderItems || []).forEach((it) => {
        const m = map.get(it.title) || { nama: it.title, porsi: 0, pendapatan: 0 };
        m.porsi += Number(it.quantity || 0);
        m.pendapatan += Number(it.subtotal || 0);
        map.set(it.title, m);
      });
    });
    return { rows: [...map.values()].sort((a, b) => b.pendapatan - a.pendapatan), totalPesanan };
  }, [orders, periode]);

  const semua = laporan.rows;
  const rows = semua.filter((r) => r.nama.toLowerCase().includes(cari.toLowerCase()));
  const total = semua.reduce((s, r) => s + r.pendapatan, 0);
  const t = teksPeriode[periode];

  // Siapkan data cetak (tanggal dihitung saat tombol ditekan)
  function cetakLaporan() {
    const now = new Date();
    const tgl = (d, opt) => d.toLocaleDateString("id-ID", opt);
    const lengkap = { day: "numeric", month: "long", year: "numeric" };
    let rentang;
    if (periode === "Hari") {
      rentang = tgl(now, { weekday: "long", ...lengkap });
    } else if (periode === "Minggu") {
      const senin = new Date(now);
      senin.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      const minggu = new Date(senin);
      minggu.setDate(senin.getDate() + 6);
      rentang = `${tgl(senin, lengkap)} – ${tgl(minggu, lengkap)}`;
    } else {
      const awal = new Date(now.getFullYear(), now.getMonth(), 1);
      const akhir = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      rentang = `${tgl(awal, lengkap)} – ${tgl(akhir, lengkap)}`;
    }
    const namaBulan = tgl(now, { month: "long", year: "numeric" });
    setCetak({
      judulPeriode: { Hari: "Laporan Harian", Minggu: "Laporan Mingguan", Bulan: `Laporan Bulanan · ${namaBulan}` }[periode],
      rentang: `Periode: ${rentang}`,
      dicetak: {
        tanggal: tgl(now, lengkap),
        jam: now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      },
      rows: semua,
      totalPesanan: laporan.totalPesanan,
      namaFile: `Laporan-Penjualan-${periode}-${tgl(now, { day: "2-digit", month: "2-digit", year: "numeric" }).replace(/\//g, "-")}`,
    });
  }

  // Setelah dokumen cetak tampil -> buka dialog print / simpan PDF
  useEffect(() => {
    if (!cetak) return;
    const judulLama = document.title;
    document.title = cetak.namaFile; // jadi nama file PDF
    document.body.classList.add("mencetak-laporan");
    const selesai = () => {
      document.body.classList.remove("mencetak-laporan");
      document.title = judulLama;
      setCetak(null);
    };
    window.addEventListener("afterprint", selesai, { once: true });
    const timer = setTimeout(() => window.print(), 300);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("afterprint", selesai);
    };
  }, [cetak]);

  if (memuat) {
    return (
      <main className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-teks-muda">Memuat...</p>
      </main>
    );
  }
  return (
    <main className="min-h-dvh">
      <PageHeader
        title="Kelola Laporan"
        subtitle="Pantau dan evaluasi penjualan warung."
        search={cari}
        onSearch={setCari}
      >
        <div className="px-5">
          {pesan && <p className="mb-2 rounded bg-merah/10 px-2 py-1 text-[10px] text-merah">{pesan}</p>}

          {/* Kartu ringkasan */}
          <div className="-mt-1 grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2 rounded-lg border-2 border-garis px-2 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-merah text-white">
                <BadgeDollarSign className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] leading-tight font-bold">{rupiah(total)}</p>
                <p className="text-[7.5px]">{t.pemasukan}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-lg border-2 border-garis px-2 py-1.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-merah text-white">
                <ClipboardList className="h-4 w-4" />
              </span>
              <div>
                <p className="text-[12px] leading-tight font-bold">{laporan.totalPesanan}</p>
                <p className="text-[7.5px]">{t.pesanan}</p>
              </div>
            </div>
          </div>

          <hr className="-mx-5 my-3 border-garis" />

          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[13px] font-bold">Laporan Penjualan</h2>
              <p className="text-[10px] text-teks-muda">Periode : {t.periode}</p>
            </div>
            <div className="no-print">
              <FilterDropdown value={periode} onChange={setPeriode} />
            </div>
          </div>

          {/* Tabel */}
          <div className="mt-2 rounded-lg border-2 border-garis">
            <div className="flex justify-between border-b border-garis px-2.5 py-1 text-[7.5px] text-teks-muda">
              <span>Nama Menu</span>
              <span>Pendapatan</span>
            </div>
            {/* maksimal ±6 baris terlihat, sisanya digulir di dalam tabel */}
            <div className="max-h-[265px] overflow-y-auto">
            {rows.map((r) => (
              <div
                key={r.nama}
                className="flex items-center justify-between border-b border-garis px-2.5 py-1.5 last:border-0"
              >
                <div>
                  <p className="text-[10px] font-bold">{r.nama}</p>
                  <p className="text-[7.5px] text-teks-muda">{r.porsi} Porsi</p>
                </div>
                <p className="text-[10px] font-bold">{rupiah(r.pendapatan)}</p>
              </div>
            ))}
            </div>
            {!rows.length && <p className="py-4 text-center text-[10px] text-teks-muda">Menu tidak ditemukan.</p>}
          </div>

          <div className="mt-3 rounded-lg bg-brand px-3 py-2 text-white">
            <p className="text-[11px]">Total Pendapatan</p>
            <p className="text-[12px] font-bold">{rupiah(total)}</p>
          </div>

          <div className="no-print mt-2.5 mb-6 flex justify-end">
            <button
              onClick={cetakLaporan}
              className="flex items-center gap-1 rounded-md bg-brand px-2.5 py-1 text-[9.5px] font-semibold text-white hover:bg-brand-dark"
            >
              <Printer className="h-3.5 w-3.5" /> Cetak Laporan
            </button>
          </div>
        </div>
      </PageHeader>

      <BottomNav />
      <LaporanPrint info={cetak} />
    </main>
  );
}
