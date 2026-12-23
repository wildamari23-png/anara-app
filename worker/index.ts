import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { sendWebPush } from './webpush';
import {
  CONTRACT_TEMPLATES,
  PHASE_RULES,
  UnitType,
  UserRole,
  buildContractDocument,
  calculateFinanceSplit,
  formatIDR,
  generateId,
  generateVerifyCode,
  getDefaultAssignee,
  getSopChecklistForUnit,
  sha256Hex,
} from './domain';

interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  APP_NAME?: string;
  APP_TAGLINE?: string;
  OFFICIAL_WHATSAPP?: string;
  OFFICIAL_WA_LINK?: string;
  SESSION_SECRET?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_JWK?: string;
}

interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  title: string;
  unit: string;
  avatar_url?: string | null;
}

type Variables = {
  user: AuthUser | null;
};

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use('/api/*', cors());

// ============================================================
// CRYPTO HELPERS (PBKDF2-SHA256 + Timing-Safe Compare + HMAC Token)
// ============================================================
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePbkdf2Hex(password: string, saltBytes: Uint8Array, iterations = 100000): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const saltBuf = new Uint8Array(saltBytes).buffer as ArrayBuffer;
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuf, iterations, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(derived));
}

async function hashPassword(password: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const saltHex = bytesToHex(salt);
  const hashHex = await derivePbkdf2Hex(password, salt, 100000);
  return `pbkdf2:100000:${saltHex}:${hashHex}`;
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith('pbkdf2:')) {
    const parts = stored.split(':');
    if (parts.length !== 4) return false;
    const iterations = Number(parts[1]) || 100000;
    const saltHex = parts[2];
    const expectedHex = parts[3].toLowerCase();
    // Standard hex-decoded salt check
    const h1 = await derivePbkdf2Hex(password, hexToBytes(saltHex), iterations);
    if (timingSafeEqualStr(h1.toLowerCase(), expectedHex)) return true;
    // Fallback check if salt string was encoded as UTF-8 bytes
    const h2 = await derivePbkdf2Hex(password, new TextEncoder().encode(saltHex), iterations);
    return timingSafeEqualStr(h2.toLowerCase(), expectedHex);
  }
  if (stored.startsWith('PIN:')) {
    return timingSafeEqualStr(password.trim(), stored.slice(4));
  }
  return timingSafeEqualStr(password.trim(), stored);
}

async function signToken(payload: AuthUser, secret: string): Promise<string> {
  const safePayload = {
    id: payload.id,
    name: payload.name,
    role: payload.role,
    title: payload.title,
    unit: payload.unit,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(safePayload))));
  const sig = await sha256Hex(`${encoded}.${secret}`);
  return `${encoded}.${sig}`;
}

async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = await sha256Hex(`${encoded}.${secret}`);
    if (!timingSafeEqualStr(sig, expected)) return null;
    const parsed = JSON.parse(decodeURIComponent(escape(atob(encoded))));
    if (parsed.exp && Date.now() > parsed.exp) return null;
    return {
      id: parsed.id,
      name: parsed.name,
      role: parsed.role,
      title: parsed.title,
      unit: parsed.unit,
    };
  } catch {
    return null;
  }
}

app.use('/api/*', async (c, next) => {
  const authHeader = c.req.header('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const secret = c.env.SESSION_SECRET || 'anara-beyond-value-session-key-v1';
  if (token) {
    c.set('user', await verifyToken(token, secret));
  } else {
    c.set('user', null);
  }
  await next();
});

// ============================================================
// DB & DOMAIN HELPERS
// ============================================================
function requireInternal(c: { get: (k: 'user') => AuthUser | null }, allowedRoles?: UserRole[]): AuthUser | null {
  const user = c.get('user');
  if (!user) return null;
  if (allowedRoles && !allowedRoles.includes(user.role)) return null;
  return user;
}

async function ensurePayoutTable(db: D1Database) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS user_payout_accounts (
        user_id TEXT PRIMARY KEY,
        method_type TEXT NOT NULL CHECK (method_type IN ('bank', 'ewallet')),
        provider_code TEXT NOT NULL,
        provider_name TEXT NOT NULL,
        account_number TEXT NOT NULL,
        account_holder TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
      )`
    )
    .run();
}

async function writeAudit(
  db: D1Database,
  actor: { id: string; name: string; role: string },
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  metadata?: unknown
) {
  try {
    await db
      .prepare(
        `INSERT INTO audit_log (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, summary, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        generateId('aud'),
        actor.id,
        actor.name,
        actor.role,
        action,
        entityType,
        entityId,
        summary,
        metadata ? JSON.stringify(metadata) : null
      )
      .run();
  } catch {
    // non-fatal audit error
  }
}

async function getSettingsMap(db: D1Database): Promise<Record<string, string>> {
  const res = await db.prepare('SELECT key, value FROM app_settings').all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const row of res.results || []) {
    map[row.key] = row.value;
  }
  return map;
}

async function getPublicInfo(db: D1Database) {
  const settings = await getSettingsMap(db);
  const statsOrders = await db
    .prepare("SELECT COUNT(*) as c FROM orders WHERE status != 'dibatalkan'")
    .first<{ c: number }>();
  return {
    officialWhatsapp: settings.official_whatsapp || '0858-1169-9699',
    officialWaUrl: settings.official_wa_url || 'https://wa.me/6285811699699',
    officeAddress:
      settings.office_address || 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat',
    bankName: settings.bank_name || 'QRIS Resmi ANARA (Anara studio)',
    bankAccountNumber: settings.bank_account_number || 'NMID: ID1025433565310 (A01)',
    bankAccountHolder: settings.bank_account_holder || 'Anara studio · Satu QRIS Untuk Semua',
    totalHandledOrders: statsOrders?.c ?? 0,
  };
}

async function queueAutomationNotification(
  db: D1Database,
  ruleKey: string,
  orderId: string | null,
  recipient: string,
  vars: Record<string, string>
) {
  try {
    const rule = await db
      .prepare('SELECT * FROM automation_rules WHERE event_key = ?')
      .bind(ruleKey)
      .first<{ is_enabled: number; wa_template: string }>();
    if (!rule || !rule.is_enabled) return;

    let msg = rule.wa_template;
    for (const [k, v] of Object.entries(vars)) {
      msg = msg.replaceAll(`{${k}}`, v);
    }
    await db
      .prepare(
        `INSERT INTO notifications (id, rule_key, order_id, recipient, channel, message, status)
         VALUES (?, ?, ?, ?, 'whatsapp', ?, 'logged')`
      )
      .bind(generateId('ntf'), ruleKey, orderId, recipient, msg)
      .run();

    await db
      .prepare("UPDATE automation_rules SET last_run_at = datetime('now') WHERE event_key = ?")
      .bind(ruleKey)
      .run();
  } catch {
    // ignore missing automation rules
  }
}

async function broadcastPush(
  env: Env,
  payload: { title: string; body: string; url?: string; tag?: string; orderNumber?: string },
  opts?: { roles?: UserRole[]; excludeUserId?: string }
): Promise<{ sent: number; failed: number }> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK) {
    return { sent: 0, failed: 0 };
  }
  const subs = await env.DB.prepare(
    'SELECT id, profile_id, user_role, endpoint, p256dh, auth FROM push_subscriptions WHERE is_active = 1'
  ).all<{
    id: string;
    profile_id: string;
    user_role: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }>();

  let sent = 0;
  let failed = 0;
  for (const s of subs.results || []) {
    if (opts?.excludeUserId && s.profile_id === opts.excludeUserId) continue;
    if (opts?.roles && !opts.roles.includes(s.user_role as UserRole)) continue;
    const res = await sendWebPush(s, payload, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_JWK);
    if (res.ok) {
      sent++;
    } else {
      failed++;
      if (res.gone) {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(s.id).run();
      }
    }
  }
  return { sent, failed };
}

async function sendEmailNotification(
  settings: Record<string, string>,
  to: string,
  subject: string,
  html: string
): Promise<{ sent: boolean; provider?: string; error?: string | null }> {
  const provider = (settings.email_provider || 'none').toLowerCase();
  const apiKey = settings.email_api_key || '';
  const from = settings.email_from || 'no-reply@anara.id';
  const fromName = settings.email_from_name || 'ANARA Beyond Value';
  if (!to || !to.includes('@') || provider === 'none' || !apiKey) {
    return { sent: false, provider, error: null };
  }
  try {
    if (provider === 'brevo') {
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': apiKey },
        body: JSON.stringify({
          sender: { name: fromName, email: from },
          to: [{ email: to }],
          subject,
          htmlContent: html,
        }),
      });
      if (!r.ok) return { sent: false, provider: 'brevo', error: await r.text() };
      return { sent: true, provider: 'brevo', error: null };
    }
    if (provider === 'resend') {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          from: `${fromName} <${from}>`,
          to: [to],
          subject,
          html,
        }),
      });
      if (!r.ok) return { sent: false, provider: 'resend', error: await r.text() };
      return { sent: true, provider: 'resend', error: null };
    }
    return { sent: false, provider, error: 'Provider email tidak dikenali.' };
  } catch (err) {
    return { sent: false, provider, error: String(err) };
  }
}

