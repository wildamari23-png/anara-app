import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Code2,
  FileCheck2,
  GraduationCap,
  Handshake,
  Layers,
  MapPin,
  MessageCircle,
  Minus,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  X,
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
import { ServiceDetailModal } from '../components/ServiceDetailModal';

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

type QuickCategory = 'all' | 'popular' | 'nego' | 'nodp' | UnitType;

const UNIT_CARD_THEME: Record<
  UnitType,
  { bg: string; icon: React.ReactNode; chipBg: string; accent: string; label: string }
> = {
  studio: {
    bg: 'linear-gradient(145deg, #5B21B6 0%, #7C3AED 55%, #3B82F6 100%)',
    icon: <Palette className="w-8 h-8 sm:w-9 sm:h-9 text-white/95" />,
    chipBg: '#F3E8FF',
    accent: '#7C3AED',
    label: 'Studio',
  },
  edukasi: {
    bg: 'linear-gradient(145deg, #065F46 0%, #0F9D76 55%, #14B8A6 100%)',
    icon: <GraduationCap className="w-8 h-8 sm:w-9 sm:h-9 text-white/95" />,
    chipBg: '#ECFDF5',
    accent: '#0F9D76',
    label: 'Edukasi',
  },
  tech: {
    bg: 'linear-gradient(145deg, #1E3A8A 0%, #2563EB 55%, #0EA5E9 100%)',
    icon: <Code2 className="w-8 h-8 sm:w-9 sm:h-9 text-white/95" />,
    chipBg: '#EFF6FF',
    accent: '#2563EB',
    label: 'Tech',
  },
};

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
  const [category, setCategory] = useState<QuickCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [quickTrack, setQuickTrack] = useState('');
  const [detailPkg, setDetailPkg] = useState<PackageItem | null>(null);

  const storyCircles = [
    {
      id: 'all',
      label: 'Semua',
      ring: 'from-[#111318] via-[#2D87A6] to-[#E4FF54]',
      icon: <Sparkles className="w-5 h-5 text-[#111318]" />,
      bg: 'bg-[#E4FF54]',
      action: () => {
        setCategory('all');
        setSearchQuery('');
      },
    },
    {
      id: 'studio',
      label: 'Studio',
      ring: 'from-[#7C3AED] to-[#3B82F6]',
      icon: <Palette className="w-5 h-5 text-white" />,
      bg: 'bg-gradient-to-br from-[#6D28D9] to-[#3B82F6]',
      action: () => {
        setCategory('studio');
        setSearchQuery('');
      },
    },
    {
      id: 'edukasi',
      label: 'Edukasi',
      ring: 'from-[#0F9D76] to-[#34D399]',
      icon: <GraduationCap className="w-5 h-5 text-white" />,
      bg: 'bg-gradient-to-br from-[#065F46] to-[#10B981]',
      action: () => {
        setCategory('edukasi');
        setSearchQuery('');
      },
    },
    {
      id: 'tech',
      label: 'Tech',
      ring: 'from-[#2563EB] to-[#06B6D4]',
      icon: <Code2 className="w-5 h-5 text-white" />,
      bg: 'bg-gradient-to-br from-[#1D4ED8] to-[#0EA5E9]',
      action: () => {
        setCategory('tech');
        setSearchQuery('');
      },
    },
    {
      id: 'turnitin',
      label: 'Turnitin',
      ring: 'from-[#10B981] to-[#E4FF54]',
      icon: <ShieldCheck className="w-5 h-5 text-white" />,
      bg: 'bg-gradient-to-br from-[#047857] to-[#059669]',
      action: () => {
        setCategory('edukasi');
        setSearchQuery('turnitin');
      },
    },
    {
      id: 'parafrase',
      label: 'Parafrase',
      ring: 'from-[#F59E0B] to-[#EC4899]',
      icon: <FileCheck2 className="w-5 h-5 text-white" />,
      bg: 'bg-gradient-to-br from-[#D97706] to-[#EC4899]',
      action: () => {
        setCategory('edukasi');
        setSearchQuery('parafrase');
      },
    },
  ];

  const filteredPackages = useMemo(() => {
    let list = [...packages];
    if (category === 'studio' || category === 'edukasi' || category === 'tech') {
      list = list.filter((p) => p.unit === category);
    } else if (category === 'popular') {
      list = list.filter((p) => p.is_featured === 1);
    } else if (category === 'nego') {
      list = list.filter((p) => p.price_type !== 'fixed');
    } else if (category === 'nodp') {
      list = list.filter((p) => p.dp_scheme === '100/0');
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.tagline.toLowerCase().includes(q) ||
          p.unit.toLowerCase().includes(q) ||
          p.deliverables.some((d) => d.toLowerCase().includes(q))
      );
    }
    return list;
  }, [packages, category, searchQuery]);

  const totalCartItems = cart.reduce((s, i) => s + i.qty, 0);
  const totalCartValue = cart.reduce((s, i) => s + i.pkg.price_min * i.qty, 0);

  const handleQuickTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickTrack.trim()) onGoTrack(quickTrack.trim());
  };

  return (
    <div className="pb-nav-safe md:pb-16">
      {/* ============================================================
          SECTION 1: APP-STYLE GREETING + STORIES + HERO BANNER
         ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
        {/* Friendly App Greeting Row (Mirrors "HEY ARAFAT! 👋 Explore the best items here..") */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-display font-black uppercase text-[#111318] tracking-tight">
                HALO, SELAMAT DATANG! <span className="inline-block animate-bounce">👋</span>
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#64748B] font-medium mt-0.5">
              Temukan layanan Studio, Edukasi &amp; Tech terbaik di sini — rapi, transparan, dan bernilai.
            </p>
          </div>

          {/* Quick Track Order Pill */}
          <form
            onSubmit={handleQuickTrackSubmit}
            className="w-full sm:w-80 flex items-center gap-1.5 p-1.5 rounded-full bg-white border border-slate-200/80 shadow-xs focus-within:border-[#111318] transition"
          >
            <Search className="w-4 h-4 text-[#64748B] ml-3 shrink-0" />
            <input
              type="text"
              value={quickTrack}
              onChange={(e) => setQuickTrack(e.target.value)}
              placeholder="Lacak No. Order (ANR-...)"
              className="flex-1 bg-transparent text-xs font-medium py-1.5 focus:outline-none text-[#111318]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-full bg-[#111318] hover:bg-zinc-800 text-[#E4FF54] text-xs font-extrabold active:scale-95 transition"
            >
              Lacak
            </button>
          </form>
        </motion.div>

        {/* Circular Story Pillars Row (Mirrors "Explore Our Influencer" circles!) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06 }}
          className="flex items-center gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar py-1"
        >
          <div className="hidden sm:block shrink-0 pr-2 border-r border-slate-200">
            <div className="text-xs font-display font-extrabold text-[#111318] leading-tight">
              Jelajahi
              <br />
              Layanan Kami
            </div>
          </div>
          {storyCircles.map((st) => {
            const isSelected =
              (st.id === 'all' && category === 'all' && !searchQuery) ||
              (st.id === category && !searchQuery) ||
              (searchQuery.toLowerCase() === st.id && st.id.length > 4);
            return (
              <motion.button
                key={st.id}
                whileTap={{ scale: 0.92 }}
                whileHover={{ y: -2 }}
                onClick={() => {
                  st.action();
                  document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="flex flex-col items-center gap-1.5 shrink-0 group focus:outline-none"
              >
                <div
                  className={`relative p-[2.5px] rounded-full bg-gradient-to-tr ${st.ring} transition-transform ${
                    isSelected ? 'scale-105 shadow-md' : 'opacity-90 group-hover:opacity-100'
                  }`}
                >
                  <div className="p-0.5 rounded-full bg-[#F4F7FA]">
                    <div
                      className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full ${st.bg} flex items-center justify-center shadow-inner`}
                    >
                      {st.icon}
                    </div>
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-xs">
                    <BadgeCheck className="w-4 h-4 text-[#0F9D76]" />
                  </span>
                </div>
                <span
                  className={`text-[11px] font-bold transition-colors ${
                    isSelected ? 'text-[#111318]' : 'text-[#64748B]'
                  }`}
                >
                  {st.label}
                </span>
              </motion.button>
            );
          })}
        </motion.div>

        {/* Modern Ocean Teal + 3D Character Hero Showcase Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="relative overflow-hidden rounded-[32px] bg-ocean-hero text-white p-6 sm:p-8 lg:p-10 shadow-[0_22px_60px_rgba(19,57,82,0.22)]"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          />
          <motion.div
            animate={{ scale: [1, 1.15, 1], x: [0, 20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#E4FF54]/20 blur-3xl"
          />
          <motion.div
            animate={{ scale: [1, 1.12, 1], y: [0, -14, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -bottom-24 left-8 w-72 h-72 rounded-full bg-[#7C3AED]/35 blur-3xl"
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20">
                <span className="w-2 h-2 rounded-full bg-[#E4FF54] animate-pulse" />
                <span className="text-[10px] font-label font-extrabold text-[#E4FF54]">
                  BEYOND VALUE · BISA NEGO HARGA
                </span>
              </div>

              <h2 className="text-3xl sm:text-5xl lg:text-[54px] font-display font-black uppercase leading-[0.98] tracking-tight">
                RAPI, TRANSPARAN,
                <br />
                <span className="text-[#E4FF54]">DAN BERNILAI.</span>
              </h2>

              <p className="text-xs sm:text-sm md:text-base text-white/85 max-w-xl leading-relaxed">
                Satu aplikasi modern untuk kebutuhan <strong className="text-white">ANARA Studio</strong>,{' '}
                <strong className="text-white">ANARA Edukasi</strong>, dan{' '}
                <strong className="text-white">ANARA Tech</strong>. Pilih banyak paket dalam 1 keranjang, ajukan harga
                nego, kontrak digital 1-klik, hingga folder Google Drive otomatis!
              </p>

              {/* Feature Chips */}
              <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md inline-flex items-center gap-1.5">
                  <Handshake className="w-3.5 h-3.5 text-[#E4FF54]" /> Nego per Item
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E4FF54]" /> Privasi Edukasi 100%
                </span>
                <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-md inline-flex items-center gap-1.5">
                  <FileCheck2 className="w-3.5 h-3.5 text-[#E4FF54]" /> Kontrak &amp; PDF Resmi
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#katalog-paket"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-xs sm:text-sm uppercase tracking-wide shadow-lg shadow-black/20 active:scale-95 transition"
                >
                  <span>Jelajahi Katalog</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                </a>
                <a
                  href={OFFICIAL_WA_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-display font-bold text-xs sm:text-sm active:scale-95 transition"
                >
                  <MessageCircle className="w-4 h-4 text-[#E4FF54]" />
                  <span>WA {OFFICIAL_WA_DISPLAY}</span>
                </a>
              </div>
            </div>

            {/* Interactive 3D Animated Character */}
            <div className="lg:col-span-5">
              <div className="rounded-[26px] bg-white/95 p-2 shadow-2xl">
                <Anara3DCharacter
                  onSelectUnit={(u) => {
                    setCategory(u);
                    setSearchQuery('');
                    document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ============================================================
          SECTION 2: SEARCH BAR + PILL FILTERS + 2-COL/4-COL APP GRID
         ============================================================ */}
      <section id="katalog-paket" className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-8 space-y-5">
        {/* Search Input Bar (Mirrors Reference "Search items, sellers, or brands") */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari layanan: Turnitin, Parafrase, Skripsi, Website, Video..."
              className="w-full pl-11 pr-11 py-3.5 rounded-full bg-white border border-slate-200/90 text-xs sm:text-sm font-medium text-[#111318] shadow-xs focus:border-[#111318] focus:outline-none transition"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[#64748B]"
                aria-label="Hapus pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#64748B]">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
            )}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <h2 className="text-lg sm:text-xl font-display font-black text-[#111318]">
              Pilih Layanan ({filteredPackages.length})
            </h2>
            {category !== 'all' || searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearchQuery('');
                }}
                className="text-xs font-bold text-[#2563EB] hover:underline"
              >
                Reset Filter
              </button>
            ) : null}
          </div>
        </div>

        {/* Filter Chips Row — Jet Black Active Pill (Exact Reference Style) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'all', label: 'Semua' },
              { id: 'popular', label: 'Populer ★' },
              { id: 'edukasi', label: 'ANARA Edukasi' },
              { id: 'studio', label: 'ANARA Studio' },
              { id: 'tech', label: 'ANARA Tech' },
              { id: 'nego', label: 'Bisa Nego' },
              { id: 'nodp', label: 'Tanpa DP (100%)' },
            ] as Array<{ id: QuickCategory; label: string }>
          ).map((pill) => {
            const active = category === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCategory(pill.id)}
                className={`relative px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                  active ? 'text-white' : 'bg-white text-[#64748B] border border-slate-200/80 hover:text-[#111318]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="catalog-pill-active"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-[#111318] shadow-sm"
                  />
                )}
                <span className="relative z-10">{pill.label}</span>
              </button>
            );
          })}
        </div>

        {/* Service Cards Grid: 2 Columns on Mobile (App-like!), 3-4 Columns on Tablet/Desktop */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <div key={i} className="h-72 rounded-[26px] bg-white animate-pulse border border-slate-200/60" />
            ))}
          </div>
        ) : filteredPackages.length === 0 ? (
          <div className="bg-white rounded-[28px] p-10 text-center border border-slate-200/70 space-y-3">
            <div className="w-14 h-14 rounded-full bg-[#F4F7FA] mx-auto flex items-center justify-center text-[#64748B]">
              <Search className="w-6 h-6" />
            </div>
            <h3 className="font-display font-bold text-[#111318] text-base">Layanan tidak ditemukan</h3>
            <p className="text-xs text-[#64748B]">Coba kata kunci lain seperti Turnitin, Parafrase, Website, atau Video.</p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearchQuery('');
              }}
              className="px-5 py-2.5 rounded-full bg-[#111318] text-[#E4FF54] text-xs font-extrabold"
            >
              Tampilkan Semua Layanan
            </button>
          </div>
        ) : (
          <motion.div layout className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {filteredPackages.map((pkg, idx) => {
              const theme = UNIT_CARD_THEME[pkg.unit];
              const meta = UNIT_META[pkg.unit];
              const inCart = cart.find((c) => c.pkg.id === pkg.id);

              return (
                <motion.article
                  layout
                  key={pkg.id}
                  initial={{ opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: Math.min(idx * 0.035, 0.3), duration: 0.32 }}
                  whileHover={{ y: -5 }}
                  className={`group bg-white rounded-[26px] p-2.5 sm:p-3 border transition-all flex flex-col justify-between ${
                    inCart
                      ? 'border-[#111318] ring-2 ring-[#E4FF54] shadow-[0_14px_34px_rgba(17,19,24,0.12)]'
                      : 'border-slate-200/75 shadow-[0_4px_20px_rgba(15,23,42,0.04)] hover:shadow-[0_18px_36px_rgba(15,23,42,0.09)]'
                  }`}
                >
                  <div>
                    {/* Visual Card Header — Clickable to open Product Detail Sheet! */}
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setDetailPkg(pkg)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setDetailPkg(pkg);
                      }}
                      className="relative h-36 sm:h-44 rounded-[20px] p-3 flex flex-col justify-between overflow-hidden cursor-pointer select-none"
                      style={{ background: theme.bg }}
                    >
                      <div
                        className="pointer-events-none absolute inset-0 opacity-15"
                        style={{
                          backgroundImage: 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px)',
                          backgroundSize: '14px 14px',
                        }}
                      />
                      <div className="relative z-10 flex items-start justify-between gap-1">
                        <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md text-white text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider">
                          {theme.label}
                        </span>
                        {pkg.is_featured === 1 && (
                          <span className="w-7 h-7 rounded-full bg-white/95 text-amber-500 flex items-center justify-center shadow-sm">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                          </span>
                        )}
                      </div>

                      {/* Center Floating Emblem */}
                      <div className="relative z-10 self-center my-auto transition-transform duration-300 group-hover:scale-110">
                        <div className="w-13 h-13 sm:w-16 sm:h-16 rounded-[18px] bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-lg">
                          {theme.icon}
                        </div>
                      </div>

                      {/* Bottom-Right Electric Lime Price Pill — Signature Mockup Element! */}
                      <div className="relative z-10 flex justify-end">
                        <span className="px-2.5 sm:px-3 py-1 rounded-full bg-[#E4FF54] text-[#111318] font-display font-black text-[10px] sm:text-xs shadow-md">
                          {pkg.price_type === 'fixed'
                            ? formatIDR(pkg.price_min)
                            : `Mulai ${formatIDR(pkg.price_min)}`}
                        </span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="px-1 pt-2.5 pb-2 space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[10px] text-[#64748B] font-semibold">
                        <span className="inline-flex items-center gap-1 truncate">
                          <span className="truncate">{meta.short}</span>
                          <BadgeCheck className="w-3 h-3 text-[#0F9D76] shrink-0" />
                        </span>
                        <span className="inline-flex items-center gap-0.5 shrink-0 font-bold text-[#111318]">
                          5.0 <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailPkg(pkg)}
                        className="text-left block w-full"
                      >
                        <h3 className="text-xs sm:text-sm font-display font-extrabold text-[#111318] leading-snug line-clamp-2 group-hover:text-[#2563EB] transition-colors">
                          {pkg.name}
                        </h3>
                      </button>

                      <p className="hidden sm:line-clamp-2 text-[11px] text-[#64748B] leading-relaxed">
                        {pkg.tagline}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] text-[#64748B] font-medium">
                        <span className="inline-flex items-center gap-0.5 bg-[#F4F7FA] px-2 py-0.5 rounded-full">
                          <Clock className="w-2.5 h-2.5" /> {pkg.est_days}h
                        </span>
                        <span className="inline-flex items-center gap-0.5 bg-[#F4F7FA] px-2 py-0.5 rounded-full">
                          <Layers className="w-2.5 h-2.5" /> {pkg.revisions_included}× Rev
                        </span>
                        <span className="hidden sm:inline-flex bg-[#F4F7FA] px-2 py-0.5 rounded-full">
                          {pkg.dp_scheme === '100/0' ? 'Tanpa DP' : `DP ${pkg.dp_scheme}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Buttons */}
                  <div className="pt-2 px-0.5">
                    {inCart ? (
                      <div className="flex items-center gap-1.5">
                        <div className="flex items-center bg-[#F4F7FA] rounded-full p-0.5 border border-slate-200">
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(pkg.id, -1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition"
                            aria-label="Kurangi"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 sm:w-7 text-center text-xs font-extrabold text-[#111318]">
                            {inCart.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(pkg.id, 1)}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white flex items-center justify-center hover:bg-slate-100 active:scale-90 transition"
                            aria-label="Tambah"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          type="button"
                          onClick={onOpenCart}
                          className="flex-1 py-2 sm:py-2.5 px-2.5 rounded-full bg-[#E4FF54] text-[#111318] text-[11px] sm:text-xs font-display font-extrabold flex items-center justify-center gap-1 shadow-xs"
                        >
                          <span>Checkout</span>
                        </motion.button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailPkg(pkg)}
                          className="flex-1 py-2 sm:py-2.5 px-2.5 rounded-full bg-[#F4F7FA] hover:bg-slate-200/70 text-[#111318] text-[11px] sm:text-xs font-bold transition"
                        >
                          Detail
                        </button>
                        <motion.button
                          whileTap={{ scale: 0.93 }}
                          type="button"
                          onClick={() => onAddToCart(pkg)}
                          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#111318] hover:bg-zinc-800 text-[#E4FF54] flex items-center justify-center shadow-sm shrink-0 transition"
                          title="Tambah ke Keranjang"
                          aria-label={`Tambah ${pkg.name} ke keranjang`}
                        >
                          <Plus className="w-4 h-4 stroke-[2.6]" />
                        </motion.button>
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </motion.div>
        )}
      </section>

      {/* ============================================================
          SECTION 3: CLEAN MODERN ORDER FLOW & TRUST GUARANTEES
         ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-white rounded-[32px] p-6 sm:p-9 border border-slate-200/70 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-7">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-[#E4FF54] text-[#111318] text-[10px] font-label font-extrabold">
                CARA ORDER MUDAH &amp; AMAN
              </span>
              <h2 className="text-2xl sm:text-3xl font-display font-black uppercase text-[#111318] mt-2">
                Alur Pemesanan Tertib &amp; Terukur
              </h2>
            </div>
            <p className="text-xs text-[#64748B] max-w-sm">
              Seragam &amp; responsif di Android, iPhone, maupun desktop. Bisa nego harga, kontrak PDF otomatis, dan
              link Google Drive langsung aktif setelah DP.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {CLIENT_FLOW_10_STEPS.map((step, idx) => (
              <motion.div
                key={step.num}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: idx * 0.03 }}
                className="p-4 rounded-[22px] bg-[#F4F7FA] border border-slate-200/60 hover:bg-white hover:shadow-sm transition"
              >
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#111318] text-[#E4FF54] text-[11px] font-display font-black mb-2">
                  {step.num}
                </span>
                <h3 className="text-xs sm:text-sm font-display font-bold text-[#111318] mb-1">{step.title}</h3>
                <p className="text-[11px] text-[#64748B] leading-relaxed">{step.desc}</p>
              </motion.div>
            ))}
          </div>

          <div className="mt-7 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F4F7FA]">
              <div className="w-9 h-9 rounded-full bg-[#7C3AED]/12 text-[#7C3AED] flex items-center justify-center shrink-0">
                <FileCheck2 className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111318]">Kontrak Digital &amp; Unduh PDF</p>
                <p className="text-[#64748B] mt-0.5">Terisi otomatis dari keranjang Anda dan langsung bisa diunduh PDF.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F4F7FA]">
              <div className="w-9 h-9 rounded-full bg-[#0F9D76]/12 text-[#0F9D76] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111318]">Privasi Edukasi 100% Mutlak</p>
                <p className="text-[#64748B] mt-0.5">Identitas &amp; naskah tidak pernah masuk portofolio atau medsos.</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#F4F7FA]">
              <div className="w-9 h-9 rounded-full bg-[#2563EB]/12 text-[#2563EB] flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4" />
              </div>
              <div>
                <p className="font-bold text-[#111318]">Saluran Resmi ANARA</p>
                <p className="text-[#64748B] mt-0.5">{publicInfo?.officeAddress || OFFICIAL_ADDRESS}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-8">
        <div className="bg-[#111318] text-white rounded-[32px] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <img src="./logo/wordmark-putih.svg" alt="anara" className="h-7 w-auto" />
            <p className="text-[10px] font-label text-[#E4FF54] font-bold">BEYOND VALUE · STUDIO · EDUKASI · TECH</p>
            <p className="text-xs text-slate-400 max-w-md">{OFFICIAL_ADDRESS}</p>
          </div>
          <div className="flex flex-col sm:items-end gap-2">
            <a
              href={OFFICIAL_WA_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] text-xs font-display font-extrabold active:scale-95 transition"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Resmi: {OFFICIAL_WA_DISPLAY}</span>
            </a>
            <p className="text-[11px] text-slate-500">ANARA · Beyond Value · Studio · Edukasi · Tech</p>
          </div>
        </div>
      </footer>

      {/* Floating Cart Checkout Pill when cart has items */}
      {totalCartItems > 0 && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="no-print fixed bottom-24 md:bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-30"
        >
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={onOpenCart}
            className="w-full sm:w-auto px-4 py-3 rounded-full bg-[#111318] text-white shadow-[0_18px_44px_rgba(17,19,24,0.35)] border border-white/10 flex items-center justify-between sm:justify-start gap-4 transition"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center text-xs font-black">
                {totalCartItems}
              </span>
              <div className="text-left">
                <div className="text-[10px] text-slate-400 font-semibold">Total Keranjang</div>
                <div className="text-sm font-display font-black">{formatIDR(totalCartValue)}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#E4FF54] text-[#111318] text-xs font-display font-extrabold uppercase">
              <span>Checkout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </motion.button>
        </motion.div>
      )}

      {/* App-Style Product Details Bottom Sheet / Modal */}
      <ServiceDetailModal
        pkg={detailPkg}
        inCartQty={detailPkg ? cart.find((c) => c.pkg.id === detailPkg.id)?.qty || 0 : 0}
        onClose={() => setDetailPkg(null)}
        onAddOnly={(p) => onAddToCart(p)}
        onAddAndCheckout={(p) => {
          onAddToCart(p);
          onOpenCart();
        }}
      />
    </div>
  );
};
