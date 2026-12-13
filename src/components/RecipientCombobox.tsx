import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Plus, Search, Sparkles } from 'lucide-react';
import { formatIDR } from '../lib/format';

export interface RecipientOption {
  id: string;
  name: string;
  roleLabel: string;
  accentColor: string;
  earnedTotal: number;
  paidTotal: number;
  unpaidAmount: number;
  categoryHint?: string;
}

interface RecipientComboboxProps {
  value: string;
  options: RecipientOption[];
  onSelect: (opt: RecipientOption) => void;
  onChangeCustom: (name: string) => void;
  placeholder?: string;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const RecipientCombobox: React.FC<RecipientComboboxProps> = ({
  value,
  options,
  onSelect,
  onChangeCustom,
  placeholder = 'Pilih penerima atau ketik nama vendor...',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOpt = useMemo(
    () => options.find((o) => o.name.toLowerCase() === (value || '').trim().toLowerCase()),
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.name.toLowerCase().includes(q) || o.roleLabel.toLowerCase().includes(q)
    );
  }, [options, search]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setSearch('');
    }
  }, [open]);

  const trimmedSearch = search.trim();
  const hasExactMatch =
    trimmedSearch.length > 0 &&
    options.some((o) => o.name.toLowerCase() === trimmedSearch.toLowerCase());

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border text-xs transition shadow-2xs ${
          open
            ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/15'
            : 'border-black/10 hover:border-black/25'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {value ? (
            <span
              className="w-6 h-6 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0 shadow-xs"
              style={{ backgroundColor: selectedOpt?.accentColor || '#0A0A0B' }}
            >
              {getInitials(value)}
            </span>
          ) : (
            <span className="w-6 h-6 rounded-lg bg-[#F7F7F5] text-[#737373] flex items-center justify-center shrink-0">
              <Search className="w-3 h-3" />
            </span>
          )}
          <span className="min-w-0 text-left">
            <span className={`block truncate font-semibold ${value ? 'text-[#0A0A0B]' : 'text-[#737373]'}`}>
              {value || placeholder}
            </span>
            {selectedOpt && (
              <span className="block text-[9px] text-[#737373] truncate">
                {selectedOpt.roleLabel}
                {selectedOpt.unpaidAmount > 0
                  ? ` · Sisa ${formatIDR(selectedOpt.unpaidAmount)}`
                  : ' · Lunas ✓'}
              </span>
            )}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#737373] shrink-0 transition-transform duration-200 ${open ? 'rotate-180 text-[#7C3AED]' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 z-50 mt-1.5 min-w-[290px] rounded-2xl bg-white border border-black/10 shadow-2xl overflow-hidden"
          >
            {/* Search Input inside Dropdown */}
            <div className="p-2 border-b border-black/[0.06] bg-[#F7F7F5]">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#737373] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={inputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama tim / ketik vendor baru..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-black/10 text-xs focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
            </div>

            {/* Scrollable Options List */}
            <div className="max-h-64 overflow-y-auto p-1.5 space-y-1">
              {filtered.map((opt) => {
                const isSelected = selectedOpt?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelect(opt);
                      setOpen(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between gap-2.5 transition ${
                      isSelected ? 'bg-[#7C3AED]/10 ring-1 ring-[#7C3AED]/25' : 'hover:bg-[#F7F7F5]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-8 h-8 rounded-xl text-[11px] font-bold text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: opt.accentColor }}
                      >
                        {getInitials(opt.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0A0A0B] truncate flex items-center gap-1">
                          <span>{opt.name}</span>
                          {isSelected && <Check className="w-3 h-3 text-[#7C3AED] shrink-0" />}
                        </div>
                        <div className="text-[10px] text-[#737373] truncate">{opt.roleLabel}</div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {opt.unpaidAmount > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                          {formatIDR(opt.unpaidAmount)}
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full bg-[#0F9D76]/12 text-[#0F9D76] text-[10px] font-bold">
                          Lunas ✓
                        </span>
                      )}
                      {opt.earnedTotal > 0 && (
                        <div className="text-[9px] text-[#737373] mt-0.5">
                          Dibayar {formatIDR(opt.paidTotal)} / {formatIDR(opt.earnedTotal)}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {trimmedSearch && !hasExactMatch && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeCustom(trimmedSearch);
                    setOpen(false);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#0A0A0B] text-white flex items-center gap-2 text-xs font-semibold hover:bg-zinc-800 transition"
                >
                  <Plus className="w-3.5 h-3.5 text-violet-300" />
                  <span>Gunakan penerima: &ldquo;{trimmedSearch}&rdquo;</span>
                </button>
              )}

              {filtered.length === 0 && !trimmedSearch && (
                <div className="p-4 text-center text-[11px] text-[#737373]">
                  Ketik nama penerima / vendor di kolom pencarian di atas.
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
