"use client";
import { ChevronDown, CircleAlert, ReceiptText, RotateCcw, Wallet } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import BottomNav from "@/components/layout/BottomNav";
import PageHeader from "@/components/layout/PageHeader";
import { DetailPesananModal, StrukModal } from "@/components/modals/OrderModals";
import Button from "@/components/ui/Button";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { cetakOtomatisAktif, mintaCetak } from "@/lib/cetakOtomatis";
import { cn, pad2, rupiah } from "@/lib/format";
import {
  cancelOrderAdmin,
  confirmCashPayment,
  confirmCashRefund,
  getOrdersAdmin,
  updateOrderStatusAdmin,
} from "@/services/adminService";

/* Dropdown ubah status: hanya "Proses" dan "Selesai" sesuai backend */
// BE hanya mengizinkan urutan Menunggu -> Proses -> Selesai
const statusBerikut = { Menunggu: "Proses", Proses: "Selesai" };
/* Label + urutan tampil status backend */
const labelStatus = {
  Menunggu_pembayaran: { teks: "Belum Bayar" },
  Menunggu: { teks: "Menunggu" },
  Proses: { teks: "Proses" },
  Selesai: { teks: "Selesai" },
  Batal: { teks: "Dibatalkan" },
};
/* Urutan tampil: 0 perlu validasi tunai, 1 Menunggu, 2 Proses, 3 Selesai,
   4 refund diproses, 5 QRIS belum dibayar, 6 dibatalkan */
const LIMA_BELAS_MENIT = 15 * 60 * 1000;

// samakan nama metode bayar dari BE (paymentMethod / method / huruf kecil) -> "CASH" | "QRIS"
function metodeBayar(o) {
  const m = String(
    o.paymentMethod ?? o.paymentmethod ?? o.payment?.method ?? o.transaction?.method ?? o.method ?? ""
  ).toUpperCase();
  if (m.includes("QRIS")) return "QRIS";
  if (m.includes("CASH") || m.includes("TUNAI")) return "CASH";
  return m || "-";
}
function kelompok(p) {
  if (p.paymentStatus === "Refund_Proses") return 4;
  if (p.status === "Menunggu_pembayaran") return p.paymentMethod === "QRIS" ? 5 : 0;
  if (p.status === "Menunggu") return 1;
  if (p.status === "Proses") return 2;
  if (p.status === "Selesai") return 3;
  return 6;
}
// tampil di daftar utama: yang perlu tindakan admin, pesanan hari ini,
// dan QRIS belum dibayar yang masih baru (yang lama = data uji/kedaluwarsa)
function tampilUtama(p) {
  const g = kelompok(p);
  if (g === 0 || g === 1 || g === 2 || g === 4) return true;
  if (g === 5) return Date.now() - new Date(p.createdAt) < LIMA_BELAS_MENIT;
  return new Date(p.createdAt).toDateString() === new Date().toDateString();
}

/* Format tanggal & jam pesanan */
const fmtTanggal = (d) =>
  new Date(d).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtJam = (d) =>
  new Date(d).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });

/* Ubah pesanan backend menjadi bentuk yang dipahami DetailPesananModal / StrukModal */
function keModal(o) {
  return {
    ...o,
    meja: o.tableNumber ?? o.table?.number ?? o.table,
    user: o.customerName,
    namaPembeli: o.customerName,
    nomorUrut: o.queue ?? "-",
    tanggal: fmtTanggal(o.createdAt),
    jam: fmtJam(o.createdAt),
    metodeBayar: o.paymentMethod ?? "-",
    tipe: (o.orderType ?? "-").replaceAll("_", " "),
    items: (o.items ?? []).map((it) => ({
      menuId: it.menuId,
      nama: it.title,
      jumlah: it.quantity,
      harga: Number(it.subtotal) || 0, // agar total = jumlah subtotal
      kategori: it.category ?? "-",
      catatan: "",
    })),
    total: o.total,
  };
}

