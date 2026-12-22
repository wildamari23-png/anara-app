import React from 'react';

export interface PaymentProviderItem {
  code: string;
  name: string;
  shortName: string;
  type: 'bank' | 'ewallet';
  popular?: boolean;
  bg: string;
  accent: string;
  textColor: string;
  cardGradient: string;
  keywords: string[];
  badgeText: string;
}

export const PAYMENT_PROVIDERS: PaymentProviderItem[] = [
  // ===================== BANK (13) =====================
  {
    code: 'bca',
    name: 'Bank Central Asia (BCA)',
    shortName: 'BCA',
    type: 'bank',
    popular: true,
    bg: '#0060AF',
    accent: '#38BDF8',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #003E7E 0%, #0060AF 55%, #0082D6 100%)',
    keywords: ['bca', 'bank central asia', 'blu', '014'],
    badgeText: 'BCA',
  },
  {
    code: 'bri',
    name: 'Bank Rakyat Indonesia (BRI)',
    shortName: 'BRI',
    type: 'bank',
    popular: true,
    bg: '#00529C',
    accent: '#F58220',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #003466 0%, #00529C 60%, #0E74C8 100%)',
    keywords: ['bri', 'brimo', 'rakyat', '002'],
    badgeText: 'BRI',
  },
  {
    code: 'mandiri',
    name: 'Bank Mandiri',
    shortName: 'Mandiri',
    type: 'bank',
    popular: true,
    bg: '#003D79',
    accent: '#FFB700',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #002855 0%, #003D79 58%, #0057A8 100%)',
    keywords: ['mandiri', 'livin', '008'],
    badgeText: 'MDR',
  },
  {
    code: 'bni',
    name: 'Bank Negara Indonesia (BNI)',
    shortName: 'BNI',
    type: 'bank',
    popular: true,
    bg: '#005E6A',
    accent: '#F15A22',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #00424B 0%, #005E6A 58%, #0C7E8C 100%)',
    keywords: ['bni', 'wondr', 'negara', '009'],
    badgeText: 'BNI',
  },
  {
    code: 'bsi',
    name: 'Bank Syariah Indonesia (BSI)',
    shortName: 'BSI',
    type: 'bank',
    popular: true,
    bg: '#00A39D',
    accent: '#F7A823',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #006E6A 0%, #00A39D 60%, #14B8A6 100%)',
    keywords: ['bsi', 'syariah', 'byond', '451'],
    badgeText: 'BSI',
  },
  {
    code: 'seabank',
    name: 'SeaBank Indonesia',
    shortName: 'SeaBank',
    type: 'bank',
    popular: true,
    bg: '#F05A22',
    accent: '#FDE047',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #C2410C 0%, #F05A22 55%, #FB923C 100%)',
    keywords: ['seabank', 'sea', 'shopee', '535'],
    badgeText: 'SEA',
  },
  {
    code: 'jago',
    name: 'Bank Jago',
    shortName: 'Bank Jago',
    type: 'bank',
    bg: '#F5A623',
    accent: '#1E1B4B',
    textColor: '#111318',
    cardGradient: 'linear-gradient(135deg, #D97706 0%, #F5A623 55%, #FBBF24 100%)',
    keywords: ['jago', 'artos', '542'],
    badgeText: 'JAGO',
  },
  {
    code: 'cimb',
    name: 'CIMB Niaga',
    shortName: 'CIMB Niaga',
    type: 'bank',
    bg: '#790008',
    accent: '#EF4444',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #520005 0%, #790008 55%, #B91C1C 100%)',
    keywords: ['cimb', 'niaga', 'octo', '022'],
    badgeText: 'CIMB',
  },
  {
    code: 'permata',
    name: 'Permata Bank',
    shortName: 'Permata',
    type: 'bank',
    bg: '#15803D',
    accent: '#86EFAC',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #14532D 0%, #15803D 55%, #22C55E 100%)',
    keywords: ['permata', '013'],
    badgeText: 'PMT',
  },
  {
    code: 'danamon',
    name: 'Bank Danamon',
    shortName: 'Danamon',
    type: 'bank',
    bg: '#EA580C',
    accent: '#FEF08A',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #9A3412 0%, #EA580C 58%, #F97316 100%)',
    keywords: ['danamon', '011'],
    badgeText: 'BDN',
  },
  {
    code: 'btn',
    name: 'Bank Tabungan Negara (BTN)',
    shortName: 'BTN',
    type: 'bank',
    bg: '#0054A6',
    accent: '#FACC15',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #003A75 0%, #0054A6 60%, #2563EB 100%)',
    keywords: ['btn', 'tabungan', '200'],
    badgeText: 'BTN',
  },
  {
    code: 'ocbc',
    name: 'OCBC Indonesia',
    shortName: 'OCBC',
    type: 'bank',
    bg: '#DC2626',
    accent: '#FCA5A5',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #991B1B 0%, #DC2626 55%, #EF4444 100%)',
    keywords: ['ocbc', 'nisp', '028'],
    badgeText: 'OCBC',
  },
  {
    code: 'jenius',
    name: 'Jenius (SMBC / BTPN)',
    shortName: 'Jenius',
    type: 'bank',
    bg: '#00AEEF',
    accent: '#E0F2FE',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #0369A1 0%, #00AEEF 58%, #38BDF8 100%)',
    keywords: ['jenius', 'btpn', 'smbc', '213'],
    badgeText: 'JNS',
  },

  // ===================== E-WALLET (6) =====================
  {
    code: 'dana',
    name: 'DANA',
    shortName: 'DANA',
    type: 'ewallet',
    popular: true,
    bg: '#118EEA',
    accent: '#BAE6FD',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #075985 0%, #118EEA 55%, #38BDF8 100%)',
    keywords: ['dana', 'ewallet', 'dompet'],
    badgeText: 'DANA',
  },
  {
    code: 'gopay',
    name: 'GoPay',
    shortName: 'GoPay',
    type: 'ewallet',
    popular: true,
    bg: '#00AED6',
    accent: '#67E8F9',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #0E7490 0%, #00AED6 55%, #22D3EE 100%)',
    keywords: ['gopay', 'gojek', 'ewallet'],
    badgeText: 'GO',
  },
  {
    code: 'ovo',
    name: 'OVO',
    shortName: 'OVO',
    type: 'ewallet',
    popular: true,
    bg: '#4C3494',
    accent: '#C4B5FD',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #2E1065 0%, #4C3494 55%, #7C3AED 100%)',
    keywords: ['ovo', 'grab', 'ewallet'],
    badgeText: 'OVO',
  },
  {
    code: 'shopeepay',
    name: 'ShopeePay',
    shortName: 'ShopeePay',
    type: 'ewallet',
    popular: true,
    bg: '#EE4D2D',
    accent: '#FED7AA',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #B91C1C 0%, #EE4D2D 55%, #FB7185 100%)',
    keywords: ['shopeepay', 'spay', 'shopee', 'ewallet'],
    badgeText: 'SPay',
  },
  {
    code: 'linkaja',
    name: 'LinkAja',
    shortName: 'LinkAja',
    type: 'ewallet',
    bg: '#E82529',
    accent: '#FECACA',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #991B1B 0%, #E82529 55%, #F87171 100%)',
    keywords: ['linkaja', 'telkomsel', 'ewallet'],
    badgeText: 'LA',
  },
  {
    code: 'astrapay',
    name: 'AstraPay',
    shortName: 'AstraPay',
    type: 'ewallet',
    bg: '#0066B3',
    accent: '#93C5FD',
    textColor: '#FFFFFF',
    cardGradient: 'linear-gradient(135deg, #1E3A8A 0%, #0066B3 55%, #3B82F6 100%)',
    keywords: ['astrapay', 'astra', 'ewallet'],
    badgeText: 'APay',
  },
];

