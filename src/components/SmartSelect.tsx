import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

export interface SmartSelectOption<T extends string = string> {
  value: T;
  label: string;
  sublabel?: string;
  dotColor?: string;
}

interface SmartSelectProps<T extends string = string> {
  value: T;
  options: Array<SmartSelectOption<T>>;
  onChange: (value: T) => void;
  icon?: React.ReactNode;
  placeholder?: string;
  className?: string;
  align?: 'left' | 'right';
}

export function SmartSelect<T extends string = string>({
  value,
  options,
  onChange,
  icon,
  placeholder = 'Pilih...',
  className = '',
  align = 'left',
}: SmartSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value);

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

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white border text-xs font-semibold transition shadow-2xs ${
          open
            ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/15 text-[#0A0A0B]'
            : 'border-black/10 hover:border-black/25 text-[#0A0A0B]'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-[#7C3AED] shrink-0">{icon}</span>}
          {selected?.dotColor && (
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selected.dotColor }} />
          )}
          <span className="truncate">{selected?.label || placeholder}</span>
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
            transition={{ duration: 0.14 }}
            className={`absolute z-40 mt-1.5 min-w-[210px] w-full max-h-64 overflow-y-auto p-1.5 rounded-2xl bg-white border border-black/10 shadow-xl ${
              align === 'right' ? 'right-0' : 'left-0'
            }`}
          >
            {options.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs transition ${
                    isSelected
                      ? 'bg-[#7C3AED]/10 text-[#7C3AED] font-bold'
                      : 'text-[#0A0A0B] hover:bg-[#F7F7F5] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {opt.dotColor && (
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: opt.dotColor }} />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="block text-[10px] font-normal text-[#737373] truncate">{opt.sublabel}</span>
                      )}
                    </span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
