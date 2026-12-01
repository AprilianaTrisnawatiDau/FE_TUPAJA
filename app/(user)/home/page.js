"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import styles from "./home.module.css";

import {
  ensureCustomerSession,
  getCustomerMenu,
} from "@/services/customerService";

import MobileFrame from "../../../components/layout/MobileFrame";
import BottomNav from "../../../components/layout/CustomerBottomNav";
import SearchBar from "../../../components/home/SearchBar";
import PopularMenu from "../../../components/home/PopularMenu";
import CategoryMenu from "../../../components/home/CategoryMenu";
import MenuCard from "../../../components/home/MenuCard";
import { ClientOnly, bacaStorage } from "../../../hooks/useIsClient";
import { gambarCadangan } from "../../../lib/gambarCadangan";

// status warung dari localStorage yang diisi halaman splash ("buka"/"tutup")
function bacaStatusWarung() {
  if (typeof window === "undefined") return "buka";
  return localStorage.getItem("warungTupaja_status") || "buka";
}

//satu item menu backend ke bentuk yang dipakai komponen UI
function mapMenu(item) {
  return {
    id: item.id,
    name: item.title,
    price: item.price,
    image: item.coverImage || gambarCadangan(item.title, item.category),
    soldOut: !item.isAvailable || Number(item.stok || 0) <= 0,
  };
}

