import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Printer, CheckCircle2, Clock, MessageCircle, Building2, ReceiptText } from 'lucide-react';
import { OFFICIAL_ADDRESS, OFFICIAL_WA_DISPLAY, UNIT_META, buildWhatsAppLink, formatIDR } from '../lib/format';
import { UnitType } from '../lib/types';

export interface InvoiceDocumentData {
  id: string;
  invoice_number: string;
  invoice_type: 'dp' | 'pelunasan';
  amount: number;
  due_date: string;
  status: string;
  paid_at: string | null;
  created_at?: string;
  order_number: string;
  client_name: string;
  client_whatsapp?: string;
  package_name: string;
  unit?: UnitType;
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
  if (!invoice) return null;

  const isPaid = invoice.status === 'paid';
  const isDp = invoice.invoice_type === 'dp';
  const issuedDate = (invoice.created_at || new Date().toISOString()).slice(0, 10);
  const unitMeta = invoice.unit ? UNIT_META[invoice.unit] : null;

  const waMessage = isPaid
    ? `Halo ${invoice.client_name}, berikut *KUITANSI LUNAS* resmi dari ANARA:\n\n• No. Kuitansi: *${invoice.invoice_number}*\n• No. Order: *${invoice.order_number}*\n• Layanan: ${invoice.package_name}\n• Jenis: ${isDp ? 'Uang Muka (DP)' : 'Pelunasan'}\n• Nominal Lunas: *${formatIDR(invoice.amount)}*\n\nTerima kasih telah mempercayakan karya Anda kepada ANARA — Beyond Value.`
    : `Halo ${invoice.client_name}, berikut *INVOICE / TAGIHAN RESMI* dari ANARA:\n\n• No. Invoice: *${invoice.invoice_number}*\n• No. Order: *${invoice.order_number}*\n• Layanan: ${invoice.package_name}\n• Tagihan: *${isDp ? 'Uang Muka (DP)' : 'Pelunasan'}*\n• Nominal: *${formatIDR(invoice.amount)}*\n• Jatuh Tempo: *${invoice.due_date}*\n\nTransfer ke Rekening Usaha ANARA:\n${invoice.bank_name || 'Rekening Usaha ANARA'}\nNo. Rek: ${invoice.bank_account_number || '[BELUM DIISI]'}\na.n. ${invoice.bank_account_holder || 'ANARA'}\n\nSetelah transfer, silakan unggah bukti bayar di halaman Lacak Pesanan atau balas WhatsApp Resmi 0581-1699-699.`;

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
          <div className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-md px-5 sm:px-6 py-3.5 border-b border-black/[0.07] flex items-center justify-between gap-2">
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

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={buildWhatsAppLink(waMessage)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#0F9D76]/12 text-[#0F9D76] text-xs font-semibold hover:bg-[#0F9D76]/20 transition"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kirim WA</span>
              </a>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Cetak / PDF</span>
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* ============================================================
              OFFICIAL ANARA INVOICE / RECEIPT SHEET (Brand Guideline p.12)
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
                        Tanggal Lunas: <strong className="text-[#0F9D76]">{(invoice.paid_at || issuedDate).slice(0, 10)}</strong>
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
                  <p className="text-[#737373] mt-0.5">WhatsApp: <strong className="text-[#0A0A0B]">{invoice.client_whatsapp}</strong></p>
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
                        Pembayaran <strong>{isDp ? 'Uang Muka (DP)' : 'Pelunasan Akhir'}</strong>
                        {invoice.dp_scheme ? ` · Skema resmi ${invoice.dp_scheme}` : ''}
                      </p>
                      {invoice.final_amount ? (
                        <p className="text-[11px] text-[#737373] mt-0.5">
                          Total nilai kontrak order: <strong className="text-[#0A0A0B]">{formatIDR(invoice.final_amount)}</strong>
                        </p>
                      ) : null}
                    </td>
                    <td className="py-4 px-4 text-right font-display font-bold text-base text-[#0A0A0B] whitespace-nowrap align-top">
                      {formatIDR(invoice.amount)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Grand Total Bar */}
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

            {/* Payment Instructions OR Paid Stamp */}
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
              <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-black/[0.08] space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#0A0A0B]">
                  <Building2 className="w-4 h-4 text-[#7C3AED]" />
                  <span>Instruksi Pembayaran Transfer (SOP-ANARA-002)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <div className="bg-white p-3 rounded-xl border border-black/[0.06]">
                    <span className="text-[10px] text-[#737373] block">Bank Tujuan</span>
                    <strong className="text-[#0A0A0B]">{invoice.bank_name || 'Rekening Usaha ANARA'}</strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-black/[0.06]">
                    <span className="text-[10px] text-[#737373] block">Nomor Rekening</span>
                    <strong className="font-mono text-[#0A0A0B]">{invoice.bank_account_number || '[BELUM DIISI]'}</strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-black/[0.06]">
                    <span className="text-[10px] text-[#737373] block">Atas Nama</span>
                    <strong className="text-[#0A0A0B]">{invoice.bank_account_holder || 'ANARA'}</strong>
                  </div>
                </div>
                <p className="text-[11px] text-[#737373] leading-relaxed pt-1">
                  Setelah transfer, unggah bukti di halaman <strong>Lacak Pesanan</strong> atau kirim ke WhatsApp Resmi{' '}
                  <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>. Sesuai{' '}
                  <strong>SOP-ANARA-002</strong>, bila lewat <strong>7 hari</strong> sejak tagihan pelunasan terbit
                  belum dibayar, pekerjaan dihentikan sementara.
                </p>
              </div>
            )}

            {/* Footer */}
            <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between text-[10px] text-[#737373]">
              <span>ANARA · Beyond Value · Sintang, Kalimantan Barat</span>
              <span>Dokumen Keuangan Resmi · Manager Keuangan: M. Fadilah Alkadri</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
