import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Sparkles, ShieldCheck, Handshake, FolderOpen, Palette, GraduationCap, Code2 } from 'lucide-react';

interface WelcomeSplashProps {
  visible: boolean;
  onFinish: () => void;
}

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({ visible, onFinish }) => {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!visible) return;
    setStep(0);
    const t1 = window.setTimeout(() => setStep(1), 500);
    const t2 = window.setTimeout(() => setStep(2), 1100);
    const tAuto = window.setTimeout(() => onFinish(), 2200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tAuto);
    };
  }, [visible, onFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="anara-welcome-splash"
          initial={{ opacity: 1, y: 0 }}
          exit={{ y: '-100%', opacity: 0.92, transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] bg-ocean-hero text-white overflow-hidden flex flex-col justify-between pt-safe pb-safe"
        >
          {/* Ultra-light Static Dot Pattern (Zero GPU Blur Cost) */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-5 sm:px-6 pt-4 flex items-center justify-between">
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35 }}
              className="flex items-center gap-2.5"
            >
              <img src="./logo/wordmark-putih.svg" alt="ANARA" className="h-7 sm:h-8 w-auto" />
              <span className="text-[10px] font-label px-2.5 py-1 rounded-full bg-white/15 text-[#E4FF54] font-bold">
                BEYOND VALUE
              </span>
            </motion.div>

            <button
              type="button"
              onClick={onFinish}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold text-white/95 transition active:scale-95"
            >
              Lewati
            </button>
          </div>

          {/* Center Hero Stage */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-5 sm:px-6 my-auto py-4 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3.5 sm:space-y-5 text-left">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35 }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 border border-white/20 text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-[#E4FF54]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Platform Layanan Terpadu</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.08 }}
                className="text-3xl sm:text-5xl lg:text-6xl font-display font-black uppercase leading-[0.98] tracking-tight text-white"
              >
                TEMUKAN SOLUSI
                <br />
                TERBAIK UNTUK
                <br />
                <span className="text-[#E4FF54]">KARYA ANDA.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: 0.14 }}
                className="text-xs sm:text-base text-white/85 max-w-lg leading-relaxed"
              >
                Ekosistem modern <strong className="text-white">Studio · Edukasi · Tech</strong> — cepat, bisa
                negosiasi harga per item, kontrak digital otomatis, dan privasi 100% terjaga.
              </motion.p>

              {/* Progress Indicator Dots */}
              <div className="flex items-center gap-2 pt-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      step === i ? 'w-7 bg-[#E4FF54]' : 'w-2 bg-white/35'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right Visual Showcase — Pure GPU CSS Transitions (Super Light on Mobile!) */}
            <div className="lg:col-span-5 flex items-center justify-center relative py-2">
              <div className="relative w-56 h-56 sm:w-72 sm:h-72 flex items-center justify-center">
                <div className="absolute inset-3 rounded-full border border-dashed border-white/25 animate-spin-slow" />
                <div className="absolute inset-9 rounded-full border border-white/15 animate-spin-slow-rev" />

                <motion.div
                  initial={{ scale: 0.72, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 20, delay: 0.1 }}
                  className="relative z-10 w-24 h-24 sm:w-32 sm:h-32 rounded-[28px] bg-white shadow-[0_20px_50px_rgba(0,0,0,0.25)] flex flex-col items-center justify-center gap-1"
                >
                  <img
                    src="./logo/ikon-a-gradien.svg"
                    alt="ANARA"
                    className="w-12 h-12 sm:w-16 sm:h-16 animate-float-slow"
                  />
                  <span className="text-[9px] font-label font-extrabold text-[#111318] tracking-[0.2em]">ANARA</span>
                </motion.div>

                <div className="absolute top-0 left-2 sm:left-4 px-3 py-1.5 rounded-2xl bg-white text-[#111318] shadow-lg flex items-center gap-1.5 text-xs font-bold animate-float-slow">
                  <span className="w-5 h-5 rounded-lg bg-[#7C3AED]/15 text-[#7C3AED] flex items-center justify-center">
                    <Palette className="w-3 h-3" />
                  </span>
                  <span>Studio</span>
                </div>

                <div className="absolute top-1/2 -right-1 sm:-right-3 -translate-y-1/2 px-3 py-1.5 rounded-2xl bg-[#E4FF54] text-[#111318] shadow-lg flex items-center gap-1.5 text-xs font-extrabold">
                  <span className="w-5 h-5 rounded-lg bg-[#111318] text-[#E4FF54] flex items-center justify-center">
                    <GraduationCap className="w-3 h-3" />
                  </span>
                  <span>Edukasi</span>
                </div>

                <div className="absolute bottom-0 left-4 sm:left-8 px-3 py-1.5 rounded-2xl bg-[#111318] text-white border border-white/15 shadow-lg flex items-center gap-1.5 text-xs font-bold">
                  <span className="w-5 h-5 rounded-lg bg-[#1FA2FF]/20 text-[#1FA2FF] flex items-center justify-center">
                    <Code2 className="w-3 h-3" />
                  </span>
                  <span>Tech</span>
                </div>

                <div className="hidden sm:flex absolute bottom-6 -right-4 px-2.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold items-center gap-1">
                  <Handshake className="w-3 h-3 text-[#E4FF54]" /> Bisa Nego Harga
                </div>
                <div className="hidden sm:flex absolute top-8 -right-2 px-2.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#E4FF54]" /> Privasi 100%
                </div>
                <div className="hidden sm:flex absolute top-24 -left-7 px-2.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold items-center gap-1">
                  <FolderOpen className="w-3 h-3 text-[#E4FF54]" /> Auto GDrive
                </div>
              </div>
            </div>
          </div>

          {/* Bottom CTA Bar */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-5 sm:px-6 pb-4 space-y-3">
            <div className="w-full max-w-md mx-auto h-1 rounded-full bg-white/20 overflow-hidden">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 2.15, ease: 'linear' }}
                className="h-full bg-[#E4FF54] rounded-full"
              />
            </div>

            <button
              type="button"
              onClick={onFinish}
              className="w-full max-w-md mx-auto py-3.5 sm:py-4 px-7 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] active:scale-[0.97] text-[#111318] font-display font-extrabold text-sm sm:text-base tracking-wide uppercase shadow-[0_14px_34px_rgba(0,0,0,0.25)] flex items-center justify-center gap-2.5 transition"
            >
              <span>Mulai Jelajah ANARA</span>
              <ArrowRight className="w-4 h-4 stroke-[2.6]" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
