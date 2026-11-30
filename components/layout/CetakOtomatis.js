"use client";
import { useEffect, useRef, useState } from "react";
import StrukThermal from "@/components/StrukThermal";
import { EVENT_CETAK } from "@/lib/cetakOtomatis";
import { cetakBluetooth, printerTersambung } from "@/lib/printerBluetooth";

/* Mencetak struk thermal otomatis saat ada permintaan (event EVENT_CETAK),
   misalnya ketika pembayaran QRIS masuk. Beberapa struk dicetak bergantian. */
export default function CetakOtomatis() {
  const [antrian, setAntrian] = useState([]);
  const sedang = useRef(false);

  useEffect(() => {
    const terima = (e) => setAntrian((a) => [...a, e.detail]);
    window.addEventListener(EVENT_CETAK, terima);
    return () => window.removeEventListener(EVENT_CETAK, terima);
  }, []);

  const struk = antrian[0];

  useEffect(() => {
    if (!struk || sedang.current) return;
    sedang.current = true;
    // Printer Bluetooth tersambung -> langsung cetak tanpa jendela print
    if (printerTersambung()) {
      cetakBluetooth(struk)
        .catch(() => {})
        .finally(() => {
          sedang.current = false;
          setAntrian((a) => a.slice(1));
        });
      return;
    }
    document.body.classList.add("mencetak-struk");
    const selesai = () => {
      document.body.classList.remove("mencetak-struk");
      sedang.current = false;
      setAntrian((a) => a.slice(1));
    };
    // beri waktu struk tampil & tingginya terukur, lalu buka print
    const t = setTimeout(() => {
      window.print(); // di Chrome biasa: muncul dialog; dengan --kiosk-printing: langsung tercetak
      setTimeout(selesai, 500);
    }, 400);
    return () => clearTimeout(t);
  }, [struk]);

  return struk ? <StrukThermal pesanan={struk} /> : null;
}