async function fetchOrderBundle(db: D1Database, order: Record<string, unknown>, includeConfidential = false) {
  const orderId = String(order.id);
  const isFullyPaid = Number(order.is_fully_paid) === 1;
  const [eventsRes, sopRes, ctrRes, invRes, payRes, filesRes] = await Promise.all([
    db.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
    db.prepare('SELECT * FROM sop_checks WHERE order_id = ? ORDER BY sort_order ASC').bind(orderId).all(),
    db.prepare('SELECT * FROM contracts WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
    db.prepare('SELECT * FROM invoices WHERE order_id = ? ORDER BY created_at ASC').bind(orderId).all(),
    db.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
    db.prepare('SELECT * FROM files WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
  ]);
  const contracts: Array<Record<string, unknown>> = (ctrRes.results || []).map((ctr) => {
    const row = ctr as Record<string, unknown>;
    return {
      ...row,
      fields: (() => {
        try {
          return JSON.parse(String(row.fields_json || '{}'));
        } catch {
          return {};
        }
      })(),
    };
  });
  const sigRows: Array<Record<string, unknown>> = [];
  for (const ctr of contracts) {
    const sigs = await db
      .prepare('SELECT id, contract_id, signer_name, ip_address, signed_at, doc_hash FROM signatures WHERE contract_id = ?')
      .bind(String(ctr.id))
      .all<Record<string, unknown>>();
    for (const s of sigs.results || []) sigRows.push(s);
  }
  const files = (filesRes.results || []).map((f: Record<string, unknown>) => {
    const locked = Number(f.requires_full_payment) === 1 && !isFullyPaid && !includeConfidential;
    return {
      ...f,
      is_locked: locked,
      file_url: locked ? null : f.file_url,
    };
  });
  return {
    order,
    events: eventsRes.results || [],
    sop_checks: sopRes.results || [],
    contracts,
    signatures: sigRows,
    invoices: invRes.results || [],
    payments: payRes.results || [],
    files,
  };
}

function calcDpAmounts(total: number, dpScheme: '50/50' | '30/70' | '100/0') {
  if (dpScheme === '100/0') return { dpAmount: total, remainingAmount: 0 };
  if (dpScheme === '30/70') {
    const dp = Math.round(total * 0.3);
    return { dpAmount: dp, remainingAmount: total - dp };
  }
  const dp = Math.round(total * 0.5);
  return { dpAmount: dp, remainingAmount: total - dp };
}

function nextPaydayLabel(): string {
  const now = new Date();
  const y = now.getDate() > 5 ? (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()) : now.getFullYear();
  const m = now.getDate() > 5 ? ((now.getMonth() + 1) % 12) + 1 : now.getMonth() + 1;
  return `${y}-${String(m).padStart(2, '0')}-05`;
}

// ============================================================
// 1. HEALTH & PUBLIC CATALOG
// ============================================================
app.get('/api/health', async (c) => {
  try {
    const check = await c.env.DB.prepare('SELECT COUNT(*) as total FROM packages').first<{ total: number }>();
    return c.json({
      ok: true,
      service: 'ANARA Web App API',
      database: 'Cloudflare D1',
      packagesCount: check?.total ?? 0,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return c.json({ ok: false, error: String(err) }, 500);
  }
});

app.get('/api/public/catalog', async (c) => {
  const pkgs = await c.env.DB.prepare(
    'SELECT * FROM packages WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC'
  ).all();
  const publicInfo = await getPublicInfo(c.env.DB);
  return c.json({
    packages: (pkgs.results || []).map((p: Record<string, unknown>) => ({
      ...p,
      deliverables: (() => {
        try {
          return JSON.parse(String(p.deliverables_json || '[]'));
        } catch {
          return [];
        }
      })(),
    })),
    publicInfo,
  });
});

// ============================================================
// 2. PUBLIC ORDER CREATION, MULTI-ITEM CART, NEGOTIATION & TRACKING
// ============================================================
app.post('/api/public/orders', async (c) => {
  const body = await c.req.json();
  const clientName = String(body.client_name || '').trim();
  const clientWa = String(body.client_whatsapp || '').trim();
  const clientEmail = body.client_email ? String(body.client_email).trim() : null;
  const brief = String(body.brief || '').trim();
  const deadline = String(body.deadline || '').trim();

  if (!clientName || !clientWa || !brief || !deadline) {
    return c.json({ error: 'Nama, WhatsApp, brief, dan tenggat wajib diisi.' }, 400);
  }

  const rawItems: Array<Record<string, unknown>> =
    Array.isArray(body.items) && body.items.length > 0
      ? body.items
      : body.package_id
      ? [
          {
            package_id: body.package_id,
            qty: 1,
            client_offer: body.client_offer,
          },
        ]
      : [];

  if (rawItems.length === 0) {
    return c.json({ error: 'Pilih minimal satu paket layanan.' }, 400);
  }

  const resolvedLines: Array<{
    package_id: string;
    package_name: string;
    unit: UnitType;
    qty: number;
    unit_price: number;
    subtotal: number;
    client_offer?: number;
    worker_offer?: number | null;
    agreed_price?: number | null;
    nego_status: 'pending_review' | 'agreed';
    nego_note?: string | null;
    dp_scheme: '50/50' | '30/70' | '100/0';
    revisions: number;
  }> = [];

  for (const raw of rawItems) {
    const pkg = await c.env.DB.prepare('SELECT * FROM packages WHERE id = ? AND is_active = 1')
      .bind(String(raw.package_id))
      .first<Record<string, unknown>>();
    if (!pkg) return c.json({ error: `Paket ${String(raw.package_id)} tidak ditemukan.` }, 404);
    const qty = Math.max(1, Number(raw.qty || 1));
    const basePrice = Number(pkg.price_min || 0);
    const offerNum =
      raw.client_offer !== undefined && raw.client_offer !== null && String(raw.client_offer).trim() !== ''
        ? Math.max(0, Number(raw.client_offer))
        : undefined;
    const isNegotiating = Boolean(offerNum && offerNum > 0 && offerNum !== basePrice * qty);
    resolvedLines.push({
      package_id: String(pkg.id),
      package_name: String(pkg.name),
      unit: String(pkg.unit) as UnitType,
      qty,
      unit_price: basePrice,
      subtotal: basePrice * qty,
      client_offer: offerNum ?? basePrice * qty,
      worker_offer: null,
      agreed_price: isNegotiating ? null : basePrice * qty,
      nego_status: isNegotiating ? 'pending_review' : 'agreed',
      nego_note: raw.client_note ? String(raw.client_note).trim() : null,
      dp_scheme: (['50/50', '30/70', '100/0'].includes(String(pkg.dp_scheme)) ? String(pkg.dp_scheme) : '50/50') as
        | '50/50'
        | '30/70'
        | '100/0',
      revisions: Number(pkg.revisions_included || 2),
    });
  }

  // Group by PJ (edukasi -> partner, studio/tech -> owner)
  const groups = new Map<string, typeof resolvedLines>();
  for (const line of resolvedLines) {
    const assignee = getDefaultAssignee(line.unit);
    const arr = groups.get(assignee.id) || [];
    arr.push(line);
    groups.set(assignee.id, arr);
  }

  const batchId = groups.size > 1 ? generateId('bat') : null;
  const settings = await getSettingsMap(c.env.DB);
  const year = new Date().getFullYear();
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM orders').first<{ c: number }>();
  let seqNum = (countRow?.c || 0) + 1;

  const createdOrders: Array<{
    order: Record<string, unknown>;
    contract: { id: string; contract_number: string; verify_code: string };
    invoice?: {
      id: string;
      invoice_number: string;
      invoice_type: 'dp' | 'pelunasan' | 'full';
      amount: number;
      due_date: string;
      status: string;
    };
  }> = [];

  for (const [assigneeId, lines] of groups.entries()) {
    const uniqueUnits = Array.from(new Set(lines.map((l) => l.unit)));
    const orderUnit: UnitType | 'multi' = uniqueUnits.length === 1 ? uniqueUnits[0] : 'multi';
    const primaryUnit: UnitType = uniqueUnits[0];
    const assignee = getDefaultAssignee(primaryUnit);
    const orderId = generateId('ord');
    const seq = String(seqNum++).padStart(3, '0');
    const randSuffix = generateVerifyCode().slice(0, 2);
    const orderNumber = `ANR-${year}-${seq}${randSuffix}`;

    const quotedAmount = lines.reduce((s, l) => s + l.subtotal, 0);
    const hasPendingNego = lines.some((l) => l.nego_status === 'pending_review');
    const finalAmount = lines.reduce((s, l) => s + (l.agreed_price ?? l.client_offer ?? l.subtotal), 0);

    const reqScheme = String(body.payment_option || body.dp_scheme || '').toLowerCase();
    const dpScheme: '50/50' | '30/70' | '100/0' =
      reqScheme === 'full' || reqScheme === '100/0'
        ? '100/0'
        : reqScheme === '30/70'
        ? '30/70'
        : reqScheme === 'dp50' || reqScheme === '50/50'
        ? '50/50'
        : lines[0].dp_scheme;

    const { dpAmount, remainingAmount } = calcDpAmounts(finalAmount, dpScheme);
    const packageSummary =
      lines.length === 1
        ? lines[0].qty > 1
          ? `${lines[0].package_name} ×${lines[0].qty}`
          : lines[0].package_name
        : `${lines.length} Layanan: ${lines.map((l) => l.package_name).join(', ')}`;

    const initialStatus = hasPendingNego ? 'penawaran_kontrak' : 'menunggu_dp';

    await c.env.DB.prepare(
      `INSERT INTO orders (
        id, order_number, client_name, client_whatsapp, client_email, unit, package_id, package_name,
        items_json, brief, deadline, edu_track, edu_campus, edu_doc_type, tech_domain, include_source_code,
        status, assignee_id, assignee_name, quoted_amount, final_amount, dp_scheme, dp_amount, remaining_amount,
        referral_by, revision_count, max_revisions, testimonial_consent, media_consent, is_sample, batch_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 0, ?)`
    )
      .bind(
        orderId,
        orderNumber,
        clientName,
        clientWa,
        clientEmail,
        orderUnit,
        lines[0].package_id,
        packageSummary,
        JSON.stringify(lines),
        brief,
        deadline,
        uniqueUnits.includes('edukasi') ? body.edu_track || 'reguler' : null,
        uniqueUnits.includes('edukasi') ? body.edu_campus || null : null,
        uniqueUnits.includes('edukasi') ? body.edu_doc_type || null : null,
        uniqueUnits.includes('tech') ? body.tech_domain || null : null,
        body.include_source_code ? 1 : 0,
        initialStatus,
        assigneeId || assignee.id,
        assignee.name,
        quotedAmount,
        finalAmount,
        dpScheme,
        dpAmount,
        remainingAmount,
        body.referral_by ? String(body.referral_by).trim() : null,
        Math.max(...lines.map((l) => l.revisions), 2),
        body.testimonial_consent ? 1 : 0,
        body.media_consent ? 1 : 0,
        batchId
      )
      .run();

    const checklist = getSopChecklistForUnit(primaryUnit);
    for (let i = 0; i < checklist.length; i++) {
      await c.env.DB.prepare(
        'INSERT INTO sop_checks (id, order_id, sop_code, label, is_done, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
      )
        .bind(generateId('chk'), orderId, checklist[i].code, checklist[i].label, i === 0 ? 1 : 0, i + 1)
        .run();
    }

    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name)
       VALUES (?, ?, 'order_created', ?, ?, ?)`
    )
      .bind(
        generateId('evt'),
        orderId,
        hasPendingNego ? 'Pesanan & Pengajuan Nego Masuk' : 'Pesanan Masuk & Kontrak Terbit',
        `${packageSummary} — Nilai ${formatIDR(finalAmount)} (${dpScheme}).`,
        clientName
      )
      .run();

    const orderRecord = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?')
      .bind(orderId)
      .first<Record<string, unknown>>();

    const templateCode =
      orderUnit === 'studio' ? '04' : orderUnit === 'tech' ? '05' : orderUnit === 'edukasi' ? '06' : '03';
    const prefix =
      orderUnit === 'studio'
        ? 'PL-STU'
        : orderUnit === 'tech'
        ? 'PL-TECH'
        : orderUnit === 'edukasi'
        ? 'PL-EDU'
        : 'PL-ANARA';
    const contractNumber = `${prefix}/${seq}/${year}`;
    const doc = buildContractDocument({
      templateCode,
      contractNumber,
      bankAccount: `${settings.bank_name || 'QRIS Resmi ANARA'} — ${settings.bank_account_number || ''}`,
      activePhase: Number(settings.active_phase || 1),
      order: orderRecord,
    });
    const ctrId = generateId('ctr');
    const verifyCode = generateVerifyCode();
    await c.env.DB.prepare(
      `INSERT INTO contracts (id, order_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, 'Sistem ANARA')`
    )
      .bind(
        ctrId,
        orderId,
        templateCode,
        CONTRACT_TEMPLATES.find((t) => t.code === templateCode)?.name || 'Kontrak Layanan',
        contractNumber,
        doc.title,
        doc.body,
        JSON.stringify(doc.fields),
        await sha256Hex(`${contractNumber}|${doc.body}`),
        verifyCode
      )
      .run();

    let createdInvoice:
      | {
          id: string;
          invoice_number: string;
          invoice_type: 'dp' | 'pelunasan' | 'full';
          amount: number;
          due_date: string;
          status: string;
        }
      | undefined;

    if (!hasPendingNego) {
      const invType: 'dp' | 'full' = dpScheme === '100/0' ? 'full' : 'dp';
      const invNumber = `INV-${orderNumber}-${invType === 'full' ? 'FULL' : 'DP'}`;
      const invId = generateId('inv');
      const dueDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
      await c.env.DB.prepare(
        `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
         VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`
      )
        .bind(invId, invNumber, orderId, invType, dpAmount, dueDate)
        .run();
      createdInvoice = { id: invId, invoice_number: invNumber, invoice_type: invType, amount: dpAmount, due_date: dueDate, status: 'unpaid' };
    }

    await queueAutomationNotification(c.env.DB, 'order_created', orderId, clientWa, {
      client_name: clientName,
      order_number: orderNumber,
      package_name: packageSummary,
      amount: formatIDR(finalAmount),
    });

    await broadcastPush(
      c.env,
      {
        title: `Order Baru ${orderNumber}!`,
        body: `${clientName} · ${packageSummary} (${formatIDR(finalAmount)})`,
        url: `/?track=${encodeURIComponent(orderNumber)}`,
        tag: `order-${orderNumber}`,
        orderNumber,
      },
      { roles: ['owner', 'partner'] }
    );

    createdOrders.push({
      order: orderRecord || { id: orderId, order_number: orderNumber },
      contract: { id: ctrId, contract_number: contractNumber, verify_code: verifyCode },
      invoice: createdInvoice,
    });
  }

  return c.json(
    {
      order: createdOrders[0].order,
      contract: createdOrders[0].contract,
      invoice: createdOrders[0].invoice,
      orders: createdOrders.map((x) => ({ order: x.order, contract: x.contract })),
      split_by_pj: createdOrders.length > 1,
      gatewayProvider: settings.pg_provider || 'manual',
    },
    201
  );
});

app.get('/api/public/orders/:orderNumber', async (c) => {
  const num = c.req.param('orderNumber').trim();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ? OR id = ?')
    .bind(num, num)
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Nomor pesanan tidak ditemukan.' }, 404);

  const primaryBundle = await fetchOrderBundle(c.env.DB, order, false);
  let linkedOrders: Array<Awaited<ReturnType<typeof fetchOrderBundle>>> = [];
  if (order.batch_id) {
    const siblings = await c.env.DB.prepare(
      'SELECT * FROM orders WHERE batch_id = ? AND id != ? ORDER BY created_at ASC'
    )
      .bind(String(order.batch_id), String(order.id))
      .all<Record<string, unknown>>();
    linkedOrders = await Promise.all((siblings.results || []).map((o) => fetchOrderBundle(c.env.DB, o, false)));
  }

  const paymentInfo = await getPublicInfo(c.env.DB);
  return c.json({
    ...primaryBundle,
    linked_orders: linkedOrders,
    paymentInfo,
  });
});

app.post('/api/public/contracts/:contractId/sign', async (c) => {
  const contractId = c.req.param('contractId');
  const { signer_name, verify_code } = await c.req.json();
  if (!signer_name || String(signer_name).trim().length < 2) {
    return c.json({ error: 'Nama terang penanda tangan wajib diisi.' }, 400);
  }
  const ctr = await c.env.DB.prepare('SELECT * FROM contracts WHERE id = ?')
    .bind(contractId)
    .first<Record<string, unknown>>();
  if (!ctr) return c.json({ error: 'Kontrak tidak ditemukan.' }, 404);

  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
  const ua = c.req.header('User-Agent') || 'unknown';
  const sigId = generateId('sig');

  await c.env.DB.prepare(
    `INSERT INTO signatures (id, contract_id, signer_name, verify_code_used, doc_hash, version, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      sigId,
      contractId,
      String(signer_name).trim(),
      String(verify_code || 'ONE_CLICK_APPROVAL'),
      String(ctr.doc_hash),
      Number(ctr.version || 1),
      ip,
      ua
    )
    .run();

  await c.env.DB.prepare("UPDATE contracts SET status = 'signed' WHERE id = ?").bind(contractId).run();
  if (ctr.order_id) {
    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name)
       VALUES (?, ?, 'contract_signed', ?, ?, ?)`
    )
      .bind(
        generateId('evt'),
        String(ctr.order_id),
        'Kontrak Digital Disetujui',
        `Kontrak ${String(ctr.contract_number)} ditandatangani elektronik oleh ${String(signer_name).trim()}.`,
        String(signer_name).trim()
      )
      .run();
  }
  return c.json({ ok: true, signature_id: sigId, ip_address: ip });
});

app.post('/api/public/orders/:orderNumber/payment-proof', async (c) => {
  const num = c.req.param('orderNumber').trim();
  const body = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ? OR id = ?')
    .bind(num, num)
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const inv = await c.env.DB.prepare('SELECT * FROM invoices WHERE id = ? AND order_id = ?')
    .bind(String(body.invoice_id), String(order.id))
    .first<Record<string, unknown>>();
  if (!inv) return c.json({ error: 'Invoice tidak ditemukan.' }, 404);

  const paymentId = generateId('pay');
  const payerName = String(body.payer_name || order.client_name).trim();
  const transferRef = String(body.transfer_ref || 'QRIS').trim();
  const proofNote = String(body.proof_note || '').trim();

  await c.env.DB.prepare(
    `INSERT INTO payments (id, invoice_id, order_id, payer_name, amount, transfer_ref, proof_note, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
  )
    .bind(paymentId, String(inv.id), String(order.id), payerName, Number(inv.amount), transferRef, proofNote)
    .run();

  const uploadList: Array<{ file_name: string; mime_type: string; data_base64: string; file_size_kb?: number }> = [];
  if (Array.isArray(body.proof_files)) {
    for (const f of body.proof_files) {
      if (f && f.data_base64) uploadList.push(f);
    }
  } else if (body.proof_file && body.proof_file.data_base64) {
    uploadList.push(body.proof_file);
  }

  for (const f of uploadList) {
    const fileId = generateId('fil');
    const url = `/api/files/${fileId}/download`;
    await c.env.DB.prepare(
      `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
       VALUES (?, ?, 'bukti_bayar', ?, ?, ?, 0, 0, ?)`
    )
      .bind(fileId, String(order.id), String(f.file_name || 'bukti-bayar.jpg'), url, Number(f.file_size_kb || 0), payerName)
      .run();
    await c.env.DB.prepare('INSERT INTO file_blobs (file_id, mime_type, data_base64) VALUES (?, ?, ?)')
      .bind(fileId, String(f.mime_type || 'image/jpeg'), String(f.data_base64))
      .run();
  }

  await c.env.DB.prepare("UPDATE invoices SET status = 'pending_verification' WHERE id = ?")
    .bind(String(inv.id))
    .run();

  await c.env.DB.prepare(
    `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name)
     VALUES (?, ?, 'payment_proof', ?, ?, ?)`
  )
    .bind(
      generateId('evt'),
      String(order.id),
      `Bukti Bayar ${inv.invoice_type === 'dp' ? 'DP' : inv.invoice_type === 'full' ? 'Penuh' : 'Pelunasan'} Diunggah`,
      `Nominal ${formatIDR(Number(inv.amount))} (Ref: ${transferRef}). Menunggu konfirmasi Manager Keuangan.`,
      payerName
    )
    .run();

  await broadcastPush(
    c.env,
    {
      title: `Bukti Bayar Masuk · ${String(order.order_number)}`,
      body: `${payerName} mengirim bukti bayar ${formatIDR(Number(inv.amount))}.`,
      url: `/?track=${encodeURIComponent(String(order.order_number))}`,
      tag: `pay-${String(order.order_number)}`,
    },
    { roles: ['partner', 'owner'] }
  );

  return c.json({ ok: true, payment_id: paymentId }, 201);
});

app.post('/api/public/payments/checkout', async (c) => {
  const { order_number, invoice_id } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ?')
    .bind(String(order_number || '').trim())
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);
  const inv = await c.env.DB.prepare('SELECT * FROM invoices WHERE id = ? AND order_id = ?')
    .bind(String(invoice_id || ''), String(order.id))
    .first<Record<string, unknown>>();
  if (!inv) return c.json({ error: 'Invoice tidak ditemukan.' }, 404);

  const settings = await getSettingsMap(c.env.DB);
  const provider = settings.pg_provider || 'manual';
  return c.json({
    ok: true,
    provider,
    reference: String(inv.invoice_number),
    message:
      provider === 'manual'
        ? 'Silakan selesaikan pembayaran menggunakan QRIS Resmi ANARA lalu unggah bukti bayar di halaman ini.'
        : 'Pembayaran gateway sedang disiapkan. Anda dapat tetap membayar instan melalui QRIS Resmi ANARA.',
  });
});

app.post('/api/public/orders/:orderNumber/negotiation-respond', async (c) => {
  const num = c.req.param('orderNumber').trim();
  const body = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ? OR id = ?')
    .bind(num, num)
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const action = String(body.action || '');
  if (action === 'cancel_order') {
    await c.env.DB.prepare("UPDATE orders SET status = 'dibatalkan', updated_at = datetime('now') WHERE id = ?")
      .bind(String(order.id))
      .run();
    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name)
       VALUES (?, ?, 'cancelled', 'Pesanan Dibatalkan Klien', ?, ?)`
    )
      .bind(generateId('evt'), String(order.id), String(body.reason || 'Dibatalkan saat negosiasi'), String(order.client_name))
      .run();
    return c.json({ ok: true, cancelled_order: true, items: [], all_agreed: false, total_amount: 0 });
  }

  let items: Array<Record<string, unknown>> = [];
  try {
    items = JSON.parse(String(order.items_json || '[]'));
  } catch {
    items = [];
  }
  if (!Array.isArray(items) || items.length === 0) {
    items = [
      {
        package_id: order.package_id,
        package_name: order.package_name,
        unit: order.unit === 'multi' ? 'studio' : order.unit,
        qty: 1,
        unit_price: Number(order.quoted_amount || 0),
        subtotal: Number(order.quoted_amount || 0),
        client_offer: Number(order.final_amount || 0),
        agreed_price: Number(order.final_amount || 0),
        nego_status: 'agreed',
      },
    ];
  }

  const idx = Number(body.item_index ?? 0);
  if (action === 'accept' && items[idx]) {
    const chosen = Number(items[idx].worker_offer ?? items[idx].client_offer ?? items[idx].subtotal);
    items[idx].agreed_price = chosen;
    items[idx].nego_status = 'agreed';
  } else if (action === 'reoffer' && items[idx]) {
    items[idx].client_offer = Math.max(0, Number(body.client_offer || items[idx].subtotal));
    items[idx].nego_status = 'pending_review';
    items[idx].nego_note = body.client_note ? String(body.client_note).trim() : null;
  } else if (action === 'cancel_item' && items[idx]) {
    items[idx].nego_status = 'cancelled';
    items[idx].agreed_price = 0;
  } else if (action === 'accept_all') {
    for (const it of items) {
      if (it.nego_status === 'cancelled') continue;
      it.agreed_price = Number(it.worker_offer ?? it.client_offer ?? it.subtotal);
      it.nego_status = 'agreed';
    }
  }

  const activeItems = items.filter((it) => it.nego_status !== 'cancelled');
  const allAgreed = activeItems.length > 0 && activeItems.every((it) => it.nego_status === 'agreed');
  const totalAmount = activeItems.reduce(
    (s, it) => s + Number(it.agreed_price ?? it.worker_offer ?? it.client_offer ?? it.subtotal ?? 0),
    0
  );
  const dpScheme = (['50/50', '30/70', '100/0'].includes(String(order.dp_scheme)) ? String(order.dp_scheme) : '50/50') as
    | '50/50'
    | '30/70'
    | '100/0';
  const { dpAmount, remainingAmount } = calcDpAmounts(totalAmount, dpScheme);

  await c.env.DB.prepare(
    `UPDATE orders SET items_json = ?, final_amount = ?, dp_amount = ?, remaining_amount = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(JSON.stringify(items), totalAmount, dpAmount, remainingAmount, String(order.id))
    .run();

  return c.json({ ok: true, items, all_agreed: allAgreed, total_amount: totalAmount });
});

app.post('/api/public/orders/:orderNumber/finalize-checkout', async (c) => {
  const num = c.req.param('orderNumber').trim();
  const { payment_option } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE order_number = ? OR id = ?')
    .bind(num, num)
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const dpScheme: '50/50' | '100/0' = payment_option === 'full' ? '100/0' : '50/50';
  const total = Number(order.final_amount || 0);
  const { dpAmount, remainingAmount } = calcDpAmounts(total, dpScheme);

  await c.env.DB.prepare(
    "UPDATE orders SET dp_scheme = ?, dp_amount = ?, remaining_amount = ?, status = 'menunggu_dp', updated_at = datetime('now') WHERE id = ?"
  )
    .bind(dpScheme, dpAmount, remainingAmount, String(order.id))
    .run();

  const invType: 'dp' | 'full' = dpScheme === '100/0' ? 'full' : 'dp';
  let inv = await c.env.DB.prepare(
    "SELECT * FROM invoices WHERE order_id = ? AND invoice_type IN ('dp', 'full') ORDER BY created_at DESC LIMIT 1"
  )
    .bind(String(order.id))
    .first<Record<string, unknown>>();

  const dueDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  if (!inv) {
    const invId = generateId('inv');
    const invNumber = `INV-${String(order.order_number)}-${invType === 'full' ? 'FULL' : 'DP'}`;
    await c.env.DB.prepare(
      `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
       VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`
    )
      .bind(invId, invNumber, String(order.id), invType, dpAmount, dueDate)
      .run();
    inv = { id: invId, invoice_number: invNumber, invoice_type: invType, amount: dpAmount, due_date: dueDate, status: 'unpaid' };
  } else {
    await c.env.DB.prepare("UPDATE invoices SET invoice_type = ?, amount = ?, status = 'unpaid' WHERE id = ?")
      .bind(invType, dpAmount, String(inv.id))
      .run();
    inv = { ...inv, invoice_type: invType, amount: dpAmount, status: 'unpaid' };
  }

  const freshOrder = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(String(order.id)).first();
  const settings = await getSettingsMap(c.env.DB);
  return c.json({
    ok: true,
    order: freshOrder,
    invoice: inv,
    gatewayProvider: settings.pg_provider || 'manual',
  });
});

// ============================================================
// 3. AUTHENTICATION, PROFILE, AVATAR, PAYOUT & PERSONAL WALLET
// ============================================================
app.get('/api/auth/profiles', async (c) => {
  const res = await c.env.DB.prepare(
    'SELECT id, username, name, role, title, unit, avatar_url FROM profiles WHERE is_active = 1 ORDER BY created_at ASC'
  ).all();
  return c.json({ profiles: res.results || [] });
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json();
  const identifier = String(body.identifier || body.username || body.email || body.profile_id || '').trim();
  const password = String(body.password || body.pin || '');

  if (!identifier || !password) {
    return c.json({ error: 'Username/email dan kata sandi wajib diisi.' }, 400);
  }

  const prof = await c.env.DB.prepare(
    'SELECT * FROM profiles WHERE (LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?) OR id = ?) AND is_active = 1 LIMIT 1'
  )
    .bind(identifier, identifier, identifier)
    .first<Record<string, unknown>>();

  if (!prof) {
    return c.json({ error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' }, 401);
  }

  // Brute-force lockout check
  if (prof.locked_until) {
    const lockTime = new Date(String(prof.locked_until)).getTime();
    if (!Number.isNaN(lockTime) && lockTime > Date.now()) {
      const mins = Math.ceil((lockTime - Date.now()) / 60000);
      return c.json({ error: `Akun terkunci sementara karena terlalu banyak percobaan. Coba lagi dalam ${mins} menit.` }, 423);
    }
  }

  const ok = await verifyPassword(password, String(prof.pin_hash || ''));
  if (!ok) {
    const attempts = Number(prof.failed_attempts || 0) + 1;
    if (attempts >= 5) {
      const lockUntil = new Date(Date.now() + 15 * 60000).toISOString();
      await c.env.DB.prepare('UPDATE profiles SET failed_attempts = ?, locked_until = ? WHERE id = ?')
        .bind(attempts, lockUntil, String(prof.id))
        .run();
      return c.json({ error: 'Kata sandi salah 5×. Akun dikunci selama 15 menit demi keamanan.' }, 423);
    }
    await c.env.DB.prepare('UPDATE profiles SET failed_attempts = ? WHERE id = ?')
      .bind(attempts, String(prof.id))
      .run();
    return c.json({ error: `Kata sandi salah. (${5 - attempts} percobaan tersisa sebelum akun dikunci)` }, 401);
  }

  await c.env.DB.prepare(
    "UPDATE profiles SET failed_attempts = 0, locked_until = NULL, last_seen_at = datetime('now') WHERE id = ?"
  )
    .bind(String(prof.id))
    .run();

  let payoutAccount: Record<string, unknown> | null = null;
  try {
    await ensurePayoutTable(c.env.DB);
    payoutAccount =
      (await c.env.DB.prepare(
        'SELECT user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at FROM user_payout_accounts WHERE user_id = ?'
      )
        .bind(String(prof.id))
        .first<Record<string, unknown>>()) || null;
  } catch {
    payoutAccount = null;
  }

  const user: AuthUser = {
    id: String(prof.id),
    name: String(prof.name),
    role: prof.role as UserRole,
    title: String(prof.title),
    unit: String(prof.unit || 'all'),
    avatar_url: prof.avatar_url ? String(prof.avatar_url) : null,
  };
  const secret = c.env.SESSION_SECRET || 'anara-beyond-value-session-key-v1';
  const token = await signToken(user, secret);

  await writeAudit(c.env.DB, user, 'LOGIN', 'profiles', user.id, `${user.name} (${user.role}) masuk ke dasbor internal.`);
  return c.json({ token, user: { ...user, payout_account: payoutAccount } });
});

app.get('/api/auth/me', async (c) => {
  const tokenUser = c.get('user');
  if (!tokenUser) return c.json({ user: null }, 401);

  const prof = await c.env.DB.prepare(
    'SELECT id, name, role, title, unit, avatar_url FROM profiles WHERE id = ? AND is_active = 1'
  )
    .bind(tokenUser.id)
    .first<Record<string, unknown>>();
  if (!prof) return c.json({ user: null }, 401);

  let payoutAccount: Record<string, unknown> | null = null;
  try {
    await ensurePayoutTable(c.env.DB);
    payoutAccount =
      (await c.env.DB.prepare(
        'SELECT user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at FROM user_payout_accounts WHERE user_id = ?'
      )
        .bind(tokenUser.id)
        .first<Record<string, unknown>>()) || null;
  } catch {
    payoutAccount = null;
  }

  return c.json({
    user: {
      id: String(prof.id),
      name: String(prof.name),
      role: prof.role as UserRole,
      title: String(prof.title),
      unit: String(prof.unit || 'all'),
      avatar_url: prof.avatar_url ? String(prof.avatar_url) : null,
      payout_account: payoutAccount,
    },
  });
});

app.post('/api/auth/change-password', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const { current_password, new_password } = await c.req.json();
  if (!current_password || !new_password || String(new_password).length < 6) {
    return c.json({ error: 'Kata sandi baru minimal 6 karakter.' }, 400);
  }
  const prof = await c.env.DB.prepare('SELECT pin_hash FROM profiles WHERE id = ?')
    .bind(user.id)
    .first<{ pin_hash: string }>();
  if (!prof) return c.json({ error: 'Akun tidak ditemukan.' }, 404);

  const ok = await verifyPassword(String(current_password), prof.pin_hash);
  if (!ok) return c.json({ error: 'Kata sandi saat ini salah.' }, 401);

  const nextHash = await hashPassword(String(new_password));
  await c.env.DB.prepare('UPDATE profiles SET pin_hash = ? WHERE id = ?').bind(nextHash, user.id).run();
  await writeAudit(c.env.DB, user, 'CHANGE_PASSWORD', 'profiles', user.id, `${user.name} mengganti kata sandi akunnya.`);
  return c.json({ ok: true });
});

app.post('/api/auth/avatar', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const { avatar_url } = await c.req.json();
  const nextAvatar = avatar_url ? String(avatar_url) : null;
  if (nextAvatar && nextAvatar.length > 450000) {
    return c.json({ error: 'Ukuran foto terlalu besar. Gunakan foto terkompresi.' }, 400);
  }
  await c.env.DB.prepare('UPDATE profiles SET avatar_url = ? WHERE id = ?').bind(nextAvatar, user.id).run();

  let payoutAccount: Record<string, unknown> | null = null;
  try {
    await ensurePayoutTable(c.env.DB);
    payoutAccount =
      (await c.env.DB.prepare(
        'SELECT user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at FROM user_payout_accounts WHERE user_id = ?'
      )
        .bind(user.id)
        .first<Record<string, unknown>>()) || null;
  } catch {
    payoutAccount = null;
  }

  return c.json({
    ok: true,
    avatar_url: nextAvatar,
    user: { ...user, avatar_url: nextAvatar, payout_account: payoutAccount },
  });
});

app.get('/api/auth/payout-account', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  await ensurePayoutTable(c.env.DB);
  const account =
    (await c.env.DB.prepare(
      'SELECT user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at FROM user_payout_accounts WHERE user_id = ?'
    )
      .bind(user.id)
      .first<Record<string, unknown>>()) || null;
  return c.json({ account });
});

app.post('/api/auth/payout-account', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const body = await c.req.json();
  const methodType = body.method_type === 'ewallet' ? 'ewallet' : 'bank';
  const providerCode = String(body.provider_code || '').trim().toLowerCase();
  const providerName = String(body.provider_name || '').trim();
  const accountNumber = String(body.account_number || '').replace(/\D/g, '').trim();
  const accountHolder = String(body.account_holder || '').trim();

  if (!providerCode || !providerName) {
    return c.json({ error: 'Pilih nama Bank atau E-Wallet terlebih dahulu.' }, 400);
  }
  if (accountNumber.length < 6 || accountNumber.length > 24) {
    return c.json({ error: 'Nomor rekening / nomor HP E-Wallet harus antara 6–24 digit angka.' }, 400);
  }
  if (methodType === 'ewallet' && !accountNumber.startsWith('08') && !accountNumber.startsWith('628')) {
    return c.json({ error: 'Nomor HP E-Wallet harus diawali 08 atau 628.' }, 400);
  }
  if (accountHolder.length < 3) {
    return c.json({ error: 'Masukkan nama lengkap pemilik rekening / E-Wallet.' }, 400);
  }

  await ensurePayoutTable(c.env.DB);
  await c.env.DB.prepare(
    `INSERT INTO user_payout_accounts (user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       method_type = excluded.method_type,
       provider_code = excluded.provider_code,
       provider_name = excluded.provider_name,
       account_number = excluded.account_number,
       account_holder = excluded.account_holder,
       updated_at = datetime('now')`
  )
    .bind(user.id, methodType, providerCode, providerName, accountNumber, accountHolder)
    .run();

  const saved = await c.env.DB.prepare(
    'SELECT user_id, method_type, provider_code, provider_name, account_number, account_holder, updated_at FROM user_payout_accounts WHERE user_id = ?'
  )
    .bind(user.id)
    .first<Record<string, unknown>>();

  const masked =
    accountNumber.length > 4
      ? `${'*'.repeat(Math.max(2, accountNumber.length - 4))}${accountNumber.slice(-4)}`
      : accountNumber;
  await writeAudit(
    c.env.DB,
    user,
    'UPDATE_PAYOUT_ACCOUNT',
    'user_payout_accounts',
    user.id,
    `${user.name} memperbarui rekening pencairan (${methodType === 'ewallet' ? 'E-Wallet' : 'Bank'} ${providerName} · ${masked}).`
  );

  return c.json({ ok: true, account: saved });
});

app.get('/api/payout-accounts', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik & Keuangan yang dapat melihat daftar rekening tim.' }, 403);
  await ensurePayoutTable(c.env.DB);
  const rows = await c.env.DB.prepare(
    `SELECT u.user_id, u.method_type, u.provider_code, u.provider_name, u.account_number, u.account_holder, u.updated_at,
            p.name as user_name, p.role as user_role, p.unit as user_unit
     FROM user_payout_accounts u
     LEFT JOIN profiles p ON p.id = u.user_id
     ORDER BY u.updated_at DESC`
  ).all();
  return c.json({ accounts: rows.results || [] });
});

