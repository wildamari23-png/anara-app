import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  KeyRound,
  Settings2,
  Package,
  ShieldCheck,
  Power,
  Plus,
  Save,
  Lock,
  CheckCircle2,
  CreditCard,
  Copy,
  Mail,
  Send,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../lib/api';
import { AuthUser, PackageItem } from '../lib/types';
import { UNIT_META, formatIDR } from '../lib/format';

interface UserAccountRow {
  id: string;
  username: string;
  name: string;
  role: string;
  title: string;
  unit: string;
  whatsapp: string | null;
  email: string | null;
  is_active: number;
  failed_attempts: number;
  locked_until: string | null;
  created_at: string;
}

interface OwnerControlPanelProps {
  user: AuthUser;
  settings: Record<string, string>;
  packages: PackageItem[];
  onNotify: (type: 'ok' | 'err', text: string) => void;
  onRefresh: () => Promise<void>;
}

export const OwnerControlPanel: React.FC<OwnerControlPanelProps> = ({
  user,
  settings,
  packages,
  onNotify,
  onRefresh,
}) => {
  const isOwner = user.role === 'owner';
  const canManagePackages = user.role === 'owner' || user.role === 'social_admin';
  const [subTab, setSubTab] = useState<'users' | 'setup' | 'gateway' | 'packages' | 'security'>(
    isOwner ? 'users' : canManagePackages ? 'packages' : 'security'
  );

  // Payment Gateway config state
  const [pgProvider, setPgProvider] = useState(settings.pg_provider || 'manual');
  const [pgMode, setPgMode] = useState(settings.pg_mode || 'sandbox');
  const [pgMerchantCode, setPgMerchantCode] = useState(settings.pg_merchant_code || '');
  const [pgApiKey, setPgApiKey] = useState(settings.pg_api_key || '');
  const [pgPrivateKey, setPgPrivateKey] = useState(settings.pg_private_key || '');

  // Customer Email Notification config state (Brevo / Resend free tiers)
  const [emailProvider, setEmailProvider] = useState(settings.email_provider || 'none');
  const [emailFrom, setEmailFrom] = useState(settings.email_from || '');
  const [emailFromName, setEmailFromName] = useState(settings.email_from_name || 'ANARA Beyond Value');
  const [emailApiKey, setEmailApiKey] = useState(settings.email_api_key || '');
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Owner Reset Test Data state
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetIncludeExpenses, setResetIncludeExpenses] = useState(true);
  const [resettingAll, setResettingAll] = useState(false);

  // Users state (Owner only)
  const [users, setUsers] = useState<UserAccountRow[]>([]);
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetNewPw, setResetNewPw] = useState('');

  // Create new worker/user form
  const [uName, setUName] = useState('');
  const [uUsername, setUUsername] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uPassword, setUPassword] = useState('');
  const [uRole, setURole] = useState<'worker' | 'social_admin' | 'partner'>('worker');
  const [uUnit, setUUnit] = useState('studio');
  const [uTitle, setUTitle] = useState('Pekerja Lepas · Produksi');
  const [uWa, setUWa] = useState('');
  const [uHonor, setUHonor] = useState('350000');

  // Own password change form
  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Full App Setup form
  const [appWa, setAppWa] = useState(settings.official_whatsapp || '0858-1169-9699');
  const [appWaUrl, setAppWaUrl] = useState(settings.official_wa_url || 'https://wa.me/6285811699699');
  const [appAddr, setAppAddr] = useState(
    settings.office_address || 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat'
  );
  const [payChannel, setPayChannel] = useState(settings.bank_name || 'QRIS Resmi ANARA (Anara studio)');
  const [payNumber, setPayNumber] = useState(settings.bank_account_number || 'NMID: ID1025433565310 (A01)');
  const [payHolder, setPayHolder] = useState(settings.bank_account_holder || 'Anara studio · Satu QRIS Untuk Semua');
  const [activePhase, setActivePhase] = useState(settings.active_phase || '1');
  const [targetMin, setTargetMin] = useState(settings.target_minimal_2027_monthly || '6500000');
  const [targetOpt, setTargetOpt] = useState(settings.target_optimal_2027_monthly || '14000000');
  const [recruitOpen, setRecruitOpen] = useState(settings.recruitment_open || '0');

  // Package editing & creation
  const [pkgEdits, setPkgEdits] = useState<
    Record<string, { price_min: number; price_max: number; dp_scheme: string; est_days: number; is_active: number }>
  >({});
  const [npUnit, setNpUnit] = useState<'studio' | 'edukasi' | 'tech'>('studio');
  const [npName, setNpName] = useState('');
  const [npTagline, setNpTagline] = useState('');
  const [npMin, setNpMin] = useState('300000');
  const [npMax, setNpMax] = useState('300000');
  const [npDp, setNpDp] = useState<'50/50' | '30/70' | '100/0'>('100/0');
  const [npDays, setNpDays] = useState('5');
  const [npDeliv, setNpDeliv] = useState('Hasil akhir resolusi tinggi\n2 putaran revisi dalam lingkup');

  const loadUsers = async () => {
    if (!isOwner) return;
    try {
      const res = await api.getUsers();
      setUsers(res.users);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadUsers();
  }, [isOwner]);

  useEffect(() => {
    setAppWa(settings.official_whatsapp || '0858-1169-9699');
    setAppWaUrl(settings.official_wa_url || 'https://wa.me/6285811699699');
    setAppAddr(settings.office_address || 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat');
    setPayChannel(settings.bank_name || 'QRIS Resmi ANARA (Anara studio)');
    setPayNumber(settings.bank_account_number || 'NMID: ID1025433565310 (A01)');
    setPayHolder(settings.bank_account_holder || 'Anara studio · Satu QRIS Untuk Semua');
    setActivePhase(settings.active_phase || '1');
    setTargetMin(settings.target_minimal_2027_monthly || '6500000');
    setTargetOpt(settings.target_optimal_2027_monthly || '14000000');
    setRecruitOpen(settings.recruitment_open || '0');
    setPgProvider(settings.pg_provider || 'manual');
    setPgMode(settings.pg_mode || 'sandbox');
    setPgMerchantCode(settings.pg_merchant_code || '');
    setPgApiKey(settings.pg_api_key || '');
    setPgPrivateKey(settings.pg_private_key || '');
    setEmailProvider(settings.email_provider || 'none');
    setEmailFrom(settings.email_from || '');
    setEmailFromName(settings.email_from_name || 'ANARA Beyond Value');
    setEmailApiKey(settings.email_api_key || '');
  }, [settings]);

  useEffect(() => {
    const map: Record<
      string,
      { price_min: number; price_max: number; dp_scheme: string; est_days: number; is_active: number }
    > = {};
    for (const p of packages) {
      map[p.id] = {
        price_min: p.price_min,
        price_max: p.price_max,
        dp_scheme: p.dp_scheme,
        est_days: p.est_days,
        is_active: p.is_active,
      };
    }
    setPkgEdits(map);
  }, [packages]);

  const roleBadge = (r: string) => {
    if (r === 'owner') return 'Pemilik';
    if (r === 'partner') return 'Manager Keuangan';
    if (r === 'social_admin') return 'Admin Medsos';
    return 'Pekerja Lepas';
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {isOwner && (
          <>
            <button
              onClick={() => setSubTab('users')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition ${
                subTab === 'users' ? 'bg-[#0A0A0B] text-white' : 'bg-white border border-black/[0.07] text-[#737373]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Kelola User & Pekerja ({users.length})</span>
            </button>
            <button
              onClick={() => setSubTab('setup')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition ${
                subTab === 'setup' ? 'bg-[#0A0A0B] text-white' : 'bg-white border border-black/[0.07] text-[#737373]'
              }`}
            >
              <Settings2 className="w-4 h-4" />
              <span>Setup Aplikasi</span>
            </button>
            <button
              onClick={() => setSubTab('gateway')}
              className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition ${
                subTab === 'gateway' ? 'bg-[#0A0A0B] text-white' : 'bg-white border border-black/[0.07] text-[#737373]'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Payment & Email</span>
            </button>
          </>
        )}
        {canManagePackages && (
          <button
            onClick={() => setSubTab('packages')}
            className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition ${
              subTab === 'packages' ? 'bg-[#0A0A0B] text-white' : 'bg-white border border-black/[0.07] text-[#737373]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Paket & Daftar Layanan ({packages.length})</span>
          </button>
        )}
        <button
          onClick={() => setSubTab('security')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition ${
            subTab === 'security' ? 'bg-[#0A0A0B] text-white' : 'bg-white border border-black/[0.07] text-[#737373]'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Ubah Kata Sandi Saya</span>
        </button>
      </div>

      {/* ============================================================
          1. KELOLA USER PEKERJA & RESET PASSWORD (OWNER ONLY)
         ============================================================ */}
      {subTab === 'users' && isOwner && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add New User Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4 h-fit">
            <div>
              <span className="text-[10px] font-label text-[#7C3AED] font-bold">AKUN LOGIN REAL (PBKDF2-SHA256)</span>
              <h2 className="text-base font-display font-bold text-[#0A0A0B] mt-0.5 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#7C3AED]" /> Tambah User Pekerja / Tim
              </h2>
              <p className="text-xs text-[#737373] mt-1">
                Akun yang ditambahkan langsung bisa login sesuai hak akses perannya dan otomatis tercatat di daftar pekerja untuk Kontrak 02.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createUser({
                    name: uName.trim(),
                    username: uUsername.trim().toLowerCase(),
                    email: uEmail.trim() || undefined,
                    password: uPassword,
                    role: uRole,
                    unit: uUnit,
                    title: uTitle.trim() || roleBadge(uRole),
                    whatsapp: uWa.trim(),
                    honor_rate: Number(uHonor || 0),
                  });
                  onNotify('ok', `Akun user "${uName}" (username: ${uUsername.toLowerCase()}) berhasil dibuat!`);
                  setUName('');
                  setUUsername('');
                  setUEmail('');
                  setUPassword('');
                  setUWa('');
                  await loadUsers();
                  await onRefresh();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Gagal membuat akun user.');
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Nama pekerja / tim"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Username Login *</label>
                  <input
                    type="text"
                    required
                    value={uUsername}
                    onChange={(e) => setUUsername(e.target.value.replace(/\s+/g, ''))}
                    placeholder="tanpa spasi, mis. raka"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={uEmail}
                    onChange={(e) => setUEmail(e.target.value)}
                    placeholder="tim@anara.id"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">Peran / Hak Akses *</label>
                  <select
                    value={uRole}
                    onChange={(e) => {
                      const next = e.target.value as 'worker' | 'social_admin' | 'partner';
                      setURole(next);
                      setUTitle(
                        next === 'social_admin'
                          ? 'Admin Media Sosial'
                          : next === 'partner'
                          ? 'Mitra Pengelola'
                          : 'Pekerja Lepas · Produksi'
                      );
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    <option value="worker">Pekerja Lepas / Honorer</option>
                    <option value="social_admin">Admin Media Sosial</option>
                    <option value="partner">Mitra / Keuangan</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Unit Tugas</label>
                  <select
                    value={uUnit}
                    onChange={(e) => setUUnit(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    <option value="studio">ANARA Studio</option>
                    <option value="edukasi">ANARA Edukasi</option>
                    <option value="tech">ANARA Tech</option>
                    <option value="brand">Brand & Medsos</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold mb-1">WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    value={uWa}
                    onChange={(e) => setUWa(e.target.value)}
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Honor Standar (Rp)</label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={uHonor}
                    onChange={(e) => setUHonor(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Jabatan / Keterangan</label>
                <input
                  type="text"
                  value={uTitle}
                  onChange={(e) => setUTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">Kata Sandi Login Awal (Min. 8 Karakter) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={uPassword}
                  onChange={(e) => setUPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-aura-gradient text-white font-semibold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition"
              >
                <UserPlus className="w-4 h-4" />
                <span>Buat Akun User Pekerja</span>
              </button>
            </form>
          </div>

          {/* All Registered Accounts + Password Reset */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
            <div>
              <h2 className="text-base font-display font-bold text-[#0A0A0B]">
                Daftar Akun Aktif & Reset Kata Sandi ({users.length})
              </h2>
              <p className="text-xs text-[#737373]">
                Pemilik dapat mereset kata sandi akun mana pun, membuka kunci login, atau menonaktifkan akses pekerja.
              </p>
            </div>

            <div className="space-y-3">
              {users.map((u) => {
                const isSelf = u.id === user.id;
                const isResetting = resetTargetId === u.id;
                return (
                  <div
                    key={u.id}
                    className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-[#0A0A0B]">{u.name}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-black/10">
                            {roleBadge(u.role)}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              u.is_active ? 'bg-[#0F9D76]/15 text-[#0F9D76]' : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <p className="text-xs text-[#737373]">
                          Username: <strong className="font-mono text-[#0A0A0B]">{u.username}</strong>
                          {u.email ? ` · ${u.email}` : ''} · Unit: {u.unit}
                        </p>
                        {u.whatsapp && <p className="text-[11px] text-[#737373]">WA: {u.whatsapp}</p>}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTargetId(isResetting ? null : u.id);
                            setResetNewPw('');
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0A0A0B] text-white text-[11px] font-semibold hover:bg-zinc-800 transition"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Ubah Sandi</span>
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.toggleUserStatus(u.id, u.is_active !== 1);
                                onNotify('ok', `Status akun ${u.name} diperbarui.`);
                                await loadUsers();
                              } catch (err) {
                                onNotify('err', err instanceof Error ? err.message : 'Gagal mengubah status.');
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ${
                              u.is_active
                                ? 'bg-white text-rose-600 border-rose-200 hover:bg-rose-50'
                                : 'bg-[#0F9D76] text-white border-[#0F9D76]'
                            }`}
                          >
                            <Power className="w-3 h-3" />
                            <span>{u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Owner Password Reset Form */}
                    {isResetting && (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            await api.resetUserPassword(u.id, resetNewPw);
                            onNotify('ok', `Kata sandi untuk "${u.name}" (${u.username}) berhasil diperbarui!`);
                            setResetTargetId(null);
                            setResetNewPw('');
                            await loadUsers();
                          } catch (err) {
                            onNotify('err', err instanceof Error ? err.message : 'Gagal mengubah sandi.');
                          }
                        }}
                        className="pt-2.5 border-t border-black/[0.08] flex flex-col sm:flex-row gap-2"
                      >
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={resetNewPw}
                          onChange={(e) => setResetNewPw(e.target.value)}
                          placeholder={`Sandi baru untuk ${u.username} (min. 8 karakter)`}
                          className="flex-1 px-3 py-2 rounded-xl bg-white border border-black/15 text-xs focus:border-[#7C3AED] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-xl bg-aura-gradient text-white text-xs font-semibold shrink-0"
                        >
                          Simpan Sandi Baru
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          2. SETUP APLIKASI LENGKAP (OWNER ONLY)
         ============================================================ */}
      {subTab === 'setup' && isOwner && (
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-6">
          <div>
            <span className="text-[10px] font-label text-[#7C3AED] font-bold">PENGATURAN PUSAT ANARA</span>
            <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5">
              Setup Aplikasi, Kontak, Pembayaran QRIS & Target 2027
            </h2>
            <p className="text-xs text-[#737373]">
              Semua perubahan langsung tersimpan di basis data dan otomatis berlaku pada katalog, kontrak, invoice, dan dasbor keuangan.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.updateSettings({
                  official_whatsapp: appWa.trim(),
                  official_wa_url: appWaUrl.trim(),
                  office_address: appAddr.trim(),
                  bank_name: payChannel.trim(),
                  bank_account_number: payNumber.trim(),
                  bank_account_holder: payHolder.trim(),
                  active_phase: activePhase,
                  target_minimal_2027_monthly: targetMin,
                  target_optimal_2027_monthly: targetOpt,
                  recruitment_open: recruitOpen,
                });
                onNotify('ok', 'Seluruh konfigurasi Setup Aplikasi ANARA berhasil disimpan!');
                await onRefresh();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Gagal menyimpan setup aplikasi.');
              }
            }}
            className="space-y-6 text-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Identitas & Kontak */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <h3 className="font-bold text-sm text-[#0A0A0B]">Identitas & Kontak Resmi</h3>
                <div>
                  <label className="block font-semibold mb-1">Nomor WhatsApp Resmi (Tampilan)</label>
                  <input
                    type="text"
                    value={appWa}
                    onChange={(e) => setAppWa(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Tautan WhatsApp (https://wa.me/...)</label>
                  <input
                    type="url"
                    value={appWaUrl}
                    onChange={(e) => setAppWaUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Alamat Kantor Resmi</label>
                  <textarea
                    rows={2}
                    value={appAddr}
                    onChange={(e) => setAppAddr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 resize-none"
                  />
                </div>
              </div>

              {/* Pembayaran QRIS / Rekening */}
              <div className="space-y-3 p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <h3 className="font-bold text-sm text-[#0A0A0B]">Kanal Pembayaran Usaha (QRIS / Rekening)</h3>
                <div>
                  <label className="block font-semibold mb-1">Nama Kanal / Merchant</label>
                  <input
                    type="text"
                    value={payChannel}
                    onChange={(e) => setPayChannel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">NMID QRIS / Nomor Rekening</label>
                  <input
                    type="text"
                    value={payNumber}
                    onChange={(e) => setPayNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Atas Nama / Keterangan</label>
                  <input
                    type="text"
                    value={payHolder}
                    onChange={(e) => setPayHolder(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10"
                  />
                </div>
              </div>
            </div>

            {/* Fase Bagi Hasil, Target 2027 & Lowongan */}
            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block font-semibold mb-1">Fase Bagi Hasil Aktif</label>
                <select
                  value={activePhase}
                  onChange={(e) => setActivePhase(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-semibold"
                >
                  <option value="1">Fase 1 · 40/30/15/15 (Honor Rp300rb)</option>
                  <option value="2">Fase 2 · 45/15/15/25 (Honor Rp500rb)</option>
                  <option value="3">Fase 3 · 50/10/15/25 (Honor Rp750rb)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Minimal Bulanan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={targetMin}
                  onChange={(e) => setTargetMin(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Target Optimal Bulanan (Rp)</label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={targetOpt}
                  onChange={(e) => setTargetOpt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Status Lowongan (SOP-011)</label>
                <select
                  value={recruitOpen}
                  onChange={(e) => setRecruitOpen(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10"
                >
                  <option value="0">Tutup (Default)</option>
                  <option value="1">Terbuka (Disetujui Pemilik)</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="px-6 py-3.5 rounded-2xl bg-aura-gradient text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] transition"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Semua Setup Aplikasi</span>
            </button>
          </form>

          {/* OWNER ONLY: Reset / Wipe All Test Orders, Invoices & Finance Transactions */}
          <div className="pt-6 border-t border-rose-200/80">
            <div className="p-5 rounded-3xl bg-rose-50/70 border border-rose-200 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
                    ZONA RESET DATA UJI (KHUSUS PEMILIK)
                  </span>
                  <h3 className="text-base font-display font-bold text-[#0A0A0B] mt-0.5">
                    Hapus Seluruh Data Order, Invoice & Transaksi Uji
                  </h3>
                  <p className="text-xs text-[#52525B] mt-1 leading-relaxed">
                    Gunakan tombol ini untuk mengosongkan seluruh <strong>Order, Invoice, Pembayaran, Kontrak, Berkas Order, Bagi Hasil, Buku Kas, &amp; Settlement</strong> setelah selesai uji coba agar penomoran kembali rapi mulai dari <code>ANR-2026-001</code>.
                  </p>
                  <p className="text-[11px] text-[#0F9D76] font-semibold mt-1.5">
                    ✓ Yang TETAP AMAN &amp; TIDAK DIHAPUS: Akun User &amp; Sandi, Pekerja, Paket Katalog, Midtrans, Email Brevo, &amp; Push Notif HP.
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-[#0A0A0B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={resetIncludeExpenses}
                  onChange={(e) => setResetIncludeExpenses(e.target.checked)}
                  className="accent-rose-600 w-4 h-4"
                />
                <span>Ikut hapus seluruh catatan pengeluaran uji (tabel Pengeluaran)</span>
              </label>

              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                <input
                  type="text"
                  value={resetConfirmText}
                  onChange={(e) => setResetConfirmText(e.target.value)}
                  placeholder='Ketik persis: RESET ANARA'
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white border border-rose-300 font-mono text-xs font-bold text-[#0A0A0B] focus:border-rose-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={resettingAll || resetConfirmText.trim().toUpperCase() !== 'RESET ANARA'}
                  onClick={async () => {
                    setResettingAll(true);
                    try {
                      const res = await api.resetTestData(resetConfirmText.trim(), resetIncludeExpenses);
                      setResetConfirmText('');
                      onNotify('ok', res.message);
                      await onRefresh();
                    } catch (err) {
                      onNotify('err', err instanceof Error ? err.message : 'Gagal mereset data uji.');
                    } finally {
                      setResettingAll(false);
                    }
                  }}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-md disabled:opacity-40 transition shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{resettingAll ? 'Mereset Database...' : 'Hapus Seluruh Order & Invoice'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          2B. PAYMENT GATEWAY OTOMATIS (TRIPAY / DUITKU / MIDTRANS)
         ============================================================ */}
      {subTab === 'gateway' && isOwner && (
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-6">
          <div>
            <span className="text-[10px] font-label text-[#7C3AED] font-bold">
              VERIFIKASI PEMBAYARAN OTOMATIS (GRATIS BIAYA BULANAN)
            </span>
            <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#7C3AED]" /> Payment Gateway Otomatis ANARA
            </h2>
            <p className="text-xs text-[#737373] mt-1 leading-relaxed">
              Begitu klien bayar QRIS / Virtual Account, sistem otomatis menandai <strong>Invoice LUNAS</strong>,
              menjalankan <strong>Auto-Split bagi hasil</strong>, membuka <strong>File Akhir</strong>, dan mengirim{' '}
              <strong>Notifikasi HP</strong> tanpa perlu cek mutasi manual!
            </p>
          </div>

          {/* Comparison Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {(
              [
                {
                  id: 'manual',
                  name: 'QRIS Manual (Default)',
                  badge: 'Gratis 0%',
                  desc: 'QRIS statis Anara studio. Tanpa biaya gateway, konfirmasi oleh Manager Keuangan.',
                },
                {
                  id: 'tripay',
                  name: 'Tripay (Rekomendasi)',
                  badge: 'Rp0/bln · KTP',
                  desc: 'Sangat ramah perorangan (daftar KTP), approval cepat, QRIS otomatis ~0,7% + Rp750.',
                },
                {
                  id: 'duitku',
                  name: 'Duitku',
                  badge: 'Rp0/bln · KTP',
                  desc: 'Tanpa biaya bulanan, dukung perorangan KTP, QRIS ~0,7% & Virtual Account lengkap.',
                },
                {
                  id: 'midtrans',
                  name: 'Midtrans',
                  badge: 'Rp0/bln · KTP',
                  desc: 'Gateway terbesar di Indonesia, dukung perorangan KTP, QRIS 0,7% (Snap Checkout).',
                },
              ] as const
            ).map((opt) => {
              const active = pgProvider === opt.id;
              return (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setPgProvider(opt.id)}
                  className={`text-left p-4 rounded-2xl border transition space-y-1.5 ${
                    active
                      ? 'bg-[#0A0A0B] text-white border-[#0A0A0B] shadow-md'
                      : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/[0.06] hover:border-black/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs">{opt.name}</span>
                  </div>
                  <span
                    className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      active ? 'bg-aura-gradient text-white' : 'bg-white border border-black/10 text-[#0F9D76]'
                    }`}
                  >
                    {opt.badge}
                  </span>
                  <p className={`text-[11px] leading-relaxed ${active ? 'text-zinc-300' : 'text-[#737373]'}`}>
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await api.updateSettings({
                  pg_provider: pgProvider,
                  pg_mode: pgMode,
                  pg_merchant_code: pgMerchantCode.trim(),
                  pg_api_key: pgApiKey.trim(),
                  pg_private_key: pgPrivateKey.trim(),
                });
                onNotify('ok', `Konfigurasi Payment Gateway (${pgProvider.toUpperCase()}) berhasil disimpan!`);
                await onRefresh();
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Gagal menyimpan Payment Gateway.');
              }
            }}
            className="space-y-4 text-xs"
          >
            {pgProvider !== 'manual' && (
              <div className="p-5 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold mb-1">Mode Lingkungan</label>
                    <select
                      value={pgMode}
                      onChange={(e) => setPgMode(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-semibold"
                    >
                      <option value="sandbox">Sandbox (Uji Coba Gratis)</option>
                      <option value="production">Production (Transaksi Uang Asli)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">
                      {pgProvider === 'midtrans' ? 'Client Key (Opsional)' : 'Merchant Code'}
                    </label>
                    <input
                      type="text"
                      value={pgMerchantCode}
                      onChange={(e) => setPgMerchantCode(e.target.value)}
                      placeholder={pgProvider === 'tripay' ? 'Misal: T12345' : pgProvider === 'duitku' ? 'Misal: DS12345' : 'SB-Mid-client-...'}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-semibold mb-1">
                      {pgProvider === 'midtrans' ? 'Server Key *' : 'API Key *'}
                    </label>
                    <input
                      type="password"
                      required
                      value={pgApiKey}
                      onChange={(e) => setPgApiKey(e.target.value)}
                      placeholder="Tempel kunci API dari dashboard gateway"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                    />
                  </div>
                  {pgProvider === 'tripay' && (
                    <div>
                      <label className="block font-semibold mb-1">Private Key Tripay *</label>
                      <input
                        type="password"
                        required
                        value={pgPrivateKey}
                        onChange={(e) => setPgPrivateKey(e.target.value)}
                        placeholder="Private Key untuk signature HMAC-SHA256"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                      />
                    </div>
                  )}
                </div>

                {/* Callback / Webhook URL Copy Box */}
                <div className="p-3.5 rounded-xl bg-white border border-[#7C3AED]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-[#7C3AED] block">
                      CALLBACK / WEBHOOK URL (Tempel di Dashboard {pgProvider.toUpperCase()})
                    </span>
                    <code className="text-[11px] font-mono text-[#0A0A0B] break-all">
                      https://anara-app.anara-id.workers.dev/api/webhooks/{pgProvider}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `https://anara-app.anara-id.workers.dev/api/webhooks/${pgProvider}`
                      );
                      onNotify('ok', 'URL Webhook berhasil disalin!');
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0A0A0B] text-white text-[11px] font-semibold"
                  >
                    <Copy className="w-3 h-3" /> Salin URL
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="px-6 py-3.5 rounded-2xl bg-aura-gradient text-white text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] transition"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Konfigurasi Payment Gateway</span>
            </button>
          </form>

          {/* Customer Email Notifications Setup (Brevo / Resend Free Tier) */}
          <div className="pt-6 border-t border-black/[0.08] space-y-4">
            <div>
              <span className="text-[10px] font-label text-[#0F9D76] font-bold">
                NOTIFIKASI EMAIL PELANGGAN OTOMATIS (GRATIS)
              </span>
              <h3 className="text-base font-display font-bold text-[#0A0A0B] mt-0.5 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0F9D76]" /> Email Negosiasi & Tombol Persetujuan Pelanggan
              </h3>
              <p className="text-xs text-[#737373] mt-1 leading-relaxed">
                Setiap kali pekerja <strong>menyetujui</strong> atau memberikan <strong>penawaran balik</strong> negosiasi harga, sistem otomatis mengirim email resmi ke pelanggan lengkap dengan tombol menuju halaman persetujuan. Rekomendasi gratis: <strong>Brevo (300 email/hari gratis, bisa pakai Gmail!)</strong> atau <strong>Resend (3.000 email/bln gratis)</strong>.
              </p>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.updateSettings({
                    email_provider: emailProvider,
                    email_from: emailFrom.trim(),
                    email_from_name: emailFromName.trim() || 'ANARA Beyond Value',
                    email_api_key: emailApiKey.trim(),
                  });
                  onNotify('ok', 'Konfigurasi Email Notifikasi Pelanggan berhasil disimpan!');
                  await onRefresh();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan email.');
                }
              }}
              className="p-5 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-3.5 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Layanan Email (Gratis)</label>
                  <select
                    value={emailProvider}
                    onChange={(e) => setEmailProvider(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-semibold"
                  >
                    <option value="none">Nonaktif (Catat di Log saja)</option>
                    <option value="brevo">Brevo (Gratis 300/hari · Bisa Gmail)</option>
                    <option value="resend">Resend (Gratis 3.000/bln)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Email Pengirim *</label>
                  <input
                    type="email"
                    value={emailFrom}
                    onChange={(e) => setEmailFrom(e.target.value)}
                    placeholder="mis. anara.studio@gmail.com"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Nama Pengirim</label>
                  <input
                    type="text"
                    value={emailFromName}
                    onChange={(e) => setEmailFromName(e.target.value)}
                    placeholder="ANARA Beyond Value"
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10"
                  />
                </div>
              </div>

              {emailProvider !== 'none' && (
                <div>
                  <label className="block font-semibold mb-1">API Key {emailProvider.toUpperCase()} *</label>
                  <input
                    type="password"
                    required
                    value={emailApiKey}
                    onChange={(e) => setEmailApiKey(e.target.value)}
                    placeholder={emailProvider === 'brevo' ? 'xkeysib-...' : 're_...'}
                    className="w-full px-3 py-2.5 rounded-xl bg-white border border-black/10 font-mono"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0A0A0B] text-white font-semibold inline-flex items-center gap-1.5 hover:bg-zinc-800 transition"
                >
                  <Save className="w-3.5 h-3.5" /> Simpan Pengaturan Email
                </button>

                {emailProvider !== 'none' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={testEmailTo}
                      onChange={(e) => setTestEmailTo(e.target.value)}
                      placeholder="Email tujuan tes..."
                      className="px-3 py-2 rounded-xl bg-white border border-black/10 text-xs w-44"
                    />
                    <button
                      type="button"
                      disabled={sendingTestEmail || !testEmailTo.includes('@')}
                      onClick={async () => {
                        setSendingTestEmail(true);
                        try {
                          const r = await api.sendTestEmail(testEmailTo.trim());
                          onNotify('ok', r.message);
                        } catch (err) {
                          onNotify('err', err instanceof Error ? err.message : 'Gagal kirim email tes.');
                        } finally {
                          setSendingTestEmail(false);
                        }
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#0F9D76] text-white font-bold inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" /> {sendingTestEmail ? 'Mengirim...' : 'Tes Email'}
                    </button>
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          3. KELOLA PAKET & HARGA KATALOG RESMI (OWNER & ADMIN MEDSOS)
         ============================================================ */}
      {subTab === 'packages' && canManagePackages && (
        <div className="space-y-6">
          {/* Edit Existing Packages */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
            <h2 className="text-base font-display font-bold text-[#0A0A0B]">
              Atur Harga Resmi, Skema DP & Status Paket Katalog
            </h2>
            <div className="space-y-3">
              {packages.map((pkg) => {
                const ed = pkgEdits[pkg.id] || {
                  price_min: pkg.price_min,
                  price_max: pkg.price_max,
                  dp_scheme: pkg.dp_scheme,
                  est_days: pkg.est_days,
                  is_active: pkg.is_active,
                };
                const meta = UNIT_META[pkg.unit];
                return (
                  <div
                    key={pkg.id}
                    className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs"
                  >
                    <div className="lg:col-span-4">
                      <span
                        className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: `${meta.color}16`, color: meta.color }}
                      >
                        {meta.short}
                      </span>
                      <p className="font-bold text-[#0A0A0B] mt-1">{pkg.name}</p>
                      <p className="text-[10px] text-[#737373]">Saat ini: {formatIDR(pkg.price_min)}</p>
                    </div>
                    <div className="lg:col-span-2">
                      <label className="text-[10px] text-[#737373] block">Harga Min (Rp)</label>
                      <input
                        type="number"
                        value={ed.price_min}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...ed, price_min: Number(e.target.value) },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/10 font-mono"
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <label className="text-[10px] text-[#737373] block">Harga Max (Rp)</label>
                      <input
                        type="number"
                        value={ed.price_max}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...ed, price_max: Number(e.target.value) },
                          }))
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/10 font-mono"
                      />
                    </div>
                    <div className="lg:col-span-2">
                      <label className="text-[10px] text-[#737373] block">Skema DP</label>
                      <select
                        value={ed.dp_scheme}
                        onChange={(e) =>
                          setPkgEdits((prev) => ({
                            ...prev,
                            [pkg.id]: { ...ed, dp_scheme: e.target.value },
                          }))
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-white border border-black/10"
                      >
                        <option value="100/0">Tanpa DP (100%)</option>
                        <option value="50/50">DP 50/50</option>
                        <option value="30/70">DP 30/70</option>
                      </select>
                    </div>
                    <div className="lg:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.updatePackage(pkg.id, {
                              price_min: ed.price_min,
                              price_max: ed.price_max,
                              dp_scheme: ed.dp_scheme,
                              is_active: ed.is_active === 1,
                            });
                            onNotify('ok', `Harga & skema paket "${pkg.name}" diperbarui!`);
                            await onRefresh();
                          } catch (err) {
                            onNotify('err', err instanceof Error ? err.message : 'Gagal memperbarui paket.');
                          }
                        }}
                        className="px-3 py-2 rounded-xl bg-[#0A0A0B] text-white font-semibold hover:bg-zinc-800 transition"
                      >
                        Simpan
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const nextActive = ed.is_active !== 1;
                          await api.updatePackage(pkg.id, { is_active: nextActive });
                          onNotify('ok', `Paket "${pkg.name}" ${nextActive ? 'diaktifkan' : 'disembunyikan'}.`);
                          await onRefresh();
                        }}
                        className={`px-2.5 py-2 rounded-xl font-semibold border ${
                          ed.is_active ? 'bg-white text-[#0F9D76] border-[#0F9D76]/30' : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {ed.is_active ? 'Aktif' : 'Off'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add New Package Form */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
            <h2 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#7C3AED]" /> Tambah Paket Layanan Baru ke Katalog
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  const pMin = Number(npMin || 0);
                  const pMax = Math.max(pMin, Number(npMax || pMin));
                  await api.createPackage({
                    unit: npUnit,
                    name: npName.trim(),
                    tagline: npTagline.trim(),
                    price_type: pMin === pMax ? 'fixed' : 'range',
                    price_min: pMin,
                    price_max: pMax,
                    dp_scheme: npDp,
                    est_days: Number(npDays || 5),
                    deliverables: npDeliv
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  });
                  onNotify('ok', `Paket baru "${npName}" berhasil ditambahkan ke Katalog ANARA!`);
                  setNpName('');
                  setNpTagline('');
                  await onRefresh();
                } catch (err) {
                  onNotify('err', err instanceof Error ? err.message : 'Gagal menambah paket.');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="block font-semibold mb-1">Unit ANARA *</label>
                <select
                  value={npUnit}
                  onChange={(e) => setNpUnit(e.target.value as 'studio' | 'edukasi' | 'tech')}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                >
                  <option value="studio">ANARA Studio</option>
                  <option value="edukasi">ANARA Edukasi</option>
                  <option value="tech">ANARA Tech</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Nama Paket *</label>
                <input
                  type="text"
                  required
                  value={npName}
                  onChange={(e) => setNpName(e.target.value)}
                  placeholder="Misal: Desain Feed Instagram 12 Post"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tagline Singkat *</label>
                <input
                  type="text"
                  required
                  value={npTagline}
                  onChange={(e) => setNpTagline(e.target.value)}
                  placeholder="Deskripsi 1 baris yang menarik"
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Harga Min (Rp) *</label>
                <input
                  type="number"
                  required
                  min={10000}
                  value={npMin}
                  onChange={(e) => setNpMin(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Harga Max (Rp) *</label>
                <input
                  type="number"
                  required
                  min={10000}
                  value={npMax}
                  onChange={(e) => setNpMax(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold mb-1">Skema DP</label>
                  <select
                    value={npDp}
                    onChange={(e) => setNpDp(e.target.value as '50/50' | '30/70' | '100/0')}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    <option value="100/0">Tanpa DP</option>
                    <option value="50/50">50/50</option>
                    <option value="30/70">30/70</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Est. Hari</label>
                  <input
                    type="number"
                    min={1}
                    value={npDays}
                    onChange={(e) => setNpDays(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 font-mono"
                  />
                </div>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block font-semibold mb-1">Daftar Yang Didapat (1 baris = 1 poin)</label>
                <textarea
                  rows={3}
                  value={npDeliv}
                  onChange={(e) => setNpDeliv(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 resize-none"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl bg-[#0A0A0B] text-white font-semibold hover:bg-zinc-800 transition"
                >
                  + Tambahkan ke Katalog Resmi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================
          4. UBAH KATA SANDI SAYA (OWNER & MITRA)
         ============================================================ */}
      {subTab === 'security' && (
        <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-5 max-w-2xl">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-label text-[#7C3AED] font-bold">KEAMANAN AKUN (PBKDF2-SHA256)</span>
              <h2 className="text-base font-display font-bold text-[#0A0A0B] mt-0.5">Ubah Kata Sandi Login Anda</h2>
              <p className="text-xs text-[#737373]">
                Masuk sebagai <strong className="text-[#0A0A0B]">{user.name}</strong>. Gunakan kombinasi huruf besar,
                kecil, angka, dan simbol minimal 8 karakter.
              </p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingPw(true);
              try {
                await api.changePassword(curPw, newPw);
                setCurPw('');
                setNewPw('');
                onNotify('ok', 'Kata sandi Anda berhasil diubah!');
              } catch (err) {
                onNotify('err', err instanceof Error ? err.message : 'Gagal mengubah kata sandi.');
              } finally {
                setSavingPw(false);
              }
            }}
            className="space-y-3.5 text-xs"
          >
            <div>
              <label className="block font-semibold mb-1">Kata Sandi Saat Ini *</label>
              <input
                type="password"
                required
                value={curPw}
                onChange={(e) => setCurPw(e.target.value)}
                placeholder="Masukkan kata sandi lama"
                className="w-full px-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Kata Sandi Baru (Min. 8 Karakter) *</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                placeholder="Masukkan kata sandi baru"
                className="w-full px-3.5 py-3 rounded-xl bg-[#F7F7F5] border border-black/10 focus:bg-white focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="px-6 py-3 rounded-2xl bg-aura-gradient text-white font-semibold inline-flex items-center gap-2 shadow-md disabled:opacity-60 transition"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{savingPw ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-black/[0.06] flex items-center gap-2 text-[11px] text-[#0F9D76]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Terenkripsi 100.000 iterasi PBKDF2-SHA256 + proteksi penguncian otomatis 15 menit.</span>
          </div>
        </div>
      )}
    </div>
  );
};
