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

export interface PayoutAccount {
  user_id?: string;
  method_type: 'bank' | 'ewallet';
  provider_code: string;
  provider_name: string;
  account_number: string;
  account_holder: string;
  updated_at?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  unit: string;
  avatar_url?: string | null;
  payout_account?: PayoutAccount | null;
}

export interface MyWalletEntry {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
  date: string;
  tag: string;
}

export interface MyWalletPayout {
  id: string;
  code: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  method: string;
}

export interface MyWalletData {
  role: UserRole;
  role_label: string;
  balance_label: string;
  available_balance: number;
  total_earned: number;
  total_paid: number;
  next_payday: string;
  entries: MyWalletEntry[];
  payouts: MyWalletPayout[];
  salary_meta?: {
    monthly_salary: number;
    max_umr: number;
    payday_day: number;
    bonus_pct: number;
    bonus_estimate: number;
    current_month_paid: number;
    current_month_remaining: number;
    months_active: number;
  };
  company_snapshot?: {
    cash_balance: number;
    emergency_fund: number;
    monthly_revenue: number;
    active_phase: number;
  };
}

export interface ChatMember {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  avatar_url?: string | null;
  last_seen_at?: string | null;
  is_online: boolean;
}

export interface ChatReceiptUser {
  user_id: string;
  name: string;
  role: UserRole;
  at: string;
}

export interface ChatMessageItem {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  sender_avatar?: string | null;
  body: string;
  reply_to_id?: string | null;
  reply_preview?: string | null;
  order_ref?: string | null;
  created_at: string;
  delivered_by: ChatReceiptUser[];
  read_by: ChatReceiptUser[];
  tick_status: 'sent' | 'delivered' | 'read';
}

export interface ChatStatusSummary {
  unread_count: number;
  online_count: number;
  online_users: Array<{ id: string; name: string; role: UserRole }>;
}

export interface PackageItem {
  id: string;
  unit: UnitType;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  price_type: 'fixed' | 'range';
  price_min: number;
  price_max: number;
  dp_scheme: '50/50' | '30/70' | '100/0';
  est_days: number;
  revisions_included: number;
  deliverables: string[];
  deliverables_json?: string;
  is_featured: number;
  is_active: number;
  sort_order?: number;
}

export interface PublicInfo {
  officialWhatsapp: string;
  officialWaUrl: string;
  officeAddress: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  totalHandledOrders: number;
}

export interface SopCheck {
  id: string;
  order_id: string;
  sop_code: string;
  label: string;
  is_done: number;
  checked_by: string | null;
  checked_at: string | null;
}

export interface OrderEvent {
  id: string;
  order_id: string;
  event_type: string;
  title: string;
  description: string | null;
  actor_name: string;
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_number: string;
  order_id: string;
  invoice_type: 'dp' | 'pelunasan' | 'full';
  amount: number;
  due_date: string;
  status: string;
  paid_at: string | null;
}

export interface PaymentItem {
  id: string;
  invoice_id: string;
  order_id: string;
  payer_name: string;
  amount: number;
  transfer_ref: string | null;
  proof_note: string | null;
  status: string;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
}

export interface FileItem {
  id: string;
  order_id: string;
  file_category: 'bahan' | 'draf' | 'file_akhir' | 'bukti_bayar';
  file_name: string;
  file_url: string | null;
  file_size_kb: number;
  is_edu_confidential: number;
  requires_full_payment: number;
  is_locked?: boolean;
  uploaded_by: string;
  created_at: string;
}

export interface OrderLineItem {
  package_id: string;
  package_name: string;
  unit: UnitType;
  qty: number;
  unit_price: number;
  subtotal: number;
  client_offer?: number;
  worker_offer?: number | null;
  agreed_price?: number | null;
  nego_status?: 'pending_review' | 'approved' | 'countered' | 'agreed' | 'cancelled';
  nego_note?: string | null;
}

