"use client";
import { Printer } from "lucide-react";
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

/* Tombol kecil di pojok kanan atas halaman admin:
   - belum tersambung: "Sambungkan Printer" (tekan sekali tiap halaman admin dibuka)
   - tersambung: nama printer (hijau). Tekan lama/klik untuk memutus. */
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

  if (!isClient || !bluetoothDidukung()) return null;
  const nyambung = printerTersambung();

  async function klik() {
    setPesan("");
    if (nyambung) {
      if (confirm(`Putuskan printer ${namaPrinter()}?`)) putuskanPrinter();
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
    <div className="no-print fixed top-2 z-[60] flex flex-col items-end" style={{ right: "max(8px, calc(50vw - 207px))" }}>
      <button
        type="button"
        onClick={klik}
        disabled={sibuk}
        className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[9.5px] font-semibold text-white shadow-md ${
          nyambung ? "bg-green-600" : "bg-orange-500"
        }`}
      >
        <Printer className="h-3.5 w-3.5" />
        {sibuk ? "Menyambung..." : nyambung ? namaPrinter() : "Sambungkan Printer"}
      </button>
      {pesan && <p className="mt-1 max-w-[200px] rounded bg-merah px-2 py-1 text-[9px] text-white">{pesan}</p>}
    </div>
  );
}
