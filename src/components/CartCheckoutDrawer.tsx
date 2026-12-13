import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  Calendar,
  User,
  Phone,
  Mail,
  FileText,
  Tag,
  Lock,
  Sparkles,
  Handshake,
  CheckCircle2,
  ArrowRight,
  Users,
} from 'lucide-react';
import { OrderRecord, PackageItem } from '../lib/types';
import { UNIT_META, formatIDR } from '../lib/format';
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

  // Per-item negotiation offer price (defaults to catalog subtotal = pkg.price_min * qty)
  const [itemOffers, setItemOffers] = useState<Record<string, string>>({});
  const [itemNotes, setItemNotes] = useState<Record<string, string>>({});

  // Conditional unit fields
  const [eduTrack, setEduTrack] = useState<'reguler' | 'rpl'>('reguler');
  const [eduCampus, setEduCampus] = useState('');
  const [eduDocType, setEduDocType] = useState('Skripsi');
  const [techDomain, setTechDomain] = useState('');
  const [includeSourceCode, setIncludeSourceCode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [splitOrders, setSplitOrders] = useState<Array<{ order: OrderRecord; contract: { id: string; contract_number: string } }> | null>(null);

  // Sync default offers whenever cart items or quantities change
  useEffect(() => {
    setItemOffers((prev) => {
      const next: Record<string, string> = {};
      for (const { pkg, qty } of items) {
        const defaultSub = pkg.price_min * qty;
        next[pkg.id] = prev[pkg.id] !== undefined ? prev[pkg.id] : String(defaultSub);
      }
      return next;
    });
  }, [items]);

  const hasEdukasi = items.some((i) => i.pkg.unit === 'edukasi');
  const hasTech = items.some((i) => i.pkg.unit === 'tech');
  const hasStudioOrTech = items.some((i) => i.pkg.unit === 'studio' || i.pkg.unit === 'tech');
  const willSplitByPj = hasEdukasi && hasStudioOrTech;
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const catalogTotal = items.reduce((s, i) => s + i.pkg.price_min * i.qty, 0);
  const offerTotal = items.reduce((s, i) => {
    const raw = Number(itemOffers[i.pkg.id]);
    const val = raw > 0 ? Math.round(raw) : i.pkg.price_min * i.qty;
    return s + val;
  }, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (!clientEmail.trim() || !clientEmail.includes('@')) {
      setError('Email aktif wajib diisi untuk menerima notifikasi negosiasi & persetujuan.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const payloadItems = items.map((i) => {
        const sub = i.pkg.price_min * i.qty;
        const offerVal = Number(itemOffers[i.pkg.id]);
        return {
          package_id: i.pkg.id,
          package_name: i.pkg.name,
          unit: i.pkg.unit,
          qty: i.qty,
          unit_price: i.pkg.price_min,
          subtotal: sub,
          client_offer: offerVal > 0 ? Math.round(offerVal) : sub,
          nego_note: (itemNotes[i.pkg.id] || '').trim() || null,
        };
      });

      const res = await api.createOrder({
        client_name: clientName.trim(),
        client_whatsapp: clientWhatsapp.trim(),
        client_email: clientEmail.trim(),
        package_id: items[0].pkg.id,
        items: payloadItems,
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
      if (res.split_by_pj && res.orders && res.orders.length > 1) {
        setSplitOrders(res.orders);
      } else {
        onClose();
        onGoTrack(res.order.order_number);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan pesanan & negosiasi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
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
                    Keranjang & Negosiasi Harga ({totalQty})
                  </h2>
                  <p className="text-[11px] text-[#737373]">
                    Ajukan harga nego per item · Notifikasi dikirim otomatis ke email Anda
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-6 pb-safe space-y-5">
              {splitOrders ? (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/25 text-center space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-[#0F9D76] text-white flex items-center justify-center mx-auto shadow-lg shadow-[#0F9D76]/25">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <p className="text-[10px] font-label text-[#0F9D76] font-bold">
                      PESANAN DIPECAH OTOMATIS SESUAI PENANGGUNG JAWAB
                    </p>
                    <h3 className="text-lg font-display font-bold text-[#0A0A0B]">
                      {splitOrders.length} Order Negosiasi Berhasil Dibuat!
                    </h3>
                    <p className="text-xs text-[#52525B] leading-relaxed">
                      Karena layanan Anda ditangani oleh Penanggung Jawab (PJ) berbeda, setiap paket otomatis terpisah agar negosiasi, kontrak, dan kerahasiaan berjalan rapi. Link masing-masing order juga sudah dikirim ke email Anda.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {splitOrders.map(({ order }) => {
                      const meta = UNIT_META[order.unit];
                      return (
                        <div
                          key={order.id}
                          className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.07] space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#7C3AED]">{order.order_number}</span>
                            <span
                              className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                              style={{ backgroundColor: `${meta.color}16`, color: meta.color }}
                            >
                              {meta.short}
                            </span>
                          </div>
                          <div>
                            <p className="text-xs font-bold text-[#0A0A0B]">{order.package_name}</p>
                            <p className="text-[11px] text-[#52525B] mt-0.5">
                              PJ: <strong>{order.assignee_name}</strong> · Ajuan: <strong>{formatIDR(order.final_amount)}</strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const num = order.order_number;
                              setSplitOrders(null);
                              onClose();
                              onGoTrack(num);
                            }}
                            className="w-full py-2.5 px-4 rounded-xl bg-[#0A0A0B] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-zinc-800 transition"
                          >
                            <span>Buka Negosiasi {order.order_number}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : items.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-16 h-16 rounded-3xl bg-[#F7F7F5] text-[#737373] flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-bold text-[#0A0A0B]">Keranjang masih kosong</p>
                  <p className="text-xs text-[#737373] max-w-xs mx-auto">
                    Tambahkan satu atau beberapa layanan dari katalog ANARA Studio, Edukasi, atau Tech untuk mulai negosiasi & checkout.
                  </p>
                  <button
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold"
                  >
                    Pilih Paket Layanan
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="space-y-5">
                  {/* 3-Step Negotiation Flow Notice */}
                  <div className="p-3.5 rounded-2xl bg-[#7C3AED]/[0.07] border border-[#7C3AED]/20 text-[11px] text-[#0A0A0B] flex items-start gap-2.5 leading-relaxed">
                    <Handshake className="w-4 h-4 text-[#7C3AED] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-[#7C3AED]">Alur Negosiasi Harga per Item:</strong> Anda bebas mengajukan harga nego pada tiap item di bawah. Tim pelaksana akan mengecek & mengirim <strong>notifikasi ke Email Anda</strong> (disetujui atau harga balasan). Setelah <strong>semua item sepakat</strong>, Anda langsung memilih DP 50% / Pelunasan 100% & bayar!
                    </div>
                  </div>

                  {/* Auto-Split by PJ Banner when mixing different PJs */}
                  {willSplitByPj && (
                    <div className="p-3.5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/30 text-[11px] text-[#0A0A0B] flex items-start gap-2.5 leading-relaxed">
                      <Users className="w-4 h-4 text-[#0F9D76] shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[#0F9D76]">Otomatis Terpecah per Penanggung Jawab (PJ):</strong> Karena keranjang berisi unit dengan PJ berbeda, pesanan otomatis dipecah menjadi <strong>2 nomor order terpisah</strong> — <strong>Studio/Tech → M. Wilda Alfiansyah</strong> &amp; <strong>Edukasi → M. Fadilah Alkadri</strong> (masing-masing bisa dinego atau dibatalkan terpisah!).
                      </div>
                    </div>
                  )}

                  {/* Cart Item List with Per-Item Negotiation Input */}
                  <div className="space-y-3">
                    {items.map(({ pkg, qty }) => {
                      const meta = UNIT_META[pkg.unit];
                      const catalogSub = pkg.price_min * qty;
                      const currentOffer = Number(itemOffers[pkg.id] || catalogSub);
                      const isNegotiated = currentOffer > 0 && currentOffer !== catalogSub;

                      return (
                        <div
                          key={pkg.id}
                          className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <span
                                className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: `${meta.color}16`, color: meta.color }}
                              >
                                {meta.short}
                              </span>
                              <p className="text-xs font-bold text-[#0A0A0B] mt-1">{pkg.name}</p>
                              <p className="text-[11px] text-[#737373] mt-0.5">
                                Harga Katalog: <strong className="text-[#0A0A0B]">{formatIDR(catalogSub)}</strong>
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateQty(pkg.id, -1);
                                  if (qty > 1) {
                                    setItemOffers((prev) => ({ ...prev, [pkg.id]: String(pkg.price_min * (qty - 1)) }));
                                  }
                                }}
                                className="w-7 h-7 rounded-lg bg-white border border-black/10 flex items-center justify-center hover:bg-zinc-100"
                                aria-label="Kurangi"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="w-6 text-center text-xs font-bold">{qty}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateQty(pkg.id, 1);
                                  setItemOffers((prev) => ({ ...prev, [pkg.id]: String(pkg.price_min * (qty + 1)) }));
                                }}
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

                          {/* Per-Item Offer Input */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-black/[0.06] text-xs">
                            <div>
                              <label className="block text-[10px] font-bold text-[#7C3AED] mb-1">
                                Ajuan Harga Nego Item Ini (Rp)
                              </label>
                              <input
                                type="number"
                                min={10000}
                                step={5000}
                                value={itemOffers[pkg.id] ?? String(catalogSub)}
                                onChange={(e) => setItemOffers((prev) => ({ ...prev, [pkg.id]: e.target.value }))}
                                className="w-full px-3 py-2 rounded-xl bg-white border border-[#7C3AED]/30 font-mono font-bold text-[#0A0A0B] focus:border-[#7C3AED] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-[#737373] mb-1">
                                Catatan Nego (Opsional)
                              </label>
                              <input
                                type="text"
                                value={itemNotes[pkg.id] || ''}
                                onChange={(e) => setItemNotes((prev) => ({ ...prev, [pkg.id]: e.target.value }))}
                                placeholder="Mis. budget mahasiswa / proyek cepat"
                                className="w-full px-3 py-2 rounded-xl bg-white border border-black/10 focus:border-[#7C3AED] focus:outline-none"
                              />
                            </div>
                          </div>

                          {isNegotiated && (
                            <div className="text-[10px] font-semibold text-[#7C3AED]">
                              Harga ajuan: <strong>{formatIDR(currentOffer)}</strong> (Katalog: {formatIDR(catalogSub)}) — akan dicek tim pelaksana.
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0B] text-white space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-zinc-300">
                      <span>Total Katalog ({totalQty} pesanan)</span>
                      <span className="line-through opacity-75">{formatIDR(catalogTotal)}</span>
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-bold text-violet-300">Total Ajuan Negosiasi</span>
                      <span className="text-xl font-display font-bold">{formatIDR(offerTotal)}</span>
                    </div>
                    <p className="text-[10px] text-zinc-400 pt-1">
                      Pembayaran DP 50% / Pelunasan 100% dipilih di tahap akhir setelah seluruh item disepakati bersama.
                    </p>
                  </div>

                  {/* Customer Form (EMAIL REQUIRED!) */}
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

                    {/* MANDATORY EMAIL FIELD */}
                    <div>
                      <label className="block font-bold text-[#7C3AED] mb-1">
                        Email Aktif Pelanggan (Wajib untuk Notifikasi Negosiasi & Persetujuan) *
                      </label>
                      <div className="relative">
                        <Mail className="w-3.5 h-3.5 text-[#7C3AED] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          value={clientEmail}
                          onChange={(e) => setClientEmail(e.target.value)}
                          placeholder="nama@gmail.com (notifikasi persetujuan & link dikirim ke sini)"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#7C3AED]/40 focus:border-[#7C3AED] focus:outline-none font-medium"
                        />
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
                        ? 'Mengirim Pengajuan Negosiasi...'
                        : `Kirim Pesanan & Ajukan Negosiasi (${formatIDR(offerTotal)})`}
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