app.get('/api/auth/my-wallet', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const settings = await getSettingsMap(c.env.DB);
  const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const phaseRule = PHASE_RULES[activePhase];
  const nextPayday = nextPaydayLabel();

  const [splitsRes, expRes, ledgerRes] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM finance_splits ORDER BY created_at DESC').all<Record<string, unknown>>(),
    c.env.DB.prepare('SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC').all<Record<string, unknown>>(),
    c.env.DB.prepare('SELECT * FROM cash_ledger').all<Record<string, unknown>>(),
  ]);
  const splits = splitsRes.results || [];
  const expenses = expRes.results || [];
  const ledger = ledgerRes.results || [];

  const firstName = user.name.split(',')[0].toLowerCase();
  const isMineExp = (e: Record<string, unknown>, cats: string[]) =>
    cats.includes(String(e.category)) &&
    (String(e.recipient_name || '').toLowerCase().includes(firstName) || user.role === 'owner' || user.role === 'partner');

  if (user.role === 'owner') {
    const ownerEntries = splits.map((r) => {
      const isAssignee = String(r.assignee_name || '').toLowerCase().includes('wilda');
      const amt = Number(r.owner_profit_60 || 0) + (isAssignee ? Number(r.worker_amount || 0) : 0);
      return {
        id: String(r.id),
        title: `Bagi Hasil & Jasa · ${String(r.order_number)}`,
        subtitle: `${String(r.unit).toUpperCase()} · Laba 60%${isAssignee ? ' + Jasa Pengerja' : ''}`,
        amount: amt,
        date: String(r.created_at || '').slice(0, 10),
        tag: isAssignee ? 'Laba + Jasa' : 'Laba 60%',
      };
    });
    const payouts = expenses
      .filter((e) => e.category === 'bagi_hasil_pemilik')
      .map((e) => ({
        id: String(e.id),
        code: String(e.expense_number),
        title: String(e.title),
        category: String(e.category),
        amount: Number(e.amount || 0),
        date: String(e.expense_date),
        method: String(e.payment_method || 'Transfer'),
      }));
    const totalEarned = ownerEntries.reduce((s, x) => s + x.amount, 0);
    const totalPaid = payouts.reduce((s, x) => s + x.amount, 0);
    const cashBalance = ledger
      .filter((l) => l.bucket === 'kas')
      .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0);
    const emergencyFund = Math.min(
      5000000,
      ledger
        .filter((l) => l.bucket === 'darurat')
        .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0)
    );
    const monthlyRevenue = splits.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
    return c.json({
      role: user.role,
      role_label: 'Pemilik · ANARA',
      balance_label: 'Hak Laba & Jasa Belum Dicairkan',
      available_balance: Math.max(0, totalEarned - totalPaid),
      total_earned: totalEarned,
      total_paid: totalPaid,
      next_payday: nextPayday,
      entries: ownerEntries,
      payouts,
      company_snapshot: { cash_balance: cashBalance, emergency_fund: emergencyFund, monthly_revenue: monthlyRevenue, active_phase: activePhase },
    });
  }

  if (user.role === 'partner') {
    const partnerEntries = splits.map((r) => {
      const isAssignee = String(r.assignee_name || '').toLowerCase().includes('fadilah');
      const amt = Number(r.partner_profit_40 || 0) + (isAssignee ? Number(r.worker_amount || 0) : 0);
      return {
        id: String(r.id),
        title: `Bagi Hasil & Jasa · ${String(r.order_number)}`,
        subtitle: `${String(r.unit).toUpperCase()} · Laba 40%${isAssignee ? ' + Jasa Pengerja' : ''}`,
        amount: amt,
        date: String(r.created_at || '').slice(0, 10),
        tag: isAssignee ? 'Laba + Jasa' : 'Laba 40%',
      };
    });
    const payouts = expenses
      .filter((e) => e.category === 'bagi_hasil_mitra')
      .map((e) => ({
        id: String(e.id),
        code: String(e.expense_number),
        title: String(e.title),
        category: String(e.category),
        amount: Number(e.amount || 0),
        date: String(e.expense_date),
        method: String(e.payment_method || 'Transfer'),
      }));
    const totalEarned = partnerEntries.reduce((s, x) => s + x.amount, 0) + phaseRule.partnerHonor;
    const totalPaid = payouts.reduce((s, x) => s + x.amount, 0);
    const cashBalance = ledger
      .filter((l) => l.bucket === 'kas')
      .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0);
    const emergencyFund = Math.min(
      5000000,
      ledger
        .filter((l) => l.bucket === 'darurat')
        .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0)
    );
    const monthlyRevenue = splits.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
    return c.json({
      role: user.role,
      role_label: 'Mitra & Manager Keuangan',
      balance_label: 'Hak Laba, Jasa & Honor Peran',
      available_balance: Math.max(0, totalEarned - totalPaid),
      total_earned: totalEarned,
      total_paid: totalPaid,
      next_payday: nextPayday,
      entries: [
        {
          id: 'honor-role',
          title: `Honor Peran Manager Keuangan (Fase ${activePhase})`,
          subtitle: 'Honor tetap bulanan mitra pengelola',
          amount: phaseRule.partnerHonor,
          date: nextPayday,
          tag: 'Honor Peran',
        },
        ...partnerEntries,
      ],
      payouts,
      company_snapshot: { cash_balance: cashBalance, emergency_fund: emergencyFund, monthly_revenue: monthlyRevenue, active_phase: activePhase },
    });
  }

  if (user.role === 'social_admin') {
    const workerRow = await c.env.DB.prepare('SELECT honor_rate FROM workers WHERE profile_id = ? LIMIT 1')
      .bind(user.id)
      .first<{ honor_rate: number }>();
    const monthlySalary = Number(workerRow?.honor_rate || 350000);
    const monthKey = new Date().toISOString().slice(0, 7);
    const payouts = expenses
      .filter((e) => e.category === 'gaji_admin' && String(e.recipient_name || '').toLowerCase().includes(firstName))
      .map((e) => ({
        id: String(e.id),
        code: String(e.expense_number),
        title: String(e.title),
        category: String(e.category),
        amount: Number(e.amount || 0),
        date: String(e.expense_date),
        method: String(e.payment_method || 'Transfer'),
      }));
    const currentMonthPaid = payouts.filter((p) => p.date.startsWith(monthKey)).reduce((s, x) => s + x.amount, 0);
    const totalPaid = payouts.reduce((s, x) => s + x.amount, 0);
    const remaining = Math.max(0, monthlySalary - currentMonthPaid);
    return c.json({
      role: user.role,
      role_label: 'Admin Media Sosial',
      balance_label: 'Estimasi Gaji Bulan Ini',
      available_balance: remaining,
      total_earned: monthlySalary,
      total_paid: totalPaid,
      next_payday: nextPayday,
      entries: [
        {
          id: `sal-${monthKey}`,
          title: `Gaji Tetap Admin Medsos (${monthKey})`,
          subtitle: 'Tetap dibayar tiap tanggal 5',
          amount: monthlySalary,
          date: nextPayday,
          tag: 'Gaji Tetap',
        },
      ],
      payouts,
      salary_meta: {
        monthly_salary: monthlySalary,
        max_umr: 3000000,
        payday_day: 5,
        bonus_pct: 5,
        bonus_estimate: Math.round(monthlySalary * 0.5),
        current_month_paid: currentMonthPaid,
        current_month_remaining: remaining,
        months_active: 1,
      },
    });
  }

  // Worker role
  const mySplits = splits.filter((r) => String(r.assignee_name || '').toLowerCase().includes(firstName));
  const entries = mySplits.map((r) => ({
    id: String(r.id),
    title: `Jasa Pengerja · ${String(r.order_number)}`,
    subtitle: `${String(r.unit).toUpperCase()} · Bagian ${String(r.worker_pct)}%`,
    amount: Number(r.worker_amount || 0),
    date: String(r.created_at || '').slice(0, 10),
    tag: 'Jasa Order',
  }));
  const payouts = expenses
    .filter((e) => isMineExp(e, ['gaji_worker']))
    .map((e) => ({
      id: String(e.id),
      code: String(e.expense_number),
      title: String(e.title),
      category: String(e.category),
      amount: Number(e.amount || 0),
      date: String(e.expense_date),
      method: String(e.payment_method || 'Transfer'),
    }));
  const totalEarned = entries.reduce((s, x) => s + x.amount, 0);
  const totalPaid = payouts.reduce((s, x) => s + x.amount, 0);
  return c.json({
    role: user.role,
    role_label: 'Pekerja · Tim Produksi',
    balance_label: 'Honor Belum Dicairkan',
    available_balance: Math.max(0, totalEarned - totalPaid),
    total_earned: totalEarned,
    total_paid: totalPaid,
    next_payday: nextPayday,
    entries,
    payouts,
  });
});

