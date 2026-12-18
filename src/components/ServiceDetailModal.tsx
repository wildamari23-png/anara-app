import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  Check,
  Clock,
  Handshake,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Palette,
  GraduationCap,
  Code2,
  BadgeCheck,
  MessageCircle,
  Layers,
} from 'lucide-react';
import { PackageItem } from '../lib/types';
import { OFFICIAL_WA_URL, UNIT_META, formatPriceRange } from '../lib/format';

interface ServiceDetailModalProps {
  pkg: PackageItem | null;
  inCartQty: number;
  onClose: () => void;
  onAddAndCheckout: (pkg: PackageItem) => void;
  onAddOnly: (pkg: PackageItem) => void;
}

const UNIT_VISUAL: Record<
  PackageItem['unit'],
  { gradient: string; icon: React.ReactNode; badgeBg: string; note: string }
> = {
  studio: {
    gradient: 'linear-gradient(140deg, #5B21B6 0%, #7C3AED 50%, #3B82F6 100%)',
    icon: <Palette className="w-12 h-12 text-white/95" />,
    badgeBg: '#7C3AED',
    note: 'Produksi visual, video, audio & undangan digital berstandar premium.',
  },
  edukasi: {
    gradient: 'linear-gradient(140deg, #065F46 0%, #0F9D76 52%, #14B8A6 100%)',
    icon: <GraduationCap className="w-12 h-12 text-white/95" />,
    badgeBg: '#0F9D76',
    note: 'Privasi naskah & identitas dijamin 100% rahasia mutlak (No-Repository).',
  },
  tech: {
    gradient: 'linear-gradient(140deg, #1E3A8A 0%, #2563EB 50%, #0EA5E9 100%)',
    icon: <Code2 className="w-12 h-12 text-white/95" />,
    badgeBg: '#2563EB',
    note: 'Website, aplikasi Android/iOS & otomasi sistem siap pakai dan bergaransi.',
  },
};

