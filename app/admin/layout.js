import AdminShell from "@/components/layout/AdminShell";
import CetakOtomatis from "@/components/layout/CetakOtomatis";
import NotificationToasts from "@/components/layout/NotificationToasts";
import NotifikasiOtomatis from "@/components/layout/NotifikasiOtomatis";
import PantauPesanan from "@/components/layout/PantauPesanan";
import PrinterBluetooth from "@/components/layout/PrinterBluetooth";

/* Notifikasi admin (tanpa tombol lonceng):
   - PantauPesanan: notifikasi hitam di atas layar saat halaman admin terbuka
   - NotifikasiOtomatis: daftar FCM token Firebase ke BE setelah login (push notification) */
export default function AdminLayout({ children }) {
  return (
    <AdminShell>
      <NotificationToasts />
      <PantauPesanan />
      <NotifikasiOtomatis />
      <CetakOtomatis />
      <PrinterBluetooth />
      {children}
    </AdminShell>
  );
}
