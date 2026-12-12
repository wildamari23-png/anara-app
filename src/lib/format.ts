import { OrderStatus, UnitType } from './types';

export const OFFICIAL_WA_DISPLAY = '0858-1169-9699';
export const OFFICIAL_WA_RAW = '085811699699';
export const OFFICIAL_WA_URL = 'https://wa.me/6285811699699';
export const OFFICIAL_QRIS_IMAGE = './qris-anara.jpg';
export const OFFICIAL_QRIS_NMID = 'ID1025433565310';
export const OFFICIAL_QRIS_MERCHANT = 'Anara studio';
export const OFFICIAL_ADDRESS = 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat';

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatPriceRange(type: 'fixed' | 'range', min: number, max: number): string {
  if (type === 'fixed' || min === max) return formatIDR(min);
  return `${formatIDR(min)} – ${formatIDR(max)}`;
}

export function buildWhatsAppLink(message: string): string {
  return `${OFFICIAL_WA_URL}?text=${encodeURIComponent(message)}`;
}

export const UNIT_META: Record<
  UnitType | 'multi',
  {
    name: string;
    short: string;
    color: string;
    bgSoft: string;
    borderSoft: string;
    textAccent: string;
    lockup: string;
    description: string;
    defaultOwner: string;
  }
> = {
  studio: {
    name: 'ANARA Studio',
    short: 'Studio',
    color: '#7C3AED',
    bgSoft: 'bg-[#7C3AED]/10',
    borderSoft: 'border-[#7C3AED]/25',
    textAccent: 'text-[#7C3AED]',
    lockup: './logo/lockup-studio-warna.svg',
    description: 'Video, audio, video AI, dan undangan pernikahan digital.',
    defaultOwner: 'M. Wilda Alfiansyah, A.Md.Kes.',
  },
  edukasi: {
    name: 'ANARA Edukasi',
    short: 'Edukasi',
    color: '#0F9D76',
    bgSoft: 'bg-[#0F9D76]/10',
    borderSoft: 'border-[#0F9D76]/25',
    textAccent: 'text-[#0F9D76]',
    lockup: './logo/lockup-edukasi-warna.svg',
    description: 'Pendampingan tesis, skripsi, KTI, dan tugas kuliah (Reguler & RPL).',
    defaultOwner: 'M. Fadilah Alkadri',
  },
  tech: {
    name: 'ANARA Tech',
    short: 'Tech',
    color: '#1FA2FF',
    bgSoft: 'bg-[#1FA2FF]/10',
    borderSoft: 'border-[#1FA2FF]/25',
    textAccent: 'text-[#1FA2FF]',
    lockup: './logo/lockup-tech-warna.svg',
    description: 'Web profil, aplikasi kerja, aplikasi Android/iOS, dan flipbook.',
    defaultOwner: 'M. Wilda Alfiansyah, A.Md.Kes.',
  },
  multi: {
    name: 'ANARA Lintas Unit',
    short: 'Multi-Unit',
    color: '#7C3AED',
    bgSoft: 'bg-[#7C3AED]/10',
    borderSoft: 'border-[#7C3AED]/25',
    textAccent: 'text-[#7C3AED]',
    lockup: './logo/wordmark-hitam.svg',
    description: 'Pesanan gabungan beberapa unit ANARA dalam satu checkout.',
    defaultOwner: 'M. Wilda Alfiansyah, A.Md.Kes.',
  },
};

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; short: string; step: number; badgeClass: string; dotColor: string }
> = {
  masuk_brief: {
    label: 'Masuk & Brief',
    short: 'Brief',
    step: 1,
    badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    dotColor: '#737373',
  },
  penawaran_kontrak: {
    label: 'Negosiasi & Penawaran',
    short: 'Negosiasi',
    step: 2,
    badgeClass: 'bg-[#7C3AED]/10 text-[#7C3AED] border-[#7C3AED]/25',
    dotColor: '#7C3AED',
  },
  menunggu_dp: {
    label: 'Menunggu DP',
    short: 'Menunggu DP',
    step: 3,
    badgeClass: 'bg-[#C6A15B]/15 text-[#9A7836] border-[#C6A15B]/35',
    dotColor: '#C6A15B',
  },
  pengerjaan: {
    label: 'Pengerjaan',
    short: 'Dikerjakan',
    step: 4,
    badgeClass: 'bg-[#1FA2FF]/12 text-[#0077CC] border-[#1FA2FF]/30',
    dotColor: '#1FA2FF',
  },
  revisi: {
    label: 'Revisi (Maks 2x)',
    short: 'Revisi',
    step: 5,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotColor: '#D97706',
  },
  menunggu_pelunasan: {
    label: 'Menunggu Pelunasan',
    short: 'Pelunasan',
    step: 6,
    badgeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    dotColor: '#EA580C',
  },
  serah_terima: {
    label: 'Serah Terima',
    short: 'Serah Terima',
    step: 7,
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    dotColor: '#0D9488',
  },
  selesai: {
    label: 'Selesai',
    short: 'Selesai',
    step: 8,
    badgeClass: 'bg-[#0F9D76]/12 text-[#0F9D76] border-[#0F9D76]/30',
    dotColor: '#0F9D76',
  },
  ditahan: {
    label: 'Dihentikan Sementara',
    short: 'Ditahan',
    step: 6,
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    dotColor: '#E11D48',
  },
  dibatalkan: {
    label: 'Dibatalkan',
    short: 'Batal',
    step: 0,
    badgeClass: 'bg-zinc-200 text-zinc-600 border-zinc-300',
    dotColor: '#52525B',
  },
};

