import React, { useEffect, useMemo, useState } from 'react';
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
  Handshake,
  RefreshCw,
  Sparkles,
  XCircle,
  Ban,
  FolderOpen,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { api } from '../lib/api';
import { downloadContractPdf } from '../lib/contractPdf';
import { prepareFileForUpload } from '../lib/fileUpload';
import { ContractItem, OrderLineItem, OrderRecord, PublicInfo } from '../lib/types';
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
    linked_orders?: Array<{
      order: OrderRecord;
      events: Array<{ id: string; title: string; description: string | null; actor_name: string; created_at: string }>;
      sop_checks: Array<{ id: string; sop_code: string; label: string; is_done: number; checked_by: string | null }>;
      contracts: ContractItem[];
      signatures: Array<{ id: string; contract_id: string; signer_name: string; ip_address: string; signed_at: string; doc_hash: string }>;
      invoices: Array<{ id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string; paid_at: string | null }>;
      payments: Array<{ id: string; invoice_id: string; payer_name: string; amount: number; transfer_ref: string | null; status: string; created_at: string }>;
      files: Array<{ id: string; file_category: string; file_name: string; file_url: string | null; file_size_kb: number; is_locked?: boolean; is_edu_confidential: number }>;
    }>;
    paymentInfo: PublicInfo & { gatewayProvider?: string };
  } | null>(null);

  // Contract & Invoice preview states
  const [previewContract, setPreviewContract] = useState<ContractItem | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceDocumentData | null>(null);
  const [signerName, setSignerName] = useState('');
  const [signing, setSigning] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Per-item negotiation states (customer response + final checkout option)
  const [reofferInputs, setReofferInputs] = useState<Record<number, string>>({});
  const [reofferNotes, setReofferNotes] = useState<Record<number, string>>({});
  const [reofferOpenIdx, setReofferOpenIdx] = useState<number | null>(null);
  const [negoBusy, setNegoBusy] = useState(false);
  const [cancelOrderModalOpen, setCancelOrderModalOpen] = useState(false);
  const [finalPayOption, setFinalPayOption] = useState<'dp50' | 'full'>('full');
  const [finalizingCheckout, setFinalizingCheckout] = useState(false);

  // Payment proof upload state (ONLY shown when gatewayProvider === 'manual')
  const [transferRef, setTransferRef] = useState('');
  const [proofNote, setProofNote] = useState('');
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [creatingGatewayPay, setCreatingGatewayPay] = useState<string | null>(null);

  const loadOrder = async (num: string, silent = false) => {
    if (!num.trim()) return;
    if (!silent) setLoading(true);
    setError(null);
    try {
      const res = await api.trackOrder(num.trim());
      setData(res as typeof data);
      setSignerName(res.order.client_name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.');
      if (!silent) setData(null);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      setQuery(initialOrderNumber);
      loadOrder(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  // Parse per-item negotiation items from order.items_json
  const lineItems = useMemo<OrderLineItem[]>(() => {
    if (!data?.order.items_json) return [];
    try {
      const parsed = JSON.parse(data.order.items_json);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [data?.order.items_json]);

  const isOrderCancelled = data?.order.status === 'dibatalkan';
  const hasNegotiationItems = lineItems.some((it) => Boolean(it.nego_status));
  const activeLineItems = lineItems.filter((it) => it.nego_status !== 'cancelled');
  const allItemsAgreed =
    hasNegotiationItems && activeLineItems.length > 0 && activeLineItems.every((it) => it.nego_status === 'agreed');
  const hasActionableItems = activeLineItems.some(
    (it) => it.nego_status === 'approved' || it.nego_status === 'countered'
  );
  const agreedGrandTotal = useMemo(() => {
    if (!hasNegotiationItems) return data?.order.final_amount || 0;
    return activeLineItems.reduce(
      (sum, it) => sum + Number(it.agreed_price ?? it.worker_offer ?? it.client_offer ?? it.subtotal ?? 0),
      0
    );
  }, [hasNegotiationItems, activeLineItems, data?.order.final_amount]);

  const activeGateway = data?.paymentInfo?.gatewayProvider || 'manual';
  const isGatewayMode = activeGateway !== 'manual';

  // Strict sequential customer gates:
  // 0) Cancelled orders hide contract & payment completely
  // 1) Contract appears ONLY after ALL active negotiation items are agreed
  // 2) Payment (DP 50% / Full 100% + Midtrans/QRIS) appears ONLY after Contract is signed!
  const canShowContract = !isOrderCancelled && (!hasNegotiationItems || allItemsAgreed);
  const isContractSigned = data
    ? data.contracts.length === 0 || data.contracts.every((c) => c.status === 'signed')
    : false;
  const canShowPayment = !isOrderCancelled && canShowContract && isContractSigned;

  const handleSignContract = async (contract: ContractItem) => {
    setSigning(true);
    setActionMsg(null);
    try {
      await api.signContract(contract.id, signerName || data?.order.client_name || 'Klien ANARA');
      setActionMsg('Kontrak berhasil ditandatangani secara digital! Silakan lanjut pilih pembayaran (DP 50% atau Pelunasan 100%) di bawah.');
      await loadOrder(data!.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal menyetujui kontrak.');
    } finally {
      setSigning(false);
    }
  };

  const handleAcceptItem = async (idx: number) => {
    if (!data) return;
    setNegoBusy(true);
    setActionMsg(null);
    try {
      const res = await api.respondNegotiation(data.order.order_number, { action: 'accept', item_index: idx });
      // Instant UI update so customer sees "Sepakat ✓" immediately without waiting for reload
      setData((prev) =>
        prev
          ? {
              ...prev,
              order: {
                ...prev.order,
                items_json: JSON.stringify(res.items),
                final_amount: res.total_amount,
              },
            }
          : prev
      );
      setActionMsg(
        res.all_agreed
          ? 'Semua item telah SEPAKAT! Kontrak digital kini terbuka — silakan tanda tangani kontrak untuk membuka pembayaran.'
          : 'Harga item berhasil disepakati!'
      );
      await loadOrder(data.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal menyetujui harga item.');
    } finally {
      setNegoBusy(false);
    }
  };

  const handleAcceptAllItems = async () => {
    if (!data) return;
    setNegoBusy(true);
    setActionMsg(null);
    try {
      const res = await api.respondNegotiation(data.order.order_number, { action: 'accept_all' });
      setData((prev) =>
        prev
          ? {
              ...prev,
              order: {
                ...prev.order,
                items_json: JSON.stringify(res.items),
                final_amount: res.total_amount,
              },
            }
          : prev
      );
      setActionMsg(
        res.all_agreed
          ? 'Seluruh harga negosiasi SEPAKAT! Kontrak digital kini terbuka — silakan klik Tanda Tangan Persetujuan Kontrak untuk lanjut ke pembayaran.'
          : 'Semua item yang sudah ditinjau pekerja telah Anda setujui.'
      );
      await loadOrder(data.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal menyetujui semua item.');
    } finally {
      setNegoBusy(false);
    }
  };

  const handleReofferItem = async (idx: number) => {
    if (!data) return;
    const val = Math.round(Number(reofferInputs[idx] || 0));
    if (!val || val <= 0) {
      setActionMsg('Masukkan nominal tawaran ulang yang valid.');
      return;
    }
    setNegoBusy(true);
    setActionMsg(null);
    try {
      await api.respondNegotiation(data.order.order_number, {
        action: 'reoffer',
        item_index: idx,
        client_offer: val,
        client_note: reofferNotes[idx] || undefined,
      });
      setReofferOpenIdx(null);
      setActionMsg('Tawaran ulang Anda telah dikirim ke tim pelaksana! Anda akan menerima notifikasi email saat ditinjau.');
      await loadOrder(data.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal mengirim tawaran ulang.');
    } finally {
      setNegoBusy(false);
    }
  };

  const handleCancelItem = async (idx: number) => {
    if (!data) return;
    setNegoBusy(true);
    setActionMsg(null);
    try {
      const res = await api.respondNegotiation(data.order.order_number, {
        action: 'cancel_item',
        item_index: idx,
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              order: {
                ...prev.order,
                items_json: JSON.stringify(res.items),
                final_amount: res.total_amount,
                status: res.cancelled_order ? 'dibatalkan' : prev.order.status,
              },
            }
          : prev
      );
      setActionMsg(
        res.cancelled_order
          ? 'Semua item dilepas — pesanan ini dibatalkan.'
          : res.all_agreed
          ? 'Item berhasil dilepas! Sisa paket Anda sudah SEPAKAT semua — Kontrak Digital kini terbuka di bawah.'
          : 'Item tersebut berhasil dilepas dari pesanan. Anda hanya melanjutkan paket yang masih aktif.'
      );
      await loadOrder(data.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal melepas item.');
    } finally {
      setNegoBusy(false);
    }
  };

  const handleCancelWholeOrder = async () => {
    if (!data) return;
    setNegoBusy(true);
    setActionMsg(null);
    try {
      await api.respondNegotiation(data.order.order_number, {
        action: 'cancel_order',
        reason: 'Dibatalkan keseluruhan oleh pelanggan karena belum sepakat harga.',
      });
      setCancelOrderModalOpen(false);
      setActionMsg(`Pesanan ${data.order.order_number} berhasil dibatalkan keseluruhannya.`);
      await loadOrder(data.order.order_number, true);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal membatalkan pesanan.');
    } finally {
      setNegoBusy(false);
    }
  };

  const handleFinalizeCheckout = async () => {
    if (!data) return;
    setFinalizingCheckout(true);
    setActionMsg(null);
    try {
      const res = await api.finalizeNegotiationCheckout(data.order.order_number, finalPayOption);
      setActionMsg(
        `Checkout final berhasil! Invoice ${res.invoice.invoice_number} (${formatIDR(res.invoice.amount)}) otomatis terbit. Silakan selesaikan pembayaran di bawah.`
      );
      await loadOrder(data.order.order_number);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal menyelesaikan checkout.');
    } finally {
      setFinalizingCheckout(false);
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
        'Pembayaran berhasil & langsung terverifikasi LUNAS secara otomatis! Invoice/Kuitansi resmi dan progres pesanan telah diperbarui.'
      );
      setTransferRef('');
      setProofNote('');
      setProofFiles([]);
      await loadOrder(data.order.order_number);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal memproses pembayaran.');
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
          `Halaman pembayaran otomatis (${res.provider.toUpperCase()}) terbuka! Begitu Anda selesai membayar, status tagihan otomatis berubah LUNAS.`
        );
      } else {
        setActionMsg(res.message || 'Tautan pembayaran dibuat.');
      }
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Gagal membuat tautan pembayaran otomatis.');
    } finally {
      setCreatingGatewayPay(null);
    }
  };

  const currentStep = data ? ORDER_STATUS_META[data.order.status]?.step || 1 : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12 pb-nav-safe md:pb-16 space-y-6">
      {/* Search Header — Ocean Teal Modern App Banner */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden bg-ocean-hero text-white rounded-[32px] p-6 sm:p-8 shadow-[0_20px_50px_rgba(19,57,82,0.2)]"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.75) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />
        <div className="relative z-10">
          <span className="inline-block px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-[#E4FF54] text-[10px] font-label font-extrabold">
            NEGOSIASI HARGA · KONTRAK DIGITAL · AUTO GDRIVE
          </span>
          <h1 className="text-2xl sm:text-3xl font-display font-black uppercase text-white mt-2 mb-4 tracking-tight">
            Lacak &amp; Negosiasi Pesanan ANARA
          </h1>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadOrder(query);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Masukkan nomor pesanan Anda (format: ANR-YYYY-XXX)"
                className="w-full pl-11 pr-4 py-3.5 rounded-full bg-white text-[#111318] border-0 text-sm font-semibold shadow-sm focus:outline-none focus:ring-2 focus:ring-[#E4FF54] transition"
              />
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              type="submit"
              disabled={loading}
              className="px-7 py-3.5 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-sm uppercase tracking-wide shadow-md transition"
            >
              {loading ? 'Mencari...' : 'Buka Pesanan'}
            </motion.button>
          </form>
        </div>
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
          {/* Unified Multi-PJ Order Switcher — Client Sees ALL Split Orders in ONE Place! */}
          {data.linked_orders && data.linked_orders.length > 1 && (() => {
            const combinedTotal = data.linked_orders.reduce(
              (sum, lo) => (lo.order.status === 'dibatalkan' ? sum : sum + Number(lo.order.final_amount || 0)),
              0
            );
            return (
              <div className="bg-gradient-to-br from-[#0A0A0B] to-zinc-900 text-white rounded-3xl p-5 sm:p-6 shadow-lg space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-label text-violet-300 font-bold">
                      PESANAN TERPADU ({data.linked_orders.length} UNIT DALAM 1 CHECKOUT)
                    </span>
                    <h2 className="text-base sm:text-lg font-display font-bold mt-0.5">
                      Seluruh Paket Pesanan Anda dalam Satu Halaman
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Setiap unit ditangani langsung oleh Penanggung Jawabnya masing-masing. Klik kartu unit di bawah untuk melihat negosiasi, kontrak, atau pembayarannya tanpa pindah halaman.
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <span className="text-[10px] text-zinc-400 block">TOTAL GABUNGAN AKTIF</span>
                    <span className="text-xl font-display font-bold text-emerald-400">{formatIDR(combinedTotal)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {data.linked_orders.map((lo) => {
                    const isCurrent = lo.order.order_number === data.order.order_number;
                    const meta = UNIT_META[lo.order.unit];
                    const stMeta = ORDER_STATUS_META[lo.order.status];
                    return (
                      <button
                        key={lo.order.id}
                        type="button"
                        onClick={() => {
                          setQuery(lo.order.order_number);
                          setData((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  order: lo.order,
                                  events: lo.events,
                                  sop_checks: lo.sop_checks,
                                  contracts: lo.contracts,
                                  signatures: lo.signatures,
                                  invoices: lo.invoices,
                                  payments: lo.payments,
                                  files: lo.files,
                                }
                              : prev
                          );
                        }}
                        className={`text-left p-3.5 rounded-2xl border transition space-y-1.5 ${
                          isCurrent
                            ? 'bg-white text-[#0A0A0B] border-white shadow-md ring-2 ring-[#7C3AED]/40'
                            : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-mono text-[11px] font-bold ${isCurrent ? 'text-[#7C3AED]' : 'text-violet-300'}`}>
                            {lo.order.order_number}
                          </span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: isCurrent ? `${meta.color}18` : 'rgba(255,255,255,0.14)',
                              color: isCurrent ? meta.color : '#fff',
                            }}
                          >
                            {meta.name}
                          </span>
                        </div>
                        <p className="text-xs font-bold line-clamp-1">{lo.order.package_name}</p>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className={isCurrent ? 'text-[#52525B]' : 'text-zinc-300'}>
                            {stMeta?.label} · PJ: {lo.order.assignee_name.split(' ').slice(0, 2).join(' ')}
                          </span>
                          <span className="font-display font-bold">{formatIDR(lo.order.final_amount)}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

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
                  Klien: <strong className="text-[#0A0A0B]">{data.order.client_name}</strong>
                  {data.order.client_email ? ` (${data.order.client_email})` : ''} · PJ:{' '}
                  <strong className="text-[#0A0A0B]">{data.order.assignee_name}</strong>
                </p>
              </div>

              <div className="bg-[#F7F7F5] rounded-2xl p-4 border border-black/[0.05] sm:text-right shrink-0">
                <div className="text-[10px] font-label text-[#737373]">
                  {allItemsAgreed || !hasNegotiationItems ? `TOTAL SEPAKAT (${data.order.dp_scheme})` : 'ESTIMASI NEGOSIASI'}
                </div>
                <div className="text-xl font-display font-bold text-[#0A0A0B]">{formatIDR(agreedGrandTotal)}</div>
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

          {/* Cancelled Order Notice */}
          {isOrderCancelled && (
            <div className="p-5 rounded-3xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-800">
              <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-sm text-rose-900">Pesanan Ini Telah Dibatalkan</p>
                <p className="mt-0.5 leading-relaxed">
                  Pesanan <strong>{data.order.order_number}</strong> sudah dibatalkan sehingga tidak ada tagihan atau kontrak yang perlu dilanjutkan. Anda dapat membuat pesanan baru kapan saja di Katalog ANARA.
                </p>
              </div>
            </div>
          )}

          {/* ============================================================
              PANEL NEGOSIASI HARGA PER ITEM (TAMPIL BILA ADA ITEM NEGO)
             ============================================================ */}
          {hasNegotiationItems && !isOrderCancelled && (
            <div className="bg-white rounded-3xl p-6 border border-[#7C3AED]/20 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-label text-[#7C3AED] font-bold">
                    TAHAP 1 · NEGOSIASI HARGA PER ITEM
                  </span>
                  <h3 className="text-lg font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
                    <Handshake className="w-5 h-5 text-[#7C3AED]" /> Status Negosiasi & Persetujuan Item
                  </h3>
                  <p className="text-xs text-[#737373] mt-0.5">
                    Jika salah satu paket tidak cocok, Anda bisa klik <strong>Lepas Item Ini</strong> (ambil paket lain saja) atau <strong>Batalkan Pesanan</strong>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadOrder(data.order.order_number)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#F7F7F5] text-xs font-semibold text-[#52525B] hover:text-[#0A0A0B]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
                  </button>
                  {hasActionableItems && !allItemsAgreed && (
                    <button
                      type="button"
                      disabled={negoBusy}
                      onClick={handleAcceptAllItems}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F9D76] text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Setujui Semua Harga
                    </button>
                  )}
                  {data.order.is_dp_paid === 0 && data.order.is_fully_paid === 0 && (
                    <button
                      type="button"
                      disabled={negoBusy}
                      onClick={() => setCancelOrderModalOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-100 disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" /> Batalkan Keseluruhan
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {lineItems.map((it, idx) => {
                  const st = it.nego_status || 'pending_review';
                  const isCancelledItem = st === 'cancelled';
                  const activeOffer = Number(it.worker_offer ?? it.client_offer ?? it.subtotal);
                  const isReoffering = reofferOpenIdx === idx;

                  return (
                    <div
                      key={`${it.package_id}-${idx}`}
                      className={`p-4 rounded-2xl border space-y-3 ${
                        isCancelledItem
                          ? 'bg-zinc-100/80 border-zinc-200 opacity-65'
                          : st === 'agreed'
                          ? 'bg-[#0F9D76]/[0.05] border-[#0F9D76]/30'
                          : st === 'approved'
                          ? 'bg-[#7C3AED]/[0.05] border-[#7C3AED]/30'
                          : st === 'countered'
                          ? 'bg-amber-50/70 border-amber-300/60'
                          : 'bg-[#F7F7F5] border-black/[0.06]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs font-bold text-[#0A0A0B] ${isCancelledItem ? 'line-through text-zinc-500' : ''}`}>
                              {idx + 1}. {it.package_name} ×{it.qty}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                                isCancelledItem
                                  ? 'bg-rose-100 text-rose-700'
                                  : st === 'agreed'
                                  ? 'bg-[#0F9D76] text-white'
                                  : st === 'approved'
                                  ? 'bg-[#7C3AED] text-white'
                                  : st === 'countered'
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-zinc-200 text-zinc-700'
                              }`}
                            >
                              {isCancelledItem
                                ? 'Dilepas / Tidak Diambil'
                                : st === 'agreed'
                                ? 'Sepakat ✓'
                                : st === 'approved'
                                ? 'Disetujui Pekerja — Klik Setujui'
                                : st === 'countered'
                                ? 'Penawaran Balik dari Pekerja'
                                : 'Menunggu Pengecekan Pekerja'}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[#52525B]">
                            <span>Katalog: {formatIDR(it.subtotal)}</span>
                            <span>
                              Ajuan Anda: <strong className="text-[#0A0A0B]">{formatIDR(Number(it.client_offer ?? it.subtotal))}</strong>
                            </span>
                            {it.worker_offer !== null && it.worker_offer !== undefined && (
                              <span className="text-[#7C3AED] font-bold">
                                Harga Tim ANARA: {formatIDR(Number(it.worker_offer))}
                              </span>
                            )}
                          </div>

                          {it.nego_note && (
                            <p className="text-[11px] text-[#52525B] mt-1 italic">Catatan: &ldquo;{it.nego_note}&rdquo;</p>
                          )}
                        </div>

                        <div className="flex items-center sm:flex-col sm:items-end justify-between gap-2 shrink-0">
                          <div className="text-left sm:text-right">
                            <div className="text-[10px] text-[#737373]">
                              {isCancelledItem ? 'DILEPAS' : st === 'agreed' ? 'HARGA SEPAKAT' : st === 'countered' ? 'TAWARAN PEKERJA' : 'HARGA AJUAN'}
                            </div>
                            <div className={`text-base font-display font-bold ${isCancelledItem ? 'line-through text-zinc-400' : 'text-[#0A0A0B]'}`}>
                              {isCancelledItem ? formatIDR(0) : formatIDR(activeOffer)}
                            </div>
                          </div>

                          {/* Drop single item button (when order not yet paid & item not cancelled) */}
                          {!isCancelledItem && data.order.is_dp_paid === 0 && data.order.is_fully_paid === 0 && activeLineItems.length > 1 && (
                            <button
                              type="button"
                              disabled={negoBusy}
                              onClick={() => handleCancelItem(idx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-[10px] font-bold transition disabled:opacity-40"
                            >
                              <XCircle className="w-3 h-3" /> Lepas Item Ini
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Client Actions per Item */}
                      {st === 'approved' && (
                        <div className="pt-2 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[#0F9D76] font-semibold">
                            Pekerja menyetujui harga ajuan Anda! Klik tombol persetujuan di samping untuk mengunci harga.
                          </span>
                          <button
                            type="button"
                            disabled={negoBusy}
                            onClick={() => handleAcceptItem(idx)}
                            className="px-4 py-2 rounded-xl bg-[#0F9D76] text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-50"
                          >
                            ✓ Setujui Harga ({formatIDR(activeOffer)})
                          </button>
                        </div>
                      )}

                      {st === 'countered' && (
                        <div className="pt-2 border-t border-amber-300/50 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-amber-900 font-semibold">
                              Pekerja menawarkan harga <strong>{formatIDR(activeOffer)}</strong>. Anda dapat langsung menyetujuinya atau menawar ulang:
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={negoBusy}
                                onClick={() => handleAcceptItem(idx)}
                                className="px-4 py-2 rounded-xl bg-[#0F9D76] text-white text-xs font-bold shadow-sm hover:opacity-95 disabled:opacity-50"
                              >
                                ✓ Setujui {formatIDR(activeOffer)}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReofferOpenIdx(isReoffering ? null : idx);
                                  setReofferInputs((prev) => ({ ...prev, [idx]: String(activeOffer) }));
                                }}
                                className="px-3.5 py-2 rounded-xl bg-white border border-black/15 text-xs font-bold text-[#0A0A0B] hover:bg-zinc-50"
                              >
                                {isReoffering ? 'Tutup' : 'Tawar Ulang'}
                              </button>
                            </div>
                          </div>

                          {isReoffering && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-white border border-black/10 text-xs">
                              <input
                                type="number"
                                min={10000}
                                step={5000}
                                value={reofferInputs[idx] || ''}
                                onChange={(e) => setReofferInputs((prev) => ({ ...prev, [idx]: e.target.value }))}
                                placeholder="Nominal tawaran baru (Rp)"
                                className="px-3 py-2 rounded-lg bg-[#F7F7F5] border border-black/10 font-mono font-bold"
                              />
                              <input
                                type="text"
                                value={reofferNotes[idx] || ''}
                                onChange={(e) => setReofferNotes((prev) => ({ ...prev, [idx]: e.target.value }))}
                                placeholder="Alasan / catatan (opsional)"
                                className="px-3 py-2 rounded-lg bg-[#F7F7F5] border border-black/10"
                              />
                              <button
                                type="button"
                                disabled={negoBusy}
                                onClick={() => handleReofferItem(idx)}
                                className="py-2 px-4 rounded-lg bg-[#0A0A0B] text-white font-bold hover:bg-zinc-800 disabled:opacity-50"
                              >
                                Kirim Tawaran Ulang
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Sequential Funnel Status Banner inside Negotiation Card */}
              {!allItemsAgreed && (
                <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] text-xs text-[#52525B]">
                  <strong>Langkah Selanjutnya:</strong> Setelah semua item di atas berstatus <strong>Sepakat ✓</strong>, <strong>Kontrak Digital</strong> akan muncul otomatis untuk ditandatangani (1 klik tanpa PIN), lalu <strong>Pembayaran</strong> akan terbuka.
                </div>
              )}

              {allItemsAgreed && !isContractSigned && (
                <div className="p-3.5 rounded-2xl bg-[#0F9D76]/10 border border-[#0F9D76]/25 text-xs text-[#0F9D76] font-semibold">
                  ✓ Semua harga negosiasi telah SEPAKAT ({formatIDR(agreedGrandTotal)})! Silakan tanda tangani <strong>Kontrak Digital</strong> di bawah ini untuk membuka tahap pembayaran.
                </div>
              )}
            </div>
          )}

          {/* ============================================================
              TAHAP 2: KONTRAK DIGITAL (HANYA MUNCUL SETELAH SEMUA ITEM SEPAKAT)
              TAHAP 3: PEMBAYARAN (HANYA MUNCUL SETELAH KONTRAK DISETUJUI)
             ============================================================ */}
          {canShowContract && (
            <div className={`grid grid-cols-1 ${canShowPayment ? 'lg:grid-cols-2' : ''} gap-6`}>
              {/* Digital Contract & Signature Card (1-Click, NO PIN!) */}
              <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-label text-[#7C3AED] font-bold">
                      {hasNegotiationItems ? 'TAHAP 2 · PERSETUJUAN KONTRAK DIGITAL' : 'KONTRAK & PERSETUJUAN DIGITAL'}
                    </span>
                    <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
                      <FileText className="w-4 h-4 text-[#7C3AED]" /> Kontrak & Persetujuan Digital
                    </h3>
                  </div>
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
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => setPreviewContract({ ...ct, signature: sig || null })}
                              className="px-3 py-1.5 rounded-full bg-white border border-black/10 text-xs font-semibold hover:bg-zinc-50 transition"
                            >
                              Baca Kontrak
                            </button>
                            <button
                              onClick={() => downloadContractPdf({ ...ct, signature: sig || null })}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download PDF</span>
                            </button>
                          </div>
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
                              Klik tombol di bawah untuk menandatangani persetujuan kontrak (tanpa PIN). Setelah kontrak disetujui, pilihan pembayaran <strong>DP 50% / Pelunasan 100%</strong> akan langsung terbuka.
                            </p>
                            <input
                              type="text"
                              value={signerName}
                              onChange={(e) => setSignerName(e.target.value)}
                              placeholder="Nama terang Anda"
                              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 text-xs font-semibold focus:border-[#7C3AED] focus:outline-none"
                            />
                            <button
                              onClick={() => handleSignContract(ct)}
                              disabled={signing}
                              className="w-full py-3 rounded-xl bg-aura-gradient text-white text-xs font-bold hover:opacity-95 active:scale-[0.98] transition shadow-md shadow-[#7C3AED]/20"
                            >
                              {signing ? 'Menyimpan Tanda Tangan...' : '✍️ Tanda Tangan Persetujuan Kontrak'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* TAHAP 3: PEMBAYARAN — MUNCUL HANYA SETELAH KONTRAK DISETUJUI DIGITAL! */}
              {canShowPayment && (
                <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-label text-[#0F9D76] font-bold">
                        {hasNegotiationItems ? 'TAHAP 3 · CHECKOUT & PEMBAYARAN' : 'TAGIHAN & PEMBAYARAN'}
                      </span>
                      <h3 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
                        <CreditCard className="w-4 h-4 text-[#0F9D76]" /> Tagihan & Pembayaran
                      </h3>
                    </div>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#F7F7F5] border border-black/10 text-[#7C3AED]">
                      {isGatewayMode ? `Metode: ${activeGateway.toUpperCase()}` : 'Metode: QRIS Manual'}
                    </span>
                  </div>

                  {/* Step 3A: Choose DP 50% or Full 100% to Issue Invoice (if no invoice yet) */}
                  {data.invoices.length === 0 ? (
                    <div className="p-5 rounded-2xl bg-[#0A0A0B] text-white space-y-4">
                      <div>
                        <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                          KONTRAK DISETUJUI · PILIH PEMBAYARAN
                        </span>
                        <h4 className="text-base font-display font-bold mt-0.5">
                          Pilih DP 50% atau Langsung Pelunasan ({formatIDR(agreedGrandTotal)})
                        </h4>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setFinalPayOption('dp50')}
                          className={`p-4 rounded-2xl border text-left transition space-y-1 ${
                            finalPayOption === 'dp50'
                              ? 'bg-white text-[#0A0A0B] border-white shadow-lg'
                              : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                          }`}
                        >
                          <div className="text-xs font-bold">Bayar DP 50% Dulu</div>
                          <div className="text-lg font-display font-bold text-[#7C3AED]">
                            {formatIDR(Math.round(agreedGrandTotal * 0.5))}
                          </div>
                          <div className={`text-[11px] ${finalPayOption === 'dp50' ? 'text-[#737373]' : 'text-zinc-300'}`}>
                            Sisa 50% saat pelunasan
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFinalPayOption('full')}
                          className={`p-4 rounded-2xl border text-left transition space-y-1 ${
                            finalPayOption === 'full'
                              ? 'bg-white text-[#0A0A0B] border-white shadow-lg'
                              : 'bg-white/10 text-white border-white/15 hover:bg-white/15'
                          }`}
                        >
                          <div className="text-xs font-bold">Langsung Pelunasan 100%</div>
                          <div className="text-lg font-display font-bold text-[#0F9D76]">{formatIDR(agreedGrandTotal)}</div>
                          <div className={`text-[11px] ${finalPayOption === 'full' ? 'text-[#737373]' : 'text-zinc-300'}`}>
                            1x bayar langsung beres
                          </div>
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={finalizingCheckout}
                        onClick={handleFinalizeCheckout}
                        className="w-full py-3.5 px-5 rounded-2xl bg-aura-gradient text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] disabled:opacity-60 transition"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {finalizingCheckout
                            ? 'Menerbitkan Invoice...'
                            : finalPayOption === 'full'
                            ? `Terbitkan Invoice & Bayar Lunas (${formatIDR(agreedGrandTotal)})`
                            : `Terbitkan Invoice & Bayar DP 50% (${formatIDR(Math.round(agreedGrandTotal * 0.5))})`}
                        </span>
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* SHOW STATIC QRIS CARD **ONLY** WHEN MODE IS MANUAL QRIS */}
                      {!isGatewayMode && (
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
                              Scan QRIS di samping lalu klik konfirmasi di bawah — status langsung <strong>LUNAS otomatis</strong>!
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SHOW GATEWAY BANNER **ONLY** WHEN GATEWAY MODE IS ACTIVE */}
                      {isGatewayMode && (
                        <div className="p-4 rounded-2xl bg-[#7C3AED]/[0.06] border border-[#7C3AED]/20 text-xs space-y-1">
                          <div className="font-bold text-[#7C3AED] flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4" /> Pembayaran Otomatis via {activeGateway.toUpperCase()}
                          </div>
                          <p className="text-[11px] text-[#52525B] leading-relaxed">
                            Klik tombol bayar pada invoice di bawah. Setelah transaksi berhasil di halaman <strong>{activeGateway.toUpperCase()}</strong>, status tagihan otomatis berubah <strong>LUNAS</strong>.
                          </p>
                        </div>
                      )}

                      <div className="space-y-3">
                        {data.invoices.map((inv) => (
                          <div key={inv.id} className="p-4 rounded-2xl border border-black/[0.07] space-y-3">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-bold text-[#0A0A0B]">
                                  {inv.invoice_type === 'full'
                                    ? 'Tagihan Bayar Penuh (100% Tanpa DP)'
                                    : inv.invoice_type === 'dp'
                                    ? 'Tagihan Uang Muka (DP 50%)'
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
                                        : 'bg-[#C6A15B]/15 text-[#9A7836]'
                                    }`}
                                  >
                                    {inv.status === 'paid' ? 'Lunas Otomatis ✓' : 'Belum Dibayar'}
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

                            {inv.status !== 'paid' && (
                              <div className="space-y-2.5 pt-2 border-t border-black/[0.06]">
                                {isGatewayMode ? (
                                  <button
                                    type="button"
                                    disabled={creatingGatewayPay === inv.id}
                                    onClick={() => handleGatewayCheckout(inv.id)}
                                    className="w-full py-3 rounded-xl bg-aura-gradient text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] disabled:opacity-60 transition"
                                  >
                                    <CreditCard className="w-4 h-4" />
                                    <span>
                                      {creatingGatewayPay === inv.id
                                        ? `Membuka Pembayaran ${activeGateway.toUpperCase()}...`
                                        : `Bayar Sekarang via ${activeGateway.toUpperCase()} (${formatIDR(inv.amount)})`}
                                    </span>
                                  </button>
                                ) : (
                                  <>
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
                                            : 'Upload 1 atau banyak foto / file bukti bayar QRIS (opsional)'}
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
                                      className="w-full py-2.5 rounded-xl bg-[#0F9D76] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.98] transition shadow-sm"
                                    >
                                      <Upload className="w-3.5 h-3.5" />
                                      <span>
                                        {uploadingProof
                                          ? 'Memproses Pembayaran Otomatis...'
                                          : proofFiles.length > 1
                                          ? `Konfirmasi Bayar + ${proofFiles.length} Bukti (Otomatis Lunas)`
                                          : 'Konfirmasi Sudah Bayar QRIS (Otomatis Lunas)'}
                                      </span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Google Drive Client Bahan Upload Folder (Auto-unlocked after DP/Lunas!) */}
          {(Number(data.order.is_dp_paid) === 1 || Number(data.order.is_fully_paid) === 1) &&
            data.order.gdrive_folder_url &&
            ['auto_created', 'manual', 'root_fallback'].includes(String(data.order.gdrive_status || '')) && (
              <div className="bg-gradient-to-r from-blue-50 via-indigo-50/60 to-emerald-50/70 rounded-3xl p-5 sm:p-6 border border-blue-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    <FolderOpen className="w-3.5 h-3.5" /> Folder Upload Data Bahan Anda (Google Drive)
                  </span>
                  <h3 className="text-base font-display font-bold text-[#0A0A0B]">
                    {data.order.gdrive_folder_name || `Folder Bahan ${data.order.order_number}`}
                  </h3>
                  <p className="text-xs text-[#52525B]">
                    Pembayaran DP Anda sudah terkonfirmasi! Silakan unggah naskah, foto, video, atau referensi bahan proyek Anda langsung ke folder Google Drive resmi berikut.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={data.order.gdrive_folder_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#2563EB] text-white text-xs font-bold hover:bg-blue-700 active:scale-95 transition shadow-md shadow-blue-500/20"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Buka &amp; Upload Bahan
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(data.order.gdrive_folder_url || '');
                      setActionMsg('Link Folder Google Drive berhasil disalin!');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white border border-blue-200 text-[#1E3A8A] text-xs font-bold hover:bg-blue-50 transition"
                  >
                    <Copy className="w-3.5 h-3.5" /> Salin Link
                  </button>
                </div>
              </div>
            )}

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
                              setActionMsg(`File "${f.file_name}" berstatus TERBUKA dan siap diunduh.`);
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

      {/* Cancel Whole Order Confirmation Modal */}
      {cancelOrderModalOpen && data && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !negoBusy && setCancelOrderModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-black/10 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-display font-bold text-[#0A0A0B]">Batalkan Seluruh Pesanan?</h3>
                <p className="text-xs text-[#737373] mt-0.5 leading-relaxed">
                  Pesanan <strong>{data.order.order_number}</strong> ({data.order.package_name}) akan dibatalkan keseluruhannya. Jika Anda hanya tidak sepakat pada satu item saja, Anda cukup klik <strong>Lepas Item Ini</strong> pada item tersebut.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={negoBusy}
                onClick={() => setCancelOrderModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#F7F7F5] text-[#52525B] text-xs font-semibold hover:bg-zinc-200"
              >
                Kembali
              </button>
              <button
                type="button"
                disabled={negoBusy}
                onClick={handleCancelWholeOrder}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {negoBusy ? 'Membatalkan...' : 'Ya, Batalkan Seluruh Pesanan'}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
