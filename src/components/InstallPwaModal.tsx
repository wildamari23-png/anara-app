import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Download, Share, PlusSquare, Smartphone, CheckCircle2 } from 'lucide-react';

interface InstallPwaModalProps {
  open: boolean;
  onClose: () => void;
  deferredPrompt: BeforeInstallPromptEvent | null;
  onTriggerInstall: () => Promise<void>;
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPwaModal: React.FC<InstallPwaModalProps> = ({
  open,
  onClose,
  deferredPrompt,
  onTriggerInstall,
}) => {
  const isIos =
    typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 340 }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl border border-black/[0.06]"
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div className="flex items-center gap-3">
                <img
                  src="./logo/app-icon.png"
                  alt="ANARA App Icon"
                  className="w-12 h-12 rounded-2xl shadow-md"
                />
                <div>
                  <span className="text-[10px] font-label text-[#C6A15B]">PWA · Android & iOS</span>
                  <h3 className="text-lg font-bold text-[#0A0A0B]">Pasang Aplikasi ANARA</h3>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#737373] mb-5 leading-relaxed">
              Aplikasi ANARA mendukung layar penuh bergaya native di <strong>Android</strong>,{' '}
              <strong>iOS (iPhone/iPad)</strong>, maupun komputer tanpa perlu mengunduh lewat toko aplikasi.
            </p>

            {deferredPrompt ? (
              <button
                onClick={onTriggerInstall}
                className="w-full py-3.5 px-4 rounded-2xl bg-aura-gradient text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] transition mb-4"
              >
                <Download className="w-4 h-4" />
                Pasang ANARA Sekarang
              </button>
            ) : null}

            <div className="space-y-3">
              {/* Android Guide */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A0A0B] mb-2">
                  <Smartphone className="w-4 h-4 text-[#0F9D76]" />
                  <span>Android (Chrome / Edge)</span>
                </div>
                <ol className="text-xs text-[#737373] space-y-1.5 list-decimal list-inside">
                  <li>Ketuk ikon titik tiga (⋮) di pojok kanan atas peramban.</li>
                  <li>Pilih <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.</li>
                  <li>Ikon resmi <strong>ANARA</strong> akan langsung muncul di layar utama.</li>
                </ol>
              </div>

              {/* iOS Guide */}
              <div className={`p-4 rounded-2xl border ${isIos ? 'bg-[#7C3AED]/[0.06] border-[#7C3AED]/25' : 'bg-[#F7F7F5] border-black/[0.05]'}`}>
                <div className="flex items-center gap-2 text-xs font-bold text-[#0A0A0B] mb-2">
                  <Share className="w-4 h-4 text-[#1FA2FF]" />
                  <span>iOS — iPhone & iPad (Safari)</span>
                </div>
                <ol className="text-xs text-[#737373] space-y-1.5 list-decimal list-inside">
                  <li>Ketuk tombol <strong>Bagikan (Share)</strong> di bilah bawah Safari.</li>
                  <li className="flex items-center gap-1 flex-wrap">
                    <span>Pilih</span>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-white rounded border text-[#0A0A0B] font-semibold">
                      <PlusSquare className="w-3 h-3" /> Tambah ke Layar Utama
                    </span>
                  </li>
                  <li>Ketuk <strong>Tambah</strong> — aplikasi berjalan penuh dengan safe-area iOS.</li>
                </ol>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#0F9D76] font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Mendukung safe-area notch iPhone, gestur Android, dan cache cepat offline.</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
