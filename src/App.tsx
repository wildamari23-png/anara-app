import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AppView, InternalTab, Navbar } from './components/Navbar';
import { WelcomeSplash } from './components/WelcomeSplash';
import { CatalogPage } from './pages/CatalogPage';
import type { CartItem } from './components/CartCheckoutDrawer';
import type { BeforeInstallPromptEvent } from './components/InstallPwaModal';
import { AuthUser, PackageItem, PublicInfo } from './lib/types';
import { api, getAuthToken, setAuthToken } from './lib/api';
import { FALLBACK_PACKAGES, FALLBACK_PUBLIC_INFO } from './lib/fallbackStore';

// Lazy-load heavy views & drawers so initial mobile load stays ultra-fast
const TrackOrderPage = lazy(() =>
  import('./pages/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage }))
);
const InternalDashboardPage = lazy(() =>
  import('./pages/InternalDashboardPage').then((m) => ({ default: m.InternalDashboardPage }))
);
const CartCheckoutDrawer = lazy(() =>
  import('./components/CartCheckoutDrawer').then((m) => ({ default: m.CartCheckoutDrawer }))
);
const LoginModal = lazy(() =>
  import('./components/LoginModal').then((m) => ({ default: m.LoginModal }))
);
const InstallPwaModal = lazy(() =>
  import('./components/InstallPwaModal').then((m) => ({ default: m.InstallPwaModal }))
);

const PageLoader: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 py-14 flex flex-col items-center justify-center gap-3 text-center">
    <div className="w-10 h-10 rounded-full border-[3px] border-slate-200 border-t-[#111318] animate-spin" />
    <p className="text-xs font-bold text-[#64748B]">Memuat halaman...</p>
  </div>
);

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('track') || params.get('open')) return false;
      return !sessionStorage.getItem('anara_intro_seen_v5');
    } catch {
      return true;
    }
  });

  const [view, setView] = useState<AppView>('catalog');
  const [internalTab, setInternalTab] = useState<InternalTab>('overview');
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackOrderNumber, setTrackOrderNumber] = useState<string | undefined>(undefined);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [chatOnlineCount, setChatOnlineCount] = useState(0);

  const [installOpen, setInstallOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const handleFinishSplash = useCallback(() => {
    setShowSplash(false);
    try {
      sessionStorage.setItem('anara_intro_seen_v5', '1');
    } catch {
      // ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const trackParam = params.get('track');
    const openParam = params.get('open');
    if (trackParam) {
      setTrackOrderNumber(trackParam.trim());
      setView('track');
      setShowSplash(false);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (openParam === 'chat') {
      setInternalTab('chat');
      setView('internal');
      setShowSplash(false);
      window.history.replaceState({}, '', window.location.pathname);
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    api
      .getCatalog()
      .then((res) => {
        setPackages(res.packages);
        setPublicInfo(res.publicInfo);
      })
      .catch(() => {
        setPackages(FALLBACK_PACKAGES);
        setPublicInfo(FALLBACK_PUBLIC_INFO);
      })
      .finally(() => setLoadingCatalog(false));

    if (getAuthToken()) {
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => {
          setAuthToken(null);
          setUser(null);
        });
    }
  }, []);

  // Lightweight background presence & WA delivery heartbeat (every 15s when logged in)
  useEffect(() => {
    if (!user) {
      setChatUnread(0);
      setChatOnlineCount(0);
      return;
    }
    const ping = () => {
      if (document.visibilityState !== 'visible') return;
      api
        .getChatStatus()
        .then((res) => {
          setChatUnread(res.unread_count || 0);
          setChatOnlineCount(res.online_count || 0);
        })
        .catch(() => {
          // ignore transient errors
        });
    };
    ping();
    const timer = window.setInterval(ping, 15000);
    window.addEventListener('focus', ping);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', ping);
    };
  }, [user?.id]);

  const addToCart = useCallback((pkg: PackageItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.pkg.id === pkg.id);
      if (idx >= 0) {
        return prev.map((i, k) => (k === idx ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { pkg, qty: 1 }];
    });
  }, []);

  const updateCartQty = useCallback((pkgId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.pkg.id === pkgId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }, []);

  const removeFromCart = useCallback((pkgId: string) => {
    setCart((prev) => prev.filter((i) => i.pkg.id !== pkgId));
  }, []);

  const handleGoTrack = useCallback((orderNumber?: string) => {
    if (orderNumber) setTrackOrderNumber(orderNumber);
    setView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleLogout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setView('catalog');
  }, []);

  const handleTriggerInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setInstallOpen(false);
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] bg-[#F4F7FA] text-[#111318] flex flex-col">
        {/* Lightweight Animated Web Entry Splash */}
        <WelcomeSplash visible={showSplash} onFinish={handleFinishSplash} />

        <Navbar
          view={view}
          setView={(v) => {
            setView(v);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          internalTab={internalTab}
          setInternalTab={setInternalTab}
          user={user}
          cartCount={cartCount}
          chatUnread={chatUnread}
          chatOnlineCount={chatOnlineCount}
          onOpenCart={() => setCartOpen(true)}
          onOpenLogin={() => setLoginOpen(true)}
          onLogout={handleLogout}
          onOpenInstall={() => setInstallOpen(true)}
          onReplayIntro={() => setShowSplash(true)}
        />

        <main className="flex-1">
          <AnimatePresence mode="wait">
            {view === 'catalog' && (
              <motion.div
                key="catalog"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <CatalogPage
                  packages={packages}
                  publicInfo={publicInfo}
                  loading={loadingCatalog}
                  cart={cart}
                  onAddToCart={addToCart}
                  onUpdateCartQty={updateCartQty}
                  onOpenCart={() => setCartOpen(true)}
                  onGoTrack={handleGoTrack}
                />
              </motion.div>
            )}

            {view === 'track' && (
              <motion.div
                key="track"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Suspense fallback={<PageLoader />}>
                  <TrackOrderPage initialOrderNumber={trackOrderNumber} />
                </Suspense>
              </motion.div>
            )}

            {view === 'internal' && (
              <motion.div
                key="internal"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Suspense fallback={<PageLoader />}>
                  <InternalDashboardPage
                    user={user}
                    activeTab={internalTab}
                    onChangeTab={setInternalTab}
                    chatUnread={chatUnread}
                    chatOnlineCount={chatOnlineCount}
                    onChatRead={() => setChatUnread(0)}
                    onUpdateUser={(u) => setUser(u)}
                    onOpenCatalog={() => {
                      setView('catalog');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onOpenLogin={() => setLoginOpen(true)}
                  />
                </Suspense>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {cartOpen && (
          <Suspense fallback={null}>
            <CartCheckoutDrawer
              open={cartOpen}
              items={cart}
              onClose={() => setCartOpen(false)}
              onUpdateQty={updateCartQty}
              onRemove={removeFromCart}
              onClearCart={() => setCart([])}
              onGoTrack={(num) => handleGoTrack(num)}
            />
          </Suspense>
        )}

        {loginOpen && (
          <Suspense fallback={null}>
            <LoginModal
              open={loginOpen}
              onClose={() => setLoginOpen(false)}
              onSuccess={(loggedUser) => {
                setUser(loggedUser);
                setInternalTab('overview');
                setView('internal');
              }}
            />
          </Suspense>
        )}

        {installOpen && (
          <Suspense fallback={null}>
            <InstallPwaModal
              open={installOpen}
              onClose={() => setInstallOpen(false)}
              deferredPrompt={deferredPrompt}
              onTriggerInstall={handleTriggerInstall}
            />
          </Suspense>
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
