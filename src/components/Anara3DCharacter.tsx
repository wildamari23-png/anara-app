import React, { useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Sparkles, Video, GraduationCap, Code2 } from 'lucide-react';
import { UnitType } from '../lib/types';

interface Anara3DCharacterProps {
  onSelectUnit?: (unit: UnitType) => void;
}

const GREETINGS = [
  'Halo! Pilih layanan ANARA & masukkan ke keranjang.',
  'Bisa pesan lebih dari 1 layanan sekaligus!',
  'Studio · Edukasi · Tech — satu pintu di ANARA.',
];

export const Anara3DCharacter: React.FC<Anara3DCharacterProps> = ({ onSelectUnit }) => {
  const [greetIdx, setGreetIdx] = useState(0);
  const [happyJump, setHappyJump] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateY = useSpring(useTransform(mouseX, [-160, 160], [-14, 14]), { stiffness: 180, damping: 18 });
  const rotateX = useSpring(useTransform(mouseY, [-160, 160], [12, -12]), { stiffness: 180, damping: 18 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - (rect.left + rect.width / 2));
    mouseY.set(e.clientY - (rect.top + rect.height / 2));
  };

  const handlePointerLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleTap = () => {
    setHappyJump(true);
    setGreetIdx((prev) => (prev + 1) % GREETINGS.length);
    setTimeout(() => setHappyJump(false), 650);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative flex flex-col items-center justify-center py-4 sm:py-6 select-none"
      style={{ perspective: 1100 }}
    >
      {/* Ambient 3D Aura Glow Backdrop */}
      <motion.div
        animate={{ scale: [1, 1.08, 1], opacity: [0.22, 0.34, 0.22] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-aura-gradient blur-[64px]"
      />

      {/* Interactive Greeting Bubble */}
      <motion.div
        key={greetIdx}
        initial={{ opacity: 0, y: 6, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="relative z-20 mb-2 px-4 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-black/[0.08] shadow-[0_8px_24px_rgba(10,10,11,0.08)] text-[11px] sm:text-xs font-semibold text-[#0A0A0B] flex items-center gap-1.5"
      >
        <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
        <span>{GREETINGS[greetIdx]}</span>
      </motion.div>

      {/* 3D Tilt Stage */}
      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        onClick={handleTap}
        className="relative w-72 h-72 sm:w-[360px] sm:h-[360px] flex items-center justify-center cursor-pointer"
        aria-label="Karakter 3D ANARA"
      >
        {/* Orbiting 3D Unit Pills */}
        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectUnit?.('studio');
          }}
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transform: 'translateZ(48px)' }}
          className="absolute left-0 sm:left-2 top-12 z-20 px-3 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-[#7C3AED]/25 shadow-[0_12px_28px_rgba(124,58,237,0.18)] flex items-center gap-2 hover:scale-105 transition"
        >
          <span className="w-7 h-7 rounded-xl bg-[#7C3AED] text-white flex items-center justify-center shadow-inner">
            <Video className="w-3.5 h-3.5" />
          </span>
          <div className="text-left">
            <div className="text-[10px] font-bold text-[#0A0A0B] leading-tight">Studio</div>
            <div className="text-[9px] text-[#737373]">Video · Undangan</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectUnit?.('edukasi');
          }}
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          style={{ transform: 'translateZ(56px)' }}
          className="absolute right-0 sm:right-1 top-20 z-20 px-3 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-[#0F9D76]/25 shadow-[0_12px_28px_rgba(15,157,118,0.18)] flex items-center gap-2 hover:scale-105 transition"
        >
          <span className="w-7 h-7 rounded-xl bg-[#0F9D76] text-white flex items-center justify-center shadow-inner">
            <GraduationCap className="w-3.5 h-3.5" />
          </span>
          <div className="text-left">
            <div className="text-[10px] font-bold text-[#0A0A0B] leading-tight">Edukasi</div>
            <div className="text-[9px] text-[#737373]">Skripsi · Tesis</div>
          </div>
        </motion.button>

        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectUnit?.('tech');
          }}
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 3.7, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
          style={{ transform: 'translateZ(64px)' }}
          className="absolute right-3 sm:right-6 bottom-12 z-20 px-3 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-[#1FA2FF]/25 shadow-[0_12px_28px_rgba(31,162,255,0.2)] flex items-center gap-2 hover:scale-105 transition"
        >
          <span className="w-7 h-7 rounded-xl bg-[#1FA2FF] text-white flex items-center justify-center shadow-inner">
            <Code2 className="w-3.5 h-3.5" />
          </span>
          <div className="text-left">
            <div className="text-[10px] font-bold text-[#0A0A0B] leading-tight">Tech</div>
            <div className="text-[9px] text-[#737373]">Web · App · Flipbook</div>
          </div>
        </motion.button>

        {/* Main 3D Floating Sculpted Mascot SVG */}
        <motion.div
          animate={
            happyJump
              ? { y: [0, -28, 0], scale: [1, 1.07, 1], rotate: [0, -5, 5, 0] }
              : { y: [0, -14, 0], rotate: [0, 1.5, -1.5, 0] }
          }
          transition={
            happyJump
              ? { duration: 0.6, ease: 'easeOut' }
              : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
          }
          style={{ transform: 'translateZ(26px)' }}
          className="relative z-10 w-56 h-56 sm:w-68 sm:h-68 drop-shadow-[0_24px_32px_rgba(124,58,237,0.22)]"
        >
          <svg viewBox="0 0 320 340" className="w-full h-full overflow-visible" fill="none">
            <defs>
              {/* 3D Clay Ceramic Shell Gradient */}
              <radialGradient id="bodyShell3D" cx="35%" cy="25%" r="75%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="55%" stopColor="#EFEFF5" />
                <stop offset="100%" stopColor="#D4D4E4" />
              </radialGradient>

              <radialGradient id="headShell3D" cx="32%" cy="22%" r="78%">
                <stop offset="0%" stopColor="#FFFFFF" />
                <stop offset="58%" stopColor="#F4F4F9" />
                <stop offset="100%" stopColor="#D6D4E8" />
              </radialGradient>

              {/* Official Aura Gradient */}
              <linearGradient id="aura3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#1FA2FF" />
              </linearGradient>

              {/* Gold Antenna Halo */}
              <linearGradient id="gold3D" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#E6C783" />
                <stop offset="100%" stopColor="#B68E45" />
              </linearGradient>

              {/* Dark Glass Visor */}
              <linearGradient id="visor3D" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1E1E28" />
                <stop offset="100%" stopColor="#0A0A0B" />
              </linearGradient>

              {/* Specular Gloss */}
              <linearGradient id="gloss3D" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>

              <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Floating Gold Crown/Halo Ring */}
            <motion.g
              animate={{ y: [0, -5, 0], rotate: [-2, 2, -2] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '160px', originY: '36px' }}
            >
              <ellipse cx="160" cy="36" rx="44" ry="11" stroke="url(#gold3D)" strokeWidth="6" fill="none" />
              <circle cx="204" cy="36" r="5" fill="#7C3AED" filter="url(#neonGlow)" />
            </motion.g>

            {/* Left Floating 3D Arm (Holding Glowing Aura Orb) */}
            <motion.g
              animate={{ y: [0, -7, 0], rotate: [-4, 4, -4] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '86px', originY: '215px' }}
            >
              <rect x="46" y="196" width="38" height="72" rx="19" fill="url(#bodyShell3D)" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="60" cy="182" r="14" fill="url(#aura3D)" filter="url(#neonGlow)" />
              <ellipse cx="56" cy="177" rx="5" ry="3" fill="#FFFFFF" opacity="0.6" />
            </motion.g>

            {/* Right Waving 3D Arm (Friendly Wave Animation!) */}
            <motion.g
              animate={{ rotate: happyJump ? [-28, 18, -28, 14, 0] : [0, -24, 8, -20, 0] }}
              transition={{ duration: happyJump ? 0.6 : 2.6, repeat: happyJump ? 0 : Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
              style={{ originX: '234px', originY: '212px' }}
            >
              <rect x="236" y="164" width="38" height="78" rx="19" transform="rotate(22 255 203)" fill="url(#bodyShell3D)" stroke="#FFFFFF" strokeWidth="2" />
              <circle cx="270" cy="166" r="11" fill="url(#aura3D)" />
            </motion.g>

            {/* 3D Torso / Body */}
            <rect x="96" y="182" width="128" height="114" rx="52" fill="url(#bodyShell3D)" stroke="#FFFFFF" strokeWidth="2.5" />
            {/* Body Top Gloss */}
            <ellipse cx="160" cy="204" rx="46" ry="14" fill="url(#gloss3D)" />

            {/* Chest Aura Badge (Official 'a' Emblem) */}
            <rect x="130" y="218" width="60" height="52" rx="18" fill="#0A0A0B" />
            <circle cx="158" cy="244" r="13" stroke="url(#aura3D)" strokeWidth="5.5" fill="none" filter="url(#neonGlow)" />
            <rect x="167.5" y="231" width="5.5" height="26" rx="2.75" fill="url(#aura3D)" />

            {/* 3D Rounded Head */}
            <g>
              {/* Side Ear Pods */}
              <rect x="64" y="96" width="22" height="52" rx="11" fill="url(#aura3D)" />
              <rect x="234" y="96" width="22" height="52" rx="11" fill="url(#aura3D)" />

              {/* Main Ceramic Head */}
              <rect x="78" y="54" width="164" height="132" rx="58" fill="url(#headShell3D)" stroke="#FFFFFF" strokeWidth="3" />
              {/* Head Specular Highlight */}
              <ellipse cx="148" cy="76" rx="54" ry="15" fill="url(#gloss3D)" />

              {/* Glossy Dark Visor */}
              <rect x="98" y="84" width="124" height="78" rx="34" fill="url(#visor3D)" stroke="#2E2E3A" strokeWidth="2" />
              {/* Visor Reflection */}
              <path d="M118 94 Q160 88 202 94" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />

              {/* Expressive Glowing Aura Eyes with Natural Blink */}
              <motion.g
                animate={
                  happyJump
                    ? { scaleY: [1, 0.3, 1] }
                    : { scaleY: [1, 1, 1, 0.08, 1, 1] }
                }
                transition={{
                  duration: happyJump ? 0.5 : 4.2,
                  repeat: happyJump ? 0 : Infinity,
                  times: happyJump ? [0, 0.5, 1] : [0, 0.45, 0.88, 0.92, 0.96, 1],
                }}
                style={{ originX: '160px', originY: '122px' }}
              >
                {/* Left Eye */}
                <rect x="122" y="109" width="22" height="26" rx="11" fill="url(#aura3D)" filter="url(#neonGlow)" />
                <circle cx="129" cy="116" r="3.5" fill="#FFFFFF" />
                {/* Right Eye */}
                <rect x="176" y="109" width="22" height="26" rx="11" fill="url(#aura3D)" filter="url(#neonGlow)" />
                <circle cx="183" cy="116" r="3.5" fill="#FFFFFF" />
              </motion.g>

              {/* Cute Subtle Glowing Smile */}
              <path
                d={happyJump ? 'M146 141 Q160 154 174 141' : 'M150 143 Q160 150 170 143'}
                stroke="#1FA2FF"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
                filter="url(#neonGlow)"
              />
            </g>
          </svg>
        </motion.div>

        {/* Grounded Dynamic 3D Floor Shadow */}
        <motion.div
          animate={{ scaleX: [1, 0.78, 1], opacity: [0.22, 0.12, 0.22] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-3 w-36 h-6 rounded-full bg-[#0A0A0B] blur-lg"
        />
      </motion.div>
    </div>
  );
};
