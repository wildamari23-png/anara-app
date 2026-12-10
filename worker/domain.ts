// ============================================================
// ANARA Domain Engine — Bagi Hasil, 7 Templat Kontrak, SOP & RBAC
// Sesuai Konsep Web App ANARA v1.1 & Brand Guideline v1.0
// ============================================================

export type UserRole = 'owner' | 'partner' | 'worker' | 'social_admin' | 'client';
export type UnitType = 'studio' | 'edukasi' | 'tech';
export type OrderStatus =
  | 'masuk_brief'
  | 'penawaran_kontrak'
  | 'menunggu_dp'
  | 'pengerjaan'
  | 'revisi'
  | 'menunggu_pelunasan'
  | 'serah_terima'
  | 'selesai'
  | 'ditahan'
  | 'dibatalkan';

export interface PhaseRule {
  phase: 1 | 2 | 3;
  label: string;
  period: string;
  workerPct: number;
  cashPct: number;
  opsPct: number;
  profitPct: number;
  partnerHonor: number;
}

export const PHASE_RULES: Record<1 | 2 | 3, PhaseRule> = {
  1: {
    phase: 1,
    label: 'Fase 1 (40 / 30 / 15 / 15)',
    period: 'Januari–April',
    workerPct: 40,
    cashPct: 30,
    opsPct: 15,
    profitPct: 15,
    partnerHonor: 300000,
  },
  2: {
    phase: 2,
    label: 'Fase 2 (45 / 15 / 15 / 25)',
    period: 'Mei–September',
    workerPct: 45,
    cashPct: 15,
    opsPct: 15,
    profitPct: 25,
    partnerHonor: 500000,
  },
  3: {
    phase: 3,
    label: 'Fase 3 (50 / 10 / 15 / 25)',
    period: 'Oktober–Desember & seterusnya',
    workerPct: 50,
    cashPct: 10,
    opsPct: 15,
    profitPct: 25,
    partnerHonor: 750000,
  },
};

export interface SplitResult {
  phase: 1 | 2 | 3;
  grossAmount: number;
  referralAmount: number;
  netBase: number;
  workerPct: number;
  cashPct: number;
  opsPct: number;
  profitPct: number;
  workerAmount: number;
  cashAmount: number;
  opsAmount: number;
  profitAmount: number;
  ownerProfit60: number;
  partnerProfit40: number;
  emergencyLocked20: number;
}

/**
 * Kalkulator Bagi Hasil Resmi ANARA:
 * - Referral 5% hanya jika perujuk tercatat saat order diterima, dihitung SEBELUM empat pos.
 * - Empat pos: Jasa Pengerja / Kas / Operasional / Laba sesuai fase berjalan.
 * - Laba bersih: 60% Pemilik, 40% Mitra.
 * - Dana darurat: 20% dari alokasi kas, dikunci sampai total dana darurat mencapai Rp5.000.000.
 */
