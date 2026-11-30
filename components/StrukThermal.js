"use client";
/* =========================================================
   Struk khusus printer thermal 58 mm (lebar cetak ±48 mm).
   Tidak tampil di layar; hanya dicetak saat tombol
   "Cetak Struk" ditekan (lihat StrukModal di OrderModals.js).
   - Teks hitam pekat & tebal, tanpa warna abu-abu (thermal
     hanya bisa mencetak hitam, abu-abu jadi pudar).
   - Ukuran kertas 58 mm x panjang otomatis, tanpa margin,
     jadi tulisan tidak mengecil seperti PDF A4.
   ========================================================= */
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { INFO_WARUNG } from "@/lib/data";
import { pad2, rupiah } from "@/lib/format";

const garis = <div className="st-garis" />;

function Baris({ kiri, kanan, tebal }) {
  return (
    <div className={tebal ? "st-baris st-tebal" : "st-baris"}>
      <span>{kiri}</span>
      <span>{kanan}</span>
    </div>
  );
}

export default function StrukThermal({ pesanan }) {
  const ref = useRef(null);
  const [tinggiMm, setTinggiMm] = useState(120);
  // Panjang kertas = panjang isi struk, supaya tidak ada kertas kosong terbuang
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ukur = () => {
      const px = ref.current?.scrollHeight || 0;
      if (px) setTinggiMm(Math.ceil((px * 25.4) / 96) + 2);
    };
    ukur();
    window.addEventListener("beforeprint", ukur);
    return () => window.removeEventListener("beforeprint", ukur);
  }, [pesanan]);

  if (!pesanan || typeof document === "undefined") return null;
  const p = pesanan;
  const items = p.items ?? [];
  const total = Number(p.total ?? items.reduce((s, i) => s + (Number(i.harga) || 0), 0));
  const meja = p.meja != null && p.meja !== "" ? pad2(p.meja) : "-";

  return createPortal(
    <div className="struk-thermal" ref={ref}>
      {/* @page hanya aktif selama struk ini ada di halaman */}
      <style>{`@media print { @page { size: 58mm ${tinggiMm}mm; margin: 0; } }`}</style>

      <div className="st-tengah">
        <p className="st-nama">{INFO_WARUNG.nama.toUpperCase()}</p>
        <p>{INFO_WARUNG.alamat}</p>
        <p>{INFO_WARUNG.telp}</p>
      </div>
      {garis}
      <Baris kiri="No. Urut" kanan={p.nomorUrut ?? "-"} />
      <Baris kiri="Meja" kanan={meja} />
      <Baris kiri="Nama" kanan={p.namaPembeli ?? p.user ?? "-"} />
      <Baris kiri="Tipe" kanan={p.tipe ?? "-"} />
      <p>{p.tanggal}</p>
      <p>Jam {p.jam}</p>
      {garis}
      {items.map((it, i) => {
        const satuan = it.jumlah ? Math.round((it.harga || 0) / it.jumlah) : it.harga;
        return (
          <div key={`${it.menuId}-${i}`} className="st-item">
            <p className="st-tebal">{it.nama}</p>
            <Baris kiri={`${it.jumlah} x ${rupiah(satuan, false)}`} kanan={rupiah(it.harga, false)} />
            {it.catatan ? <p>Catatan: {it.catatan}</p> : null}
          </div>
        );
      })}
      {garis}
      <Baris kiri="TOTAL" kanan={rupiah(total, false)} tebal />
      <Baris kiri="Bayar" kanan={p.metodeBayar === "CASH" ? "Tunai" : p.metodeBayar ?? "-"} />
      {garis}
      <div className="st-tengah">
        <p className="st-tebal">Terima kasih</p>
        <p>Kritik &amp; saran bisa langsung disampaikan ke penjual</p>
      </div>
      {/* ruang kosong supaya struk bisa disobek */}
      <div style={{ height: "10mm" }} />
    </div>,
    document.body
  );
}
