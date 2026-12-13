import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BarChart3,
  Calendar,
  Crown,
  Download,
  Layers,
  PieChart,
  ShieldCheck,
  Table2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { FinanceSplit } from '../lib/types';
import { PHASE_CONFIG, UNIT_META, formatIDR } from '../lib/format';
import { SmartSelect } from './SmartSelect';

type PeriodMode = 'daily' | 'monthly' | 'yearly' | 'all';
type DetailView = 'shareholders' | 'workers' | 'allocations' | 'transactions';

interface FinanceMonitorPanelProps {
  activePhase: 1 | 2 | 3;
  ownerName: string;
  partnerName: string;
  emergencyCap: number;
  splits: FinanceSplit[];
  ledger: Array<{
    id: string;
    entry_type: 'in' | 'out';
    bucket: string;
    description: string;
    amount: number;
    recorded_by: string;
    created_at: string;
  }>;
  workers: Array<{ id: string; name: string; role_type: string; specialty_unit: string; honor_rate: number; status: string }>;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Convert SQLite UTC timestamp ('YYYY-MM-DD HH:MM:SS') to WIB (UTC+7) date parts */
function toWibParts(ts: string): { date: string; month: string; year: string; time: string; display: string } {
  const clean = (ts || '').trim();
  let d: Date;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(clean)) {
    d = new Date(clean.replace(' ', 'T') + 'Z');
  } else {
    d = new Date(clean);
  }
  if (Number.isNaN(d.getTime())) {
    const now = new Date(Date.now() + 7 * 3600 * 1000);
    const iso = now.toISOString();
    return {
      date: iso.slice(0, 10),
      month: iso.slice(0, 7),
      year: iso.slice(0, 4),
      time: iso.slice(11, 16),
      display: iso.slice(0, 10),
    };
  }
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  const iso = wib.toISOString();
  const date = iso.slice(0, 10);
  const month = iso.slice(0, 7);
  const year = iso.slice(0, 4);
  const time = iso.slice(11, 16);
  const [y, m, day] = date.split('-');
  return {
    date,
    month,
    year,
    time,
    display: `${day} ${MONTH_NAMES[Number(m) - 1] || m} ${y} · ${time} WIB`,
  };
}

function getTodayWib(): { date: string; month: string; year: string } {
  const wib = new Date(Date.now() + 7 * 3600 * 1000).toISOString();
  return { date: wib.slice(0, 10), month: wib.slice(0, 7), year: wib.slice(0, 4) };
}

