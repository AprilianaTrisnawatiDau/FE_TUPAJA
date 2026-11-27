import { apiFetch, getCustomerSession, setCustomerSession } from "./api";

/* ===== SESSION PELANGGAN (QR) ===== */
/* qrToken default dari seeder: "TB-1", "TB-2", dst.
   Di produksi qrToken datang dari QR meja (?qr=TB-1 atau ?table=1). */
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
  const fromUrl =
    new URLSearchParams(window.location.search).get("qr") ||
    new URLSearchParams(window.location.search).get("meja");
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

  if (!token) throw new Error("QR token meja tidak ditemukan");
  const session = await createCustomerSession(token);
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
  return result.data.isOpen;
}

/* ===== PESANAN PELANGGAN ===== */
export async function createOrder(payload) {
  // payload: { customerName, note, paymentMethod: "QRIS"|"CASH", orderType: "Makan_Ditempat"|"Dibungkus", items: [{menuId, quantity}] }
  const result = await apiFetch("/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!result.status) throw new Error(result.message || "Gagal membuat pesanan");
  return result.data;
}

export async function getOrders() {
  const result = await apiFetch("/orders");
  return result.data;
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
