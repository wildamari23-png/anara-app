import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, PlusCircle, Lock } from 'lucide-react';
import { OrderStatus, PackageItem, UnitType } from '../lib/types';
import { UNIT_META, formatIDR } from '../lib/format';
import { api } from '../lib/api';

interface ManualOrderModalProps {
  open: boolean;
  packages: PackageItem[];
  onClose: () => void;
  onCreated: (orderNumber: string) => void;
}

export const ManualOrderModal: React.FC<ManualOrderModalProps> = ({
  open,
  packages,
  onClose,
  onCreated,
}) => {
  const [unit, setUnit] = useState<UnitType>('studio');
  const [packageId, setPackageId] = useState('custom');
  const [customPackageName, setCustomPackageName] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [finalAmount, setFinalAmount] = useState('500000');
  const [dpScheme, setDpScheme] = useState<'50/50' | '30/70' | '100/0'>('100/0');
  const [status, setStatus] = useState<OrderStatus>('menunggu_pelunasan');
  const [deadline, setDeadline] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [referralBy, setReferralBy] = useState('');
  const [brief, setBrief] = useState('');

  // Edukasi & Tech extras
  const [eduTrack, setEduTrack] = useState<'reguler' | 'rpl'>('reguler');
  const [eduCampus, setEduCampus] = useState('');
  const [eduDocType, setEduDocType] = useState('Skripsi');
  const [techDomain, setTechDomain] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unitPackages = packages.filter((p) => p.unit === unit);
  const numericAmount = Math.max(0, Number(finalAmount || 0));
  const isFullPayment = dpScheme === '100/0';
  const dpAmount = isFullPayment ? 0 : Math.round(numericAmount * (dpScheme === '30/70' ? 0.3 : 0.5));

  const handleSelectPackage = (pid: string) => {
    setPackageId(pid);
    const found = packages.find((p) => p.id === pid);
    if (found) {
      setCustomPackageName(found.name);
      setFinalAmount(String(found.price_min));
      setDpScheme(found.dp_scheme);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createManualOrder({
        unit,
        package_id: packageId === 'custom' ? 'pkg-custom' : packageId,
        package_name: customPackageName.trim() || unitPackages[0]?.name || `Layanan ${UNIT_META[unit].name}`,
        client_name: clientName.trim(),
        client_whatsapp: clientWhatsapp.trim(),
        final_amount: numericAmount,
        dp_scheme: dpScheme,
        status,
        deadline,
        referral_by: referralBy.trim() || null,
        brief: brief.trim(),
        edu_track: unit === 'edukasi' ? eduTrack : null,
        edu_campus: unit === 'edukasi' ? eduCampus.trim() || null : null,
        edu_doc_type: unit === 'edukasi' ? eduDocType.trim() || null : null,
        tech_domain: unit === 'tech' ? techDomain.trim() || null : null,
      });
      setClientName('');
      setClientWhatsapp('');
      setBrief('');
      setReferralBy('');
      onCreated(res.order.order_number);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah pesanan manual.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.08]"
          >
            <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-label text-[#7C3AED] font-bold">INPUT INTERNAL · ORDER WA / OFFLINE</span>
                <h3 className="text-lg font-display font-bold text-[#0A0A0B]">Tambah Pesanan Manual</h3>
              </div>
              <button onClick={onClose} className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 pb-safe space-y-4 text-xs">
              {/* Unit Selector */}
              <div>
                <label className="block font-semibold text-[#0A0A0B] mb-1.5">Sub-Merek / Unit ANARA *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['studio', 'edukasi', 'tech'] as UnitType[]).map((u) => {
                    const active = unit === u;
                    const meta = UNIT_META[u];
                    return (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          setUnit(u);
                          setPackageId('custom');
                        }}
                        className={`py-2.5 px-2 rounded-xl font-bold border transition ${
                          active ? 'text-white border-transparent shadow-sm' : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/10'
                        }`}
                        style={active ? { backgroundColor: meta.color } : undefined}
                      >
                        {meta.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Package Picker + Custom Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Pilih Paket Katalog</label>
                  <select
                    value={packageId}
                    onChange={(e) => handleSelectPackage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    <option value="custom">— Layanan Kustom / Manual —</option>
                    {unitPackages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Layanan / Paket *</label>
                  <input
                    type="text"
                    required
                    value={customPackageName}
                    onChange={(e) => setCustomPackageName(e.target.value)}
                    placeholder="Misal: Undangan Digital / Edit Video"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Client Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Klien / Instansi *</label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Nama pelanggan"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">WhatsApp Klien *</label>
                  <input
                    type="tel"
                    required
                    value={clientWhatsapp}
                    onChange={(e) => setClientWhatsapp(e.target.value)}
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {/* Price, DP Scheme, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nilai Akhir Deal (Rp) *</label>
                  <input
                    type="number"
                    required
                    min={10000}
                    step={5000}
                    value={finalAmount}
                    onChange={(e) => setFinalAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono font-bold focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                  <span className="text-[10px] text-[#7C3AED] mt-0.5 block font-semibold">
                    {isFullPayment ? `Bayar Penuh: ${formatIDR(numericAmount)}` : `DP: ${formatIDR(dpAmount)}`}
                  </span>
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Skema Pembayaran</label>
                  <select
                    value={dpScheme}
                    onChange={(e) => {
                      const next = e.target.value as '50/50' | '30/70' | '100/0';
                      setDpScheme(next);
                      if (next === '100/0') setStatus('menunggu_pelunasan');
                      else if (status === 'menunggu_pelunasan') setStatus('menunggu_dp');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-semibold"
                  >
                    <option value="100/0">Tanpa DP (Bayar Penuh 100%)</option>
                    <option value="50/50">50% DP / 50% Lunas</option>
                    <option value="30/70">30% DP / 70% Lunas</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Tahap Awal</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OrderStatus)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    <option value="menunggu_pelunasan">Menunggu Bayar Penuh (100%)</option>
                    <option value="menunggu_dp">Menunggu DP</option>
                    <option value="masuk_brief">Masuk & Brief</option>
                    <option value="penawaran_kontrak">Penawaran & Kontrak</option>
                    <option value="pengerjaan">Langsung Pengerjaan</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Tenggat Target *</label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0A0A0B] mb-1">Nama Perujuk / Referral 5% (Opsional)</label>
                  <input
                    type="text"
                    value={referralBy}
                    onChange={(e) => setReferralBy(e.target.value)}
                    placeholder="Kosongkan bila tanpa referral"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  />
                </div>
              </div>

              {unit === 'edukasi' && (
                <div className="p-3.5 rounded-2xl bg-[#0F9D76]/[0.07] border border-[#0F9D76]/25 space-y-2.5">
                  <div className="font-bold text-[#0F9D76] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" /> Detail ANARA Edukasi (Rahasia)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={eduTrack}
                      onChange={(e) => setEduTrack(e.target.value as 'reguler' | 'rpl')}
                      className="px-2.5 py-2 rounded-xl bg-white border border-black/10"
                    >
                      <option value="reguler">Reguler</option>
                      <option value="rpl">RPL</option>
                    </select>
                    <input
                      type="text"
                      value={eduCampus}
                      onChange={(e) => setEduCampus(e.target.value)}
                      placeholder="Kampus"
                      className="px-2.5 py-2 rounded-xl bg-white border border-black/10"
                    />
                    <input
                      type="text"
                      value={eduDocType}
                      onChange={(e) => setEduDocType(e.target.value)}
                      placeholder="Jenis Naskah"
                      className="px-2.5 py-2 rounded-xl bg-white border border-black/10"
                    />
                  </div>
                </div>
              )}

              {unit === 'tech' && (
                <input
                  type="text"
                  value={techDomain}
                  onChange={(e) => setTechDomain(e.target.value)}
                  placeholder="Domain / link target proyek Tech (opsional)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#1FA2FF]/[0.06] border border-[#1FA2FF]/25"
                />
              )}

              <div>
                <label className="block font-semibold text-[#0A0A0B] mb-1">Ringkasan Brief / Catatan Order *</label>
                <textarea
                  required
                  rows={3}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Tuliskan rincian order hasil kesepakatan di WhatsApp atau tatap muka..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none resize-none"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700">{error}</div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-2xl bg-aura-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] disabled:opacity-60 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{submitting ? 'Menyimpan Order, Kontrak & Invoice...' : 'Simpan Pesanan Manual + Buat Kontrak & Invoice'}</span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
