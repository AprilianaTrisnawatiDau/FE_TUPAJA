// Gambar dipakai kalau menu/kategori dari backend belum punya foto (coverImage kosong)
const DAFTAR = [
  ["udang", "/images/menu/bakmie-goreng-udang.jpg"],
  ["bakmi", "/images/kategori/bakmie.jpg"],
  ["pangsit", "/images/kategori/mie-pangsit.jpg"],
  ["mie", "/images/kategori/mie-ayam.jpg"],
  ["nasi", "/images/kategori/nasi-goreng.jpg"],
  ["nasgor", "/images/kategori/nasi-goreng.jpg"],
  ["paket", "/images/kategori/paket-hemat.jpg"],
  ["teh", "/images/menu/es-teh.jpg"],
  ["jeruk", "/images/menu/es-jeruk.jpg"],
  ["kelapa", "/images/menu/es-kelapa-muda.jpg"],
  ["kopi", "/images/menu/kopi.jpg"],
  ["minum", "/images/kategori/minuman.jpg"],
];

export function gambarCadangan(...nama) {
  const teks = nama.filter(Boolean).join(" ").toLowerCase();
  const cocok = DAFTAR.find(([kata]) => teks.includes(kata));
  return cocok ? cocok[1] : "/images/kategori/nasi-goreng.jpg";
}