export const KANBAN_STAGES: OrderStatus[] = [
  'masuk_brief',
  'penawaran_kontrak',
  'menunggu_dp',
  'pengerjaan',
  'revisi',
  'menunggu_pelunasan',
  'serah_terima',
  'selesai',
];

export const CLIENT_FLOW_10_STEPS = [
  { num: '01', title: 'Katalog', desc: 'Pilih satu dari tiga unit resmi ANARA dengan harga transparan.' },
  { num: '02', title: 'Brief', desc: 'Isi nama, WhatsApp, kebutuhan, tenggat, dan jalur Reguler/RPL bila Edukasi.' },
  { num: '03', title: 'Penawaran', desc: 'Sistem merangkum harga. Nilai akhir dikunci pada penawaran tertulis (7 hari, SOP-001).' },
  { num: '04', title: 'Kontrak', desc: 'Templat resmi bernomor terisi otomatis dan disetujui secara digital.' },
  { num: '05', title: 'Tagihan DP', desc: 'Standar 50% atau 30/70 sesuai SOP-002. Pengerjaan belum dimulai.' },
  { num: '06', title: 'Pembayaran DP', desc: 'Transfer ke rekening usaha, dikonfirmasi Manager Keuangan. Kerja dimulai.' },
  { num: '07', title: 'Pengerjaan', desc: 'Satu penanggung jawab dengan checklist SOP unit (003, 004, atau 005).' },
  { num: '08', title: 'Revisi', desc: 'Dua putaran termasuk lingkup. Masukan dalam 5 hari kerja (SOP-006).' },
  { num: '09', title: 'Pelunasan', desc: 'Sisa dibayar sebelum file akhir. Lewat 7 hari, kerja dihentikan sementara.' },
  { num: '10', title: 'Serah Terima', desc: 'File akhir tanpa watermark terbuka. Bagi hasil tercatat otomatis (SOP-007 & 008).' },
];

export const PHASE_CONFIG = {
  1: { label: 'Fase 1 · Jan–Apr', ratios: '40 / 30 / 15 / 15', worker: 40, cash: 30, ops: 15, profit: 15, honor: 300000 },
  2: { label: 'Fase 2 · Mei–Sep', ratios: '45 / 15 / 15 / 25', worker: 45, cash: 15, ops: 15, profit: 25, honor: 500000 },
  3: { label: 'Fase 3 · Okt–Des dst.', ratios: '50 / 10 / 15 / 25', worker: 50, cash: 10, ops: 15, profit: 25, honor: 750000 },
} as const;
