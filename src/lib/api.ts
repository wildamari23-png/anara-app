import {
  AuditLogItem,
  AuthUser,
  AutomationRule,
  ChatMember,
  ChatMessageItem,
  ChatStatusSummary,
  ContractItem,
  ExpenseCategory,
  ExpenseRecord,
  FinanceSplit,
  MediaCalendarItem,
  MyWalletData,
  NotificationLog,
  OrderRecord,
  PackageItem,
  PayoutAccount,
  PublicInfo,
  SettlementRecord,
  WorkerItem,
} from './types';

const TOKEN_KEY = 'anara_auth_token_v1';

export const API_BASE =
  typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')
    ? 'https://anara-app.anara-id.workers.dev'
    : '';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('BACKEND_UNAVAILABLE');
  }
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export const api = {
  health: () => apiFetch<{ ok: boolean; database: string; packagesCount: number }>('/api/health'),

  getCatalog: () => apiFetch<{ packages: PackageItem[]; publicInfo: PublicInfo }>('/api/public/catalog'),

  createOrder: (payload: Record<string, unknown>) =>
    apiFetch<{
      order: OrderRecord;
      contract: { id: string; contract_number: string; verify_code: string };
      orders?: Array<{ order: OrderRecord; contract: { id: string; contract_number: string; verify_code: string } }>;
      split_by_pj?: boolean;
      invoice?: { id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string };
      gatewayProvider?: string;
    }>('/api/public/orders', { method: 'POST', body: JSON.stringify(payload) }),

  trackOrder: (orderNumber: string) =>
    apiFetch<{
      order: OrderRecord;
      events: Array<{ id: string; title: string; description: string | null; actor_name: string; created_at: string }>;
      sop_checks: Array<{ id: string; sop_code: string; label: string; is_done: number; checked_by: string | null }>;
      contracts: ContractItem[];
      signatures: Array<{ id: string; contract_id: string; signer_name: string; ip_address: string; signed_at: string; doc_hash: string }>;
      invoices: Array<{ id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string; paid_at: string | null }>;
      payments: Array<{ id: string; invoice_id: string; payer_name: string; amount: number; transfer_ref: string | null; status: string; created_at: string }>;
      files: Array<{ id: string; file_category: string; file_name: string; file_url: string | null; file_size_kb: number; is_locked?: boolean; is_edu_confidential: number }>;
      linked_orders?: Array<{
        order: OrderRecord;
        events: Array<{ id: string; title: string; description: string | null; actor_name: string; created_at: string }>;
        sop_checks: Array<{ id: string; sop_code: string; label: string; is_done: number; checked_by: string | null }>;
        contracts: ContractItem[];
        signatures: Array<{ id: string; contract_id: string; signer_name: string; ip_address: string; signed_at: string; doc_hash: string }>;
        invoices: Array<{ id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string; paid_at: string | null }>;
        payments: Array<{ id: string; invoice_id: string; payer_name: string; amount: number; transfer_ref: string | null; status: string; created_at: string }>;
        files: Array<{ id: string; file_category: string; file_name: string; file_url: string | null; file_size_kb: number; is_locked?: boolean; is_edu_confidential: number }>;
      }>;
      paymentInfo: PublicInfo;
    }>(`/api/public/orders/${encodeURIComponent(orderNumber)}`),

  signContract: (contractId: string, signer_name: string, verify_code = 'ONE_CLICK_APPROVAL') =>
    apiFetch<{ ok: boolean; signature_id: string; ip_address: string }>(`/api/public/contracts/${contractId}/sign`, {
      method: 'POST',
      body: JSON.stringify({ signer_name, verify_code }),
    }),

  uploadPaymentProof: (
    orderNumber: string,
    payload: {
      invoice_id: string;
      payer_name: string;
      transfer_ref: string;
      proof_note: string;
      proof_file?: { file_name: string; mime_type: string; data_base64: string; file_size_kb: number } | null;
      proof_files?: Array<{ file_name: string; mime_type: string; data_base64: string; file_size_kb: number }>;
    }
  ) =>
    apiFetch<{ ok: boolean; payment_id: string }>(`/api/public/orders/${encodeURIComponent(orderNumber)}/payment-proof`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createGatewayPayment: (orderNumber: string, invoice_id: string) =>
    apiFetch<{ ok: boolean; provider: string; payment_url?: string; reference?: string; message?: string }>(
      '/api/public/payments/checkout',
      {
        method: 'POST',
        body: JSON.stringify({ order_number: orderNumber, invoice_id }),
      }
    ),

  respondNegotiation: (
    orderNumber: string,
    payload: {
      action: 'accept' | 'reoffer' | 'accept_all' | 'cancel_item' | 'cancel_order';
      item_index?: number;
      client_offer?: number;
      client_note?: string;
      reason?: string;
    }
  ) =>
    apiFetch<{ ok: boolean; cancelled_order?: boolean; items: unknown[]; all_agreed: boolean; total_amount: number }>(
      `/api/public/orders/${encodeURIComponent(orderNumber)}/negotiation-respond`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  finalizeNegotiationCheckout: (orderNumber: string, payment_option: 'dp50' | 'full') =>
    apiFetch<{
      ok: boolean;
      order: OrderRecord;
      invoice: { id: string; invoice_number: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount: number; due_date: string; status: string };
      gatewayProvider: string;
    }>(`/api/public/orders/${encodeURIComponent(orderNumber)}/finalize-checkout`, {
      method: 'POST',
      body: JSON.stringify({ payment_option }),
    }),

  login: (identifier: string, password: string) =>
    apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    }),

  changePassword: (current_password: string, new_password: string) =>
    apiFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),

  updateAvatar: (avatar_url: string | null) =>
    apiFetch<{ ok: boolean; avatar_url: string | null; user: AuthUser }>('/api/auth/avatar', {
      method: 'POST',
      body: JSON.stringify({ avatar_url }),
    }),

  getMyWallet: () => apiFetch<MyWalletData>('/api/auth/my-wallet'),

  getMyPayoutAccount: () => apiFetch<{ account: PayoutAccount | null }>('/api/auth/payout-account'),

  saveMyPayoutAccount: (payload: {
    method_type: 'bank' | 'ewallet';
    provider_code: string;
    provider_name: string;
    account_number: string;
    account_holder: string;
  }) =>
    apiFetch<{ ok: boolean; account: PayoutAccount }>('/api/auth/payout-account', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAllPayoutAccounts: () =>
    apiFetch<{
      accounts: Array<
        PayoutAccount & {
          user_id: string;
          user_name?: string;
          user_role?: string;
          user_unit?: string;
        }
      >;
    }>('/api/payout-accounts'),

  getChatStatus: () => apiFetch<ChatStatusSummary>('/api/chat/status'),

  getChatMessages: (room = 'general') =>
    apiFetch<{ room: string; members: ChatMember[]; messages: ChatMessageItem[]; server_time: string }>(
      `/api/chat/messages?room=${encodeURIComponent(room)}`
    ),

  sendChatMessage: (payload: {
    body: string;
    room_id?: string;
    reply_to_id?: string | null;
    reply_preview?: string | null;
    order_ref?: string | null;
  }) =>
    apiFetch<{ message: ChatMessageItem }>('/api/chat/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteChatMessage: (id: string) =>
    apiFetch<{ ok: boolean; id: string }>(`/api/chat/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  me: () => apiFetch<{ user: AuthUser }>('/api/auth/me'),

  getDashboardSummary: () =>
    apiFetch<{
      user: AuthUser;
      activeByUnit: { studio: number; edukasi: number; tech: number };
      totalOrders: number;
      completedOrders: number;
      finance: {
        activePhase: 1 | 2 | 3;
        monthlyRevenue: number;
        cashBalance: number;
        emergencyFund: number;
        emergencyCap: number;
        totalOwnerProfit: number;
        totalPartnerProfit: number;
        partnerHonorRole: number;
        nextSettlementDate: string;
        toolsThresholdMet: boolean;
        recruitmentThresholdMet: boolean;
        targetMinimalMonthly: number;
        targetOptimalMonthly: number;
        monthlySeries: Array<{ month: string; realisasi: number; minimal: number; optimal: number }>;
      } | null;
    }>('/api/dashboard/summary'),

  getOrders: () => apiFetch<{ orders: OrderRecord[] }>('/api/orders'),

  updateOrder: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ ok: boolean; order?: OrderRecord }>(`/api/orders/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteOrder: (id: string) =>
    apiFetch<{ ok: boolean; deleted_order_number: string }>(`/api/orders/${id}`, { method: 'DELETE' }),

  negotiateOrderItem: (
    orderId: string,
    payload: { item_index: number; action: 'approve' | 'counter'; worker_offer?: number; worker_note?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      items: unknown[];
      final_amount: number;
      emailResult?: { sent: boolean; provider?: string; error?: string | null };
    }>(`/api/orders/${orderId}/negotiate`, { method: 'POST', body: JSON.stringify(payload) }),

  sendTestEmail: (to: string) =>
    apiFetch<{ ok: boolean; message: string }>('/api/settings/test-email', {
      method: 'POST',
      body: JSON.stringify({ to }),
    }),

  resetTestData: (confirm_text: string, include_expenses = true) =>
    apiFetch<{ ok: boolean; message: string }>('/api/owner/reset-test-data', {
      method: 'POST',
      body: JSON.stringify({ confirm_text, include_expenses }),
    }),

  toggleSopCheck: (orderId: string, checkId: string) =>
    apiFetch<{ ok: boolean; is_done: number }>(`/api/orders/${orderId}/sop/${checkId}/toggle`, { method: 'POST' }),

  addOrderFile: (orderId: string, payload: { file_category: string; file_name: string; file_url?: string; file_size_kb?: number }) =>
    apiFetch<{ ok: boolean; file_id: string }>(`/api/orders/${orderId}/files`, { method: 'POST', body: JSON.stringify(payload) }),

  uploadOrderFile: (
    orderId: string,
    payload: { file_category: 'bahan' | 'draf' | 'file_akhir' | 'bukti_bayar'; file_name: string; mime_type: string; data_base64: string; file_size_kb: number }
  ) =>
    apiFetch<{ ok: boolean; file_id: string; file_url: string }>(`/api/orders/${orderId}/files/upload`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createManualOrder: (payload: Record<string, unknown>) =>
    apiFetch<{ order: OrderRecord; contract: { id: string; contract_number: string }; invoice_number: string }>(
      '/api/orders/manual',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  generateOrderDriveFolder: (orderId: string, force = false) =>
    apiFetch<{
      ok: boolean;
      reused?: boolean;
      gdrive_folder_url: string;
      gdrive_folder_id?: string;
      gdrive_folder_name: string;
      gdrive_status: 'auto_created' | 'manual' | 'root_fallback' | 'needs_setup';
      errorDetail?: string;
    }>(`/api/orders/${orderId}/gdrive-folder`, {
      method: 'POST',
      body: JSON.stringify({ force }),
    }),

  updateOrderDriveFolder: (orderId: string, payload: { gdrive_folder_url: string; gdrive_folder_name?: string }) =>
    apiFetch<{
      ok: boolean;
      gdrive_folder_url: string;
      gdrive_folder_id?: string | null;
      gdrive_folder_name: string;
      gdrive_status: 'manual';
    }>(`/api/orders/${orderId}/gdrive-folder`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getFileDownloadUrl: (fileUrl: string | null) => {
    if (!fileUrl) return '#';
    if (fileUrl.startsWith('/api/')) return `${API_BASE}${fileUrl}`;
    return fileUrl;
  },

  confirmPayment: (orderId: string, payment_type: 'dp' | 'pelunasan' | 'full') =>
    apiFetch<{ ok: boolean; split?: unknown }>(`/api/payments/${orderId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ payment_type }),
    }),

  getContracts: () =>
    apiFetch<{
      templates: Array<{ code: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08'; name: string; prefix: string | null; sourceLabel: string }>;
      contracts: ContractItem[];
    }>('/api/contracts'),

  generateContract: (payload: { template_code: string; order_id?: string; worker_id?: string }) =>
    apiFetch<{ ok: boolean; contract_id: string; contract_number: string; verify_code: string }>('/api/contracts/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getFinance: () =>
    apiFetch<{
      activePhase: 1 | 2 | 3;
      ownerName?: string;
      partnerName?: string;
      emergencyCap?: number;
      workers?: Array<{ id: string; name: string; role_type: string; specialty_unit: string; honor_rate: number; status: string }>;
      splits: FinanceSplit[];
      ledger: Array<{ id: string; entry_type: 'in' | 'out'; bucket: string; description: string; amount: number; recorded_by: string; created_at: string }>;
      settlements: SettlementRecord[];
      expenses?: ExpenseRecord[];
    }>('/api/finance'),

  createExpense: (payload: {
    expense_date: string;
    category: ExpenseCategory;
    bucket?: string;
    recipient_name: string;
    title: string;
    description?: string;
    payment_method?: string;
    reference_no?: string;
    order_number?: string;
    amount: number;
  }) =>
    apiFetch<{ ok: boolean; expense: ExpenseRecord }>('/api/finance/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteExpense: (id: string) =>
    apiFetch<{ ok: boolean; deleted: string }>(`/api/finance/expenses/${id}`, { method: 'DELETE' }),

  createSettlement: (month_key?: string, notes?: string) =>
    apiFetch<{ ok: boolean; settlement_id: string }>('/api/finance/settlements', {
      method: 'POST',
      body: JSON.stringify({ month_key, notes }),
    }),

  approveSettlement: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/finance/settlements/${id}/approve`, { method: 'POST' }),

  getAutomation: () => apiFetch<{ rules: AutomationRule[]; notifications: NotificationLog[] }>('/api/automation'),

  updateAutomation: (id: string, payload: { is_enabled?: boolean; wa_template?: string }) =>
    apiFetch<{ ok: boolean }>(`/api/automation/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  runAutomationCheck: () => apiFetch<{ ok: boolean; summary: string }>('/api/automation/run-check', { method: 'POST' }),

  getMediaCalendar: () => apiFetch<{ items: MediaCalendarItem[] }>('/api/media-calendar'),

  createMediaItem: (payload: { unit: string; title: string; caption: string; scheduled_date: string; platform: string }) =>
    apiFetch<{ ok: boolean; id: string }>('/api/media-calendar', { method: 'POST', body: JSON.stringify(payload) }),

  getSettings: () =>
    apiFetch<{ settings: Record<string, string>; packages: PackageItem[]; workers: WorkerItem[] }>('/api/settings'),

  updateSettings: (payload: Record<string, string>) =>
    apiFetch<{ ok: boolean }>('/api/settings', { method: 'PATCH', body: JSON.stringify(payload) }),

  updatePackage: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ ok: boolean }>(`/api/packages/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deletePackage: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/packages/${id}`, { method: 'DELETE' }),

  getPackages: () => apiFetch<{ packages: PackageItem[] }>('/api/packages'),

  createPackage: (payload: {
    unit: 'studio' | 'edukasi' | 'tech';
    name: string;
    tagline: string;
    description?: string;
    price_type: 'fixed' | 'range';
    price_min: number;
    price_max: number;
    dp_scheme: '50/50' | '30/70' | '100/0';
    est_days: number;
    revisions_included?: number;
    deliverables: string[];
    is_featured?: boolean;
    is_active?: boolean;
    sort_order?: number;
  }) => apiFetch<{ ok: boolean; id: string }>('/api/packages', { method: 'POST', body: JSON.stringify(payload) }),

  getUsers: () =>
    apiFetch<{
      users: Array<{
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
      }>;
    }>('/api/users'),

  createUser: (payload: {
    name: string;
    username: string;
    email?: string;
    password: string;
    role: 'worker' | 'social_admin' | 'partner';
    unit: string;
    title: string;
    whatsapp: string;
    honor_rate?: number;
  }) => apiFetch<{ ok: boolean; id: string }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),

  resetUserPassword: (userId: string, new_password: string) =>
    apiFetch<{ ok: boolean }>(`/api/users/${userId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ new_password }),
    }),

  toggleUserStatus: (userId: string, is_active: boolean) =>
    apiFetch<{ ok: boolean }>(`/api/users/${userId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active }),
    }),

  addWorker: (payload: { name: string; role_type: string; specialty_unit: string; whatsapp: string; honor_rate: number; start_date: string }) =>
    apiFetch<{ ok: boolean; id: string }>('/api/workers', { method: 'POST', body: JSON.stringify(payload) }),

  getAuditLogs: () => apiFetch<{ logs: AuditLogItem[] }>('/api/audit'),

  getInvoices: () =>
    apiFetch<{
      invoices: Array<{
        id: string;
        invoice_number: string;
        order_id: string;
        order_number: string;
        client_name: string;
        client_whatsapp: string;
        package_name: string;
        unit: 'studio' | 'edukasi' | 'tech' | 'multi';
        final_amount: number;
        dp_scheme: string;
        invoice_type: 'dp' | 'pelunasan' | 'full';
        amount: number;
        due_date: string;
        status: string;
        paid_at: string | null;
        created_at: string;
      }>;
      bankInfo: { bankName: string; bankAccountNumber: string; bankAccountHolder: string };
    }>('/api/invoices'),

  createInvoice: (payload: { order_id: string; invoice_type: 'dp' | 'pelunasan' | 'full'; amount?: number; due_date?: string }) =>
    apiFetch<{ ok: boolean; invoice_id: string; invoice_number: string }>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPushPublicKey: () =>
    apiFetch<{ publicKey: string; enabled: boolean }>('/api/push/public-key'),

  subscribePush: (subscription: { endpoint: string; keys: { p256dh: string; auth: string }; device_info?: string }) =>
    apiFetch<{ ok: boolean; activeDevices: number }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),

  getPushStatus: () =>
    apiFetch<{ subscriptionsCount: number; myDevices: number }>('/api/push/status'),

  sendTestPush: () =>
    apiFetch<{ ok: boolean; sent: number; failed: number; message: string }>('/api/push/test', {
      method: 'POST',
    }),
};
