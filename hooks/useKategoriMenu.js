"use client";
import { useEffect, useState } from "react";
import { getCategoriesAdmin, getMenusAdmin } from "@/services/adminService";

/* Peta menuId -> nama kategori.
   Data item pesanan dari BE tidak membawa kategori, jadi dicari dari daftar menu.
   Dimuat sekali lalu disimpan (cache) untuk semua modal. */
let cache = null;
let janji = null;

function muat() {
  if (!janji) {
    janji = Promise.all([getMenusAdmin(), getCategoriesAdmin()])
      .then(([menu, kategori]) => {
        const namaKategori = new Map((kategori || []).map((k) => [k.id, k.name]));
        cache = Object.fromEntries(
          (menu || []).map((m) => [m.id, m.category?.name ?? namaKategori.get(m.categoryId) ?? "-"])
        );
        return cache;
      })
      .catch(() => {
        janji = null; // coba lagi lain kali
        return {};
      });
  }
  return janji;
}

export function useKategoriMenu(aktif = true) {
  const [peta, setPeta] = useState(cache || {});
  useEffect(() => {
    if (!aktif || cache) return;
    let batal = false;
    muat().then((p) => {
      if (!batal) setPeta(p);
    });
    return () => {
      batal = true;
    };
  }, [aktif]);
  return cache || peta;
}
