/** Format angka ke Rupiah: 36000 -> "Rp 36.000" */
export function rupiah(n, spasi = true) {
  return `Rp${spasi ? " " : ""}${Number(n || 0).toLocaleString("id-ID")}`;
}
export function pad2(n) {
  if (n === null || n === undefined || n === "") return "-";
  return String(n).padStart(2, "0");
}
export function cn(...cls) {
  return cls.filter(Boolean).join(" ");
}
