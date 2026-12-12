import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Search,
  CheckCircle2,
  Clock,
  FileText,
  Lock,
  Unlock,
  Upload,
  MessageCircle,
  ShieldCheck,
  CreditCard,
  Download,
  ReceiptText,
  QrCode,
  Paperclip,
} from 'lucide-react';
import { api } from '../lib/api';
import { prepareFileForUpload } from '../lib/fileUpload';
import { ContractItem, OrderRecord, PublicInfo } from '../lib/types';
import {
  KANBAN_STAGES,
  OFFICIAL_QRIS_IMAGE,
  OFFICIAL_QRIS_MERCHANT,
  OFFICIAL_QRIS_NMID,
  OFFICIAL_WA_DISPLAY,
  ORDER_STATUS_META,
  UNIT_META,
  buildWhatsAppLink,
  formatIDR,
} from '../lib/format';
import { ContractDocumentModal } from '../components/ContractDocumentModal';
import { InvoiceDocumentData, InvoiceDocumentModal } from '../components/InvoiceDocumentModal';

interface TrackOrderPageProps {
  initialOrderNumber?: string;
}

export const TrackOrderPage: React.FC<TrackOrderPageProps> = ({ initialOrderNumber }) => {
  const [query, setQuery] = useState(initialOrderNumber || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<{
    order: OrderRecord;
    events: Array<{ id: string; title: string; description: string | null; actor_name: string; created_at: string }>;
    sop_checks: Array<{ id: string; sop_code: string; label: string; is_done: number; checked_by: string | null }>;
    contracts: ContractItem[];
    signatures: Array<{ id: string; contract_id: string; signer_name: string; ip_address: string; signed_at: string; doc_hash: string }>;
    invoices: Array<{ id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string; paid_at: string | null }>;
    payments: Array<{ id: string; invoice_id: string; payer_name: string; amount: number; transfer_ref: string | null; status: string; created_at: string }>;
    files: Array<{ id: string; file_category: string; file_name: string; file_url: string | null; file_size_kb: number; is_locked?: boolean; is_edu_confidential: number }>;
    paymentInfo: PublicInfo;
  } | null>(null);

  // Contract & Invoice preview states
  const [previewContract, setPreviewContract] = useState<ContractItem | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceDocumentData | null>(null);
  const [signerName, setSignerName] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [signing, setSigning] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Payment proof upload state (supports MULTIPLE files + automatic payment gateway)
  const [transferRef, setTransferRef] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [creatingGatewayPay, setCreatingGatewayPay] = useState<string | null>(null);

  const loadOrder = async (num: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setError(null);
    setActionMsg(null);
    try {
      const res = await api.trackOrder(num.trim());
      setData(res);
      setSignerName(res.order.client_name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      setQuery(initialOrderNumber);
      loadOrder(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  const handleSignContract = async (contract: ContractItem) => {
    setSigning(true);
    setActionMsg(null);
    try {
      await api.signContract(contract.id, signerName, verifyCode);
      setActionMsg('Kontrak berhasil disetujui secara digital! Tagihan DP otomatis diterbitkan.');
      setVerifyCode('');
      await loadOrder(data!.order.order_number);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal menyetujui kontrak.');
    } finally {
      setSigning(false);
    }
  };

  const handleUploadProof = async (invoiceId: string) => {
    if (!data) return;
    setUploadingProof(true);
    setActionMsg(null);
    try {
      const preparedFiles = [];
      for (const f of proofFiles) {
        preparedFiles.push(await prepareFileForUpload(f));
      }
      await api.uploadPaymentProof(data.order.order_number, {
        invoice_id: invoiceId,
        payer_name: data.order.client_name,
        transfer_ref: transferRef || 'Pembayaran QRIS Anara studio',
        proof_note: proofNote || 'Bukti bayar QRIS diunggah lewat halaman Lacak Pesanan',
        proof_files: preparedFiles,
        proof_file: preparedFiles[0] || null,
      });
      setActionMsg(
        preparedFiles.length > 1
          ? `${preparedFiles.length} berkas bukti bayar berhasil dikirim! Menunggu konfirmasi Manager Keuangan ANARA.`
          : 'Bukti bayar QRIS berhasil terkirim! Menunggu konfirmasi Manager Keuangan ANARA (M. Fadilah Alkadri).'
      );
      setTransferRef('');
      setProofNote('');
      setProofFiles([]);
      await loadOrder(data.order.order_number);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal mengunggah bukti bayar.');
    } finally {
      setUploadingProof(false);
    }
  };

  const handleGatewayCheckout = async (invoiceId: string) => {
    if (!data) return;
    setCreatingGatewayPay(invoiceId);
    setActionMsg(null);
    try {
      const res = await api.createGatewayPayment(data.order.order_number, invoiceId);
      if (res.payment_url) {
        window.open(res.payment_url, '_blank', 'noopener,noreferrer');
        setActionMsg(
          `Tautan pembayaran otomatis (${res.provider.toUpperCase()}) terbuka! Setelah Anda membayar, status tagihan otomatis berubah LUNAS tanpa perlu konfirmasi manual.`
        );
      } else {
        setActionMsg(res.message || 'Tautan pembayaran dibuat.');
      }
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal membuat pembayaran otomatis.');
    } finally {
      setCreatingGatewayPay(null);
    }
  };

  const currentStep = data ? ORDER_STATUS_META[data.order.status]?.step || 1 : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-nav-safe md:pb-16 space-y-6">
      {/* Search Header */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-3xl p-6 sm:p-8 border border-black/[0.06] shadow-xs"
      >
        <span className="text-[11px] font-label text-[#C6A15B] font-semibold">
          LACAK PROGRES · PERSETUJUAN DIGITAL · UNDUH FILE AKHIR
        </span>
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-[#0A0A0B] mt-1 mb-4">
          Lacak Pesanan ANARA
        </h1>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadOrder(query);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#737373] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Masukkan nomor pesanan Anda (format: ANR-YYYY-XXX)"
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-[#F7F7F5] border border-black/10 text-sm font-medium focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3.5 rounded-2xl bg-[#0A0A0B] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition"
          >
            {loading ? 'Mencari...' : 'Lacak Sekarang'}
          </button>
        </form>
      </motion.div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
      )}

      {actionMsg && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 rounded-2xl bg-[#0F9D76]/10 border border-[#0F9D76]/30 text-xs sm:text-sm text-[#0F9D76] font-medium"
        >
          {actionMsg}
        </motion.div>
      )}

      {data && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Order Summary Card */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <span className="font-mono text-sm font-bold px-3 py-1 rounded-full bg-[#0A0A0B] text-white">
                    {data.order.order_number}
                  </span>
                  <span
                    className="text-[11px] font-bold px-3 py-1 rounded-full"
                    style={{
                      backgroundColor: `${UNIT_META[data.order.unit].color}16`,
                      color: UNIT_META[data.order.unit].color,
                    }}
                  >
                    {UNIT_META[data.order.unit].name}
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-3 py-1 rounded-full border ${
                      ORDER_STATUS_META[data.order.status]?.badgeClass
                    }`}
                  >
                    {ORDER_STATUS_META[data.order.status]?.label}
                  </span>
                </div>
                <h2 className="text-xl font-display font-bold text-[#0A0A0B]">{data.order.package_name}</h2>
                <p className="text-xs text-[#737373] mt-1">
                  Klien: <strong className="text-[#0A0A0B]">{data.order.client_name}</strong> · Penanggung Jawab:{' '}
                  <strong className="text-[#0A0A0B]">{data.order.assignee_name}</strong>
                </p>
              </div>

              <div className="bg-[#F7F7F5] rounded-2xl p-4 border border-black/[0.05] sm:text-right shrink-0">
                <div className="text-[10px] font-label text-[#737373]">NILAI AKHIR ({data.order.dp_scheme})</div>
                <div className="text-xl font-display font-bold text-[#0A0A0B]">{formatIDR(data.order.final_amount)}</div>
                <div className="text-[11px] text-[#737373] mt-0.5">
                  Tenggat: <strong className="text-[#0A0A0B]">{data.order.deadline}</strong> · Revisi{' '}
                  {data.order.revision_count}/{data.order.max_revisions}
                </div>
              </div>
            </div>

            {/* 8-Stage Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[11px] text-[#737373] mb-2">
                <span className="font-semibold text-[#0A0A0B]">Progres Tahap SOP</span>
                <span>Tahap {currentStep} dari 8</span>
              </div>
              <div className="w-full h-2.5 bg-[#F7F7F5] rounded-full overflow-hidden mb-3">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(currentStep / 8) * 100}%` }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                  className="h-full bg-aura-gradient rounded-full"
                />
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                {KANBAN_STAGES.map((st, idx) => {
                  const meta = ORDER_STATUS_META[st];
                  const done = idx + 1 <= currentStep;
                  return (
                    <div
                      key={st}
                      className={`text-center py-1.5 px-1 rounded-xl text-[10px] font-medium border ${
                        done
                          ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]'
                          : 'bg-[#F7F7F5] text-[#737373] border-black/[0.04]'
                      }`}
                    >
                      {meta.short}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Digital Contract & Signature Card */}
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#7C3AED]" /> Kontrak & Persetujuan Digital
                </h3>
              </div>

              {data.contracts.length === 0 ? (
                <p className="text-xs text-[#737373]">Kontrak sedang disiapkan tim ANARA.</p>
              ) : (
                data.contracts.map((ct) => {
                  const sig = data.signatures.find((s) => s.contract_id === ct.id);
                  return (
                    <div key={ct.id} className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-xs font-bold text-[#0A0A0B]">{ct.contract_number}</div>
                          <div className="text-xs text-[#737373]">{ct.template_name}</div>
                        </div>
                        <button
                          onClick={() => setPreviewContract({ ...ct, signature: sig || null })}
                          className="px-3 py-1.5 rounded-full bg-white border border-black/10 text-xs font-semibold hover:bg-zinc-50 transition"
                        >
                          Baca PDF
                        </button>
                      </div>

                      {ct.status === 'signed' && sig ? (
                        <div className="p-3 rounded-xl bg-[#0F9D76]/10 border border-[#0F9D76]/25 text-xs text-[#0F9D76] flex items-start gap-2">
                          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <p className="font-bold">Disetujui Digital oleh {sig.signer_name}</p>
                            <p className="text-[11px] opacity-85">
                              {sig.signed_at} · IP {sig.ip_address}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                          <p className="text-[11px] text-[#737373]">
                            Setujui kontrak secara digital dengan nama terang & kode verifikasi 6 digit yang dikirim oleh
                            Admin WhatsApp ANARA (<strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>).
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={signerName}
                              onChange={(e) => setSignerName(e.target.value)}
                              placeholder="Nama terang Anda"
                              className="px-3 py-2.5 rounded-xl bg-white border border-black/10 text-xs focus:border-[#7C3AED] focus:outline-none"
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={verifyCode}
                              onChange={(e) => setVerifyCode(e.target.value)}
                              placeholder="Kode konfirmasi 6 digit"
                              className="px-3 py-2.5 rounded-xl bg-white border border-black/10 text-xs font-mono focus:border-[#7C3AED] focus:outline-none"
                            />
                          </div>
                          <button
                            onClick={() => handleSignContract(ct)}
                            disabled={signing}
                            className="w-full py-2.5 rounded-xl bg-aura-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-[0.98] transition"
                          >
                            {signing ? 'Menyimpan Jejak Persetujuan...' : 'Setujui Kontrak Secara Digital'}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Invoices & Payment Proof Upload */}
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#0F9D76]" /> Tagihan & Pembayaran
              </h3>

              {/* Official QRIS Payment Card */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col sm:flex-row items-center gap-4 text-xs">
                <div className="shrink-0 flex flex-col items-center">
                  <div className="bg-white p-1.5 rounded-xl border border-black/10 shadow-xs">
                    <img
                      src={OFFICIAL_QRIS_IMAGE}
                      alt="QRIS Resmi Anara studio"
                      className="w-28 h-auto rounded-lg"
                    />
                  </div>
                  <a
                    href={OFFICIAL_QRIS_IMAGE}
                    download="QRIS-Anara-Studio.jpg"
                    className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#7C3AED] hover:underline"
                  >
                    <Download className="w-3 h-3" /> Simpan QRIS
                  </a>
                </div>
                <div className="space-y-1 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 font-bold text-[#0A0A0B]">
                    <QrCode className="w-4 h-4 text-[#7C3AED]" />
                    <span>Pembayaran Resmi via QRIS ({OFFICIAL_QRIS_MERCHANT})</span>
                  </div>
                  <div className="text-[#737373]">
                    NMID: <span className="font-mono font-bold text-[#0A0A0B]">{OFFICIAL_QRIS_NMID}</span> · Semua Bank & E-Wallet
                  </div>
                  <div className="text-[11px] text-[#737373]">
                    Scan QRIS di samping lalu unggah screenshot bukti bayar di bawah ini untuk dikonfirmasi Manager Keuangan (M. Fadilah Alkadri).
                  </div>
                </div>
              </div>

              {data.invoices.length === 0 ? (
                <p className="text-xs text-[#737373]">
                  Tagihan DP akan terbit otomatis setelah kontrak disetujui secara digital.
                </p>
              ) : (
                <div className="space-y-3">
                  {data.invoices.map((inv) => (
                    <div key={inv.id} className="p-4 rounded-2xl border border-black/[0.07] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#0A0A0B]">
                            {inv.invoice_type === 'full'
                              ? 'Tagihan Bayar Penuh (100% Tanpa DP)'
                              : inv.invoice_type === 'dp'
                              ? 'Tagihan Uang Muka (DP)'
                              : 'Tagihan Pelunasan'}
                          </div>
                          <div className="font-mono text-[11px] text-[#737373]">{inv.invoice_number}</div>
                        </div>
                        <div className="text-right space-y-1">
                          <div className="font-display font-bold text-sm text-[#0A0A0B]">{formatIDR(inv.amount)}</div>
                          <div className="flex items-center justify-end gap-1.5 flex-wrap">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                inv.status === 'paid'
                                  ? 'bg-[#0F9D76]/12 text-[#0F9D76]'
                                  : inv.status === 'pending_verification'
                                  ? 'bg-[#1FA2FF]/12 text-[#0077CC]'
                                  : 'bg-[#C6A15B]/15 text-[#9A7836]'
                              }`}
                            >
                              {inv.status === 'paid'
                                ? 'Lunas Dikonfirmasi'
                                : inv.status === 'pending_verification'
                                ? 'Menunggu Verifikasi'
                                : 'Belum Dibayar'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewInvoice({
                                  ...inv,
                                  order_number: data.order.order_number,
                                  client_name: data.order.client_name,
                                  client_whatsapp: data.order.client_whatsapp,
                                  package_name: data.order.package_name,
                                  unit: data.order.unit,
                                  final_amount: data.order.final_amount,
                                  dp_scheme: data.order.dp_scheme,
                                  bank_name: data.paymentInfo.bankName,
                                  bank_account_number: data.paymentInfo.bankAccountNumber,
                                  bank_account_holder: data.paymentInfo.bankAccountHolder,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0A0A0B] text-white text-[10px] font-semibold hover:bg-zinc-800 transition"
                            >
                              <ReceiptText className="w-3 h-3" />
                              <span>{inv.status === 'paid' ? 'Kuitansi PDF' : 'Invoice PDF'}</span>
                            </button>
                          </div>
                        </div>
                      </div>

                      {inv.status === 'unpaid' && (
                        <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                          {/* Automatic Payment Gateway Button if enabled by Owner */}
                          {(data.paymentInfo as PublicInfo & { gatewayProvider?: string }).gatewayProvider &&
                            (data.paymentInfo as PublicInfo & { gatewayProvider?: string }).gatewayProvider !== 'manual' && (
                              <button
                                type="button"
                                disabled={creatingGatewayPay === inv.id}
                                onClick={() => handleGatewayCheckout(inv.id)}
                                className="w-full py-3 rounded-xl bg-aura-gradient text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] disabled:opacity-60 transition"
                              >
                                <CreditCard className="w-4 h-4" />
                                <span>
                                  {creatingGatewayPay === inv.id
                                    ? 'Menyiapkan Pembayaran Otomatis...'
                                    : `Bayar Otomatis Sekarang (Verifikasi Instan · ${(
                                        data.paymentInfo as PublicInfo & { gatewayProvider?: string }
                                      ).gatewayProvider?.toUpperCase()})`}
                                </span>
                              </button>
                            )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={transferRef}
                              onChange={(e) => setTransferRef(e.target.value)}
                              placeholder="Aplikasi / Bank (mis. DANA / BRI QRIS)"
                              className="px-3 py-2 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs focus:bg-white focus:outline-none"
                            />
                            <input
                              type="text"
                              value={proofNote}
                              onChange={(e) => setProofNote(e.target.value)}
                              placeholder="Catatan / jam bayar"
                              className="px-3 py-2 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs focus:bg-white focus:outline-none"
                            />
                          </div>
                          <label className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-dashed border-black/20 hover:border-[#7C3AED] cursor-pointer text-xs transition">
                            <span className="flex items-center gap-2 text-[#52525B] truncate">
                              <Paperclip className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                              <span className="truncate">
                                {proofFiles.length > 0
                                  ? `${proofFiles.length} file dipilih (+ tambah lagi)`
                                  : 'Upload 1 atau banyak foto / file bukti bayar QRIS'}
                              </span>
                            </span>
                            <span className="shrink-0 text-[10px] font-bold text-[#7C3AED]">Pilih File</span>
                            <input
                              type="file"
                              multiple
                              accept="image/*,.pdf"
                              onChange={(e) => {
                                const picked = Array.from(e.target.files || []);
                                if (picked.length > 0) setProofFiles((prev) => [...prev, ...picked]);
                                e.target.value = '';
                              }}
                              className="hidden"
                            />
                          </label>
                          {proofFiles.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-[#F7F7F5] border border-black/[0.06] space-y-1">
                              {proofFiles.map((f, idx) => (
                                <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2 text-[11px]">
                                  <span className="truncate text-[#0A0A0B]">{f.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => setProofFiles((prev) => prev.filter((_, i) => i !== idx))}
                                    className="text-rose-600 font-bold shrink-0"
                                  >
                                    Hapus
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                          <button
                            onClick={() => handleUploadProof(inv.id)}
                            disabled={uploadingProof}
                            className="w-full py-2.5 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-zinc-800 transition"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>
                              {uploadingProof
                                ? 'Mengunggah Bukti...'
                                : proofFiles.length > 1
                                ? `Kirim ${proofFiles.length} Bukti Pembayaran`
                                : 'Kirim Bukti Pembayaran QRIS'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Files & Timeline Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Deliverables / Files (Locked until Paid) */}
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                {data.order.is_fully_paid ? (
                  <Unlock className="w-4 h-4 text-[#0F9D76]" />
                ) : (
                  <Lock className="w-4 h-4 text-[#C6A15B]" />
                )}
                File Draf & File Akhir
              </h3>

              {data.files.length === 0 ? (
                <p className="text-xs text-[#737373]">
                  Belum ada file diunggah. Draf akan muncul di sini saat pengerjaan berjalan.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.files.map((f) => (
                    <div
                      key={f.id}
                      className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-black/10">
                            {f.file_category.replace('_', ' ')}
                          </span>
                          {f.is_edu_confidential === 1 && (
                            <span className="text-[10px] font-bold text-[#0F9D76]">Rahasia Edukasi</span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#0A0A0B] truncate">{f.file_name}</p>
                      </div>
                      {f.is_locked ? (
                        <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                          <Lock className="w-3 h-3" /> Terkunci (Belum Lunas)
                        </span>
                      ) : (
                        <a
                          href={api.getFileDownloadUrl(f.file_url)}
                          target={f.file_url?.startsWith('/api/') ? '_blank' : undefined}
                          rel="noreferrer"
                          onClick={(e) => {
                            if (!f.file_url || f.file_url.startsWith('#')) {
                              e.preventDefault();
                              setActionMsg(`File "${f.file_name}" berstatus TERBUKA (data contoh) dan siap diunduh.`);
                            }
                          }}
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F9D76] text-white text-[11px] font-semibold hover:opacity-90 transition"
                        >
                          <Download className="w-3 h-3" /> Unduh
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <a
                href={buildWhatsAppLink(
                  `Halo ANARA, saya ingin menanyakan progres pesanan ${data.order.order_number} (${data.order.package_name}).`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F9D76] hover:underline pt-1"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Admin WhatsApp Resmi ({OFFICIAL_WA_DISPLAY})
              </a>
            </div>

            {/* SOP Checklist & Activity Log */}
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#1FA2FF]" /> Checklist SOP & Riwayat
              </h3>
              <div className="space-y-2">
                {data.sop_checks.map((chk) => (
                  <div key={chk.id} className="flex items-start gap-2.5 text-xs">
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        chk.is_done ? 'text-[#0F9D76]' : 'text-zinc-300'
                      }`}
                    />
                    <div>
                      <span className="font-mono font-bold text-[11px] text-[#7C3AED] mr-1.5">{chk.sop_code}</span>
                      <span className={chk.is_done ? 'text-[#0A0A0B]' : 'text-[#737373]'}>{chk.label}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      <ContractDocumentModal contract={previewContract} onClose={() => setPreviewContract(null)} />
      <InvoiceDocumentModal invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />
    </div>
  );
};
