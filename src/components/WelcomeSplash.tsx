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
    const t1 = window.setTimeout(() => setStep(1), 650);
    const t2 = window.setTimeout(() => setStep(2), 1450);
    const tAuto = window.setTimeout(() => onFinish(), 3600);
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
          exit={{ y: '-100%', opacity: 0.9, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] bg-ocean-hero text-white overflow-hidden flex flex-col justify-between pt-safe pb-safe"
        >
          {/* Ambient Animated Orbs & Grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.65) 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
          />
          <motion.div
            animate={{ scale: [1, 1.18, 1], x: [0, 24, 0], y: [0, -18, 0] }}
            transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -top-24 -right-20 w-80 h-80 sm:w-[480px] sm:h-[480px] rounded-full bg-[#E4FF54]/20 blur-3xl"
          />
          <motion.div
            animate={{ scale: [1, 1.15, 1], x: [0, -20, 0], y: [0, 20, 0] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute -bottom-24 -left-24 w-80 h-80 sm:w-[440px] sm:h-[440px] rounded-full bg-[#7C3AED]/35 blur-3xl"
          />

          {/* Top Bar */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-6 pt-4 flex items-center justify-between">
            <motion.div
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45 }}
              className="flex items-center gap-2.5"
            >
              <img src="./logo/wordmark-putih.svg" alt="ANARA" className="h-7 sm:h-8 w-auto" />
              <span className="text-[10px] font-label px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[#E4FF54] font-bold">
                BEYOND VALUE
              </span>
            </motion.div>

            <motion.button
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
              onClick={onFinish}
              className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md text-xs font-semibold text-white/90 transition active:scale-95"
            >
              Lewati
            </motion.button>
          </div>

          {/* Center Hero Stage */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-6 my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Copy — Mirrors Reference Onboarding Screen */}
            <div className="lg:col-span-7 space-y-4 sm:space-y-5 text-left">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[11px] font-bold tracking-wider uppercase text-[#E4FF54]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Platform Layanan Terpadu</span>
              </motion.div>

              <motion.h1
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.1 }}
                className="text-4xl sm:text-6xl font-display font-black uppercase leading-[0.98] tracking-tight text-white"
              >
                TEMUKAN SOLUSI
                <br />
                TERBAIK UNTUK
                <br />
                <span className="text-[#E4FF54]">KARYA ANDA.</span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="text-sm sm:text-base text-white/85 max-w-lg leading-relaxed"
              >
                Ekosistem modern <strong className="text-white">Studio · Edukasi · Tech</strong> — cepat, bisa
                negosiasi harga per item, kontrak digital otomatis, dan privasi 100% terjaga.
              </motion.p>

              {/* Progress Indicator Dots */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="flex items-center gap-2 pt-1"
              >
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    animate={{
                      width: step === i ? 28 : 8,
                      backgroundColor: step === i ? '#E4FF54' : 'rgba(255,255,255,0.35)',
                    }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className="h-2 rounded-full"
                  />
                ))}
              </motion.div>
            </div>

            {/* Right Animated Visual Showcase (Orbiting Pillars + Floating Tags like Mockup) */}
            <div className="lg:col-span-5 flex items-center justify-center relative py-4">
              <div className="relative w-64 h-64 sm:w-80 sm:h-80 flex items-center justify-center">
                {/* Rotating dashed ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 22, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-3 rounded-full border border-dashed border-white/25"
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
                  className="absolute inset-10 rounded-full border border-white/15"
                />

                {/* Center Glowing ANARA Emblem */}
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
                  className="relative z-10 w-28 h-28 sm:w-32 sm:h-32 rounded-[32px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.28)] flex flex-col items-center justify-center gap-1"
                >
                  <motion.img
                    src="./logo/ikon-a-gradien.svg"
                    alt="ANARA"
                    animate={{ y: [0, -4, 0] }}
                    transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                    className="w-14 h-14 sm:w-16 sm:h-16"
                  />
                  <span className="text-[9px] font-label font-extrabold text-[#111318] tracking-[0.2em]">ANARA</span>
                </motion.div>

                {/* Floating Pillar Badges */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1, y: [0, -6, 0] }}
                  transition={{ delay: 0.28, y: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' } }}
                  className="absolute -top-1 left-2 sm:left-4 px-3 py-2 rounded-2xl bg-white/95 text-[#111318] shadow-xl flex items-center gap-2 text-xs font-bold"
                >
                  <span className="w-6 h-6 rounded-xl bg-[#7C3AED]/15 text-[#7C3AED] flex items-center justify-center">
                    <Palette className="w-3.5 h-3.5" />
                  </span>
                  <span>Studio</span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1, y: [0, 7, 0] }}
                  transition={{ delay: 0.4, y: { duration: 3.8, repeat: Infinity, ease: 'easeInOut' } }}
                  className="absolute top-1/2 -right-2 sm:-right-4 -translate-y-1/2 px-3 py-2 rounded-2xl bg-[#E4FF54] text-[#111318] shadow-xl flex items-center gap-2 text-xs font-extrabold"
                >
                  <span className="w-6 h-6 rounded-xl bg-[#111318] text-[#E4FF54] flex items-center justify-center">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </span>
                  <span>Edukasi</span>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1, y: [0, -5, 0] }}
                  transition={{ delay: 0.52, y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } }}
                  className="absolute -bottom-1 left-4 sm:left-8 px-3 py-2 rounded-2xl bg-[#111318] text-white border border-white/15 shadow-xl flex items-center gap-2 text-xs font-bold"
                >
                  <span className="w-6 h-6 rounded-xl bg-[#1FA2FF]/20 text-[#1FA2FF] flex items-center justify-center">
                    <Code2 className="w-3.5 h-3.5" />
                  </span>
                  <span>Tech</span>
                </motion.div>

                {/* Doodle Feature Pills */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.65 }}
                  className="hidden sm:flex absolute bottom-6 -right-4 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold items-center gap-1"
                >
                  <Handshake className="w-3 h-3 text-[#E4FF54]" /> Bisa Nego Harga
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.75 }}
                  className="hidden sm:flex absolute top-8 -right-2 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold items-center gap-1"
                >
                  <ShieldCheck className="w-3 h-3 text-[#E4FF54]" /> Privasi 100%
                </motion.div>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.85 }}
                  className="hidden sm:flex absolute top-28 -left-8 px-2.5 py-1.5 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-bold items-center gap-1"
                >
                  <FolderOpen className="w-3 h-3 text-[#E4FF54]" /> Auto GDrive
                </motion.div>
              </div>
            </div>
          </div>

          {/* Bottom CTA Bar — Electric Lime Pill just like Mockup "GET STARTED" */}
          <div className="relative z-10 max-w-5xl w-full mx-auto px-6 pb-4 space-y-3">
            {/* Auto-progress sleek bar */}
            <div className="w-full max-w-md mx-auto h-1 rounded-full bg-white/20 overflow-hidden">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: '100%' }}
                transition={{ duration: 3.5, ease: 'linear' }}
                className="h-full bg-[#E4FF54] rounded-full"
              />
            </div>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              onClick={onFinish}
              className="w-full max-w-md mx-auto py-4 px-7 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-sm sm:text-base tracking-wide uppercase shadow-[0_18px_40px_rgba(0,0,0,0.28)] flex items-center justify-center gap-2.5 transition"
            >
              <span>Mulai Jelajah ANARA</span>
              <ArrowRight className="w-4 h-4 stroke-[2.6]" />
            </motion.button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
