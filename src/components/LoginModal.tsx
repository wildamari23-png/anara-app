import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Shield, KeyRound, Check } from 'lucide-react';
import { AuthUser } from '../lib/types';
import { api, setAuthToken } from '../lib/api';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

const ROLE_HINTS: Record<string, { badge: string; allow: string; forbid: string }> = {
  owner: {
    badge: 'Pemilik',
    allow: 'Semua modul, harga resmi, skema, setujui settlement tanggal 5, order Studio & Tech.',
    forbid: 'Tidak memegang kas harian / tidak mengonfirmasi bayar.',
  },
  partner: {
    badge: 'Manager Keuangan',
    allow: 'Kas, konfirmasi bayar DP/pelunasan (auto-split), Admin WA, order Edukasi, laporan tanggal 5.',
    forbid: 'Tidak mengubah harga resmi, skema, atau rekening tanpa Pemilik.',
  },
  worker: {
    badge: 'Pekerja Lepas',
    allow: 'Order yang ditugaskan, unggah file, isi checklist SOP.',
    forbid: 'Tidak mengakses kas, harga, atau data klien lain.',
  },
  social_admin: {
    badge: 'Admin Medsos',
    allow: 'Kalender unggahan & bahan yang sudah diizinkan klien.',
    forbid: 'Tidak mengakses kas, harga, rekening, atau naskah Edukasi.',
  },
};

export const LoginModal: React.FC<LoginModalProps> = ({ open, onClose, onSuccess }) => {
  const [profiles, setProfiles] = useState<Array<{ id: string; name: string; role: string; title: string; unit: string }>>([]);
  const [selectedId, setSelectedId] = useState('usr-owner');
  const [pin, setPin] = useState('2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api
      .getAuthProfiles()
      .then((res) => {
        setProfiles(res.profiles);
        if (res.profiles.length && !res.profiles.some((p) => p.id === selectedId)) {
          setSelectedId(res.profiles[0].id);
        }
      })
      .catch(() => {
        setProfiles([
          { id: 'usr-owner', name: 'M. Wilda Alfiansyah, A.Md.Kes.', role: 'owner', title: 'Pemilik · Studio & Tech', unit: 'studio,tech' },
          { id: 'usr-partner', name: 'M. Fadilah Alkadri', role: 'partner', title: 'Mitra Pengelola · Keuangan, WA & Edukasi', unit: 'edukasi' },
          { id: 'usr-worker-1', name: 'Raka Pratama (Contoh)', role: 'worker', title: 'Pekerja Lepas · Studio', unit: 'studio' },
          { id: 'usr-socmed-1', name: 'Nadia Putri (Contoh)', role: 'social_admin', title: 'Admin Media Sosial', unit: 'brand' },
        ]);
      });
  }, [open]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(selectedId, pin);
      setAuthToken(res.token);
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl p-6 pb-safe shadow-2xl border border-black/[0.06]"
          >
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <span className="text-[10px] font-label text-[#C6A15B] flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> HAK AKSES BERBASIS PERAN
                </span>
                <h3 className="text-xl font-bold text-[#0A0A0B] mt-1">Masuk Dasbor Internal ANARA</h3>
              </div>
              <button onClick={onClose} className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2.5">
                {profiles.map((p) => {
                  const selected = selectedId === p.id;
                  const hint = ROLE_HINTS[p.role];
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setSelectedId(p.id)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition ${
                        selected
                          ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-md'
                          : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/[0.06] hover:border-black/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="font-semibold text-sm">{p.name}</div>
                          <div className={`text-[11px] ${selected ? 'text-zinc-300' : 'text-[#737373]'}`}>{p.title}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              selected ? 'bg-aura-gradient text-white' : 'bg-white text-[#0A0A0B] border border-black/10'
                            }`}
                          >
                            {hint?.badge || p.role}
                          </span>
                          {selected && <Check className="w-4 h-4 text-[#1FA2FF]" />}
                        </div>
                      </div>
                      {hint && (
                        <div className={`mt-2 pt-2 border-t text-[10px] leading-relaxed ${selected ? 'border-white/15 text-zinc-300' : 'border-black/[0.06] text-[#737373]'}`}>
                          <span className="text-[#0F9D76] font-semibold">Boleh:</span> {hint.allow}{' '}
                          <span className="text-rose-500 font-semibold">Dilarang:</span> {hint.forbid}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">
                  PIN Akses Internal <span className="font-normal text-[#737373]">(PIN bawaan uji coba: 2026)</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    inputMode="numeric"
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan PIN"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-aura-gradient text-white font-semibold text-sm shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] transition"
              >
                {loading ? 'Memverifikasi Akses...' : 'Masuk ke Dasbor Internal'}
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
