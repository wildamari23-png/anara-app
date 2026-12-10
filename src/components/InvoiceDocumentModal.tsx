import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Printer,
  CheckCircle2,
  Clock,
  MessageCircle,
  QrCode,
  ReceiptText,
  Download,
  Share2,
} from 'lucide-react';
import {
  OFFICIAL_ADDRESS,
  OFFICIAL_QRIS_IMAGE,
  OFFICIAL_QRIS_MERCHANT,
  OFFICIAL_QRIS_NMID,
  OFFICIAL_WA_DISPLAY,
  UNIT_META,
  buildWhatsAppLink,
  formatIDR,
} from '../lib/format';
import { UnitType } from '../lib/types';
import { generateInvoicePngBlob } from '../lib/invoiceImage';

export interface InvoiceDocumentData {
  id: string;
  invoice_number: string;
  invoice_type: 'dp' | 'pelunasan' | 'full';
  amount: number;
  due_date: string;
  status: string;
  paid_at: string | null;
  created_at?: string;
  order_number: string;
  client_name: string;
  client_whatsapp?: string;
  package_name: string;
  unit?: UnitType | 'multi';
  final_amount?: number;
  dp_scheme?: string;
  dp_amount?: number;
  remaining_amount?: number;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_holder?: string;
}

interface InvoiceDocumentModalProps {
  invoice: InvoiceDocumentData | null;
  onClose: () => void;
}