// ============================================================
// 4. TEAM GROUP CHAT (WA-Style Presence, Receipts & Push)
// ============================================================
app.get('/api/chat/status', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  await c.env.DB.prepare("UPDATE profiles SET last_seen_at = datetime('now') WHERE id = ?").bind(user.id).run();
  const profs = await c.env.DB.prepare(
    'SELECT id, name, role, last_seen_at FROM profiles WHERE is_active = 1'
  ).all<{ id: string; name: string; role: UserRole; last_seen_at: string | null }>();

  const nowMs = Date.now();
  const onlineUsers = (profs.results || [])
    .filter((p) => {
      if (!p.last_seen_at) return false;
      const t = new Date(p.last_seen_at.includes('T') ? p.last_seen_at : p.last_seen_at.replace(' ', 'T') + 'Z').getTime();
      return !Number.isNaN(t) && nowMs - t < 120000;
    })
    .map((p) => ({ id: p.id, name: p.name, role: p.role }));

  const unreadRow = await c.env.DB.prepare(
    `SELECT COUNT(*) as cnt FROM team_messages m
     LEFT JOIN team_message_receipts r ON r.message_id = m.id AND r.user_id = ?
     WHERE m.sender_id != ? AND r.read_at IS NULL`
  )
    .bind(user.id, user.id)
    .first<{ cnt: number }>();

  return c.json({
    unread_count: Number(unreadRow?.cnt || 0),
    online_count: onlineUsers.length,
    online_users: onlineUsers,
  });
});

