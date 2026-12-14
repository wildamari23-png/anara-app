import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Copy,
  Star,
  CheckCircle2,
  Clock,
  Sparkles,
  X,
  Save,
  RotateCcw,
  Layers,
  Tag,
} from 'lucide-react';
import { api } from '../lib/api';
import { PackageItem, UnitType } from '../lib/types';
import { UNIT_META, formatIDR } from '../lib/format';

interface ServiceCatalogManagerProps {
  packages: PackageItem[];
  onNotify: (type: 'ok' | 'err', text: string) => void;
  onRefresh: () => Promise<void>;
}

interface EditorFormState {
  id: string | null;
  unit: UnitType;
  name: string;
  tagline: string;
  description: string;
  priceMode: 'fixed' | 'range';
  price_min: string;
  price_max: string;
  dp_scheme: '50/50' | '30/70' | '100/0';
  est_days: string;
  revisions_included: string;
  deliverables: string[];
  is_featured: boolean;
  is_active: boolean;
  sort_order: string;
}

const EMPTY_FORM: EditorFormState = {
  id: null,
  unit: 'edukasi',
  name: '',
  tagline: '',
  description: '',
  priceMode: 'range',
  price_min: '150000',
  price_max: '450000',
  dp_scheme: '50/50',
  est_days: '3',
  revisions_included: '2',
  deliverables: ['Pengerjaan rapi & transparan', 'Privasi dokumen terjaga 100%'],
  is_featured: false,
  is_active: true,
  sort_order: '20',
};

const QUICK_PRESETS: Array<{ label: string; data: Partial<EditorFormState> }> = [
  {
    label: '+ Cek Turnitin',
    data: {
      unit: 'edukasi',
      name: 'Cek Plagiasi Turnitin No-Repository',
      tagline: 'Hasil PDF resmi Turnitin 15–30 menit, aman tidak masuk database kampus.',
      description: 'Cek similarity index menggunakan akun Turnitin No-Repository resmi sehingga naskah aman tidak tersimpan di repositori.',
      priceMode: 'fixed',
      price_min: '15000',
      price_max: '15000',
      dp_scheme: '100/0',
      est_days: '1',
      revisions_included: '0',
      deliverables: ['Laporan PDF Turnitin resmi lengkap highlight', '100% No-Repository (aman cek berulang)', 'Proses cepat 15–30 menit', 'Privasi naskah mutlak'],
      is_featured: true,
    },
  },
  {
    label: '+ Parafrase Turnitin',
    data: {
      unit: 'edukasi',
      name: 'Jasa Parafrase & Penurunan Skor Turnitin',
      tagline: 'Parafrase manual akademik yang menjaga makna ilmiah + bonus cek ulang Turnitin.',
      description: 'Penurunan skor plagiasi secara manual & akademik sesuai target kampus (<15–20%) tanpa merusak sitasi.',
      priceMode: 'range',
      price_min: '150000',
      price_max: '750000',
      dp_scheme: '50/50',
      est_days: '3',
      revisions_included: '2',
      deliverables: ['Parafrase manual akademik (bukan spin)', 'Menjaga istilah teknis & kutipan', 'Gratis cek ulang Turnitin No-Repository', '2 putaran revisi bahasa'],
      is_featured: true,
    },
  },
  {
    label: '+ Olah Data SPSS/PLS',
    data: {
      unit: 'edukasi',
      name: 'Olah Data Statistik & Interpretasi (SPSS / SmartPLS)',
      tagline: 'Uji statistik akurat lengkap dengan tabel output & narasi pembahasan Bab 4.',
      description: 'Pendampingan olah data penelitian menggunakan SPSS, SmartPLS, atau JASP lengkap dengan interpretasi siap sidang.',
      priceMode: 'range',
      price_min: '350000',
      price_max: '1200000',
      dp_scheme: '50/50',
      est_days: '4',
      revisions_included: '2',
      deliverables: ['Uji validitas, reliabilitas & asumsi klasik', 'Regresi, ANOVA, atau SEM-PLS', 'Tabel rapi siap tempel ke Bab 4 + narasi', 'Sesi penjelasan hasil & 2x revisi'],
      is_featured: true,
    },
  },
  {
    label: '+ Desain Feed IG',
    data: {
      unit: 'studio',
      name: 'Paket Desain Feed Instagram Profesional (12 Post)',
      tagline: 'Tampilan feed estetik, konsisten dengan logo resmi & siap naikkan omzet.',
      description: 'Pembuatan 12 desain poster feed Instagram rasio 3:4 lengkap dengan caption, hashtag & jadwal upload.',
      priceMode: 'fixed',
      price_min: '450000',
      price_max: '450000',
      dp_scheme: '50/50',
      est_days: '5',
      revisions_included: '2',
      deliverables: ['12 desain feed HD rasio 3:4 konsisten brand', 'Caption & hashtag siap posting', 'File siap upload + 2 putaran revisi'],
      is_featured: false,
    },
  },
];

