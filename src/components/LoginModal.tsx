import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShieldCheck, Lock, User, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { AuthUser } from '../lib/types';
import { api, setAuthToken } from '../lib/api';

interface LoginModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ open, onClose, onSuccess }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(identifier.trim(), password);
      setAuthToken(res.token);
      setPassword('');
      onSuccess(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Periksa kembali akun dan kata sandi Anda.');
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
            className="absolute inset-0 bg-[#111318]/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 60, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[32px] sm:rounded-[32px] p-6 sm:p-7 pb-safe shadow-2xl border border-slate-200/80"
          >
            {/* Mobile Drag Handle */}
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto mb-5 sm:hidden" />

            <div className="flex items-start justify-between gap-3 mb-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-2xl bg-[#111318] flex items-center justify-center shadow-sm">
                    <img src="./logo/ikon-a-gradien.svg" alt="ANARA" className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-label text-[#111318] bg-[#E4FF54] px-2.5 py-1 rounded-full font-extrabold inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" /> AKSES INTERNAL
                  </span>
                </div>
                <h3 className="text-2xl font-display font-black text-[#111318] uppercase tracking-tight">
                  Masuk Dasbor ANARA
                </h3>
                <p className="text-xs text-[#64748B]">
                  Gunakan username atau email resmi pengelola dan kata sandi akun Anda.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F7FA] hover:bg-slate-200 flex items-center justify-center transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4 text-[#111318]" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#111318] mb-1.5">Username atau Email</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: wilda atau owner@anara.id"
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-[#F4F7FA] border border-slate-200 text-sm font-medium text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#111318] mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#64748B] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-11 pr-12 py-3.5 rounded-2xl bg-[#F4F7FA] border border-slate-200 text-sm font-medium text-[#111318] focus:bg-white focus:border-[#111318] focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-1.5 text-[#64748B] hover:text-[#111318]"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold"
                >
                  {error}
                </motion.div>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-sm uppercase tracking-wide shadow-md shadow-[#E4FF54]/30 disabled:opacity-60 flex items-center justify-center gap-2 transition"
              >
                <span>{loading ? 'Memverifikasi Kredensial...' : 'Masuk Secara Aman'}</span>
                {!loading && <ArrowRight className="w-4 h-4" />}
              </motion.button>

              <p className="text-[11px] text-center text-[#64748B] pt-1">
                Enkripsi PBKDF2-SHA256 · Proteksi penguncian otomatis setelah 5× percobaan gagal.
              </p>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