export interface ContractItem {
  id: string;
  order_id: string | null;
  worker_id: string | null;
  template_code: '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08';
  template_name: string;
  contract_number: string;
  title: string;
  body_text: string;
  fields_json?: string;
  fields?: Record<string, string>;
  version: number;
  doc_hash: string;
  status: 'draft' | 'sent' | 'signed' | 'cancelled';
  verify_code: string;
  created_by: string;
  created_at: string;
  signature?: {
    signer_name: string;
    ip_address: string;
    signed_at: string;
    doc_hash: string;
  } | null;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  client_name: string;
  client_whatsapp: string;
  client_email: string | null;
  unit: UnitType | 'multi';
  package_id: string;
  package_name: string;
  items_json?: string | null;
  brief: string;
  deadline: string;
  edu_track: 'reguler' | 'rpl' | null;
  edu_campus: string | null;
  edu_doc_type: string | null;
  tech_domain: string | null;
  include_source_code: number;
  status: OrderStatus;
  assignee_id: string;
  assignee_name: string;
  quoted_amount: number;
  final_amount: number;
  dp_scheme: '50/50' | '30/70' | '100/0';
  dp_amount: number;
  remaining_amount: number;
  referral_by: string | null;
  revision_count: number;
  max_revisions: number;
  is_dp_paid: number;
  is_fully_paid: number;
  testimonial_consent: number;
  media_consent: number;
  is_sample: number;
  gdrive_folder_url?: string | null;
  gdrive_folder_id?: string | null;
  gdrive_folder_name?: string | null;
  gdrive_status?: 'auto_created' | 'manual' | 'root_fallback' | 'needs_setup' | null;
  created_at: string;
  updated_at?: string;
  sop_checks?: SopCheck[];
  invoices?: InvoiceItem[];
  payments?: PaymentItem[];
  files?: FileItem[];
  contracts?: Array<{ id: string; contract_number: string; template_code: string; status: string; verify_code: string }>;
}

export interface FinanceSplit {
  id: string;
  order_id: string;
  order_number: string;
  client_name?: string | null;
  package_name?: string | null;
  dp_scheme?: '50/50' | '30/70' | '100/0' | null;
  unit: UnitType | 'multi';
  assignee_name: string;
  phase: 1 | 2 | 3;
  gross_amount: number;
  referral_by: string | null;
  referral_amount: number;
  net_base: number;
  worker_pct: number;
  cash_pct: number;
  ops_pct: number;
  profit_pct: number;
  worker_amount: number;
  cash_amount: number;
  ops_amount: number;
  profit_amount: number;
  owner_profit_60: number;
  partner_profit_40: number;
  emergency_locked_20: number;
  month_key: string;
  created_at: string;
}

export type ExpenseCategory =
  | 'operasional'
  | 'gaji_worker'
  | 'gaji_admin'
  | 'bagi_hasil_pemilik'
  | 'bagi_hasil_mitra'
  | 'komisi_referral'
  | 'peralatan_tools'
  | 'dana_darurat'
  | 'lainnya';

export interface ExpenseRecord {
  id: string;
  expense_number: string;
  expense_date: string;
  category: ExpenseCategory;
  bucket: 'kas' | 'operasional' | 'darurat' | 'laba' | 'jasa' | 'referral';
  recipient_name: string;
  title: string;
  description: string | null;
  payment_method: string;
  reference_no: string | null;
  order_number: string | null;
  amount: number;
  recorded_by: string;
  recorded_role: string;
  ledger_id: string | null;
  created_at: string;
}

export interface SettlementRecord {
  id: string;
  month_key: string;
  phase: number;
  total_revenue: number;
  owner_profit_total: number;
  partner_profit_total: number;
  partner_honor_role: number;
  worker_fee_total: number;
  emergency_fund_total: number;
  cash_balance_snapshot: number;
  status: 'draft' | 'submitted' | 'approved' | 'paid';
  prepared_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  notes: string | null;
}

export interface AutomationRule {
  id: string;
  event_key: string;
  title: string;
  trigger_desc: string;
  action_desc: string;
  wa_template: string;
  is_enabled: number;
  last_run_at: string | null;
}

export interface NotificationLog {
  id: string;
  rule_key: string;
  order_id: string | null;
  recipient: string;
  channel: string;
  message: string;
  status: string;
  created_at: string;
}

export interface MediaCalendarItem {
  id: string;
  order_id: string | null;
  unit: 'studio' | 'tech' | 'brand';
  title: string;
  caption: string;
  scheduled_date: string;
  platform: string;
  client_consent_verified: number;
  status: string;
  created_by: string;
}

export interface AuditLogItem {
  id: string;
  actor_id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  created_at: string;
}

export interface WorkerItem {
  id: string;
  name: string;
  role_type: 'worker' | 'social_admin';
  specialty_unit: string;
  whatsapp: string;
  honor_rate: number;
  start_date: string;
  contract_number: string | null;
  status: string;
}
