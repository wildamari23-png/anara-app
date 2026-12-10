import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AppView, Navbar } from './components/Navbar';
import { CatalogPage } from './pages/CatalogPage';
import { TrackOrderPage } from './pages/TrackOrderPage';
import { InternalDashboardPage } from './pages/InternalDashboardPage';
import { OrderBriefModal } from './components/OrderBriefModal';
import { LoginModal } from './components/LoginModal';
import { BeforeInstallPromptEvent, InstallPwaModal } from './components/InstallPwaModal';
import { AuthUser, PackageItem, PublicInfo } from './lib/types';
import { api, getAuthToken, setAuthToken } from './lib/api';
import { FALLBACK_PACKAGES, FALLBACK_PUBLIC_INFO } from './lib/fallbackStore';

export function App() {
  const [view, setView] = useState<AppView>('catalog');
  const [packages, setPackages] = useState<PackageItem[]>([]);
  const [publicInfo, setPublicInfo] = useState<PublicInfo | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);

  const [selectedPkg, setSelectedPkg] = useState<PackageItem | null>(null);
  const [trackOrderNumber, setTrackOrderNumber] = useState<string | undefined>(undefined);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const [installOpen, setInstallOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  // Capture Android PWA install prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  // Load Catalog & Check Cloudflare D1 + Session
  useEffect(() => {
    api
      .getCatalog()
      .then((res) => {
        setPackages(res.packages);
        setPublicInfo(res.publicInfo);
        setDbConnected(true);
      })
      .catch(() => {
        setPackages(FALLBACK_PACKAGES);
        setPublicInfo(FALLBACK_PUBLIC_INFO);
        setDbConnected(false);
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

  return (
    <div className="min-h-[100dvh] bg-[#F7F7F5] text-[#0A0A0B] flex flex-col">
      <Navbar
        view={view}
        setView={(v) => {
          setView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        user={user}
        onOpenLogin={() => setLoginOpen(true)}
        onLogout={handleLogout}
        onOpenInstall={() => setInstallOpen(true)}
        dbConnected={dbConnected}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          {view === 'catalog' && (
            <motion.div
              key="catalog"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <CatalogPage
                packages={packages}
                publicInfo={publicInfo}
                loading={loadingCatalog}
                onSelectPackage={(pkg) => setSelectedPkg(pkg)}
                onGoTrack={handleGoTrack}
              />
            </motion.div>
          )}

          {view === 'track' && (
            <motion.div
              key="track"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <TrackOrderPage initialOrderNumber={trackOrderNumber} />
            </motion.div>
          )}

          {view === 'internal' && (
            <motion.div
              key="internal"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <InternalDashboardPage user={user} onOpenLogin={() => setLoginOpen(true)} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <OrderBriefModal
        pkg={selectedPkg}
        onClose={() => setSelectedPkg(null)}
        onOrderCreated={() => {
          // Refresh catalog order count silently
          api.getCatalog().then((res) => setPublicInfo(res.publicInfo)).catch(() => {});
        }}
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
