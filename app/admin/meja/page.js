"use client";
import { ArrowLeft, Download, Plus } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { createTableAdmin, getTablesAdmin } from "@/services/adminService";

/* Kelola Meja: daftar meja + QR code tiap meja (untuk dicetak & ditempel di meja) */
function KartuMeja({ meja }) {
  const [gambar, setGambar] = useState("");
  const link = `${window.location.origin}/?qrToken=${encodeURIComponent(meja.qrToken)}`;

  useEffect(() => {
    QRCode.toDataURL(link, { width: 320, margin: 1 }).then(setGambar).catch(() => {});
  }, [link]);

  return (
    <div className="flex items-center gap-3 rounded-lg border-2 border-garis p-2.5">
      {gambar ? (
        <img src={gambar} alt={`QR meja ${meja.number}`} className="h-20 w-20 shrink-0" />
      ) : (
        <div className="h-20 w-20 shrink-0 rounded bg-gray-100" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold">Meja {String(meja.number).padStart(2, "0")}</p>
        <p className="text-[10px] text-teks-muda">Kode: {meja.qrToken}</p>
        <p className="truncate text-[9px] text-teks-muda">{link}</p>
        {gambar && (
          <a
            href={gambar}
            download={`QR-Meja-${meja.number}.png`}
            className="mt-1 inline-flex items-center gap-1 rounded bg-brand px-2 py-1 text-[10px] font-semibold text-white"
          >
            <Download className="h-3 w-3" /> Unduh QR
          </a>
        )}
      </div>
    </div>
  );
}

export default function MejaPage() {
  const [daftar, setDaftar] = useState([]);
  const [nomor, setNomor] = useState("");
  const [error, setError] = useState("");
  const [sudahDimuat, setSudahDimuat] = useState(false);

  async function muat() {
    try {
      setDaftar(await getTablesAdmin());
      setError("");
    } catch (e) {
      setError(
        /404|tidak ditemukan/i.test(e.message || "")
          ? "Endpoint /admin/tables belum ada di backend. Minta tim BE menambahkannya."
          : e.message || "Gagal memuat meja."
      );
    } finally {
      setSudahDimuat(true);
    }
  }

  useEffect(() => {
    const t = setTimeout(muat, 0);
    return () => clearTimeout(t);
  }, []);

  async function tambah() {
    setError("");
    if (!Number.isInteger(Number(nomor)) || Number(nomor) < 1) return setError("Nomor meja harus angka 1 atau lebih.");
    try {
      await createTableAdmin(nomor);
      setNomor("");
      muat();
    } catch (e) {
      setError(e.message || "Gagal menambah meja.");
    }
  }

  return (
    <main className="min-h-dvh bg-cream pb-28">
      <div className="px-5 pt-5 pb-10">
        <Link href="/admin/profile" className="flex items-center gap-2 text-[12px] font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-merah text-white">
            <ArrowLeft className="h-4 w-4" strokeWidth={2.8} />
          </span>
          Kelola Meja
        </Link>
      </div>

      <div className="-mt-6 min-h-[70dvh] space-y-3 rounded-t-[24px] bg-white px-5 pt-5">
        <div className="flex gap-2">
          <input
            type="number"
            min="1"
            value={nomor}
            onChange={(e) => setNomor(e.target.value)}
            placeholder="Nomor meja baru, contoh: 3"
            className="min-w-0 flex-1 rounded-lg border-2 border-garis px-3 py-2 text-[12px]"
          />
          <Button className="px-3 py-2 text-[11px]" onClick={tambah}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        </div>
        {error && <p className="text-[10.5px] font-medium text-merah">{error}</p>}

        {!sudahDimuat && <p className="py-4 text-center text-[11px] text-teks-muda">Memuat...</p>}
        {sudahDimuat && !error && !daftar.length && (
          <p className="py-4 text-center text-[11px] text-teks-muda">Belum ada meja.</p>
        )}
        {daftar.map((m) => (
          <KartuMeja key={m.id} meja={m} />
        ))}
      </div>
    </main>
  );
}