app.get('/api/chat/messages', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const room = c.req.query('room') || 'general';

  await c.env.DB.prepare("UPDATE profiles SET last_seen_at = datetime('now') WHERE id = ?").bind(user.id).run();

  const [membersRes, msgsRes, receiptsRes] = await Promise.all([
    c.env.DB.prepare('SELECT id, name, role, title, avatar_url, last_seen_at FROM profiles WHERE is_active = 1 ORDER BY created_at ASC').all<
      Record<string, unknown>
    >(),
    c.env.DB.prepare('SELECT * FROM team_messages WHERE room_id = ? ORDER BY created_at ASC LIMIT 200')
      .bind(room)
      .all<Record<string, unknown>>(),
    c.env.DB.prepare('SELECT * FROM team_message_receipts').all<{
      message_id: string;
      user_id: string;
      delivered_at: string | null;
      read_at: string | null;
    }>(),
  ]);

  const nowMs = Date.now();
  const memberMap = new Map<string, Record<string, unknown>>();
  const members = (membersRes.results || []).map((m) => {
    memberMap.set(String(m.id), m);
    const seenStr = m.last_seen_at ? String(m.last_seen_at) : null;
    const seenMs = seenStr ? new Date(seenStr.includes('T') ? seenStr : seenStr.replace(' ', 'T') + 'Z').getTime() : 0;
    return {
      id: String(m.id),
      name: String(m.name),
      role: m.role as UserRole,
      title: String(m.title),
      avatar_url: m.avatar_url ? String(m.avatar_url) : null,
      last_seen_at: seenStr,
      is_online: seenMs > 0 && nowMs - seenMs < 120000,
    };
  });

  // Mark incoming messages as delivered & read by current user
  for (const m of msgsRes.results || []) {
    if (String(m.sender_id) === user.id) continue;
    await c.env.DB.prepare(
      `INSERT INTO team_message_receipts (message_id, user_id, delivered_at, read_at)
       VALUES (?, ?, datetime('now'), datetime('now'))
       ON CONFLICT(message_id, user_id) DO UPDATE SET
         delivered_at = COALESCE(delivered_at, datetime('now')),
         read_at = COALESCE(read_at, datetime('now'))`
    )
      .bind(String(m.id), user.id)
      .run();
  }

  const receiptByMsg = new Map<string, Array<{ user_id: string; delivered_at: string | null; read_at: string | null }>>();
  for (const r of receiptsRes.results || []) {
    const arr = receiptByMsg.get(r.message_id) || [];
    arr.push(r);
    receiptByMsg.set(r.message_id, arr);
  }

  const messages = (msgsRes.results || []).map((m) => {
    const msgId = String(m.id);
    const sender = memberMap.get(String(m.sender_id));
    const recs = receiptByMsg.get(msgId) || [];
    const deliveredBy = recs
      .filter((r) => r.delivered_at)
      .map((r) => {
        const mem = memberMap.get(r.user_id);
        return {
          user_id: r.user_id,
          name: String(mem?.name || 'Tim'),
          role: (mem?.role || 'worker') as UserRole,
          at: String(r.delivered_at),
        };
      });
    const readBy = recs
      .filter((r) => r.read_at)
      .map((r) => {
        const mem = memberMap.get(r.user_id);
        return {
          user_id: r.user_id,
          name: String(mem?.name || 'Tim'),
          role: (mem?.role || 'worker') as UserRole,
          at: String(r.read_at),
        };
      });
    const tickStatus: 'sent' | 'delivered' | 'read' =
      readBy.length > 0 ? 'read' : deliveredBy.length > 0 ? 'delivered' : 'sent';

    return {
      id: msgId,
      room_id: String(m.room_id),
      sender_id: String(m.sender_id),
      sender_name: String(m.sender_name),
      sender_role: m.sender_role as UserRole,
      sender_avatar: sender?.avatar_url ? String(sender.avatar_url) : null,
      body: String(m.body),
      reply_to_id: m.reply_to_id ? String(m.reply_to_id) : null,
      reply_preview: m.reply_preview ? String(m.reply_preview) : null,
      order_ref: m.order_ref ? String(m.order_ref) : null,
      created_at: String(m.created_at),
      delivered_by: deliveredBy,
      read_by: readBy,
      tick_status: tickStatus,
    };
  });

  return c.json({ room, members, messages, server_time: new Date().toISOString() });
});

app.post('/api/chat/messages', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const b = await c.req.json();
  const bodyText = String(b.body || '').trim();
  if (!bodyText) return c.json({ error: 'Pesan tidak boleh kosong.' }, 400);
  const roomId = String(b.room_id || 'general');
  const id = generateId('msg');
  const createdAt = new Date().toISOString();

  await c.env.DB.prepare(
    `INSERT INTO team_messages (id, room_id, sender_id, sender_name, sender_role, body, reply_to_id, reply_preview, order_ref, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      roomId,
      user.id,
      user.name,
      user.role,
      bodyText,
      b.reply_to_id ? String(b.reply_to_id) : null,
      b.reply_preview ? String(b.reply_preview) : null,
      b.order_ref ? String(b.order_ref) : null,
      createdAt
    )
    .run();

  await broadcastPush(
    c.env,
    {
      title: `Chat Tim · ${user.name.split(',')[0]}`,
      body: bodyText.slice(0, 120),
      url: '/?open=chat',
      tag: 'anara-team-chat',
    },
    { excludeUserId: user.id }
  );

  return c.json(
    {
      message: {
        id,
        room_id: roomId,
        sender_id: user.id,
        sender_name: user.name,
        sender_role: user.role,
        sender_avatar: null,
        body: bodyText,
        reply_to_id: b.reply_to_id || null,
        reply_preview: b.reply_preview || null,
        order_ref: b.order_ref || null,
        created_at: createdAt,
        delivered_by: [],
        read_by: [],
        tick_status: 'sent',
      },
    },
    201
  );
});

app.delete('/api/chat/messages/:id', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const id = c.req.param('id');
  const msg = await c.env.DB.prepare('SELECT sender_id FROM team_messages WHERE id = ?')
    .bind(id)
    .first<{ sender_id: string }>();
  if (!msg) return c.json({ error: 'Pesan tidak ditemukan.' }, 404);
  if (msg.sender_id !== user.id && user.role !== 'owner') {
    return c.json({ error: 'Hanya pengirim atau Pemilik yang dapat menghapus pesan.' }, 403);
  }
  await c.env.DB.prepare('DELETE FROM team_message_receipts WHERE message_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM team_messages WHERE id = ?').bind(id).run();
  return c.json({ ok: true, id });
});

// ============================================================
// 5. DASHBOARD SUMMARY & ORDERS
// ============================================================
app.get('/api/dashboard/summary', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const settings = await getSettingsMap(c.env.DB);
  const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const phaseRule = PHASE_RULES[activePhase];
  const allOrdersRes = await c.env.DB.prepare(
    'SELECT unit, status, final_amount, is_fully_paid, assignee_id FROM orders'
  ).all<Record<string, unknown>>();
  const allOrders = allOrdersRes.results || [];

  const visibleOrders = allOrders.filter((o) => {
    if (user.role === 'worker') return o.assignee_id === user.id;
    if (user.role === 'social_admin') return o.unit !== 'edukasi';
    return true;
  });

  const activeStatuses = ['masuk_brief', 'penawaran_kontrak', 'menunggu_dp', 'pengerjaan', 'revisi', 'menunggu_pelunasan', 'serah_terima'];
  const activeByUnit = {
    studio: visibleOrders.filter((o) => o.unit === 'studio' && activeStatuses.includes(String(o.status))).length,
    edukasi: visibleOrders.filter((o) => o.unit === 'edukasi' && activeStatuses.includes(String(o.status))).length,
    tech: visibleOrders.filter((o) => o.unit === 'tech' && activeStatuses.includes(String(o.status))).length,
  };

  let finance = null;
  if (user.role === 'owner' || user.role === 'partner') {
    const [splitsRes, ledgerRes] = await Promise.all([
      c.env.DB.prepare('SELECT * FROM finance_splits').all<Record<string, unknown>>(),
      c.env.DB.prepare('SELECT * FROM cash_ledger').all<Record<string, unknown>>(),
    ]);
    const splits = splitsRes.results || [];
    const ledger = ledgerRes.results || [];
    const totalRevenue = splits.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
    const totalOwnerProfit = splits.reduce((s, r) => s + Number(r.owner_profit_60 || 0), 0);
    const totalPartnerProfit = splits.reduce((s, r) => s + Number(r.partner_profit_40 || 0), 0);
    const cashBalance = ledger
      .filter((l) => l.bucket === 'kas')
      .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0);
    const emergencyFund = Math.min(
      5000000,
      ledger
        .filter((l) => l.bucket === 'darurat')
        .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0)
    );
    const targetMin = Number(settings.target_minimal_2027_monthly || 6500000);
    const targetOpt = Number(settings.target_optimal_2027_monthly || 14000000);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const curMonthIdx = new Date().getMonth();
    const monthlySeries = months.map((m, idx) => ({
      month: m,
      realisasi: idx === curMonthIdx ? totalRevenue : 0,
      minimal: targetMin,
      optimal: targetOpt,
    }));

    finance = {
      activePhase,
      monthlyRevenue: totalRevenue,
      cashBalance,
      emergencyFund,
      emergencyCap: 5000000,
      totalOwnerProfit,
      totalPartnerProfit,
      partnerHonorRole: phaseRule.partnerHonor,
      nextSettlementDate: nextPaydayLabel(),
      toolsThresholdMet: cashBalance >= 2000000,
      recruitmentThresholdMet: totalRevenue >= 12000000 && cashBalance >= 15000000,
      targetMinimalMonthly: targetMin,
      targetOptimalMonthly: targetOpt,
      monthlySeries,
    };
  }

  return c.json({
    user,
    activeByUnit,
    totalOrders: visibleOrders.length,
    completedOrders: visibleOrders.filter((o) => o.status === 'selesai').length,
    finance,
  });
});

app.get('/api/orders', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const res = await c.env.DB.prepare('SELECT * FROM orders ORDER BY created_at DESC').all<Record<string, unknown>>();
  const filtered = (res.results || []).filter((o) => {
    if (user.role === 'worker') return o.assignee_id === user.id;
    if (user.role === 'social_admin') return o.unit !== 'edukasi';
    return true;
  });

  const enriched = await Promise.all(
    filtered.map(async (o) => {
      const orderId = String(o.id);
      const [sopRes, invRes, payRes, filesRes, ctrRes] = await Promise.all([
        c.env.DB.prepare('SELECT * FROM sop_checks WHERE order_id = ? ORDER BY sort_order ASC').bind(orderId).all(),
        c.env.DB.prepare('SELECT * FROM invoices WHERE order_id = ? ORDER BY created_at ASC').bind(orderId).all(),
        c.env.DB.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
        c.env.DB.prepare('SELECT * FROM files WHERE order_id = ? ORDER BY created_at DESC').bind(orderId).all(),
        c.env.DB.prepare('SELECT id, contract_number, template_code, status, verify_code FROM contracts WHERE order_id = ?').bind(orderId).all(),
      ]);
      return {
        ...o,
        sop_checks: sopRes.results || [],
        invoices: invRes.results || [],
        payments: payRes.results || [],
        files: filesRes.results || [],
        contracts: ctrRes.results || [],
      };
    })
  );

  return c.json({ orders: enriched });
});

app.patch('/api/orders/:id', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const id = c.req.param('id');
  const b = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const updates: string[] = [];
  const params: unknown[] = [];
  const allowedFields = [
    'status',
    'client_name',
    'client_whatsapp',
    'client_email',
    'package_name',
    'brief',
    'deadline',
    'assignee_id',
    'assignee_name',
    'final_amount',
    'dp_scheme',
    'dp_amount',
    'remaining_amount',
    'referral_by',
    'revision_count',
    'max_revisions',
    'edu_track',
    'edu_campus',
    'edu_doc_type',
    'tech_domain',
  ];
  for (const field of allowedFields) {
    if (b[field] !== undefined) {
      updates.push(`${field} = ?`);
      params.push(b[field]);
    }
  }
  if (updates.length > 0) {
    updates.push("updated_at = datetime('now')");
    params.push(id);
    await c.env.DB.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).bind(...params).run();
  }
  if (b.status && b.status !== order.status) {
    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name)
       VALUES (?, ?, 'status_changed', ?, ?, ?)`
    )
      .bind(generateId('evt'), id, `Status diubah ke ${String(b.status)}`, b.note ? String(b.note) : null, user.name)
      .run();
  }
  await writeAudit(c.env.DB, user, 'UPDATE_ORDER', 'orders', id, `${user.name} memperbarui order ${String(order.order_number)}.`);
  const fresh = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  return c.json({ ok: true, order: fresh });
});

app.delete('/api/orders/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik & Keuangan yang dapat menghapus order.' }, 403);
  const id = c.req.param('id');
  const order = await c.env.DB.prepare('SELECT order_number FROM orders WHERE id = ?')
    .bind(id)
    .first<{ order_number: string }>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const fids = await c.env.DB.prepare('SELECT id FROM files WHERE order_id = ?').bind(id).all<{ id: string }>();
  for (const f of fids.results || []) {
    await c.env.DB.prepare('DELETE FROM file_blobs WHERE file_id = ?').bind(f.id).run();
  }
  await c.env.DB.prepare('DELETE FROM files WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM payments WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM invoices WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM sop_checks WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM order_events WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM contracts WHERE order_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();
  await writeAudit(c.env.DB, user, 'DELETE_ORDER', 'orders', id, `Menghapus permanen order ${order.order_number}.`);
  return c.json({ ok: true, deleted_order_number: order.order_number });
});

app.post('/api/orders/:id/negotiate', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const id = c.req.param('id');
  const { item_index, action, worker_offer, worker_note } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  let items: Array<Record<string, unknown>> = [];
  try {
    items = JSON.parse(String(order.items_json || '[]'));
  } catch {
    items = [];
  }
  const idx = Number(item_index ?? 0);
  if (!items[idx]) return c.json({ error: 'Item pesanan tidak ditemukan.' }, 404);

  if (action === 'approve') {
    const agreed = Number(items[idx].client_offer ?? items[idx].subtotal);
    items[idx].worker_offer = agreed;
    items[idx].agreed_price = agreed;
    items[idx].nego_status = 'approved';
    items[idx].nego_note = worker_note || null;
  } else {
    const counter = Math.max(0, Number(worker_offer || items[idx].subtotal));
    items[idx].worker_offer = counter;
    items[idx].nego_status = 'countered';
    items[idx].nego_note = worker_note || null;
  }

  const finalAmount = items
    .filter((i) => i.nego_status !== 'cancelled')
    .reduce((s, i) => s + Number(i.agreed_price ?? i.worker_offer ?? i.client_offer ?? i.subtotal ?? 0), 0);
  const dpScheme = (['50/50', '30/70', '100/0'].includes(String(order.dp_scheme)) ? String(order.dp_scheme) : '50/50') as
    | '50/50'
    | '30/70'
    | '100/0';
  const { dpAmount, remainingAmount } = calcDpAmounts(finalAmount, dpScheme);

  await c.env.DB.prepare(
    `UPDATE orders SET items_json = ?, final_amount = ?, dp_amount = ?, remaining_amount = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(JSON.stringify(items), finalAmount, dpAmount, remainingAmount, id)
    .run();

  const settings = await getSettingsMap(c.env.DB);
  let emailResult: { sent: boolean; provider?: string; error?: string | null } | undefined;
  if (order.client_email) {
    emailResult = await sendEmailNotification(
      settings,
      String(order.client_email),
      `Update Penawaran Harga · ${String(order.order_number)}`,
      `<p>Halo ${String(order.client_name)}, tim ANARA telah menanggapi negosiasi pesanan <strong>${String(
        order.order_number
      )}</strong>. Total terbaru: <strong>${formatIDR(finalAmount)}</strong>.</p>`
    );
  }

  return c.json({ ok: true, items, final_amount: finalAmount, emailResult });
});

app.post('/api/orders/:id/sop/:checkId/toggle', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const checkId = c.req.param('checkId');
  const row = await c.env.DB.prepare('SELECT is_done FROM sop_checks WHERE id = ?')
    .bind(checkId)
    .first<{ is_done: number }>();
  if (!row) return c.json({ error: 'Checklist tidak ditemukan.' }, 404);
  const next = row.is_done ? 0 : 1;
  await c.env.DB.prepare("UPDATE sop_checks SET is_done = ?, checked_by = ?, checked_at = datetime('now') WHERE id = ?")
    .bind(next, user.name, checkId)
    .run();
  return c.json({ ok: true, is_done: next });
});

app.post('/api/orders/:id/files', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const orderId = c.req.param('id');
  const { file_category, file_name, file_url, file_size_kb } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT unit FROM orders WHERE id = ?').bind(orderId).first<{ unit: string }>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);
  const fileId = generateId('fil');
  await c.env.DB.prepare(
    `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      fileId,
      orderId,
      String(file_category || 'draf'),
      String(file_name || 'Lampiran'),
      String(file_url || '#'),
      Number(file_size_kb || 0),
      order.unit === 'edukasi' ? 1 : 0,
      file_category === 'file_akhir' ? 1 : 0,
      user.name
    )
    .run();
  return c.json({ ok: true, file_id: fileId }, 201);
});