export function calculateFinanceSplit(
  grossAmount: number,
  phaseInput: number,
  hasReferral: boolean,
  currentEmergencyFund = 0
): SplitResult {
  const phase = ([1, 2, 3].includes(phaseInput) ? phaseInput : 1) as 1 | 2 | 3;
  const rule = PHASE_RULES[phase];
  const referralAmount = hasReferral ? Math.round(grossAmount * 0.05) : 0;
  const netBase = Math.max(0, grossAmount - referralAmount);

  const workerAmount = Math.round((netBase * rule.workerPct) / 100);
  const cashAmount = Math.round((netBase * rule.cashPct) / 100);
  const opsAmount = Math.round((netBase * rule.opsPct) / 100);
  const profitAmount = netBase - workerAmount - cashAmount - opsAmount;

  const ownerProfit60 = Math.round(profitAmount * 0.6);
  const partnerProfit40 = profitAmount - ownerProfit60;

  const emergencyCap = 5000000;
  const remainingCap = Math.max(0, emergencyCap - currentEmergencyFund);
  const rawEmergency20 = Math.round(cashAmount * 0.2);
  const emergencyLocked20 = Math.min(rawEmergency20, remainingCap);

  return {
    phase,
    grossAmount,
    referralAmount,
    netBase,
    workerPct: rule.workerPct,
    cashPct: rule.cashPct,
    opsPct: rule.opsPct,
    profitPct: rule.profitPct,
    workerAmount,
    cashAmount,
    opsAmount,
    profitAmount,
    ownerProfit60,
    partnerProfit40,
    emergencyLocked20,
  };
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getDefaultAssignee(unit: UnitType): { id: string; name: string } {
  if (unit === 'edukasi') {
    return { id: 'usr-partner', name: 'M. Fadilah Alkadri' };
  }
  return { id: 'usr-owner', name: 'M. Wilda Alfiansyah, A.Md.Kes.' };
}

export function getSopChecklistForUnit(unit: UnitType): Array<{ code: string; label: string }> {
  const unitSop =
    unit === 'studio'
      ? { code: 'SOP-003', label: 'Produksi ANARA Studio (visual/audio/undangan) di folder usaha & draf ber-watermark' }
      : unit === 'edukasi'
      ? { code: 'SOP-004', label: 'Pendampingan ANARA Edukasi (penyelarasan pedoman kampus, sitasi & privasi mutlak)' }
      : { code: 'SOP-005', label: 'Pengembangan ANARA Tech (staging uji Android/iOS/Desktop & dokumentasi teknis)' };

  return [
    { code: 'SOP-001', label: 'Brief dicatat & nilai penawaran tertulis dikunci (berlaku 7 hari)' },
    { code: 'SOP-002', label: 'Kontrak bernomor disetujui digital & pembayaran DP dikonfirmasi Manager Keuangan' },
    unitSop,
    { code: 'SOP-006', label: 'Draf dikirim & revisi maksimal 2 putaran dalam lingkup (batas masukan 5 hari kerja)' },
    { code: 'SOP-007', label: 'Pelunasan dikonfirmasi, file akhir tanpa watermark dibuka & izin testimoni diminta' },
    { code: 'SOP-008', label: 'Bagi hasil otomatis tercatat & masuk antrean laporan settlement tanggal 5' },
  ];
}

export interface ContractTemplateMeta {
  code: '01' | '02' | '03' | '04' | '05' | '06' | '07';
  name: string;
  prefix: string | null;
  sourceLabel: string;
}

export const CONTRACT_TEMPLATES: ContractTemplateMeta[] = [
  { code: '01', name: 'Perjanjian Kerja Sama Mitra', prefix: 'PKS-ANARA', sourceLabel: 'Data pemilik & mitra, skema fase, rekening usaha' },
  { code: '02', name: 'Kontrak Pekerja dan Admin Medsos', prefix: 'PKP-ANARA', sourceLabel: 'Data pekerja, honor, tugas, tanggal mulai' },
  { code: '03', name: 'Kontrak Layanan Klien Umum', prefix: 'PL-ANARA', sourceLabel: 'Order lintas unit' },
  { code: '04', name: 'Kontrak Klien Studio', prefix: 'PL-STU', sourceLabel: 'Order ANARA Studio' },
  { code: '05', name: 'Kontrak Klien Tech', prefix: 'PL-TECH', sourceLabel: 'Order ANARA Tech, lingkup, domain, kode sumber' },
  { code: '06', name: 'Kontrak Klien Edukasi', prefix: 'PL-EDU', sourceLabel: 'Order ANARA Edukasi, reguler/RPL, kampus, jenis naskah' },
  { code: '07', name: 'Syarat dan Ketentuan (1 Halaman)', prefix: null, sourceLabel: 'Ringkasan resmi WhatsApp & situs' },
];

const valOrMissing = (v: unknown): string => {
  if (v === null || v === undefined) return '[BELUM DIISI]';
  const str = String(v).trim();
  return str.length > 0 ? str : '[BELUM DIISI]';
};

export function buildContractDocument(params: {
  templateCode: '01' | '02' | '03' | '04' | '05' | '06' | '07';
  contractNumber: string;
  bankAccount: string;
  activePhase: number;
  order?: Record<string, unknown> | null;
  worker?: Record<string, unknown> | null;
}): { title: string; body: string; fields: Record<string, string> } {
  const { templateCode, contractNumber, bankAccount, activePhase, order, worker } = params;
  const today = new Date().toISOString().slice(0, 10);
  const phaseRule = PHASE_RULES[(activePhase as 1 | 2 | 3) || 1] || PHASE_RULES[1];

  const clientName = valOrMissing(order?.client_name);
  const clientWa = valOrMissing(order?.client_whatsapp);
  const packageName = valOrMissing(order?.package_name);
  const brief = valOrMissing(order?.brief);
  const deadline = valOrMissing(order?.deadline);
  const finalAmountNum = Number(order?.final_amount || 0);
  const finalAmount = finalAmountNum > 0 ? formatIDR(finalAmountNum) : '[BELUM DIISI]';
  const dpScheme = valOrMissing(order?.dp_scheme || '50/50');
  const dpAmountNum = Number(order?.dp_amount || 0);
  const dpAmount = dpAmountNum > 0 ? formatIDR(dpAmountNum) : '[BELUM DIISI]';
  const remAmountNum = Number(order?.remaining_amount || 0);
  const remAmount = remAmountNum > 0 ? formatIDR(remAmountNum) : '[BELUM DIISI]';
  const maxRevisions = String(order?.max_revisions || 2);

  if (templateCode === '01') {
    const fields = {
      pemilik: 'M. Wilda Alfiansyah, A.Md.Kes.',
      mitra: 'M. Fadilah Alkadri',
      fase_berjalan: phaseRule.label,
      rekening_usaha: valOrMissing(bankAccount),
      tanggal: today,
    };
    return {
      title: 'Perjanjian Kerja Sama Mitra ANARA',
      fields,
      body: `PERJANJIAN KERJA SAMA MITRA PENGELOLA ANARA
Nomor: ${contractNumber}
Tanggal: ${today}

PIHAK PERTAMA (Pemilik): M. Wilda Alfiansyah, A.Md.Kes. — Pemilik, Penanggung Jawab ANARA Studio & ANARA Tech.
PIHAK KEDUA (Mitra Pengelola): M. Fadilah Alkadri — Manager Keuangan, Admin WhatsApp Resmi (0581-1699-699), Penanggung Jawab ANARA Edukasi.
Alamat Usaha: Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat.

PASAL 1 — PEMBAGIAN PERAN & PEMISAHAN KAS
1. Pemilik memegang kendali strategis, harga resmi, skema bagi hasil, persetujuan laporan bulanan, serta pengerjaan Studio & Tech, dan TIDAK memegang kas harian.
2. Mitra Pengelola memegang kas harian, konfirmasi pembayaran DP/pelunasan, Admin WA Resmi, pengerjaan Edukasi, serta penyusunan laporan tanggal 5, dan TIDAK mengubah skema, harga resmi, atau rekening usaha tanpa persetujuan tertulis Pemilik.
3. Rekening Usaha Resmi: ${valOrMissing(bankAccount)}.

PASAL 2 — SKEMA BAGI HASIL & HONOR PERAN
1. Skema aktif saat ini: ${phaseRule.label} (${phaseRule.period}).
   • Fase 1 (Jan–Apr): 40% Pengerja / 30% Kas / 15% Operasional / 15% Laba (Honor Peran Mitra Rp300.000/bln).
   • Fase 2 (Mei–Sep): 45% Pengerja / 15% Kas / 15% Operasional / 25% Laba (Honor Peran Mitra Rp500.000/bln).
   • Fase 3 (Okt–Des dst.): 50% Pengerja / 10% Kas / 15% Operasional / 25% Laba (Honor Peran Mitra Rp750.000/bln).
2. Laba bersih dibagi 60% untuk Pemilik dan 40% untuk Mitra Pengelola.
3. Referral 5% hanya diberikan bila perujuk tercatat saat order diterima, dihitung sebelum empat pos.
4. 20% saldo kas dikunci otomatis sebagai Dana Darurat hingga Rp5.000.000.
5. Settlement & pembayaran laba serta honor dilaksanakan setiap tanggal 5 setelah disetujui Pemilik (SOP-008 & SOP-009).

PASAL 3 — PERSETUJUAN ELEKTRONIK
Persetujuan dapat diberikan dengan tanda yang dapat dikenali, termasuk secara elektronik. Bila diperlukan materai, PDF resmi ini dicetak dan ditandatangani kedua pihak.`,
    };
  }

  if (templateCode === '02') {
    const wName = valOrMissing(worker?.name);
    const wRole = worker?.role_type === 'social_admin' ? 'Admin Media Sosial' : 'Pekerja Lepas / Honorer';
    const wUnit = valOrMissing(worker?.specialty_unit);
    const wHonor = Number(worker?.honor_rate || 0) > 0 ? formatIDR(Number(worker?.honor_rate)) : '[BELUM DIISI]';
    const wStart = valOrMissing(worker?.start_date);
    const fields = {
      nama_pekerja: wName,
      peran: wRole,
      unit: wUnit,
      honor: wHonor,
      tanggal_mulai: wStart,
    };
    return {
      title: `Kontrak ${wRole} — ${wName}`,
      fields,
      body: `KONTRAK KERJA ${wRole.toUpperCase()} ANARA
Nomor: ${contractNumber}
Tanggal: ${today}

Pihak Pertama: ANARA (M. Wilda Alfiansyah, A.Md.Kes.), Jl. AIPDA KS. Tubun, Sintang, Kalimantan Barat.
Pihak Kedua: ${wName} · WhatsApp: ${valOrMissing(worker?.whatsapp)}
Peran / Penugasan: ${wRole} (Unit: ${wUnit})
Tanggal Mulai: ${wStart} · Ketentuan Honor: ${wHonor}

KETENTUAN BAKU ANARA (SOP-011):
1. Pekerja Lepas hanya mengakses order yang ditugaskan, mengunggah file ke folder usaha, dan mengisi checklist SOP. Dilarang mengakses kas, daftar harga internal, atau data klien di luar penugasan.
2. Admin Media Sosial hanya mengelola kalender unggahan dari bahan yang telah mendapat izin tertulis klien. Dilarang memegang kas, menentukan harga, mengakses rekening, atau membuka naskah ANARA Edukasi.
3. Seluruh data klien dan naskah Edukasi bersifat rahasia dan tunduk pada pasal kerahasiaan ANARA.
4. Jejak audit sistem tidak dapat diubah atau dihapus oleh Pekerja maupun Admin Media Sosial.`,
    };
  }

  if (templateCode === '07') {
    const fields = {
      saluran_resmi: 'WhatsApp 0581-1699-699 (wa.me/625811699699)',
      alamat: 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat',
      versi: '1.1',
    };
    return {
      title: 'Syarat dan Ketentuan Resmi ANARA (1 Halaman)',
      fields,
      body: `SYARAT DAN KETENTUAN RESMI LAYANAN ANARA
ANARA — Beyond Value · Studio · Edukasi · Tech
Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat · WhatsApp Resmi: 0581-1699-699

1. PENAWARAN & HARGA (SOP-001): Harga resmi tercantum pada katalog ANARA. Untuk paket kisaran, nilai akhir dikunci dalam penawaran tertulis dan berlaku 7 hari kalender.
2. UANG MUKA & PELUNASAN (SOP-002): Uang muka (DP) standar 50% (atau 30%/70% untuk paket tertentu) wajib ditransfer ke rekening usaha ANARA sebelum pengerjaan dimulai. Pelunasan wajib diselesaikan sebelum penyerahan file akhir tanpa watermark. Bila 7 hari setelah tagihan pelunasan belum lunas, pekerjaan dihentikan sementara.
3. REVISI (SOP-006): Setiap paket mencakup 2 (dua) putaran revisi dalam lingkup awal. Masukan klien disampaikan maksimal dalam 5 hari kerja sejak draf dikirim; jika melewati batas tersebut, draf dianggap disetujui.
4. PEMBATALAN: Pembatalan oleh klien sebelum pengerjaan dimulai dikenakan potongan administrasi 10% dari nilai DP/order.
5. KETENTUAN KHUSUS UNIT:
   • ANARA Studio & Tech: File mentah, kode sumber, atau akses akun hanya diserahkan bila tertulis jelas pada kontrak. ANARA Tech memberikan garansi perbaikan kesalahan teknis (bug) selama 30 hari kalender.
   • ANARA Edukasi: Bersifat pendampingan akademik tanpa jaminan kelulusan. Seluruh naskah dan data mahasiswa bersifat rahasia mutlak, tidak masuk portofolio, dan tidak dipublikasikan.
6. PERSETUJUAN ELEKTRONIK: Persetujuan digital melalui tautan resmi ANARA dan konfirmasi WhatsApp 0581-1699-699 sah dan mengikat para pihak.`,
    };
  }

  const unitExtra =
    templateCode === '04'
      ? `KETENTUAN KHUSUS ANARA STUDIO (SOP-003):
• Draf awal dikirim dengan tanda air (watermark). File akhir bersih tanpa watermark dibuka segera setelah pelunasan dikonfirmasi Manager Keuangan.
• File proyek mentah (raw footage/project file) hanya diserahkan apabila tertulis secara eksplisit pada rincian lingkup di atas.`
      : templateCode === '05'
      ? `KETENTUAN KHUSUS ANARA TECH (SOP-005):
• Domain / Tautan Target: ${valOrMissing(order?.tech_domain)}
• Penyerahan Kode Sumber / Akun: ${order?.include_source_code ? 'TERMASUK sesuai kesepakatan tertulis' : 'TIDAK TERMASUK (kecuali diperjanjikan tertulis terpisah)'}
• Garansi Teknis: ANARA Tech memberikan garansi perbaikan kesalahan teknis (bug) selama 30 (tiga puluh) hari kalender sejak serah terima.`
      : templateCode === '06'
      ? `KETENTUAN KHUSUS ANARA EDUKASI (SOP-004):
• Jalur Mahasiswa: ${order?.edu_track ? String(order.edu_track).toUpperCase() : '[BELUM DIISI]'}
• Institusi / Kampus: ${valOrMissing(order?.edu_campus)}
• Jenis Naskah: ${valOrMissing(order?.edu_doc_type)}
• Sifat Layanan: Layanan merupakan PENDAMPINGAN penyusunan naskah akademik dan TIDAK memberikan jaminan kelulusan.
• Kerahasiaan Mutlak: Naskah dan identitas mahasiswa dirahasiakan penuh, tidak dimasukkan ke portofolio, dan tidak diunggah ke media sosial.`
      : `KETENTUAN LAYANAN LINTAS UNIT ANARA:
• Pengerjaan dikoordinasikan sesuai SOP-ANARA-001 sampai SOP-ANARA-011 dengan satu penanggung jawab utama.
• File mentah, kode sumber, atau akun hanya diserahkan jika tercantum tertulis pada kontrak ini.`;

  const fields: Record<string, string> = {
    nomor_kontrak: contractNumber,
    nama_klien: clientName,
    whatsapp_klien: clientWa,
    paket: packageName,
    tenggat: deadline,
    nilai_akhir: finalAmount,
    skema_dp: dpScheme,
    nominal_dp: dpAmount,
    sisa_pelunasan: remAmount,
    jumlah_revisi: `${maxRevisions} putaran`,
    rekening_usaha: valOrMissing(bankAccount),
  };

  if (templateCode === '05') {
    fields.domain = valOrMissing(order?.tech_domain);
    fields.kode_sumber = order?.include_source_code ? 'Termasuk' : 'Tidak termasuk';
  }
  if (templateCode === '06') {
    fields.jalur_edukasi = order?.edu_track ? String(order.edu_track).toUpperCase() : '[BELUM DIISI]';
    fields.kampus = valOrMissing(order?.edu_campus);
    fields.jenis_naskah = valOrMissing(order?.edu_doc_type);
  }

  return {
    title: `${CONTRACT_TEMPLATES.find((t) => t.code === templateCode)?.name || 'Kontrak Layanan'} — ${clientName}`,
    fields,
    body: `PERJANJIAN LAYANAN RESMI ANARA
Nomor: ${contractNumber}
Tanggal Terbit: ${today}

PIHAK PERTAMA: ANARA (Beyond Value) — Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat · WhatsApp Resmi: 0581-1699-699.
PIHAK KEDUA (KLIEN): ${clientName} · WhatsApp: ${clientWa}.

1. RINCIAN PESANAN & LINGKUP
   • Nomor Order: ${valOrMissing(order?.order_number)}
   • Paket Layanan: ${packageName}
   • Ringkasan Brief: ${brief}
   • Tenggat Target: ${deadline}

2. NILAI PEKERJAAN & KETENTUAN PEMBAYARAN (SOP-002)
   • Nilai Akhir Disepakati: ${finalAmount}
   • Skema Pembayaran: ${dpScheme} — Uang Muka (DP): ${dpAmount} | Pelunasan: ${remAmount}
   • Rekening Usaha Resmi: ${valOrMissing(bankAccount)}
   • Pengerjaan dimulai setelah DP dikonfirmasi Manager Keuangan. File akhir tanpa watermark diserahkan setelah pelunasan lunas. Bila 7 hari setelah tagihan pelunasan belum dibayar, pekerjaan dihentikan sementara.

3. REVISI & PEMBATALAN (SOP-006)
   • Termasuk ${maxRevisions} (dua) putaran revisi dalam lingkup awal. Masukan klien maksimal 5 hari kerja sejak draf dikirim atau draf dianggap diterima.
   • Pembatalan sebelum pengerjaan dimulai dikenakan potongan 10%.

4. ${unitExtra}

5. PERSETUJUAN DIGITAL
Persetujuan diberikan secara elektronik melalui tautan aman ANARA dengan pencantuman nama terang dan kode konfirmasi WhatsApp, lengkap dengan pencatatan waktu, versi dokumen, dan jejak teknis. Apabila para pihak memerlukan materai kertas, PDF resmi ini dapat dicetak dan ditandatangani.`,
  };
}

export function generateId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
  return `${prefix}-${rand}`;
}

export function generateVerifyCode(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(100000 + (bytes[0] % 900000));
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 32);
}
