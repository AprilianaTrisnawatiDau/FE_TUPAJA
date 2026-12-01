"use client";
/* Catatan pesanan yang pembatalannya menunggu konfirmasi kasir (tunai) */
const KUNCI = "warungTupaja_menungguRefund";

export function bacaMenungguRefund() {
  try {
    return JSON.parse(localStorage.getItem(KUNCI) || "[]");
  } catch {
    return [];
  }
}
export function tandaiMenungguRefund(id) {
  try {
    const daftar = bacaMenungguRefund().filter((x) => String(x) !== String(id));
    localStorage.setItem(KUNCI, JSON.stringify([...daftar, id].slice(-50)));
  } catch {}
}
/* Pembatalan sedang diproses? (dari data BE atau catatan lokal) */
export function sedangRefund(order) {
  const teks = [order.paymentStatus, order.transaction?.status, order.refund?.status, order.cancelStatus]
    .filter(Boolean)
    .join(" ");
  if (/refund/i.test(teks)) return true;
  return bacaMenungguRefund().some((x) => String(x) === String(order.id));
}