function KartuPesanan({ p, onDetail, onValidasi, onBatal, onUbahStatus, onRefund }) {
  const [dropdown, setDropdown] = useState(false);
  const aktif = ["Menunggu_pembayaran", "Menunggu", "Proses"].includes(p.status);
  const total = p.total;
  const belumBayar = p.status === "Menunggu_pembayaran";
  // Validasi manual hanya untuk pembayaran tunai (CASH) yang masih Menunggu
  const tunaiMenunggu = p.paymentMethod !== "QRIS" && p.paymentStatus === "Menunggu";
  // pelanggan membatalkan setelah bayar: status bisa masih "Menunggu" tapi paymentStatus "Refund_Proses"
  const refundProses = p.paymentStatus === "Refund_Proses";
  const refundSelesai = p.paymentStatus === "Refund_Berhasil";
  const adaRefund = refundProses || refundSelesai;
  const bisaDiubah = (p.status === "Menunggu" || p.status === "Proses") && !adaRefund;
  return (
    <div className={cn("rounded-lg border-2 p-2.5 transition-colors duration-300", aktif ? "border-brand" : "border-garis")}>
      {/* Kepala */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-merah text-[9px] font-bold text-white">
            {pad2(p.queue)}
          </span>
          <div>
            <p className="text-[11px] leading-tight font-bold">No Meja {pad2(p.table)}</p>
            <p className="text-[8px]">Order {String(p.id).padStart(3, "0")}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold">{p.customerName}</p>
          <p className="text-[7.5px] text-teks-muda">{fmtJam(p.createdAt)}</p>
        </div>
      </div>
      <p className="mt-0.5 border-b border-garis pb-1 text-[7.5px] text-teks-muda">{fmtTanggal(p.createdAt)}</p>

      {/* Tabel item */}
      <div className="grid grid-cols-[1fr_40px_64px] gap-y-0.5 border-b border-garis py-1.5 text-[9.5px]">
        <span className="text-[7.5px] text-teks-muda">Menu</span>
        <span className="text-center text-[7.5px] text-teks-muda">Jmlh</span>
        <span className="text-right text-[7.5px] text-teks-muda">Harga</span>
        {p.items.map((it) => (
          <Fragment key={it.menuId}>
            <span>{it.title}</span>
            <span className="text-center">{it.quantity}</span>
            <span className="text-right">{rupiah(it.subtotal, false)}</span>
          </Fragment>
        ))}
      </div>
      <div className="flex justify-between border-b border-garis py-1.5 text-[10px] font-bold">
        <span>Total</span>
        <span>{rupiah(total, false)}</span>
      </div>

      {/* Baris status + detail */}
      <div className="mt-1.5 flex items-center justify-between">
        <div className="relative">
          {belumBayar && p.paymentMethod === "QRIS" && (
        <div className="mt-2 rounded-md bg-abu py-1 text-center text-[9.5px] font-medium text-teks-muda">
          Menunggu pelanggan membayar QRIS
        </div>
      )}
      {bisaDiubah && (
            <>
              <button
                onClick={() => setDropdown((d) => !d)}
                className="flex items-center gap-1 rounded-full bg-abu px-3 py-0.5 text-[8.5px] font-semibold"
              >
                {p.status === "Menunggu" ? "Menunggu" : "Proses"} <ChevronDown className="h-3 w-3" />
              </button>
              {dropdown && (
                <ul className="animate-pop absolute top-full left-0 z-20 mt-0.5 w-[90px] overflow-hidden rounded-md bg-white text-[9px] shadow-lg ring-1 ring-garis">
                  {[statusBerikut[p.status]].filter(Boolean).map((s) => (
                    <li key={s}>
                      <button
                        onClick={() => {
                          setDropdown(false);
                          onUbahStatus(s);
                        }}
                        className="w-full px-3 py-1 text-left hover:bg-brand-soft"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {p.status === "Selesai" && (
            <span className="rounded-full bg-hijau px-4 py-0.5 text-[8.5px] font-semibold text-white">
              Pesanan Selesai
            </span>
          )}
          {p.status === "Batal" && !p.paymentStatus?.startsWith("Refund") && (
            <span className="rounded-full bg-merah px-3 py-0.5 text-[8.5px] font-semibold text-white">
              Pesanan Dibatalkan
            </span>
          )}
          {refundProses && (
            <span className="flex items-center gap-1 rounded-full bg-brand-soft px-3 py-0.5 text-[8.5px] font-semibold text-brand-dark">
              <RotateCcw className="h-3 w-3" /> Refund Proses
            </span>
          )}
          {refundSelesai && (
            <span className="flex items-center gap-1 rounded-full bg-hijau px-3 py-0.5 text-[8.5px] font-semibold text-white">
              <RotateCcw className="h-3 w-3" /> Refund Selesai
            </span>
          )}
        </div>
        <button
          onClick={onDetail}
          className="rounded bg-abu px-2.5 py-0.5 text-[8.5px] font-medium hover:brightness-95"
        >
          Detail Pesanan
        </button>
      </div>

      {/* Aksi: validasi pembayaran tunai (CASH & status Menunggu) + batalkan */}
      {tunaiMenunggu && (
        <div className="mt-2 space-y-1.5">
          <Button variant="hijau" className="w-full py-1.5 text-[10px]" onClick={onValidasi}>
            Validasi Pembayaran
          </Button>
          <Button variant="merah" className="w-full py-1.5 text-[10px]" onClick={onBatal}>
            Batalkan Pesanan
          </Button>
        </div>
      )}
      {bisaDiubah && (
        <div className="mt-2 space-y-1.5">
          <div className="rounded-md bg-hijau-soft py-1 text-center text-[9.5px] font-medium text-hijau">
            Pembayaran telah divalidasi
          </div>
        </div>
      )}

      {/* Informasi pembatalan + refund (jika sudah bayar lalu dibatalkan) */}
      {adaRefund && (
        <div className="mt-2 rounded-md border-2 border-merah p-2">
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold">
            <ReceiptText className="h-4 w-4 text-merah" /> Informasi Pembatalan
          </p>
          <dl className="grid grid-cols-[95px_8px_1fr] text-[9px] leading-relaxed">
            {[
              ["Nama Pelanggan", p.customerName],
              ["Metode Pembayaran", p.paymentMethod ?? "-"],
              ["Total", rupiah(total)],
              ["Status Refund", refundProses ? "Diproses" : "Selesai"],
            ].map(([k, v]) => (
              <Fragment key={k}>
                <dt>{k}</dt>
                <span>:</span>
                <dd className="text-right">{v}</dd>
              </Fragment>
            ))}
          </dl>
          {/* konfirmasi manual hanya untuk refund tunai; refund QRIS diproses lewat Midtrans */}
          {refundProses && p.paymentMethod === "CASH" && (
            <Button variant="merah" className="mt-2 w-full py-1.5 text-[10px]" onClick={onRefund}>
              Konfirmasi Refund
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function PesananPage() {
  const [pesanan, setPesanan] = useState([]);
  const [sudahDimuat, setSudahDimuat] = useState(false);
  const [cari, setCari] = useState("");
  const [batasTampil, setBatasTampil] = useState(0);
  // pesanan yang dipilih dari Dashboard ("Lihat Detail Pesanan" -> ?order=ID)
  const [target, setTarget] = useState(null);
  const [detail, setDetail] = useState(null);
  const [struk, setStruk] = useState(null);
  const [validasi, setValidasi] = useState(null);
  const [batal, setBatal] = useState(null);
  const [status, setStatus] = useState(null);
  const [refund, setRefund] = useState(null);
  const [error, setError] = useState("");

  // Muat pesanan dari backend (dipanggil ulang setiap aksi berhasil)
  async function muatPesanan() {
    try {
      const data = await getOrdersAdmin();
      setPesanan((Array.isArray(data) ? data : []).map((o) => ({ ...o, paymentMethod: metodeBayar(o) })));
      setError("");
    } catch (e) {
      console.error(e);
      setError("Gagal memuat pesanan.");
    } finally {
      setSudahDimuat(true);
    }
  }
  // baca ?order=ID sekali saat halaman dibuka
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("order"));
    if (id) {
      const t = setTimeout(() => setTarget(id), 0);
      return () => clearTimeout(t);
    }
  }, []);

  // setelah data termuat: gulir ke pesanan target lalu beri sorotan sebentar
  useEffect(() => {
    if (!target || !sudahDimuat) return;
    const t = setTimeout(() => {
      const el = document.getElementById(`pesanan-${target}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    const lepas = setTimeout(() => setTarget(null), 4000);
    return () => {
      clearTimeout(t);
      clearTimeout(lepas);
    };
  }, [target, sudahDimuat]);

  useEffect(() => {
    // defer agar setState tidak dipanggil sinkron di body effect
    const t = setTimeout(muatPesanan, 0);
    // polling setiap 10 detik agar pesanan baru muncul otomatis
    const interval = setInterval(muatPesanan, 10000);
    // muat ulang segera saat PantauPesanan mendeteksi perubahan
    window.addEventListener("warungTupaja_pesananBerubah", muatPesanan);
    return () => {
      clearTimeout(t);
      clearInterval(interval);
      window.removeEventListener("warungTupaja_pesananBerubah", muatPesanan);
    };
  }, []);

  const q = cari.toLowerCase();
  // urutkan: yang masih aktif di atas
  const daftar = pesanan
    .filter((p) => !q || `meja ${p.table} ${p.customerName} ${p.id}`.toLowerCase().includes(q))
    .sort(
      (a, b) =>
        kelompok(a) - kelompok(b) ||
        new Date(b.createdAt) - new Date(a.createdAt) ||
        b.id - a.id,
    );
  // awalnya hanya pesanan hari ini + yang masih aktif; pesanan lama lewat tombol
  const utama = daftar.filter(tampilUtama);
  const lainnya = daftar.filter((p) => !tampilUtama(p));
  // pesanan target selalu ikut ditampilkan walau termasuk pesanan lama
  const lainnyaTampil = lainnya.filter((p, i) => i < batasTampil || p.id === target);
  const tampil = q ? daftar : [...utama, ...lainnyaTampil];

  // Validasi pembayaran tunai
  async function prosesValidasi(id) {
    try {
      await confirmCashPayment(id);
      // Tunai sudah dibayar -> struk langsung dicetak (data terbaru, sudah ada nomor antrian)
      if (cetakOtomatisAktif()) {
        try {
          const terbaru = (await getOrdersAdmin()).find((o) => o.id === id);
          mintaCetak(terbaru ?? validasi);
        } catch {
          if (validasi) mintaCetak(validasi);
        }
      }
      await muatPesanan();
    } catch (e) {
      console.error(e);
      setError("Gagal memvalidasi pembayaran.");
    }
    setValidasi(null);
  }
  // Batalkan pesanan
  async function prosesBatal(id) {
    try {
      await cancelOrderAdmin(id);
      await muatPesanan();
    } catch (e) {
      console.error(e);
      setError("Gagal membatalkan pesanan.");
    }
    setBatal(null);
  }
  // Ubah status pesanan (hanya Proses / Selesai)
  async function prosesUbahStatus(id, s) {
    try {
      await updateOrderStatusAdmin(id, s);
      await muatPesanan();
    } catch (e) {
      console.error(e);
      setError("Gagal mengubah status pesanan.");
    }
    setStatus(null);
  }
  // Konfirmasi refund tunai
  async function prosesRefund(id) {
    try {
      await confirmCashRefund(id);
      await muatPesanan();
    } catch (e) {
      console.error(e);
      setError("Gagal mengonfirmasi refund.");
    }
    setRefund(null);
  }

  return (
    <main className="min-h-dvh">
      <PageHeader
        title="Kelola Pesanan"
        subtitle="Pantau dan cek pesanan secara berkala"
        search={cari}
        onSearch={setCari}
      >
        <div className="px-5">
          {error && (
            <p className="mb-2 rounded-md bg-merah-soft px-3 py-1.5 text-[10px] font-semibold text-merah">{error}</p>
          )}
          <h2 className="-mt-1 mb-2.5 text-[12px] font-bold">Pesanan Terbaru</h2>
          <div className="stagger space-y-3" key={cari}>
            {tampil.map((p, i) => (
              <Fragment key={p.id}>
                {/* garis pemisah antara pesanan aktif dan yang sudah selesai */}
                {i > 0 && kelompok(tampil[i - 1]) <= 2 && kelompok(p) >= 3 && (
                  <hr className="mx-6 border-t-2 border-brand" />
                )}
                <div
                  id={`pesanan-${p.id}`}
                  className={cn("rounded-xl transition-shadow duration-500", target === p.id && "ring-4 ring-brand/60")}
                >
                <KartuPesanan
                  p={p}
                  onDetail={() => setDetail(keModal(p))}
                  onValidasi={() => setValidasi(p)}
                  onBatal={() => setBatal(p)}
                  onUbahStatus={(s) => setStatus({ p, s })}
                  onRefund={() => setRefund(p)}
                />
                </div>
              </Fragment>
            ))}
            {tampil.length < daftar.length && (
              <button
                onClick={() => setBatasTampil((n) => n + 10)}
                className="w-full rounded-lg border-2 border-garis py-1.5 text-[10px] font-semibold text-teks-muda hover:border-brand hover:text-brand"
              >
                Lihat pesanan sebelumnya ({daftar.length - tampil.length})
              </button>
            )}
            {!!daftar.length && !tampil.length && (
              <p className="py-4 text-center text-[11px] text-teks-muda">Belum ada pesanan hari ini.</p>
            )}
            {!daftar.length && (
              <p className="py-8 text-center text-[11px] text-teks-muda">
                {!sudahDimuat ? "Memuat..." : pesanan.length ? "Pesanan tidak ditemukan." : "Belum ada pesanan."}
              </p>
            )}
          </div>
        </div>
      </PageHeader>

      <BottomNav />

      {/* Validasi Pembayaran */}
      <Modal open={!!validasi} onClose={() => setValidasi(null)} className="max-w-[300px] px-5 py-5 text-center">
        {validasi && (
          <>
            <Wallet className="mx-auto h-11 w-11 text-hijau" strokeWidth={2.2} />
            <h3 className="mt-1 text-[16px] font-bold">Validasi Pembayaran</h3>
            <p className="text-[11px] leading-snug text-gray-700">
              Pastikan pembayaran pelanggan sudah diterima untuk pesanan ini.
            </p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-2 rounded-md bg-hijau-soft px-3 py-2 text-left text-[10.5px] font-semibold">
              <dt>No. Meja</dt>
              <dd>: {validasi.table}</dd>
              <dt>Metode Pembayaran</dt>
              <dd>: {validasi.paymentMethod ?? "-"}</dd>
              <dt>Total</dt>
              <dd>: {rupiah(validasi.total)}</dd>
            </dl>
            <div className="mt-4 flex gap-2">
              <Button variant="abu" className="flex-1 py-2 text-[11px]" onClick={() => setValidasi(null)}>
                Tutup
              </Button>
              <Button
                variant="hijau"
                className="flex-[1.6] py-2 text-[11px] whitespace-nowrap"
                onClick={() => prosesValidasi(validasi.id)}
              >
                Validasi Pembayaran
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* Batalkan Pesanan */}
      <Modal open={!!batal} onClose={() => setBatal(null)} className="max-w-[300px] px-5 py-5 text-center">
        {batal && (
          <>
            <CircleAlert className="mx-auto h-11 w-11 text-merah" strokeWidth={2} />
            <h3 className="mt-1 text-[16px] font-bold">Batalkan Pesanan?</h3>
            <p className="text-[11px] leading-snug text-gray-700">Apakah anda yakin ingin membatalkan pesanan ini?</p>
            <dl className="mx-auto mt-3 grid w-fit grid-cols-[auto_1fr] gap-x-2 rounded-md bg-abu px-4 py-1.5 text-left text-[10.5px] font-semibold">
              <dt>No. Meja</dt>
              <dd>: {batal.table}</dd>
              <dt>Total</dt>
              <dd>: {rupiah(batal.total)}</dd>
            </dl>
            <div className="mt-3 flex items-center gap-1.5 rounded-md bg-merah-soft px-2.5 py-1.5 text-left text-[9.5px] leading-snug text-merah">
              <CircleAlert className="h-4 w-4 shrink-0" />
              Jika pesanan sudah dibayar, nominal akan dikembalikan kepada pelanggan.
            </div>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="abu" className="min-w-[90px] py-2 text-[11px]" onClick={() => setBatal(null)}>
                Tutup
              </Button>
              <Button variant="merah" className="min-w-[90px] py-2 text-[11px]" onClick={() => prosesBatal(batal.id)}>
                Batalkan
              </Button>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        open={!!status}
        title="Ubah Status?"
        message="Apakah anda yakin ingin mengubah status?"
        confirmText="Ya"
        onCancel={() => setStatus(null)}
        onConfirm={() => {
          if (status) prosesUbahStatus(status.p.id, status.s);
        }}
      />
      <ConfirmDialog
        open={!!refund}
        title="Konfirmasi Refund?"
        message="Pastikan dana sudah dikembalikan kepada pelanggan."
        confirmText="Ya"
        onCancel={() => setRefund(null)}
        onConfirm={() => {
          if (refund) prosesRefund(refund.id);
        }}
      />

      <DetailPesananModal
        pesanan={detail}
        onClose={() => setDetail(null)}
        onCetak={() => {
          setStruk(detail);
          setDetail(null);
        }}
      />
      <StrukModal pesanan={struk} onClose={() => setStruk(null)} />
    </main>
  );
}
