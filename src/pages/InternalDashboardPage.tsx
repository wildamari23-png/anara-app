import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Kanban,
  FileSignature,
  Wallet,
  Zap,
  Settings,
  ShieldAlert,
  CheckCircle2,
  Lock,
  TrendingUp,
  Calculator,
  Calendar,
  Play,
  Plus,
  MessageCircle,
  History,
  FileText,
  Sparkles,
  UserPlus,
  ReceiptText,
  BellRing,
  Bell,
  Upload,
  Download,
  Paperclip,
  QrCode,
  PlusCircle,
  Pencil,
  Trash2,
  AlertTriangle,
  Handshake,
  FolderOpen,
  Copy,
  ExternalLink,
  RefreshCw,
  BadgeCheck,
  Clock,
  ArrowRight,
  Package,
  Store,
  ChevronRight,
  Camera,
  CreditCard,
  Eye,
  EyeOff,
  MessageSquare,
} from 'lucide-react';
import { api } from '../lib/api';
import { downloadContractPdf } from '../lib/contractPdf';
import { prepareFileForUpload } from '../lib/fileUpload';
import { enableBackgroundPushNotifications, getPushEnvironmentInfo } from '../lib/push';
import {
  AuditLogItem,
  AuthUser,
  AutomationRule,
  ContractItem,
  FinanceSplit,
  MediaCalendarItem,
  MyWalletData,
  NotificationLog,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PackageItem,
  PayoutAccount,
  SettlementRecord,
  WorkerItem,
} from '../lib/types';
import {
  KANBAN_STAGES,
  OFFICIAL_QRIS_IMAGE,
  OFFICIAL_QRIS_MERCHANT,
  OFFICIAL_QRIS_NMID,
  OFFICIAL_WA_DISPLAY,
  ORDER_STATUS_META,
  PHASE_CONFIG,
  UNIT_META,
  buildWhatsAppLink,
  formatIDR,
} from '../lib/format';
import { ContractDocumentModal } from '../components/ContractDocumentModal';
import { InvoiceDocumentData, InvoiceDocumentModal } from '../components/InvoiceDocumentModal';
import { ManualOrderModal } from '../components/ManualOrderModal';
import { EditOrderModal } from '../components/EditOrderModal';
import { FinanceMonitorPanel } from '../components/FinanceMonitorPanel';
import { ExpenseManagerPanel } from '../components/ExpenseManagerPanel';
import { OwnerControlPanel } from '../components/OwnerControlPanel';
import { AvatarUploadModal } from '../components/AvatarUploadModal';
import { WalletDetailModal } from '../components/WalletDetailModal';
import { PayoutAccountModal } from '../components/PayoutAccountModal';
import { TeamChatPanel } from '../components/TeamChatPanel';
import { BankProviderLogo, findPaymentProvider } from '../lib/paymentProviders';

type InternalTab = 'overview' | 'kanban' | 'chat' | 'invoices' | 'contracts' | 'finance' | 'automation' | 'settings';

interface InternalDashboardPageProps {
  user: AuthUser | null;
  activeTab?: InternalTab;
  onChangeTab?: (t: InternalTab) => void;
  chatUnread?: number;
  chatOnlineCount?: number;
  onChatRead?: () => void;
  onUpdateUser?: (u: AuthUser) => void;
  onOpenCatalog?: () => void;
  onOpenLogin: () => void;
}

