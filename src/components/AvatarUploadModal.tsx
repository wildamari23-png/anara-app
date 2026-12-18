import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Camera, Check, ImagePlus, Trash2, X } from 'lucide-react';
import { AuthUser } from '../lib/types';
import { api } from '../lib/api';

interface AvatarUploadModalProps {
  open: boolean;
  user: AuthUser;
  initials: string;
  onClose: () => void;
  onUpdated: (updatedUser: AuthUser) => void;
}

/** Auto center-crops and compresses any image into a crisp 256x256 JPEG data URL (~20-35 KB) */
function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Canvas tidak tersedia.'));

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AvatarUploadModal: React.FC<AvatarUploadModalProps> = ({
  open,
  user,
  initials,
  onClose,
  onUpdated,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(user.avatar_url || null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    try {
      const compressed = await compressAvatarImage(file);
      setPreview(compressed);
      setDirty(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateAvatar(preview);
      onUpdated({ ...user, ...(res.user || {}), avatar_url: res.avatar_url });
      setDirty(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan foto profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await api.updateAvatar(null);
      setPreview(null);
      onUpdated({ ...user, ...(res.user || {}), avatar_url: null });
      setDirty(false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setSaving(false);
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
            className="absolute inset-0 bg-[#111318]/60"
          />

          <motion.div
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 60, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-sm bg-white rounded-t-[32px] sm:rounded-[32px] p-6 pb-safe shadow-2xl border border-slate-200/80 space-y-5"
          >
            <div className="w-10 h-1 rounded-full bg-slate-200 mx-auto sm:hidden" />

            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-label font-extrabold text-[#64748B]">PROFIL AKUN</span>
                <h3 className="text-lg font-display font-black uppercase text-[#111318]">Ganti Foto Profil</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-[#F4F7FA] hover:bg-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4 text-[#111318]" />
              </button>
            </div>

            {/* Circular Live Preview */}
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="relative">
                <div className="w-28 h-28 rounded-full overflow-hidden border-4 border-[#E4FF54] shadow-lg bg-ocean-hero flex items-center justify-center">
                  {preview ? (
                    <img src={preview} alt={user.name} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-white font-display font-black text-3xl">{initials}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#111318] text-[#E4FF54] border-2 border-white flex items-center justify-center shadow-md active:scale-90 transition"
                  aria-label="Pilih foto"
                >
                  <Camera className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[#64748B] text-center">
                Foto otomatis dipotong kotak rapi &amp; dikompres ringan agar cepat tampil di HP &amp; desktop.
              </p>
            </div>

            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {error && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-semibold">
                {error}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="w-full py-3.5 px-4 rounded-full bg-[#F4F7FA] hover:bg-slate-200/70 text-[#111318] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
              >
                <ImagePlus className="w-4 h-4 text-[#2563EB]" />
                <span>Pilih Foto dari Galeri / Kamera</span>
              </button>

              {dirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="w-full py-3.5 px-5 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 shadow-md disabled:opacity-60 transition"
                >
                  <Check className="w-4 h-4 stroke-[2.6]" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Foto Profil'}</span>
                </button>
              )}

              {(preview || user.avatar_url) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRemove}
                  className="w-full py-2.5 px-4 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Foto (Pakai Inisial)</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
