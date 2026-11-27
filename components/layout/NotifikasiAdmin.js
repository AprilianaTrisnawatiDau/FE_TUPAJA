"use client";
import { Bell, BellOff, Copy, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useIsClient } from "@/hooks/useIsClient";
import { useStore } from "@/lib/store";
import { aktifkanNotifikasi, dengarNotifikasi, matikanNotifikasi, notifikasiAktif } from "@/lib/notifikasi";

// Tombol lonceng (kanan bawah, di dalam bingkai HP) untuk menyalakan / mematikan notifikasi admin
export default function NotifikasiAdmin() {
  const { kirimNotifikasi } = useStore();
  const isClient = useIsClient();
  const [aktif, setAktif] = useState(() => notifikasiAktif());
  const [sibuk, setSibuk] = useState(false);
  const [token, setToken] = useState("");
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    let berhenti = () => {};
    dengarNotifikasi((payload) => {
      const n = payload.notification || payload.data || {};
      const judul = n.title || "Notifikasi";
      kirimNotifikasi({
        jenis: /bayar/i.test(judul) ? "bayar" : "pesanan",
        judul,
        pesan: n.body || "",
      });
    }).then((f) => (berhenti = f));
    return () => berhenti();
  }, [kirimNotifikasi]);

  async function ubah() {
    setSibuk(true);
    setPesan("");
    try {
      if (aktif) {
        await matikanNotifikasi();
        setAktif(false);
        setToken("");
      } else {
        const t = await aktifkanNotifikasi();
        setAktif(true);
        setToken(t);
      }
    } catch (e) {
      setPesan(e.message || "Gagal mengaktifkan notifikasi.");
    } finally {
      setSibuk(false);
    }
  }

  async function salin() {
    try {
      await navigator.clipboard.writeText(token);
      setPesan("Token disalin.");
    } catch {
      setPesan("Gagal menyalin, salin manual dari kotak di atas.");
    }
  }

  if (!isClient) return null;

  // posisi mengikuti bingkai HP (lebar maks 430px) agar tidak keluar ke pinggir layar laptop
  const kanan = "right-[max(12px,calc(50vw_-_215px_+_12px))]";

  return (
    <>
      <button
        onClick={ubah}
        disabled={sibuk}
        aria-label={aktif ? "Matikan notifikasi" : "Aktifkan notifikasi"}
        className={`no-print fixed bottom-24 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-lg ring-2 ring-brand disabled:opacity-50 ${kanan}`}
      >
        {aktif ? <Bell className="h-5 w-5 text-brand" /> : <BellOff className="h-5 w-5 text-teks-muda" />}
      </button>

      {(token || pesan) && (
        <div className={`no-print fixed bottom-36 z-50 w-[260px] rounded-lg bg-white p-2.5 text-[10px] shadow-xl ring-1 ring-garis ${kanan}`}>
          <div className="mb-1 flex items-center justify-between">
            <b>{token ? "Notifikasi aktif" : "Notifikasi"}</b>
            <button onClick={() => { setToken(""); setPesan(""); }} aria-label="Tutup">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {token && (
            <>
              <p className="mb-1 text-teks-muda">FCM token (sudah dikirim ke BE):</p>
              <textarea readOnly value={token} className="h-16 w-full resize-none rounded border border-garis p-1 text-[8px]" />
              <button onClick={salin} className="mt-1 flex items-center gap-1 rounded bg-brand px-2 py-1 font-semibold text-white">
                <Copy className="h-3 w-3" /> Salin token
              </button>
            </>
          )}
          {pesan && <p className="mt-1 text-merah">{pesan}</p>}
        </div>
      )}
    </>
  );
}