function normalizeName(name: string): string {
  return (name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

export const FinanceMonitorPanel: React.FC<FinanceMonitorPanelProps> = ({
  activePhase,
  ownerName,
  partnerName,
  emergencyCap,
  splits,
  ledger,
  workers,
}) => {
  const today = useMemo(() => getTodayWib(), []);

  const enrichedSplits = useMemo(
    () =>
      splits.map((s) => ({
        ...s,
        wib: toWibParts(s.created_at),
      })),
    [splits]
  );

  const defaultDate = enrichedSplits[0]?.wib.date || today.date;
  const defaultMonth = enrichedSplits[0]?.wib.month || today.month;
  const defaultYear = enrichedSplits[0]?.wib.year || today.year;

  const [periodMode, setPeriodMode] = useState<PeriodMode>('monthly');
  const [selectedDate, setSelectedDate] = useState<string>(defaultDate);
  const [selectedMonth, setSelectedMonth] = useState<string>(defaultMonth);
  const [selectedYear, setSelectedYear] = useState<string>(defaultYear);
  const [unitFilter, setUnitFilter] = useState<'all' | 'studio' | 'edukasi' | 'tech' | 'multi'>('all');
  const [detailView, setDetailView] = useState<DetailView>('shareholders');

  const availableYears = useMemo(() => {
    const yrs = new Set<string>([today.year, selectedYear]);
    enrichedSplits.forEach((s) => yrs.add(s.wib.year));
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [enrichedSplits, today.year, selectedYear]);

  // Filtered splits by period & unit
  const filteredSplits = useMemo(() => {
    return enrichedSplits.filter((s) => {
      if (unitFilter !== 'all' && s.unit !== unitFilter) return false;
      if (periodMode === 'daily') return s.wib.date === selectedDate;
      if (periodMode === 'monthly') return s.wib.month === selectedMonth;
      if (periodMode === 'yearly') return s.wib.year === selectedYear;
      return true;
    });
  }, [enrichedSplits, periodMode, selectedDate, selectedMonth, selectedYear, unitFilter]);

  // Aggregate totals for filtered period
  const totals = useMemo(() => {
    return filteredSplits.reduce(
      (acc, s) => {
        const gross = Number(s.gross_amount || 0);
        const worker = Number(s.worker_amount || 0);
        const cash = Number(s.cash_amount || 0);
        const emergency = Number(s.emergency_locked_20 || 0);
        const liquidCash = Math.max(0, cash - emergency);
        const ops = Number(s.ops_amount || 0);
        const profit = Number(s.profit_amount || 0);
        const owner60 = Number(s.owner_profit_60 || 0);
        const partner40 = Number(s.partner_profit_40 || 0);
        const referral = Number(s.referral_amount || 0);

        acc.count += 1;
        acc.gross += gross;
        acc.worker += worker;
        acc.cash += cash;
        acc.emergency += emergency;
        acc.liquidCash += liquidCash;
        acc.ops += ops;
        acc.profit += profit;
        acc.owner60 += owner60;
        acc.partner40 += partner40;
        acc.referral += referral;
        return acc;
      },
      {
        count: 0,
        gross: 0,
        worker: 0,
        cash: 0,
        emergency: 0,
        liquidCash: 0,
        ops: 0,
        profit: 0,
        owner60: 0,
        partner40: 0,
        referral: 0,
      }
    );
  }, [filteredSplits]);

  // Total accumulated emergency fund & cash across ALL time (from cash_ledger)
  const allTimeBalances = useMemo(() => {
    let kas = 0;
    let darurat = 0;
    for (const l of ledger) {
      const sign = l.entry_type === 'in' ? 1 : -1;
      if (l.bucket === 'kas') kas += sign * Number(l.amount || 0);
      if (l.bucket === 'darurat') darurat += sign * Number(l.amount || 0);
    }
    return { kas, darurat };
  }, [ledger]);

  // Shareholder Breakdown (Profit 60/40 + direct execution honor if they worked the order themselves)
  const shareholderStats = useMemo(() => {
    const ownerNorm = normalizeName(ownerName).slice(0, 10);
    const partnerNorm = normalizeName(partnerName).slice(0, 10);

    let ownerWorkerHonor = 0;
    let ownerOrdersWorked = 0;
    let partnerWorkerHonor = 0;
    let partnerOrdersWorked = 0;

    for (const s of filteredSplits) {
      const aNorm = normalizeName(s.assignee_name);
      if (aNorm.includes('wilda') || (ownerNorm && aNorm.includes(ownerNorm))) {
        ownerWorkerHonor += Number(s.worker_amount || 0);
        ownerOrdersWorked += 1;
      } else if (aNorm.includes('fadilah') || (partnerNorm && aNorm.includes(partnerNorm))) {
        partnerWorkerHonor += Number(s.worker_amount || 0);
        partnerOrdersWorked += 1;
      }
    }

    const phaseRoleHonor = PHASE_CONFIG[activePhase]?.honor || 300000;

    return {
      owner: {
        name: ownerName,
        sharePct: 60,
        profitShare: totals.owner60,
        workerHonor: ownerWorkerHonor,
        ordersWorked: ownerOrdersWorked,
        totalDirect: totals.owner60 + ownerWorkerHonor,
      },
      partner: {
        name: partnerName,
        sharePct: 40,
        profitShare: totals.partner40,
        workerHonor: partnerWorkerHonor,
        ordersWorked: partnerOrdersWorked,
        monthlyRoleHonorRef: phaseRoleHonor,
        totalDirect: totals.partner40 + partnerWorkerHonor,
      },
    };
  }, [filteredSplits, totals, ownerName, partnerName, activePhase]);

  // Per-Worker Breakdown (dynamically grouped by assignee_name)
  const workerStats = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        orders: number;
        grossHandled: number;
        honorTotal: number;
        units: Set<string>;
        roleTag: string;
      }
    >();

    for (const s of filteredSplits) {
      const key = s.assignee_name || 'Tanpa Nama';
      const existing = map.get(key) || {
        name: key,
        orders: 0,
        grossHandled: 0,
        honorTotal: 0,
        units: new Set<string>(),
        roleTag: normalizeName(key).includes('wilda')
          ? 'Pemilik (Pelaksana)'
          : normalizeName(key).includes('fadilah')
          ? 'Mitra / Keuangan (Pelaksana)'
          : 'Pekerja / Tim',
      };
      existing.orders += 1;
      existing.grossHandled += Number(s.gross_amount || 0);
      existing.honorTotal += Number(s.worker_amount || 0);
      existing.units.add(s.unit);
      map.set(key, existing);
    }

    // Include registered active workers who have 0 orders in this period so owner sees full team roster
    for (const w of workers) {
      if (!map.has(w.name)) {
        map.set(w.name, {
          name: w.name,
          orders: 0,
          grossHandled: 0,
          honorTotal: 0,
          units: new Set<string>([w.specialty_unit]),
          roleTag: w.role_type === 'social_admin' ? 'Admin Medsos' : 'Pekerja Lepas',
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.honorTotal - a.honorTotal || b.orders - a.orders);
  }, [filteredSplits, workers]);

  // Per-Unit Breakdown
  const unitStats = useMemo(() => {
    const units: Array<'studio' | 'edukasi' | 'tech' | 'multi'> = ['studio', 'edukasi', 'tech', 'multi'];
    return units
      .map((u) => {
        const list = filteredSplits.filter((s) => s.unit === u);
        const gross = list.reduce((a, b) => a + Number(b.gross_amount || 0), 0);
        const profit = list.reduce((a, b) => a + Number(b.profit_amount || 0), 0);
        const worker = list.reduce((a, b) => a + Number(b.worker_amount || 0), 0);
        return {
          unit: u,
          label: UNIT_META[u]?.name || u.toUpperCase(),
          color: UNIT_META[u]?.color || '#7C3AED',
          orders: list.length,
          gross,
          profit,
          worker,
          sharePct: totals.gross > 0 ? Math.round((gross / totals.gross) * 100) : 0,
        };
      })
      .filter((u) => u.unit !== 'multi' || u.orders > 0);
  }, [filteredSplits, totals.gross]);

  // Per-Referral Breakdown
  const referralStats = useMemo(() => {
    const map = new Map<string, { name: string; orders: number; totalCommission: number; totalGross: number }>();
    for (const s of filteredSplits) {
      if (s.referral_by && Number(s.referral_amount || 0) > 0) {
        const cur = map.get(s.referral_by) || { name: s.referral_by, orders: 0, totalCommission: 0, totalGross: 0 };
        cur.orders += 1;
        cur.totalCommission += Number(s.referral_amount || 0);
        cur.totalGross += Number(s.gross_amount || 0);
        map.set(s.referral_by, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalCommission - a.totalCommission);
  }, [filteredSplits]);

  // Dynamic Trend Series based on selected period mode
  const trendSeries = useMemo(() => {
    const baseList = enrichedSplits.filter((s) => unitFilter === 'all' || s.unit === unitFilter);

    if (periodMode === 'daily') {
      // Show daily totals across the month containing selectedDate
      const monthKey = selectedDate.slice(0, 7);
      const byDay = new Map<string, { key: string; label: string; gross: number; profit: number; worker: number; count: number }>();
      for (const s of baseList) {
        if (s.wib.month !== monthKey) continue;
        const k = s.wib.date;
        const cur = byDay.get(k) || { key: k, label: k.slice(8, 10) + '/' + k.slice(5, 7), gross: 0, profit: 0, worker: 0, count: 0 };
        cur.gross += Number(s.gross_amount || 0);
        cur.profit += Number(s.profit_amount || 0);
        cur.worker += Number(s.worker_amount || 0);
        cur.count += 1;
        byDay.set(k, cur);
      }
      if (!byDay.has(selectedDate)) {
        byDay.set(selectedDate, {
          key: selectedDate,
          label: selectedDate.slice(8, 10) + '/' + selectedDate.slice(5, 7),
          gross: 0,
          profit: 0,
          worker: 0,
          count: 0,
        });
      }
      return {
        title: `Tren Harian pada Bulan ${selectedDate.slice(0, 7)}`,
        items: Array.from(byDay.values()).sort((a, b) => a.key.localeCompare(b.key)),
        activeKey: selectedDate,
      };
    }

    if (periodMode === 'monthly') {
      // Show daily breakdown inside selectedMonth
      const byDay = new Map<string, { key: string; label: string; gross: number; profit: number; worker: number; count: number }>();
      for (const s of baseList) {
        if (s.wib.month !== selectedMonth) continue;
        const k = s.wib.date;
        const cur = byDay.get(k) || { key: k, label: `Tgl ${k.slice(8, 10)}`, gross: 0, profit: 0, worker: 0, count: 0 };
        cur.gross += Number(s.gross_amount || 0);
        cur.profit += Number(s.profit_amount || 0);
        cur.worker += Number(s.worker_amount || 0);
        cur.count += 1;
        byDay.set(k, cur);
      }
      return {
        title: `Rekap Per Hari di Bulan ${selectedMonth}`,
        items: Array.from(byDay.values()).sort((a, b) => a.key.localeCompare(b.key)),
        activeKey: '',
      };
    }

    if (periodMode === 'yearly') {
      // Show 12 months (Jan - Des) for selectedYear
      const items = MONTH_NAMES.map((mName, idx) => {
        const mKey = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
        const list = baseList.filter((s) => s.wib.month === mKey);
        return {
          key: mKey,
          label: mName,
          gross: list.reduce((a, b) => a + Number(b.gross_amount || 0), 0),
          profit: list.reduce((a, b) => a + Number(b.profit_amount || 0), 0),
          worker: list.reduce((a, b) => a + Number(b.worker_amount || 0), 0),
          count: list.length,
        };
      });
      return {
        title: `Rekap Per Bulan Tahun ${selectedYear}`,
        items,
        activeKey: '',
      };
    }

    // All time -> group by Year
    const byYear = new Map<string, { key: string; label: string; gross: number; profit: number; worker: number; count: number }>();
    for (const s of baseList) {
      const k = s.wib.year;
      const cur = byYear.get(k) || { key: k, label: `Tahun ${k}`, gross: 0, profit: 0, worker: 0, count: 0 };
      cur.gross += Number(s.gross_amount || 0);
      cur.profit += Number(s.profit_amount || 0);
      cur.worker += Number(s.worker_amount || 0);
      cur.count += 1;
      byYear.set(k, cur);
    }
    return {
      title: 'Rekap Per Tahun (Seluruh Waktu)',
      items: Array.from(byYear.values()).sort((a, b) => a.key.localeCompare(b.key)),
      activeKey: '',
    };
  }, [enrichedSplits, periodMode, selectedDate, selectedMonth, selectedYear, unitFilter]);

  const maxTrendGross = Math.max(1, ...trendSeries.items.map((i) => i.gross));

  const periodLabel =
    periodMode === 'daily'
      ? `Harian (${selectedDate})`
      : periodMode === 'monthly'
      ? `Bulanan (${selectedMonth})`
      : periodMode === 'yearly'
      ? `Tahunan (${selectedYear})`
      : 'Semua Waktu';

  const handleExportCsv = () => {
    const header = [
      'Tanggal WIB',
      'No Order',
      'Klien',
      'Paket',
      'Unit',
      'Pelaksana (Worker)',
      'Omzet Kotor (Rp)',
      'Honor Worker (Rp)',
      'Kas Usaha Total (Rp)',
      'Kas Likuid (Rp)',
      'Dana Darurat 20% (Rp)',
      'Operasional (Rp)',
      'Profit Total (Rp)',
      'Pemilik 60% (Rp)',
      'Mitra 40% (Rp)',
      'Perujuk',
      'Komisi Referral (Rp)',
    ];
    const rows = filteredSplits.map((s) => [
      s.wib.display,
      s.order_number,
      s.client_name || '-',
      s.package_name || '-',
      s.unit.toUpperCase(),
      s.assignee_name,
      s.gross_amount,
      s.worker_amount,
      s.cash_amount,
      Math.max(0, Number(s.cash_amount) - Number(s.emergency_locked_20)),
      s.emergency_locked_20,
      s.ops_amount,
      s.profit_amount,
      s.owner_profit_60,
      s.partner_profit_40,
      s.referral_by || '-',
      s.referral_amount || 0,
    ]);
    const csvLines = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ANARA-Laporan-Keuangan-${periodMode}-${periodMode === 'daily' ? selectedDate : periodMode === 'monthly' ? selectedMonth : periodMode === 'yearly' ? selectedYear : 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-6">
      {/* Header & Period Switcher */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-label text-[#7C3AED] font-bold">
            MONITORING KEUANGAN REAL-TIME · PER HARI · PER BULAN · PER TAHUN
          </span>
          <h2 className="text-lg font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
            <BarChart3 className="w-5 h-5 text-[#7C3AED]" /> Laporan & Bagi Hasil Keuangan Detail
          </h2>
          <p className="text-xs text-[#737373] mt-0.5">
            Pantau arus omzet, hak <strong>Pemilik Saham (60/40)</strong>, honor <strong>Worker/Pelaksana</strong>,{' '}
            <strong>Kas & Dana Darurat</strong>, <strong>Operasional</strong>, serta <strong>Referral</strong> secara transparan.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredSplits.length === 0}
          className="self-start xl:self-center inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 disabled:opacity-40 transition shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> Ekspor CSV ({periodLabel})
        </button>
      </div>

      {/* Filter Bar */}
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
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                periodMode === m.id
                  ? 'bg-[#0A0A0B] text-white shadow-sm'
                  : 'bg-white text-[#52525B] border border-black/[0.06] hover:text-[#0A0A0B]'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {periodMode === 'daily' && (
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-black/10">
              <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs font-semibold text-[#0A0A0B] focus:outline-none bg-transparent"
              />
            </div>
          )}
          {periodMode === 'monthly' && (
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-black/10">
              <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="text-xs font-semibold text-[#0A0A0B] focus:outline-none bg-transparent"
              />
            </div>
          )}
          {periodMode === 'yearly' && (
            <SmartSelect
              value={selectedYear}
              onChange={(v) => setSelectedYear(v)}
              icon={<Calendar className="w-3.5 h-3.5" />}
              options={availableYears.map((y) => ({ value: y, label: `Tahun ${y}` }))}
              className="w-36"
            />
          )}

          <SmartSelect
            value={unitFilter}
            onChange={(v) => setUnitFilter(v)}
            align="right"
            className="w-44"
            options={[
              { value: 'all', label: 'Semua Unit ANARA', dotColor: '#0A0A0B' },
              { value: 'studio', label: 'ANARA Studio', sublabel: 'Video · Audio · Undangan', dotColor: '#7C3AED' },
              { value: 'edukasi', label: 'ANARA Edukasi', sublabel: 'Tesis · Skripsi · KTI', dotColor: '#0F9D76' },
              { value: 'tech', label: 'ANARA Tech', sublabel: 'Web · Aplikasi · Flipbook', dotColor: '#1FA2FF' },
            ]}
          />
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-2xl bg-[#0A0A0B] text-white space-y-1">
          <div className="text-[10px] font-label text-zinc-400">OMZET KOTOR · {periodLabel.toUpperCase()}</div>
          <div className="text-xl font-display font-bold">{formatIDR(totals.gross)}</div>
          <div className="text-[11px] text-emerald-400 font-semibold">{totals.count} order lunas terverifikasi</div>
        </div>

        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#7C3AED]/10 to-[#EC4899]/10 border border-[#7C3AED]/20 space-y-1">
          <div className="text-[10px] font-label text-[#7C3AED] font-bold">PROFIT PEMILIK SAHAM</div>
          <div className="text-xl font-display font-bold text-[#0A0A0B]">{formatIDR(totals.profit)}</div>
          <div className="text-[10px] text-[#52525B]">
            60%: <strong>{formatIDR(totals.owner60)}</strong> · 40%: <strong>{formatIDR(totals.partner40)}</strong>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-1">
          <div className="text-[10px] font-label text-[#737373]">TOTAL HONOR WORKER</div>
          <div className="text-xl font-display font-bold text-[#0A0A0B]">{formatIDR(totals.worker)}</div>
          <div className="text-[10px] text-[#737373]">
            {workerStats.filter((w) => w.orders > 0).length} pelaksana aktif periode ini
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-1">
          <div className="text-[10px] font-label text-[#737373]">KAS USAHA + DARURAT</div>
          <div className="text-xl font-display font-bold text-[#0F9D76]">{formatIDR(totals.cash)}</div>
          <div className="text-[10px] text-[#737373]">
            Likuid: <strong>{formatIDR(totals.liquidCash)}</strong> · Darurat: <strong>{formatIDR(totals.emergency)}</strong>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-1">
          <div className="text-[10px] font-label text-[#737373]">OPERASIONAL & REFERRAL</div>
          <div className="text-xl font-display font-bold text-[#0A0A0B]">{formatIDR(totals.ops + totals.referral)}</div>
          <div className="text-[10px] text-[#737373]">
            Ops: <strong>{formatIDR(totals.ops)}</strong> · Ref: <strong>{formatIDR(totals.referral)}</strong>
          </div>
        </div>
      </div>

      {/* Period Trend Bar Chart */}
      <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#7C3AED]" />
            <h3 className="text-sm font-display font-bold text-[#0A0A0B]">{trendSeries.title}</h3>
          </div>
          <div className="flex items-center gap-3 text-[10px] text-[#737373]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#7C3AED]" /> Omzet Kotor
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F9D76]" /> Profit Saham
            </span>
          </div>
        </div>

        {trendSeries.items.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#737373]">
            Belum ada transaksi lunas pada periode ini.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-12 gap-2.5 items-end pt-2">
            {trendSeries.items.map((bar) => {
              const grossH = bar.gross > 0 ? Math.max(14, Math.round((bar.gross / maxTrendGross) * 110)) : 4;
              const profitH = bar.profit > 0 ? Math.max(8, Math.round((bar.profit / maxTrendGross) * 110)) : 2;
              const isSelected = trendSeries.activeKey && bar.key === trendSeries.activeKey;

              return (
                <button
                  key={bar.key}
                  type="button"
                  onClick={() => {
                    if (periodMode === 'daily') setSelectedDate(bar.key);
                    else if (periodMode === 'monthly') {
                      setPeriodMode('daily');
                      setSelectedDate(bar.key);
                    } else if (periodMode === 'yearly') {
                      setPeriodMode('monthly');
                      setSelectedMonth(bar.key);
                    } else if (periodMode === 'all') {
                      setPeriodMode('yearly');
                      setSelectedYear(bar.key);
                    }
                  }}
                  title={`${bar.label}: Omzet ${formatIDR(bar.gross)} (${bar.count} order) · Profit ${formatIDR(bar.profit)}`}
                  className={`p-2 rounded-xl text-center transition flex flex-col items-center gap-1.5 ${
                    isSelected
                      ? 'bg-white ring-2 ring-[#7C3AED] shadow-sm'
                      : 'hover:bg-white/80'
                  }`}
                >
                  <span className="text-[9px] font-mono font-bold text-[#0A0A0B]">
                    {bar.gross > 0 ? `${Math.round(bar.gross / 1000)}rb` : '0'}
                  </span>
                  <div className="h-[116px] flex items-end justify-center gap-1 w-full">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: grossH }}
                      className="w-3.5 rounded-t-md bg-gradient-to-t from-[#7C3AED] to-[#EC4899]"
                    />
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: profitH }}
                      className="w-2.5 rounded-t-md bg-[#0F9D76]"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-[#52525B] truncate max-w-full">{bar.label}</span>
                  <span className="text-[9px] text-[#737373]">{bar.count} ord</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sub-Navigation for Detailed Breakdowns */}
      <div className="flex flex-wrap gap-2 border-b border-black/[0.06] pb-3">
        {(
          [
            { id: 'shareholders', label: 'Pemilik Saham (60/40)', icon: Crown },
            { id: 'workers', label: `Per Worker / Pelaksana (${workerStats.length})`, icon: Users },
            { id: 'allocations', label: 'Pos Kas, Darurat, Ops, Referral & Unit', icon: PieChart },
            { id: 'transactions', label: `Tabel Transaksi Rinci (${filteredSplits.length})`, icon: Table2 },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = detailView === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setDetailView(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                active
                  ? 'bg-aura-gradient text-white shadow-sm'
                  : 'bg-[#F7F7F5] text-[#52525B] hover:text-[#0A0A0B]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ============================================================
          VIEW A: RINCIAN PER PEMILIK SAHAM (SHAREHOLDERS 60% / 40%)
         ============================================================ */}
      {detailView === 'shareholders' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pemilik 60% */}
            <div className="p-5 rounded-3xl bg-gradient-to-br from-[#0A0A0B] to-zinc-900 text-white space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-aura-gradient text-white">
                    PEMILIK SAHAM MAYORITAS · 60% PROFIT
                  </span>
                  <h4 className="text-base font-display font-bold mt-2">{shareholderStats.owner.name}</h4>
                  <p className="text-[11px] text-zinc-400">Pendiri & Pengendali Kebijakan ANARA</p>
                </div>
                <Crown className="w-6 h-6 text-[#C6A15B] shrink-0" />
              </div>

              <div className="space-y-2 text-xs pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300">Dividen / Bagi Hasil Profit (60%)</span>
                  <span className="font-mono font-bold text-white">{formatIDR(shareholderStats.owner.profitShare)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-300">
                    Honor Pelaksana Langsung ({shareholderStats.owner.ordersWorked} order)
                  </span>
                  <span className="font-mono font-bold text-white">{formatIDR(shareholderStats.owner.workerHonor)}</span>
                </div>
                <div className="pt-2 border-t border-white/15 flex items-center justify-between text-sm">
                  <span className="font-bold text-violet-300">Total Hak Pemilik ({periodLabel})</span>
                  <span className="font-display font-bold text-lg text-white">
                    {formatIDR(shareholderStats.owner.totalDirect)}
                  </span>
                </div>
              </div>
            </div>

            {/* Mitra 40% */}
            <div className="p-5 rounded-3xl bg-[#F7F7F5] border border-black/[0.08] space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#0F9D76]/15 text-[#0F9D76]">
                    MITRA SAHAM & MANAGER KEUANGAN · 40% PROFIT
                  </span>
                  <h4 className="text-base font-display font-bold text-[#0A0A0B] mt-2">
                    {shareholderStats.partner.name}
                  </h4>
                  <p className="text-[11px] text-[#737373]">Pengelola Kas, Verifikasi Bayar & Unit Edukasi</p>
                </div>
                <Wallet className="w-6 h-6 text-[#0F9D76] shrink-0" />
              </div>

              <div className="space-y-2 text-xs pt-2 border-t border-black/[0.06]">
                <div className="flex items-center justify-between">
                  <span className="text-[#52525B]">Dividen / Bagi Hasil Profit (40%)</span>
                  <span className="font-mono font-bold text-[#0A0A0B]">{formatIDR(shareholderStats.partner.profitShare)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#52525B]">
                    Honor Pelaksana Langsung ({shareholderStats.partner.ordersWorked} order)
                  </span>
                  <span className="font-mono font-bold text-[#0A0A0B]">{formatIDR(shareholderStats.partner.workerHonor)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#737373]">
                  <span>Acuan Honor Peran Bulanan (Fase {activePhase}, dibayar tgl 5)</span>
                  <span className="font-mono font-semibold">{formatIDR(shareholderStats.partner.monthlyRoleHonorRef)}/bln</span>
                </div>
                <div className="pt-2 border-t border-black/10 flex items-center justify-between text-sm">
                  <span className="font-bold text-[#0F9D76]">Total Hak Proyek Mitra ({periodLabel})</span>
                  <span className="font-display font-bold text-lg text-[#0A0A0B]">
                    {formatIDR(shareholderStats.partner.totalDirect)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Visual Proportion Bar of Gross Revenue */}
          {totals.gross > 0 && (
            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0A0A0B]">Proporsi Distribusi Omzet ({formatIDR(totals.gross)})</span>
                <span className="text-[11px] text-[#737373]">Fase {activePhase} Aktif</span>
              </div>
              <div className="w-full h-4 rounded-full overflow-hidden flex bg-zinc-200">
                {[
                  { label: 'Worker', val: totals.worker, color: '#2563EB' },
                  { label: 'Kas Likuid', val: totals.liquidCash, color: '#0F9D76' },
                  { label: 'Darurat', val: totals.emergency, color: '#14B8A6' },
                  { label: 'Operasional', val: totals.ops, color: '#F59E0B' },
                  { label: 'Pemilik 60%', val: totals.owner60, color: '#7C3AED' },
                  { label: 'Mitra 40%', val: totals.partner40, color: '#EC4899' },
                  { label: 'Referral', val: totals.referral, color: '#64748B' },
                ]
                  .filter((x) => x.val > 0)
                  .map((seg) => (
                    <div
                      key={seg.label}
                      style={{ width: `${(seg.val / totals.gross) * 100}%`, backgroundColor: seg.color }}
                      title={`${seg.label}: ${formatIDR(seg.val)} (${((seg.val / totals.gross) * 100).toFixed(1)}%)`}
                    />
                  ))}
              </div>
              <div className="flex flex-wrap gap-3 text-[10px] text-[#52525B]">
                <span><strong style={{ color: '#2563EB' }}>●</strong> Worker ({((totals.worker / totals.gross) * 100).toFixed(1)}%)</span>
                <span><strong style={{ color: '#0F9D76' }}>●</strong> Kas Likuid ({((totals.liquidCash / totals.gross) * 100).toFixed(1)}%)</span>
                <span><strong style={{ color: '#14B8A6' }}>●</strong> Darurat ({((totals.emergency / totals.gross) * 100).toFixed(1)}%)</span>
                <span><strong style={{ color: '#F59E0B' }}>●</strong> Ops ({((totals.ops / totals.gross) * 100).toFixed(1)}%)</span>
                <span><strong style={{ color: '#7C3AED' }}>●</strong> Pemilik 60% ({((totals.owner60 / totals.gross) * 100).toFixed(1)}%)</span>
                <span><strong style={{ color: '#EC4899' }}>●</strong> Mitra 40% ({((totals.partner40 / totals.gross) * 100).toFixed(1)}%)</span>
                {totals.referral > 0 && (
                  <span><strong style={{ color: '#64748B' }}>●</strong> Referral ({((totals.referral / totals.gross) * 100).toFixed(1)}%)</span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          VIEW B: RINCIAN PER WORKER / PELAKSANA
         ============================================================ */}
      {detailView === 'workers' && (
        <div className="space-y-3">
          {workerStats.length === 0 ? (
            <p className="text-xs text-[#737373] py-6 text-center">Belum ada data pelaksana pada periode ini.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {workerStats.map((w) => {
                const pct = totals.worker > 0 ? Math.round((w.honorTotal / totals.worker) * 100) : 0;
                return (
                  <div
                    key={w.name}
                    className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0A0A0B]">{w.name}</p>
                        <span className="text-[10px] font-semibold text-[#7C3AED]">{w.roleTag}</span>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-display font-bold text-[#0F9D76]">{formatIDR(w.honorTotal)}</p>
                        <p className="text-[10px] text-[#737373]">{w.orders} order · {pct}% total honor</p>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                      <div className="h-full bg-aura-gradient rounded-full" style={{ width: `${pct}%` }} />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                      <span>Omzet proyek ditangani: <strong>{formatIDR(w.grossHandled)}</strong></span>
                      <span className="uppercase text-[10px] font-mono text-[#737373]">
                        {Array.from(w.units).join(', ')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          VIEW C: POS KAS, DANA DARURAT, OPS, REFERRAL & UNIT
         ============================================================ */}
      {detailView === 'allocations' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Left: Pos Dana & Dana Darurat Progress */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#737373] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0F9D76]" /> Pos Perusahaan & Akumulasi Dana Darurat
            </h4>

            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#52525B]">Kas Usaha Likuid ({periodLabel})</span>
                <strong className="font-mono text-[#0A0A0B]">{formatIDR(totals.liquidCash)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#52525B]">Kunci Dana Darurat 20% ({periodLabel})</span>
                <strong className="font-mono text-[#0F9D76]">{formatIDR(totals.emergency)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#52525B]">Anggaran Operasional ({periodLabel})</span>
                <strong className="font-mono text-[#0A0A0B]">{formatIDR(totals.ops)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#52525B]">Komisi Referral ({periodLabel})</span>
                <strong className="font-mono text-[#0A0A0B]">{formatIDR(totals.referral)}</strong>
              </div>

              <div className="pt-3 border-t border-black/10 space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-[#0A0A0B]">Total Akumulasi Dana Darurat (Semua Waktu)</span>
                  <span className="font-mono font-bold text-[#0F9D76]">
                    {formatIDR(allTimeBalances.darurat)} / {formatIDR(emergencyCap)}
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className="h-full bg-[#0F9D76] rounded-full"
                    style={{ width: `${Math.min(100, Math.round((allTimeBalances.darurat / Math.max(1, emergencyCap)) * 100))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-[#737373]">
                  <span>Saldo Buku Kas Total: <strong>{formatIDR(allTimeBalances.kas)}</strong></span>
                  <span>{Math.min(100, Math.round((allTimeBalances.darurat / Math.max(1, emergencyCap)) * 100))}% tercapai</span>
                </div>
              </div>
            </div>

            {/* Referral List */}
            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2">
              <div className="text-xs font-bold text-[#0A0A0B]">Rincian Komisi Referral ({referralStats.length} perujuk)</div>
              {referralStats.length === 0 ? (
                <p className="text-[11px] text-[#737373]">Tidak ada transaksi referral pada periode {periodLabel}.</p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {referralStats.map((r) => (
                    <div key={r.name} className="flex items-center justify-between p-2 rounded-xl bg-white border border-black/[0.05]">
                      <span>
                        <strong>{r.name}</strong> <span className="text-[#737373]">({r.orders} order)</span>
                      </span>
                      <span className="font-mono font-bold text-[#7C3AED]">{formatIDR(r.totalCommission)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Per Unit Performance */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#737373] flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#7C3AED]" /> Kontribusi Per Unit Bisnis ANARA
            </h4>
            <div className="space-y-2.5">
              {unitStats.map((u) => (
                <div key={u.unit} className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0A0A0B] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: u.color }} />
                      {u.label}
                    </span>
                    <span className="font-display font-bold text-[#0A0A0B]">{formatIDR(u.gross)}</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-200 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${u.sharePct}%`, backgroundColor: u.color }} />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#737373]">
                    <span>{u.orders} order · {u.sharePct}% omzet</span>
                    <span>Honor Worker: <strong>{formatIDR(u.worker)}</strong> · Profit: <strong>{formatIDR(u.profit)}</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          VIEW D: TABEL TRANSAKSI RINCI
         ============================================================ */}
      {detailView === 'transactions' && (
        <div className="overflow-x-auto">
          {filteredSplits.length === 0 ? (
            <p className="text-xs text-[#737373] py-6 text-center">
              Belum ada transaksi lunas pada periode {periodLabel}.
            </p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 text-[10px] uppercase text-[#737373]">
                  <th className="py-2.5 pr-3">Tanggal (WIB)</th>
                  <th className="py-2.5 pr-3">Order & Klien</th>
                  <th className="py-2.5 pr-3">Pelaksana</th>
                  <th className="py-2.5 pr-3 text-right">Omzet</th>
                  <th className="py-2.5 pr-3 text-right">Worker</th>
                  <th className="py-2.5 pr-3 text-right">Kas+Darurat</th>
                  <th className="py-2.5 pr-3 text-right">Ops</th>
                  <th className="py-2.5 pr-3 text-right">Pemilik 60%</th>
                  <th className="py-2.5 text-right">Mitra 40%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {filteredSplits.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F7F7F5]/70">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-[11px] text-[#52525B]">{s.wib.display}</td>
                    <td className="py-2.5 pr-3">
                      <span className="font-mono font-bold text-[#7C3AED]">{s.order_number}</span>
                      <div className="text-[11px] text-[#0A0A0B] font-semibold">
                        {s.client_name || '-'} · <span className="text-[#737373] font-normal">{s.package_name || s.unit.toUpperCase()}</span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px]">{s.assignee_name}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-[#0A0A0B]">{formatIDR(s.gross_amount)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{formatIDR(s.worker_amount)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-[#0F9D76]">{formatIDR(s.cash_amount)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono">{formatIDR(s.ops_amount)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-[#7C3AED]">{formatIDR(s.owner_profit_60)}</td>
                    <td className="py-2.5 text-right font-mono font-bold text-[#EC4899]">{formatIDR(s.partner_profit_40)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-black/15 bg-[#F7F7F5] font-bold">
                  <td colSpan={3} className="py-3 pl-2 pr-3">
                    TOTAL ({filteredSplits.length} TRANSAKSI · {periodLabel.toUpperCase()})
                  </td>
                  <td className="py-3 pr-3 text-right font-mono">{formatIDR(totals.gross)}</td>
                  <td className="py-3 pr-3 text-right font-mono">{formatIDR(totals.worker)}</td>
                  <td className="py-3 pr-3 text-right font-mono text-[#0F9D76]">{formatIDR(totals.cash)}</td>
                  <td className="py-3 pr-3 text-right font-mono">{formatIDR(totals.ops)}</td>
                  <td className="py-3 pr-3 text-right font-mono text-[#7C3AED]">{formatIDR(totals.owner60)}</td>
                  <td className="py-3 pr-2 text-right font-mono text-[#EC4899]">{formatIDR(totals.partner40)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}
    </div>
  );
};