export function findPaymentProvider(code?: string | null): PaymentProviderItem | undefined {
  if (!code) return undefined;
  const norm = code.trim().toLowerCase();
  return PAYMENT_PROVIDERS.find((p) => p.code === norm);
}

/**
 * Crisp custom vector brand emblem for Indonesian Banks & E-Wallets.
 * Zero external image dependency so it loads instantly offline & online.
 */
export const BankProviderLogo: React.FC<{
  provider: PaymentProviderItem;
  size?: 'sm' | 'md' | 'lg';
}> = ({ provider, size = 'md' }) => {
  const dim =
    size === 'sm' ? 'w-8 h-8 rounded-xl' : size === 'lg' ? 'w-12 h-12 rounded-2xl' : 'w-10 h-10 rounded-xl';

  return (
    <div
      className={`${dim} relative overflow-hidden flex items-center justify-center shrink-0 shadow-xs border border-black/[0.06]`}
      style={{ background: provider.bg, color: provider.textColor }}
    >
      {/* Subtle geometric brand accent */}
      <svg
        viewBox="0 0 48 48"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        {provider.code === 'mandiri' && (
          <path d="M-4 32 Q24 14 52 24 L52 30 Q24 20 -4 38 Z" fill={provider.accent} opacity="0.95" />
        )}
        {provider.code === 'bca' && (
          <>
            <circle cx="40" cy="8" r="14" fill={provider.accent} opacity="0.24" />
            <path d="M6 38 Q24 30 42 38" stroke="#FFFFFF" strokeWidth="2.5" fill="none" opacity="0.45" />
          </>
        )}
        {provider.code === 'bri' && (
          <polygon points="32,0 48,0 48,18" fill={provider.accent} opacity="0.9" />
        )}
        {provider.code === 'bni' && (
          <path d="M0 36 L48 26 L48 48 L0 48 Z" fill={provider.accent} opacity="0.88" />
        )}
        {provider.code === 'bsi' && (
          <path d="M36 6 L38 11 L43 13 L38 15 L36 20 L34 15 L29 13 L34 11 Z" fill={provider.accent} />
        )}
        {provider.code === 'dana' && (
          <path d="M0 34 Q12 28 24 34 T48 34 L48 48 L0 48 Z" fill="#FFFFFF" opacity="0.25" />
        )}
        {provider.code === 'gopay' && (
          <circle cx="38" cy="10" r="9" fill="#FFFFFF" opacity="0.28" />
        )}
        {provider.code === 'ovo' && (
          <circle cx="24" cy="24" r="18" fill="none" stroke={provider.accent} strokeWidth="2.5" opacity="0.4" />
        )}
        {provider.code === 'shopeepay' && (
          <path d="M16 14 C16 8, 32 8, 32 14" fill="none" stroke="#FFFFFF" strokeWidth="2.5" opacity="0.45" />
        )}
        {!['mandiri', 'bca', 'bri', 'bni', 'bsi', 'dana', 'gopay', 'ovo', 'shopeepay'].includes(provider.code) && (
          <circle cx="40" cy="10" r="14" fill={provider.accent} opacity="0.28" />
        )}
      </svg>

      <span
        className={`relative z-10 font-display font-black tracking-tight leading-none select-none ${
          provider.badgeText.length >= 4
            ? size === 'sm'
              ? 'text-[9px]'
              : 'text-[10px]'
            : size === 'sm'
              ? 'text-[10px]'
              : size === 'lg'
                ? 'text-sm'
                : 'text-xs'
        }`}
      >
        {provider.badgeText}
      </span>
    </div>
  );
};
