import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Clock,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  FileCheck2,
  MapPin,
  ShoppingBag,
  Plus,
  Minus,
} from 'lucide-react';
import { PackageItem, PublicInfo, UnitType } from '../lib/types';
import {
  CLIENT_FLOW_10_STEPS,
  OFFICIAL_ADDRESS,
  OFFICIAL_WA_DISPLAY,
  OFFICIAL_WA_URL,
  UNIT_META,
  formatIDR,
  formatPriceRange,
} from '../lib/format';
import { Anara3DCharacter } from '../components/Anara3DCharacter';
import { CartItem } from '../components/CartCheckoutDrawer';

interface CatalogPageProps {
  packages: PackageItem[];
  publicInfo: PublicInfo | null;
  loading: boolean;
  cart: CartItem[];
  onAddToCart: (pkg: PackageItem) => void;
  onUpdateCartQty: (pkgId: string, delta: number) => void;
  onOpenCart: () => void;
  onGoTrack: (orderNumber?: string) => void;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  packages,
  publicInfo,
  loading,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onOpenCart,
  onGoTrack,
}) => {
  const [unitFilter, setUnitFilter] = useState<'all' | UnitType>('all');
  const [quickTrack, setQuickTrack] = useState('');

  const filteredPackages =
    unitFilter === 'all' ? packages : packages.filter((p) => p.unit === unitFilter);

  const totalCartItems = cart.reduce((s, i) => s + i.qty, 0);
  const totalCartValue = cart.reduce((s, i) => s + i.pkg.price_min * i.qty, 0);

  const handleQuickTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTrack.trim()) onGoTrack(quickTrack.trim());
  };

  return (
    <div className="pb-nav-safe md:pb-16">
      {/* ============================================================
          HERO SECTION — 3D Animated ANARA Character + Updated Slogan
         ============================================================ */}
      <section className="relative overflow-hidden border-b border-black/[0.06] bg-white">
        <motion.img
          src="./logo/ikon-a-gradien.svg"
          alt=""
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.9, rotate: -6 }}
          animate={{ opacity: 0.08, scale: 1, rotate: 0 }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          className="pointer-events-none select-none absolute -right-24 -top-24 sm:-right-28 sm:-top-28 w-72 sm:w-[460px] h-auto"
        />
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -left-24 bottom-0 w-72 h-72 rounded-full bg-[#7C3AED]/[0.07] blur-3xl"
        />
        <motion.div
          animate={{ y: [0, 12, 0] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute right-10 bottom-0 w-72 h-72 rounded-full bg-[#1FA2FF]/[0.08] blur-3xl"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-18">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7F7F5] border border-black/[0.08]">
                <span className="w-2 h-2 rounded-full bg-aura-gradient" />
                <span className="text-[11px] font-label text-[#C6A15B] font-semibold">
                  BEYOND VALUE · SINTANG, KALIMANTAN BARAT
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[58px] font-display font-bold text-[#0A0A0B] leading-[1.08] tracking-tight">
                <span className="text-aura-gradient">Rapi, transparan,</span> dan bernilai.
              </h1>

              <p className="text-sm sm:text-base text-[#737373] max-w-2xl leading-relaxed">
                Pesan layanan <strong className="text-[#0A0A0B]">ANARA Studio</strong>,{' '}
                <strong className="text-[#0A0A0B]">ANARA Edukasi</strong>, dan{' '}
                <strong className="text-[#0A0A0B]">ANARA Tech</strong> dalam satu keranjang checkout. Harga resmi,
                kontrak digital bernomor, pembayaran QRIS nasional, dan layanan langsung di WhatsApp Resmi{' '}
                <strong className="text-[#0A0A0B]">{OFFICIAL_WA_DISPLAY}</strong>.
              </p>

              {/* Action Row */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#katalog-paket"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#0A0A0B] text-white text-sm font-semibold hover:bg-zinc-800 active:scale-[0.98] transition shadow-lg shadow-black/10"
                >
                  <span>Mulai Pilih Layanan</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
                <a
                  href={OFFICIAL_WA_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white border border-black/10 text-[#0A0A0B] text-sm font-semibold hover:bg-[#F7F7F5] active:scale-[0.98] transition"
                >
                  <MessageCircle className="w-4 h-4 text-[#0F9D76]" />
                  <span>WhatsApp {OFFICIAL_WA_DISPLAY}</span>
                </a>
              </div>

              {/* Quick Track Input */}
              <form
                onSubmit={handleQuickTrackSubmit}
                className="max-w-md flex items-center gap-2 p-1.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.08] focus-within:bg-white focus-within:border-[#7C3AED] transition"
              >
                <Search className="w-4 h-4 text-[#737373] ml-3 shrink-0" />
                <input
                  type="text"
                  value={quickTrack}
                  onChange={(e) => setQuickTrack(e.target.value)}
                  placeholder="Masukkan nomor pesanan Anda untuk melacak..."
                  className="flex-1 bg-transparent text-xs sm:text-sm py-2 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
                >
                  Lacak
                </button>
              </form>
            </motion.div>

            {/* Right: 3D Animated Interactive ANARA Character */}
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <Anara3DCharacter
                onSelectUnit={(u) => {
                  setUnitFilter(u);
                  document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth' });
                }}
              />
            </motion.div>
          </div>

          {/* 3 Official Sub-Brand Strip */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {(['studio', 'edukasi', 'tech'] as UnitType[]).map((u) => {
              const m = UNIT_META[u];
              const count = packages.filter((p) => p.unit === u).length;
              return (
                <motion.button
                  key={u}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => {
                    setUnitFilter(u);
                    document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="group text-left p-4 rounded-2xl bg-[#F7F7F5] hover:bg-white border border-black/[0.06] hover:border-black/15 hover:shadow-sm transition-all flex items-center justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <img src={m.lockup} alt={m.name} className="h-7 w-auto" />
                    <p className="text-[11px] text-[#737373] leading-relaxed">{m.description}</p>
                  </div>
                  <span
                    className="shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full"
                    style={{ backgroundColor: `${m.color}16`, color: m.color }}
                  >
                    {count || 3} Paket
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================
          CATALOG PACKAGES — Cart / Multi-Order Checkout Flow
         ============================================================ */}
      <section id="katalog-paket" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8">
          <div>
            <span className="text-[11px] font-label text-[#C6A15B] font-semibold">
              HARGA RESMI · BISA PESAN LEBIH DARI 1 LAYANAN
            </span>
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0A0A0B] mt-1">
              Katalog Layanan ANARA
            </h2>
          </div>

          {/* Animated Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1 bg-white rounded-2xl border border-black/[0.07] shadow-xs">
            {(
              [
                { id: 'all', label: 'Semua Unit' },
                { id: 'studio', label: 'ANARA Studio' },
                { id: 'edukasi', label: 'ANARA Edukasi' },
                { id: 'tech', label: 'ANARA Tech' },
              ] as const
            ).map((tab) => {
              const active = unitFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setUnitFilter(tab.id)}
                  className={`relative px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                    active ? 'text-white' : 'text-[#737373] hover:text-[#0A0A0B]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="catalog-filter-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#0A0A0B]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-3xl bg-white animate-pulse border border-black/[0.05]" />
            ))}
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPackages.map((pkg, idx) => {
              const meta = UNIT_META[pkg.unit];
              const inCart = cart.find((c) => c.pkg.id === pkg.id);

              return (
                <motion.article
                  layout
                  key={pkg.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  whileHover={{ y: -4 }}
                  className={`bg-white rounded-3xl p-6 border transition-all flex flex-col justify-between ${
                    inCart
                      ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/12 shadow-[0_12px_32px_rgba(124,58,237,0.08)]'
                      : 'border-black/[0.07] hover:border-black/15 shadow-[0_4px_20px_rgba(10,10,11,0.03)] hover:shadow-[0_16px_38px_rgba(10,10,11,0.08)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <span
                        className="inline-flex items-center gap-1.5 text-[10px] font-label font-bold px-3 py-1 rounded-full"
                        style={{ backgroundColor: `${meta.color}14`, color: meta.color }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                        {meta.name}
                      </span>
                      {pkg.is_featured === 1 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#C6A15B] bg-[#C6A15B]/12 px-2.5 py-1 rounded-full">
                          <Sparkles className="w-3 h-3" /> Populer
                        </span>
                      )}
                    </div>

                    <h3 className="text-lg font-display font-bold text-[#0A0A0B] leading-snug mb-1.5">
                      {pkg.name}
                    </h3>
                    <p className="text-xs text-[#737373] leading-relaxed mb-4">{pkg.tagline}</p>

                    <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] mb-5">
                      <div className="text-[10px] font-label text-[#737373] mb-0.5">
                        {pkg.price_type === 'fixed' ? 'HARGA TETAP RESMI' : 'KISARAN RESMI (SOP-001)'}
                      </div>
                      <div className="text-lg sm:text-xl font-display font-bold text-[#0A0A0B]">
                        {formatPriceRange(pkg.price_type, pkg.price_min, pkg.price_max)}
                      </div>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-[#737373]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> Est. {pkg.est_days} hari
                        </span>
                        <span>·</span>
                        <span>DP {pkg.dp_scheme}</span>
                        <span>·</span>
                        <span>{pkg.revisions_included}x Revisi</span>
                      </div>
                    </div>

                    <ul className="space-y-2 mb-6">
                      {pkg.deliverables.map((d, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs text-[#0A0A0B]/85 leading-relaxed">
                          <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: meta.color }} />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Add to Cart / Quantity Controls */}
                  {inCart ? (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-[#F7F7F5] rounded-2xl p-1 border border-black/10">
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(pkg.id, -1)}
                          className="w-9 h-9 rounded-xl bg-white flex items-center justify-center hover:bg-zinc-100 active:scale-95 transition"
                          aria-label="Kurangi jumlah"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-9 text-center text-sm font-bold text-[#0A0A0B]">{inCart.qty}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateCartQty(pkg.id, 1)}
                          className="w-9 h-9 rounded-xl bg-white flex items-center justify-center hover:bg-zinc-100 active:scale-95 transition"
                          aria-label="Tambah jumlah"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenCart}
                        className="flex-1 py-3 px-4 rounded-2xl bg-aura-gradient text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98] transition"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>Checkout</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddToCart(pkg)}
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#0A0A0B] hover:bg-zinc-800 text-white text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>Tambah ke Keranjang</span>
                    </button>
                  )}
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </section>

      {/* ============================================================
          10-STEP CLIENT FLOW
         ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-[2rem] p-6 sm:p-10 border border-black/[0.06] shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[11px] font-label text-[#7C3AED] font-semibold">
                SOP-ANARA-001 SAMPAI SOP-ANARA-011
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-[#0A0A0B] mt-1">
                Alur Pemesanan Tertib & Terukur
              </h2>
            </div>
            <p className="text-xs text-[#737373] max-w-sm">
              Alur seragam di Android, iOS, maupun komputer. Kontrak otomatis, pembayaran QRIS tertib, file akhir aman.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {CLIENT_FLOW_10_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: idx * 0.04 }}
                className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] hover:bg-white hover:border-[#7C3AED]/30 transition"
              >
                <div className="text-xs font-display font-bold text-aura-gradient mb-1.5">{step.num}</div>
                <h3 className="text-sm font-bold text-[#0A0A0B] mb-1">{step.title}</h3>
                <p className="text-[11px] text-[#737373] leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-8 pt-6 border-t border-black/[0.06] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] shrink-0">
                <FileCheck2 className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#0A0A0B]">Kontrak Digital Resmi</p>
                <p className="text-[#737373] mt-0.5">Terisi otomatis dari keranjang pesanan Anda, berkop Aura, siap cetak PDF.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-[#0F9D76]/10 text-[#0F9D76] shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#0A0A0B]">Privasi Naskah Edukasi Mutlak</p>
                <p className="text-[#737373] mt-0.5">Naskah & data mahasiswa tidak pernah masuk portofolio atau media sosial ANARA.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-[#1FA2FF]/10 text-[#1FA2FF] shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#0A0A0B]">Kantor & Saluran Resmi</p>
                <p className="text-[#737373] mt-0.5">{publicInfo?.officeAddress || OFFICIAL_ADDRESS}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-8">
        <div className="bg-[#0A0A0B] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <img src="./logo/wordmark-putih.svg" alt="anara" className="h-7 w-auto" />
            <p className="text-[10px] font-label text-[#C6A15B]">BEYOND VALUE · STUDIO · EDUKASI · TECH</p>
            <p className="text-xs text-zinc-400 max-w-md">{OFFICIAL_ADDRESS}</p>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <a
              href={OFFICIAL_WA_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-aura-gradient text-white text-xs font-semibold hover:opacity-95 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Resmi: {OFFICIAL_WA_DISPLAY}</span>
            </a>
            <p className="text-[11px] text-zinc-500">
              Pemilik: M. Wilda Alfiansyah, A.Md.Kes. · Mitra Pengelola: M. Fadilah Alkadri
            </p>
          </div>
        </div>
      </footer>

      {/* Floating Cart Checkout Bar when cart has items */}
      {totalCartItems > 0 && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="no-print fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-30"
        >
          <button
            onClick={onOpenCart}
            className="w-full sm:w-auto px-5 py-3.5 rounded-2xl bg-[#0A0A0B] text-white shadow-[0_16px_40px_rgba(10,10,11,0.35)] border border-white/15 flex items-center justify-between sm:justify-start gap-4 hover:scale-[1.02] active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-aura-gradient flex items-center justify-center text-xs font-bold">
                {totalCartItems}
              </span>
              <div className="text-left">
                <div className="text-[10px] text-zinc-400">Keranjang Pesanan</div>
                <div className="text-sm font-display font-bold">{formatIDR(totalCartValue)}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white text-[#0A0A0B] text-xs font-bold">
              Checkout <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </motion.div>
      )}
    </div>
  );
};
