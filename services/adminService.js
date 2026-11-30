import { apiFetch, setToken } from "./api";
import { rapikanPesanan } from "./customerService";

const rapikanSemua = (d) => (Array.isArray(d) ? d.map(rapikanPesanan) : rapikanPesanan(d));

/* ===== AUTH ADMIN ===== */
export async function loginAdmin(username, password) {
  const result = await apiFetch("/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  if (!result.status) throw new Error(result.message || "Login gagal");
  setToken(result.data.token);
  return result.data.token;
}

export function logoutAdmin() {
  setToken(null);
}

export async function getMe() {
  const result = await apiFetch("/auth/me");
  return result.data;
}

/* ===== PROFILE ADMIN ===== */
export async function getProfile() {
  const result = await apiFetch("/admin/profile");
  return result.data;
}

export async function updateProfile(username) {
  const result = await apiFetch("/admin/profile", {
    method: "PATCH",
    body: JSON.stringify({ username }),
  });
  return result.data;
}

export async function changePassword({ oldPassword, newPassword, confirmPassword }) {
  const result = await apiFetch("/admin/profile/password", {
    method: "PATCH",
    body: JSON.stringify({ oldPassword, newPassword, confirmPassword }),
  });
  return result;
}

/* ===== DASHBOARD ===== */
export async function getDashboard(period = "month") {
  const result = await apiFetch(`/admin/dashboard?period=${period}`);
  return result.data;
}

/* ===== STATUS WARUNG (ADMIN) ===== */
// BE bisa mengirim isOpen atau isopen
const bacaBuka = (d) => d?.isOpen ?? d?.isopen ?? d?.store?.isOpen ?? d?.store?.isopen;

export async function getStoreStatusAdmin() {
  const result = await apiFetch("/admin/status");
  return bacaBuka(result.data);
}

export async function updateStoreStatusAdmin(isOpen) {
  let result;
  try {
    result = await apiFetch("/admin/status", {
      method: "PATCH",
      // kirim dua versi nama field (validator BE ada yang memakai huruf kecil)
      body: JSON.stringify({ isOpen, isopen: isOpen }),
    });
  } catch (e) {
    // BE kadang membalas kode error padahal pesannya "Warung berhasil ditutup/dibuka"
    if (/berhasil/i.test(e.message || "")) return isOpen;
    throw e;
  }
  // Anggap berhasil kecuali BE jelas menyatakan gagal.
  // (Pesan "Warung berhasil ditutup/dibuka" tetap dianggap berhasil walau format balasannya beda.)
  const gagal =
    (result.status === false || result.success === false || result.error) &&
    !/berhasil/i.test(result.message || "");
  if (gagal) throw new Error(result.message || "Gagal mengubah status warung");
  const hasil = bacaBuka(result.data);
  return hasil ?? isOpen;
}

/* ===== KATEGORI (ADMIN) ===== */
// BE mengirim data terbaru dulu; diurutkan dari yang paling lama supaya urutannya tetap
const urutLama = (arr, kunci = "id") =>
  Array.isArray(arr) ? [...arr].sort((a, b) => Number(a[kunci]) - Number(b[kunci])) : arr;

export async function getCategoriesAdmin() {
  const result = await apiFetch("/admin/category");
  return urutLama(result.data);
}

export function createCategoryForm(formData) {
  return apiFetch("/admin/category", { method: "POST", body: formData });
}

export function updateCategoryForm(id, formData) {
  return apiFetch(`/admin/category/${id}`, { method: "PATCH", body: formData });
}

export async function deleteCategory(id) {
  const result = await apiFetch(`/admin/category/${id}`, { method: "DELETE" });
  return result;
}

/* ===== MENU (ADMIN) ===== */
export async function getMenusAdmin() {
  const result = await apiFetch("/admin/menu");
  return urutLama(result.data.menu);
}

export function createMenuForm(formData) {
  return apiFetch("/admin/menu", { method: "POST", body: formData });
}

export function updateMenuForm(id, formData) {
  return apiFetch(`/admin/menu/${id}`, { method: "PATCH", body: formData });
}

export async function activateMenu(id) {
  const result = await apiFetch(`/admin/menu/${id}/activate`, { method: "PATCH" });
  return result.data;
}

export async function deleteMenu(id) {
  const result = await apiFetch(`/admin/menu/${id}`, { method: "DELETE" });
  return result;
}

/* ===== STOK (ADMIN) ===== */
export async function getStocksAdmin() {
  const result = await apiFetch("/admin/stock");
  return urutLama(result.data, "menuId");
}

export async function updateStockAdmin(menuId, jumlahStok) {
  const result = await apiFetch(`/admin/stock/${menuId}`, {
    method: "PATCH",
    body: JSON.stringify({ jumlahStok: Number(jumlahStok) }),
  });
  return result.data;
}

/* ===== PESANAN (ADMIN) ===== */
export async function getOrdersAdmin() {
  const result = await apiFetch("/admin/orders");
  return rapikanSemua(result.data);
}

export async function updateOrderStatusAdmin(id, status) {
  const result = await apiFetch(`/admin/orders/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }), // "Proses" | "Selesai"
  });
  return result.data;
}

export async function cancelOrderAdmin(id) {
  const result = await apiFetch(`/admin/orders/${id}/cancel`, { method: "PATCH" });
  return result.data;
}

export async function confirmCashPayment(orderId) {
  const result = await apiFetch(`/admin/payments/${orderId}/cash`, { method: "PATCH" });
  return result.data;
}

/* ===== REFUND TUNAI (ADMIN) ===== */
export async function getCashRefunds() {
  const result = await apiFetch("/admin/refunds");
  return result.data;
}

export async function confirmCashRefund(id) {
  const result = await apiFetch(`/admin/refunds/${id}/confirm`, { method: "PATCH" });
  return result;
}

// ===== Meja (butuh endpoint /admin/tables di BE) =====
export async function getTablesAdmin() {
  const result = await apiFetch("/admin/tables");
  return Array.isArray(result.data) ? [...result.data].sort((a, b) => a.number - b.number) : [];
}

export async function createTableAdmin(number) {
  return apiFetch("/admin/tables", {
    method: "POST",
    body: JSON.stringify({ number: Number(number) }),
  });
}
