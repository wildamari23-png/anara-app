import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  CheckCircle2,
  Calendar,
  User,
  Phone,
  FileText,
  Sparkles,
  MessageCircle,
  ArrowRight,
  Lock,
  Tag,
} from 'lucide-react';
import { PackageItem, OrderRecord } from '../lib/types';
import { UNIT_META, formatIDR, formatPriceRange, buildWhatsAppLink } from '../lib/format';
import { api } from '../lib/api';

interface OrderBriefModalProps {
  pkg: PackageItem | null;
  onClose: () => void;
  onOrderCreated: (order: OrderRecord, contractInfo: { contract_number: string; verify_code: string }) => void;
  onGoTrack: (orderNumber: string) => void;
}

export const OrderBriefModal: React.FC<OrderBriefModalProps> = ({
  pkg,
  onClose,
  onOrderCreated,
  onGoTrack,
}) => {
  const [clientName, setClientName] = useState('');
  const [clientWhatsapp, setClientWhatsapp] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [brief, setBrief] = useState('');
  const [deadline, setDeadline] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [referralBy, setReferralBy] = useState('');

  // Edukasi specific
  const [eduTrack, setEduTrack] = useState<'reguler' | 'rpl'>('reguler');
  const [eduCampus, setEduCampus] = useState('');
  const [eduDocType, setEduDocType] = useState('Skripsi');

  // Tech specific
  const [techDomain, setTechDomain] = useState('');
  const [includeSourceCode, setIncludeSourceCode] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<{
    order: OrderRecord;
    contract: { id: string; contract_number: string; verify_code: string };
  } | null>(null);

  if (!pkg) return null;

  const meta = UNIT_META[pkg.unit];
  const dpPct = pkg.dp_scheme === '30/70' ? 30 : 50;
  const estDp = Math.round((pkg.price_min * dpPct) / 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.createOrder({
        client_name: clientName,
        client_whatsapp: clientWhatsapp,
        client_email: clientEmail || null,
        package_id: pkg.id,
        brief,
        deadline,
        referral_by: referralBy || null,
        edu_track: pkg.unit === 'edukasi' ? eduTrack : null,
        edu_campus: pkg.unit === 'edukasi' ? eduCampus : null,
        edu_doc_type: pkg.unit === 'edukasi' ? eduDocType : null,
        tech_domain: pkg.unit === 'tech' ? techDomain : null,
        include_source_code: pkg.unit === 'tech' ? includeSourceCode : false,
      });
      setCreatedResult(res);
      onOrderCreated(res.order, res.contract);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesanan.');
    } finally {
      setSubmitting(false);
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
          className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ type: 'spring', damping: 28, stiffness: 320 }}
          className="relative z-10 w-full sm:max-w-xl max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.06]"
        >
          {/* Sticky Header */}
          <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-black/[0.06] flex items-center justify-between gap-3">
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-[10px] font-label font-semibold px-2.5 py-0.5 rounded-full mb-1"
                style={{ backgroundColor: `${meta.color}16`, color: meta.color }}
              >
                {meta.name} · SOP-001
              </span>
              <h3 className="text-base sm:text-lg font-bold text-[#0A0A0B] leading-snug">
                {createdResult ? 'Pesanan Berhasil Tercatat!' : pkg.name}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition shrink-0"
              aria-label="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 pb-safe">
            {createdResult ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-5"
              >
                <div className="p-5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/25 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#0F9D76] text-white flex items-center justify-center mx-auto mb-3 shadow-lg shadow-[#0F9D76]/25">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-label text-[#0F9D76] mb-1">NOMOR PESANAN RESMI</p>
                  <p className="text-2xl font-display font-bold text-[#0A0A0B] tracking-tight">
                    {createdResult.order.order_number}
                  </p>
                  <p className="text-xs text-[#737373] mt-2">
                    Penanggung jawab otomatis: <strong className="text-[#0A0A0B]">{createdResult.order.assignee_name}</strong>
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#737373]">Kontrak Otomatis</span>
                    <span className="font-semibold text-[#0A0A0B]">{createdResult.contract.contract_number}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#737373]">Kode Persetujuan Digital (WA)</span>
                    <span className="font-mono font-bold text-[#7C3AED] bg-[#7C3AED]/10 px-2 py-0.5 rounded">
                      {createdResult.contract.verify_code}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#737373]">Estimasi Nilai / DP ({createdResult.order.dp_scheme})</span>
                    <span className="font-semibold text-[#0A0A0B]">
                      {formatIDR(createdResult.order.final_amount)} · DP {formatIDR(createdResult.order.dp_amount)}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#737373] leading-relaxed">
                  Langkah selanjutnya sesuai <strong>SOP-ANARA-001 & 002</strong>: buka halaman{' '}
                  <strong>Lacak Pesanan</strong> untuk membaca & menyetujui kontrak secara digital, atau langsung
                  terhubung ke WhatsApp Resmi ANARA <strong>0858-1169-9699</strong>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      const num = createdResult.order.order_number;
                      onClose();
                      onGoTrack(num);
                    }}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#0A0A0B] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-zinc-800 active:scale-[0.98] transition"
                  >
                    <span>Lacak & Setujui Kontrak</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href={buildWhatsAppLink(
                      `Halo ANARA (0858-1169-9699), saya ${createdResult.order.client_name} baru saja mengirim brief pesanan.\n\nNo. Order: ${createdResult.order.order_number}\nPaket: ${createdResult.order.package_name}\nNo. Kontrak: ${createdResult.contract.contract_number}\nMohon arahan selanjutnya. Terima kasih!`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#0F9D76] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Kirim ke WA Resmi</span>
                  </a>
                </div>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Summary Strip */}
                <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-[#737373]">Harga Resmi Katalog</div>
                    <div className="text-base font-display font-bold text-[#0A0A0B]">
                      {formatPriceRange(pkg.price_type, pkg.price_min, pkg.price_max)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[#737373]">Skema DP ({pkg.dp_scheme})</div>
                    <div className="text-xs font-semibold text-[#7C3AED]">
                      Mulai DP {formatIDR(estDp)} · {pkg.revisions_included}x Revisi
                    </div>
                  </div>
                </div>

                {pkg.price_type === 'range' && (
                  <p className="text-[11px] text-[#737373] bg-[#C6A15B]/10 border border-[#C6A15B]/25 px-3.5 py-2.5 rounded-xl">
                    Untuk paket kisaran resmi, nilai akhir akan dikunci pada penawaran tertulis yang berlaku{' '}
                    <strong>7 hari</strong> (SOP-ANARA-001).
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                      Nama Lengkap / Instansi *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                      Nomor WhatsApp Aktif *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={clientWhatsapp}
                        onChange={(e) => setClientWhatsapp(e.target.value)}
                        placeholder="08xx-xxxx-xxxx"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                      Tenggat Target *
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="date"
                        required
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                      Nama Perujuk / Referral (Opsional)
                    </label>
                    <div className="relative">
                      <Tag className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={referralBy}
                        onChange={(e) => setReferralBy(e.target.value)}
                        placeholder="Dicatat saat order diterima"
                        className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Edukasi-Specific Fields */}
                {pkg.unit === 'edukasi' && (
                  <div className="p-4 rounded-2xl bg-[#0F9D76]/[0.06] border border-[#0F9D76]/25 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0F9D76] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" /> Detail Khusus ANARA Edukasi (Rahasia)
                      </span>
                      <span className="text-[10px] font-medium text-[#0F9D76]">Tidak dipublikasikan</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['reguler', 'rpl'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setEduTrack(t)}
                          className={`py-2.5 rounded-xl text-xs font-semibold border transition ${
                            eduTrack === t
                              ? 'bg-[#0F9D76] text-white border-[#0F9D76]'
                              : 'bg-white text-[#0A0A0B] border-black/10'
                          }`}
                        >
                          Mahasiswa {t.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={eduCampus}
                        onChange={(e) => setEduCampus(e.target.value)}
                        placeholder="Nama Kampus / Prodi"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 text-xs focus:border-[#0F9D76] focus:outline-none"
                      />
                      <input
                        type="text"
                        value={eduDocType}
                        onChange={(e) => setEduDocType(e.target.value)}
                        placeholder="Jenis Naskah (Skripsi/Tesis/KTI)"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 text-xs focus:border-[#0F9D76] focus:outline-none"
                      />
                    </div>
                    <p className="text-[11px] text-[#0F9D76]/90">
                      Layanan bersifat pendampingan akademik tanpa jaminan kelulusan. Naskah & data mahasiswa dijaga kerahasiaannya penuh.
                    </p>
                  </div>
                )}

                {/* Tech-Specific Fields */}
                {pkg.unit === 'tech' && (
                  <div className="p-4 rounded-2xl bg-[#1FA2FF]/[0.07] border border-[#1FA2FF]/25 space-y-3">
                    <span className="text-xs font-bold text-[#0077CC] block">
                      Detail Khusus ANARA Tech (Garansi Perbaikan 30 Hari)
                    </span>
                    <input
                      type="text"
                      value={techDomain}
                      onChange={(e) => setTechDomain(e.target.value)}
                      placeholder="Rencana nama domain / link (opsional, misal: usahaanda.id)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 text-xs focus:border-[#1FA2FF] focus:outline-none"
                    />
                    <label className="flex items-center gap-2 text-xs text-[#0A0A0B] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeSourceCode}
                        onChange={(e) => setIncludeSourceCode(e.target.checked)}
                        className="rounded accent-[#1FA2FF]"
                      />
                      <span>Ajukan penyerahan kode sumber / akun pada kontrak (opsional)</span>
                    </label>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                    Ringkasan Kebutuhan / Brief *
                  </label>
                  <div className="relative">
                    <FileText className="w-4 h-4 text-[#737373] absolute left-3.5 top-3.5" />
                    <textarea
                      required
                      rows={3}
                      value={brief}
                      onChange={(e) => setBrief(e.target.value)}
                      placeholder="Jelaskan kebutuhan, gaya visual, referensi, atau cakupan pekerjaan Anda..."
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition resize-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                    Alamat Surel (Opsional — hanya dikirim bila Anda mengisi)
                  </label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="nama@email.com (opsional)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                  />
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 rounded-2xl bg-aura-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/20 hover:opacity-95 active:scale-[0.98] disabled:opacity-60 transition"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{submitting ? 'Menerbitkan Order & Kontrak...' : 'Kirim Brief & Terbitkan Kontrak Resmi'}</span>
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
