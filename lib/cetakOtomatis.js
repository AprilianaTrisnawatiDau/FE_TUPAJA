/* Pengaturan & data untuk cetak struk otomatis (pesanan QRIS yang sudah dibayar). */
export const EVENT_CETAK = "warungTupaja_cetakStruk";
const KUNCI_AKTIF = "warungTupaja_cetakOtomatis";
const KUNCI_TERCETAK = "warungTupaja_strukTercetak";

/* Default: aktif */
export function cetakOtomatisAktif() {
  try {
    return localStorage.getItem(KUNCI_AKTIF) !== "0";
  } catch {
    return true;
  }
}
export function setCetakOtomatis(aktif) {
  try {
    localStorage.setItem(KUNCI_AKTIF, aktif ? "1" : "0");
  } catch {}
}

/* Catat id pesanan yang struknya sudah dicetak otomatis, supaya tidak dobel */
function bacaTercetak() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_TERCETAK) || "[]");
  } catch {
    return [];
  }
}
export function sudahTercetak(id) {
  return bacaTercetak().includes(id);
}
export function tandaiTercetak(id) {
  try {
    const daftar = [...bacaTercetak(), id].slice(-200);
    localStorage.setItem(KUNCI_TERCETAK, JSON.stringify(daftar));
  } catch {}
}

/* Ubah pesanan dari backend ke bentuk data struk */
export function keStruk(o) {
  const d = new Date(o.createdAt || Date.now());
  return {
    id: o.id,
    meja: o.tableNumber ?? o.table?.number ?? o.table,
    namaPembeli: o.customerName,
    nomorUrut: o.queue ?? "-",
    tanggal: d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    jam: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    metodeBayar: o.paymentMethod ?? o.paymentmethod ?? "-",
    tipe: (o.orderType ?? o.ordertype ?? "-").replaceAll("_", " "),
    items: (o.items ?? []).map((it) => ({
      menuId: it.menuId,
      nama: it.title,
      jumlah: it.quantity,
      harga: Number(it.subtotal) || 0,
      kategori: it.category ?? "-",
      catatan: it.note || "",
    })),
    total: o.total,
  };
}

/* Minta struk dicetak (ditangani komponen CetakOtomatis di layout admin) */
export function mintaCetak(order) {
  window.dispatchEvent(new CustomEvent(EVENT_CETAK, { detail: keStruk(order) }));
}
