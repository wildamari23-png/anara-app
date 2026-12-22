import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, Check, ChevronDown, Search, Sparkles, Wallet, X } from 'lucide-react';
import {
  BankProviderLogo,
  PAYMENT_PROVIDERS,
  PaymentProviderItem,
  findPaymentProvider,
} from '../lib/paymentProviders';

interface BankWalletDropdownProps {
  value: string; // provider_code
  onChange: (provider: PaymentProviderItem) => void;
  placeholder?: string;
}

export const BankWalletDropdown: React.FC<BankWalletDropdownProps> = ({
  value,
  onChange,
  placeholder = 'Pilih Bank atau E-Wallet tujuan...',
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'bank' | 'ewallet'>('all');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => findPaymentProvider(value), [value]);

  const popularProviders = useMemo(
    () => PAYMENT_PROVIDERS.filter((p) => p.popular && (filterType === 'all' || p.type === filterType)),
    [filterType]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PAYMENT_PROVIDERS.filter((p) => {
      if (filterType !== 'all' && p.type !== filterType) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.shortName.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.keywords.some((k) => k.includes(q))
      );
    });
  }, [query, filterType]);

  const banks = useMemo(() => filtered.filter((p) => p.type === 'bank'), [filtered]);
  const ewallets = useMemo(() => filtered.filter((p) => p.type === 'ewallet'), [filtered]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSelect = (item: PaymentProviderItem) => {
    onChange(item);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full p-3 rounded-2xl border-2 bg-white flex items-center justify-between gap-3 text-left transition-all ${
          open
            ? 'border-[#111318] ring-4 ring-[#111318]/10 shadow-md'
            : 'border-slate-200 hover:border-slate-300 shadow-xs'
        }`}
      >
        {selected ? (
          <div className="flex items-center gap-3 min-w-0">
            <BankProviderLogo provider={selected} size="md" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#111318] truncate">{selected.name}</div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                    selected.type === 'ewallet'
                      ? 'bg-sky-100 text-sky-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {selected.type === 'ewallet' ? 'E-Wallet' : 'Transfer Bank'}
                </span>
                <span className="text-[10px] text-[#64748B] font-semibold">Klik untuk ganti</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F4F7FA] border border-slate-200 flex items-center justify-center text-[#64748B] shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#64748B] truncate">{placeholder}</div>
              <div className="text-[11px] text-[#94A3B8]">BCA, BRI, Mandiri, DANA, GoPay, OVO, dll.</div>
            </div>
          </div>
        )}
        <ChevronDown
          className={`w-5 h-5 text-[#64748B] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-[#111318]' : ''
          }`}
        />
      </button>

      {/* Dropdown Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute left-0 right-0 mt-2 z-50 bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden"
          >
            {/* Search + Category Tabs */}
            <div className="p-3 bg-[#F8FAFC] border-b border-slate-200/80 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama bank atau e-wallet (mis. BCA, DANA, Jago)..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#111318] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#111318]"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-100 text-[#64748B] flex items-center justify-center hover:bg-slate-200"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Segmented Filter Pills */}
              <div className="grid grid-cols-3 gap-1 bg-slate-200/70 p-1 rounded-xl">
                {[
                  { id: 'all' as const, label: 'Semua (19)', icon: Sparkles },
                  { id: 'bank' as const, label: 'Bank (13)', icon: Building2 },
                  { id: 'ewallet' as const, label: 'E-Wallet (6)', icon: Wallet },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = filterType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFilterType(t.id)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition ${
                        active ? 'bg-[#111318] text-[#E4FF54] shadow-xs' : 'text-[#64748B] hover:text-[#111318]'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick-Pick Popular Chips (when not searching) */}
              {!query && popularProviders.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                  <span className="text-[10px] font-extrabold text-[#94A3B8] uppercase shrink-0 mr-0.5">
                    Populer:
                  </span>
                  {popularProviders.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => handleSelect(p)}
                      className={`shrink-0 pl-1.5 pr-2.5 py-1 rounded-full border text-[11px] font-bold flex items-center gap-1.5 transition ${
                        value === p.code
                          ? 'bg-[#111318] text-[#E4FF54] border-[#111318]'
                          : 'bg-white text-[#111318] border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full text-[8px] font-black flex items-center justify-center"
                        style={{ background: p.bg, color: p.textColor }}
                      >
                        {p.shortName.slice(0, 1)}
                      </span>
                      <span>{p.shortName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable Branded Option List */}
            <div className="max-h-64 overflow-y-auto p-2 space-y-3">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#64748B]">
                  Tidak ditemukan bank/e-wallet dengan kata kunci <strong>"{query}"</strong>.
                </div>
              ) : (
                <>
                  {banks.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
                        <Building2 className="w-3 h-3" /> Transfer Bank Indonesia
                      </div>
                      {banks.map((item) => {
                        const isSel = item.code === value;
                        return (
                          <button
                            key={item.code}
                            type="button"
                            onClick={() => handleSelect(item)}
                            className={`w-full p-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                              isSel
                                ? 'bg-emerald-50 border border-emerald-200'
                                : 'hover:bg-[#F4F7FA] border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <BankProviderLogo provider={item} size="sm" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111318] truncate">{item.name}</div>
                                <div className="text-[10px] text-[#64748B] font-semibold">Transfer Bank</div>
                              </div>
                            </div>
                            {isSel && (
                              <span className="w-6 h-6 rounded-full bg-[#0F9D76] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {ewallets.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
                        <Wallet className="w-3 h-3" /> Dompet Digital (E-Wallet)
                      </div>
                      {ewallets.map((item) => {
                        const isSel = item.code === value;
                        return (
                          <button
                            key={item.code}
                            type="button"
                            onClick={() => handleSelect(item)}
                            className={`w-full p-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition ${
                              isSel
                                ? 'bg-sky-50 border border-sky-200'
                                : 'hover:bg-[#F4F7FA] border border-transparent'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <BankProviderLogo provider={item} size="sm" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#111318] truncate">{item.name}</div>
                                <div className="text-[10px] text-[#0284C7] font-semibold">E-Wallet Instan</div>
                              </div>
                            </div>
                            {isSel && (
                              <span className="w-6 h-6 rounded-full bg-[#0284C7] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
