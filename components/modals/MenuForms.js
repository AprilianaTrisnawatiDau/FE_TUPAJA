"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { Input, Label, inputCls } from "@/components/ui/Field";
import ImageUpload from "@/components/ui/ImageUpload";
import { Modal } from "@/components/ui/Modal";
import {
  createCategoryForm,
  createMenuForm,
  getCategoriesAdmin,
  updateCategoryForm,
  updateMenuForm,
} from "@/services/adminService";
/* ===== Tambah / Edit Kategori ===== */
export function KategoriFormModal({ open, data, onClose, onSaved }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={data ? "Edit Kategori" : "Tambah Kategori Baru"}
      className="max-w-[300px]"
    >
      <KategoriForm data={data} onSaved={onSaved} />
    </Modal>
  );
}
/* isi form dipasang ulang setiap modal dibuka -> state awal selalu segar */
function KategoriForm({ data, onSaved }) {
  const [nama, setNama] = useState(data?.name ?? "");
  const [gambar, setGambar] = useState(data?.coverImage); // string (URL lama) atau File baru
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);
  async function simpan() {
    setError("");
    if (!nama.trim()) return setError("Nama kategori wajib diisi.");
    const fd = new FormData();
    fd.append("name", nama.trim());
    if (gambar instanceof File) fd.append("coverImage", gambar);
    setMenyimpan(true);
    try {
      const hasil = data ? await updateCategoryForm(data.id, fd) : await createCategoryForm(fd);
      if (hasil && hasil.status === false) throw new Error(hasil.message || "Gagal menyimpan kategori");
      onSaved(data ? "Kategori Berhasil Diperbarui!" : "Kategori Berhasil Tersimpan!");
    } catch (e) {
      console.error(e);
      setError(typeof e.message === "string" ? e.message : "Gagal menyimpan kategori.");
    } finally {
      setMenyimpan(false);
    }
  }
  return (
    <>
      <ImageUpload value={gambar} onChange={setGambar} />
      <Input
        className="mt-4"
        label="Nama Kategori"
        value={nama}
        onChange={(e) => setNama(e.target.value)}
        placeholder="Contoh: Bakso"
      />
      {error && <p className="mt-1 text-[10px] text-merah">{error}</p>}
      <Button className="mt-4 w-full py-1.5 text-[11px]" onClick={simpan} disabled={menyimpan}>
        {data ? "Perbarui Kategori" : "Simpan Kategori"}
      </Button>
    </>
  );
}
/* ===== Tambah / Edit Menu ===== */
export function MenuFormModal({ open, data, defaultKategori, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title={data ? "Edit Menu" : "Tambah Menu Baru"} className="max-w-[300px]">
      <MenuForm data={data} defaultKategori={defaultKategori} onSaved={onSaved} />
    </Modal>
  );
}
function MenuForm({ data, defaultKategori, onSaved }) {
  const [kategori, setKategori] = useState([]); // daftar kategori dari backend
  const [nama, setNama] = useState(data?.title ?? "");
  const [kategoriId, setKategoriId] = useState(data?.categoryId ?? defaultKategori ?? "");
  const [harga, setHarga] = useState(data ? `Rp ${Number(data.price).toLocaleString("id-ID")}` : "");
  const [gambar, setGambar] = useState(data?.coverImage); // string (URL lama) atau File baru
  const [error, setError] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  // Muat kategori dari backend untuk dropdown
  useEffect(() => {
    async function muat() {
      try {
        const daftar = (await getCategoriesAdmin()) || [];
        setKategori(daftar);
        // belum ada pilihan -> pilih kategori pertama otomatis
        setKategoriId((lama) => lama || daftar[0]?.id || "");
      } catch (e) {
        console.error(e);
        setError("Gagal memuat kategori: " + (e.message || "periksa koneksi ke server"));
      }
    }
    muat();
  }, []);
  async function simpan() {
    setError("");
    const angka = Number(harga.replace(/\D/g, ""));
    if (!nama.trim() || !kategoriId || !angka) return setError("Nama, kategori, dan harga wajib diisi.");
    const fd = new FormData();
    fd.append("categoryId", String(kategoriId));
    fd.append("title", nama.trim());
    fd.append("price", String(angka));
    if (gambar instanceof File) fd.append("coverImage", gambar);
    setMenyimpan(true);
    try {
      const hasil = data ? await updateMenuForm(data.id, fd) : await createMenuForm(fd);
      if (hasil && hasil.status === false) throw new Error(hasil.message || "Gagal menyimpan menu");
      onSaved(data ? "Menu Berhasil Diperbarui!" : "Menu Berhasil Tersimpan!");
    } catch (e) {
      console.error(e);
      setError(typeof e.message === "string" ? e.message : "Gagal menyimpan menu.");
    } finally {
      setMenyimpan(false);
    }
  }
  return (
    <>
      <ImageUpload value={gambar} onChange={setGambar} />
      <div className="mt-4 space-y-2.5">
        <Input
          label="Nama Menu"
          value={nama}
          onChange={(e) => setNama(e.target.value)}
          placeholder="Contoh: Bakso Campur"
        />
        <div>
          <Label>Kategori Menu</Label>
          <select value={kategoriId} onChange={(e) => setKategoriId(e.target.value)} className={inputCls}>
            <option value="" disabled>
              {kategori.length ? "Pilih kategori" : "Belum ada kategori, tambahkan dulu"}
            </option>
            {kategori.map((k) => (
              <option key={k.id} value={k.id}>
                {k.name}
              </option>
            ))}
          </select>
        </div>
        <Input
          label="Harga Menu"
          inputMode="numeric"
          value={harga}
          onChange={(e) => {
            const n = e.target.value.replace(/\D/g, "");
            setHarga(n ? `Rp ${Number(n).toLocaleString("id-ID")}` : "");
          }}
          placeholder="Rp 15.000"
        />
      </div>
      {error && <p className="mt-1 text-[10px] text-merah">{error}</p>}
      <Button className="mt-4 w-full py-1.5 text-[11px]" onClick={simpan} disabled={menyimpan}>
        {data ? "Perbarui Menu" : "Simpan Menu"}
      </Button>
    </>
  );
}
