import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Printer, Download } from 'lucide-react';
import { ExpenseCategory, ExpenseRecord } from '../lib/types';
import { OFFICIAL_WA_DISPLAY, formatIDR } from '../lib/format';

export const EXPENSE_CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; short: string; badgeClass: string; defaultBucket: 'kas' | 'operasional' | 'darurat' | 'laba' | 'jasa' | 'referral' }
> = {
  gaji_worker: {
    label: 'Gaji / Honor Worker',
    short: 'Gaji Worker',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    defaultBucket: 'jasa',
  },
  gaji_admin: {
    label: 'Gaji Admin Medsos & WA',
    short: 'Gaji Admin',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    defaultBucket: 'operasional',
  },
  bagi_hasil_pemilik: {
    label: 'Bagi Hasil Pemilik (60%)',
    short: 'Bagi Hasil 60%',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200',
    defaultBucket: 'laba',
  },
  bagi_hasil_mitra: {
    label: 'Bagi Hasil & Honor Mitra (40%)',
    short: 'Bagi Hasil 40%',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    defaultBucket: 'laba',
  },
  operasional: {
    label: 'Pengeluaran Operasional',
    short: 'Operasional',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    defaultBucket: 'operasional',
  },
  komisi_referral: {
    label: 'Komisi Referral',
    short: 'Referral',
    badgeClass: 'bg-pink-50 text-pink-700 border-pink-200',
    defaultBucket: 'referral',
  },
  peralatan_tools: {
    label: 'Peralatan & Software / Tools',
    short: 'Tools & Aset',
    badgeClass: 'bg-cyan-50 text-cyan-800 border-cyan-200',
    defaultBucket: 'kas',
  },
  dana_darurat: {
    label: 'Penggunaan Dana Darurat',
    short: 'Dana Darurat',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    defaultBucket: 'darurat',
  },
  lainnya: {
    label: 'Pengeluaran Lainnya',
    short: 'Lainnya',
    badgeClass: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    defaultBucket: 'kas',
  },
};

interface ExpenseReportModalProps {
  open: boolean;
  onClose: () => void;
  periodLabel: string;
  categoryLabel: string;
  expenses: ExpenseRecord[];
  periodRevenue: number;
  ownerName: string;
  partnerName: string;
}