function parseDeliverables(pkg: PackageItem): string[] {
  if (Array.isArray(pkg.deliverables) && pkg.deliverables.length > 0) return pkg.deliverables;
  if (pkg.deliverables_json) {
    try {
      const arr = JSON.parse(pkg.deliverables_json);
      if (Array.isArray(arr)) return arr.map((x) => String(x));
    } catch {
      // ignore
    }
  }
  return [];
}

export const ServiceCatalogManager: React.FC<ServiceCatalogManagerProps> = ({
  packages,
  onNotify,
  onRefresh,
}) => {
  const [unitFilter, setUnitFilter] = useState<'all' | UnitType | 'inactive'>('all');
  const [search, setSearch] = useState('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<EditorFormState>(EMPTY_FORM);
  const [newDelivText, setNewDelivText] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingPkg, setDeletingPkg] = useState<PackageItem | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      all: packages.length,
      studio: packages.filter((p) => p.unit === 'studio').length,
      edukasi: packages.filter((p) => p.unit === 'edukasi').length,
      tech: packages.filter((p) => p.unit === 'tech').length,
      active: packages.filter((p) => Number(p.is_active) === 1).length,
      inactive: packages.filter((p) => Number(p.is_active) !== 1).length,
    };
  }, [packages]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((p) => {
      if (unitFilter === 'inactive') {
        if (Number(p.is_active) === 1) return false;
      } else if (unitFilter !== 'all' && p.unit !== unitFilter) {
        return false;
      }
      if (!q) return true;
      const hay = `${p.name} ${p.tagline} ${p.description} ${p.unit} ${parseDeliverables(p).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [packages, unitFilter, search]);

  const openCreateModal = (preset?: Partial<EditorFormState>) => {
    setForm({
      ...EMPTY_FORM,
      ...preset,
      id: null,
      deliverables: preset?.deliverables ? [...preset.deliverables] : [...EMPTY_FORM.deliverables],
    });
    setNewDelivText('');
    setEditorOpen(true);
  };

  const openEditModal = (pkg: PackageItem) => {
    setForm({
      id: pkg.id,
      unit: pkg.unit,
      name: pkg.name,
      tagline: pkg.tagline || '',
      description: pkg.description || pkg.tagline || '',
      priceMode: pkg.price_min === pkg.price_max ? 'fixed' : 'range',
      price_min: String(pkg.price_min || 0),
      price_max: String(pkg.price_max || pkg.price_min || 0),
      dp_scheme: pkg.dp_scheme || '50/50',
      est_days: String(pkg.est_days || 3),
      revisions_included: String(pkg.revisions_included ?? 2),
      deliverables: parseDeliverables(pkg),
      is_featured: Number(pkg.is_featured) === 1,
      is_active: Number(pkg.is_active) === 1,
      sort_order: String(pkg.sort_order ?? 20),
    });
    setNewDelivText('');
    setEditorOpen(true);
  };

  const openDuplicateModal = (pkg: PackageItem) => {
    setForm({
      id: null,
      unit: pkg.unit,
      name: `${pkg.name} (Salinan)`,
      tagline: pkg.tagline || '',
      description: pkg.description || pkg.tagline || '',
      priceMode: pkg.price_min === pkg.price_max ? 'fixed' : 'range',
      price_min: String(pkg.price_min || 0),
      price_max: String(pkg.price_max || pkg.price_min || 0),
      dp_scheme: pkg.dp_scheme || '50/50',
      est_days: String(pkg.est_days || 3),
      revisions_included: String(pkg.revisions_included ?? 2),
      deliverables: parseDeliverables(pkg),
      is_featured: false,
      is_active: true,
      sort_order: String((pkg.sort_order ?? 20) + 1),
    });
    setNewDelivText('');
    setEditorOpen(true);
  };

  const addDeliverableChip = () => {
    const t = newDelivText.trim();
    if (!t) return;
    setForm((prev) => ({ ...prev, deliverables: [...prev.deliverables, t] }));
    setNewDelivText('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.tagline.trim()) {
      onNotify('err', 'Nama layanan dan tagline wajib diisi.');
      return;
    }
    const pMin = Math.max(0, Math.round(Number(form.price_min || 0)));
    const pMax = form.priceMode === 'fixed' ? pMin : Math.max(pMin, Math.round(Number(form.price_max || pMin)));
    if (pMin <= 0) {
      onNotify('err', 'Harga minimal harus lebih dari Rp0.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        unit: form.unit,
        name: form.name.trim(),
        tagline: form.tagline.trim(),
        description: form.description.trim() || form.tagline.trim(),
        price_type: (pMin === pMax ? 'fixed' : 'range') as 'fixed' | 'range',
        price_min: pMin,
        price_max: pMax,
        dp_scheme: form.dp_scheme,
        est_days: Math.max(1, Number(form.est_days || 1)),
        revisions_included: Math.max(0, Number(form.revisions_included || 0)),
        deliverables: form.deliverables.map((x) => x.trim()).filter(Boolean),
        is_featured: form.is_featured,
        is_active: form.is_active,
        sort_order: Number(form.sort_order || 20),
      };

      if (form.id) {
        await api.updatePackage(form.id, payload);
        onNotify('ok', `Layanan "${payload.name}" berhasil diperbarui!`);
      } else {
        await api.createPackage(payload);
        onNotify('ok', `Layanan baru "${payload.name}" berhasil ditambahkan ke Katalog!`);
      }
      setEditorOpen(false);
      await onRefresh();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal menyimpan layanan.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickToggle = async (pkg: PackageItem, field: 'is_active' | 'is_featured') => {
    setBusyId(pkg.id);
    try {
      const nextVal = Number(pkg[field]) !== 1;
      await api.updatePackage(pkg.id, { [field]: nextVal });
      onNotify(
        'ok',
        field === 'is_active'
          ? `Layanan "${pkg.name}" ${nextVal ? 'diaktifkan di katalog' : 'disembunyikan'}.`
          : `Layanan "${pkg.name}" ${nextVal ? 'ditandai Unggulan' : 'dilepas dari Unggulan'}.`
      );
      await onRefresh();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal mengubah status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPkg) return;
    setBusyId(deletingPkg.id);
    try {
      await api.deletePackage(deletingPkg.id);
      onNotify('ok', `Layanan "${deletingPkg.name}" dihapus dari katalog.`);
      setDeletingPkg(null);
      await onRefresh();
    } catch (err) {
      onNotify('err', err instanceof Error ? err.message : 'Gagal menghapus layanan.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Instant Action Toolbar */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-black/[0.06] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-label text-[#7C3AED] font-bold">
              MANAJEMEN KATALOG LAYANAN CANGGIH
            </span>
            <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5 flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#7C3AED]" /> Kelola Layanan & Harga ANARA ({counts.active}/{counts.all} Aktif)
            </h2>
            <p className="text-xs text-[#737373] mt-0.5">
              Tambah, edit penuh, duplikat, atur fitur, atau sembunyikan layanan katalog — perubahan langsung tampil di halaman pelanggan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-aura-gradient text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#7C3AED]/20 hover:opacity-95 active:scale-[0.98] transition shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Layanan Baru</span>
          </button>
        </div>

        {/* Quick Template Presets */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[10px] font-bold text-[#737373] uppercase tracking-wider mr-1">
            Templat Cepat:
          </span>
          {QUICK_PRESETS.map((pr) => (
            <button
              key={pr.label}
              type="button"
              onClick={() => openCreateModal(pr.data)}
              className="px-3 py-1.5 rounded-full bg-[#F7F7F5] hover:bg-[#7C3AED]/10 hover:text-[#7C3AED] border border-black/[0.06] text-[11px] font-semibold text-[#52525B] transition"
            >
              {pr.label}
            </button>
          ))}
        </div>

        {/* Filter Pills + Search */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-2 border-t border-black/[0.05]">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: `Semua (${counts.all})` },
                { id: 'edukasi', label: `Edukasi (${counts.edukasi})` },
                { id: 'studio', label: `Studio (${counts.studio})` },
                { id: 'tech', label: `Tech (${counts.tech})` },
                { id: 'inactive', label: `Nonaktif (${counts.inactive})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setUnitFilter(f.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  unitFilter === f.id
                    ? 'bg-[#0A0A0B] text-white shadow-xs'
                    : 'bg-[#F7F7F5] text-[#52525B] hover:bg-zinc-200/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative md:w-72">
            <Search className="w-3.5 h-3.5 text-[#737373] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari layanan (mis. turnitin, parafrase, web)..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs focus:bg-white focus:border-[#7C3AED] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#737373] hover:text-[#0A0A0B]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modern Service Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-black/[0.06] space-y-2">
          <p className="text-sm font-bold text-[#0A0A0B]">Tidak ada layanan yang cocok.</p>
          <p className="text-xs text-[#737373]">Coba ubah kata kunci pencarian atau klik "Tambah Layanan Baru".</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((pkg) => {
            const meta = UNIT_META[pkg.unit] || UNIT_META.studio;
            const delivs = parseDeliverables(pkg);
            const active = Number(pkg.is_active) === 1;
            const featured = Number(pkg.is_featured) === 1;
            const isBusy = busyId === pkg.id;

            return (
              <motion.div
                key={pkg.id}
                layout
                className={`bg-white rounded-3xl p-5 border transition flex flex-col justify-between gap-4 ${
                  active
                    ? 'border-black/[0.07] hover:border-black/20 shadow-xs'
                    : 'border-dashed border-zinc-300 opacity-70 bg-zinc-50/70'
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full"
                        style={{ backgroundColor: `${meta.color}18`, color: meta.color }}
                      >
                        {meta.short}
                      </span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F7F7F5] text-[#52525B] border border-black/[0.06]">
                        {pkg.dp_scheme === '100/0' ? 'Tanpa DP (100%)' : `DP ${pkg.dp_scheme}`}
                      </span>
                      {featured && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" /> Unggulan
                        </span>
                      )}
                      {!active && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-zinc-200 text-zinc-700">
                          Disembunyikan
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickToggle(pkg, 'is_featured')}
                      title={featured ? 'Lepas dari Unggulan' : 'Tandai sebagai Unggulan'}
                      className={`p-1.5 rounded-full border transition ${
                        featured
                          ? 'bg-amber-50 border-amber-300 text-amber-500'
                          : 'bg-white border-black/10 text-zinc-400 hover:text-amber-500'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${featured ? 'fill-amber-500' : ''}`} />
                    </button>
                  </div>

                  {/* Title, Tagline & Price */}
                  <div>
                    <h3 className="text-base font-display font-bold text-[#0A0A0B] leading-snug">{pkg.name}</h3>
                    <p className="text-xs text-[#52525B] mt-1 line-clamp-2">{pkg.tagline}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                    <div>
                      <span className="text-[10px] text-[#737373] block">Harga Katalog (Bisa Nego)</span>
                      <span className="text-sm font-display font-bold text-[#0A0A0B]">
                        {pkg.price_min === pkg.price_max
                          ? formatIDR(pkg.price_min)
                          : `${formatIDR(pkg.price_min)} – ${formatIDR(pkg.price_max)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-[#52525B] font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#7C3AED]" /> {pkg.est_days} hari
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <RotateCcw className="w-3.5 h-3.5 text-[#0F9D76]" /> {pkg.revisions_included}x revisi
                      </span>
                    </div>
                  </div>

                  {/* Deliverables Preview */}
                  {delivs.length > 0 && (
                    <div className="space-y-1">
                      {delivs.slice(0, 3).map((d, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-[11px] text-[#52525B]">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#0F9D76] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{d}</span>
                        </div>
                      ))}
                      {delivs.length > 3 && (
                        <span className="text-[10px] font-semibold text-[#7C3AED] pl-5">
                          +{delivs.length - 3} fasilitas lainnya
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Action Bar */}
                <div className="pt-3 border-t border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(pkg)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit Lengkap
                    </button>
                    <button
                      type="button"
                      onClick={() => openDuplicateModal(pkg)}
                      title="Duplikat layanan ini sebagai templat"
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#F7F7F5] text-[#0A0A0B] border border-black/10 text-xs font-semibold hover:bg-zinc-200/70 transition"
                    >
                      <Copy className="w-3.5 h-3.5" /> Duplikat
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickToggle(pkg, 'is_active')}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                        active
                          ? 'bg-[#0F9D76]/10 text-[#0F9D76] border-[#0F9D76]/25 hover:bg-[#0F9D76]/20'
                          : 'bg-zinc-200 text-zinc-700 border-zinc-300 hover:bg-zinc-300'
                      }`}
                    >
                      {active ? 'Aktif' : 'Nonaktif'}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeletingPkg(pkg)}
                      title="Hapus layanan"
                      className="p-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70 hover:bg-rose-100 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ============================================================
          FULL-FEATURED ADD / EDIT SERVICE MODAL
         ============================================================ */}
      <AnimatePresence>
        {editorOpen && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !saving && setEditorOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 40, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 40, scale: 0.97 }}
              className="relative z-10 w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-black/[0.08]"
            >
              <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-6 py-4 border-b border-black/[0.07] flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-label text-[#7C3AED] font-bold">
                    {form.id ? 'EDIT LAYANAN KATALOG' : 'TAMBAH LAYANAN BARU'}
                  </span>
                  <h3 className="text-base font-display font-bold text-[#0A0A0B]">
                    {form.id ? form.name || 'Ubah Detail Layanan' : 'Buat Paket Layanan ANARA'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !saving && setEditorOpen(false)}
                  className="p-2 rounded-full bg-zinc-100 hover:bg-zinc-200 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-6 space-y-5 text-xs">
                {/* 1. Visual Unit Picker */}
                <div>
                  <label className="block font-bold text-[#0A0A0B] mb-2">1. Pilih Pilar Layanan ANARA *</label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['studio', 'edukasi', 'tech'] as UnitType[]).map((u) => {
                      const m = UNIT_META[u];
                      const selected = form.unit === u;
                      return (
                        <button
                          key={u}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, unit: u }))}
                          className={`p-3 rounded-2xl border text-left transition ${
                            selected
                              ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-md'
                              : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/[0.07] hover:border-black/20'
                          }`}
                        >
                          <span
                            className="inline-block w-2.5 h-2.5 rounded-full mb-1.5"
                            style={{ backgroundColor: m.color }}
                          />
                          <div className="font-bold text-xs">{m.short}</div>
                          <div className={`text-[10px] mt-0.5 ${selected ? 'text-zinc-300' : 'text-[#737373]'}`}>
                            {u === 'studio' ? 'Video, Desain, Audio' : u === 'edukasi' ? 'Turnitin, Skripsi, Data' : 'Web, App, Flipbook'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Identitas & Deskripsi */}
                <div className="space-y-3">
                  <div>
                    <label className="block font-bold text-[#0A0A0B] mb-1">Nama Layanan *</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Contoh: Cek Plagiasi Turnitin No-Repository"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#0A0A0B] mb-1">Tagline Singkat (1 Baris Menarik) *</label>
                    <input
                      type="text"
                      required
                      value={form.tagline}
                      onChange={(e) => setForm((prev) => ({ ...prev, tagline: e.target.value }))}
                      placeholder="Contoh: Hasil PDF resmi Turnitin 15–30 menit, aman tidak masuk database kampus."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#0A0A0B] mb-1">Deskripsi Lengkap</label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="Jelaskan detail cakupan layanan, metode kerja, dan jaminan kualitas..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none resize-none"
                    />
                  </div>
                </div>

                {/* 3. Harga & Skema Pembayaran */}
                <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0A0A0B] flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-[#7C3AED]" /> Pengaturan Harga & Skema DP
                    </span>
                    <div className="inline-flex rounded-xl bg-white p-0.5 border border-black/10">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({ ...prev, priceMode: 'fixed', price_max: prev.price_min }))
                        }
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                          form.priceMode === 'fixed' ? 'bg-[#0A0A0B] text-white' : 'text-[#52525B]'
                        }`}
                      >
                        Harga Tetap
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, priceMode: 'range' }))}
                        className={`px-3 py-1 rounded-lg text-[11px] font-bold transition ${
                          form.priceMode === 'range' ? 'bg-[#0A0A0B] text-white' : 'text-[#52525B]'
                        }`}
                      >
                        Rentang Harga
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold mb-1">
                        {form.priceMode === 'fixed' ? 'Harga Resmi (Rp) *' : 'Harga Mulai Dari (Rp) *'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1000}
                        step={1000}
                        value={form.price_min}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            price_min: e.target.value,
                            price_max: prev.priceMode === 'fixed' ? e.target.value : prev.price_max,
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold"
                      />
                      <span className="text-[10px] text-[#0F9D76] font-semibold mt-0.5 block">
                        Preview: {formatIDR(Number(form.price_min || 0))}
                      </span>
                    </div>

                    {form.priceMode === 'range' && (
                      <div>
                        <label className="block font-semibold mb-1">Harga Maksimal (Rp) *</label>
                        <input
                          type="number"
                          required
                          min={Number(form.price_min || 1000)}
                          step={1000}
                          value={form.price_max}
                          onChange={(e) => setForm((prev) => ({ ...prev, price_max: e.target.value }))}
                          className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold"
                        />
                        <span className="text-[10px] text-[#7C3AED] font-semibold mt-0.5 block">
                          Preview: {formatIDR(Math.max(Number(form.price_min || 0), Number(form.price_max || 0)))}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block font-semibold mb-1">Skema DP</label>
                      <select
                        value={form.dp_scheme}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, dp_scheme: e.target.value as '50/50' | '30/70' | '100/0' }))
                        }
                        className="w-full px-2.5 py-2.5 rounded-xl bg-white border border-black/10 font-semibold"
                      >
                        <option value="50/50">DP 50/50</option>
                        <option value="30/70">DP 30/70</option>
                        <option value="100/0">Tanpa DP (100%)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Est. Hari Kerja</label>
                      <input
                        type="number"
                        min={1}
                        value={form.est_days}
                        onChange={(e) => setForm((prev) => ({ ...prev, est_days: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold mb-1">Jumlah Revisi</label>
                      <input
                        type="number"
                        min={0}
                        value={form.revisions_included}
                        onChange={(e) => setForm((prev) => ({ ...prev, revisions_included: e.target.value }))}
                        className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. Interactive Deliverables Chip Editor */}
                <div className="space-y-2.5">
                  <label className="block font-bold text-[#0A0A0B]">
                    Daftar Fasilitas / Yang Didapat Klien ({form.deliverables.length} poin)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newDelivText}
                      onChange={(e) => setNewDelivText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addDeliverableChip();
                        }
                      }}
                      placeholder="Ketik 1 poin fasilitas lalu tekan Enter atau klik Tambah..."
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addDeliverableChip}
                      className="px-4 py-2.5 rounded-xl bg-[#0A0A0B] text-white font-bold hover:bg-zinc-800 transition shrink-0"
                    >
                      + Tambah
                    </button>
                  </div>

                  {form.deliverables.length > 0 && (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {form.deliverables.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F7F5] border border-black/[0.06]"
                        >
                          <span className="flex items-center gap-2 text-[#0A0A0B]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0F9D76] shrink-0" />
                            <span>{item}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                deliverables: prev.deliverables.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 rounded-lg text-rose-600 hover:bg-rose-100 shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 5. Status & Toggles */}
                <div className="flex flex-wrap items-center gap-5 pt-2 border-t border-black/[0.06]">
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                      className="w-4 h-4 accent-[#0F9D76]"
                    />
                    <span>Tampilkan di Katalog Publik (Aktif)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_featured}
                      onChange={(e) => setForm((prev) => ({ ...prev, is_featured: e.target.checked }))}
                      className="w-4 h-4 accent-amber-500"
                    />
                    <span>Tandai Layanan Unggulan</span>
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-black/[0.06]">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setEditorOpen(false)}
                    className="px-4 py-2.5 rounded-xl bg-[#F7F7F5] text-[#52525B] font-semibold hover:bg-zinc-200 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 rounded-xl bg-aura-gradient text-white font-bold inline-flex items-center gap-2 shadow-md shadow-[#7C3AED]/20 hover:opacity-95 disabled:opacity-50 transition"
                  >
                    {saving ? <Sparkles className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{saving ? 'Menyimpan...' : form.id ? 'Simpan Perubahan' : 'Tambahkan ke Katalog'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingPkg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeletingPkg(null)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative z-10 w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-black/10 space-y-4"
            >
              <h3 className="text-base font-display font-bold text-[#0A0A0B]">Hapus Layanan dari Katalog?</h3>
              <p className="text-xs text-[#52525B] leading-relaxed">
                Layanan <strong>{deletingPkg.name}</strong> akan dihapus permanen dari daftar katalog. Order lama yang sudah memakai layanan ini tetap aman di riwayat.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingPkg(null)}
                  className="px-4 py-2 rounded-xl bg-zinc-100 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition"
                >
                  Ya, Hapus Layanan
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
