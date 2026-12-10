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
      pihak_pertama: 'M. Wilda Alfiansyah, A.Md.Kes. (Pemilik)',
      pihak_kedua: 'M. Fadilah Alkadri (Mitra Pengelola)',
      fase_berjalan: phaseRule.label,
      rekening_usaha: valOrMissing(bankAccount),
      honor_mitra: formatIDR(phaseRule.partnerHonor) + ' / bulan',
      tanggal: today,
    };
    return {
      title: 'Perjanjian Kerja Sama Mitra Pengelola ANARA',
      fields,
      body: `## PASAL 1 — PEMBAGIAN PERAN & PEMISAHAN KAS
- **Pihak Pertama (Pemilik):** **M. Wilda Alfiansyah, A.Md.Kes.** memegang kendali strategis, daftar harga resmi, skema bagi hasil, persetujuan laporan tanggal 5, serta pengerjaan unit **ANARA Studio** dan **ANARA Tech**. **Pemilik TIDAK memegang kas harian.**
- **Pihak Kedua (Mitra Pengelola):** **M. Fadilah Alkadri** menjabat sebagai **Manager Keuangan**, **Admin WhatsApp Resmi (0858-1169-9699)**, penanggung jawab **ANARA Edukasi**, serta penyusun laporan bulanan. **Mitra TIDAK mengubah harga resmi, skema bagi hasil, atau rekening usaha tanpa persetujuan tertulis Pemilik.**
- **Rekening Usaha Resmi:** **${valOrMissing(bankAccount)}**.

## PASAL 2 — SKEMA BAGI HASIL OTOMATIS PER FASE
Setiap order yang **telah lunas** dibagi otomatis ke dalam empat pos sesuai fase berjalan (**aktif saat ini: ${phaseRule.label}**):
- **Fase 1 (Januari–April):** **40%** Jasa Pengerja · **30%** Kas Usaha · **15%** Operasional · **15%** Laba Bersih (Honor Peran Mitra **Rp300.000/bulan**).
- **Fase 2 (Mei–September):** **45%** Jasa Pengerja · **15%** Kas Usaha · **15%** Operasional · **25%** Laba Bersih (Honor Peran Mitra **Rp500.000/bulan**).
- **Fase 3 (Oktober–Desember & seterusnya):** **50%** Jasa Pengerja · **10%** Kas Usaha · **15%** Operasional · **25%** Laba Bersih (Honor Peran Mitra **Rp750.000/bulan**).

## PASAL 3 — LABA BERSIH, REFERRAL, DANA DARURAT & SETTLEMENT
- **Pembagian Laba Bersih:** **60% untuk Pemilik** dan **40% untuk Mitra Pengelola**. Jasa pengerja diberikan penuh kepada pihak yang mengerjakan order.
- **Komisi Referral 5%:** Hanya diberikan apabila nama perujuk **tercatat saat order pertama diterima**, dan dipotong **sebelum** pembagian empat pos.
- **Kunci Dana Darurat:** **20% dari saldo kas** dikunci otomatis sebagai Dana Darurat sampai mencapai plafon **Rp5.000.000**. Belanja tools berbayar di atas kuota hanya dilakukan jika saldo kas melebihi **Rp2.000.000**.
- **Settlement Tanggal 5 (SOP-008 & SOP-009):** Laporan tertulis disusun Manager Keuangan dan pembayaran laba serta honor peran dilakukan setiap **tanggal 5** setelah **disetujui oleh Pemilik**.

## PASAL 4 — PERSETUJUAN ELEKTRONIK
Persetujuan atas perjanjian ini dapat diberikan dengan tanda yang dapat dikenali, termasuk **secara elektronik** melalui sistem resmi ANARA. Apabila dibutuhkan materai pada naskah kertas, berkas PDF ini dicetak dan ditandatangani kedua belah pihak.`,
    };
  }

  if (templateCode === '02') {
    const wName = valOrMissing(worker?.name);
    const wRole = worker?.role_type === 'social_admin' ? 'Admin Media Sosial' : 'Pekerja Lepas / Honorer';
    const wUnit = valOrMissing(worker?.specialty_unit);
    const wHonor = Number(worker?.honor_rate || 0) > 0 ? formatIDR(Number(worker?.honor_rate)) : '[BELUM DIISI]';
    const wStart = valOrMissing(worker?.start_date);
    const fields = {
      pihak_pertama: 'ANARA (M. Wilda Alfiansyah, A.Md.Kes.)',
      pihak_kedua: wName,
      peran: wRole,
      unit: wUnit,
      honor: wHonor,
      tanggal_mulai: wStart,
    };
    return {
      title: `Perjanjian Kerja ${wRole} — ${wName}`,
      fields,
      body: `## PASAL 1 — PENUGASAN & HONOR
- **Pihak Kedua (${wName})** bertugas sebagai **${wRole}** pada unit **${wUnit}** mulai tanggal **${wStart}**.
- **Nilai Honor / Imbalan:** **${wHonor}** sesuai rincian tugas yang disepakati bersama ANARA (WhatsApp Pihak Kedua: **${valOrMissing(worker?.whatsapp)}**).

## PASAL 2 — BATAS HAK AKSES & TANGGUNG JAWAB (SOP-011)
- **Untuk Pekerja Lepas / Honorer:** Hanya mengerjakan order yang ditugaskan, mengunggah draf & file ke folder usaha resmi, serta mengisi checklist SOP. **Dilarang mengakses kas, daftar harga internal, atau data klien di luar tugasnya.**
- **Untuk Admin Media Sosial:** Hanya mengelola kalender unggahan dari bahan yang **sudah mendapat izin tertulis klien**. **Dilarang memegang kas, menentukan harga, mengakses rekening usaha, atau membuka naskah ANARA Edukasi.**

## PASAL 3 — KERAHASIAAN & JEJAK AUDIT
- Seluruh data klien, dokumen proyek, dan **terutama naskah ANARA Edukasi** bersifat **RAHASIA MUTLAK** dan tidak boleh disebarluaskan tanpa izin tertulis.
- Setiap aktivitas di aplikasi ANARA tercatat dalam **Jejak Audit Permanen** yang tidak dapat diubah maupun dihapus oleh pekerja atau admin media sosial.`,
    };
  }

  if (templateCode === '07') {
    const fields = {
      saluran_resmi: 'WhatsApp 0858-1169-9699 (wa.me/6285811699699)',
      alamat: 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat',
      versi: '1.1',
      ketentuan_dp: 'DP 50% (atau 30/70)',
      ketentuan_revisi: '2 Putaran (5 Hari Kerja)',
    };
    return {
      title: 'Syarat dan Ketentuan Resmi Layanan ANARA (1 Halaman)',
      fields,
      body: `## 1. PENAWARAN & PENGUNCIAN HARGA (SOP-001)
- Harga resmi tercantum pada katalog ANARA. Untuk paket kisaran, **nilai akhir dikunci pada penawaran tertulis** dan berlaku selama **7 (tujuh) hari kalender**.

## 2. UANG MUKA (DP) & PELUNASAN (SOP-002)
- **Uang Muka (DP)** sebesar **50%** (atau **30% / 70%** untuk paket tertentu) wajib dibayarkan ke **rekening usaha resmi ANARA** sebelum pekerjaan dimulai.
- **Pelunasan sisa tagihan** wajib diselesaikan **sebelum file akhir tanpa watermark dibuka/diserahkan**.
- Jika lewat **7 (tujuh) hari** setelah tagihan pelunasan terbit belum dibayar, pengerjaan **dihentikan sementara**.

## 3. REVISI & PEMBATALAN (SOP-006)
- Setiap pesanan sudah termasuk **2 (dua) putaran revisi** dalam lingkup kerja awal.
- Masukan revisi dari klien disampaikan paling lambat **5 (lima) hari kerja** sejak draf dikirim; jika melewati batas tersebut, **draf dianggap telah disetujui**.
- Pembatalan pesanan oleh klien **sebelum pekerjaan dimulai** dikenakan potongan administrasi sebesar **10%**.

## 4. KETENTUAN KHUSUS UNIT & PRIVASI
- **ANARA Studio & ANARA Tech:** File mentah (raw file), kode sumber (source code), atau akses akun **hanya diserahkan apabila tertulis secara jelas di dalam kontrak**.
- **Garansi ANARA Tech:** Tersedia garansi perbaikan kesalahan teknis (bug) selama **30 (tiga puluh) hari kalender** sejak serah terima.
- **ANARA Edukasi:** Layanan merupakan **pendampingan akademik tanpa jaminan kelulusan**. Seluruh naskah dan data mahasiswa bersifat **RAHASIA MUTLAK**, tidak masuk portofolio, dan tidak dipublikasikan ke media sosial.`,
    };
  }

  const unitExtra =
    templateCode === '04'
      ? `## PASAL 5 — KETENTUAN KHUSUS ANARA STUDIO (SOP-003)
- Seluruh draf pratinjau dikirimkan dengan **tanda air (watermark)**. **File akhir bersih tanpa watermark** langsung dibuka setelah pelunasan dikonfirmasi oleh Manager Keuangan ANARA.
- **File proyek mentah (raw footage / project file)** hanya diserahkan apabila tertulis secara tegas pada rincian lingkup di atas.`
      : templateCode === '05'
      ? `## PASAL 5 — KETENTUAN KHUSUS ANARA TECH (SOP-005)
- **Target Domain / Tautan Aplikasi:** **${valOrMissing(order?.tech_domain)}**.
- **Penyerahan Kode Sumber & Akun:** **${order?.include_source_code ? 'TERMASUK sesuai kesepakatan kontrak' : 'TIDAK TERMASUK (hanya diserahkan bila disepakati tertulis terpisah)'}**.
- **Garansi Teknis 30 Hari:** ANARA Tech memberikan garansi perbaikan kesalahan teknis (*bug*) selama **30 (tiga puluh) hari kalender** terhitung sejak tanggal serah terima.`
      : templateCode === '06'
      ? `## PASAL 5 — KETENTUAN KHUSUS & KERAHASIAAN ANARA EDUKASI (SOP-004)
- **Jalur Mahasiswa:** **${order?.edu_track ? String(order.edu_track).toUpperCase() : '[BELUM DIISI]'}** · **Kampus:** **${valOrMissing(order?.edu_campus)}** · **Jenis Naskah:** **${valOrMissing(order?.edu_doc_type)}**.
- **Sifat Layanan:** Layanan ini adalah **pendampingan penyusunan naskah akademik** dan **TIDAK memberikan jaminan kelulusan**.
- **Kerahasiaan Mutlak:** Seluruh naskah dan identitas mahasiswa dijaga **RAHASIA 100%**, tidak pernah dimasukkan ke portofolio, dan **tidak diunggah ke media sosial ANARA**.`
      : `## PASAL 5 — KETENTUAN SERAH TERIMA LINTAS UNIT
- Pekerjaan dilaksanakan sesuai **SOP-ANARA-001 sampai SOP-ANARA-011** oleh satu penanggung jawab utama.
- **File mentah, kode sumber, atau akun** hanya diserahkan apabila tertulis jelas dalam perjanjian ini.`;

  const fields: Record<string, string> = {
    nomor_kontrak: contractNumber,
    pihak_pertama: 'ANARA — Beyond Value (Sintang, Kalbar)',
    pihak_kedua: clientName,
    whatsapp_klien: clientWa,
    nomor_order: valOrMissing(order?.order_number),
    paket: packageName,
    tenggat: deadline,
    nilai_akhir: finalAmount,
    skema_dp: dpScheme,
    nominal_dp: dpAmount,
    sisa_pelunasan: remAmount,
    jumlah_revisi: `${maxRevisions} putaran (maks. 5 hari kerja)`,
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
    body: `## PASAL 1 — RUANG LINGKUP PEKERJAAN (SOP-001)
- **Nomor Pesanan:** **${valOrMissing(order?.order_number)}** · **Paket Layanan:** **${packageName}**.
- **Ringkasan Brief & Kebutuhan:** ${brief}.
- **Target Tenggat Penyelesaian:** **${deadline}**.

## PASAL 2 — NILAI PEKERJAAN & JADWAL PEMBAYARAN (SOP-002)
- **Total Nilai Disepakati:** **${finalAmount}** dengan skema pembayaran **${dpScheme}**.
- **Uang Muka (DP):** **${dpAmount}** — wajib ditransfer sebelum pengerjaan dimulai.
- **Pelunasan Sisa Tagihan:** **${remAmount}** — wajib lunas **sebelum file akhir tanpa watermark diserahkan**.
- **Rekening Usaha Resmi ANARA:** **${valOrMissing(bankAccount)}** (konfirmasi pembayaran hanya melalui Manager Keuangan & WhatsApp Resmi **0858-1169-9699**).
- **Batas Keterlambatan:** Apabila melewati **7 (tujuh) hari** sejak tagihan pelunasan terbit belum dilakukan pembayaran, pekerjaan **dihentikan sementara**.

## PASAL 3 — KETENTUAN REVISI (SOP-006)
- Paket ini sudah mencakup **${maxRevisions} (dua) putaran revisi** yang masih berada di dalam lingkup brief awal.
- Klien menyampaikan masukan revisi paling lambat **5 (lima) hari kerja** sejak draf diterima. Apabila melewati batas tersebut tanpa tanggapan, **draf dianggap telah disetujui**.

## PASAL 4 — PEMBATALAN PESANAN
- Apabila klien membatalkan pesanan **sebelum pengerjaan dimulai**, pengembalian dana dikenakan potongan biaya administrasi sebesar **10%**.
- Apabila pengerjaan sudah berjalan, dana DP yang telah masuk tidak dapat dikembalikan karena telah digunakan untuk alokasi produksi.

${unitExtra}

## PASAL 6 — PERSETUJUAN DIGITAL & KEABSAHAN
Perjanjian ini sah dan mengikat kedua belah pihak setelah Pihak Kedua memberikan **persetujuan elektronik** (pencantuman nama terang dan kode verifikasi WhatsApp) melalui sistem resmi ANARA, lengkap dengan pencatatan waktu, versi dokumen, dan alamat IP. Apabila diperlukan materai fisik, dokumen PDF ini dapat dicetak dan ditandatangani di atas materai **Rp10.000**.`,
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
