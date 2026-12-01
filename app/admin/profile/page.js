"use client";
import { ArrowLeft, CircleCheck, CircleUserRound, LogOut, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { Input, PasswordInput } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/Modal";
import PrinterBluetooth from "@/components/layout/PrinterBluetooth";
import { changePassword, getProfile, logoutAdmin, updateProfile } from "@/services/adminService";
import { cetakOtomatisAktif, setCetakOtomatis } from "@/lib/cetakOtomatis";
import { useIsClient } from "@/hooks/useIsClient";

export default function ProfilePage() {
  const router = useRouter();
  const [admin, setAdmin] = useState(null); // data profil dari backend
  const [username, setUsername] = useState(null); // null = belum diedit
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [error, setError] = useState("");
  const [berhasil, setBerhasil] = useState(false);
  const [logout, setLogout] = useState(false);
  const isClient = useIsClient();
  const [pilihanCetak, setCetakAuto] = useState(null);
  const cetakAuto = pilihanCetak ?? (isClient ? cetakOtomatisAktif() : true);

  // Muat profil dari backend
  useEffect(() => {
    async function muat() {
      try {
        setAdmin(await getProfile());
      } catch (e) {
        console.error(e);
        setError("Gagal memuat profil.");
      }
    }
    muat();
  }, []);

  // Simpan perubahan username dan/atau password (validasi akhir oleh backend)
  async function simpan() {
    setError("");
    const namaBaru = (username ?? admin?.username ?? "").trim();
    const ubahNama = username !== null && namaBaru !== (admin?.username ?? "");
    const ubahPassword = !!(lama || baru || konfirmasi);

    if (!ubahNama && !ubahPassword) return setError("Belum ada perubahan.");
    if (ubahNama && namaBaru.length < 3) return setError("Username minimal 3 karakter.");
    if (ubahPassword) {
      if (!lama || !baru || !konfirmasi) return setError("Semua kolom password wajib diisi.");
      if (baru !== konfirmasi) return setError("Konfirmasi password tidak sama.");
    }
    try {
      if (ubahNama) {
        const data = await updateProfile(namaBaru);
        setAdmin((a) => ({ ...a, ...(data || {}), username: data?.username ?? namaBaru }));
        setUsername(null);
      }
      if (ubahPassword) {
        await changePassword({ oldPassword: lama, newPassword: baru, confirmPassword: konfirmasi });
        setLama("");
        setBaru("");
        setKonfirmasi("");
      }
      setBerhasil(true);
      setTimeout(() => setBerhasil(false), 2000);
    } catch (e) {
      console.error(e);
      setError(typeof e.message === "string" ? e.message : "Gagal menyimpan perubahan.");
    }
  }

  // Logout: hapus token lalu ke halaman login
  function prosesLogout() {
    logoutAdmin();
    router.replace("/login");
  }

  return (
    <main className="min-h-dvh bg-cream">
      {/* Header krem */}
      <div className="px-5 pt-5 pb-12">
        <Link href="/admin" className="flex items-center gap-2 text-[12px] font-bold">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-merah text-white">
            <ArrowLeft className="h-4 w-4" strokeWidth={2.8} />
          </span>
          Profile
        </Link>
        <div className="mt-4 flex flex-col items-center">
          <CircleUserRound className="h-14 w-14" strokeWidth={1.6} />
          <p className="mt-1 text-[12px] font-bold">Admin</p>
        </div>
      </div>

      {/* Lembar putih */}
      <div className="anim-sheet stagger -mt-6 min-h-[70dvh] rounded-t-[24px] bg-white pb-10">
        <section className="px-6 pt-5 pb-5">
          <h2 className="mb-3 text-[12px] font-bold">Informasi Akun</h2>
          <Input
            label="Username"
            value={username ?? admin?.username ?? ""}
            placeholder={admin ? "" : "Memuat..."}
            onChange={(e) => setUsername(e.target.value)}
          />
          <p className="mt-1 text-[9.5px] text-teks-muda">
            Ubah username lalu tekan Simpan Perubahan di bawah.
          </p>
        </section>

        <hr className="border-t-[6px] border-gray-100" />

        <section className="relative space-y-3.5 px-6 pt-4 pb-5">
          <h2 className="text-[12px] font-bold">Ubah Password</h2>
          <PasswordInput label="Password Lama" value={lama} onChange={(e) => setLama(e.target.value)} />
          <PasswordInput label="Password Baru" value={baru} onChange={(e) => setBaru(e.target.value)} />
          <PasswordInput
            label="Konfirmasi Password Baru"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
          />
          {error && <p className="text-[10.5px] font-medium text-merah">{error}</p>}
          <Button className="mt-2 w-full py-2.5" onClick={simpan}>
            Simpan Perubahan
          </Button>

          {berhasil && (
            <div className="animate-pop absolute top-10 right-6 flex items-center gap-1 rounded-md bg-hijau px-2.5 py-1 text-[10px] font-semibold text-white shadow-lg">
              <CircleCheck className="h-3.5 w-3.5" /> Berhasil disimpan
            </div>
          )}
        </section>

        <hr className="border-t-[6px] border-gray-100" />

        <section className="px-6 pt-4">
          {/* Menu "Kelola Meja & QR Code" disembunyikan sampai BE menyediakan /admin/tables.
              Halamannya tetap ada di app/admin/meja/page.js. */}
          <button
            type="button"
            onClick={() => {
              setCetakOtomatis(!cetakAuto);
              setCetakAuto(!cetakAuto);
            }}
            className="flex w-full items-center justify-between rounded-lg border-2 border-garis px-3 py-2.5 text-left text-[12px] font-bold"
          >
            <span className="flex items-center gap-2">
              <Printer className="h-4 w-4" />
              <span>
                Cetak Struk Otomatis
                <span className="block text-[9px] font-normal text-teks-muda">
                  Saat pembayaran QRIS masuk & setelah validasi tunai
                </span>
              </span>
            </span>
            <span
              className={`relative h-5 w-9 shrink-0 rounded-full transition ${cetakAuto ? "bg-brand" : "bg-gray-300"}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition ${cetakAuto ? "left-[18px]" : "left-0.5"}`}
              />
            </span>
          </button>

          <PrinterBluetooth />
        </section>

        <section className="px-6 pt-6">
          <Button variant="merah" className="w-full py-2.5" onClick={() => setLogout(true)}>
            Logout
          </Button>
        </section>
      </div>

      <ConfirmDialog
        open={logout}
        icon={null}
        title=""
        message={
          <span className="block text-left">
            <span className="mb-1 flex items-center gap-1.5 text-[12px] font-bold text-teks">
              <LogOut className="h-4 w-4" /> Konfirmasi Logout
            </span>
            Apakah kamu yakin ingin logout dari akun admin?
          </span>
        }
        confirmText="Logout"
        onCancel={() => setLogout(false)}
        onConfirm={prosesLogout}
      />
    </main>
  );
}
