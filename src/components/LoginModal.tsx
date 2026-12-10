import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShieldCheck, Lock, User, Eye, EyeOff } from 'lucide-react';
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
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 pb-safe shadow-2xl border border-black/[0.08]"
          >
            <div className="flex items-start justify-between gap-3 mb-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <img src="./logo/ikon-a-gradien.svg" alt="ANARA" className="w-7 h-7" />
                  <span className="text-[10px] font-label text-[#C6A15B] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> AUTENTIKASI INTERNAL
                  </span>
                </div>
                <h3 className="text-xl font-display font-bold text-[#0A0A0B]">Masuk Dasbor ANARA</h3>
                <p className="text-xs text-[#737373]">
                  Gunakan username atau email resmi pengelola dan kata sandi akun Anda.
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">Username atau Email</label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Masukkan username atau email"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0A0A0B] mb-1.5">Kata Sandi</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-11 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 text-sm focus:bg-white focus:border-[#7C3AED] focus:outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#737373] hover:text-[#0A0A0B]"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-aura-gradient text-white font-semibold text-sm shadow-lg shadow-[#7C3AED]/20 hover:opacity-95 active:scale-[0.98] disabled:opacity-60 transition"
              >
                {loading ? 'Memverifikasi Kredensial...' : 'Masuk Secara Aman'}
              </button>

              <p className="text-[11px] text-center text-[#737373] pt-1">
                Sandi terenkripsi PBKDF2-SHA256 · Proteksi penguncian otomatis setelah 5x percobaan gagal.
              </p>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