export const InvoiceDocumentModal: React.FC<InvoiceDocumentModalProps> = ({ invoice, onClose }) => {
  const [exporting, setExporting] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  if (!invoice) return null;

  const isPaid = invoice.status === 'paid';
  const isDp = invoice.invoice_type === 'dp';
  const isFull = invoice.invoice_type === 'full';
  const payTypeLabel = isFull ? 'Pembayaran Penuh 100% (Tanpa DP)' : isDp ? 'Uang Muka (DP)' : 'Pelunasan Akhir';
  const issuedDate = (invoice.created_at || new Date().toISOString()).slice(0, 10);
  const unitMeta = invoice.unit ? UNIT_META[invoice.unit] : null;
  const fileName = `${invoice.invoice_number}.png`;

  const waCaption = isPaid
    ? `Halo ${invoice.client_name}, berikut *KUITANSI LUNAS* resmi dari ANARA:\n• No. Kuitansi: *${invoice.invoice_number}*\n• No. Order: *${invoice.order_number}*\n• Layanan: ${invoice.package_name}\n• Nominal Lunas: *${formatIDR(invoice.amount)}*\n\nTerima kasih telah mempercayakan karya Anda kepada ANARA — Beyond Value.`
    : `Halo ${invoice.client_name}, berikut *INVOICE RESMI ANARA* beserta *QRIS Pembayaran*:\n• No. Invoice: *${invoice.invoice_number}*\n• No. Order: *${invoice.order_number}*\n• Layanan: ${invoice.package_name}\n• Tagihan (${payTypeLabel}): *${formatIDR(invoice.amount)}*\n• Jatuh Tempo: *${invoice.due_date}*\n• Pembayaran: *QRIS ${OFFICIAL_QRIS_MERCHANT} (NMID ${OFFICIAL_QRIS_NMID})*\n\nSilakan scan QRIS pada gambar invoice ini lalu kirim bukti bayar ke WhatsApp Resmi ${OFFICIAL_WA_DISPLAY}.`;

  const handleDownloadPng = async () => {
    setExporting(true);
    setShareNote(null);
    try {
      const blob = await generateInvoicePngBlob(invoice);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      setShareNote(`Gambar ${fileName} berhasil diunduh!`);
    } catch (err) {
      setShareNote(err instanceof Error ? err.message : 'Gagal membuat gambar PNG.');
    } finally {
      setExporting(false);
    }
  };

  const handleShareImageToWhatsApp = async () => {
    setExporting(true);
    setShareNote(null);
    try {
      const blob = await generateInvoicePngBlob(invoice);
      const pngFile = new File([blob], fileName, { type: 'image/png' });

      // On Android & iOS phones, Web Share API natively attaches the PNG image directly to WhatsApp!
      if (navigator.canShare && navigator.canShare({ files: [pngFile] })) {
        await navigator.share({
          title: `${isPaid ? 'Kuitansi' : 'Invoice'} ANARA — ${invoice.invoice_number}`,
          text: waCaption,
          files: [pngFile],
        });
        setShareNote('Gambar Invoice diteruskan! Pilih WhatsApp di menu bagikan.');
        return;
      }

      // Desktop fallback: copy image to clipboard (if supported) + download PNG + open WhatsApp
      try {
        if (navigator.clipboard && 'ClipboardItem' in window) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        }
      } catch {
        // ignore clipboard permission fallback
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3000);

      window.open(buildWhatsAppLink(waCaption), '_blank', 'noopener,noreferrer');
      setShareNote(
        `Gambar ${fileName} telah diunduh & disalin! Di WhatsApp Web tinggal tempel (Ctrl+V) atau lampirkan file PNG tersebut.`
      );
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setShareNote('Gagal membagikan gambar. Gunakan tombol Download PNG lalu kirim ke WhatsApp.');
      }
    } finally {
      setExporting(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="no-print absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.97 }}
          className="print-only-sheet relative z-10 w-full sm:max-w-2xl max-h-[94dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.08]"
        >
          {/* Sticky Action Bar */}
          <div className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md px-4 sm:px-6 py-3.5 border-b border-black/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ReceiptText className="w-4 h-4 text-[#7C3AED] shrink-0" />
                <span className="font-mono text-xs sm:text-sm font-bold text-[#0A0A0B] truncate">
                  {invoice.invoice_number}
                </span>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                    isPaid
                      ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                      : invoice.status === 'pending_verification'
                      ? 'bg-[#1FA2FF]/15 text-[#0077CC]'
                      : 'bg-[#C6A15B]/15 text-[#9A7836]'
                  }`}
                >
                  {isPaid ? 'LUNAS' : invoice.status === 'pending_verification' ? 'VERIFIKASI' : 'TAGIHAN'}
                </span>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition shrink-0"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Action Buttons: Share Image to WA + Download PNG + Print PDF */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={exporting}
                onClick={handleShareImageToWhatsApp}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F9D76] text-white text-xs font-semibold hover:opacity-95 active:scale-95 disabled:opacity-60 transition"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>{exporting ? 'Membuat Gambar...' : 'Kirim Gambar ke WA'}</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPng}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-aura-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-95 disabled:opacity-60 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>
            </div>

            {shareNote && (
              <div className="text-[11px] font-medium text-[#0F9D76] bg-[#0F9D76]/10 px-3 py-2 rounded-xl">
                {shareNote}
              </div>
            )}
          </div>

          {/* ============================================================
              OFFICIAL ANARA INVOICE / RECEIPT SHEET WITH QRIS
             ============================================================ */}
          <div className="p-6 sm:p-10 space-y-6 text-[#0A0A0B]">
            {/* Header */}
            <div className="pb-5 relative">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <img src="./logo/wordmark-hitam.svg" alt="anara" className="h-8 w-auto mb-1.5" />
                  <p className="text-[10px] font-label text-[#C6A15B] font-semibold">
                    BEYOND VALUE · STUDIO · EDUKASI · TECH
                  </p>
                  <p className="text-[11px] text-[#737373] mt-2 max-w-xs leading-relaxed">
                    {OFFICIAL_ADDRESS}
                    <br />
                    WhatsApp Resmi: <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold mb-2 ${
                      isPaid ? 'bg-[#0F9D76]/15 text-[#0F9D76]' : 'bg-[#0A0A0B] text-white'
                    }`}
                  >
                    {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                    <span>{isPaid ? 'KUITANSI LUNAS' : 'INVOICE TAGIHAN'}</span>
                  </div>
                  <p className="font-mono text-base font-bold text-[#0A0A0B]">{invoice.invoice_number}</p>
                  <p className="text-[11px] text-[#737373] mt-0.5">
                    Tanggal Terbit: <strong className="text-[#0A0A0B]">{issuedDate}</strong>
                  </p>
                  <p className="text-[11px] text-[#737373]">
                    {isPaid ? (
                      <>
                        Tanggal Lunas:{' '}
                        <strong className="text-[#0F9D76]">{(invoice.paid_at || issuedDate).slice(0, 10)}</strong>
                      </>
                    ) : (
                      <>
                        Jatuh Tempo: <strong className="text-rose-600">{invoice.due_date}</strong>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <div className="mt-5 h-[3px] w-full rounded-full bg-aura-gradient" />
            </div>

            {/* Bill To & Order Reference */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F7F5] rounded-2xl p-4 sm:p-5 border border-black/[0.06] text-xs">
              <div>
                <p className="text-[10px] font-label text-[#737373] font-bold">DITAGIHKAN KEPADA</p>
                <p className="text-sm font-bold text-[#0A0A0B] mt-1">{invoice.client_name}</p>
                {invoice.client_whatsapp && (
                  <p className="text-[#737373] mt-0.5">
                    WhatsApp: <strong className="text-[#0A0A0B]">{invoice.client_whatsapp}</strong>
                  </p>
                )}
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-label text-[#737373] font-bold">REFERENSI PESANAN</p>
                <p className="font-mono text-sm font-bold text-[#0A0A0B] mt-1">{invoice.order_number}</p>
                {unitMeta && (
                  <p className="text-[11px] font-semibold mt-0.5" style={{ color: unitMeta.color }}>
                    {unitMeta.name}
                  </p>
                )}
              </div>
            </div>

            {/* Line Items Table */}
            <div className="rounded-2xl border border-black/[0.08] overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0A0A0B] text-white">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Deskripsi Layanan</th>
                    <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/[0.06] bg-white">
                  <tr>
                    <td className="py-4 px-4">
                      <p className="font-bold text-sm text-[#0A0A0B]">{invoice.package_name}</p>
                      <p className="text-[11px] text-[#737373] mt-0.5">
                        <strong>{payTypeLabel}</strong>
                        {invoice.dp_scheme && !isFull ? ` · Skema resmi ${invoice.dp_scheme}` : ''}
                      </p>
                      {invoice.final_amount ? (
                        <p className="text-[11px] text-[#737373] mt-0.5">
                          Total nilai kontrak order:{' '}
                          <strong className="text-[#0A0A0B]">{formatIDR(invoice.final_amount)}</strong>
                        </p>
                      ) : null}
                    </td>
                    <td className="py-4 px-4 text-right font-display font-bold text-base text-[#0A0A0B] whitespace-nowrap align-top">
                      {formatIDR(invoice.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="bg-[#F7F7F5] px-4 py-4 border-t border-black/[0.08] flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10px] font-label text-[#737373] font-bold">
                    {isPaid ? 'TOTAL TELAH DITERIMA (LUNAS)' : 'TOTAL TAGIHAN YANG HARUS DIBAYAR'}
                  </p>
                  {!isPaid && (
                    <p className="text-[11px] text-[#737373]">
                      {isDp
                        ? 'Pengerjaan dimulai segera setelah DP dikonfirmasi Manager Keuangan.'
                        : 'File akhir tanpa watermark langsung terbuka setelah pelunasan dikonfirmasi.'}
                    </p>
                  )}
                </div>
                <div
                  className={`text-xl sm:text-2xl font-display font-bold whitespace-nowrap ${
                    isPaid ? 'text-[#0F9D76]' : 'text-[#7C3AED]'
                  }`}
                >
                  {formatIDR(invoice.amount)}
                </div>
              </div>
            </div>

            {/* Official QRIS Payment Box OR Paid Stamp */}
            {isPaid ? (
              <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/30 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[#0F9D76] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold text-[#0F9D76] text-sm">PEMBAYARAN TERVERIFIKASI LUNAS</p>
                    <p className="text-[#0A0A0B]">
                      Dikonfirmasi oleh <strong>Manager Keuangan ANARA (M. Fadilah Alkadri)</strong>.
                    </p>
                    <p className="text-[#737373]">
                      Kuitansi digital ini sah sebagai bukti pembayaran resmi ANARA (SOP-ANARA-002 & 007).
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-black/[0.08] space-y-4 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 font-bold text-[#0A0A0B]">
                    <QrCode className="w-4 h-4 text-[#7C3AED]" />
                    <span>Pembayaran Resmi via QRIS ({OFFICIAL_QRIS_MERCHANT})</span>
                  </div>
                  <span className="font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-black/10">
                    NMID: {OFFICIAL_QRIS_NMID}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 flex flex-col items-center">
                    <div className="bg-white p-2 rounded-2xl border border-black/10 shadow-xs">
                      <img
                        src={OFFICIAL_QRIS_IMAGE}
                        alt="QRIS Resmi Anara studio"
                        className="w-48 sm:w-full max-w-[210px] h-auto rounded-xl"
                      />
                    </div>
                    <a
                      href={OFFICIAL_QRIS_IMAGE}
                      download="QRIS-Anara-Studio.jpg"
                      className="no-print mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7C3AED] hover:underline"
                    >
                      <Download className="w-3 h-3" /> Simpan Gambar QRIS
                    </a>
                  </div>

                  <div className="sm:col-span-7 space-y-2.5 text-[#27272A]">
                    <p className="font-bold text-[#0A0A0B]">Cara Bayar Mudah (Semua Bank & E-Wallet):</p>
                    <ol className="list-decimal list-inside space-y-1.5 text-[11px] leading-relaxed text-[#52525B]">
                      <li>
                        Buka aplikasi <strong>Mobile Banking</strong> atau <strong>E-Wallet</strong> (BCA, BRI, BNI,
                        Mandiri, BSI, DANA, GoPay, OVO, ShopeePay).
                      </li>
                      <li>
                        Pilih menu <strong>Scan QRIS</strong> lalu pindai kode <strong>{OFFICIAL_QRIS_MERCHANT}</strong>{' '}
                        di samping.
                      </li>
                      <li>
                        Masukkan nominal tepat <strong className="text-[#0A0A0B]">{formatIDR(invoice.amount)}</strong>{' '}
                        dan selesaikan transaksi.
                      </li>
                      <li>
                        Unggah <strong>screenshot bukti bayar</strong> di halaman <strong>Lacak Pesanan</strong> atau
                        kirim ke WhatsApp Resmi <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>.
                      </li>
                    </ol>
                    <a
                      href={buildWhatsAppLink(waCaption)}
                      target="_blank"
                      rel="noreferrer"
                      className="no-print inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F9D76] hover:underline pt-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5" /> Kirim Teks Tagihan via WA ({OFFICIAL_WA_DISPLAY})
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-[10px] text-[#737373]">
              <span>ANARA · Beyond Value · Sintang, Kalimantan Barat</span>
              <span>WA Resmi: {OFFICIAL_WA_DISPLAY} · QRIS NMID {OFFICIAL_QRIS_NMID}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