app.post('/api/orders/:id/files/upload', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const orderId = c.req.param('id');
  const { file_category, file_name, mime_type, data_base64, file_size_kb } = await c.req.json();
  if (!data_base64 || !file_name) return c.json({ error: 'Berkas wajib diisi.' }, 400);
  const order = await c.env.DB.prepare('SELECT unit FROM orders WHERE id = ?').bind(orderId).first<{ unit: string }>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);
  const fileId = generateId('fil');
  const fileUrl = `/api/files/${fileId}/download`;
  await c.env.DB.prepare(
    `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      fileId,
      orderId,
      String(file_category || 'draf'),
      String(file_name),
      fileUrl,
      Number(file_size_kb || 0),
      order.unit === 'edukasi' ? 1 : 0,
      file_category === 'file_akhir' ? 1 : 0,
      user.name
    )
    .run();
  await c.env.DB.prepare('INSERT INTO file_blobs (file_id, mime_type, data_base64) VALUES (?, ?, ?)')
    .bind(fileId, String(mime_type || 'application/octet-stream'), String(data_base64))
    .run();
  return c.json({ ok: true, file_id: fileId, file_url: fileUrl }, 201);
});

app.get('/api/files/:fileId/download', async (c) => {
  const fileId = c.req.param('fileId');
  const meta = await c.env.DB.prepare(
    `SELECT f.*, o.is_fully_paid FROM files f JOIN orders o ON o.id = f.order_id WHERE f.id = ?`
  )
    .bind(fileId)
    .first<Record<string, unknown>>();
  if (!meta) return c.json({ error: 'Berkas tidak ditemukan.' }, 404);
  const user = c.get('user');
  if (!user && Number(meta.requires_full_payment) === 1 && Number(meta.is_fully_paid) !== 1) {
    return c.json({ error: 'File akhir terkunci sampai pelunasan dikonfirmasi Manager Keuangan.' }, 403);
  }
  const blob = await c.env.DB.prepare('SELECT mime_type, data_base64 FROM file_blobs WHERE file_id = ?')
    .bind(fileId)
    .first<{ mime_type: string; data_base64: string }>();
  if (!blob) return c.json({ error: 'Konten berkas tidak tersedia.' }, 404);
  const bin = atob(blob.data_base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': blob.mime_type || 'application/octet-stream',
      'Content-Disposition': `inline; filename="${String(meta.file_name).replace(/"/g, '')}"`,
      'Cache-Control': 'private, max-age=300',
    },
  });
});

app.post('/api/orders/manual', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Mitra yang dapat menambah pesanan manual.' }, 403);
  const b = await c.req.json();
  if (!b.client_name || !b.client_whatsapp || !b.unit || !b.package_name || !b.brief || !b.deadline) {
    return c.json({ error: 'Unit, layanan, nama klien, WhatsApp, brief, dan tenggat wajib diisi.' }, 400);
  }
  const unit = String(b.unit) as UnitType;
  const assignee = getDefaultAssignee(unit);
  const year = new Date().getFullYear();
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM orders').first<{ c: number }>();
  const seq = String((countRow?.c || 0) + 1).padStart(3, '0');
  const orderNumber = `ANR-${year}-${seq}${generateVerifyCode().slice(0, 2)}`;
  const orderId = generateId('ord');
  const finalAmount = Math.max(0, Number(b.final_amount || 0));
  const dpScheme = (['50/50', '30/70', '100/0'].includes(String(b.dp_scheme)) ? String(b.dp_scheme) : '50/50') as
    | '50/50'
    | '30/70'
    | '100/0';
  const { dpAmount, remainingAmount } = calcDpAmounts(finalAmount, dpScheme);

  await c.env.DB.prepare(
    `INSERT INTO orders (
      id, order_number, client_name, client_whatsapp, unit, package_id, package_name,
      brief, deadline, edu_track, edu_campus, edu_doc_type, tech_domain,
      status, assignee_id, assignee_name, quoted_amount, final_amount, dp_scheme, dp_amount, remaining_amount,
      referral_by, revision_count, max_revisions, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 2, 0)`
  )
    .bind(
      orderId,
      orderNumber,
      String(b.client_name).trim(),
      String(b.client_whatsapp).trim(),
      unit,
      String(b.package_id || 'pkg-custom'),
      String(b.package_name).trim(),
      String(b.brief).trim(),
      String(b.deadline),
      unit === 'edukasi' ? b.edu_track || 'reguler' : null,
      unit === 'edukasi' ? b.edu_campus || null : null,
      unit === 'edukasi' ? b.edu_doc_type || null : null,
      unit === 'tech' ? b.tech_domain || null : null,
      b.status || 'menunggu_dp',
      assignee.id,
      assignee.name,
      finalAmount,
      finalAmount,
      dpScheme,
      dpAmount,
      remainingAmount,
      b.referral_by ? String(b.referral_by).trim() : null
    )
    .run();

  const checklist = getSopChecklistForUnit(unit);
  for (let i = 0; i < checklist.length; i++) {
    await c.env.DB.prepare(
      'INSERT INTO sop_checks (id, order_id, sop_code, label, is_done, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
      .bind(generateId('chk'), orderId, checklist[i].code, checklist[i].label, i === 0 ? 1 : 0, i + 1)
      .run();
  }

  const settings = await getSettingsMap(c.env.DB);
  const templateCode = unit === 'studio' ? '04' : unit === 'tech' ? '05' : '06';
  const prefix = unit === 'studio' ? 'PL-STU' : unit === 'tech' ? 'PL-TECH' : 'PL-EDU';
  const contractNumber = `${prefix}/${seq}/${year}`;
  const orderRecord = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  const doc = buildContractDocument({
    templateCode,
    contractNumber,
    bankAccount: `${settings.bank_name || 'QRIS Resmi ANARA'} — ${settings.bank_account_number || ''}`,
    activePhase: Number(settings.active_phase || 1),
    order: orderRecord,
  });
  const ctrId = generateId('ctr');
  await c.env.DB.prepare(
    `INSERT INTO contracts (id, order_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, ?)`
  )
    .bind(
      ctrId,
      orderId,
      templateCode,
      CONTRACT_TEMPLATES.find((t) => t.code === templateCode)?.name || 'Kontrak',
      contractNumber,
      doc.title,
      doc.body,
      JSON.stringify(doc.fields),
      await sha256Hex(`${contractNumber}|${doc.body}`),
      generateVerifyCode(),
      user.name
    )
    .run();

  const invType: 'dp' | 'full' = dpScheme === '100/0' ? 'full' : 'dp';
  const invNumber = `INV-${orderNumber}-${invType === 'full' ? 'FULL' : 'DP'}`;
  await c.env.DB.prepare(
    `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`
  )
    .bind(generateId('inv'), invNumber, orderId, invType, dpAmount, new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10))
    .run();

  await writeAudit(c.env.DB, user, 'CREATE_MANUAL_ORDER', 'orders', orderId, `Input pesanan manual ${orderNumber} (${b.client_name}).`);
  return c.json({ order: orderRecord, contract: { id: ctrId, contract_number: contractNumber }, invoice_number: invNumber }, 201);
});

app.post('/api/orders/:id/gdrive-folder', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const b = await c.req.json().catch(() => ({}));
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  if (order.gdrive_folder_url && !b.force) {
    return c.json({
      ok: true,
      reused: true,
      gdrive_folder_url: String(order.gdrive_folder_url),
      gdrive_folder_id: order.gdrive_folder_id ? String(order.gdrive_folder_id) : undefined,
      gdrive_folder_name: String(order.gdrive_folder_name || order.order_number),
      gdrive_status: (order.gdrive_status || 'manual') as 'auto_created' | 'manual' | 'root_fallback' | 'needs_setup',
    });
  }

  const settings = await getSettingsMap(c.env.DB);
  const folderName = `${String(order.order_number)} — ${String(order.client_name)} (${String(order.unit).toUpperCase()})`;
  const webhook = settings.gdrive_webhook_url || '';

  if (webhook) {
    try {
      const r = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folderName,
          rootFolderId: settings.gdrive_root_folder_id || '',
          orderNumber: order.order_number,
        }),
      });
      const data = (await r.json()) as { url?: string; folderId?: string; folderUrl?: string };
      const url = data.folderUrl || data.url || '';
      if (url) {
        await c.env.DB.prepare(
          "UPDATE orders SET gdrive_folder_url = ?, gdrive_folder_id = ?, gdrive_folder_name = ?, gdrive_status = 'auto_created' WHERE id = ?"
        )
          .bind(url, data.folderId || null, folderName, id)
          .run();
        return c.json({ ok: true, gdrive_folder_url: url, gdrive_folder_id: data.folderId, gdrive_folder_name: folderName, gdrive_status: 'auto_created' });
      }
    } catch (err) {
      if (settings.gdrive_root_folder_url) {
        return c.json({
          ok: true,
          gdrive_folder_url: settings.gdrive_root_folder_url,
          gdrive_folder_name: folderName,
          gdrive_status: 'root_fallback',
          errorDetail: String(err),
        });
      }
    }
  }

  return c.json({
    ok: true,
    gdrive_folder_url: settings.gdrive_root_folder_url || '',
    gdrive_folder_name: folderName,
    gdrive_status: settings.gdrive_root_folder_url ? 'root_fallback' : 'needs_setup',
  });
});

app.patch('/api/orders/:id/gdrive-folder', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const { gdrive_folder_url, gdrive_folder_name } = await c.req.json();
  if (!gdrive_folder_url) return c.json({ error: 'URL Google Drive wajib diisi.' }, 400);
  const match = String(gdrive_folder_url).match(/folders\/([a-zA-Z0-9_-]+)/);
  const folderId = match ? match[1] : null;
  const folderName = String(gdrive_folder_name || 'Folder Order ANARA');
  await c.env.DB.prepare(
    "UPDATE orders SET gdrive_folder_url = ?, gdrive_folder_id = ?, gdrive_folder_name = ?, gdrive_status = 'manual' WHERE id = ?"
  )
    .bind(String(gdrive_folder_url).trim(), folderId, folderName, id)
    .run();
  return c.json({
    ok: true,
    gdrive_folder_url: String(gdrive_folder_url).trim(),
    gdrive_folder_id: folderId,
    gdrive_folder_name: folderName,
    gdrive_status: 'manual',
  });
});

