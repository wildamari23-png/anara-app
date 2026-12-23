import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { AuthUser, PayoutAccount } from '../lib/types';
import { api } from '../lib/api';
import {
  BankProviderLogo,
  PaymentProviderItem,
  findPaymentProvider,
} from '../lib/paymentProviders';
import { BankWalletDropdown } from './BankWalletDropdown';

interface PayoutAccountModalProps {
  open: boolean;
  mandatory?: boolean;
  user: AuthUser;
  initialAccount: PayoutAccount | null;
  onSaved: (account: PayoutAccount) => void;
  onClose?: () => void;
}

function formatAccountDigits(raw: string, isEwallet: boolean): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return isEwallet ? '08•• •••• ••••' : '•••• •••• •••• ••••';
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export const PayoutAccountModal: React.FC<PayoutAccountModalProps> = ({
  open,
  mandatory = false,
  user,
  initialAccount,
  onSaved,
  onClose,
}) => {
  const [providerCode, setProviderCode] = useState(initialAccount?.provider_code || '');
  const [accountNumber, setAccountNumber] = useState(initialAccount?.account_number || '');
  const [accountHolder, setAccountHolder] = useState(initialAccount?.account_holder || user.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setProviderCode(initialAccount?.provider_code || '');
      setAccountNumber(initialAccount?.account_number || '');
      setAccountHolder(initialAccount?.account_holder || user.name || '');
      setError(null);
    }
  }, [open, initialAccount, user.name]);

  const selectedProvider: PaymentProviderItem | undefined = useMemo(
    () => findPaymentProvider(providerCode),
    [providerCode]
  );

  const isEwallet = selectedProvider?.type === 'ewallet';
  const cleanDigits = accountNumber.replace(/\D/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedProvider) {
      setError('Silakan pilih Bank atau E-Wallet dari daftar terlebih dahulu.');
      return;
    }
    if (cleanDigits.length < 6 || cleanDigits.length > 24) {
      setError(
        isEwallet
          ? 'Nomor HP E-Wallet harus terdiri dari 9–15 digit angka (diawali 08).'
          : 'Nomor rekening bank harus terdiri dari 6–24 digit angka.'
      );
      return;
    }
    if (isEwallet && !cleanDigits.startsWith('08') && !cleanDigits.startsWith('628')) {
      setError('Nomor HP E-Wallet wajib diawali angka 08 atau 628.');
      return;
    }
    const cleanHolder = accountHolder.trim();
    if (cleanHolder.length < 3) {
      setError('Masukkan nama lengkap pemilik rekening / akun E-Wallet.');
      return;
    }

    const payload = {
      method_type: selectedProvider.type,
      provider_code: selectedProvider.code,
      provider_name: selectedProvider.name,
      account_number: cleanDigits,
      account_holder: cleanHolder,
    };

    setSaving(true);
    try {
      let savedAccount: PayoutAccount = {
        ...payload,
        user_id: user.id,
        updated_at: new Date().toISOString(),
      };
      try {
        const res = await api.saveMyPayoutAccount(payload);
        if (res.account) savedAccount = res.account;
      } catch (apiErr) {
        // Fallback to localStorage only if backend endpoint is temporarily unreachable
        if (apiErr instanceof Error && apiErr.message !== 'BACKEND_UNAVAILABLE') {
          throw apiErr;
        }
      }
      try {
        localStorage.setItem(`anara_payout_account_${user.id}`, JSON.stringify(savedAccount));
      } catch {
        // ignore storage restrictions
      }
      onSaved(savedAccount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data rekening.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (!mandatory && !saving) onClose?.();
            }}
            className="absolute inset-0 bg-[#111318]/75 backdrop-blur-sm"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 50, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative z-10 w-full sm:max-w-lg max-h-[94dvh] bg-[#F4F7FA] rounded-t-[32px] sm:rounded-[32px] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="bg-[#111318] text-white px-5 py-4 sm:px-6 sm:py-5 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#E4FF54] text-[#111318] flex items-center justify-center shrink-0 shadow-sm">
                  {isEwallet ? <Wallet className="w-5 h-5" /> : <CreditCard className="w-5 h-5" />}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-label font-extrabold uppercase tracking-wider text-[#E4FF54]">
                      REKENING PENCAIRAN HONOR
                    </span>
                    {mandatory && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[9px] font-black uppercase">
                        <Lock className="w-2.5 h-2.5" /> Wajib Diisi Tim
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-display font-black text-white mt-0.5 leading-snug">
                    {initialAccount ? 'Perbarui Bank / E-Wallet' : 'Lengkapi Bank / E-Wallet Anda'}
                  </h3>
                </div>
              </div>

              {!mandatory && onClose && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 space-y-4">
              {mandatory && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/90 flex items-start gap-2.5 text-xs text-amber-900">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    Halo <strong>{user.name.split(',')[0]}</strong>! Seluruh tim internal ANARA (Pemilik, Keuangan,
                    Admin Medsos &amp; Pekerja) <strong>wajib mengisi rekening Bank atau E-Wallet</strong> agar
                    pencairan gaji, honor &amp; bagi hasil setiap tanggal 5 berjalan otomatis &amp; aman.
                  </p>
                </div>
              )}

              {/* Live Virtual ATM / E-Wallet Preview Card */}
              <div
                className="relative rounded-[24px] p-5 text-white overflow-hidden shadow-lg transition-all duration-300"
                style={{
                  background:
                    selectedProvider?.cardGradient ||
                    'linear-gradient(135deg, #1E293B 0%, #0F172A 60%, #1E1B4B 100%)',
                }}
              >
                <div
                  className="absolute -right-8 -top-8 w-36 h-36 rounded-full opacity-20 pointer-events-none"
                  style={{ background: selectedProvider?.accent || '#E4FF54' }}
                />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {selectedProvider ? (
                      <BankProviderLogo provider={selectedProvider} size="sm" />
                    ) : (
                      <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                        <CreditCard className="w-4 h-4 text-[#E4FF54]" />
                      </div>
                    )}
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                        {selectedProvider
                          ? selectedProvider.type === 'ewallet'
                            ? 'E-WALLET PENCAIRAN'
                            : 'REKENING BANK'
                          : 'PRATINJAU KARTU'}
                      </div>
                      <div className="text-sm font-display font-black text-white leading-tight">
                        {selectedProvider ? selectedProvider.shortName : 'Belum Dipilih'}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/15 text-[10px] font-extrabold backdrop-blur-xs">
                    ANARA PAYOUT
                  </span>
                </div>

                <div className="relative z-10 mt-5">
                  <div className="font-mono text-lg sm:text-xl font-bold tracking-widest text-white">
                    {formatAccountDigits(accountNumber, Boolean(isEwallet))}
                  </div>
                </div>

                <div className="relative z-10 mt-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[9px] uppercase tracking-wider text-white/65 font-bold">
                      ATAS NAMA
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-white uppercase truncate">
                      {accountHolder.trim() || user.name}
                    </div>
                  </div>
                  <div className="text-[10px] font-extrabold text-[#E4FF54] shrink-0">
                    Cair Tgl 5 ✓
                  </div>
                </div>
              </div>

              {/* Field 1: Canggih Bank / E-Wallet Dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#111318] flex items-center justify-between">
                  <span>1. Pilih Bank atau E-Wallet *</span>
                  <span className="text-[10px] font-semibold text-[#64748B]">13 Bank · 6 E-Wallet</span>
                </label>
                <BankWalletDropdown
                  value={providerCode}
                  onChange={(prov) => {
                    setProviderCode(prov.code);
                    setError(null);
                  }}
                />
              </div>

              {/* Field 2: Account / Phone Number */}
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-[#111318] flex items-center justify-between">
                  <span>{isEwallet ? '2. Nomor HP E-Wallet *' : '2. Nomor Rekening Bank *'}</span>
                  {cleanDigits.length > 0 && (
                    <span className="text-[10px] font-bold text-[#0F9D76]">{cleanDigits.length} digit</span>
                  )}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={accountNumber}
                  onChange={(e) => {
                    setAccountNumber(e.target.value.replace(/[^\d\s-]/g, ''));
                    setError(null);
                  }}
                  placeholder={isEwallet ? 'Contoh: 081234567890' : 'Contoh: 1234567890'}
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-slate-200 focus:border-[#111318] focus:outline-none font-mono text-sm font-bold text-[#111318] placeholder:font-sans placeholder:font-medium placeholder:text-[#94A3B8]"
                  required
                />
                <p className="text-[11px] text-[#64748B]">
                  {isEwallet
                    ? 'Pastikan nomor HP sudah terdaftar aktif di akun ' + (selectedProvider?.shortName || 'E-Wallet') + '.'
                    : 'Masukkan angka nomor rekening tanpa huruf agar transfer dari Keuangan tidak gagal.'}
                </p>
              </div>

              {/* Field 3: Account Holder Name */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-[#111318]">
                    3. Nama Pemilik Rekening / Akun *
                  </label>
                  {accountHolder.trim() !== user.name && (
                    <button
                      type="button"
                      onClick={() => setAccountHolder(user.name)}
                      className="text-[10px] font-extrabold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                    >
                      <User className="w-3 h-3" /> Pakai Nama Akun
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={accountHolder}
                  onChange={(e) => {
                    setAccountHolder(e.target.value);
                    setError(null);
                  }}
                  placeholder="Nama lengkap sesuai buku tabungan / e-wallet"
                  className="w-full px-4 py-3 rounded-2xl bg-white border-2 border-slate-200 focus:border-[#111318] focus:outline-none text-sm font-semibold text-[#111318] placeholder:text-[#94A3B8]"
                  required
                />
              </div>

              {error && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs font-semibold text-rose-700">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-white border border-slate-200/80 flex items-center gap-2 text-[11px] text-[#64748B]">
                <ShieldCheck className="w-4 h-4 text-[#0F9D76] shrink-0" />
                <span>
                  Data rekening hanya dapat dilihat oleh Anda, Pemilik &amp; Manager Keuangan untuk pencairan honor.
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3.5 px-5 rounded-2xl bg-[#111318] hover:bg-black text-[#E4FF54] font-display font-black text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.99] transition disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{saving ? 'Menyimpan Rekening...' : 'Simpan Rekening Pencairan'}</span>
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
