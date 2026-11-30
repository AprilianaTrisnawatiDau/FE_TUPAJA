import { apiFetch, getCustomerSession, setCustomerSession } from "./api";

/* ===== SESSION PELANGGAN (QR) ===== */
/* qrToken datang dari QR code di meja: alamat /?qrToken=<token meja> */
export async function createCustomerSession(qrToken) {
  const result = await apiFetch(
    `/sessions?qrToken=${encodeURIComponent(qrToken)}`,
    { method: "POST" }
  );
  if (!result.status) throw new Error(result.message || "Gagal membuat session");
  return result.data; // { id, sessionToken, table: {...} }
}

export async function getCurrentSession() {
  const result = await apiFetch("/sessions/current");
  if (!result.status) throw new Error(result.message || "Session tidak ditemukan");
  return result.data;
}

/* Pastikan ada session aktif; buat baru jika token lama tidak valid */
export async function ensureCustomerSession(qrToken) {
  if (typeof window === "undefined") return null;
  // QR meja berisi alamat https://tupaja.web.id/?qrToken=<token> (atau ?qr=<token>)
  const q = new URLSearchParams(window.location.search);
  const fromUrl = q.get("qrToken") || q.get("qr") || q.get("meja");
  // simpan QR meja terakhir supaya session bisa dibuat ulang untuk meja yang sama
  if (fromUrl) localStorage.setItem("warungTupaja_qr", fromUrl);
  const token = fromUrl || localStorage.getItem("warungTupaja_qr") || qrToken;

  const existing = getCustomerSession();
  // QR meja baru di-scan (?qr=...) -> selalu buat session baru untuk meja itu
  if (existing && !fromUrl) {
    try {
      const current = await getCurrentSession();
      return { ...current, sessionToken: existing };
    } catch {
      // token lama expired/invalid -> buat baru
    }
  }

  if (!token) throw new Error("Silakan scan QR code yang ada di meja untuk mulai memesan.");
  let session;
  try {
    session = await createCustomerSession(token);
  } catch (e) {
    // QR lama / salah -> lupakan, supaya pelanggan diminta scan ulang
    localStorage.removeItem("warungTupaja_qr");
    if (/qr token/i.test(e.message || "")) {
      throw new Error("QR meja tidak dikenali. Silakan scan ulang QR code di meja.");
    }
    throw e;
  }
  setCustomerSession(session.sessionToken || session.id);
  return session;
}

/* ===== MENU PUBLIK (butuh session) ===== */
export async function getCustomerMenu() {
  const result = await apiFetch("/menu");
  if (!result.status) throw new Error(result.message || "Gagal memuat menu");
  const data = result.data; // { table, popularMenu, menu }
  // urutkan dari menu paling lama supaya kategori pertama = Nasi Goreng
  data.menu = [...(data.menu || [])].sort((a, b) => a.id - b.id);
  return data;
}

/* ===== STATUS WARUNG (PUBLIK) ===== */
export async function getStoreStatus() {
  const result = await apiFetch("/status");
  return result.data?.isOpen ?? result.data?.isopen;
}


/* BE kadang mengirim nama field huruf kecil (paymentmethod, ordertype).
   Samakan supaya halaman cukup membaca paymentMethod & orderType. */
const METODE = ["QRIS", "CASH"];
export function rapikanPesanan(o) {
  if (!o || typeof o !== "object") return o;
  let paymentMethod = o.paymentMethod ?? o.paymentmethod;
  let paymentStatus = o.paymentStatus ?? o.paymentstatus;
  // BE kadang mengisi paymentStatus dengan metode ("QRIS"/"CASH") -> pindahkan ke paymentMethod
  if (METODE.includes(paymentStatus)) {
    paymentMethod = paymentMethod ?? paymentStatus;
    paymentStatus =
      o.transaction?.status ??
      (o.status === "Menunggu_pembayaran"
        ? "Menunggu"
        : ["Menunggu", "Proses", "Selesai"].includes(o.status)
          ? "Berhasil"
          : undefined);
  }
  return {
    ...o,
    paymentMethod,
    paymentStatus,
    orderType: o.orderType ?? o.ordertype,
    createdAt: o.createdAt ?? o.createAt ?? o.created_at,
    // BE mengirim angka sebagai teks ("12000") -> ubah ke angka supaya bisa dijumlahkan
    total: o.total != null ? Number(o.total) : o.total,
    items: Array.isArray(o.items)
      ? o.items.map((it) => ({
          ...it,
          category: it.category?.name ?? it.category,
          price: it.price != null ? Number(it.price) : it.price,
          subtotal: it.subtotal != null ? Number(it.subtotal) : it.subtotal,
        }))
      : o.items,
  };
}
const rapikanSemua = (d) => (Array.isArray(d) ? d.map(rapikanPesanan) : rapikanPesanan(d));

/* ===== PESANAN PELANGGAN ===== */
export async function createOrder(payload) {
  // payload: { customerName, note, paymentMethod: "QRIS"|"CASH", orderType: "Makan_Ditempat"|"Dibungkus", items: [{menuId, quantity}] }
  // Kirim juga versi huruf kecil (paymentmethod, ordertype) karena validator BE
  // di server ada yang memakai nama field huruf kecil.
  const body = {
    ...payload,
    paymentmethod: payload.paymentMethod,
    ordertype: payload.orderType,
  };
  const result = await apiFetch("/orders", {
    method: "POST",
    body: JSON.stringify(body),
  });
  if (!result.status) throw new Error(result.message || "Gagal membuat pesanan");
  return rapikanPesanan(result.data);
}

export async function getOrders() {
  const result = await apiFetch("/orders");
  return rapikanSemua(result.data);
}

export async function cancelOrder(id, reason) {
  // reason: "Salah_memilih_menu" | "Ingin_mengubah_menu" | "Waktu_tunggu_terlalu_lama" | "Kesalahan_pembayaran"
  const result = await apiFetch(`/orders/${id}/cancel`, {
    method: "PATCH",
    body: JSON.stringify({ reason }),
  });
  if (!result.status) throw new Error(result.message || "Gagal membatalkan pesanan");
  return result.data;
}