export const InternalDashboardPage: React.FC<InternalDashboardPageProps> = ({
  user,
  activeTab,
  onChangeTab,
  chatUnread = 0,
  chatOnlineCount = 0,
  onChatRead,
  onUpdateUser,
  onOpenCatalog,
  onOpenLogin,
}) => {
  const [localTab, setLocalTab] = useState<InternalTab>('overview');
  const tab = activeTab ?? localTab;
  const setTab = (next: InternalTab) => {
    setLocalTab(next);
    onChangeTab?.(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const [financeSubTab, setFinanceSubTab] = useState<'income' | 'expenses' | 'tools'>('income');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Personal Wallet & Avatar states (for Owner, Finance, Admin Medsos & Worker!)
  const [wallet, setWallet] = useState<MyWalletData | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [payoutAccount, setPayoutAccount] = useState<PayoutAccount | null>(user?.payout_account || null);
  const [payoutLoaded, setPayoutLoaded] = useState(false);
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState<boolean>(() => {
    try {
      return localStorage.getItem('anara_hide_balance') === '1';
    } catch {
      return false;
    }
  });
  const toggleHideBalance = () => {
    setHideBalance((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('anara_hide_balance', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Data states
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof api.getDashboardSummary>> | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<OrderRecord | null>(null);
  const [deletingLoading, setDeletingLoading] = useState(false);

  // Per-item negotiation review state (worker / owner / partner)
  const [negoCounterValues, setNegoCounterValues] = useState<Record<string, string>>({});
  const [negoCounterNotes, setNegoCounterNotes] = useState<Record<string, string>>({});
  const [negoCounterOpenKey, setNegoCounterOpenKey] = useState<string | null>(null);
  const [negoBusyKey, setNegoBusyKey] = useState<string | null>(null);
  const [contractsData, setContractsData] = useState<Awaited<ReturnType<typeof api.getContracts>> | null>(null);
  const [previewContract, setPreviewContract] = useState<ContractItem | null>(null);
  const [invoicesData, setInvoicesData] = useState<Awaited<ReturnType<typeof api.getInvoices>> | null>(null);
  const [previewInvoice, setPreviewInvoice] = useState<InvoiceDocumentData | null>(null);
  const [invOrderId, setInvOrderId] = useState('');
  const [invType, setInvType] = useState<'dp' | 'pelunasan' | 'full'>('full');
  const [invDueDate, setInvDueDate] = useState(() => new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  const [invFilter, setInvFilter] = useState<'all' | 'unpaid' | 'paid'>('all');

  // Change Password form states
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  // Google Drive Auto-Folder states (for Admin Medsos, Pemilik & Keuangan)
  const [gdriveBusyId, setGdriveBusyId] = useState<string | null>(null);
  const [editingGdriveId, setEditingGdriveId] = useState<string | null>(null);
  const [gdriveManualUrl, setGdriveManualUrl] = useState('');

  // Web Push notification states
  const [pushStatus, setPushStatus] = useState<{ subscriptionsCount: number; myDevices: number }>({
    subscriptionsCount: 0,
    myDevices: 0,
  });
  const [pushLoading, setPushLoading] = useState(false);
  const [financeData, setFinanceData] = useState<Awaited<ReturnType<typeof api.getFinance>> | null>(null);
  const [autoData, setAutoData] = useState<{ rules: AutomationRule[]; notifications: NotificationLog[] } | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaCalendarItem[]>([]);
  const [settingsData, setSettingsData] = useState<{
    settings: Record<string, string>;
    packages: PackageItem[];
    workers: WorkerItem[];
  } | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // Form states
  const [tplCode, setTplCode] = useState<'01' | '02' | '03' | '04' | '05' | '06' | '07' | '08'>('04');
  const [tplOrderId, setTplOrderId] = useState('');
  const [tplWorkerId, setTplWorkerId] = useState('');

  // Interactive Finance Calculator state
  const [simAmount, setSimAmount] = useState(2500000);
  const [simPhase, setSimPhase] = useState<1 | 2 | 3>(1);
  const [simReferral, setSimReferral] = useState(false);

  // Media calendar form
  const [medTitle, setMedTitle] = useState('');
  const [medCaption, setMedCaption] = useState('');
  const [medUnit, setMedUnit] = useState<'studio' | 'tech' | 'brand'>('studio');
  const [medDate, setMedDate] = useState(() => new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));

  // Manual Order Modal & Real Multi-File Upload states
  const [manualOrderOpen, setManualOrderOpen] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [newFileCat, setNewFileCat] = useState<'bahan' | 'draf' | 'file_akhir'>('draf');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Settings form
  const [bankName, setBankName] = useState('');
  const [bankNumber, setBankNumber] = useState('');
  const [activePhaseInput, setActivePhaseInput] = useState('1');
  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerWa, setNewWorkerWa] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState<'worker' | 'social_admin'>('worker');
  const [newWorkerHonor, setNewWorkerHonor] = useState('350000');

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4800);
  };

  const refreshWallet = async () => {
    if (!user) return;
    setWalletLoading(true);
    try {
      const w = await api.getMyWallet();
      setWallet(w);
    } catch {
      // ignore offline wallet error
    } finally {
      setWalletLoading(false);
    }
  };

  const refreshAll = async () => {
    if (!user) return;
    try {
      const [sumRes, ordRes, walRes, pStatAll, payoutRes] = await Promise.all([
        api.getDashboardSummary(),
        api.getOrders(),
        api.getMyWallet().catch(() => null),
        api.getPushStatus().catch(() => ({ subscriptionsCount: 0, myDevices: 0 })),
        api.getMyPayoutAccount().catch(() => null),
      ]);
      setSummary(sumRes);
      setOrders(ordRes.orders);
      if (walRes) setWallet(walRes);
      setPushStatus(pStatAll);
      let resolvedPayout: PayoutAccount | null = payoutRes?.account ?? user.payout_account ?? null;
      if (!resolvedPayout) {
        try {
          const cached = localStorage.getItem(`anara_payout_account_${user.id}`);
          if (cached) resolvedPayout = JSON.parse(cached) as PayoutAccount;
        } catch {
          // ignore storage errors
        }
      }
      setPayoutAccount(resolvedPayout);
      setPayoutLoaded(true);
      if (selectedOrder) {
        const fresh = ordRes.orders.find((o) => o.id === selectedOrder.id) || null;
        setSelectedOrder(fresh);
      }

      if (user.role === 'owner' || user.role === 'partner') {
        const [ctr, fin, aut, set, aud, invRes, pStat] = await Promise.all([
          api.getContracts(),
          api.getFinance(),
          api.getAutomation(),
          api.getSettings(),
          api.getAuditLogs(),
          api.getInvoices(),
          api.getPushStatus().catch(() => ({ subscriptionsCount: 0, myDevices: 0 })),
        ]);
        setContractsData(ctr);
        setFinanceData(fin);
        setAutoData(aut);
        setSettingsData(set);
        setAuditLogs(aud.logs);
        setInvoicesData(invRes);
        setPushStatus(pStat);
        if (!invOrderId && ordRes.orders.length > 0) setInvOrderId(ordRes.orders[0].id);
        setBankName(set.settings.bank_name || '');
        setBankNumber(set.settings.bank_account_number || '');
        setActivePhaseInput(set.settings.active_phase || '1');
        setSimPhase((Number(set.settings.active_phase || 1) as 1 | 2 | 3) || 1);
      }

      if (user.role === 'owner' || user.role === 'partner' || user.role === 'social_admin') {
        const med = await api.getMediaCalendar();
        setMediaItems(med.items);
      }

      if (user.role === 'social_admin') {
        const pkgRes = await api.getPackages();
        setSettingsData({ settings: {}, packages: pkgRes.packages, workers: [] });
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memuat data dasbor.');
    }
  };

  useEffect(() => {
    if (user) {
      refreshAll();
    }
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 sm:py-16 pb-nav-safe">
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="relative overflow-hidden bg-ocean-hero text-white rounded-[32px] p-7 sm:p-9 shadow-[0_22px_55px_rgba(19,57,82,0.22)] text-center space-y-6"
        >
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.75) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <div className="relative z-10 space-y-5">
            <motion.div
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
              className="w-20 h-20 rounded-[26px] bg-white shadow-xl flex items-center justify-center mx-auto"
            >
              <img src="./logo/ikon-a-gradien.svg" alt="ANARA" className="w-11 h-11" />
            </motion.div>
            <div className="space-y-2">
              <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-[#E4FF54] text-[10px] font-label font-extrabold">
                AREA PENGELOLA INTERNAL ANARA
              </span>
              <h1 className="text-2xl sm:text-3xl font-display font-black uppercase tracking-tight">
                Masuk Dasbor Internal
              </h1>
              <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-sm mx-auto">
                Kelola papan order, negosiasi klien, link Google Drive otomatis, katalog layanan, kontrak digital, dan
                laporan keuangan sesuai peran Anda.
              </p>
            </div>
            <motion.button
              whileTap={{ scale: 0.96 }}
              onClick={onOpenLogin}
              className="w-full py-4 px-6 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] font-display font-extrabold text-sm uppercase tracking-wide shadow-lg shadow-black/20 flex items-center justify-center gap-2 transition"
            >
              <span>Masuk dengan Akun Pengelola</span>
              <ArrowRight className="w-4 h-4" />
            </motion.button>
          </div>
        </motion.div>
      </div>
    );
  }

  const isExecutive = user.role === 'owner' || user.role === 'partner';
  const canManageOrders = isExecutive || user.role === 'social_admin';

  const tabs: Array<{ id: InternalTab; label: string; icon: React.ReactNode; show: boolean }> = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" />, show: true },
    { id: 'kanban', label: 'Papan Order', icon: <Kanban className="w-4 h-4" />, show: true },
    { id: 'chat', label: 'Chat Tim', icon: <MessageSquare className="w-4 h-4" />, show: true },
    { id: 'invoices', label: 'Invoice', icon: <ReceiptText className="w-4 h-4" />, show: isExecutive },
    { id: 'contracts', label: '8 Kontrak', icon: <FileSignature className="w-4 h-4" />, show: isExecutive },
    { id: 'finance', label: 'Keuangan', icon: <Wallet className="w-4 h-4" />, show: isExecutive },
    { id: 'automation', label: user.role === 'social_admin' ? 'Kalender Medsos' : 'Automasi & Medsos', icon: <Zap className="w-4 h-4" />, show: isExecutive || user.role === 'social_admin' },
    { id: 'settings', label: user.role === 'owner' ? 'Setup & Layanan' : user.role === 'social_admin' ? 'Kelola Layanan' : 'Layanan & Audit', icon: <Settings className="w-4 h-4" />, show: true },
  ];

  const handleEnablePush = async () => {
    setPushLoading(true);
    try {
      const res = await enableBackgroundPushNotifications();
      notify(res.ok ? 'ok' : 'err', res.message);
      if (res.ok) await refreshAll();
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal mengaktifkan notifikasi HP.');
    } finally {
      setPushLoading(false);
    }
  };

  const handleTestPush = async () => {
    setPushLoading(true);
    try {
      const res = await api.sendTestPush();
      notify(res.sent > 0 ? 'ok' : 'err', res.message);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal mengirim tes notifikasi.');
    } finally {
      setPushLoading(false);
    }
  };

  const pushEnv = getPushEnvironmentInfo();

  // Finance Calculator computation
  const simPhaseCfg = PHASE_CONFIG[simPhase];
  const simRefAmt = simReferral ? Math.round(simAmount * 0.05) : 0;
  const simNet = Math.max(0, simAmount - simRefAmt);
  const simWorker = Math.round((simNet * simPhaseCfg.worker) / 100);
  const simCash = Math.round((simNet * simPhaseCfg.cash) / 100);
  const simOps = Math.round((simNet * simPhaseCfg.ops) / 100);
  const simProfit = simNet - simWorker - simCash - simOps;
  const simOwner60 = Math.round(simProfit * 0.6);
  const simPartner40 = simProfit - simOwner60;
  const simEmergency = Math.round(simCash * 0.2);

  const totalOrdersCount = orders.length;
  const inProgressOrdersCount = orders.filter(
    (o) => !['selesai', 'dibatalkan'].includes(o.status)
  ).length;
  const completedOrdersCount = orders.filter((o) => o.status === 'selesai').length;
  const roleLabel =
    user.role === 'owner'
      ? 'PEMILIK'
      : user.role === 'partner'
      ? 'MANAGER KEUANGAN'
      : user.role === 'worker'
      ? 'PEKERJA LEPAS'
      : 'ADMIN MEDSOS';
  const userInitials = user.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  // FULL-SCREEN EXACT-FIT CHAT MODE: Fits seamlessly between Top Header and Bottom Admin Dock (NO Saldo & NO User Profile Card!)
  if (tab === 'chat') {
    return (
      <div className="fixed inset-x-0 top-[calc(4rem+max(0.6rem,env(safe-area-inset-top,0px)))] bottom-[calc(4.9rem+max(0.75rem,env(safe-area-inset-bottom,0px)))] md:bottom-0 z-30 bg-[#EEF2F6]">
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            className={`fixed top-20 right-4 left-4 sm:left-auto sm:max-w-md z-50 px-5 py-3 rounded-full shadow-2xl border text-xs font-bold flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-[#111318] text-white border-[#E4FF54]/40'
                : 'bg-rose-600 text-white border-rose-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${toast.type === 'ok' ? 'bg-[#E4FF54]' : 'bg-white'}`} />
            <span>{toast.text}</span>
          </motion.div>
        )}
        <TeamChatPanel
          user={user}
          orders={orders}
          fullScreen
          pushActive={pushStatus.myDevices > 0}
          pushLoading={pushLoading}
          onEnablePush={handleEnablePush}
          onBack={() => setTab('overview')}
          onUnreadCleared={onChatRead}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-nav-safe md:pb-16">
      {/* Toast Notification */}
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className={`fixed top-20 right-4 left-4 sm:left-auto sm:max-w-md z-50 px-5 py-3.5 rounded-full shadow-2xl border text-xs sm:text-sm font-bold flex items-center gap-2.5 ${
            toast.type === 'ok'
              ? 'bg-[#111318] text-white border-[#E4FF54]/40'
              : 'bg-rose-600 text-white border-rose-400'
          }`}
        >
          <span
            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
              toast.type === 'ok' ? 'bg-[#E4FF54]' : 'bg-white'
            }`}
          />
          <span>{toast.text}</span>
        </motion.div>
      )}

      {/* Responsive Desktop Sidebar + Main Content Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* DESKTOP LEFT SIDEBAR (Profile + Saldo ONLY on Beranda, Nav Rail Always Visible) */}
        <aside className="hidden lg:flex lg:flex-col w-72 shrink-0 gap-4 sticky top-20 self-start">
          {/* Profile & Saldo Card — ONLY shown on Beranda (overview) */}
          {tab === 'overview' && (
          <div className="bg-white rounded-[28px] p-5 border border-slate-200/75 shadow-[0_6px_26px_rgba(15,23,42,0.04)] text-center space-y-3.5">
            <button
              type="button"
              onClick={() => setAvatarModalOpen(true)}
              className="relative w-18 h-18 mx-auto block group focus:outline-none"
              title="Klik untuk ganti foto profil"
            >
              <div className="w-18 h-18 rounded-full overflow-hidden bg-ocean-hero text-white font-display font-black text-xl flex items-center justify-center shadow-md ring-2 ring-[#E4FF54]/70 group-hover:ring-[#111318] transition">
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  userInitials
                )}
              </div>
              <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#111318] text-[#E4FF54] border-2 border-white flex items-center justify-center shadow-sm group-hover:scale-110 transition">
                <Camera className="w-3 h-3" />
              </span>
            </button>

            <div>
              <h2 className="text-base font-display font-black uppercase text-[#111318] leading-tight">
                {user.name}
              </h2>
              <div className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F7FA] text-[10px] font-extrabold text-[#111318]">
                <span>{roleLabel}</span>
                <BadgeCheck className="w-3.5 h-3.5 text-[#0F9D76]" />
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">{user.title}</p>
            </div>

            {/* Clickable Personal Saldo Card (Desktop Sidebar) */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setWalletModalOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setWalletModalOpen(true);
              }}
              className="text-left rounded-[22px] bg-[#111318] text-white p-3.5 space-y-2 shadow-md hover:bg-zinc-900 active:scale-[0.98] transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9px] font-label font-extrabold text-[#E4FF54] flex items-center gap-1">
                  <Wallet className="w-3 h-3" /> {wallet?.balance_label || 'SALDO SAYA'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleHideBalance();
                  }}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-white/85"
                  aria-label="Sembunyikan atau tampilkan saldo"
                >
                  {hideBalance ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                </button>
              </div>
              <div className="text-lg font-display font-black text-[#E4FF54] tracking-tight">
                {wallet ? (hideBalance ? 'Rp •••••••' : formatIDR(wallet.available_balance)) : 'Memuat...'}
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-300 pt-0.5 border-t border-white/10">
                <span>Cair tgl 5</span>
                <span className="font-bold text-[#E4FF54] inline-flex items-center gap-0.5">
                  Rincian <ChevronRight className="w-3 h-3" />
                </span>
              </div>
            </div>

            {/* 3 Mini Pastel Stat Pills (Matches Mockup!) */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-100 py-2.5 px-1.5">
                <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-1">
                  <Package className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-display font-black text-[#111318]">{totalOrdersCount}</div>
                <div className="text-[9px] font-bold text-emerald-700">Order</div>
              </div>
              <div className="rounded-2xl bg-amber-50 border border-amber-100 py-2.5 px-1.5">
                <div className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center mx-auto mb-1">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-display font-black text-[#111318]">{inProgressOrdersCount}</div>
                <div className="text-[9px] font-bold text-amber-700">Proses</div>
              </div>
              <div className="rounded-2xl bg-orange-50 border border-orange-100 py-2.5 px-1.5">
                <div className="w-7 h-7 rounded-full bg-orange-500 text-white flex items-center justify-center mx-auto mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div className="text-xs font-display font-black text-[#111318]">{completedOrdersCount}</div>
                <div className="text-[9px] font-bold text-orange-700">Selesai</div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {isExecutive && (
                <button
                  onClick={handleEnablePush}
                  disabled={pushLoading}
                  className={`flex-1 py-2 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition active:scale-95 ${
                    pushStatus.myDevices > 0
                      ? 'bg-emerald-50 text-[#0F9D76] border border-emerald-200'
                      : 'bg-[#E4FF54] text-[#111318]'
                  }`}
                >
                  {pushStatus.myDevices > 0 ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                  <span>{pushStatus.myDevices > 0 ? `Notif (${pushStatus.subscriptionsCount})` : 'Notif HP'}</span>
                </button>
              )}
              <button
                onClick={onOpenLogin}
                className="flex-1 py-2 px-2.5 rounded-full bg-[#F4F7FA] hover:bg-slate-200/70 text-[11px] font-bold text-[#111318] transition"
              >
                Ganti Akun
              </button>
            </div>
          </div>
          )}

          {/* Vertical Navigation Rail */}
          <nav className="bg-white rounded-[28px] p-3 border border-slate-200/75 shadow-[0_6px_26px_rgba(15,23,42,0.04)] space-y-1">
            {tabs
              .filter((t) => t.show)
              .map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`relative w-full px-4 py-3 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 transition ${
                      active ? 'text-white' : 'text-[#64748B] hover:text-[#111318] hover:bg-[#F4F7FA]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="desktop-sidebar-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-2xl bg-[#111318] shadow-sm"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-2.5">
                      <span className={active ? 'text-[#E4FF54]' : ''}>{t.icon}</span>
                      <span>{t.label}</span>
                    </span>
                    {t.id === 'kanban' && totalOrdersCount > 0 && (
                      <span
                        className={`relative z-10 px-2 py-0.5 rounded-full text-[10px] font-black ${
                          active ? 'bg-[#E4FF54] text-[#111318]' : 'bg-[#F4F7FA] text-[#111318]'
                        }`}
                      >
                        {totalOrdersCount}
                      </span>
                    )}
                    {t.id === 'chat' && (
                      <span className="relative z-10 flex items-center gap-1">
                        {chatOnlineCount > 0 && (
                          <span className="w-2 h-2 rounded-full bg-emerald-400" title={`${chatOnlineCount} Online`} />
                        )}
                        {chatUnread > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                            {chatUnread}
                          </span>
                        )}
                      </span>
                    )}
                  </button>
                );
              })}

            {onOpenCatalog && (
              <div className="pt-2 mt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="w-full px-4 py-3 rounded-2xl text-xs font-extrabold text-[#111318] bg-[#E4FF54]/45 hover:bg-[#E4FF54] flex items-center justify-between gap-2 transition"
                >
                  <span className="flex items-center gap-2.5">
                    <Store className="w-4 h-4" />
                    <span>Lihat Katalog Publik</span>
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </nav>
        </aside>

        {/* MAIN WORKSPACE COLUMN */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* MOBILE / TABLET: PROFILE & SALDO CARD — HANYA TAMPIL DI BERANDA (overview)! */}
          {tab === 'overview' ? (
          <div className="lg:hidden bg-white rounded-[28px] p-5 border border-slate-200/75 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  className="relative shrink-0 group focus:outline-none"
                  title="Ketuk untuk ganti foto profil"
                >
                  <div className="w-14 h-14 rounded-full overflow-hidden bg-ocean-hero text-white font-display font-black text-base flex items-center justify-center shadow-sm ring-2 ring-[#E4FF54]/80">
                    {user.avatar_url ? (
                      <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      userInitials
                    )}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#111318] text-[#E4FF54] border-2 border-white flex items-center justify-center shadow-sm">
                    <Camera className="w-3 h-3" />
                  </span>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="text-base sm:text-lg font-display font-black uppercase text-[#111318] truncate">
                      {user.name}
                    </h1>
                    <BadgeCheck className="w-4 h-4 text-[#0F9D76] shrink-0" />
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-[#E4FF54] text-[#111318]">
                      {roleLabel}
                    </span>
                    <span className="text-[11px] text-[#64748B] truncate">{user.title}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {canManageOrders && (
                  <button
                    type="button"
                    onClick={() => setManualOrderOpen(true)}
                    className="w-9 h-9 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center shadow-xs active:scale-95 transition"
                    title="Tambah Order Manual"
                    aria-label="Tambah Order Manual"
                  >
                    <Plus className="w-4 h-4 stroke-[2.6]" />
                  </button>
                )}
                {isExecutive && (
                  <button
                    onClick={handleEnablePush}
                    disabled={pushLoading}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 ${
                      pushStatus.myDevices > 0
                        ? 'bg-emerald-50 text-[#0F9D76] border border-emerald-200'
                        : 'bg-[#111318] text-[#E4FF54]'
                    }`}
                    title="Aktifkan Notif HP"
                    aria-label="Aktifkan Notif HP"
                  >
                    {pushStatus.myDevices > 0 ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>

            {/* Interactive Clickable Saldo Card — Works for Pemilik, Keuangan, Admin Medsos & Pekerja! */}
            <div
              role="button"
              tabIndex={0}
              onClick={() => setWalletModalOpen(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setWalletModalOpen(true);
              }}
              className="rounded-[24px] bg-[#111318] text-white p-4 shadow-md active:scale-[0.98] transition cursor-pointer space-y-2.5"
              style={{
                background:
                  'radial-gradient(circle at 92% 15%, rgba(228,255,84,0.18) 0%, transparent 45%), linear-gradient(145deg, #111318 0%, #1B2432 100%)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center shrink-0">
                    <Wallet className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[10px] font-label font-extrabold text-white/85">
                    {wallet?.balance_label || 'SALDO SAYA'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHideBalance();
                    }}
                    className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
                    aria-label="Tampilkan atau sembunyikan saldo"
                  >
                    {hideBalance ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <span className="px-2.5 py-1 rounded-full bg-[#E4FF54] text-[#111318] text-[10px] font-display font-extrabold inline-flex items-center gap-0.5">
                    Rincian <ChevronRight className="w-3 h-3" />
                  </span>
                </div>
              </div>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <div className="text-2xl sm:text-3xl font-display font-black text-[#E4FF54] tracking-tight leading-none">
                    {wallet ? (hideBalance ? 'Rp •••••••' : formatIDR(wallet.available_balance)) : 'Memuat saldo...'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-1.5 flex items-center gap-2 flex-wrap">
                    {wallet?.salary_meta ? (
                      <>
                        <span>Gaji Tetap: <strong className="text-white">{hideBalance ? '•••' : formatIDR(wallet.salary_meta.monthly_salary)}/bln</strong></span>
                        <span>·</span>
                        <span>Cair Tgl 5</span>
                      </>
                    ) : wallet ? (
                      <>
                        <span>Total Hak: <strong className="text-white">{hideBalance ? '•••' : formatIDR(wallet.total_earned)}</strong></span>
                        <span>·</span>
                        <span>Sudah Cair: <strong className="text-emerald-400">{hideBalance ? '•••' : formatIDR(wallet.total_paid)}</strong></span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Vibrant Pastel Stat Tiles (Exact Reference Style!) */}
            {tab === 'overview' && (
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTab('kanban')}
                  className="rounded-[22px] bg-emerald-50 border border-emerald-100 p-3 text-center active:scale-95 transition"
                >
                  <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center mx-auto mb-1.5 shadow-xs">
                    <Package className="w-4 h-4" />
                  </div>
                  <div className="text-[10px] font-bold text-emerald-700">Total Order</div>
                  <div className="text-lg font-display font-black text-[#111318]">{totalOrdersCount}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('kanban')}
                  className="rounded-[22px] bg-amber-50 border border-amber-100 p-3 text-center active:scale-95 transition"
                >
                  <div className="w-9 h-9 rounded-full bg-amber-500 text-white flex items-center justify-center mx-auto mb-1.5 shadow-xs">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div className="text-[10px] font-bold text-amber-700">Berjalan</div>
                  <div className="text-lg font-display font-black text-[#111318]">{inProgressOrdersCount}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('kanban')}
                  className="rounded-[22px] bg-orange-50 border border-orange-100 p-3 text-center active:scale-95 transition"
                >
                  <div className="w-9 h-9 rounded-full bg-orange-500 text-white flex items-center justify-center mx-auto mb-1.5 shadow-xs">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="text-[10px] font-bold text-orange-700">Selesai</div>
                  <div className="text-lg font-display font-black text-[#111318]">{completedOrdersCount}</div>
                </button>
              </div>
            )}

            {/* Active Page Indicator on Mobile (clean, no overlapping chat box!) + Tablet Horizontal Pill Bar */}
            <div className="md:hidden flex items-center justify-between pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#111318]" />
                <span className="text-xs font-display font-black uppercase text-[#111318]">
                  Ringkasan Beranda
                </span>
              </div>
              {onOpenCatalog && (
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F4F7FA] text-[11px] font-bold text-[#111318] active:scale-95 transition"
                >
                  <Store className="w-3.5 h-3.5 text-[#2563EB]" />
                  <span>Lihat Katalog</span>
                </button>
              )}
            </div>

            <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {tabs
                .filter((t) => t.show)
                .map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`relative px-4 py-2.5 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition ${
                        active ? 'text-white' : 'text-[#64748B] bg-[#F4F7FA]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="internal-subtab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#111318]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <span className={active ? 'text-[#E4FF54]' : ''}>{t.icon}</span>
                        {t.label}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
          ) : (
          /* COMPACT HEADER ON NON-BERANDA TABS (NO PROFILE & NO SALDO CARD!) */
          <div className="lg:hidden bg-white rounded-[22px] px-4 py-3 border border-slate-200/75 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E4FF54] ring-2 ring-[#111318] shrink-0" />
                <h1 className="text-sm sm:text-base font-display font-black uppercase text-[#111318] truncate">
                  {tabs.find((t) => t.id === tab)?.label || 'Dasbor'}
                </h1>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {canManageOrders && tab === 'kanban' && (
                  <button
                    type="button"
                    onClick={() => setManualOrderOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#E4FF54] text-[#111318] text-[11px] font-display font-extrabold active:scale-95 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Order Manual
                  </button>
                )}
              </div>
            </div>
            <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {tabs
                .filter((t) => t.show)
                .map((t) => {
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`relative px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition ${
                        active ? 'text-white' : 'text-[#64748B] bg-[#F4F7FA]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="internal-subtab-pill-compact"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-[#111318]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <span className={active ? 'text-[#E4FF54]' : ''}>{t.icon}</span>
                        {t.label}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
          )}

          {/* DESKTOP TOP WORKSPACE BAR */}
          <div className="hidden lg:flex items-center justify-between gap-4 bg-white rounded-[26px] px-6 py-4 border border-slate-200/75 shadow-xs">
            <div>
              <span className="text-[10px] font-label text-[#64748B] font-extrabold">
                WORKSPACE INTERNAL · {roleLabel}
              </span>
              <h1 className="text-xl font-display font-black uppercase text-[#111318]">
                {tabs.find((t) => t.id === tab)?.label || 'Ringkasan'}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              {canManageOrders && (
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={() => setManualOrderOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#E4FF54] hover:bg-[#D7F836] text-[#111318] text-xs font-display font-extrabold uppercase shadow-xs transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Tambah Order Manual</span>
                </motion.button>
              )}
              {isExecutive && pushStatus.subscriptionsCount > 0 && (
                <button
                  onClick={handleTestPush}
                  disabled={pushLoading}
                  className="px-4 py-2.5 rounded-full bg-[#111318] text-white text-xs font-bold hover:bg-zinc-800 transition"
                >
                  Tes Notif HP
                </button>
              )}
            </div>
          </div>

      {/* ============================================================
          TAB 1: RINGKASAN & TARGET 2027
         ============================================================ */}
      {tab === 'overview' && summary && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          {/* Quick App-Style Menu Rows (Exact Reference Mockup "Settings" Row Vibe!) */}
          <div className="bg-white rounded-[28px] p-5 border border-slate-200/75 shadow-[0_6px_24px_rgba(15,23,42,0.04)] space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-display font-black uppercase text-[#111318]">Akses Cepat Pengelola</h2>
              {canManageOrders && (
                <button
                  type="button"
                  onClick={() => setManualOrderOpen(true)}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#E4FF54] text-[#111318] text-[11px] font-display font-extrabold active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Order Manual
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTab('kanban')}
                className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-emerald-100 text-[#0F9D76] flex items-center justify-center shrink-0">
                    <Kanban className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#111318]">Papan Order &amp; Link GDrive</div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {totalOrdersCount} order · {inProgressOrdersCount} sedang berjalan
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setTab('chat')}
                className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="relative w-10 h-10 rounded-full bg-sky-100 text-[#0284C7] flex items-center justify-center shrink-0">
                    <MessageSquare className="w-5 h-5" />
                    {chatOnlineCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#111318] flex items-center gap-1.5">
                      <span>Grup Chat Tim ANARA</span>
                      {chatUnread > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                          {chatUnread} baru
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {chatOnlineCount > 0 ? `${chatOnlineCount} anggota online · ` : ''}Pemilik, Keuangan, Medsos &amp; Pekerja
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>

              {onOpenCatalog && (
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-[#E4FF54] text-[#111318] flex items-center justify-center shrink-0">
                      <Store className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#111318]">Lihat Katalog Layanan</div>
                      <div className="text-[11px] text-[#64748B] truncate">
                        Buka katalog publik Studio, Edukasi &amp; Tech
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              )}

              {isExecutive && (
                <>
                  <button
                    type="button"
                    onClick={() => setTab('finance')}
                    className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <Wallet className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#111318]">Keuangan &amp; Pengeluaran</div>
                        <div className="text-[11px] text-[#64748B] truncate">Pemasukan, gaji, bagi hasil &amp; PDF</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('invoices')}
                    className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                        <ReceiptText className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-[#111318]">Invoice &amp; Kontrak Digital</div>
                        <div className="text-[11px] text-[#64748B] truncate">Tagihan QRIS/Midtrans &amp; unduh PDF</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setPayoutModalOpen(true)}
                className={`w-full p-3.5 rounded-2xl flex items-center justify-between gap-3 active:scale-[0.98] transition text-left ${
                  !payoutAccount && ['owner', 'partner', 'worker', 'social_admin'].includes(user.role)
                    ? 'bg-amber-50 border border-amber-300 hover:bg-amber-100/70'
                    : 'bg-[#F4F7FA] hover:bg-slate-100/90'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {(() => {
                    const prov = findPaymentProvider(payoutAccount?.provider_code);
                    return prov ? (
                      <BankProviderLogo provider={prov} size="sm" />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <CreditCard className="w-5 h-5" />
                      </span>
                    );
                  })()}
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#111318] flex items-center gap-1.5">
                      <span>Rekening Bank / E-Wallet</span>
                      {!payoutAccount && ['owner', 'partner', 'worker', 'social_admin'].includes(user.role) && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black uppercase animate-pulse">
                          Wajib
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">
                      {payoutAccount
                        ? `${payoutAccount.provider_name} · ${payoutAccount.account_number}`
                        : 'Isi bank/e-wallet untuk pencairan gaji, honor & bagi hasil'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setTab('settings')}
                className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-violet-100 text-[#7C3AED] flex items-center justify-center shrink-0">
                    <Settings className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#111318]">
                      {user.role === 'owner' ? 'Kelola Layanan & Setup Aplikasi' : 'Kelola Layanan & Akun'}
                    </div>
                    <div className="text-[11px] text-[#64748B] truncate">Tambah/edit paket, GDrive &amp; kata sandi</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
              </button>

              {(isExecutive || user.role === 'social_admin') && (
                <button
                  type="button"
                  onClick={() => setTab('automation')}
                  className="w-full p-3.5 rounded-2xl bg-[#F4F7FA] hover:bg-slate-100/90 flex items-center justify-between gap-3 active:scale-[0.98] transition text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-pink-100 text-pink-600 flex items-center justify-center shrink-0">
                      <Calendar className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#111318]">
                        {user.role === 'social_admin' ? 'Kalender Medsos' : 'Automasi & Kalender Medsos'}
                      </div>
                      <div className="text-[11px] text-[#64748B] truncate">Jadwal konten &amp; notifikasi otomatis</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </button>
              )}
            </div>
          </div>

          {/* Background HP Push Notification Callout (Android & iOS) */}
          {isExecutive && (
            <div className="bg-white rounded-3xl p-5 border border-[#7C3AED]/20 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-aura-gradient text-white flex items-center justify-center shrink-0 shadow-md shadow-[#7C3AED]/20">
                  <BellRing className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-display font-bold text-[#0A0A0B]">
                      Notifikasi Order Baru di HP (Tetap Masuk Walau Layar Mati)
                    </h2>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        pushStatus.subscriptionsCount > 0
                          ? 'bg-[#0F9D76]/12 text-[#0F9D76]'
                          : 'bg-[#C6A15B]/15 text-[#9A7836]'
                      }`}
                    >
                      {pushStatus.subscriptionsCount} Perangkat Terhubung
                    </span>
                  </div>
                  <p className="text-xs text-[#737373] leading-relaxed">
                    Setiap kali klien mengirim <strong>pesanan baru</strong>, <strong>menyetujui kontrak</strong>, atau{' '}
                    <strong>mengunggah bukti transfer</strong>, notifikasi Web Push otomatis berbunyi di HP Android &
                    iOS Anda walaupun browser ditutup.
                    {pushEnv.isIos && !pushEnv.isStandalone
                      ? ' (iPhone/iPad: ketuk Bagikan → Tambah ke Layar Utama dulu, lalu buka dari ikon ANARA untuk mengaktifkan Push).'
                      : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleEnablePush}
                  disabled={pushLoading}
                  className="px-4 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 active:scale-95 transition"
                >
                  {pushLoading ? 'Memproses...' : pushStatus.myDevices > 0 ? 'Perbarui Izin HP' : 'Aktifkan di HP Ini'}
                </button>
                <button
                  onClick={handleTestPush}
                  disabled={pushLoading || pushStatus.subscriptionsCount === 0}
                  className="px-4 py-2.5 rounded-2xl bg-[#F7F7F5] border border-black/10 text-[#0A0A0B] text-xs font-semibold hover:bg-zinc-200 disabled:opacity-40 transition"
                >
                  Kirim Tes Push
                </button>
              </div>
            </div>
          )}
          {/* KPI Cards — Modern Pastel & High-Contrast App Cards */}
          {summary.finance ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <motion.div
                whileHover={{ y: -3 }}
                className="bg-emerald-50/80 rounded-[26px] p-5 border border-emerald-200/70 space-y-1.5 shadow-xs"
              >
                <span className="text-[10px] font-label text-emerald-700 font-extrabold">PENDAPATAN TERCATAT</span>
                <div className="text-2xl font-display font-black text-[#111318]">
                  {formatIDR(summary.finance.monthlyRevenue)}
                </div>
                <div className="text-[11px] text-[#0F9D76] font-bold">
                  Fase {summary.finance.activePhase} · {PHASE_CONFIG[summary.finance.activePhase].ratios}
                </div>
              </motion.div>

              <motion.div
                whileHover={{ y: -3 }}
                className="bg-amber-50/80 rounded-[26px] p-5 border border-amber-200/70 space-y-1.5 shadow-xs"
              >
                <span className="text-[10px] font-label text-amber-700 font-extrabold">SALDO KAS USAHA</span>
                <div className="text-2xl font-display font-black text-[#111318]">
                  {formatIDR(summary.finance.cashBalance)}
                </div>
                <div className="text-[11px] text-[#64748B]">
                  Ambang Tools Rp2jt:{' '}
                  <strong className={summary.finance.toolsThresholdMet ? 'text-[#0F9D76]' : 'text-amber-700'}>
                    {summary.finance.toolsThresholdMet ? 'Terpenuhi ✓' : 'Belum'}
                  </strong>
                </div>
              </motion.div>

              <motion.div
                whileHover={{ y: -3 }}
                className="bg-white rounded-[26px] p-5 border border-slate-200/80 space-y-2 shadow-xs"
              >
                <span className="text-[10px] font-label text-[#7C3AED] font-extrabold">DANA DARURAT (20%)</span>
                <div className="text-2xl font-display font-black text-[#111318]">
                  {formatIDR(summary.finance.emergencyFund)}
                </div>
                <div className="w-full h-2 bg-[#F4F7FA] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-aura-gradient rounded-full"
                    style={{ width: `${Math.min(100, (summary.finance.emergencyFund / 5000000) * 100)}%` }}
                  />
                </div>
                <div className="text-[10px] text-[#64748B]">Target kunci maks. Rp5.000.000</div>
              </motion.div>

              <motion.div
                whileHover={{ y: -3 }}
                className="bg-[#111318] text-white rounded-[26px] p-5 space-y-1.5 shadow-md"
              >
                <span className="text-[10px] font-label text-[#E4FF54] font-extrabold">SETTLEMENT BERIKUTNYA</span>
                <div className="text-2xl font-display font-black">{summary.finance.nextSettlementDate}</div>
                <div className="text-[11px] text-slate-400">
                  Honor Peran Mitra: <strong className="text-white">{formatIDR(summary.finance.partnerHonorRole)}</strong>/bln
                </div>
              </motion.div>
            </div>
          ) : (
            <div className="p-5 rounded-3xl bg-white border border-black/[0.06] flex items-center gap-3 text-xs text-[#737373]">
              <Lock className="w-5 h-5 text-[#7C3AED] shrink-0" />
              <span>
                Data keuangan, saldo kas, dan bagi hasil disembunyikan otomatis sesuai hak akses peran{' '}
                <strong className="text-[#0A0A0B]">{user.role}</strong> (Konsep Web App ANARA Bagian 2).
              </span>
            </div>
          )}

          {/* Active Orders per Unit + 2027 Realization Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <h2 className="text-base font-display font-bold text-[#0A0A0B]">Order Aktif per Sub-Merek</h2>
              <div className="space-y-3">
                {(['studio', 'edukasi', 'tech'] as const).map((u) => {
                  const m = UNIT_META[u];
                  const val = summary.activeByUnit[u];
                  const hidden = user.role === 'social_admin' && u === 'edukasi';
                  return (
                    <div
                      key={u}
                      className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: m.color }} />
                        <div>
                          <div className="text-sm font-bold text-[#0A0A0B]">{m.name}</div>
                          <div className="text-[11px] text-[#737373]">PJ Baku: {m.defaultOwner}</div>
                        </div>
                      </div>
                      <span className="text-xl font-display font-bold text-[#0A0A0B]">
                        {hidden ? <Lock className="w-4 h-4 text-[#737373]" /> : val}
                      </span>
                    </div>
                  );
                })}
              </div>

              {summary.finance && (
                <div className="p-4 rounded-2xl border border-black/[0.06] bg-[#F7F7F5] space-y-1.5 text-xs">
                  <div className="font-bold text-[#0A0A0B] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-[#C6A15B]" /> Ambang Rekrutmen SOP-011
                  </div>
                  <p className="text-[#737373] leading-relaxed">
                    Syarat buka lowongan: omzet minimal <strong>Rp12.000.000</strong> selama 3 bulan beruntun & kas
                    minimal <strong>Rp15.000.000</strong>.
                  </p>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      summary.finance.recruitmentThresholdMet
                        ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                        : 'bg-zinc-200 text-zinc-700'
                    }`}
                  >
                    {summary.finance.recruitmentThresholdMet
                      ? 'Ambang Terpenuhi — Pemilik Dapat Membuka Lowongan'
                      : 'Belum Memenuhi Ambang — Rekrutmen Terkunci'}
                  </span>
                </div>
              )}
            </div>

            {summary.finance && (
              <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-black/[0.06] flex flex-col justify-between space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#7C3AED]" /> Realisasi vs Target Minimal & Optimal 2027
                    </h2>
                    <p className="text-xs text-[#737373] mt-0.5">
                      Target Minimal {formatIDR(summary.finance.targetMinimalMonthly)}/bln · Optimal{' '}
                      {formatIDR(summary.finance.targetOptimalMonthly)}/bln
                    </p>
                  </div>
                </div>

                {/* Animated Bar Chart */}
                <div className="grid grid-cols-4 gap-4 items-end h-52 pt-6 px-2">
                  {summary.finance.monthlySeries.map((pt) => {
                    const maxScale = summary.finance!.targetOptimalMonthly;
                    const realPct = Math.min(100, Math.round((pt.realisasi / maxScale) * 100));
                    const minPct = Math.min(100, Math.round((pt.minimal / maxScale) * 100));
                    return (
                      <div key={pt.month} className="flex flex-col items-center h-full justify-end gap-2">
                        <div className="text-[10px] font-mono font-bold text-[#0A0A0B]">
                          {pt.realisasi > 0 ? `${(pt.realisasi / 1000000).toFixed(1)}jt` : '—'}
                        </div>
                        <div className="relative w-full max-w-[64px] h-36 bg-[#F7F7F5] rounded-2xl overflow-hidden border border-black/[0.05] flex items-end">
                          {/* Minimal Target Line */}
                          <div
                            className="absolute inset-x-0 border-t-2 border-dashed border-[#C6A15B]/70 z-10"
                            style={{ bottom: `${minPct}%` }}
                            title="Target Minimal"
                          />
                          <motion.div
                            initial={{ height: 0 }}
                            animate={{ height: `${Math.max(realPct, pt.realisasi > 0 ? 8 : 0)}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                            className="w-full bg-aura-gradient rounded-t-xl"
                          />
                        </div>
                        <span className="text-xs font-semibold text-[#737373]">{pt.month}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-4 text-[11px] text-[#737373] pt-2 border-t border-black/[0.06]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-aura-gradient" /> Realisasi
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dashed border-[#C6A15B]" /> Garis Target Minimal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-[#F7F7F5] border border-black/10" /> Plafon Target Optimal
                  </span>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ============================================================
          TAB 2: PAPAN KERJA (KANBAN SOP) + TAMBAH PESANAN MANUAL
         ============================================================ */}
      {tab === 'kanban' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          {/* Kanban Toolbar with Manual Order Button */}
          <div className="bg-white rounded-3xl p-4 sm:p-5 border border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-display font-bold text-[#0A0A0B]">
                Papan Kerja Order ANARA ({orders.length})
              </h2>
              <p className="text-xs text-[#737373]">
                Pilih kartu order untuk mengelola tahap SOP, checklist, unggah file nyata, dan konfirmasi bayar QRIS.
              </p>
            </div>
            {canManageOrders && (
              <button
                onClick={() => setManualOrderOpen(true)}
                className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-aura-gradient text-white text-xs font-semibold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 active:scale-95 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Tambah Pesanan Manual</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Kanban Columns / List */}
            <div className={`${selectedOrder ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {orders.map((ord) => {
                  const uMeta = UNIT_META[ord.unit];
                  const stMeta = ORDER_STATUS_META[ord.status];
                  const doneChecks = (ord.sop_checks || []).filter((c) => c.is_done).length;
                  const totalChecks = (ord.sop_checks || []).length;
                  const active = selectedOrder?.id === ord.id;

                  return (
                    <motion.button
                      key={ord.id}
                      whileHover={{ y: -2 }}
                      onClick={() => setSelectedOrder(ord)}
                      className={`text-left p-5 rounded-3xl bg-white border transition-all space-y-3 ${
                        active
                          ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/15 shadow-md'
                          : 'border-black/[0.07] hover:border-black/20 shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-[#0A0A0B]">{ord.order_number}</span>
                        <span
                          className="text-[10px] font-bold px-2.5 py-0.5 rounded-full"
                          style={{ backgroundColor: `${uMeta.color}16`, color: uMeta.color }}
                        >
                          {uMeta.short}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-[#0A0A0B] line-clamp-1">{ord.package_name}</h3>
                        <p className="text-xs text-[#737373] mt-0.5">{ord.client_name}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${stMeta?.badgeClass}`}>
                          {stMeta?.label}
                        </span>
                        {ord.dp_scheme === '100/0' && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0F9D76]/12 text-[#0F9D76]">
                            Tanpa DP (100%)
                          </span>
                        )}
                      </div>

                      <div className="pt-2 border-t border-black/[0.05] flex items-center justify-between text-[11px] text-[#737373]">
                        <span>PJ: {ord.assignee_name.split(' ')[0]} {ord.assignee_name.split(' ')[1] || ''}</span>
                        {isExecutive ? (
                          <span className="font-bold text-[#0A0A0B]">{formatIDR(ord.final_amount)}</span>
                        ) : (
                          <span>
                            SOP {doneChecks}/{totalChecks}
                          </span>
                        )}
                      </div>

                      {/* AUTO GOOGLE DRIVE FOLDER BAR ON ORDER CARD (AFTER DP PAID — ADMIN MEDSOS, OWNER & FINANCE) */}
                      {['owner', 'partner', 'social_admin'].includes(user.role) &&
                        (Number(ord.is_dp_paid) === 1 ||
                          Number(ord.is_fully_paid) === 1 ||
                          ['pengerjaan', 'revisi', 'menunggu_pelunasan', 'serah_terima', 'selesai'].includes(ord.status)) && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="pt-2 border-t border-black/[0.05] flex flex-wrap items-center justify-between gap-1.5"
                          >
                            {ord.gdrive_folder_url ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#2563EB]">
                                  <FolderOpen className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    {ord.gdrive_status === 'auto_created'
                                      ? 'GDrive Auto ✓'
                                      : ord.gdrive_status === 'manual'
                                      ? 'GDrive Aktif'
                                      : 'Folder GDrive'}
                                  </span>
                                </span>
                                <div className="flex items-center gap-1">
                                  <span
                                    role="button"
                                    tabIndex={0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      navigator.clipboard?.writeText(ord.gdrive_folder_url || '');
                                      notify('ok', `Link Folder GDrive ${ord.order_number} berhasil disalin!`);
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2563EB] text-white hover:bg-blue-700 text-[10px] font-bold transition"
                                  >
                                    <Copy className="w-3 h-3" /> Copy Link
                                  </span>
                                  <a
                                    href={(() => {
                                      const digits = (ord.client_whatsapp || '').replace(/\D/g, '');
                                      const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
                                      const msg = `Halo Kak ${ord.client_name}, terima kasih pembayaran DP untuk pesanan *${ord.order_number}* (${ord.package_name}) sudah diterima!\n\nSilakan unggah seluruh data/bahan proyek melalui folder Google Drive resmi berikut:\n📁 ${ord.gdrive_folder_url}\n\nKabari kami jika bahan sudah diunggah ya Kak. Terima kasih! — Tim ANARA (${OFFICIAL_WA_DISPLAY})`;
                                      return intl
                                        ? `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`
                                        : buildWhatsAppLink(msg);
                                    })()}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0F9D76]/12 text-[#0F9D76] hover:bg-[#0F9D76]/20 text-[10px] font-bold transition"
                                  >
                                    <MessageCircle className="w-3 h-3" /> WA
                                  </a>
                                </div>
                              </>
                            ) : (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={async (e) => {
                                  e.stopPropagation();
                                  if (gdriveBusyId === ord.id) return;
                                  setGdriveBusyId(ord.id);
                                  try {
                                    const res = await api.generateOrderDriveFolder(ord.id, false);
                                    notify(
                                      'ok',
                                      res.gdrive_status === 'auto_created'
                                        ? `Folder GDrive ${ord.order_number} berhasil dibuat otomatis!`
                                        : `Link folder GDrive ${ord.order_number} siap digunakan!`
                                    );
                                    await refreshAll();
                                  } catch (err) {
                                    notify('err', err instanceof Error ? err.message : 'Gagal membuat folder GDrive.');
                                  } finally {
                                    setGdriveBusyId(null);
                                  }
                                }}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 text-[#2563EB] hover:bg-blue-100 border border-blue-200 text-[10px] font-bold transition"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>{gdriveBusyId === ord.id ? 'Membuat Folder...' : '+ Generate Link Folder GDrive'}</span>
                              </span>
                            )}
                          </div>
                        )}

                      {isExecutive && (
                        <div className="pt-2 border-t border-black/[0.05] flex items-center justify-end gap-1.5">
                          {Number(ord.is_fully_paid) === 1 && ord.status === 'selesai' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F9D76]/10 text-[#0F9D76] text-[10px] font-bold">
                              <Lock className="w-3 h-3" /> Terkunci · Lunas & Selesai
                            </span>
                          ) : (
                            <>
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingOrder(ord);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    setEditingOrder(ord);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#7C3AED]/10 text-[#7C3AED] hover:bg-[#7C3AED]/20 text-[10px] font-bold transition"
                              >
                                <Pencil className="w-3 h-3" /> Koreksi
                              </span>
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingOrder(ord);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.stopPropagation();
                                    setDeletingOrder(ord);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-[10px] font-bold transition"
                              >
                                <Trash2 className="w-3 h-3" /> Hapus
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Selected Order Inspector */}
            {selectedOrder && (
              <motion.div
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/[0.08] shadow-lg space-y-5 h-fit sticky top-24"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-[#7C3AED]">{selectedOrder.order_number}</span>
                    <h3 className="text-lg font-display font-bold text-[#0A0A0B]">{selectedOrder.package_name}</h3>
                    <p className="text-xs text-[#737373]">
                      {selectedOrder.client_name} · Tenggat {selectedOrder.deadline}
                    </p>
                  </div>
                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="text-xs font-semibold text-[#737373] hover:text-[#0A0A0B] px-2.5 py-1 rounded-full bg-[#F7F7F5]"
                  >
                    Tutup
                  </button>
                </div>

                {isExecutive && (
                  Number(selectedOrder.is_fully_paid) === 1 && selectedOrder.status === 'selesai' ? (
                    <div className="p-3 rounded-2xl bg-[#0F9D76]/10 border border-[#0F9D76]/25 flex items-center gap-2 text-[11px] font-semibold text-[#0F9D76]">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>Order Terkunci Permanen (Lunas & Selesai):</strong> Data, status, dan arsip transaksi tidak dapat dikoreksi atau dihapus.
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingOrder(selectedOrder)}
                        className="py-2 px-3 rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] hover:bg-[#7C3AED]/20 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Koreksi Order
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingOrder(selectedOrder)}
                        className="py-2 px-3 rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Hapus Order
                      </button>
                    </div>
                  )
                )}

                <p className="text-xs text-[#0A0A0B]/80 bg-[#F7F7F5] p-3.5 rounded-2xl leading-relaxed">
                  {selectedOrder.brief}
                </p>

                {/* Per-Item Negotiation Review Panel (Owner / Partner / Worker / Admin Medsos & WA) */}
                {!(Number(selectedOrder.is_fully_paid) === 1 && selectedOrder.status === 'selesai') &&
                  (() => {
                    let parsedItems: OrderLineItem[] = [];
                    try {
                      parsedItems = JSON.parse(selectedOrder.items_json || '[]');
                    } catch {
                      parsedItems = [];
                    }
                    if (!Array.isArray(parsedItems) || !parsedItems.some((it) => Boolean(it.nego_status))) return null;

                    return (
                      <div className="p-4 rounded-2xl bg-[#7C3AED]/[0.06] border border-[#7C3AED]/25 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#7C3AED] flex items-center gap-1.5">
                            <Handshake className="w-3.5 h-3.5" /> Review Negosiasi Harga per Item
                          </span>
                          <span className="text-[10px] text-[#737373] truncate max-w-[170px]">
                            {selectedOrder.client_email || 'Tanpa email'}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {parsedItems.map((it, idx) => {
                            const key = `${selectedOrder.id}-${idx}`;
                            const st = it.nego_status || 'pending_review';
                            const clientOffer = Number(it.client_offer ?? it.subtotal);
                            const showCounter = negoCounterOpenKey === key;

                            return (
                              <div key={key} className="p-3 rounded-xl bg-white border border-black/[0.07] space-y-2 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="font-bold text-[#0A0A0B]">
                                      {idx + 1}. {it.package_name} ×{it.qty}
                                    </p>
                                    <p className="text-[10px] text-[#737373]">
                                      Katalog: {formatIDR(it.subtotal)} · Ajuan Klien:{' '}
                                      <strong className="text-[#7C3AED]">{formatIDR(clientOffer)}</strong>
                                    </p>
                                    {it.worker_offer !== null && it.worker_offer !== undefined && (
                                      <p className="text-[10px] text-[#0F9D76] font-semibold">
                                        Harga Tim: {formatIDR(Number(it.worker_offer))}
                                      </p>
                                    )}
                                    {it.nego_note && (
                                      <p className="text-[10px] text-[#52525B] italic mt-0.5">&ldquo;{it.nego_note}&rdquo;</p>
                                    )}
                                  </div>
                                  <span
                                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                      st === 'agreed'
                                        ? 'bg-[#0F9D76] text-white'
                                        : st === 'approved'
                                        ? 'bg-[#7C3AED] text-white'
                                        : st === 'countered'
                                        ? 'bg-amber-500 text-white'
                                        : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {st === 'agreed'
                                      ? 'Sepakat ✓'
                                      : st === 'approved'
                                      ? 'Disetujui'
                                      : st === 'countered'
                                      ? 'Counter'
                                      : 'Menunggu'}
                                  </span>
                                </div>

                                {st === 'approved' && (
                                  <div className="pt-1.5 border-t border-black/[0.05] text-[11px] font-semibold text-[#0F9D76] flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Sudah Disetujui — Menunggu klien klik tombol Setuju di halamannya.</span>
                                  </div>
                                )}

                                {st === 'countered' && (
                                  <div className="pt-1.5 border-t border-black/[0.05] text-[11px] font-semibold text-amber-700">
                                    Penawaran balik {formatIDR(Number(it.worker_offer || 0))} sudah dikirim — Menunggu respon klien.
                                  </div>
                                )}

                                {st === 'pending_review' && (
                                  <div className="space-y-2 pt-1.5 border-t border-black/[0.05]">
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <button
                                        type="button"
                                        disabled={negoBusyKey === key}
                                        onClick={async () => {
                                          setNegoBusyKey(key);
                                          try {
                                            const res = await api.negotiateOrderItem(selectedOrder.id, {
                                              item_index: idx,
                                              action: 'approve',
                                            });
                                            notify(
                                              'ok',
                                              res.emailResult?.sent
                                                ? `Ajuan disetujui & email notifikasi terkirim ke ${selectedOrder.client_email}!`
                                                : `Ajuan disetujui! (Aktifkan Brevo/Resend di Setup → Payment & Email agar masuk inbox email klien.)`
                                            );
                                            await refreshAll();
                                          } catch (err) {
                                            notify('err', err instanceof Error ? err.message : 'Gagal menyetujui ajuan.');
                                          } finally {
                                            setNegoBusyKey(null);
                                          }
                                        }}
                                        className="py-1.5 px-2.5 rounded-lg bg-[#0F9D76] text-white text-[11px] font-bold hover:opacity-95 disabled:opacity-50"
                                      >
                                        ✓ Setujui ({formatIDR(clientOffer)})
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setNegoCounterOpenKey(showCounter ? null : key);
                                          setNegoCounterValues((prev) => ({
                                            ...prev,
                                            [key]: prev[key] || String(it.subtotal),
                                          }));
                                        }}
                                        className="py-1.5 px-2.5 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold hover:bg-amber-200"
                                      >
                                        {showCounter ? 'Batal' : 'Tolak & Beri Harga'}
                                      </button>
                                    </div>

                                    {showCounter && (
                                      <div className="space-y-1.5 p-2.5 rounded-lg bg-[#F7F7F5] border border-black/10">
                                        <input
                                          type="number"
                                          min={10000}
                                          step={5000}
                                          value={negoCounterValues[key] || ''}
                                          onChange={(e) =>
                                            setNegoCounterValues((prev) => ({ ...prev, [key]: e.target.value }))
                                          }
                                          placeholder="Nominal harga bisa dinego (Rp)"
                                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/10 font-mono font-bold text-xs"
                                        />
                                        <input
                                          type="text"
                                          value={negoCounterNotes[key] || ''}
                                          onChange={(e) =>
                                            setNegoCounterNotes((prev) => ({ ...prev, [key]: e.target.value }))
                                          }
                                          placeholder="Alasan / catatan untuk klien (opsional)"
                                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/10 text-xs"
                                        />
                                        <button
                                          type="button"
                                          disabled={negoBusyKey === key}
                                          onClick={async () => {
                                            const offerVal = Math.round(Number(negoCounterValues[key] || 0));
                                            if (!offerVal || offerVal <= 0) {
                                              notify('err', 'Masukkan nominal penawaran balik yang valid.');
                                              return;
                                            }
                                            setNegoBusyKey(key);
                                            try {
                                              const res = await api.negotiateOrderItem(selectedOrder.id, {
                                                item_index: idx,
                                                action: 'counter',
                                                worker_offer: offerVal,
                                                worker_note: negoCounterNotes[key] || undefined,
                                              });
                                              setNegoCounterOpenKey(null);
                                              notify(
                                                'ok',
                                                res.emailResult?.sent
                                                  ? `Penawaran balik ${formatIDR(offerVal)} terkirim ke email ${selectedOrder.client_email}!`
                                                  : `Penawaran balik ${formatIDR(offerVal)} tersimpan & tampil di halaman klien!`
                                              );
                                              await refreshAll();
                                            } catch (err) {
                                              notify('err', err instanceof Error ? err.message : 'Gagal kirim harga balik.');
                                            } finally {
                                              setNegoBusyKey(null);
                                            }
                                          }}
                                          className="w-full py-1.5 rounded-lg bg-[#0A0A0B] text-white text-[11px] font-bold hover:bg-zinc-800 disabled:opacity-50"
                                        >
                                          Kirim Harga Balik & Email Klien
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                {/* Status Mover (Owner / Partner / Worker / Admin Medsos) */}
                <div>
                  <label className="block text-[11px] font-bold text-[#0A0A0B] mb-1.5">Tahap SOP Kanban</label>
                  <select
                      value={selectedOrder.status}
                      disabled={Number(selectedOrder.is_fully_paid) === 1 && selectedOrder.status === 'selesai'}
                      onChange={async (e) => {
                        try {
                          await api.updateOrder(selectedOrder.id, { status: e.target.value as OrderStatus });
                          notify('ok', `Status ${selectedOrder.order_number} diperbarui.`);
                          await refreshAll();
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Gagal memperbarui status.');
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs font-semibold focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {KANBAN_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_META[st].label}
                        </option>
                    ))}
                  </select>
                </div>

                {/* Payment Confirmation Controls (Strictly Manager Keuangan / partner!) */}
                {isExecutive && (
                  <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0A0A0B]">Konfirmasi Kas & Auto-Split</span>
                      <span className="font-display font-bold">{formatIDR(selectedOrder.final_amount)}</span>
                    </div>

                    {selectedOrder.dp_scheme === '100/0' ? (
                      <button
                        disabled={selectedOrder.is_fully_paid === 1}
                        onClick={async () => {
                          try {
                            await api.confirmPayment(selectedOrder.id, 'full');
                            notify(
                              'ok',
                              `Pembayaran Penuh 100% ${selectedOrder.order_number} dikonfirmasi! Bagi hasil Auto-Split tercatat & file akhir terbuka.`
                            );
                            await refreshAll();
                          } catch (err) {
                            notify('err', err instanceof Error ? err.message : 'Gagal konfirmasi pelunasan.');
                          }
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-[#0F9D76] text-white text-xs font-semibold disabled:opacity-40 transition"
                      >
                        {selectedOrder.is_fully_paid ? 'Bayar Penuh Lunas + Auto-Split ✓' : 'Konfirmasi Bayar Penuh 100% & Auto-Split'}
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          disabled={selectedOrder.is_dp_paid === 1}
                          onClick={async () => {
                            try {
                              await api.confirmPayment(selectedOrder.id, 'dp');
                              notify('ok', `DP ${selectedOrder.order_number} dikonfirmasi! Status menjadi Pengerjaan.`);
                              await refreshAll();
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Gagal konfirmasi DP.');
                            }
                          }}
                          className="py-2.5 px-3 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold disabled:opacity-40 transition"
                        >
                          {selectedOrder.is_dp_paid ? 'DP Lunas ✓' : `Konfirmasi DP`}
                        </button>
                        <button
                          disabled={selectedOrder.is_fully_paid === 1}
                          onClick={async () => {
                            try {
                              await api.confirmPayment(selectedOrder.id, 'pelunasan');
                              notify(
                                'ok',
                                `Pelunasan ${selectedOrder.order_number} dikonfirmasi! Bagi hasil Auto-Split tercatat & file akhir terbuka.`
                              );
                              await refreshAll();
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Gagal konfirmasi pelunasan.');
                            }
                          }}
                          className="py-2.5 px-3 rounded-xl bg-[#0F9D76] text-white text-xs font-semibold disabled:opacity-40 transition"
                        >
                          {selectedOrder.is_fully_paid ? 'Lunas + Split ✓' : 'Lunas & Auto-Split'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Interactive SOP Checklist */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-[#0A0A0B]">Checklist SOP Order</div>
                  {(selectedOrder.sop_checks || []).map((chk) => (
                    <button
                      key={chk.id}
                      onClick={async () => {
                        try {
                          await api.toggleSopCheck(selectedOrder.id, chk.id);
                          await refreshAll();
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Gagal ubah checklist.');
                        }
                      }}
                      className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-xl bg-[#F7F7F5] hover:bg-zinc-100 transition text-xs"
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 mt-0.5 ${chk.is_done ? 'text-[#0F9D76]' : 'text-zinc-300'}`}
                      />
                      <div>
                        <span className="font-mono font-bold text-[10px] text-[#7C3AED] mr-1.5">{chk.sop_code}</span>
                        <span className={chk.is_done ? 'line-through text-[#737373]' : 'text-[#0A0A0B]'}>
                          {chk.label}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                {/* ============================================================
                    GOOGLE DRIVE AUTO-FOLDER BAHAN KLIEN (SETELAH DP BERHASIL)
                    Bisa di-copy & dikelola oleh Admin Medsos, Pemilik, dan Keuangan
                   ============================================================ */}
                {['owner', 'partner', 'social_admin'].includes(user.role) &&
                  (Number(selectedOrder.is_dp_paid) === 1 ||
                    Number(selectedOrder.is_fully_paid) === 1 ||
                    ['pengerjaan', 'revisi', 'menunggu_pelunasan', 'serah_terima', 'selesai'].includes(
                      selectedOrder.status
                    )) && (
                    <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50/90 via-indigo-50/60 to-emerald-50/60 border border-blue-200/80 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB] flex items-center gap-1">
                            <FolderOpen className="w-3.5 h-3.5" /> Folder Bahan Klien (Google Drive)
                          </span>
                          <p className="text-xs font-bold text-[#0A0A0B] mt-0.5 truncate">
                            {selectedOrder.gdrive_folder_name ||
                              `[ANARA] ${selectedOrder.order_number} - ${selectedOrder.client_name}`}
                          </p>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            selectedOrder.gdrive_status === 'auto_created'
                              ? 'bg-[#0F9D76] text-white'
                              : selectedOrder.gdrive_status === 'manual'
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                          }`}
                        >
                          {selectedOrder.gdrive_status === 'auto_created'
                            ? 'Auto-Created ✓'
                            : selectedOrder.gdrive_status === 'manual'
                            ? 'Link Kustom'
                            : selectedOrder.gdrive_status === 'root_fallback'
                            ? 'Folder Induk'
                            : 'Siap Setup'}
                        </span>
                      </div>

                      {selectedOrder.gdrive_folder_url ? (
                        <>
                          <div className="p-2.5 rounded-xl bg-white/90 border border-blue-200/70 text-[11px] font-mono text-[#1E3A8A] break-all">
                            {selectedOrder.gdrive_folder_url}
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(selectedOrder.gdrive_folder_url || '');
                                notify('ok', `Link Folder GDrive ${selectedOrder.order_number} berhasil disalin!`);
                              }}
                              className="py-2 px-3 rounded-xl bg-[#2563EB] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:bg-blue-700 active:scale-95 transition"
                            >
                              <Copy className="w-3.5 h-3.5" /> Copy Link GDrive
                            </button>
                            <a
                              href={(() => {
                                const digits = (selectedOrder.client_whatsapp || '').replace(/\D/g, '');
                                const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
                                const msg = `Halo Kak ${selectedOrder.client_name}, terima kasih pembayaran DP untuk pesanan *${selectedOrder.order_number}* (${selectedOrder.package_name}) sudah berhasil!\n\nSilakan unggah seluruh data/bahan proyek melalui folder Google Drive resmi berikut:\n📁 ${selectedOrder.gdrive_folder_url}\n\nKabari kami setelah bahan selesai diunggah agar tim langsung memproses ya Kak. Terima kasih! — Tim ANARA (${OFFICIAL_WA_DISPLAY})`;
                                return intl
                                  ? `https://wa.me/${intl}?text=${encodeURIComponent(msg)}`
                                  : buildWhatsAppLink(msg);
                              })()}
                              target="_blank"
                              rel="noreferrer"
                              className="py-2 px-3 rounded-xl bg-[#0F9D76] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-95 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" /> Kirim ke WA Klien
                            </a>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                            <div className="flex items-center gap-2">
                              <a
                                href={selectedOrder.gdrive_folder_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" /> Buka Folder
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  const msg = `Halo Kak ${selectedOrder.client_name}, silakan upload data bahan untuk pesanan ${selectedOrder.order_number} di folder Google Drive berikut:\n${selectedOrder.gdrive_folder_url}`;
                                  navigator.clipboard?.writeText(msg);
                                  notify('ok', 'Teks pesan + link GDrive berhasil disalin!');
                                }}
                                className="font-semibold text-[#52525B] hover:text-[#0A0A0B] hover:underline"
                              >
                                Copy Pesan + Link
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGdriveId(
                                    editingGdriveId === selectedOrder.id ? null : selectedOrder.id
                                  );
                                  setGdriveManualUrl(selectedOrder.gdrive_folder_url || '');
                                }}
                                className="font-semibold text-[#7C3AED] hover:underline"
                              >
                                {editingGdriveId === selectedOrder.id ? 'Batal' : 'Edit Link'}
                              </button>
                              <button
                                type="button"
                                disabled={gdriveBusyId === selectedOrder.id}
                                onClick={async () => {
                                  setGdriveBusyId(selectedOrder.id);
                                  try {
                                    const res = await api.generateOrderDriveFolder(selectedOrder.id, true);
                                    notify(
                                      'ok',
                                      res.gdrive_status === 'auto_created'
                                        ? 'Folder Google Drive baru berhasil digenerate otomatis!'
                                        : 'Link folder diperbarui (pasang URL Apps Script di Setup → Payment, Email & GDrive untuk auto-create folder nyata).'
                                    );
                                    await refreshAll();
                                  } catch (err) {
                                    notify('err', err instanceof Error ? err.message : 'Gagal generate ulang.');
                                  } finally {
                                    setGdriveBusyId(null);
                                  }
                                }}
                                className="inline-flex items-center gap-1 font-semibold text-[#0A0A0B] hover:underline disabled:opacity-40"
                              >
                                <RefreshCw
                                  className={`w-3 h-3 ${gdriveBusyId === selectedOrder.id ? 'animate-spin' : ''}`}
                                />
                                Generate Ulang
                              </button>
                            </div>
                          </div>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={gdriveBusyId === selectedOrder.id}
                          onClick={async () => {
                            setGdriveBusyId(selectedOrder.id);
                            try {
                              await api.generateOrderDriveFolder(selectedOrder.id, false);
                              notify('ok', 'Link folder Google Drive berhasil dibuat!');
                              await refreshAll();
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Gagal membuat folder GDrive.');
                            } finally {
                              setGdriveBusyId(null);
                            }
                          }}
                          className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-blue-700 transition"
                        >
                          <FolderOpen className="w-4 h-4" />
                          <span>
                            {gdriveBusyId === selectedOrder.id
                              ? 'Membuat Folder Google Drive...'
                              : 'Generate Link Folder Google Drive Sekarang'}
                          </span>
                        </button>
                      )}

                      {editingGdriveId === selectedOrder.id && (
                        <div className="pt-2 border-t border-blue-200/70 flex gap-2">
                          <input
                            type="url"
                            value={gdriveManualUrl}
                            onChange={(e) => setGdriveManualUrl(e.target.value)}
                            placeholder="https://drive.google.com/drive/folders/..."
                            className="flex-1 px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await api.updateOrderDriveFolder(selectedOrder.id, {
                                  gdrive_folder_url: gdriveManualUrl.trim(),
                                });
                                setEditingGdriveId(null);
                                notify('ok', 'Link Folder Google Drive diperbarui!');
                                await refreshAll();
                              } catch (err) {
                                notify('err', err instanceof Error ? err.message : 'Link tidak valid.');
                              }
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#0A0A0B] text-white text-xs font-bold shrink-0"
                          >
                            Simpan
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {/* Real File Upload & Files List */}
                <div className="pt-3 border-t border-black/[0.06] space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#0A0A0B]">
                        Upload & Berkas Order ({(selectedOrder.files || []).length})
                      </span>
                      <span className="text-[10px] text-[#737373]">Maks 1,4 MB · Foto otomatis dikompres</span>
                    </div>

                    {/* Existing uploaded files */}
                    {(selectedOrder.files || []).length > 0 && (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {(selectedOrder.files || []).map((f) => (
                          <div
                            key={f.id}
                            className="p-2.5 rounded-xl bg-[#F7F7F5] border border-black/[0.05] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="min-w-0">
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white border border-black/10 mr-1.5">
                                {f.file_category.replace('_', ' ')}
                              </span>
                              <span className="font-semibold text-[#0A0A0B] truncate inline-block max-w-[155px] align-bottom">
                                {f.file_name}
                              </span>
                            </div>
                            <a
                              href={api.getFileDownloadUrl(f.file_url)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => {
                                if (!f.file_url || f.file_url.startsWith('#')) {
                                  e.preventDefault();
                                  notify('ok', `Berkas contoh "${f.file_name}" (unggah file nyata di bawah untuk unduh langsung).`);
                                }
                              }}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0A0A0B] text-white text-[10px] font-semibold hover:bg-zinc-800"
                            >
                              <Download className="w-3 h-3" /> Unduh
                            </a>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Real Multi-File <input type="file" multiple> uploader */}
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <select
                          value={newFileCat}
                          onChange={(e) => setNewFileCat(e.target.value as 'bahan' | 'draf' | 'file_akhir')}
                          className="px-2.5 py-2 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs font-semibold"
                        >
                          <option value="bahan">Bahan Klien</option>
                          <option value="draf">Draf Review</option>
                          <option value="file_akhir">File Akhir (Terkunci sblm Lunas)</option>
                        </select>
                        <label className="flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F7F5] border border-dashed border-black/20 hover:border-[#7C3AED] cursor-pointer text-xs truncate">
                          <span className="flex items-center gap-1.5 truncate text-[#52525B]">
                            <Paperclip className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
                            <span className="truncate">
                              {uploadFiles.length > 0
                                ? `${uploadFiles.length} berkas dipilih (+ tambah lagi)`
                                : 'Pilih 1 atau banyak berkas...'}
                            </span>
                          </span>
                          <input
                            type="file"
                            multiple
                            onChange={(e) => {
                              const picked = Array.from(e.target.files || []);
                              if (picked.length > 0) {
                                setUploadFiles((prev) => [...prev, ...picked]);
                              }
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {/* Selected Multi-File Queue */}
                      {uploadFiles.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-[#F7F7F5] border border-black/[0.06] space-y-1.5 max-h-36 overflow-y-auto">
                          {uploadFiles.map((file, idx) => (
                            <div key={`${file.name}-${idx}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="truncate text-[#0A0A0B] font-medium">
                                {idx + 1}. {file.name}{' '}
                                <span className="text-[#737373]">({Math.max(1, Math.round(file.size / 1024))} KB)</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setUploadFiles((prev) => prev.filter((_, i) => i !== idx))}
                                className="text-rose-600 font-bold px-1.5 hover:underline shrink-0"
                              >
                                Hapus
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        disabled={uploadFiles.length === 0 || uploadingFile}
                        onClick={async () => {
                          if (uploadFiles.length === 0) return;
                          setUploadingFile(true);
                          let okCount = 0;
                          const failedNames: string[] = [];
                          try {
                            for (let i = 0; i < uploadFiles.length; i++) {
                              const f = uploadFiles[i];
                              setUploadProgress(`Mengunggah ${i + 1} dari ${uploadFiles.length}: ${f.name}...`);
                              try {
                                const prepared = await prepareFileForUpload(f);
                                await api.uploadOrderFile(selectedOrder.id, {
                                  file_category: newFileCat,
                                  ...prepared,
                                });
                                okCount++;
                              } catch (e) {
                                failedNames.push(`${f.name} (${e instanceof Error ? e.message : 'gagal'})`);
                              }
                            }
                            setUploadFiles([]);
                            if (failedNames.length === 0) {
                              notify('ok', `${okCount} berkas berhasil diunggah sekaligus!`);
                            } else {
                              notify('err', `${okCount} berhasil, ${failedNames.length} gagal: ${failedNames[0]}`);
                            }
                            await refreshAll();
                          } finally {
                            setUploadingFile(false);
                            setUploadProgress(null);
                          }
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 hover:bg-zinc-800 transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {uploadingFile
                            ? uploadProgress || 'Mengunggah berkas...'
                            : uploadFiles.length > 1
                            ? `Upload ${uploadFiles.length} Berkas Sekaligus`
                            : 'Upload Berkas Nyata'}
                        </span>
                      </button>
                    </div>
                  </div>

                {canManageOrders && (
                  <a
                    href={buildWhatsAppLink(
                      `Halo ${selectedOrder.client_name}, pembaruan untuk pesanan ${selectedOrder.order_number} (${selectedOrder.package_name}): status saat ini ${ORDER_STATUS_META[selectedOrder.status]?.label}. — Tim ANARA (${OFFICIAL_WA_DISPLAY})`
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full py-2.5 rounded-xl bg-[#0F9D76]/12 text-[#0F9D76] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#0F9D76]/20 transition"
                  >
                    <MessageCircle className="w-4 h-4" /> Kirim Pembaruan WA Resmi ({OFFICIAL_WA_DISPLAY})
                  </a>
                )}
              </motion.div>
            )}
          </div>
        </motion.div>
      )}

      {/* ============================================================
          TAB 2B: INVOICE & KUITANSI RESMI ANARA
         ============================================================ */}
      {tab === 'invoices' && invoicesData && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-3xl p-5 border border-black/[0.06]">
              <span className="text-[10px] font-label text-[#737373]">TAGIHAN BELUM LUNAS</span>
              <div className="text-2xl font-display font-bold text-[#C6A15B] mt-1">
                {formatIDR(
                  invoicesData.invoices
                    .filter((i) => i.status !== 'paid')
                    .reduce((s, i) => s + Number(i.amount || 0), 0)
                )}
              </div>
              <p className="text-[11px] text-[#737373] mt-0.5">
                {invoicesData.invoices.filter((i) => i.status !== 'paid').length} tagihan aktif
              </p>
            </div>
            <div className="bg-white rounded-3xl p-5 border border-black/[0.06]">
              <span className="text-[10px] font-label text-[#737373]">TOTAL KUITANSI LUNAS</span>
              <div className="text-2xl font-display font-bold text-[#0F9D76] mt-1">
                {formatIDR(
                  invoicesData.invoices
                    .filter((i) => i.status === 'paid')
                    .reduce((s, i) => s + Number(i.amount || 0), 0)
                )}
              </div>
              <p className="text-[11px] text-[#737373] mt-0.5">
                {invoicesData.invoices.filter((i) => i.status === 'paid').length} kuitansi terverifikasi
              </p>
            </div>
            <div className="bg-[#0A0A0B] text-white rounded-3xl p-5 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-label text-[#C6A15B] flex items-center gap-1">
                  <QrCode className="w-3.5 h-3.5" /> PEMBAYARAN QRIS RESMI
                </span>
                <div className="text-sm font-bold mt-1">{OFFICIAL_QRIS_MERCHANT}</div>
                <div className="font-mono text-[11px] text-zinc-300 mt-0.5">NMID: {OFFICIAL_QRIS_NMID}</div>
                <a
                  href={OFFICIAL_QRIS_IMAGE}
                  download="QRIS-Anara-Studio.jpg"
                  className="inline-flex items-center gap-1 text-[10px] text-[#1FA2FF] hover:underline mt-1.5"
                >
                  <Download className="w-3 h-3" /> Unduh Gambar QRIS
                </a>
              </div>
              <img src={OFFICIAL_QRIS_IMAGE} alt="QRIS ANARA" className="w-16 h-auto rounded-xl bg-white p-1 shrink-0" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Generate Invoice Form */}
            <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4 h-fit">
              <div>
                <span className="text-[10px] font-label text-[#7C3AED] font-bold">TERBITKAN TAGIHAN RESMI</span>
                <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5">Buat Invoice Baru</h2>
                <p className="text-xs text-[#737373] mt-1">
                  Nominal DP atau Pelunasan otomatis mengikuti nilai kontrak order dan siap dicetak PDF atau dikirim via WhatsApp.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold mb-1">Pilih Pesanan (Order)</label>
                  <select
                    value={invOrderId}
                    onChange={(e) => setInvOrderId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  >
                    {orders.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.order_number} · {o.client_name} ({formatIDR(o.final_amount)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'full', label: 'Tanpa DP (100%)' },
                      { id: 'dp', label: 'Tagihan DP' },
                      { id: 'pelunasan', label: 'Pelunasan' },
                    ] as const
                  ).map((tp) => (
                    <button
                      type="button"
                      key={tp.id}
                      onClick={() => setInvType(tp.id)}
                      className={`py-2.5 px-1.5 rounded-xl text-[11px] font-semibold border transition ${
                        invType === tp.id
                          ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]'
                          : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/10'
                      }`}
                    >
                      {tp.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block font-semibold mb-1">Tanggal Jatuh Tempo</label>
                  <input
                    type="date"
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10"
                  />
                </div>

                <button
                  onClick={async () => {
                    if (!invOrderId) return;
                    try {
                      const res = await api.createInvoice({
                        order_id: invOrderId,
                        invoice_type: invType,
                        due_date: invDueDate,
                      });
                      notify('ok', `Invoice resmi ${res.invoice_number} berhasil diterbitkan!`);
                      await refreshAll();
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal menerbitkan invoice.');
                    }
                  }}
                  className="w-full py-3.5 rounded-2xl bg-aura-gradient text-white font-semibold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition"
                >
                  <ReceiptText className="w-4 h-4" />
                  <span>Terbitkan Invoice Resmi</span>
                </button>
              </div>
            </div>

            {/* Invoices & Receipts List */}
            <div className="lg:col-span-8 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-display font-bold text-[#0A0A0B]">
                  Daftar Invoice & Kuitansi ({invoicesData.invoices.length})
                </h2>
                <div className="flex items-center gap-1.5">
                  {(['all', 'unpaid', 'paid'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setInvFilter(f)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition ${
                        invFilter === f ? 'bg-[#0A0A0B] text-white' : 'bg-[#F7F7F5] text-[#737373]'
                      }`}
                    >
                      {f === 'all' ? 'Semua' : f === 'unpaid' ? 'Belum Lunas' : 'Lunas'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {invoicesData.invoices
                  .filter((inv) =>
                    invFilter === 'all' ? true : invFilter === 'paid' ? inv.status === 'paid' : inv.status !== 'paid'
                  )
                  .map((inv) => (
                    <div
                      key={inv.id}
                      className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#0A0A0B]">{inv.invoice_number}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-black/10 uppercase">
                            {inv.invoice_type === 'full' ? 'Bayar Penuh 100%' : inv.invoice_type === 'dp' ? 'DP' : 'Pelunasan'}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              inv.status === 'paid'
                                ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                                : inv.status === 'pending_verification'
                                ? 'bg-[#1FA2FF]/15 text-[#0077CC]'
                                : 'bg-[#C6A15B]/15 text-[#9A7836]'
                            }`}
                          >
                            {inv.status === 'paid'
                              ? 'Lunas ✓'
                              : inv.status === 'pending_verification'
                              ? 'Menunggu Verifikasi'
                              : `Jatuh Tempo ${inv.due_date}`}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#0A0A0B]">
                          {inv.client_name} · <span className="font-normal text-[#737373]">{inv.package_name}</span>
                        </p>
                        <p className="text-sm font-display font-bold text-[#7C3AED]">{formatIDR(inv.amount)}</p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        <button
                          onClick={() =>
                            setPreviewInvoice({
                              ...inv,
                              bank_name: invoicesData.bankInfo.bankName,
                              bank_account_number: invoicesData.bankInfo.bankAccountNumber,
                              bank_account_holder: invoicesData.bankInfo.bankAccountHolder,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 transition"
                        >
                          <ReceiptText className="w-3.5 h-3.5" />
                          <span>{inv.status === 'paid' ? 'Kuitansi PDF' : 'Invoice PDF'}</span>
                        </button>
                        {user.role === 'partner' && inv.status !== 'paid' && (
                          <button
                            onClick={async () => {
                              try {
                                await api.confirmPayment(inv.order_id, inv.invoice_type);
                                notify(
                                  'ok',
                                  `${inv.invoice_number} dikonfirmasi LUNAS oleh Manager Keuangan!`
                                );
                                await refreshAll();
                              } catch (err) {
                                notify('err', err instanceof Error ? err.message : 'Gagal konfirmasi.');
                              }
                            }}
                            className="px-3.5 py-2 rounded-full bg-[#0F9D76] text-white text-xs font-semibold hover:opacity-90 transition"
                          >
                            Konfirmasi Lunas
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* ============================================================
          TAB 3: GENERATOR 7 TEMPLAT KONTRAK RESMI
         ============================================================ */}
      {tab === 'contracts' && contractsData && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Generator Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4 h-fit">
            <div>
              <span className="text-[10px] font-label text-[#7C3AED] font-bold">8 TEMPLAT RESMI ANARA</span>
              <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5">Terbitkan Kontrak Otomatis</h2>
              <p className="text-xs text-[#737373] mt-1">
                Isian yang diketahui terisi otomatis; kolom kosong ditandai <code>[BELUM DIISI]</code> dan tidak
                ditebak. Ketentuan baku terkunci oleh sistem.
              </p>
            </div>

            <div className="space-y-2">
              {contractsData.templates.map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => setTplCode(t.code)}
                  className={`w-full text-left p-3 rounded-2xl border transition flex items-center justify-between gap-2 ${
                    tplCode === t.code
                      ? 'bg-[#0A0A0B] text-white border-[#0A0A0B]'
                      : 'bg-[#F7F7F5] text-[#0A0A0B] border-black/[0.05] hover:bg-zinc-100'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold">
                      {t.code} · {t.name}
                    </div>
                    <div className={`text-[10px] ${tplCode === t.code ? 'text-zinc-300' : 'text-[#737373]'}`}>
                      {t.sourceLabel}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] shrink-0 opacity-80">{t.prefix || '1 Hal'}</span>
                </button>
              ))}
            </div>

            {['03', '04', '05', '06'].includes(tplCode) && (
              <div>
                <label className="block text-xs font-semibold mb-1.5">Tautkan Data Order (Opsional)</label>
                <select
                  value={tplOrderId}
                  onChange={(e) => setTplOrderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs"
                >
                  <option value="">— Tanpa order (isian ditandai [BELUM DIISI]) —</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.order_number} · {o.client_name} ({o.unit.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(tplCode === '02' || tplCode === '08') && settingsData && (
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  {tplCode === '08'
                    ? 'Pilih Kandidat / Admin Medsos & WA (Opsional — bisa dikosongkan untuk draf siap cetak)'
                    : 'Pilih Pekerja / Admin Medsos'}
                </label>
                <select
                  value={tplWorkerId}
                  onChange={(e) => setTplWorkerId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs"
                >
                  <option value="">— Draf kosong / pilih pekerja —</option>
                  {settingsData.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.role_type})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              onClick={async () => {
                try {
                  const res = await api.generateContract({
                    template_code: tplCode,
                    order_id: tplOrderId || undefined,
                    worker_id: tplWorkerId || undefined,
                  });
                  notify('ok', `Kontrak ${res.contract_number} berhasil diterbitkan! (Kode WA: ${res.verify_code})`);
                  await refreshAll();
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Gagal menerbitkan kontrak.');
                }
              }}
              className="w-full py-3.5 rounded-2xl bg-aura-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#7C3AED]/20 active:scale-[0.98] transition"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate PDF Berkop Aura</span>
            </button>
          </div>

          {/* Generated Contracts List */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
            <h2 className="text-base font-display font-bold text-[#0A0A0B]">Arsip Kontrak Terbit ({contractsData.contracts.length})</h2>
            <div className="space-y-3">
              {contractsData.contracts.map((ct) => (
                <div
                  key={ct.id}
                  className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#0A0A0B]">{ct.contract_number}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white border border-black/10">
                        Templat {ct.template_code}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          ct.status === 'signed'
                            ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                            : 'bg-[#C6A15B]/15 text-[#9A7836]'
                        }`}
                      >
                        {ct.status === 'signed' ? 'Disetujui Digital' : `Kode WA: ${ct.verify_code}`}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#0A0A0B] mt-1">{ct.title}</p>
                    <p className="text-[11px] text-[#737373]">Dibuat oleh {ct.created_by}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    <button
                      onClick={() => setPreviewContract(ct)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-black/10 text-[#0A0A0B] text-xs font-semibold hover:bg-zinc-100 transition"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Pratinjau</span>
                    </button>
                    <button
                      onClick={async () => {
                        try {
                          await downloadContractPdf(ct);
                          notify('ok', `PDF Kontrak ${ct.contract_number} berhasil diunduh.`);
                        } catch {
                          notify('err', 'Gagal mengunduh file PDF kontrak.');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-aura-gradient text-white text-xs font-semibold hover:opacity-95 active:scale-95 transition shadow-sm shadow-[#7C3AED]/20"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}

      {/* ============================================================
          TAB 4: KEUANGAN, KALKULATOR BAGI HASIL & SETTLEMENT TGL 5
         ============================================================ */}
      {tab === 'finance' && financeData && (() => {
        const totalAllIncome = financeData.splits.reduce((s, x) => s + Number(x.gross_amount || 0), 0);
        const totalAllExpense = (financeData.expenses || []).reduce((s, x) => s + Number(x.amount || 0), 0);
        const netAllCash = totalAllIncome - totalAllExpense;

        return (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            {/* Executive Finance Sub-Navigation + Live Cashflow Pulse */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-black/[0.06] shadow-xs space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/20 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-[#0F9D76] block">TOTAL PEMASUKAN (OMZET)</span>
                    <span className="text-lg font-display font-bold text-[#0A0A0B]">{formatIDR(totalAllIncome)}</span>
                  </div>
                  <TrendingUp className="w-5 h-5 text-[#0F9D76]" />
                </div>
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200/70 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-rose-600 block">TOTAL PENGELUARAN</span>
                    <span className="text-lg font-display font-bold text-rose-700">- {formatIDR(totalAllExpense)}</span>
                  </div>
                  <Wallet className="w-5 h-5 text-rose-500" />
                </div>
                <div className="p-3.5 rounded-2xl bg-[#0A0A0B] text-white flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-zinc-400 block">ARUS KAS BERSIH</span>
                    <span className="text-lg font-display font-bold text-white">{formatIDR(netAllCash)}</span>
                  </div>
                  <Sparkles className="w-5 h-5 text-violet-300" />
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'income', label: 'Pemasukan & Bagi Hasil', icon: TrendingUp },
                    { id: 'expenses', label: `Pengeluaran & Laporan PDF (${(financeData.expenses || []).length})`, icon: Wallet },
                    { id: 'tools', label: 'Kalkulator & Settlement Tgl 5', icon: Calculator },
                  ] as const
                ).map((ft) => {
                  const Icon = ft.icon;
                  const active = financeSubTab === ft.id;
                  return (
                    <button
                      key={ft.id}
                      type="button"
                      onClick={() => setFinanceSubTab(ft.id)}
                      className={`relative px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap flex items-center gap-2 transition ${
                        active ? 'text-white' : 'bg-[#F7F7F5] text-[#52525B] hover:text-[#0A0A0B]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="finance-subtab-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-2xl bg-aura-gradient shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Icon className="w-3.5 h-3.5" />
                        {ft.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SUB-TAB 1: PEMASUKAN & BAGI HASIL */}
            {financeSubTab === 'income' && (
              <FinanceMonitorPanel
                activePhase={financeData.activePhase}
                ownerName={financeData.ownerName || 'M. Wilda Alfiansyah'}
                partnerName={financeData.partnerName || 'M. Fadilah Alkadri'}
                emergencyCap={financeData.emergencyCap || 5000000}
                splits={financeData.splits}
                ledger={financeData.ledger}
                workers={financeData.workers || []}
              />
            )}

            {/* SUB-TAB 2: PENGELUARAN, GAJI, BAGI HASIL & LAPORAN PDF */}
            {financeSubTab === 'expenses' && (
              <ExpenseManagerPanel
                expenses={financeData.expenses || []}
                splits={financeData.splits}
                workers={financeData.workers || []}
                ownerName={financeData.ownerName || 'M. Wilda Alfiansyah'}
                partnerName={financeData.partnerName || 'M. Fadilah Alkadri'}
                onNotify={notify}
                onRefresh={refreshAll}
              />
            )}

            {/* SUB-TAB 3: KALKULATOR & SETTLEMENT TANGGAL 5 */}
            {financeSubTab === 'tools' && (
              <div className="space-y-6">
          {/* Interactive Official ANARA Split Calculator */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-label text-[#7C3AED] font-bold">KALKULATOR BAGI HASIL ANARA</span>
                <h2 className="text-lg font-display font-bold text-[#0A0A0B] flex items-center gap-2 mt-0.5">
                  <Calculator className="w-5 h-5 text-[#7C3AED]" /> Simulasi Pembagian Otomatis per Order
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3] as const).map((ph) => (
                  <button
                    key={ph}
                    onClick={() => setSimPhase(ph)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                      simPhase === ph ? 'bg-[#0A0A0B] text-white' : 'bg-[#F7F7F5] text-[#737373]'
                    }`}
                  >
                    Fase {ph}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">
                  Nilai Order Lunas: <span className="font-display font-bold text-[#7C3AED]">{formatIDR(simAmount)}</span>
                </label>
                <input
                  type="range"
                  min={250000}
                  max={10000000}
                  step={50000}
                  value={simAmount}
                  onChange={(e) => setSimAmount(Number(e.target.value))}
                  className="w-full accent-[#7C3AED]"
                />
              </div>
              <label className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={simReferral}
                  onChange={(e) => setSimReferral(e.target.checked)}
                  className="accent-[#7C3AED] w-4 h-4"
                />
                <span>Ada Perujuk / Referral 5% (dipotong sebelum 4 pos)</span>
              </label>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <div className="text-[10px] font-label text-[#737373]">JASA PENGERJA ({simPhaseCfg.worker}%)</div>
                <div className="text-base font-display font-bold text-[#0A0A0B] mt-1">{formatIDR(simWorker)}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <div className="text-[10px] font-label text-[#737373]">KAS USAHA ({simPhaseCfg.cash}%)</div>
                <div className="text-base font-display font-bold text-[#0A0A0B] mt-1">{formatIDR(simCash)}</div>
                <div className="text-[10px] text-[#7C3AED]">Darurat 20%: {formatIDR(simEmergency)}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.05]">
                <div className="text-[10px] font-label text-[#737373]">OPERASIONAL ({simPhaseCfg.ops}%)</div>
                <div className="text-base font-display font-bold text-[#0A0A0B] mt-1">{formatIDR(simOps)}</div>
                <div className="text-[10px] text-[#737373]">Honor Mitra: {formatIDR(simPhaseCfg.honor)}/bln</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#7C3AED]/[0.08] border border-[#7C3AED]/25">
                <div className="text-[10px] font-label text-[#7C3AED]">LABA PEMILIK (60%)</div>
                <div className="text-base font-display font-bold text-[#0A0A0B] mt-1">{formatIDR(simOwner60)}</div>
                <div className="text-[10px] text-[#737373]">Dari total laba {formatIDR(simProfit)}</div>
              </div>
              <div className="p-4 rounded-2xl bg-[#0F9D76]/[0.08] border border-[#0F9D76]/25">
                <div className="text-[10px] font-label text-[#0F9D76]">LABA MITRA (40%)</div>
                <div className="text-base font-display font-bold text-[#0A0A0B] mt-1">{formatIDR(simPartner40)}</div>
                {simReferral && <div className="text-[10px] text-[#C6A15B]">Referral 5%: {formatIDR(simRefAmt)}</div>}
              </div>
            </div>
          </div>

          {/* Settlement Tanggal 5 */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-display font-bold text-[#0A0A0B]">
                  Settlement Bulanan Tanggal 5 (SOP-008 & SOP-009)
                </h2>
                <p className="text-xs text-[#737373]">
                  Manager Keuangan menyusun laporan; pencairan laba (60/40) & honor peran berjalan setelah disetujui Pemilik.
                </p>
              </div>
              {user.role === 'partner' && (
                <button
                  onClick={async () => {
                    try {
                      await api.createSettlement();
                      notify('ok', 'Laporan Settlement tanggal 5 bulan berjalan disusun & dikirim ke Pemilik!');
                      await refreshAll();
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal menyusun settlement.');
                    }
                  }}
                  className="px-4 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 transition"
                >
                  Susun Laporan Bulan Ini
                </button>
              )}
            </div>

            <div className="space-y-3">
              {financeData.settlements.map((s: SettlementRecord) => (
                <div
                  key={s.id}
                  className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#0A0A0B]">Periode {s.month_key}</span>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white border">
                        Fase {s.phase}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          s.status === 'approved'
                            ? 'bg-[#0F9D76]/15 text-[#0F9D76]'
                            : 'bg-[#C6A15B]/15 text-[#9A7836]'
                        }`}
                      >
                        {s.status === 'approved' ? 'Disetujui Pemilik ✓' : 'Menunggu Persetujuan Pemilik'}
                      </span>
                    </div>
                    <p className="text-xs text-[#737373]">
                      Omzet: <strong className="text-[#0A0A0B]">{formatIDR(s.total_revenue)}</strong> · Laba Pemilik (60%):{' '}
                      <strong className="text-[#0A0A0B]">{formatIDR(s.owner_profit_total)}</strong> · Laba Mitra (40%):{' '}
                      <strong className="text-[#0A0A0B]">{formatIDR(s.partner_profit_total)}</strong> · Honor Peran Mitra:{' '}
                      <strong className="text-[#7C3AED]">{formatIDR(s.partner_honor_role)}</strong>
                    </p>
                  </div>

                  {user.role === 'owner' && s.status !== 'approved' && (
                    <button
                      onClick={async () => {
                        try {
                          await api.approveSettlement(s.id);
                          notify('ok', `Settlement ${s.month_key} disetujui Pemilik! Siap dibayarkan.`);
                          await refreshAll();
                        } catch (err) {
                          notify('err', err instanceof Error ? err.message : 'Gagal menyetujui settlement.');
                        }
                      }}
                      className="px-4 py-2.5 rounded-2xl bg-aura-gradient text-white text-xs font-semibold shrink-0"
                    >
                      Setujui Settlement
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Recorded Auto-Split Table */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4 overflow-x-auto">
            <h2 className="text-base font-display font-bold text-[#0A0A0B]">
              Riwayat Bagi Hasil Otomatis
            </h2>
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead>
                <tr className="border-b border-black/[0.08] text-[#737373]">
                  <th className="pb-2.5 font-semibold">Order</th>
                  <th className="pb-2.5 font-semibold">Nilai Bruto</th>
                  <th className="pb-2.5 font-semibold">Ref 5%</th>
                  <th className="pb-2.5 font-semibold">Pengerja</th>
                  <th className="pb-2.5 font-semibold">Kas (Darurat 20%)</th>
                  <th className="pb-2.5 font-semibold">Ops</th>
                  <th className="pb-2.5 font-semibold">Laba 60 / 40</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.05]">
                {financeData.splits.map((sp: FinanceSplit) => (
                  <tr key={sp.id}>
                    <td className="py-3 font-mono font-bold">
                      {sp.order_number}
                      <span className="block font-sans font-normal text-[10px] text-[#737373]">
                        Fase {sp.phase} · {sp.unit.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 font-semibold">{formatIDR(sp.gross_amount)}</td>
                    <td className="py-3 text-[#C6A15B]">{sp.referral_amount ? formatIDR(sp.referral_amount) : '—'}</td>
                    <td className="py-3">{formatIDR(sp.worker_amount)}</td>
                    <td className="py-3">
                      {formatIDR(sp.cash_amount)}
                      <span className="block text-[10px] text-[#7C3AED]">
                        Darurat: {formatIDR(sp.emergency_locked_20)}
                      </span>
                    </td>
                    <td className="py-3">{formatIDR(sp.ops_amount)}</td>
                    <td className="py-3">
                      <span className="font-semibold text-[#7C3AED]">{formatIDR(sp.owner_profit_60)}</span> /{' '}
                      <span className="font-semibold text-[#0F9D76]">{formatIDR(sp.partner_profit_40)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
              </div>
            )}
          </motion.div>
        );
      })()}

      {/* ============================================================
          TAB 5: AUTOMASI WHATSAPP & KALENDER MEDIA SOSIAL
         ============================================================ */}
      {tab === 'automation' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          {isExecutive && autoData && (
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-label text-[#7C3AED] font-bold">CLOUDFLARE CRON & TEMPLAT WA RESMI</span>
                  <h2 className="text-lg font-display font-bold text-[#0A0A0B] mt-0.5">
                    10 Aturan Automasi ANARA
                  </h2>
                </div>
                <button
                  onClick={async () => {
                    try {
                      const res = await api.runAutomationCheck();
                      notify('ok', res.summary);
                      await refreshAll();
                    } catch (err) {
                      notify('err', err instanceof Error ? err.message : 'Gagal menjalankan automasi.');
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#0A0A0B] text-white text-xs font-semibold hover:bg-zinc-800 transition"
                >
                  <Play className="w-3.5 h-3.5 text-[#1FA2FF]" /> Jalankan Cek Cron Sekarang
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {autoData.rules.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold text-[#0A0A0B]">{r.title}</h3>
                        <p className="text-[11px] text-[#737373] mt-0.5">{r.action_desc}</p>
                      </div>
                      <button
                        onClick={async () => {
                          await api.updateAutomation(r.id, { is_enabled: r.is_enabled !== 1 });
                          notify('ok', `Aturan "${r.title}" ${r.is_enabled ? 'dinonaktifkan' : 'diaktifkan'}.`);
                          await refreshAll();
                        }}
                        className={`shrink-0 px-3 py-1 rounded-full text-[10px] font-bold transition ${
                          r.is_enabled ? 'bg-[#0F9D76] text-white' : 'bg-zinc-300 text-zinc-700'
                        }`}
                      >
                        {r.is_enabled ? 'AKTIF' : 'NONAKTIF'}
                      </button>
                    </div>
                    <p className="text-[10px] text-[#737373] bg-white p-2.5 rounded-xl border border-black/[0.05] line-clamp-2">
                      Templat: “{r.wa_template}”
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Media Social Calendar (Explicitly excludes Edukasi!) */}
          <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#7C3AED]" /> Kalender Unggahan Media Sosial
                </h2>
                <p className="text-xs text-[#737373]">
                  Hanya menampilkan bahan Studio, Tech, & Brand yang sudah diizinkan klien. Naskah ANARA Edukasi terblokir otomatis.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {mediaItems.map((m) => (
                <div key={m.id} className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="uppercase text-[#7C3AED]">{m.unit} · {m.platform}</span>
                    <span className="text-[#737373]">{m.scheduled_date}</span>
                  </div>
                  <h3 className="text-xs font-bold text-[#0A0A0B]">{m.title}</h3>
                  <p className="text-[11px] text-[#737373] leading-relaxed">{m.caption}</p>
                </div>
              ))}
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.createMediaItem({
                    unit: medUnit,
                    title: medTitle,
                    caption: medCaption,
                    scheduled_date: medDate,
                    platform: 'Instagram',
                  });
                  setMedTitle('');
                  setMedCaption('');
                  notify('ok', 'Jadwal konten media sosial ditambahkan!');
                  await refreshAll();
                } catch (err) {
                  notify('err', err instanceof Error ? err.message : 'Gagal menambah konten.');
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-3 border-t border-black/[0.06]"
            >
              <select
                value={medUnit}
                onChange={(e) => setMedUnit(e.target.value as 'studio' | 'tech' | 'brand')}
                className="px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs"
              >
                <option value="studio">ANARA Studio</option>
                <option value="tech">ANARA Tech</option>
                <option value="brand">Brand ANARA</option>
              </select>
              <input
                type="text"
                required
                value={medTitle}
                onChange={(e) => setMedTitle(e.target.value)}
                placeholder="Judul konten berizin klien..."
                className="px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs"
              />
              <input
                type="text"
                required
                value={medCaption}
                onChange={(e) => setMedCaption(e.target.value)}
                placeholder="Ringkasan takarir..."
                className="px-3 py-2.5 rounded-xl bg-[#F7F7F5] border border-black/10 text-xs"
              />
              <button
                type="submit"
                className="py-2.5 px-4 rounded-xl bg-[#0A0A0B] text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Jadwalkan ({medDate})
              </button>
            </form>
          </div>
        </motion.div>
      )}

      {/* ============================================================
          TAB 6: SETUP APLIKASI, KELOLA USER, SANDI & JEJAK AUDIT
         ============================================================ */}
      {tab === 'settings' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
          <OwnerControlPanel
            user={user}
            settings={settingsData?.settings || {}}
            packages={settingsData?.packages || []}
            onNotify={notify}
            onRefresh={refreshAll}
          />

          {/* Immutable Audit Log (Owner & Partner) */}
          {isExecutive && (
            <div className="bg-white rounded-3xl p-6 border border-black/[0.06] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-display font-bold text-[#0A0A0B] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#7C3AED]" /> Jejak Audit Permanen (Tidak Dapat Dihapus)
                </h2>
                <span className="text-[11px] text-[#737373]">{auditLogs.length} catatan terakhir</span>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-2xl bg-[#F7F7F5] border border-black/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-black/10 mr-2">
                        {log.action}
                      </span>
                      <span className="text-[#0A0A0B]">{log.summary}</span>
                    </div>
                    <div className="text-[11px] text-[#737373] shrink-0">
                      <strong>{log.actor_name}</strong> · {log.created_at}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
        </div>
      </div>

      <ContractDocumentModal contract={previewContract} onClose={() => setPreviewContract(null)} />
      <InvoiceDocumentModal invoice={previewInvoice} onClose={() => setPreviewInvoice(null)} />
      <AvatarUploadModal
        open={avatarModalOpen}
        user={user}
        initials={userInitials}
        onClose={() => setAvatarModalOpen(false)}
        onUpdated={(updated) => {
          onUpdateUser?.(updated);
          notify('ok', updated.avatar_url ? 'Foto profil berhasil diperbarui!' : 'Foto profil dikembalikan ke inisial.');
        }}
      />
      <WalletDetailModal
        open={walletModalOpen}
        wallet={wallet}
        loading={walletLoading}
        hideBalance={hideBalance}
        payoutAccount={payoutAccount}
        onEditPayoutAccount={() => setPayoutModalOpen(true)}
        onToggleHide={toggleHideBalance}
        onRefresh={refreshWallet}
        onOpenFinanceTab={isExecutive ? () => setTab('finance') : undefined}
        onClose={() => setWalletModalOpen(false)}
      />
      <PayoutAccountModal
        open={
          payoutModalOpen ||
          Boolean(
            ['owner', 'partner', 'worker', 'social_admin'].includes(user.role) &&
              payoutLoaded &&
              !payoutAccount
          )
        }
        mandatory={Boolean(
          ['owner', 'partner', 'worker', 'social_admin'].includes(user.role) &&
            payoutLoaded &&
            !payoutAccount
        )}
        user={user}
        initialAccount={payoutAccount}
        onSaved={(saved) => {
          setPayoutAccount(saved);
          setPayoutModalOpen(false);
          onUpdateUser?.({ ...user, payout_account: saved });
          notify('ok', `Rekening ${saved.provider_name} berhasil disimpan!`);
        }}
        onClose={() => setPayoutModalOpen(false)}
      />
      <ManualOrderModal
        open={manualOrderOpen}
        packages={settingsData?.packages || []}
        onClose={() => setManualOrderOpen(false)}
        onCreated={async (orderNum) => {
          notify('ok', `Pesanan manual ${orderNum} tersimpan! Kontrak & Invoice QRIS terbit otomatis.`);
          await refreshAll();
        }}
      />

      <EditOrderModal
        order={editingOrder}
        workers={settingsData?.workers || []}
        onClose={() => setEditingOrder(null)}
        onSaved={async (orderNum) => {
          notify('ok', `Koreksi order ${orderNum} berhasil disimpan & invoice tersinkron!`);
          await refreshAll();
        }}
      />

      {/* Delete Order Confirmation Modal */}
      {deletingOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !deletingLoading && setDeletingOrder(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-black/10 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-display font-bold text-[#0A0A0B]">Hapus Order Permanen?</h3>
                <p className="text-xs text-[#737373] mt-0.5 leading-relaxed">
                  Anda akan menghapus pesanan berikut beserta invoice, kontrak, dan berkas terkaitnya:
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-black/[0.06] space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[#7C3AED]">{deletingOrder.order_number}</span>
                <span className="font-bold text-[#0A0A0B]">{formatIDR(deletingOrder.final_amount)}</span>
              </div>
              <p className="font-bold text-[#0A0A0B]">{deletingOrder.package_name}</p>
              <p className="text-[#737373]">Klien: {deletingOrder.client_name}</p>
            </div>

            <p className="text-[11px] text-rose-600 bg-rose-50 border border-rose-200/70 p-3 rounded-xl leading-relaxed">
              Tindakan ini tidak dapat dibatalkan. Penghapusan tetap tercatat permanen di <strong>Jejak Audit</strong>.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingLoading}
                onClick={() => setDeletingOrder(null)}
                className="px-4 py-2.5 rounded-xl bg-[#F7F7F5] text-[#52525B] text-xs font-semibold hover:bg-zinc-200 transition"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingLoading}
                onClick={async () => {
                  setDeletingLoading(true);
                  try {
                    const num = deletingOrder.order_number;
                    await api.deleteOrder(deletingOrder.id);
                    if (selectedOrder?.id === deletingOrder.id) {
                      setSelectedOrder(null);
                    }
                    setDeletingOrder(null);
                    notify('ok', `Order ${num} berhasil dihapus permanen.`);
                    await refreshAll();
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Gagal menghapus order.');
                  } finally {
                    setDeletingLoading(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md disabled:opacity-60 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deletingLoading ? 'Menghapus...' : 'Ya, Hapus Permanen'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
