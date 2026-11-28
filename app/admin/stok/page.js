"use client";
import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import BottomNav from "@/components/layout/BottomNav";
import PageHeader from "@/components/layout/PageHeader";
import Button from "@/components/ui/Button";
import FoodImage from "@/components/ui/FoodImage";
import { Modal, SuccessPopup } from "@/components/ui/Modal";
import { cn } from "@/lib/format";
import { getStocksAdmin, updateStockAdmin } from "@/services/adminService";

/* Peta status stok dari backend -> kelas warna badge */
const clsStatusStok = {
  Habis: "bg-merah-soft text-merah",
  Menipis: "bg-brand-soft text-brand-dark",
  Tersedia: "bg-hijau-soft text-hijau",
};

export default function StokPage() {
  const [stokList, setStokList] = useState([]); // data dari /admin/stock
  const [error, setError] = useState("");
  const [cari, setCari] = useState("");
  const [filter, setFilter] = useState("semua"); // "semua" atau nama kategori
  const [edit, setEdit] = useState(null);
  const [jumlah, setJumlah] = useState("0");
  const [sukses, setSukses] = useState(false);
  const [sudahDimuat, setSudahDimuat] = useState(false);

  // Muat data stok dari backend
  async function muatStok() {
    try {
      const data = await getStocksAdmin();
      setStokList(Array.isArray(data) ? data : []);
      setError("");
    } catch (e) {
      console.error(e);
      setError("Gagal memuat data stok.");
    } finally {
      setSudahDimuat(true);
    }
  }
  useEffect(() => {
    // defer agar setState tidak dipanggil sinkron di body effect
    const t = setTimeout(muatStok, 0);
    return () => clearTimeout(t);
  }, []);

  const daftarKategori = [...new Set(stokList.map((s) => s.category).filter(Boolean))];
  const daftar = stokList.filter(
    (s) =>
      (filter === "semua" || s.category === filter) &&
      s.menuTitle?.toLowerCase().includes(cari.toLowerCase()),
  );

  // Simpan perubahan stok ke backend
  async function simpanStok() {
    try {
      await updateStockAdmin(edit.menuId, Math.max(0, Number(jumlah) || 0));
      await muatStok();
      setSukses(true);
    } catch (e) {
      console.error(e);
      setError("Gagal memperbarui stok.");
    }
    setEdit(null);
  }

  return (
    <main className="min-h-dvh">
      <PageHeader
        title="Kelola Stok"
        subtitle="Pantau dan atur ketersediaan stok menu."
        search={cari}
        onSearch={setCari}
        searchPlaceholder="Cari"
      >
        {error && (
          <p className="mb-2 rounded-md bg-merah-soft px-3 py-1.5 text-[10px] font-semibold text-merah">{error}</p>
        )}

        {/* Chip kategori */}
        <div className="no-scrollbar -mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
          {[{ id: "semua", nama: "Semua" }, ...daftarKategori.map((n) => ({ id: n, nama: n }))].map((k) => (
            <button
              key={k.id}
              onClick={() => setFilter(k.id)}
              className={cn(
                "shrink-0 rounded-full border-2 px-4 py-1 text-[10.5px] font-semibold transition-all duration-200 active:scale-95",
                filter === k.id ? "border-brand bg-brand text-white" : "border-garis bg-white",
              )}
            >
              {k.nama}
            </button>
          ))}
        </div>

        <div className="stagger mt-3 space-y-2.5 px-5" key={filter + cari}>
          {daftar.map((s) => (
            <button
              key={s.menuId}
              onClick={() => {
                setEdit(s);
                setJumlah(String(s.stock));
              }}
              className="press flex w-full items-center gap-3 rounded-lg border-2 border-garis p-2 text-left hover:border-brand/60"
            >
              <FoodImage src={s.coverImage} alt={s.menuTitle} className="h-11 w-11 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold">{s.menuTitle}</p>
                <p className="text-[8.5px] text-teks-muda">{s.category}</p>
                <p className="text-[9px]">Stok : {s.stock} Porsi</p>
              </div>
              <span className={cn("rounded px-2.5 py-0.5 text-[8.5px] font-semibold", clsStatusStok[s.stockStatus])}>
                {s.stockStatus}
              </span>
              <ChevronRight className="h-4 w-4 text-gray-500" />
            </button>
          ))}
          {!daftar.length && (
            <p className="py-8 text-center text-[11px] text-teks-muda">
              {!sudahDimuat ? "Memuat..." : stokList.length ? "Menu tidak ditemukan." : "Belum ada menu. Tambahkan menu dulu di halaman Menu."}
            </p>
          )}
        </div>
      </PageHeader>

      <BottomNav />

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit Stok" className="max-w-[310px]">
        {edit && (
          <>
            <div className="flex items-center gap-3">
              <FoodImage
                src={edit.coverImage}
                alt={edit.menuTitle}
                className="h-[84px] w-[84px] shrink-0 rounded-lg border-2 border-garis"
              />
              <div>
                <p className="text-[13px] font-bold">{edit.menuTitle}</p>
                <p className="mt-3 text-[10px] font-semibold">Jumlah Stok</p>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={jumlah}
                    onChange={(e) => setJumlah(e.target.value)}
                    className="w-20 rounded-md border border-garis px-2 py-1 text-[11px] font-semibold outline-none focus:border-brand"
                  />
                  <span className="text-[10px]">Porsi</span>
                </div>
              </div>
            </div>
            <Button className="mt-4 w-full py-1.5 text-[11px]" onClick={simpanStok}>
              Perbarui Stok
            </Button>
          </>
        )}
      </Modal>

      <SuccessPopup open={sukses} text="Stok Berhasil Diperbarui!" onDone={() => setSukses(false)} />
    </main>
  );
}
