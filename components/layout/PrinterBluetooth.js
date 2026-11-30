"use client";
import { Bluetooth } from "lucide-react";
import { useEffect, useState } from "react";
import { useIsClient } from "@/hooks/useIsClient";
import {
  EVENT_PRINTER,
  bluetoothDidukung,
  namaPrinter,
  printerTersambung,
  putuskanPrinter,
  sambungkanPrinter,
} from "@/lib/printerBluetooth";

/* Kartu "Printer Struk (Bluetooth)" di halaman Profil.
   Tekan sekali setiap halaman admin dibuka ulang (aturan browser).
   Sambungan tetap aktif saat pindah halaman admin. */
export default function PrinterBluetooth() {
  const isClient = useIsClient();
  const [, ulang] = useState(0);
  const [sibuk, setSibuk] = useState(false);
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    const segarkan = () => ulang((n) => n + 1);
    window.addEventListener(EVENT_PRINTER, segarkan);
    return () => window.removeEventListener(EVENT_PRINTER, segarkan);
  }, []);

  if (!isClient) return null;
  const didukung = bluetoothDidukung();
  const nyambung = didukung && printerTersambung();

  async function klik() {
    setPesan("");
    if (nyambung) {
      putuskanPrinter();
      return;
    }
    setSibuk(true);
    try {
      await sambungkanPrinter();
    } catch (e) {
      if (e?.name !== "NotFoundError") setPesan(e.message || "Gagal menyambung printer");
    } finally {
      setSibuk(false);
    }
  }

  return (
    <div className="mt-2.5 rounded-lg border-2 border-garis px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[12px] font-bold">
          <Bluetooth className="h-4 w-4" />
          <span>
            Printer Struk (Bluetooth)
            <span className={`block text-[9px] font-normal ${nyambung ? "text-green-600" : "text-teks-muda"}`}>
              {!didukung
                ? "Buka di Chrome Android untuk memakai fitur ini"
                : nyambung
                  ? `Tersambung: ${namaPrinter()}`
                  : "Belum tersambung"}
            </span>
          </span>
        </span>
        {didukung && (
          <button
            type="button"
            onClick={klik}
            disabled={sibuk}
            className={`shrink-0 rounded-md px-2.5 py-1 text-[10px] font-semibold text-white ${
              nyambung ? "bg-gray-500" : "bg-brand"
            }`}
          >
            {sibuk ? "Menyambung..." : nyambung ? "Putuskan" : "Sambungkan"}
          </button>
        )}
      </div>
      {pesan && <p className="mt-1.5 rounded bg-merah/10 px-2 py-1 text-[9px] text-merah">{pesan}</p>}
    </div>
  );
}