// ============================================================
// 6. PAYMENTS CONFIRMATION & AUTO-SPLIT FINANCE
// ============================================================
app.post('/api/payments/:orderId/confirm', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  if (user.role !== 'partner') {
    return c.json(
      { error: 'Sesuai aturan pemisahan kas ANARA, konfirmasi pembayaran hanya dapat dilakukan oleh Manager Keuangan.' },
      403
    );
  }
  const orderId = c.req.param('orderId');
  const { payment_type } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  if (payment_type === 'dp') {
    await c.env.DB.prepare("UPDATE orders SET is_dp_paid = 1, status = 'pengerjaan', updated_at = datetime('now') WHERE id = ?")
      .bind(orderId)
      .run();
    await c.env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ? AND invoice_type = 'dp'")
      .bind(orderId)
      .run();
    await c.env.DB.prepare("UPDATE payments SET status = 'confirmed', confirmed_by = ?, confirmed_at = datetime('now') WHERE order_id = ? AND status = 'pending'")
      .bind(user.name, orderId)
      .run();
    await writeAudit(c.env.DB, user, 'CONFIRM_DP', 'orders', orderId, `Konfirmasi DP ${String(order.order_number)}.`);
    return c.json({ ok: true });
  }

  // 'pelunasan' or 'full' -> auto-split finance
  const settings = await getSettingsMap(c.env.DB);
  const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const emgRow = await c.env.DB.prepare(
    "SELECT COALESCE(SUM(CASE WHEN entry_type='in' THEN amount ELSE -amount END), 0) as total FROM cash_ledger WHERE bucket = 'darurat'"
  ).first<{ total: number }>();
  const split = calculateFinanceSplit(
    Number(order.final_amount),
    activePhase,
    Boolean(order.referral_by && String(order.referral_by).trim().length > 0),
    Number(emgRow?.total || 0)
  );
  const monthKey = new Date().toISOString().slice(0, 7);

  const existing = await c.env.DB.prepare('SELECT id FROM finance_splits WHERE order_id = ?').bind(orderId).first();
  if (!existing) {
    await c.env.DB.prepare(
      `INSERT INTO finance_splits (
        id, order_id, order_number, unit, assignee_name, phase, gross_amount, referral_by, referral_amount,
        net_base, worker_pct, cash_pct, ops_pct, profit_pct, worker_amount, cash_amount, ops_amount,
        profit_amount, owner_profit_60, partner_profit_40, emergency_locked_20, month_key
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        generateId('spl'),
        orderId,
        String(order.order_number),
        String(order.unit),
        String(order.assignee_name),
        split.phase,
        split.grossAmount,
        order.referral_by || null,
        split.referralAmount,
        split.netBase,
        split.workerPct,
        split.cashPct,
        split.opsPct,
        split.profitPct,
        split.workerAmount,
        split.cashAmount,
        split.opsAmount,
        split.profitAmount,
        split.ownerProfit60,
        split.partnerProfit40,
        split.emergencyLocked20,
        monthKey
      )
      .run();

    const ledgerEntries: Array<[string, string, number]> = [
      ['jasa', `Jasa Pengerja ${String(order.order_number)}`, split.workerAmount],
      ['kas', `Kas Usaha ${String(order.order_number)}`, Math.max(0, split.cashAmount - split.emergencyLocked20)],
      ['operasional', `Operasional ${String(order.order_number)}`, split.opsAmount],
      ['laba', `Laba Bersih ${String(order.order_number)}`, split.profitAmount],
    ];
    if (split.emergencyLocked20 > 0) {
      ledgerEntries.push(['darurat', `Kunci Dana Darurat 20% ${String(order.order_number)}`, split.emergencyLocked20]);
    }
    if (split.referralAmount > 0) {
      ledgerEntries.push(['referral', `Referral 5% ${String(order.order_number)}`, split.referralAmount]);
    }
    for (const [bucket, desc, amount] of ledgerEntries) {
      if (amount > 0) {
        await c.env.DB.prepare(
          `INSERT INTO cash_ledger (id, entry_type, bucket, order_id, description, amount, recorded_by)
           VALUES (?, 'in', ?, ?, ?, ?, ?)`
        )
          .bind(generateId('led'), bucket, orderId, desc, amount, user.name)
          .run();
      }
    }
  }

  await c.env.DB.prepare(
    `UPDATE orders SET is_dp_paid = 1, is_fully_paid = 1, status = ?, updated_at = datetime('now') WHERE id = ?`
  )
    .bind(payment_type === 'full' && order.status === 'menunggu_dp' ? 'pengerjaan' : 'selesai', orderId)
    .run();
  await c.env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ?").bind(orderId).run();
  await c.env.DB.prepare("UPDATE payments SET status = 'confirmed', confirmed_by = ?, confirmed_at = datetime('now') WHERE order_id = ? AND status = 'pending'")
    .bind(user.name, orderId)
    .run();
  await writeAudit(c.env.DB, user, 'CONFIRM_FULL_PAYMENT', 'orders', orderId, `Konfirmasi pelunasan ${String(order.order_number)} & auto-split fase ${activePhase}.`);
  return c.json({ ok: true, split });
});

// ============================================================
// 7. CONTRACTS, FINANCE, EXPENSES & SETTLEMENTS
// ============================================================
app.get('/api/contracts', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const res = await c.env.DB.prepare('SELECT * FROM contracts ORDER BY created_at DESC').all<Record<string, unknown>>();
  const contracts = await Promise.all(
    (res.results || []).map(async (ctr) => {
      const sig = await c.env.DB.prepare(
        'SELECT signer_name, ip_address, signed_at, doc_hash FROM signatures WHERE contract_id = ? ORDER BY signed_at DESC LIMIT 1'
      )
        .bind(String(ctr.id))
        .first();
      return {
        ...ctr,
        fields: (() => {
          try {
            return JSON.parse(String(ctr.fields_json || '{}'));
          } catch {
            return {};
          }
        })(),
        signature: sig || null,
      };
    })
  );
  return c.json({ templates: CONTRACT_TEMPLATES, contracts });
});

app.post('/api/contracts/generate', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const { template_code, order_id, worker_id } = await c.req.json();
  const tpl = CONTRACT_TEMPLATES.find((t) => t.code === template_code);
  if (!tpl) return c.json({ error: 'Templat tidak ditemukan.' }, 404);
  const settings = await getSettingsMap(c.env.DB);
  const order = order_id ? await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order_id).first<Record<string, unknown>>() : null;
  const worker = worker_id ? await c.env.DB.prepare('SELECT * FROM workers WHERE id = ?').bind(worker_id).first<Record<string, unknown>>() : null;
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM contracts').first<{ c: number }>();
  const seq = String((countRow?.c || 0) + 1).padStart(3, '0');
  const year = new Date().getFullYear();
  const contractNumber = tpl.prefix ? `${tpl.prefix}/${seq}/${year}` : `SK-ANARA/v1.1/${year}`;
  const doc = buildContractDocument({
    templateCode: tpl.code,
    contractNumber,
    bankAccount: `${settings.bank_name || 'QRIS Resmi ANARA'} — ${settings.bank_account_number || ''}`,
    activePhase: Number(settings.active_phase || 1),
    order,
    worker,
  });
  const id = generateId('ctr');
  const verifyCode = generateVerifyCode();
  await c.env.DB.prepare(
    `INSERT INTO contracts (id, order_id, worker_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, ?)`
  )
    .bind(id, order_id || null, worker_id || null, tpl.code, tpl.name, contractNumber, doc.title, doc.body, JSON.stringify(doc.fields), await sha256Hex(`${contractNumber}|${doc.body}`), verifyCode, user.name)
    .run();
  return c.json({ ok: true, contract_id: id, contract_number: contractNumber, verify_code: verifyCode }, 201);
});

app.get('/api/finance', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik & Keuangan yang dapat mengakses data keuangan.' }, 403);
  const settings = await getSettingsMap(c.env.DB);
  const [splitsRes, ledgerRes, settRes, expRes, wrkRes] = await Promise.all([
    c.env.DB.prepare(
      `SELECT fs.*, o.client_name, o.package_name, o.dp_scheme
       FROM finance_splits fs LEFT JOIN orders o ON o.id = fs.order_id
       ORDER BY fs.created_at DESC`
    ).all(),
    c.env.DB.prepare('SELECT * FROM cash_ledger ORDER BY created_at DESC LIMIT 200').all(),
    c.env.DB.prepare('SELECT * FROM settlements ORDER BY month_key DESC').all(),
    c.env.DB.prepare('SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC').all(),
    c.env.DB.prepare('SELECT id, name, role_type, specialty_unit, honor_rate, status FROM workers ORDER BY created_at DESC').all(),
  ]);
  return c.json({
    activePhase: Number(settings.active_phase || 1) as 1 | 2 | 3,
    ownerName: 'M. Wilda Alfiansyah, A.Md.Kes.',
    partnerName: 'M. Fadilah Alkadri',
    emergencyCap: 5000000,
    workers: wrkRes.results || [],
    splits: splitsRes.results || [],
    ledger: ledgerRes.results || [],
    settlements: settRes.results || [],
    expenses: expRes.results || [],
  });
});

app.post('/api/finance/expenses', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const b = await c.req.json();
  const amount = Math.max(0, Number(b.amount || 0));
  if (!b.title || !b.recipient_name || amount <= 0) {
    return c.json({ error: 'Judul, penerima, dan nominal pengeluaran wajib diisi.' }, 400);
  }
  const bucketMap: Record<string, string> = {
    operasional: 'operasional',
    peralatan_tools: 'kas',
    dana_darurat: 'darurat',
    gaji_worker: 'jasa',
    gaji_admin: 'operasional',
    bagi_hasil_pemilik: 'laba',
    bagi_hasil_mitra: 'laba',
    komisi_referral: 'referral',
    lainnya: 'operasional',
  };
  const bucket = b.bucket || bucketMap[String(b.category)] || 'operasional';
  const id = generateId('exp');
  const ledgerId = generateId('led');
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM expenses').first<{ c: number }>();
  const expenseNumber = `EXP-${new Date().getFullYear()}-${String((countRow?.c || 0) + 1).padStart(3, '0')}`;
  const expenseDate = String(b.expense_date || new Date().toISOString().slice(0, 10));

  await c.env.DB.prepare(
    `INSERT INTO cash_ledger (id, entry_type, bucket, description, amount, recorded_by)
     VALUES (?, 'out', ?, ?, ?, ?)`
  )
    .bind(ledgerId, bucket, `${expenseNumber} · ${String(b.title)} (${String(b.recipient_name)})`, amount, user.name)
    .run();

  await c.env.DB.prepare(
    `INSERT INTO expenses (id, expense_number, expense_date, category, bucket, recipient_name, title, description, payment_method, reference_no, order_number, amount, recorded_by, recorded_role, ledger_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      expenseNumber,
      expenseDate,
      String(b.category || 'operasional'),
      bucket,
      String(b.recipient_name).trim(),
      String(b.title).trim(),
      b.description ? String(b.description).trim() : null,
      String(b.payment_method || 'Transfer / QRIS'),
      b.reference_no ? String(b.reference_no).trim() : null,
      b.order_number ? String(b.order_number).trim() : null,
      amount,
      user.name,
      user.role,
      ledgerId
    )
    .run();

  const saved = await c.env.DB.prepare('SELECT * FROM expenses WHERE id = ?').bind(id).first();
  await writeAudit(c.env.DB, user, 'CREATE_EXPENSE', 'expenses', id, `Catat pengeluaran ${expenseNumber} ${formatIDR(amount)} (${String(b.title)}).`);
  return c.json({ ok: true, expense: saved }, 201);
});

app.delete('/api/finance/expenses/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const exp = await c.env.DB.prepare('SELECT expense_number, ledger_id FROM expenses WHERE id = ?')
    .bind(id)
    .first<{ expense_number: string; ledger_id: string | null }>();
  if (!exp) return c.json({ error: 'Pengeluaran tidak ditemukan.' }, 404);
  if (exp.ledger_id) {
    await c.env.DB.prepare('DELETE FROM cash_ledger WHERE id = ?').bind(exp.ledger_id).run();
  }
  await c.env.DB.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();
  await writeAudit(c.env.DB, user, 'DELETE_EXPENSE', 'expenses', id, `Hapus pengeluaran ${exp.expense_number}.`);
  return c.json({ ok: true, deleted: exp.expense_number });
});

app.post('/api/finance/settlements', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const b = await c.req.json().catch(() => ({}));
  const monthKey = String(b.month_key || new Date().toISOString().slice(0, 7));
  const settings = await getSettingsMap(c.env.DB);
  const phase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const splits = await c.env.DB.prepare('SELECT * FROM finance_splits WHERE month_key = ?')
    .bind(monthKey)
    .all<Record<string, unknown>>();
  const rows = splits.results || [];
  const totalRev = rows.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
  const ownerTot = rows.reduce((s, r) => s + Number(r.owner_profit_60 || 0), 0);
  const partnerTot = rows.reduce((s, r) => s + Number(r.partner_profit_40 || 0), 0);
  const workerTot = rows.reduce((s, r) => s + Number(r.worker_amount || 0), 0);
  const emgTot = rows.reduce((s, r) => s + Number(r.emergency_locked_20 || 0), 0);
  const cashRow = await c.env.DB.prepare(
    "SELECT COALESCE(SUM(CASE WHEN entry_type='in' THEN amount ELSE -amount END), 0) as total FROM cash_ledger WHERE bucket = 'kas'"
  ).first<{ total: number }>();

  const id = generateId('set');
  await c.env.DB.prepare(
    `INSERT INTO settlements (id, month_key, phase, total_revenue, owner_profit_total, partner_profit_total, partner_honor_role, worker_fee_total, emergency_fund_total, cash_balance_snapshot, status, prepared_by, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)
     ON CONFLICT(month_key) DO UPDATE SET
       total_revenue = excluded.total_revenue,
       owner_profit_total = excluded.owner_profit_total,
       partner_profit_total = excluded.partner_profit_total,
       worker_fee_total = excluded.worker_fee_total,
       emergency_fund_total = excluded.emergency_fund_total,
       cash_balance_snapshot = excluded.cash_balance_snapshot,
       notes = excluded.notes`
  )
    .bind(id, monthKey, phase, totalRev, ownerTot, partnerTot, PHASE_RULES[phase].partnerHonor, workerTot, emgTot, Number(cashRow?.total || 0), user.name, b.notes || null)
    .run();
  return c.json({ ok: true, settlement_id: id }, 201);
});

app.post('/api/finance/settlements/:id/approve', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat menyetujui settlement.' }, 403);
  const id = c.req.param('id');
  await c.env.DB.prepare("UPDATE settlements SET status = 'approved', approved_by = ?, approved_at = datetime('now') WHERE id = ?")
    .bind(user.name, id)
    .run();
  return c.json({ ok: true });
});

// ============================================================
// 8. INVOICES, AUTOMATION, MEDIA CALENDAR, SETTINGS, PACKAGES & USERS
// ============================================================
app.get('/api/invoices', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const res = await c.env.DB.prepare(
    `SELECT i.*, o.order_number, o.client_name, o.client_whatsapp, o.package_name, o.unit, o.final_amount, o.dp_scheme
     FROM invoices i JOIN orders o ON o.id = i.order_id ORDER BY i.created_at DESC`
  ).all();
  const s = await getSettingsMap(c.env.DB);
  return c.json({
    invoices: res.results || [],
    bankInfo: {
      bankName: s.bank_name || 'QRIS Resmi ANARA (Anara studio)',
      bankAccountNumber: s.bank_account_number || 'NMID: ID1025433565310',
      bankAccountHolder: s.bank_account_holder || 'Anara studio',
    },
  });
});

app.post('/api/invoices', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const { order_id, invoice_type, amount, due_date } = await c.req.json();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order_id).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);
  const type = (['dp', 'pelunasan', 'full'].includes(invoice_type) ? invoice_type : 'full') as 'dp' | 'pelunasan' | 'full';
  const amt =
    amount !== undefined && Number(amount) > 0
      ? Number(amount)
      : type === 'dp'
      ? Number(order.dp_amount)
      : type === 'pelunasan'
      ? Number(order.remaining_amount)
      : Number(order.final_amount);
  const invId = generateId('inv');
  const invNum = `INV-${String(order.order_number)}-${type.toUpperCase()}-${generateVerifyCode().slice(0, 2)}`;
  await c.env.DB.prepare(
    `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`
  )
    .bind(invId, invNum, order_id, type, amt, due_date || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10))
    .run();
  return c.json({ ok: true, invoice_id: invId, invoice_number: invNum }, 201);
});

app.get('/api/automation', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const [rules, ntfs] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM automation_rules ORDER BY event_key ASC').all(),
    c.env.DB.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 60').all(),
  ]);
  return c.json({ rules: rules.results || [], notifications: ntfs.results || [] });
});

app.patch('/api/automation/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const { is_enabled, wa_template } = await c.req.json();
  if (is_enabled !== undefined) {
    await c.env.DB.prepare("UPDATE automation_rules SET is_enabled = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(is_enabled ? 1 : 0, id)
      .run();
  }
  if (wa_template !== undefined) {
    await c.env.DB.prepare("UPDATE automation_rules SET wa_template = ?, updated_at = datetime('now') WHERE id = ?")
      .bind(String(wa_template), id)
      .run();
  }
  return c.json({ ok: true });
});

