import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Calendar,
  User,
  Phone,
  FileText,
  Tag,
  Lock,
  MessageCircle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { OrderRecord, PackageItem } from '../lib/types';
import { OFFICIAL_WA_DISPLAY, UNIT_META, buildWhatsAppLink, formatIDR } from '../lib/format';
import { api } from '../lib/api';

export interface CartItem {
  pkg: PackageItem;
  qty: number;
}

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (pkgId: string, delta: number) => void;
  onRemove: (pkgId: string) => void;
  onClearCart: () => void;
  onGoTrack: (orderNumber: string) => void;
}

export const CartCheckoutDrawer: React.FC<CartCheckoutDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemove,
  onClearCart,
  onGoTrack,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [brief, setBrief] = useState('');
  const [deadline, setDeadline] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [referralBy, setReferralBy] = useState('');

  // Conditional unit fields
  const [eduTrack, setEduTrack] = useState<'reguler' | 'rpl'>('reguler');
  const [eduCampus, setEduCampus] = useState('');
  const [eduDocType, setEduDocType] = useState('Skripsi');
  const [techDomain, setTechDomain] = useState('');
  const [includeSourceCode, setIncludeSourceCode] = useState(false);

  const [paymentOption, setPaymentOption] = useState<'dp50' | 'full'>('full');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    order: OrderRecord;
    contract: { id: string; contract_number: string };
    itemSummary: string;
  } | null>(null);

  const hasEdukasi = items.some((i) => i.pkg.unit === 'edukasi');
  const hasTech = items.some((i) => i.pkg.unit === 'tech');
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const grandTotal = items.reduce((s, i) => s + i.pkg.price_min * i.qty, 0);
  const hasRangePkg = items.some((i) => i.pkg.price_type === 'range');
  const estDp = Math.round(grandTotal * 0.5);
  const payNowAmount = paymentOption === 'full' ? grandTotal : estDp;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const payloadItems = items.map((i) => ({
        package_id: i.pkg.id,
        package_name: i.pkg.name,
        unit: i.pkg.unit,
        qty: i.qty,
        unit_price: i.pkg.price_min,
        subtotal: i.pkg.price_min * i.qty,
      }));
      const summaryText = items.map((i) => `- ${i.pkg.name} x${i.qty} (${formatIDR(i.pkg.price_min * i.qty)})`).join('\n');

      const res = await api.createOrder({
        client_name: clientName.trim(),
        client_whatsapp: clientWhatsapp.trim(),
        client_email: clientEmail.trim() || null,
        package_id: items[0].pkg.id,
        items: payloadItems,
        payment_option: paymentOption,
        dp_scheme: paymentOption === 'full' ? '100/0' : '50/50',
        brief: brief.trim(),
        deadline,
        referral_by: referralBy.trim() || null,
        edu_track: hasEdukasi ? eduTrack : null,
        edu_campus: hasEdukasi ? eduCampus.trim() || null : null,
        edu_doc_type: hasEdukasi ? eduDocType.trim() || null : null,
        tech_domain: hasTech ? techDomain.trim() || null : null,
        include_source_code: hasTech ? includeSourceCode : false,
      });

      onClearCart();
      onClose();
      // Langsung arahkan pelanggan ke halaman Pembayaran (Invoice langsung terbit & Tanda Tangan 1-Klik)
      onGoTrack(res.order.order_number);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyelesaikan checkout pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (result) setResult(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ x: '100%', opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0.7 }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="relative z-10 w-full sm:max-w-lg h-[92dvh] sm:h-full bg-white rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-black/[0.07] flex items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-aura-gradient text-white flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-display font-bold text-[#0A0A0B]">
                    {result ? 'Checkout Berhasil!' : `Keranjang Pesanan (${totalQty})`}
                  </h2>
                  <p className="text-[11px] text-[#737373]">
                    {result ? 'Pesanan & kontrak resmi telah diterbitkan' : 'Pesan satu atau beberapa layanan sekaligus'}
                  </p>
                </div>
              </div>
              <button onClick={handleClose} className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 pb-safe space-y-5">
              {result ? (
                <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5">
                  <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/25 text-center">
                    <div className="w-12 h-12 rounded-2xl bg-[#0F9D76] text-white flex items-center justify-center mx-auto mb-3 shadow-lg shadow-[#0F9D76]/25">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-[10px] font-label text-[#0F9D76] font-bold">NOMOR PESANAN RESMI</p>
                    <p className="text-2xl font-display font-bold text-[#0A0A0B] mt-0.5">{result.order.order_number}</p>
                    <p className="text-xs text-[#737373] mt-1.5">
                      Penanggung jawab: <strong className="text-[#0A0A0B]">{result.order.assignee_name}</strong>
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#737373]">Nomor Kontrak</span>
                      <span className="font-mono font-bold text-[#0A0A0B]">{result.contract.contract_number}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#737373]">Total Estimasi</span>
                      <span className="font-bold text-[#0A0A0B]">{formatIDR(result.order.final_amount)}</span>
                    </div>
                    <div className="pt-2 border-t border-black/[0.06] whitespace-pre-line text-[11px] text-[#52525B]">
                      {result.itemSummary}
                    </div>
                  </div>

                  <p className="text-xs text-[#737373] leading-relaxed">
                    Kirim konfirmasi ke WhatsApp Resmi <strong>{OFFICIAL_WA_DISPLAY}</strong> untuk menerima kode persetujuan kontrak digital & arahan pengerjaan.
                  </p>

                  <div className="space-y-2.5">
                    <a
                      href={buildWhatsAppLink(
                        `Halo ANARA (${OFFICIAL_WA_DISPLAY}), saya ${result.order.client_name} baru saja menyelesaikan checkout pesanan.\n\nNo. Order: *${result.order.order_number}*\nNo. Kontrak: *${result.contract.contract_number}*\nDaftar Pesanan:\n${result.itemSummary}\nTotal: *${formatIDR(result.order.final_amount)}*\n\nMohon kode verifikasi kontrak & arahan selanjutnya. Terima kasih!`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#0F9D76] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 transition"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Konfirmasi ke WA Resmi ({OFFICIAL_WA_DISPLAY})</span>
                    </a>
                    <button
                      onClick={() => {
                        const num = result.order.order_number;
                        handleClose();
                        onGoTrack(num);
                      }}
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#0A0A0B] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-zinc-800 transition"
                    >
                      <span>Buka Halaman Lacak Order</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ) : items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-16 h-16 rounded-3xl bg-[#F7F7F5] text-[#737373] flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-bold text-[#0A0A0B]">Keranjang masih kosong</p>
                  <p className="text-xs text-[#737373] max-w-xs mx-auto">
                    Tambahkan satu atau beberapa layanan dari katalog ANARA Studio, Edukasi, atau Tech untuk mulai checkout.
                  </p>
                  <button
                    onClick={handleClose}
                    className="px-5 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold"
                  >
                    Pilih Paket Layanan
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="space-y-5">
                  {/* Cart Item List */}
                  <div className="space-y-2.5">
                    {items.map(({ pkg, qty }) => {
                      const meta = UNIT_META[pkg.unit];
                      return (
                        <div
                          key={pkg.id}
                          className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1">
                            <span
                              className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full"
                              style={{ backgroundColor: `${meta.color}16`, color: meta.color }}
                            >
                              {meta.short}
                            </span>
                            <p className="text-xs font-bold text-[#0A0A0B] mt-1 truncate">{pkg.name}</p>
                            <p className="text-xs font-display font-bold text-[#7C3AED] mt-0.5">
                              {formatIDR(pkg.price_min * qty)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateQty(pkg.id, -1)}
                              className="w-7 h-7 rounded-lg bg-white border border-black/10 flex items-center justify-center hover:bg-zinc-100"
                              aria-label="Kurangi"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold">{qty}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateQty(pkg.id, 1)}
                              className="w-7 h-7 rounded-lg bg-white border border-black/10 flex items-center justify-center hover:bg-zinc-100"
                              aria-label="Tambah"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemove(pkg.id)}
                              className="p-1.5 text-zinc-400 hover:text-rose-600 transition ml-1"
                              aria-label="Hapus item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Payment Option Selector: DP 50% vs Langsung Pelunasan 100% */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#0A0A0B]">
                      Pilih Skema Pembayaran (Invoice Langsung Terbit) *
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPaymentOption('dp50')}
                        className={`p-3.5 rounded-2xl border text-left transition space-y-1 ${
                          paymentOption === 'dp50'
                            ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-md'
                            : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/10 hover:border-black/25'
                        }`}
                      >
                        <div className="text-[11px] font-bold">DP 50% Dulu</div>
                        <div className={`text-sm font-display font-bold ${paymentOption === 'dp50' ? 'text-[#1FA2FF]' : 'text-[#7C3AED]'}`}>
                          {formatIDR(estDp)}
                        </div>
                        <div className={`text-[10px] ${paymentOption === 'dp50' ? 'text-zinc-300' : 'text-[#737373]'}`}>
                          Sisa 50% saat pelunasan
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentOption('full')}
                        className={`p-3.5 rounded-2xl border text-left transition space-y-1 ${
                          paymentOption === 'full'
                            ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-md'
                            : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/10 hover:border-black/25'
                        }`}
                      >
                        <div className="text-[11px] font-bold">Langsung Pelunasan 100%</div>
                        <div className={`text-sm font-display font-bold ${paymentOption === 'full' ? 'text-emerald-400' : 'text-[#0F9D76]'}`}>
                          {formatIDR(grandTotal)}
                        </div>
                        <div className={`text-[10px] ${paymentOption === 'full' ? 'text-zinc-300' : 'text-[#737373]'}`}>
                          1x bayar, langsung lunas & bebas antre
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Subtotal Summary */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0B] text-white space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-300">
                      <span>Total ({totalQty} pesanan)</span>
                      <span>{paymentOption === 'full' ? 'Langsung Pelunasan 100%' : 'DP 50% + Pelunasan 50%'}</span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xl font-display font-bold">{formatIDR(payNowAmount)}</span>
                      <span className="text-xs text-emerald-400 font-semibold">
                        {paymentOption === 'full' ? 'Bayar Lunas Sekarang' : `DP 50% dari ${formatIDR(grandTotal)}`}
                      </span>
                    </div>
                    {hasRangePkg && (
                      <p className="text-[10px] text-zinc-400 pt-1">
                        Invoice langsung terbit otomatis & Anda langsung diarahkan ke halaman pembayaran.
                      </p>
                    )}
                  </div>

                  {/* Customer Checkout Form */}
                  <div className="space-y-3.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Lengkap / Instansi *</label>
                        <div className="relative">
                          <User className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            required
                            value={clientName}
                            onChange={(e) => setClientName(e.target.value)}
                            placeholder="Nama Anda"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#0A0A0B] mb-1">WhatsApp Aktif *</label>
                        <div className="relative">
                          <Phone className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="tel"
                            required
                            value={clientWhatsapp}
                            onChange={(e) => setClientWhatsapp(e.target.value)}
                            placeholder="08xx-xxxx-xxxx"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[#0A0A0B] mb-1">Target Tenggat *</label>
                        <div className="relative">
                          <Calendar className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="date"
                            required
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Perujuk (Opsional)</label>
                        <div className="relative">
                          <Tag className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={referralBy}
                            onChange={(e) => setReferralBy(e.target.value)}
                            placeholder="Bila ada referral"
                            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {hasEdukasi && (
                      <div className="p-3.5 rounded-2xl bg-[#0F9D76]/[0.06] border border-[#0F9D76]/25 space-y-2.5">
                        <div className="font-bold text-[#0F9D76] flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" /> Detail ANARA Edukasi (Rahasia 100%)
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {(['reguler', 'rpl'] as const).map((t) => (
                            <button
                              type="button"
                              key={t}
                              onClick={() => setEduTrack(t)}
                              className={`py-2 rounded-xl font-semibold border transition ${
                                eduTrack === t ? 'bg-[#0F9D76] text-white border-[#0F9D76]' : 'bg-white border-black/10'
                              }`}
                            >
                              Mahasiswa {t.toUpperCase()}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={eduCampus}
                            onChange={(e) => setEduCampus(e.target.value)}
                            placeholder="Nama Kampus / Prodi"
                            className="px-3 py-2 rounded-xl bg-white border border-black/10"
                          />
                          <input
                            type="text"
                            value={eduDocType}
                            onChange={(e) => setEduDocType(e.target.value)}
                            placeholder="Jenis Naskah"
                            className="px-3 py-2 rounded-xl bg-white border border-black/10"
                          />
                        </div>
                      </div>
                    )}

                    {hasTech && (
                      <div className="p-3.5 rounded-2xl bg-[#1FA2FF]/[0.07] border border-[#1FA2FF]/25 space-y-2">
                        <span className="font-bold text-[#0077CC] block">Detail ANARA Tech (Garansi 30 Hari)</span>
                        <input
                          type="text"
                          value={techDomain}
                          onChange={(e) => setTechDomain(e.target.value)}
                          placeholder="Rencana nama domain / link (opsional)"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-black/10"
                        />
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={includeSourceCode}
                            onChange={(e) => setIncludeSourceCode(e.target.checked)}
                            className="accent-[#1FA2FF]"
                          />
                          <span>Sertakan opsi penyerahan kode sumber di kontrak</span>
                        </label>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-[#0A0A0B] mb-1">Brief & Catatan Pesanan *</label>
                      <div className="relative">
                        <FileText className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-3" />
                        <textarea
                          required
                          rows={3}
                          value={brief}
                          onChange={(e) => setBrief(e.target.value)}
                          placeholder="Jelaskan detail setiap layanan yang Anda pesan..."
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none resize-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-[#0A0A0B] mb-1">Email (Opsional)</label>
                      <input
                        type="email"
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3.5 px-5 rounded-2xl bg-aura-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/20 hover:opacity-95 active:scale-[0.98] disabled:opacity-60 transition"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>
                      {submitting
                        ? 'Menerbitkan Invoice & Mengarahkan...'
                        : paymentOption === 'full'
                        ? `Checkout & Bayar Lunas (${formatIDR(payNowAmount)})`
                        : `Checkout & Bayar DP 50% (${formatIDR(payNowAmount)})`}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
