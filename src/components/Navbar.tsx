import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  Kanban,
  Wallet,
  Grid2x2,
  ReceiptText,
  FileSignature,
  Zap,
  Settings,
  Store,
  ChevronRight,
  X,
  RefreshCw,
  MessageSquare,
} from 'lucide-react';
import { AuthUser } from '../lib/types';
import { OFFICIAL_WA_DISPLAY, OFFICIAL_WA_URL } from '../lib/format';

export type AppView = 'catalog' | 'track' | 'internal';
export type InternalTab =
  | 'overview'
  | 'kanban'
  | 'chat'
  | 'invoices'
  | 'contracts'
  | 'finance'
  | 'automation'
  | 'settings';

interface NavbarProps {
  view: AppView;
  setView: (v: AppView) => void;
  internalTab: InternalTab;
  setInternalTab: (t: InternalTab) => void;
  user: AuthUser | null;
  cartCount: number;
  chatUnread?: number;
  chatOnlineCount?: number;
  onOpenCart: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenInstall: () => void;
  onReplayIntro?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  setView,
  internalTab,
  setInternalTab,
  user,
  cartCount,
  chatUnread = 0,
  chatOnlineCount = 0,
  onOpenCart,
  onOpenLogin,
  onLogout,
  onOpenInstall,
  onReplayIntro,
}) => {
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);

  const isExecutive = user?.role === 'owner' || user?.role === 'partner';
  const isSocialAdmin = user?.role === 'social_admin';

  const openAdminTab = (tab: InternalTab) => {
    setInternalTab(tab);
    setView('internal');
    setAdminMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const openPublicCatalog = () => {
    setView('catalog');
    setAdminMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const desktopNavItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = user
    ? [
        { id: 'internal', label: 'Dasbor Admin', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'catalog', label: 'Lihat Katalog', icon: <Store className="w-4 h-4" /> },
        { id: 'track', label: 'Lacak Order', icon: <PackageSearch className="w-4 h-4" /> },
      ]
    : [
        { id: 'catalog', label: 'Beranda & Katalog', icon: <Compass className="w-4 h-4" /> },
        { id: 'track', label: 'Lacak & Nego', icon: <PackageSearch className="w-4 h-4" /> },
        { id: 'internal', label: 'Internal', icon: <LayoutDashboard className="w-4 h-4" /> },
      ];

  const handleScrollCatalog = () => {
    setView('catalog');
    window.setTimeout(() => {
      document.getElementById('katalog-paket')?.scrollIntoView({ behavior: 'smooth' });
    }, 140);
  };

  // Full Admin Bottom Dock Items (Tailored by role + Direct Chat Tim with Unread Badge!)
  const adminDockItems: Array<{
    key: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }> = isExecutive
    ? [
        {
          key: 'overview',
          label: 'Beranda',
          icon: <LayoutDashboard className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'overview',
          onClick: () => openAdminTab('overview'),
        },
        {
          key: 'kanban',
          label: 'Order',
          icon: <Kanban className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'kanban',
          onClick: () => openAdminTab('kanban'),
        },
        {
          key: 'chat',
          label: 'Chat',
          icon: <MessageSquare className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'chat',
          badge: chatUnread,
          onClick: () => openAdminTab('chat'),
        },
        {
          key: 'finance',
          label: 'Keuangan',
          icon: <Wallet className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'finance',
          onClick: () => openAdminTab('finance'),
        },
        {
          key: 'more',
          label: 'Menu',
          icon: <Grid2x2 className="w-5 h-5" />,
          active:
            adminMenuOpen ||
            view === 'catalog' ||
            view === 'track' ||
            (view === 'internal' && ['invoices', 'contracts', 'automation', 'settings'].includes(internalTab)),
          onClick: () => setAdminMenuOpen(true),
        },
      ]
    : isSocialAdmin
    ? [
        {
          key: 'overview',
          label: 'Beranda',
          icon: <LayoutDashboard className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'overview',
          onClick: () => openAdminTab('overview'),
        },
        {
          key: 'kanban',
          label: 'Order',
          icon: <Kanban className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'kanban',
          onClick: () => openAdminTab('kanban'),
        },
        {
          key: 'chat',
          label: 'Chat',
          icon: <MessageSquare className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'chat',
          badge: chatUnread,
          onClick: () => openAdminTab('chat'),
        },
        {
          key: 'settings',
          label: 'Layanan',
          icon: <Settings className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'settings',
          onClick: () => openAdminTab('settings'),
        },
        {
          key: 'catalog',
          label: 'Katalog',
          icon: <Store className="w-5 h-5" />,
          active: view === 'catalog',
          onClick: openPublicCatalog,
        },
      ]
    : [
        {
          key: 'overview',
          label: 'Beranda',
          icon: <LayoutDashboard className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'overview',
          onClick: () => openAdminTab('overview'),
        },
        {
          key: 'kanban',
          label: 'Tugas',
          icon: <Kanban className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'kanban',
          onClick: () => openAdminTab('kanban'),
        },
        {
          key: 'chat',
          label: 'Chat',
          icon: <MessageSquare className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'chat',
          badge: chatUnread,
          onClick: () => openAdminTab('chat'),
        },
        {
          key: 'catalog',
          label: 'Katalog',
          icon: <Store className="w-5 h-5" />,
          active: view === 'catalog',
          onClick: openPublicCatalog,
        },
        {
          key: 'settings',
          label: 'Akun',
          icon: <Settings className="w-5 h-5" />,
          active: view === 'internal' && internalTab === 'settings',
          onClick: () => openAdminTab('settings'),
        },
      ];

  const roleBadgeLabel =
    user?.role === 'owner'
      ? 'PEMILIK'
      : user?.role === 'partner'
      ? 'KEUANGAN'
      : user?.role === 'social_admin'
      ? 'ADMIN MEDSOS'
      : 'PEKERJA';

  return (
    <>
      {/* Top App Bar — Clean Lightweight Surface (60fps on Android & iPhone) */}
      <header className="no-print sticky top-0 z-40 pt-safe bg-[#F4F7FA]/95 md:backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Brand Logo */}
          <button
            onClick={() => {
              setView(user ? 'internal' : 'catalog');
              window.scrollTo({ top: 0, behavior: 'auto' });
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
              {user ? `ADMIN · ${roleBadgeLabel}` : 'BEYOND VALUE'}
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
                    <span className={active ? 'text-[#E4FF54]' : ''}>{item.icon}</span>
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2">
            {/* Quick Team Chat Pill (Visible whenever logged in!) */}
            {user && (
              <button
                type="button"
                onClick={() => openAdminTab('chat')}
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-bold transition active:scale-95 ${
                  view === 'internal' && internalTab === 'chat'
                    ? 'bg-[#111318] text-[#E4FF54] border-[#111318]'
                    : 'bg-white hover:bg-slate-50 text-[#111318] border-slate-200/80'
                }`}
                title="Buka Grup Chat Tim ANARA"
              >
                <span className="relative">
                  <MessageSquare className="w-4 h-4" />
                  {chatOnlineCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                  )}
                </span>
                <span className="hidden sm:inline">Chat Tim</span>
                {chatUnread > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center">
                    {chatUnread > 99 ? '99+' : chatUnread}
                  </span>
                )}
              </button>
            )}

            {!user && onReplayIntro && (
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

            {/* Cart Pill (Visible to clients, or to admins when viewing catalog) */}
            {(!user || view === 'catalog') && (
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
            )}

            {/* Install App Pill */}
            <button
              onClick={onOpenInstall}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white hover:bg-slate-50 active:scale-95 transition border border-slate-200/80 text-xs font-bold text-[#111318]"
              title="Pasang aplikasi ANARA di Android & iPhone"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#2563EB]" />
              <span className="hidden sm:inline">Pasang App</span>
            </button>

            {/* WA Pill (Desktop) */}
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
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="w-6 h-6 rounded-full object-cover border border-[#E4FF54]"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center">
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </span>
                  )}
                  <span className="max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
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

      {/* ========================================================================
          MOBILE BOTTOM FLOATING PILL DOCK
          - After Login -> FULL ADMIN NAVIGATION BAR (Matches Reference Theme!)
          - Before Login -> Customer Navigation Bar
         ======================================================================== */}
      {user ? (
        <nav
          aria-label="Navigasi Admin Mobile"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pt-1.5 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-md mx-auto bg-white rounded-full shadow-[0_12px_34px_rgba(15,23,42,0.16)] border border-slate-200/90 px-2 py-2 flex items-center justify-between gap-1">
            {adminDockItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[50px] rounded-full transition active:scale-95"
                aria-label={item.label}
              >
                {item.active && (
                  <motion.span
                    layoutId="admin-mobile-dock-active"
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-full bg-[#111318] shadow-md"
                  />
                )}
                <span
                  className={`relative z-10 transition-colors ${
                    item.active ? 'text-[#E4FF54]' : 'text-[#64748B]'
                  }`}
                >
                  {item.icon}
                </span>
                <span
                  className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none ${
                    item.active ? 'text-white' : 'text-[#64748B]'
                  }`}
                >
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="absolute top-1 right-2 z-20 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center border-2 border-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Navigasi Pelanggan Mobile"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-safe pt-1.5 pointer-events-none"
        >
          <div className="pointer-events-auto max-w-md mx-auto bg-white rounded-full shadow-[0_10px_30px_rgba(15,23,42,0.14)] border border-slate-200/90 px-2 py-2 flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => {
                setView('catalog');
                window.scrollTo({ top: 0, behavior: 'auto' });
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

            <button
              type="button"
              onClick={handleScrollCatalog}
              className="relative flex-1 flex flex-col items-center justify-center py-1.5 min-h-[48px] rounded-full text-[#64748B] active:scale-95 transition"
              aria-label="Katalog Layanan"
            >
              <Compass className="w-5 h-5" />
              <span className="text-[9px] font-bold mt-0.5 leading-none">Layanan</span>
            </button>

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

            <button
              type="button"
              onClick={() => setView('internal')}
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
              <User
                className={`relative z-10 w-5 h-5 transition-colors ${
                  view === 'internal' ? 'text-white' : 'text-[#64748B]'
                }`}
              />
              <span
                className={`relative z-10 text-[9px] font-bold mt-0.5 leading-none ${
                  view === 'internal' ? 'text-[#E4FF54]' : 'text-[#64748B]'
                }`}
              >
                Akun
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* ========================================================================
          ADMIN "SEMUA MENU" BOTTOM SHEET (Mobile — Exact Mockup Row Style!)
         ======================================================================== */}
      <AnimatePresence>
        {user && adminMenuOpen && (
          <div className="no-print md:hidden fixed inset-0 z-50 flex items-end justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAdminMenuOpen(false)}
              className="absolute inset-0 bg-[#111318]/55"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 340 }}
              className="relative z-10 w-full max-w-md bg-[#F4F7FA] rounded-t-[32px] p-5 pb-safe shadow-2xl space-y-4 max-h-[85dvh] overflow-y-auto overscroll-contain"
            >
              <div className="w-10 h-1 rounded-full bg-slate-300 mx-auto" />
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-label font-extrabold text-[#64748B]">MENU LENGKAP ADMIN</span>
                  <h3 className="text-lg font-display font-black uppercase text-[#111318]">{user.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen(false)}
                  className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center"
                >
                  <X className="w-4 h-4 text-[#111318]" />
                </button>
              </div>

              <div className="space-y-2">
                {isExecutive && (
                  <>
                    <button
                      type="button"
                      onClick={() => openAdminTab('invoices')}
                      className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center">
                          <ReceiptText className="w-5 h-5" />
                        </span>
                        <div className="text-left">
                          <div className="text-sm font-bold text-[#111318]">Invoice &amp; Tagihan</div>
                          <div className="text-[11px] text-[#64748B]">Terbitkan &amp; kirim invoice WA</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openAdminTab('contracts')}
                      className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-violet-50 text-[#7C3AED] flex items-center justify-center">
                          <FileSignature className="w-5 h-5" />
                        </span>
                        <div className="text-left">
                          <div className="text-sm font-bold text-[#111318]">8 Templat Kontrak Digital</div>
                          <div className="text-[11px] text-[#64748B]">Unduh PDF langsung &amp; kelola kontrak</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openAdminTab('automation')}
                      className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                          <Zap className="w-5 h-5" />
                        </span>
                        <div className="text-left">
                          <div className="text-sm font-bold text-[#111318]">Automasi &amp; Kalender Medsos</div>
                          <div className="text-[11px] text-[#64748B]">Aturan WA, notifikasi &amp; jadwal konten</div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => openAdminTab('settings')}
                  className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-emerald-50 text-[#0F9D76] flex items-center justify-center">
                      <Settings className="w-5 h-5" />
                    </span>
                    <div className="text-left">
                      <div className="text-sm font-bold text-[#111318]">
                        {user.role === 'owner' ? 'Setup Aplikasi & Kelola Layanan' : 'Kelola Layanan & Audit'}
                      </div>
                      <div className="text-[11px] text-[#64748B]">Edit harga katalog, GDrive, akun &amp; sandi</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                </button>

                <button
                  type="button"
                  onClick={openPublicCatalog}
                  className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center">
                      <Store className="w-5 h-5" />
                    </span>
                    <div className="text-left">
                      <div className="text-sm font-bold text-[#111318]">Lihat Katalog Pelanggan</div>
                      <div className="text-[11px] text-[#64748B]">Cek tampilan katalog &amp; harga live</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setView('track');
                    setAdminMenuOpen(false);
                  }}
                  className="w-full p-3.5 rounded-2xl bg-white border border-slate-200/70 flex items-center justify-between active:scale-[0.98] transition"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-full bg-slate-100 text-[#111318] flex items-center justify-center">
                      <PackageSearch className="w-5 h-5" />
                    </span>
                    <div className="text-left">
                      <div className="text-sm font-bold text-[#111318]">Lacak Order (Tampilan Klien)</div>
                      <div className="text-[11px] text-[#64748B]">Cek halaman negosiasi &amp; pembayaran klien</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                </button>
              </div>

              <button
                type="button"
                onClick={async () => {
                  try {
                    if ('caches' in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((k) => caches.delete(k)));
                    }
                    if ('serviceWorker' in navigator) {
                      const regs = await navigator.serviceWorker.getRegistrations();
                      await Promise.all(regs.map((r) => r.update()));
                    }
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="w-full py-3 px-4 rounded-full bg-[#E4FF54] text-[#111318] text-xs font-display font-extrabold flex items-center justify-center gap-1.5 shadow-xs active:scale-[0.98] transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Segarkan &amp; Perbarui Tampilan App
              </button>

              <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAdminMenuOpen(false);
                    onOpenLogin();
                  }}
                  className="py-3 px-4 rounded-full bg-white border border-slate-200 text-xs font-bold text-[#111318] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Ganti Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminMenuOpen(false);
                    onLogout();
                  }}
                  className="py-3 px-4 rounded-full bg-rose-50 border border-rose-200 text-xs font-bold text-rose-600 flex items-center justify-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" /> Keluar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
