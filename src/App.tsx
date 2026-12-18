import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppView, Navbar } from './components/Navbar';
import { WelcomeSplash } from './components/WelcomeSplash';
import { CatalogPage } from './pages/CatalogPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { InternalDashboardPage } from './pages/InternalDashboardPage';
import { CartCheckoutDrawer, CartItem } from './components/CartCheckoutDrawer';
import { LoginModal } from './components/LoginModal';
import { BeforeInstallPromptEvent, InstallPwaModal } from './components/InstallPwaModal';
import { AuthUser, PackageItem, PublicInfo } from './lib/types';
import { api, getAuthToken, setAuthToken } from './lib/api';
import { FALLBACK_PACKAGES, FALLBACK_PUBLIC_INFO } from './lib/fallbackStore';

export function App() {
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('track')) return false;
      return !sessionStorage.getItem('anara_intro_seen_v5');
    } catch {
      return true;
    }
  });

  const [view, setView] = useState<AppView>('catalog');
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackOrderNumber, setTrackOrderNumber] = useState<string | undefined>(undefined);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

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
    if (trackParam) {
      setTrackOrderNumber(trackParam.trim());
      setView('track');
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

  const addToCart = (pkg: PackageItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.pkg.id === pkg.id);
      if (idx >= 0) {
        return prev.map((i, k) => (k === idx ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { pkg, qty: 1 }];
    });
  };

  const updateCartQty = (pkgId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.pkg.id === pkgId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const removeFromCart = (pkgId: string) => {
    setCart((prev) => prev.filter((i) => i.pkg.id !== pkgId));
  };

  const handleGoTrack = (orderNumber?: string) => {
    if (orderNumber) setTrackOrderNumber(orderNumber);
    setView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setView('catalog');
  };

  const handleTriggerInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setInstallOpen(false);
  };

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="min-h-[100dvh] bg-[#F4F7FA] text-[#111318] flex flex-col">
      {/* Animated Web Entry Splash Overlay */}
      <WelcomeSplash visible={showSplash} onFinish={handleFinishSplash} />

      <Navbar
        view={view}
        setView={(v) => {
          setView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        cartCount={cartCount}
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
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
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <TrackOrderPage initialOrderNumber={trackOrderNumber} />
            </motion.div>
          )}

          {view === 'internal' && (
            <motion.div
              key="internal"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <InternalDashboardPage user={user} onOpenLogin={() => setLoginOpen(true)} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClearCart={() => setCart([])}
        onGoTrack={(num) => handleGoTrack(num)}
      />

      <LoginModal
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={(loggedUser) => {
          setUser(loggedUser);
          setView('internal');
        }}
      />

      <InstallPwaModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        deferredPrompt={deferredPrompt}
        onTriggerInstall={handleTriggerInstall}
      />
    </div>
  );
}

export default App;
