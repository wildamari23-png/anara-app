import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  Calendar,
  FileText,
  PlusCircle,
  Printer,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../lib/api';
import { ExpenseCategory, ExpenseRecord, FinanceSplit } from '../lib/types';
import { formatIDR } from '../lib/format';
import { EXPENSE_CATEGORY_META, ExpenseReportModal } from './ExpenseReportModal';
import { SmartSelect } from './SmartSelect';

interface ExpenseManagerPanelProps {
  expenses: ExpenseRecord[];
  splits: FinanceSplit[];
  workers: Array<{ id: string; name: string; role_type: string; specialty_unit: string; honor_rate: number; status: string }>;
  ownerName: string;
  partnerName: string;
  onNotify: (type: 'ok' | 'err', text: string) => void;
  onRefresh: () => Promise<void>;
}

type ExpPeriodMode = 'daily' | 'monthly' | 'yearly' | 'all';

function getTodayWib(): { date: string; month: string; year: string } {
  const iso = new Date(Date.now() + 7 * 3600 * 1000).toISOString();
  return { date: iso.slice(0, 10), month: iso.slice(0, 7), year: iso.slice(0, 4) };
}

export const ExpenseManagerPanel: React.FC<ExpenseManagerPanelProps> = ({
  expenses,
  splits,
  workers,
  ownerName,
  partnerName,
  onNotify,
  onRefresh,
}) => {
  const today = useMemo(() => getTodayWib(), []);

  // Input Form state
  const [category, setCategory] = useState<ExpenseCategory>('operasional');
  const [expenseDate, setExpenseDate] = useState(today.date);
  const [recipientName, setRecipientName] = useState('');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [referenceNo, setReferenceNo] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Filter & Report Modal state
  const [periodMode, setPeriodMode] = useState<ExpPeriodMode>('monthly');
  const [filterDate, setFilterDate] = useState(today.date);
  const [filterMonth, setFilterMonth] = useState(today.month);
  const [filterYear, setFilterYear] = useState(today.year);
  const [filterCategory, setFilterCategory] = useState<'all' | ExpenseCategory>('all');
  const [reportOpen, setReportOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([today.year, filterYear]);
    expenses.forEach((e) => {
      if (e.expense_date) yrs.add(e.expense_date.slice(0, 4));
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [expenses, today.year, filterYear]);

  // Quick preset handler when clicking a category button
  const applyPreset = (cat: ExpenseCategory) => {
    setCategory(cat);
    if (cat === 'bagi_hasil_pemilik') {
      setRecipientName(ownerName);
      setTitle(`Pencairan Bagi Hasil Pemilik 60% (${filterMonth})`);
    } else if (cat === 'bagi_hasil_mitra') {
      setRecipientName(partnerName);
      setTitle(`Pencairan Bagi Hasil & Honor Mitra 40% (${filterMonth})`);
    } else if (cat === 'gaji_admin') {
      const adminWorker = workers.find((w) => w.role_type === 'social_admin');
      setRecipientName(adminWorker?.name || 'Admin Media Sosial & WA');
      setTitle(`Gaji Bulanan Admin Medsos & WA (${filterMonth})`);
      if (!amount) setAmount(String(adminWorker?.honor_rate || 750000));
    } else if (cat === 'gaji_worker') {
      const firstWorker = workers.find((w) => w.role_type !== 'social_admin') || workers[0];
      if (firstWorker && !recipientName) setRecipientName(firstWorker.name);
      setTitle('Pembayaran Gaji / Honor Pekerja');
    } else if (cat === 'operasional') {
      setTitle('');
    }
  };

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (filterCategory !== 'all' && e.category !== filterCategory) return false;
      const d = (e.expense_date || '').slice(0, 10);
      if (periodMode === 'daily') return d === filterDate;
      if (periodMode === 'monthly') return d.slice(0, 7) === filterMonth;
      if (periodMode === 'yearly') return d.slice(0, 4) === filterYear;
      return true;
    });
  }, [expenses, periodMode, filterDate, filterMonth, filterYear, filterCategory]);

  // Revenue for the same selected period (for Cashflow comparison in PDF Report!)
  const periodRevenue = useMemo(() => {
    return splits
      .filter((s) => {
        const ts = (s.created_at || '').trim();
        const dObj = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(ts)
          ? new Date(ts.replace(' ', 'T') + 'Z')
          : new Date(ts);
        const wibIso = Number.isNaN(dObj.getTime()) ? '' : new Date(dObj.getTime() + 7 * 3600 * 1000).toISOString();
        if (periodMode === 'daily') return wibIso.slice(0, 10) === filterDate;
        if (periodMode === 'monthly') return wibIso.slice(0, 7) === filterMonth;
        if (periodMode === 'yearly') return wibIso.slice(0, 4) === filterYear;
        return true;
      })
      .reduce((sum, s) => sum + Number(s.gross_amount || 0), 0);
  }, [splits, periodMode, filterDate, filterMonth, filterYear]);

  const totalFilteredOut = filteredExpenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalGajiFiltered = filteredExpenses
    .filter((e) => e.category === 'gaji_worker' || e.category === 'gaji_admin')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const totalBagiHasilFiltered = filteredExpenses
    .filter((e) => e.category === 'bagi_hasil_pemilik' || e.category === 'bagi_hasil_mitra')
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const periodLabel =
    periodMode === 'daily'
      ? `Harian (${filterDate})`
      : periodMode === 'monthly'
      ? `Bulanan (${filterMonth})`
      : periodMode === 'yearly'
      ? `Tahunan (${filterYear})`
      : 'Semua Waktu';

  const categoryLabel =
    filterCategory === 'all' ? 'Semua Kategori' : EXPENSE_CATEGORY_META[filterCategory]?.label || filterCategory;

  const recipientSuggestions = Array.from(
    new Set([ownerName, partnerName, ...workers.map((w) => w.name)])
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.round(Number(amount || 0));
    if (!title.trim() || !recipientName.trim() || amt <= 0) {
      onNotify('err', 'Judul pengeluaran, penerima, dan nominal (> 0) wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      const res = await api.createExpense({
        expense_date: expenseDate,
        category,
        bucket: EXPENSE_CATEGORY_META[category].defaultBucket,
        recipient_name: recipientName.trim(),
        title: title.trim(),
        description: description.trim() || undefined,
        payment_method: paymentMethod,
        reference_no: referenceNo.trim() || undefined,
        order_number: orderNumber.trim() || undefined,
        amount: amt,
      });
      onNotify('ok', `Pengeluaran ${res.expense.expense_number} (${formatIDR(amt)}) berhasil dicatat & masuk Buku Kas!`);
      setTitle('');
      setAmount('');
      setReferenceNo('');
      setOrderNumber('');
      setDescription('');
      await onRefresh();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal menyimpan pengeluaran.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: ExpenseRecord) => {
    setDeletingId(exp.id);
    try {
      await api.deleteExpense(exp.id);
      onNotify('ok', `Catatan pengeluaran ${exp.expense_number} dihapus & saldo kas disesuaikan.`);
      await onRefresh();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal menghapus pengeluaran.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-6">
      {/* Header + PDF Report CTA */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-label text-rose-600 font-bold">
            BUKU PENGELUARAN · GAJI WORKER & ADMIN · PENCAIRAN BAGI HASIL
          </span>
          <h2 className="text-lg font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
            <ArrowDownRight className="w-5 h-5 text-rose-600" /> Input Pengeluaran & Laporan PDF Keuangan
          </h2>
          <p className="text-xs text-[#737373] mt-0.5">
            Manager Keuangan (<strong>{partnerName}</strong>) & Pemilik dapat mencatat pengeluaran operasional,{' '}
            <strong>gaji worker/admin</strong>, hingga <strong>pencairan bagi hasil saham</strong> dan mencetak{' '}
            <strong>Laporan PDF resmi berkop Aura</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReportOpen(true)}
          className="self-start lg:self-center inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#0A0A0B] text-white text-xs font-bold shadow-md hover:bg-zinc-800 active:scale-95 transition shrink-0"
        >
          <Printer className="w-4 h-4 text-violet-300" />
          <span>Buka / Cetak Laporan PDF ({periodLabel})</span>
        </button>
      </div>

      {/* Input Form Section */}
      <form onSubmit={handleSubmit} className="p-5 rounded-3xl bg-[#F7F7F5] border border-black/[0.06] space-y-4 text-xs">
        <div className="space-y-2">
          <label className="block font-bold text-[#0A0A0B]">1. Pilih Jenis / Kategori Pengeluaran *</label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[]).map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => applyPreset(cat)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                    active
                      ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-xs'
                      : 'bg-white text-[#52525B] border-black/10 hover:border-black/25'
                  }`}
                >
                  {EXPENSE_CATEGORY_META[cat].short}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">Tanggal Pengeluaran *</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">Penerima (Worker / Admin / Vendor) *</label>
            <input
              type="text"
              required
              list="anara-recipient-list"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Ketik atau pilih nama penerima"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="anara-recipient-list">
              {recipientSuggestions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">Nominal Keluar (Rp) *</label>
            <input
              type="number"
              required
              min={1000}
              step={1000}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Mis. 750000"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold text-[#0A0A0B] focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">Metode Pembayaran</label>
            <SmartSelect
              value={paymentMethod}
              onChange={(v) => setPaymentMethod(v)}
              options={[
                { value: 'Transfer Bank', label: 'Transfer Bank', dotColor: '#2563EB' },
                { value: 'QRIS', label: 'QRIS', dotColor: '#7C3AED' },
                { value: 'E-Wallet (DANA/OVO/GoPay)', label: 'E-Wallet (DANA/OVO/GoPay)', dotColor: '#0F9D76' },
                { value: 'Tunai / Kas Kecil', label: 'Tunai / Kas Kecil', dotColor: '#F59E0B' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="lg:col-span-2">
            <label className="block font-semibold text-[#0A0A0B] mb-1">Judul / Uraian Pengeluaran *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mis. Gaji Admin Medsos Bulan Desember / Honor Order ANR-2026-001"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">No. Referensi / Bukti (Opsional)</label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="Mis. TRF-BRI-8812"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono focus:border-[#7C3AED] focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-[#0A0A0B] mb-1">Terkait Order (Opsional)</label>
            <input
              type="text"
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="Mis. ANR-2026-001"
              className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono focus:border-[#7C3AED] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catatan tambahan (opsional, akan tampil di Laporan PDF Pengeluaran)..."
            className="flex-1 px-3 py-2.5 rounded-xl bg-white border border-black/10 focus:border-[#7C3AED] focus:outline-none"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-aura-gradient text-white font-bold inline-flex items-center justify-center gap-2 shadow-md shadow-[#7C3AED]/20 hover:opacity-95 active:scale-95 disabled:opacity-60 transition shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Catat Pengeluaran'}</span>
          </button>
        </div>
      </form>

      {/* Filter Bar & KPI Strip for Recorded Expenses */}
      <div className="space-y-4">
        <div className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'daily', label: 'Per Hari' },
                { id: 'monthly', label: 'Per Bulan' },
                { id: 'yearly', label: 'Per Tahun' },
                { id: 'all', label: 'Semua Waktu' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPeriodMode(m.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  periodMode === m.id
                    ? 'bg-[#0A0A0B] text-white'
                    : 'bg-white text-[#52525B] border border-black/[0.06]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {periodMode === 'daily' && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-black/10">
                <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="text-xs font-semibold bg-transparent focus:outline-none"
                />
              </div>
            )}
            {periodMode === 'monthly' && (
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-black/10">
                <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                <input
                  type="month"
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="text-xs font-semibold bg-transparent focus:outline-none"
                />
              </div>
            )}
            {periodMode === 'yearly' && (
              <SmartSelect
                value={filterYear}
                onChange={(v) => setFilterYear(v)}
                icon={<Calendar className="w-3.5 h-3.5" />}
                options={availableYears.map((y) => ({ value: y, label: `Tahun ${y}` }))}
                className="w-36"
              />
            )}

            <SmartSelect
              value={filterCategory}
              onChange={(v) => setFilterCategory(v)}
              align="right"
              className="w-56"
              options={[
                { value: 'all', label: 'Semua Kategori Pengeluaran', dotColor: '#0A0A0B' },
                ...(Object.keys(EXPENSE_CATEGORY_META) as ExpenseCategory[]).map((cat) => ({
                  value: cat,
                  label: EXPENSE_CATEGORY_META[cat].label,
                  dotColor:
                    cat === 'gaji_worker'
                      ? '#2563EB'
                      : cat === 'gaji_admin'
                      ? '#7C3AED'
                      : cat === 'bagi_hasil_pemilik'
                      ? '#9333EA'
                      : cat === 'bagi_hasil_mitra'
                      ? '#0F9D76'
                      : cat === 'operasional'
                      ? '#F59E0B'
                      : cat === 'dana_darurat'
                      ? '#E11D48'
                      : '#64748B',
                })),
              ]}
            />
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/70 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-rose-700 block">TOTAL PENGELUARAN ({periodLabel})</span>
              <span className="text-lg font-display font-bold text-rose-700">{formatIDR(totalFilteredOut)}</span>
            </div>
            <Wallet className="w-5 h-5 text-rose-500" />
          </div>
          <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#737373] block">GAJI WORKER & ADMIN</span>
              <span className="text-lg font-display font-bold text-[#0A0A0B]">{formatIDR(totalGajiFiltered)}</span>
            </div>
            <Users className="w-5 h-5 text-[#7C3AED]" />
          </div>
          <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-[#737373] block">PENCAIRAN BAGI HASIL SAHAM</span>
              <span className="text-lg font-display font-bold text-[#0F9D76]">{formatIDR(totalBagiHasilFiltered)}</span>
            </div>
            <FileText className="w-5 h-5 text-[#0F9D76]" />
          </div>
        </div>

        {/* Expense Records List */}
        {filteredExpenses.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#F7F7F5] text-center text-xs text-[#737373]">
            Belum ada catatan pengeluaran pada periode <strong>{periodLabel}</strong> ({categoryLabel}).
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredExpenses.map((exp) => {
              const meta = EXPENSE_CATEGORY_META[exp.category] || EXPENSE_CATEGORY_META.lainnya;
              return (
                <div
                  key={exp.id}
                  className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-[10px] font-bold text-[#7C3AED]">{exp.expense_number}</span>
                      <span className="font-mono text-[10px] text-[#737373]">{exp.expense_date}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}>
                        {meta.short}
                      </span>
                      {exp.order_number && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white border border-black/10">
                          {exp.order_number}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-[#0A0A0B]">{exp.title}</p>
                    <p className="text-[11px] text-[#52525B]">
                      Penerima: <strong>{exp.recipient_name}</strong> · {exp.payment_method}
                      {exp.reference_no ? ` (${exp.reference_no})` : ''} · Dicatat oleh {exp.recorded_by}
                    </p>
                    {exp.description && <p className="text-[11px] text-[#737373] italic">{exp.description}</p>}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="font-display font-bold text-sm text-rose-600">- {formatIDR(exp.amount)}</span>
                    <button
                      type="button"
                      disabled={deletingId === exp.id}
                      onClick={() => handleDelete(exp)}
                      title="Hapus catatan pengeluaran"
                      className="p-2 rounded-xl bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Official PDF Expense Report Modal */}
      <ExpenseReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        periodLabel={periodLabel}
        categoryLabel={categoryLabel}
        expenses={filteredExpenses}
        periodRevenue={periodRevenue}
        ownerName={ownerName}
        partnerName={partnerName}
      />
    </div>
  );
};