export const ExpenseReportModal: React.FC<ExpenseReportModalProps> = ({
  open,
  onClose,
  periodLabel,
  categoryLabel,
  expenses,
  periodRevenue,
  ownerName,
  partnerName,
}) => {
  if (!open) return null;

  const totalOut = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalPayroll = expenses
    .filter((e) => e.category === 'gaji_worker' || e.category === 'gaji_admin')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalProfitShare = expenses
    .filter((e) => e.category === 'bagi_hasil_pemilik' || e.category === 'bagi_hasil_mitra')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalOpsOther = Math.max(0, totalOut - totalPayroll - totalProfitShare);
  const netFlow = periodRevenue - totalOut;

  // Group summary by category
  const byCategory = (Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[])
    .map((cat) => {
      const items = expenses.filter((e) => e.category === cat);
      const amount = items.reduce((s, e) => s + Number(e.amount || 0), 0);
      return {
        category: cat,
        label: EXPENSE_CATEGORY_META[cat].label,
        count: items.length,
        amount,
        pct: totalOut > 0 ? ((amount / totalOut) * 100).toFixed(1) : '0.0',
      };
    })
    .filter((row) => row.count > 0);

  const reportDate = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  const reportCode = `LAP-OUT/${reportDate.replace(/-/g, '')}`;

  const handleExportCsv = () => {
    const header = [
      'No Bukti',
      'Tanggal',
      'Kategori',
      'Pos Dana',
      'Penerima',
      'Judul Pengeluaran',
      'Keterangan',
      'Metode Pembayaran',
      'No Referensi',
      'Order Terkait',
      'Nominal (Rp)',
      'Dicatat Oleh',
    ];
    const rows = expenses.map((e) => [
      e.expense_number,
      e.expense_date,
      EXPENSE_CATEGORY_META[e.category]?.label || e.category,
      e.bucket.toUpperCase(),
      e.recipient_name,
      e.title,
      e.description || '-',
      e.payment_method,
      e.reference_no || '-',
      e.order_number || '-',
      e.amount,
      e.recorded_by,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ANARA-Laporan-Pengeluaran-${reportDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto print:static print:p-0 print:block">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm print:hidden"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="relative z-10 w-full max-w-4xl max-h-[92dvh] bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col print:max-w-none print:max-h-none print:shadow-none print:rounded-none"
        >
          {/* Sticky Top Action Bar (Hidden on Print) */}
          <div className="px-5 py-3.5 bg-[#0A0A0B] text-white flex flex-wrap items-center justify-between gap-2 print:hidden shrink-0">
            <div>
              <span className="text-[10px] font-mono text-violet-300 font-bold block">{reportCode}</span>
              <h3 className="text-sm font-display font-bold">Pratinjau Laporan PDF Pengeluaran ANARA</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
              >
                <Download className="w-3.5 h-3.5" /> Unduh CSV
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-aura-gradient text-white text-xs font-bold shadow-md hover:opacity-95 transition"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak / Simpan PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/15 transition text-zinc-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Printable Official A4 Report Document */}
          <div className="flex-1 overflow-y-auto p-6 sm:p-10 space-y-6 bg-white print:overflow-visible print:p-6">
            {/* Official Aura Header */}
            <div className="space-y-3 pb-5 border-b-2 border-[#0A0A0B]">
              <div className="h-1.5 w-full rounded-full bg-aura-gradient" />
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                <div>
                  <img src="./logo/wordmark-hitam.svg" alt="ANARA" className="h-8 mb-1.5" />
                  <p className="text-[10px] font-label tracking-widest text-[#C6A15B] font-bold">
                    BEYOND VALUE · STUDIO · EDUKASI · TECH
                  </p>
                </div>
                <div className="sm:text-right text-xs">
                  <div className="font-mono font-bold text-[#7C3AED]">{reportCode}</div>
                  <h1 className="text-lg font-display font-bold text-[#0A0A0B]">
                    LAPORAN PENGELUARAN, GAJI & BAGI HASIL
                  </h1>
                  <p className="text-[11px] text-[#52525B]">
                    Periode: <strong>{periodLabel}</strong> · Kategori: <strong>{categoryLabel}</strong> · Dicetak: {reportDate}
                  </p>
                </div>
              </div>
            </div>

            {/* 4 Executive Summary Boxes */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#0A0A0B] text-white space-y-0.5">
                <div className="text-[9px] font-bold uppercase text-zinc-400">TOTAL PENGELUARAN</div>
                <div className="text-base font-display font-bold">{formatIDR(totalOut)}</div>
                <div className="text-[10px] text-zinc-300">{expenses.length} transaksi keluar</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/10 space-y-0.5">
                <div className="text-[9px] font-bold uppercase text-[#737373]">GAJI WORKER & ADMIN</div>
                <div className="text-base font-display font-bold text-[#0A0A0B]">{formatIDR(totalPayroll)}</div>
                <div className="text-[10px] text-[#737373]">Honor & gaji rutin</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/10 space-y-0.5">
                <div className="text-[9px] font-bold uppercase text-[#737373]">BAGI HASIL SAHAM</div>
                <div className="text-base font-display font-bold text-[#7C3AED]">{formatIDR(totalProfitShare)}</div>
                <div className="text-[10px] text-[#737373]">Pemilik 60% & Mitra 40%</div>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/10 space-y-0.5">
                <div className="text-[9px] font-bold uppercase text-[#737373]">OPERASIONAL & LAINNYA</div>
                <div className="text-base font-display font-bold text-[#0A0A0B]">{formatIDR(totalOpsOther)}</div>
                <div className="text-[10px] text-[#737373]">Ops, tools, referral, darurat</div>
              </div>
            </div>

            {/* Cashflow Comparison Strip */}
            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-[10px] font-bold text-[#737373] block">TOTAL PEMASUKAN / OMZET ({periodLabel})</span>
                <strong className="text-sm font-display text-[#0F9D76]">{formatIDR(periodRevenue)}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#737373] block">TOTAL PENGELUARAN ({periodLabel})</span>
                <strong className="text-sm font-display text-rose-600">- {formatIDR(totalOut)}</strong>
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#737373] block">SELISIH ARUS KAS BERSIH</span>
                <strong className={`text-sm font-display ${netFlow >= 0 ? 'text-[#0A0A0B]' : 'text-rose-600'}`}>
                  {formatIDR(netFlow)}
                </strong>
              </div>
            </div>

            {/* Category Summary Table */}
            {byCategory.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0A0A0B]">
                  I. Rekapitulasi Pengeluaran per Kategori
                </h2>
                <table className="w-full text-left border-collapse text-xs border border-black/10">
                  <thead>
                    <tr className="bg-[#F7F7F5] border-b border-black/15 text-[10px] uppercase">
                      <th className="py-2 px-3">Kategori</th>
                      <th className="py-2 px-3 text-center">Jumlah Transaksi</th>
                      <th className="py-2 px-3 text-right">Proporsi</th>
                      <th className="py-2 px-3 text-right">Total Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/[0.06]">
                    {byCategory.map((c) => (
                      <tr key={c.category}>
                        <td className="py-2 px-3 font-semibold">{c.label}</td>
                        <td className="py-2 px-3 text-center">{c.count}</td>
                        <td className="py-2 px-3 text-right font-mono">{c.pct}%</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{formatIDR(c.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Full Itemized Expense Table */}
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0A0A0B]">
                II. Rincian Lengkap Transaksi Pengeluaran ({expenses.length})
              </h2>
              {expenses.length === 0 ? (
                <p className="text-xs text-[#737373] p-4 rounded-xl bg-[#F7F7F5] text-center">
                  Belum ada catatan pengeluaran pada periode & kategori ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[11px] border border-black/10">
                    <thead>
                      <tr className="bg-[#0A0A0B] text-white text-[10px] uppercase">
                        <th className="py-2 px-2.5">No</th>
                        <th className="py-2 px-2.5">Tanggal</th>
                        <th className="py-2 px-2.5">Kategori</th>
                        <th className="py-2 px-2.5">Penerima</th>
                        <th className="py-2 px-2.5">Uraian & No. Bukti</th>
                        <th className="py-2 px-2.5">Metode</th>
                        <th className="py-2 px-2.5 text-right">Nominal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.07]">
                      {expenses.map((exp, idx) => (
                        <tr key={exp.id}>
                          <td className="py-2 px-2.5 font-mono">{idx + 1}</td>
                          <td className="py-2 px-2.5 whitespace-nowrap font-mono">{exp.expense_date}</td>
                          <td className="py-2 px-2.5 font-semibold">
                            {EXPENSE_CATEGORY_META[exp.category]?.short || exp.category}
                          </td>
                          <td className="py-2 px-2.5 font-semibold text-[#0A0A0B]">{exp.recipient_name}</td>
                          <td className="py-2 px-2.5">
                            <div className="font-semibold text-[#0A0A0B]">{exp.title}</div>
                            <div className="text-[10px] text-[#737373]">
                              <span className="font-mono">{exp.expense_number}</span>
                              {exp.order_number ? ` · Order ${exp.order_number}` : ''}
                              {exp.description ? ` — ${exp.description}` : ''}
                            </div>
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap">
                            <div>{exp.payment_method}</div>
                            {exp.reference_no && <div className="text-[9px] font-mono text-[#737373]">{exp.reference_no}</div>}
                          </td>
                          <td className="py-2 px-2.5 text-right font-mono font-bold text-[#0A0A0B] whitespace-nowrap">
                            {formatIDR(exp.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#F7F7F5] border-t-2 border-[#0A0A0B] font-bold text-xs">
                        <td colSpan={6} className="py-2.5 px-3 text-right uppercase">
                          TOTAL PENGELUARAN ({periodLabel})
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-mono text-rose-700 whitespace-nowrap">
                          {formatIDR(totalOut)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            {/* Official Signature Block */}
            <div className="pt-8 grid grid-cols-2 gap-8 text-xs text-center break-inside-avoid">
              <div className="space-y-14">
                <div>
                  <p className="text-[11px] text-[#737373]">Disusun & Dipertanggungjawabkan Oleh,</p>
                  <p className="font-bold text-[#0A0A0B]">Manager Keuangan ANARA</p>
                </div>
                <div className="pt-2 border-t border-black/30 max-w-[240px] mx-auto">
                  <p className="font-bold text-[#0A0A0B]">{partnerName}</p>
                </div>
              </div>

              <div className="space-y-14">
                <div>
                  <p className="text-[11px] text-[#737373]">Mengetahui & Menyetujui,</p>
                  <p className="font-bold text-[#0A0A0B]">Pemilik Usaha ANARA</p>
                </div>
                <div className="pt-2 border-t border-black/30 max-w-[240px] mx-auto">
                  <p className="font-bold text-[#0A0A0B]">{ownerName}</p>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-black/10 flex items-center justify-between text-[10px] text-[#737373]">
              <span>ANARA · Beyond Value · Laporan Keuangan Resmi</span>
              <span>WA Resmi: {OFFICIAL_WA_DISPLAY} · {reportCode}</span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