function HomeContent({ showClosedInitially = false }) {
  const searchParams = useSearchParams();
  const router = useRouter();

  // keranjang dibaca langsung dari localStorage (komponen ini hanya jalan di browser)
  const [cart, setCart] = useState(() => {
    const savedCart = bacaStorage("warungTupaja_cart", []);
    return Array.isArray(savedCart) ? savedCart : [];
  });
  const [activeCategory, setActiveCategory] = useState("");
  const [keyword, setKeyword] = useState("");

  // Data menu dari backend
  const [categories, setCategories] = useState([]);
  const [popularMenus, setPopularMenus] = useState([]);
  const [categoryItems, setCategoryItems] = useState([]);
  const [tableNumber, setTableNumber] = useState("");
  const [menuError, setMenuError] = useState("");

  // Modal "warung tutup" langsung tampil bila warung sedang tutup
  const [showClosedModal, setShowClosedModal] = useState(
    () =>
      showClosedInitially ||
      searchParams.get("tutup") === "true" ||
      bacaStatusWarung() !== "buka"
  );
  const tampilModalTutup = showClosedModal || bacaStatusWarung() !== "buka";

  // Menyimpan data keranjang
  useEffect(() => {
    localStorage.setItem(
      "warungTupaja_cart",
      JSON.stringify(cart)
    );
  }, [cart]);

  // Ambil session pelanggan lalu menu dari backend
  useEffect(() => {
    let dibatalkan = false;

    (async () => {
      try {
        // token meja diambil dari ?qr= (QR code di meja) atau yang terakhir dipakai
        await ensureCustomerSession();
        const data = await getCustomerMenu();
        if (dibatalkan) return;
        // menu berhasil dimuat -> warung sedang buka
        localStorage.setItem("warungTupaja_status", "buka");
        setShowClosedModal(false);

        // Kategori unik berdasarkan field category (id kategori = nama kategori)
        const daftarKategori = [];
        const produkPerKategori = {};

        (data.menu || []).forEach((item) => {
          if (!produkPerKategori[item.category]) {
            produkPerKategori[item.category] = [];
            daftarKategori.push(item.category);
          }
          produkPerKategori[item.category].push(mapMenu(item));
        });

        setCategories(
          daftarKategori.map((nama) => ({
            id: nama,
            name: nama,
            products: produkPerKategori[nama],
          }))
        );
        setCategoryItems(
          daftarKategori.map((nama) => {
            const pertama = (data.menu || []).find((m) => m.category === nama);
            return {
              id: nama,
              name: nama,
              image: pertama?.coverImage || gambarCadangan(nama),
            };
          })
        );
        // status stok menu populer diambil dari daftar menu lengkap (data populer kadang tanpa stok)
        const menuById = new Map((data.menu || []).map((m) => [m.id, m]));
        setPopularMenus(
          (data.popularMenu || []).map((m) => mapMenu({ ...m, ...(menuById.get(m.id) || {}) }))
        );
        // buang isi keranjang yang menunya sudah tidak ada / habis di backend
        const tersedia = new Map(
          (data.menu || []).filter((m) => m.isAvailable !== false).map((m) => [m.id, m])
        );
        setCart((lama) =>
          lama
            .filter((it) => tersedia.has(it.id))
            .map((it) => ({ ...it, name: tersedia.get(it.id).title, price: Number(tersedia.get(it.id).price) }))
        );
        setTableNumber(data.table?.tableNumber || "");
        setActiveCategory(daftarKategori[0] || "");
      } catch (err) {
        if (dibatalkan) return;
        if (err.warungTutup) {
          // warung ditutup admin -> tampilkan modal "warung tutup", bukan pesan error
          localStorage.setItem("warungTupaja_status", "tutup");
          setShowClosedModal(true);
          return;
        }
        setMenuError(err.message || "Gagal memuat menu.");
      }
    })();

    return () => {
      dibatalkan = true;
    };
  }, []);

  // Menambahkan produk ke keranjang
  const addToCart = (menu) => {
    if (!menu || menu.soldOut) return;

    setCart((prevCart) => {
      const existingItem = prevCart.find(
        (item) => item.name === menu.name
      );

      if (existingItem) {
        return prevCart.map((item) =>
          item.name === menu.name
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        );
      }

      return [
        ...prevCart,
        {
          id: menu.id,
          name: menu.name,
          price: menu.price,
          image: menu.image,
          quantity: 1,
        },
      ];
    });
  };

  // Memilih kategori
  const selectCategory = (categoryId) => {
    setActiveCategory(categoryId);
    setKeyword("");
  };

  // Menyaring menu
  const filteredMenus = useMemo(() => {
    const searchKeyword = keyword.trim().toLowerCase();

    // Jika sedang mencari, ambil menu dari seluruh kategori
    if (searchKeyword) {
      const allMenus = categories.flatMap(
        (category) => category.products || []
      );

      return allMenus.filter((menu) =>
        menu.name?.toLowerCase().includes(searchKeyword)
      );
    }

    // Jika tidak mencari, tampilkan kategori aktif
    const selectedCategory = categories.find(
      (category) => category.id === activeCategory
    );

    return selectedCategory?.products || [];
  }, [activeCategory, keyword, categories]);

  // Menutup modal dan kembali ke halaman warung tutup
  const closeModalAndRedirect = () => {
    setShowClosedModal(false);
    sessionStorage.setItem("sudahLihatPopUp", "true");
    router.push("/warung-tutup");
  };

  const activeCategoryName =
    categories.find(
      (category) => category.id === activeCategory
    )?.name || "Menu";

  return (
    <MobileFrame styles={styles}>
      {/* AREA SCROLL */}
      <div className={styles.scrollContent}>
        <div className={styles.fixedTopSection}>
          <header className={styles.topHeader}>
            <SearchBar
              styles={styles}
              value={keyword}
              onChange={setKeyword}
            />
          </header>

          <div className={styles.stickyHeaderContent}>
            <div className={styles.tableBanner}>
              {tableNumber ? `No. Meja : ${tableNumber}` : "No. Meja : -"}
            </div>

            {!keyword && (
              <PopularMenu
                styles={styles}
                items={popularMenus}
                onAdd={addToCart}
              />
            )}

            <CategoryMenu
              styles={styles}
              items={categoryItems}
              activeCategory={activeCategory}
              onSelect={selectCategory}
            />

            <div className={styles.categoryHeaderTitle}>
              {keyword ? "Hasil Pencarian" : activeCategoryName}
            </div>
          </div>
        </div>

        <div className={styles.scrollableMenuArea}>
          {menuError ? (
            <div className={styles.emptySearch}>
              <p>{menuError}</p>
            </div>
          ) : filteredMenus.length > 0 ? (
            <div className={styles.gridMenu}>
              {filteredMenus.map((item, index) => (
                <MenuCard
                  key={item.id}
                  styles={styles}
                  product={item}
                  onAdd={addToCart}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className={styles.emptySearch}>
              <p>Menu tidak ditemukan.</p>
            </div>
          )}
        </div>
      </div>

      {/* NAVIGASI TETAP DI BAWAH FRAME */}
      <BottomNav
        styles={styles}
        totalItems={cart.reduce(
          (total, item) => total + item.quantity,
          0
        )}
      />

      {/* MODAL WARUNG TUTUP */}
      {tampilModalTutup && (
        <div className={styles.overlay}>
          <div className={styles.modalCard}>
            <button
              type="button"
              className={styles.closeButton}
              aria-label="Tutup"
              onClick={closeModalAndRedirect}
            >
              <img src="/images/ikon/silang.png" alt="" style={{ width: 16, height: 16 }} />
            </button>

            <div className={styles.modalIcon}>
              <img src="/images/ikon/warung-tutup.png" alt="" className={styles.modalIconImg} />
            </div>

            <h3>Warung Tutup</h3>

            <p>
              Maaf, saat ini warung sedang tutup.
              <br />
              Silakan kembali lagi nanti.
            </p>

            <button
              type="button"
              className={styles.primaryButton}
              onClick={closeModalAndRedirect}
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </MobileFrame>
  );
}

export default function HomePage(props) {
  return (
    <Suspense fallback={null}>
      <ClientOnly>
        <HomeContent {...props} />
      </ClientOnly>
    </Suspense>
  );
}