export const ServiceDetailModal: React.FC<ServiceDetailModalProps> = ({
  pkg,
  inCartQty,
  onClose,
  onAddAndCheckout,
  onAddOnly,
}) => {
  return (
    <AnimatePresence>
      {pkg && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#111318]/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 70, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 70, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[93dvh] bg-white rounded-t-[32px] sm:rounded-[32px] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Visual Banner — Inspired by Reference "PRODUCT DETAILS" Screen */}
            <div
              className="relative h-52 sm:h-56 shrink-0 p-5 flex flex-col justify-between overflow-hidden"
              style={{ background: UNIT_VISUAL[pkg.unit].gradient }}
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-15"
                style={{
                  backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
                  backgroundSize: '18px 18px',
                }}
              />
              <motion.div
                animate={{ scale: [1, 1.15, 1] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-[#E4FF54]/25 blur-2xl"
              />

              {/* Top Bar */}
              <div className="relative z-10 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md text-white flex items-center justify-center active:scale-95 transition"
                  aria-label="Kembali"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-white/95">
                  DETAIL LAYANAN
                </span>
                <a
                  href={OFFICIAL_WA_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md text-white flex items-center justify-center active:scale-95 transition"
                  title="Tanya via WhatsApp"
                >
                  <MessageCircle className="w-4 h-4" />
                </a>
              </div>

              {/* Center Artwork */}
              <div className="relative z-10 flex items-center justify-between gap-4 my-auto">
                <motion.div
                  initial={{ scale: 0.85, rotate: -6 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className="w-20 h-20 rounded-[24px] bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg"
                >
                  {UNIT_VISUAL[pkg.unit].icon}
                </motion.div>
                <div className="flex-1 text-right space-y-1.5">
                  {pkg.is_featured === 1 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E4FF54] text-[#111318] text-[10px] font-extrabold uppercase">
                      <Sparkles className="w-3 h-3" /> Paling Populer
                    </span>
                  )}
                  <div className="text-[11px] text-white/85 font-medium">
                    {pkg.dp_scheme === '100/0' ? 'Bayar Lunas 100%' : `Skema DP ${pkg.dp_scheme}`} · Est. {pkg.est_days}{' '}
                    Hari
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Detail Content */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Unit + Title + Price */}
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-[#64748B] flex items-center gap-1">
                      {UNIT_META[pkg.unit].name}
                      <BadgeCheck className="w-3.5 h-3.5 text-[#0F9D76]" />
                    </span>
                    <h2 className="text-xl sm:text-2xl font-display font-black text-[#111318] uppercase leading-tight">
                      {pkg.name}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-base sm:text-lg font-display font-black text-[#2563EB]">
                      {formatPriceRange(pkg.price_type, pkg.price_min, pkg.price_max)}
                    </div>
                    <span className="text-[10px] font-semibold text-[#64748B]">
                      {pkg.price_type === 'fixed' ? 'Harga Resmi' : 'Bisa Nego Harga'}
                    </span>
                  </div>
                </div>

                {/* Rating / Quick Specs Row */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-[#64748B]">
                  <span className="inline-flex items-center gap-1 font-bold text-[#111318]">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" /> 5.0
                  </span>
                  <span>|</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {pkg.est_days} hari kerja
                  </span>
                  <span>|</span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" /> {pkg.revisions_included}× Revisi
                  </span>
                </div>
              </div>

              {/* Verified Unit Store Strip (like ZARA Brand Store row in mockup) */}
              <div className="p-3.5 rounded-2xl bg-[#F4F7FA] border border-slate-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[#111318] flex items-center justify-center shrink-0">
                    <img src="./logo/ikon-a-gradien.svg" alt="ANARA" className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-bold text-[#111318] truncate">{UNIT_META[pkg.unit].name}</span>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                    </div>
                    <p className="text-[11px] text-[#64748B] truncate">{UNIT_VISUAL[pkg.unit].note}</p>
                  </div>
                </div>
                <span className="shrink-0 px-3 py-1.5 rounded-full bg-[#E4FF54] text-[#111318] text-[10px] font-extrabold">
                  Resmi ✓
                </span>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-display font-extrabold uppercase tracking-wider text-[#111318]">
                  Deskripsi Layanan
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">{pkg.tagline}</p>
              </div>

              {/* Deliverables Chips / Checklist */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-display font-extrabold uppercase tracking-wider text-[#111318]">
                  Fasilitas & Hasil Yang Anda Dapatkan
                </h3>
                <div className="grid grid-cols-1 gap-2">
                  {pkg.deliverables.map((d, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2.5 p-2.5 rounded-2xl bg-[#F8FAFC] border border-slate-100 text-xs text-[#111318]"
                    >
                      <span className="w-5 h-5 rounded-full bg-[#0F9D76]/15 text-[#0F9D76] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3 h-3 stroke-[2.6]" />
                      </span>
                      <span className="leading-relaxed font-medium">{d}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Guarantee Pill */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center gap-2.5 text-xs text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-[#0F9D76] shrink-0" />
                <span>
                  Dilengkapi <strong>Kontrak Digital Otomatis</strong>, <strong>Bisa Nego Harga</strong>, dan{' '}
                  <strong>Folder Google Drive Bahan</strong> setelah DP berhasil.
                </span>
              </div>
            </div>

            {/* Sticky Bottom Dual Action Bar — Mirrors Mockup ("MAKE AN OFFER" + "BUY IT NOW") */}
            <div className="px-5 py-4 pb-safe bg-white border-t border-slate-100 flex items-center gap-2.5 shrink-0">
              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => {
                  onAddOnly(pkg);
                  onClose();
                }}
                className="flex-1 py-3.5 px-4 rounded-full bg-white border-2 border-[#111318]/15 hover:border-[#111318] text-[#111318] font-display font-extrabold text-xs sm:text-sm uppercase flex items-center justify-center gap-1.5 transition"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{inCartQty > 0 ? `+1 Keranjang (${inCartQty})` : '+ Keranjang'}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => {
                  onAddAndCheckout(pkg);
                  onClose();
                }}
                className="flex-[1.25] py-3.5 px-4 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-xs sm:text-sm uppercase shadow-md shadow-[#E4FF54]/30 flex items-center justify-center gap-1.5 transition"
              >
                <Handshake className="w-4 h-4" />
                <span>Pesan & Nego</span>
              </motion.button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
