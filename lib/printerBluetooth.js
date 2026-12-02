"use client";
/* =========================================================
   Cetak struk LANGSUNG ke printer thermal Bluetooth (BLE)
   dari Chrome Android, tanpa jendela print & tanpa RawBT.
   - Admin menekan "Sambungkan Printer" sekali setiap halaman
     admin dibuka (aturan browser: Bluetooth harus lewat klik).
   - Setelah tersambung, struk dikirim sebagai perintah ESC/POS.
   ========================================================= */
import { INFO_WARUNG } from "@/lib/data";

export const EVENT_PRINTER = "warungTupaja_printerBerubah";
const LEBAR = 32; // jumlah karakter per baris kertas 58 mm

/* Layanan BLE yang umum dipakai printer thermal murah (RPP02N, MTP, POS58, dll) */
const LAYANAN = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
];

let perangkat = null;
let karakter = null;

const kabari = () => window.dispatchEvent(new Event(EVENT_PRINTER));

export function bluetoothDidukung() {
  return typeof navigator !== "undefined" && !!navigator.bluetooth;
}
export function printerTersambung() {
  return !!(perangkat?.gatt?.connected && karakter);
}
export function namaPrinter() {
  return perangkat?.name || "Printer";
}

async function cariKarakter(server) {
  const daftar = await server.getPrimaryServices();
  for (const layanan of daftar) {
    const chars = await layanan.getCharacteristics();
    const tulis = chars.find((c) => c.properties.writeWithoutResponse || c.properties.write);
    if (tulis) return tulis;
  }
  throw new Error("Printer tidak punya jalur tulis Bluetooth.");
}

async function hubungkan() {
  const server = await perangkat.gatt.connect();
  karakter = await cariKarakter(server);
  kabari();
}

/* Dipanggil dari tombol (wajib lewat klik pengguna) */
export async function sambungkanPrinter() {
  if (!bluetoothDidukung()) throw new Error("Browser ini belum mendukung Bluetooth. Pakai Chrome di Android.");
  perangkat = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: LAYANAN,
  });
  perangkat.addEventListener("gattserverdisconnected", () => {
    karakter = null;
    kabari();
    // coba sambung ulang otomatis (perangkat sudah diizinkan)
    setTimeout(() => perangkat && hubungkan().catch(() => {}), 1500);
  });
  await hubungkan();
}

export function putuskanPrinter() {
  const p = perangkat;
  perangkat = null;
  karakter = null;
  p?.gatt?.disconnect();
  kabari();
}

/* ---------- Susun struk ESC/POS ---------- */
const ESC = 0x1b;
const GS = 0x1d;
const tengah = [ESC, 0x61, 1];
const kiri = [ESC, 0x61, 0];
// Tebal hanya untuk judul, nama menu, dan TOTAL (seperti struk kasir pada umumnya)
const tebal = (on) => [ESC, 0x45, on ? 1 : 0];
const besar = (on) => [GS, 0x21, on ? 0x11 : 0x00];

const ascii = (t) =>
  String(t ?? "")
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "");
const rp = (n) => "Rp" + Number(n || 0).toLocaleString("id-ID");
const garis = () => "-".repeat(LEBAR) + "\n";
function baris(kiriTeks, kananTeks) {
  const a = ascii(kiriTeks);
  const b = ascii(kananTeks);
  const spasi = LEBAR - a.length - b.length;
  if (spasi >= 1) return a + " ".repeat(spasi) + b + "\n";
  return a + "\n" + " ".repeat(Math.max(0, LEBAR - b.length)) + b + "\n";
}
function bungkus(teks) {
  const kata = ascii(teks).split(" ");
  const hasil = [];
  let sekarang = "";
  for (const k of kata) {
    if ((sekarang + " " + k).trim().length > LEBAR) {
      hasil.push(sekarang.trim());
      sekarang = k;
    } else sekarang += " " + k;
  }
  if (sekarang.trim()) hasil.push(sekarang.trim());
  return hasil.join("\n") + "\n";
}

export function susunStruk(p) {
  const bagian = [];
  const t = (teks) => bagian.push(new TextEncoder().encode(teks));
  const c = (...kode) => bagian.push(Uint8Array.from(kode.flat()));
  const meja = p.meja != null && p.meja !== "" ? String(p.meja).padStart(2, "0") : "-";
  const items = p.items ?? [];
  const total = Number(p.total ?? items.reduce((s, i) => s + (Number(i.harga) || 0), 0));

  c([ESC, 0x40]); // reset printer
  // Cetakan lebih hitam: kepala printer dipanaskan lebih lama (ESC 7) + kepekatan (DC2 #)
  // Kepekatan sedang: cukup hitam tanpa terlalu tebal
  c([ESC, 0x37, 7, 120, 2]);
  c([0x12, 0x23, (1 << 5) | 8]);
  c([ESC, 0x47, 0]); // tanpa cetak dua kali
  c(tengah, tebal(true), besar(true));
  t(ascii(INFO_WARUNG.nama.toUpperCase()) + "\n");
  c(besar(false), tebal(false));
  t(bungkus(INFO_WARUNG.alamat));
  t(bungkus(INFO_WARUNG.telp));
  c(kiri);
  t(garis());
  t(baris("No. Urut", p.nomorUrut ?? "-"));
  t(baris("Meja", meja));
  t(baris("Nama", p.namaPembeli ?? p.user ?? "-"));
  t(baris("Tipe", p.tipe ?? "-"));
  t(bungkus(`${p.tanggal ?? ""} ${p.jam ?? ""}`));
  t(garis());
  for (const it of items) {
    const satuan = it.jumlah ? Math.round((it.harga || 0) / it.jumlah) : it.harga;
    c(tebal(true));
    t(bungkus(it.nama));
    c(tebal(false));
    t(baris(`${it.jumlah} x ${rp(satuan)}`, rp(it.harga)));
    if (it.catatan) t(bungkus(`Catatan: ${it.catatan}`));
  }
  t(garis());
  c(tebal(true), [GS, 0x21, 0x01]); // TOTAL tinggi 2x
  t(baris("TOTAL", rp(total)));
  c(besar(false), tebal(false));
  t(baris("Bayar", p.metodeBayar === "CASH" ? "Tunai" : p.metodeBayar ?? "-"));
  t(garis());
  c(tengah, tebal(true));
  t("Terima kasih\n");
  c(tebal(false));
  t(bungkus("Kritik & saran bisa langsung disampaikan ke penjual"));
  t("\n\n\n\n");

  const panjang = bagian.reduce((s, b) => s + b.length, 0);
  const data = new Uint8Array(panjang);
  let posisi = 0;
  for (const b of bagian) {
    data.set(b, posisi);
    posisi += b.length;
  }
  return data;
}

/* Kirim sedikit demi sedikit (batas ukuran paket BLE) */
export async function cetakBluetooth(pesanan) {
  if (!printerTersambung()) throw new Error("Printer belum tersambung.");
  const data = susunStruk(pesanan);
  const POTONGAN = 100;
  for (let i = 0; i < data.length; i += POTONGAN) {
    const bagian = data.slice(i, i + POTONGAN);
    if (karakter.properties.writeWithoutResponse) await karakter.writeValueWithoutResponse(bagian);
    else await karakter.writeValue(bagian);
    await new Promise((r) => setTimeout(r, 30));
  }
}