app.post('/api/automation/run-check', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const summary = await runScheduledAutomations(c.env.DB);
  return c.json({ ok: true, summary });
});

app.get('/api/media-calendar', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const res = await c.env.DB.prepare('SELECT * FROM media_calendar ORDER BY scheduled_date DESC').all();
  return c.json({ items: res.results || [] });
});

app.post('/api/media-calendar', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const b = await c.req.json();
  const id = generateId('med');
  await c.env.DB.prepare(
    `INSERT INTO media_calendar (id, unit, title, caption, scheduled_date, platform, client_consent_verified, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, 1, 'planned', ?)`
  )
    .bind(id, b.unit === 'tech' || b.unit === 'brand' ? b.unit : 'studio', String(b.title), String(b.caption || ''), String(b.scheduled_date), String(b.platform || 'Instagram'), user.name)
    .run();
  return c.json({ ok: true, id }, 201);
});

app.get('/api/settings', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const [settings, pkgs, wrks] = await Promise.all([
    getSettingsMap(c.env.DB),
    c.env.DB.prepare('SELECT * FROM packages ORDER BY sort_order ASC, created_at ASC').all(),
    c.env.DB.prepare('SELECT * FROM workers ORDER BY created_at DESC').all(),
  ]);
  return c.json({
    settings,
    packages: (pkgs.results || []).map((p: Record<string, unknown>) => ({
      ...p,
      deliverables: (() => {
        try {
          return JSON.parse(String(p.deliverables_json || '[]'));
        } catch {
          return [];
        }
      })(),
    })),
    workers: wrks.results || [],
  });
});

app.patch('/api/settings', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const payload = await c.req.json();
  for (const [k, v] of Object.entries(payload)) {
    await c.env.DB.prepare(
      "INSERT INTO app_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = datetime('now')"
    )
      .bind(k, String(v ?? ''), user.name)
      .run();
  }
  await writeAudit(c.env.DB, user, 'UPDATE_SETTINGS', 'app_settings', null, `${user.name} memperbarui pengaturan aplikasi.`);
  return c.json({ ok: true });
});

app.post('/api/settings/test-email', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const { to } = await c.req.json();
  const settings = await getSettingsMap(c.env.DB);
  const res = await sendEmailNotification(
    settings,
    String(to || ''),
    'ANARA — Tes Pengiriman Email Berhasil!',
    `<p>Halo! Konfigurasi email <strong>${settings.email_provider}</strong> pada aplikasi ANARA berhasil berfungsi.</p>`
  );
  if (!res.sent) return c.json({ error: res.error || 'Provider email belum dikonfigurasi.' }, 400);
  return c.json({ ok: true, message: `Email tes berhasil dikirim ke ${to} via ${res.provider}.` });
});

app.post('/api/owner/reset-test-data', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat mereset data uji coba.' }, 403);
  const { confirm_text, include_expenses } = await c.req.json();
  if (String(confirm_text || '').trim().toUpperCase() !== 'HAPUS') {
    return c.json({ error: 'Ketik HAPUS untuk mengonfirmasi reset data uji coba.' }, 400);
  }
  await c.env.DB.prepare('DELETE FROM signatures').run();
  await c.env.DB.prepare('DELETE FROM contracts').run();
  await c.env.DB.prepare('DELETE FROM payments').run();
  await c.env.DB.prepare('DELETE FROM invoices').run();
  await c.env.DB.prepare('DELETE FROM finance_splits').run();
  await c.env.DB.prepare('DELETE FROM cash_ledger').run();
  await c.env.DB.prepare('DELETE FROM settlements').run();
  await c.env.DB.prepare('DELETE FROM file_blobs').run();
  await c.env.DB.prepare('DELETE FROM files').run();
  await c.env.DB.prepare('DELETE FROM sop_checks').run();
  await c.env.DB.prepare('DELETE FROM order_events').run();
  await c.env.DB.prepare('DELETE FROM orders').run();
  if (include_expenses) {
    await c.env.DB.prepare('DELETE FROM expenses').run();
  }
  await writeAudit(c.env.DB, user, 'RESET_TEST_DATA', 'orders', null, 'Pemilik mereset data uji coba transaksi.');
  return c.json({ ok: true, message: 'Data transaksi uji coba berhasil dibersihkan.' });
});

app.get('/api/packages', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const res = await c.env.DB.prepare('SELECT * FROM packages ORDER BY sort_order ASC, created_at ASC').all();
  return c.json({
    packages: (res.results || []).map((p: Record<string, unknown>) => ({
      ...p,
      deliverables: (() => {
        try {
          return JSON.parse(String(p.deliverables_json || '[]'));
        } catch {
          return [];
        }
      })(),
    })),
  });
});

app.post('/api/packages', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const b = await c.req.json();
  const id = generateId('pkg');
  const slug = String(b.name || 'paket')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') + '-' + generateVerifyCode().slice(0, 3);
  await c.env.DB.prepare(
    `INSERT INTO packages (id, unit, name, slug, tagline, description, price_type, price_min, price_max, dp_scheme, est_days, revisions_included, deliverables_json, is_featured, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      id,
      String(b.unit || 'studio'),
      String(b.name || '').trim(),
      slug,
      String(b.tagline || '').trim(),
      String(b.description || '').trim(),
      b.price_type === 'range' ? 'range' : 'fixed',
      Number(b.price_min || 0),
      Number(b.price_max || b.price_min || 0),
      ['50/50', '30/70', '100/0'].includes(b.dp_scheme) ? b.dp_scheme : '50/50',
      Number(b.est_days || 7),
      Number(b.revisions_included || 2),
      JSON.stringify(Array.isArray(b.deliverables) ? b.deliverables : []),
      b.is_featured ? 1 : 0,
      b.is_active === false ? 0 : 1,
      Number(b.sort_order || 99)
    )
    .run();
  return c.json({ ok: true, id }, 201);
});

app.patch('/api/packages/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const b = await c.req.json();
  const fields: string[] = [];
  const vals: unknown[] = [];
  for (const key of ['unit', 'name', 'tagline', 'description', 'price_type', 'price_min', 'price_max', 'dp_scheme', 'est_days', 'revisions_included', 'is_featured', 'is_active', 'sort_order']) {
    if (b[key] !== undefined) {
      fields.push(`${key} = ?`);
      vals.push(typeof b[key] === 'boolean' ? (b[key] ? 1 : 0) : b[key]);
    }
  }
  if (Array.isArray(b.deliverables)) {
    fields.push('deliverables_json = ?');
    vals.push(JSON.stringify(b.deliverables));
  }
  if (fields.length > 0) {
    vals.push(id);
    await c.env.DB.prepare(`UPDATE packages SET ${fields.join(', ')} WHERE id = ?`).bind(...vals).run();
  }
  return c.json({ ok: true });
});

app.delete('/api/packages/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  await c.env.DB.prepare('DELETE FROM packages WHERE id = ?').bind(c.req.param('id')).run();
  return c.json({ ok: true });
});

app.get('/api/users', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat mengelola akun pengguna.' }, 403);
  const res = await c.env.DB.prepare(
    'SELECT id, username, name, role, title, unit, whatsapp, email, is_active, failed_attempts, locked_until, created_at FROM profiles ORDER BY created_at ASC'
  ).all();
  return c.json({ users: res.results || [] });
});

app.post('/api/users', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat membuat akun baru.' }, 403);
  const b = await c.req.json();
  if (!b.name || !b.username || !b.password || String(b.password).length < 6) {
    return c.json({ error: 'Nama, username, dan kata sandi (min. 6 karakter) wajib diisi.' }, 400);
  }
  const id = generateId('usr');
  const pwHash = await hashPassword(String(b.password));
  await c.env.DB.prepare(
    `INSERT INTO profiles (id, username, name, role, title, unit, whatsapp, email, pin_hash, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  )
    .bind(
      id,
      String(b.username).trim().toLowerCase(),
      String(b.name).trim(),
      String(b.role || 'worker'),
      String(b.title || 'Tim ANARA').trim(),
      String(b.unit || 'studio'),
      String(b.whatsapp || '').trim(),
      b.email ? String(b.email).trim().toLowerCase() : null,
      pwHash
    )
    .run();

  if (b.role === 'worker' || b.role === 'social_admin') {
    await c.env.DB.prepare(
      `INSERT INTO workers (id, profile_id, name, role_type, specialty_unit, whatsapp, honor_rate, start_date, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`
    )
      .bind(generateId('wrk'), id, String(b.name).trim(), b.role, String(b.unit || 'studio'), String(b.whatsapp || ''), Number(b.honor_rate || 350000), new Date().toISOString().slice(0, 10))
      .run();
  }
  await writeAudit(c.env.DB, user, 'CREATE_USER', 'profiles', id, `Membuat akun tim baru: ${String(b.name)} (${String(b.role)}).`);
  return c.json({ ok: true, id }, 201);
});

app.post('/api/users/:id/reset-password', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat mereset kata sandi.' }, 403);
  const id = c.req.param('id');
  const { new_password } = await c.req.json();
  if (!new_password || String(new_password).length < 6) {
    return c.json({ error: 'Kata sandi baru minimal 6 karakter.' }, 400);
  }
  const hash = await hashPassword(String(new_password));
  await c.env.DB.prepare('UPDATE profiles SET pin_hash = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?')
    .bind(hash, id)
    .run();
  return c.json({ ok: true });
});

app.patch('/api/users/:id/status', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const id = c.req.param('id');
  const { is_active } = await c.req.json();
  await c.env.DB.prepare('UPDATE profiles SET is_active = ? WHERE id = ?').bind(is_active ? 1 : 0, id).run();
  return c.json({ ok: true });
});

app.post('/api/workers', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const b = await c.req.json();
  const id = generateId('wrk');
  await c.env.DB.prepare(
    `INSERT INTO workers (id, name, role_type, specialty_unit, whatsapp, honor_rate, start_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
  )
    .bind(id, String(b.name), b.role_type === 'social_admin' ? 'social_admin' : 'worker', String(b.specialty_unit || 'studio'), String(b.whatsapp || ''), Number(b.honor_rate || 0), b.start_date || new Date().toISOString().slice(0, 10))
    .run();
  return c.json({ ok: true, id }, 201);
});

app.get('/api/audit', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);
  const res = await c.env.DB.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 120').all();
  return c.json({ logs: res.results || [] });
});

// ============================================================
// 9. WEB PUSH SUBSCRIPTIONS
// ============================================================
app.get('/api/push/public-key', (c) => {
  const pub = c.env.VAPID_PUBLIC_KEY || '';
  return c.json({ publicKey: pub, enabled: Boolean(pub && c.env.VAPID_PRIVATE_JWK) });
});

app.get('/api/push/status', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const total = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1').first<{ c: number }>();
  const mine = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1 AND profile_id = ?')
    .bind(user.id)
    .first<{ c: number }>();
  return c.json({ subscriptionsCount: Number(total?.c || 0), myDevices: Number(mine?.c || 0) });
});

app.post('/api/push/subscribe', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const { endpoint, keys, device_info } = await c.req.json();
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return c.json({ error: 'Subscription tidak valid.' }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO push_subscriptions (id, profile_id, user_name, user_role, endpoint, p256dh, auth, device_info, is_active, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'))
     ON CONFLICT(endpoint) DO UPDATE SET
       profile_id = excluded.profile_id,
       user_name = excluded.user_name,
       user_role = excluded.user_role,
       p256dh = excluded.p256dh,
       auth = excluded.auth,
       device_info = excluded.device_info,
       is_active = 1,
       updated_at = datetime('now')`
  )
    .bind(generateId('psh'), user.id, user.name, user.role, endpoint, keys.p256dh, keys.auth, device_info || null)
    .run();
  const mine = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1 AND profile_id = ?')
    .bind(user.id)
    .first<{ c: number }>();
  return c.json({ ok: true, activeDevices: Number(mine?.c || 1) });
});

app.post('/api/push/test', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);
  const result = await broadcastPush(
    c.env,
    {
      title: 'ANARA — Tes Notifikasi HP Berhasil!',
      body: `Halo ${user.name.split(',')[0]}, notifikasi ANARA aktif dan akan berbunyi meski HP ditutup.`,
      url: '/',
      tag: 'anara-test',
    },
    { roles: [user.role] }
  );
  return c.json({
    ok: result.sent > 0,
    ...result,
    message:
      result.sent > 0
        ? `Notifikasi tes terkirim ke ${result.sent} perangkat HP!`
        : 'Belum ada perangkat aktif. Ketuk "Aktifkan di HP Ini" terlebih dahulu.',
  });
});

// ============================================================
// 10. SCHEDULED AUTOMATIONS (Cron) & STATIC ASSETS (No-Store HTML/SW)
// ============================================================
async function runScheduledAutomations(db: D1Database): Promise<string> {
  const pendingDp = await db
    .prepare("SELECT id, order_number, client_name, client_whatsapp, dp_amount FROM orders WHERE status = 'menunggu_dp'")
    .all<Record<string, unknown>>();
  let reminderCount = 0;
  for (const o of pendingDp.results || []) {
    await queueAutomationNotification(db, 'dp_reminder', String(o.id), String(o.client_whatsapp), {
      client_name: String(o.client_name),
      order_number: String(o.order_number),
      dp_amount: formatIDR(Number(o.dp_amount)),
    });
    reminderCount++;
  }
  await db
    .prepare("INSERT OR REPLACE INTO app_settings (key, value, updated_by, updated_at) VALUES ('last_backup_at', ?, 'Cloudflare Cron', datetime('now'))")
    .bind(new Date().toISOString())
    .run();
  return `${reminderCount} pengingat DP diperiksa & stempel cadangan diperbarui.`;
}

app.all('*', async (c) => {
  const url = new URL(c.req.url);
  if (c.env.ASSETS) {
    const res = await c.env.ASSETS.fetch(c.req.raw);
    const isFreshShell =
      url.pathname === '/' ||
      url.pathname === '/index.html' ||
      url.pathname === '/sw.js' ||
      url.pathname === '/manifest.webmanifest' ||
      (res.headers.get('Content-Type') || '').includes('text/html');
    if (isFreshShell) {
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      headers.set('Pragma', 'no-cache');
      headers.set('Expires', '0');
      return new Response(res.body, { status: res.status, headers });
    }
    return res;
  }
  return c.text('Not Found', 404);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runScheduledAutomations(env.DB));
  },
};
