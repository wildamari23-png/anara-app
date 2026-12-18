import React from 'react';
import { motion } from 'framer-motion';
import {
  Home,
  Compass,
  PackageSearch,
  LayoutDashboard,
  MessageCircle,
  Smartphone,
  LogIn,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
} from 'lucide-react';
import { AuthUser } from '../lib/types';
import { OFFICIAL_WA_DISPLAY, OFFICIAL_WA_URL } from '../lib/format';

export type AppView = 'catalog' | 'track' | 'internal';

interface NavbarProps {
  view: AppView;
  setView: (v: AppView) => void;
  user: AuthUser | null;
  cartCount: number;
  onOpenCart: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenInstall: () => void;
  onReplayIntro?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  setView,
  user,
  cartCount,
  onOpenCart,
  onOpenLogin,
  onLogout,
  onOpenInstall,
  onReplayIntro,
}) => {
  const desktopNavItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'catalog', label: 'Beranda & Katalog', icon: <Compass className="w-4 h-4" /> },
    { id: 'track', label: 'Lacak & Nego', icon: <PackageSearch className="w-4 h-4" /> },
    { id: 'internal', label: user ? 'Dasbor Internal' : 'Internal', icon: <LayoutDashboard className="w-4 h-4" /> },
  ];

  const handleScrollCatalog = () => {
    setView('catalog');
    window.setTimeout(() => {
      document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth' });
    }, 140);
  };

  return (
    <>
      {/* Top App Bar — Clean Lightweight Surface (60fps on Android & iPhone) */}
      <header className="no-print sticky top-0 z-40 pt-safe bg-[#F4F7FA]/95 md:backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            onClick={() => {
              setView('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 group focus:outline-none py-1"
            aria-label="Beranda ANARA"
          >
            <img
              src="./logo/wordmark-hitam.svg"
              alt="anara"
              className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.03]"
            />
            <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-label font-extrabold text-[#111318] bg-[#E4FF54] px-2.5 py-1 rounded-full">
              BEYOND VALUE
            </span>
          </button>

          {/* Desktop Center Floating Pill Nav */}
          <nav className="hidden md:flex items-center bg-white border border-slate-200/80 rounded-full p-1 shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            {desktopNavItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`relative px-4 py-2 rounded-full text-xs lg:text-sm font-semibold transition-colors flex items-center gap-2 ${
                    active ? 'text-white' : 'text-[#64748B] hover:text-[#111318]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#111318]"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2">
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-full bg-white hover:bg-slate-50 border border-slate-200/80 text-[#64748B] hover:text-[#111318] active:scale-95 transition"
                title="Putar ulang animasi pembuka"
                aria-label="Putar ulang animasi pembuka"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}

            {/* Cart Pill */}
            <motion.button
              whileTap={{ scale: 0.94 }}
              onClick={onOpenCart}
              className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-slate-50 border border-slate-200/80 text-xs font-bold text-[#111318] shadow-xs transition"
              aria-label="Buka Keranjang Pesanan"
            >
              <ShoppingBag className="w-4 h-4 text-[#111318]" />
              <span className="hidden sm:inline">Keranjang</span>
              {cartCount > 0 && (
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.4 }}
                  animate={{ scale: 1 }}
                  className="min-w-[20px] h-[20px] px-1 rounded-full bg-[#E4FF54] text-[#111318] text-[10px] font-black flex items-center justify-center border border-[#111318]/10"
                >
                  {cartCount}
                </motion.span>
              )}
            </motion.button>

            {/* Install App Pill */}
            <button
              onClick={onOpenInstall}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-slate-50 active:scale-95 transition border border-slate-200/80 text-xs font-bold text-[#111318]"
              title="Pasang aplikasi ANARA di Android & iPhone"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Pasang App</span>
            </button>

            {/* WA Pill (Desktop/Tablet) */}
            <a
              href={OFFICIAL_WA_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden xl:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 active:scale-95 transition text-xs font-bold text-[#0F9D76]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{OFFICIAL_WA_DISPLAY}</span>
            </a>

            {/* Auth / User Profile Pill */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setView('internal')}
                  className="inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-[#111318] text-white text-xs font-bold hover:opacity-95 active:scale-95 transition shadow-sm"
                >
                  <span className="w-6 h-6 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                  <span className="max-w-[90px] truncate">{user.name.split(',')[0]}</span>
                </button>
                <button
                  onClick={onLogout}
                  className="w-9 h-9 rounded-full bg-white border border-slate-200/80 text-[#64748B] hover:text-rose-600 flex items-center justify-center active:scale-95 transition"
                  title="Keluar"
                  aria-label="Keluar"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111318] text-white text-xs font-bold hover:bg-zinc-800 active:scale-95 transition shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5 text-[#E4FF54]" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Floating White Pill Bottom Dock — Mirrors Reference Mockup (Android & iPhone Safe Area) */}
      <nav
        aria-label="Navigasi Mobile"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-safe pt-2 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md mx-auto bg-white rounded-full shadow-[0_10px_30px_rgba(15,23,42,0.14)] border border-slate-200/90 px-2 py-2 flex items-center justify-between gap-1">
          {/* Tab 1: Beranda */}
          <button
            type="button"
            onClick={() => {
              setView('catalog');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full transition"
            aria-label="Beranda"
          >
            {view === 'catalog' && (
              <motion.span
                layoutId="mobile-dock-active"
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                className="absolute inset-x-1.5 inset-y-0.5 rounded-full bg-[#111318] shadow-md"
              />
            )}
            <Home
              className={`relative z-10 w-5 h-5 transition-colors ${
                view === 'catalog' ? 'text-white' : 'text-[#64748B]'
              }`}
            />
            <span
              className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none ${
                view === 'catalog' ? 'text-[#E4FF54]' : 'text-[#64748B]'
              }`}
            >
              Beranda
            </span>
          </button>

          {/* Tab 2: Katalog */}
          <button
            type="button"
            onClick={handleScrollCatalog}
            className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full text-[#64748B] active:scale-95 transition"
            aria-label="Katalog Layanan"
          >
            <Compass className="w-5 h-5" />
            <span className="text-[9px] font-bold mt-0.5 leading-none">Layanan</span>
          </button>

          {/* Tab 3: Keranjang (Highlighted Center Pill) */}
          <button
            type="button"
            onClick={onOpenCart}
            className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full active:scale-95 transition"
            aria-label="Keranjang Pesanan"
          >
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                cartCount > 0 ? 'bg-[#E4FF54] text-[#111318] shadow-md' : 'bg-[#F4F7FA] text-[#111318]'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
            </div>
            {cartCount > 0 && (
              <motion.span
                key={cartCount}
                initial={{ scale: 0.4 }}
                animate={{ scale: 1 }}
                className="absolute top-0.5 right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#111318] text-[#E4FF54] text-[9px] font-black flex items-center justify-center border-2 border-white"
              >
                {cartCount}
              </motion.span>
            )}
          </button>

          {/* Tab 4: Lacak Order */}
          <button
            type="button"
            onClick={() => setView('track')}
            className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full transition"
            aria-label="Lacak Pesanan"
          >
            {view === 'track' && (
              <motion.span
                layoutId="mobile-dock-active"
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                className="absolute inset-x-1.5 inset-y-0.5 rounded-full bg-[#111318] shadow-md"
              />
            )}
            <PackageSearch
              className={`relative z-10 w-5 h-5 transition-colors ${
                view === 'track' ? 'text-white' : 'text-[#64748B]'
              }`}
            />
            <span
              className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none ${
                view === 'track' ? 'text-[#E4FF54]' : 'text-[#64748B]'
              }`}
            >
              Lacak
            </span>
          </button>

          {/* Tab 5: Dasbor / Akun */}
          <button
            type="button"
            onClick={() => {
              if (user) {
                setView('internal');
              } else {
                setView('internal');
              }
            }}
            className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full transition"
            aria-label="Dasbor Internal"
          >
            {view === 'internal' && (
              <motion.span
                layoutId="mobile-dock-active"
                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                className="absolute inset-x-1.5 inset-y-0.5 rounded-full bg-[#111318] shadow-md"
              />
            )}
            {user ? (
              <ShieldCheck
                className={`relative z-10 w-5 h-5 transition-colors ${
                  view === 'internal' ? 'text-white' : 'text-[#64748B]'
                }`}
              />
            ) : (
              <User
                className={`relative z-10 w-5 h-5 transition-colors ${
                  view === 'internal' ? 'text-white' : 'text-[#64748B]'
                }`}
              />
            )}
            <span
              className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none ${
                view === 'internal' ? 'text-[#E4FF54]' : 'text-[#64748B]'
              }`}
            >
              {user ? 'Dasbor' : 'Akun'}
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
