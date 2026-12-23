import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { MyWalletData, PayoutAccount } from '../lib/types';
import { formatIDR } from '../lib/format';
import { BankProviderLogo, findPaymentProvider } from '../lib/paymentProviders';

interface WalletDetailModalProps {
  open: boolean;
  wallet: MyWalletData | null;
  loading: boolean;
  hideBalance: boolean;
  payoutAccount?: PayoutAccount | null;
  onEditPayoutAccount?: () => void;
  onToggleHide: () => void;
  onRefresh: () => void;
  onOpenFinanceTab?: () => void;
  onClose: () => void;
}

export const WalletDetailModal: React.FC<WalletDetailModalProps> = ({
  open,
  wallet,
  loading,
  hideBalance,
  payoutAccount,
  onEditPayoutAccount,
  onToggleHide,
  onRefresh,
  onOpenFinanceTab,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<'entries' | 'payouts'>('entries');
  const payoutProvider = findPaymentProvider(payoutAccount?.provider_code);

  const fmt = (n: number) => (hideBalance ? 'Rp •••••••' : formatIDR(n));
  const paidPct =
    wallet && wallet.total_earned > 0
      ? Math.min(100, Math.round((wallet.total_paid / wallet.total_earned) * 100))
      : 0;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#111318]/65"
          />

          <motion.div
            initial={{ opacity: 0, y: 70, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 70, scale: 0.96 }}
            transition={{ type: 'spring', damping: 28, stiffness: 330 }}
            className="relative z-10 w-full sm:max-w-xl max-h-[92dvh] bg-[#F4F7FA] rounded-t-[32px] sm:rounded-[32px] shadow-2xl overflow-hidden flex flex-col"
          >
            {/* Top Ocean/Jet Hero Balance Header */}
            <div className="bg-ocean-hero text-white p-5 sm:p-6 shrink-0 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center shadow-sm">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-[10px] font-label font-extrabold text-[#E4FF54] block leading-none">
                      DOMPET &amp; RINCIAN SALDO
                    </span>
                    <h3 className="text-base font-display font-black uppercase text-white mt-0.5">
                      {wallet?.role_label || 'Saldo Akun ANARA'}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleHide}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                    title={hideBalance ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                  >
                    {hideBalance ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                    title="Segarkan saldo"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition"
                    aria-label="Tutup"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {wallet ? (
                <div className="space-y-3">
                  <div>
                    <div className="text-[11px] text-white/80 font-semibold">{wallet.balance_label}</div>
                    <div className="text-3xl sm:text-4xl font-display font-black tracking-tight text-[#E4FF54] mt-0.5">
                      {fmt(wallet.available_balance)}
                    </div>
                  </div>

                  {/* Payout Completion Progress Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-white/85 font-semibold">
                      <span>Tercairkan {paidPct}% dari total hak</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-[#E4FF54]" /> Cair Tgl 5 ({wallet.next_payday})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#E4FF54] transition-all duration-500"
                        style={{ width: `${paidPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-20 rounded-2xl bg-white/10 animate-pulse" />
              )}
            </div>

            {/* Scrollable Detail Content */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 pb-safe space-y-4">
              {wallet && (
                <>
                  {/* Rekening Pencairan Bank / E-Wallet Card */}
                  {onEditPayoutAccount && (
                    <div className="bg-white rounded-[22px] p-3.5 border border-slate-200/80 flex items-center justify-between gap-3 shadow-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        {payoutProvider ? (
                          <BankProviderLogo provider={payoutProvider} size="sm" />
                        ) : (
                          <span className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                            <CreditCard className="w-4 h-4" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B]">
                            Rekening Pencairan Anda
                          </div>
                          {payoutAccount ? (
                            <>
                              <div className="text-xs font-bold text-[#111318] truncate">
                                {payoutAccount.provider_name} · <span className="font-mono">{payoutAccount.account_number}</span>
                              </div>
                              <div className="text-[10px] text-[#64748B] truncate">
                                a.n. {payoutAccount.account_holder}
                              </div>
                            </>
                          ) : (
                            <div className="text-xs font-bold text-amber-700">
                              Belum diatur — Wajib diisi agar pencairan lancar
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onEditPayoutAccount();
                        }}
                        className="shrink-0 px-3 py-1.5 rounded-xl bg-[#111318] text-[#E4FF54] text-[11px] font-extrabold inline-flex items-center gap-1 hover:bg-black transition"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>{payoutAccount ? 'Ubah' : 'Isi Sekarang'}</span>
                      </button>
                    </div>
                  )}

                  {/* 3 Pastel Summary Tiles */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl bg-emerald-50 border border-emerald-100 p-3 text-center">
                      <div className="text-[10px] font-bold text-emerald-700">Total Hak</div>
                      <div className="text-xs sm:text-sm font-display font-black text-[#111318] mt-1">
                        {fmt(wallet.total_earned)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-blue-50 border border-blue-100 p-3 text-center">
                      <div className="text-[10px] font-bold text-blue-700">Sudah Cair</div>
                      <div className="text-xs sm:text-sm font-display font-black text-[#111318] mt-1">
                        {fmt(wallet.total_paid)}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-amber-50 border border-amber-100 p-3 text-center">
                      <div className="text-[10px] font-bold text-amber-700">Belum Cair</div>
                      <div className="text-xs sm:text-sm font-display font-black text-[#111318] mt-1">
                        {fmt(wallet.available_balance)}
                      </div>
                    </div>
                  </div>

                  {/* Role-Specific Smart Card: ADMIN MEDSOS */}
                  {wallet.salary_meta && (
                    <div className="bg-white rounded-[24px] p-4 border border-slate-200/80 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-display font-black uppercase text-[#111318] flex items-center gap-1.5">
                          <Sparkles className="w-4 h-4 text-[#7C3AED]" /> Skema Gaji &amp; Bonus Admin Medsos
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                            wallet.salary_meta.current_month_remaining === 0
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-[#E4FF54] text-[#111318]'
                          }`}
                        >
                          {wallet.salary_meta.current_month_remaining === 0 ? 'Bulan Ini Lunas ✓' : 'Siap Cair Tgl 5'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-2xl bg-[#F4F7FA]">
                          <div className="text-[10px] text-[#64748B] font-semibold">Gaji Tetap / Bulan</div>
                          <div className="font-display font-black text-[#111318] text-sm mt-0.5">
                            {fmt(wallet.salary_meta.monthly_salary)}
                          </div>
                          <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                            Tetap dibayar walau 0 order
                          </div>
                        </div>
                        <div className="p-3 rounded-2xl bg-[#F4F7FA]">
                          <div className="text-[10px] text-[#64748B] font-semibold">
                            Estimasi Bonus Akhir Tahun ({wallet.salary_meta.bonus_pct}%)
                          </div>
                          <div className="font-display font-black text-[#7C3AED] text-sm mt-0.5">
                            {fmt(wallet.salary_meta.bonus_estimate)}
                          </div>
                          <div className="text-[10px] text-[#64748B] mt-0.5">Bila target omzet tercapai</div>
                        </div>
                      </div>

                      {/* Progress toward Max UMR Sintang */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold text-[#64748B]">
                          <span>Progres Tangga Gaji Menuju UMR Sintang</span>
                          <span className="text-[#111318]">{fmt(wallet.salary_meta.max_umr)}/bln</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-[#F4F7FA] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-aura-gradient"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round((wallet.salary_meta.monthly_salary / wallet.salary_meta.max_umr) * 100)
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Role-Specific Smart Card: OWNER / PARTNER */}
                  {wallet.company_snapshot && (
                    <div className="bg-white rounded-[24px] p-4 border border-slate-200/80 space-y-3 shadow-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-display font-black uppercase text-[#111318] flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-[#0F9D76]" /> Ringkasan Kas Usaha (Fase{' '}
                          {wallet.company_snapshot.active_phase})
                        </span>
                        {onOpenFinanceTab && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenFinanceTab();
                            }}
                            className="text-[11px] font-extrabold text-[#2563EB] hover:underline"
                          >
                            Buka Keuangan →
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="p-2.5 rounded-2xl bg-[#F4F7FA]">
                          <div className="text-[10px] text-[#64748B] font-semibold">Kas Usaha</div>
                          <div className="font-display font-black text-[#111318] mt-0.5">
                            {fmt(wallet.company_snapshot.cash_balance)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#F4F7FA]">
                          <div className="text-[10px] text-[#64748B] font-semibold">Dana Darurat</div>
                          <div className="font-display font-black text-[#7C3AED] mt-0.5">
                            {fmt(wallet.company_snapshot.emergency_fund)}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-2xl bg-[#F4F7FA]">
                          <div className="text-[10px] text-[#64748B] font-semibold">Omzet Bln Ini</div>
                          <div className="font-display font-black text-[#0F9D76] mt-0.5">
                            {fmt(wallet.company_snapshot.monthly_revenue)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Interactive 2-Tab Breakdown Switcher */}
                  <div className="flex items-center gap-1.5 bg-white p-1.5 rounded-full border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => setSubTab('entries')}
                      className={`flex-1 py-2.5 px-3 rounded-full text-xs font-extrabold transition ${
                        subTab === 'entries' ? 'bg-[#111318] text-[#E4FF54]' : 'text-[#64748B]'
                      }`}
                    >
                      Rincian Sumber Hak ({wallet.entries.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('payouts')}
                      className={`flex-1 py-2.5 px-3 rounded-full text-xs font-extrabold transition ${
                        subTab === 'payouts' ? 'bg-[#111318] text-[#E4FF54]' : 'text-[#64748B]'
                      }`}
                    >
                      Riwayat Pencairan ({wallet.payouts.length})
                    </button>
                  </div>

                  {/* List Content */}
                  {subTab === 'entries' ? (
                    <div className="space-y-2">
                      {wallet.entries.length === 0 ? (
                        <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#64748B] border border-slate-200/70">
                          Belum ada rincian hak tercatat. Saldo akan otomatis bertambah setelah order lunas / masuk periode berjalan.
                        </div>
                      ) : (
                        wallet.entries.map((item) => (
                          <div
                            key={item.id}
                            className="bg-white rounded-2xl p-3.5 border border-slate-200/70 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-full bg-emerald-50 text-[#0F9D76] flex items-center justify-center shrink-0">
                                <ArrowDownLeft className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111318] truncate">{item.title}</div>
                                <div className="text-[11px] text-[#64748B] truncate">{item.subtitle}</div>
                                <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-[#94A3B8]">
                                  <span>{item.date}</span>
                                  <span>·</span>
                                  <span className="font-bold text-[#0F9D76]">{item.tag}</span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs sm:text-sm font-display font-black text-[#0F9D76]">
                                +{fmt(item.amount)}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {wallet.payouts.length === 0 ? (
                        <div className="bg-white rounded-2xl p-6 text-center text-xs text-[#64748B] border border-slate-200/70">
                          Belum ada riwayat pencairan tercatat. Setiap pembayaran gaji/bagi hasil dari Keuangan akan langsung muncul di sini.
                        </div>
                      ) : (
                        wallet.payouts.map((po) => (
                          <div
                            key={po.id}
                            className="bg-white rounded-2xl p-3.5 border border-slate-200/70 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-full bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                                <ArrowUpRight className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111318] truncate">{po.title}</div>
                                <div className="text-[11px] text-[#64748B] truncate">
                                  {po.code} · {po.method}
                                </div>
                                <div className="text-[10px] text-[#94A3B8] mt-0.5 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-[#0F9D76]" />
                                  <span>Diterima {po.date}</span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xs sm:text-sm font-display font-black text-[#111318]">
                                {fmt(po.amount)}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  <div className="p-3 rounded-2xl bg-white border border-slate-200/70 flex items-center gap-2 text-[11px] text-[#64748B]">
                    <ShieldCheck className="w-4 h-4 text-[#0F9D76] shrink-0" />
                    <span>
                      Data saldo terhitung otomatis &amp; real-time dari sistem ANARA. Pencairan dilakukan setiap{' '}
                      <strong className="text-[#111318]">tanggal 5</strong> melalui Manager Keuangan.
                    </span>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
