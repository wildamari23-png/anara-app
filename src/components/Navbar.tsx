import React from 'react';
import { motion } from 'framer-motion';
import {
  Compass,
  Search,
  LayoutDashboard,
  MessageCircle,
  Smartphone,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { AuthUser } from '../lib/types';
import { OFFICIAL_WA_DISPLAY, OFFICIAL_WA_URL } from '../lib/format';

export type AppView = 'catalog' | 'track' | 'internal';

interface NavbarProps {
  view: AppView;
  setView: (v: AppView) => void;
  user: AuthUser | null;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenInstall: () => void;
  dbConnected: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  setView,
  user,
  onOpenLogin,
  onLogout,
  onOpenInstall,
  dbConnected,
}) => {
  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'catalog', label: 'Katalog', icon: <Compass className="w-4 h-4" /> },
    { id: 'track', label: 'Lacak Order', icon: <Search className="w-4 h-4" /> },
    { id: 'internal', label: user ? 'Dasbor' : 'Internal', icon: <LayoutDashboard className="w-4 h-4" /> },
  ];

  return (
    <>
      {/* Top Bar — Desktop, Tablet & Compact Mobile Header */}
      <header className="no-print sticky top-0 z-40 pt-safe bg-[#F7F7F5]/85 backdrop-blur-xl border-b border-black/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Official ANARA Wordmark (minimum width respected, clear space around) */}
          <button
            onClick={() => setView('catalog')}
            className="flex items-center gap-3 group focus:outline-none py-1"
            aria-label="Beranda ANARA"
          >
            <img
              src="./logo/wordmark-hitam.svg"
              alt="anara"
              className="h-7 sm:h-8 w-auto transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <span className="hidden lg:inline-flex items-center gap-1.5 text-[10px] font-label text-[#C6A15B] border-l border-black/10 pl-3">
              Beyond Value
            </span>
          </button>

          {/* Desktop Navigation Pills */}
          <nav className="hidden md:flex items-center bg-white/90 border border-black/[0.07] rounded-full p-1 shadow-[0_2px_12px_rgba(10,10,11,0.04)]">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`relative px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center gap-2 ${
                    active ? 'text-white' : 'text-[#737373] hover:text-[#0A0A0B]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#0A0A0B]"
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

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Cloudflare D1 Live Status Pill */}
            <div
              className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-black/[0.06] text-[11px] font-medium text-[#737373]"
              title={dbConnected ? 'Terhubung ke Cloudflare D1 Database' : 'Mode Pratinjau Lokal'}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dbConnected ? 'bg-[#0F9D76] animate-pulse' : 'bg-[#C6A15B]'
                }`}
              />
              <span>{dbConnected ? 'Cloudflare D1' : 'Preview'}</span>
            </div>

            {/* Install App (Android & iOS PWA) */}
            <button
              onClick={onOpenInstall}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-zinc-50 active:scale-95 transition border border-black/[0.08] text-xs font-semibold text-[#0A0A0B]"
              title="Pasang aplikasi ANARA di Android & iOS"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#7C3AED]" />
              <span className="hidden sm:inline">Pasang App</span>
            </button>

            {/* Official WhatsApp CTA */}
            <a
              href={OFFICIAL_WA_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0F9D76]/10 hover:bg-[#0F9D76]/15 active:scale-95 transition text-xs font-semibold text-[#0F9D76]"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{OFFICIAL_WA_DISPLAY}</span>
            </a>

            {/* Login / User Badge */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setView('internal')}
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:opacity-90 active:scale-95 transition"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1FA2FF]" />
                  <span className="max-w-[96px] truncate">{user.name.split(',')[0]}</span>
                </button>
                <button
                  onClick={onLogout}
                  className="p-2 rounded-full bg-white border border-black/[0.08] text-[#737373] hover:text-rose-600 active:scale-95 transition"
                  title="Keluar sesi internal"
                  aria-label="Keluar"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Masuk</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom Tab Bar (Android & iOS Native-like Navigation) */}
      <nav
        aria-label="Navigasi Mobile"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pt-1 pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md mx-auto bg-[#0A0A0B]/95 backdrop-blur-2xl text-white rounded-2xl shadow-[0_12px_36px_rgba(10,10,11,0.32)] border border-white/10 p-1.5 flex items-center justify-around">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`relative flex-1 flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-medium transition-colors min-h-[48px] ${
                  active ? 'text-white' : 'text-zinc-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-aura-gradient opacity-95"
                  />
                )}
                <span className="relative z-10">{item.icon}</span>
                <span className="relative z-10 leading-none">{item.label}</span>
              </button>
            );
          })}
          <a
            href={OFFICIAL_WA_URL}
            target="_blank"
            rel="noreferrer"
            className="flex-1 flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-medium text-[#34D399] min-h-[48px] active:scale-95 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="leading-none">WhatsApp</span>
          </a>
        </div>
      </nav>
    </>
  );
};
