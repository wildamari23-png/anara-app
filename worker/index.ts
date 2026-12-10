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
}

type Variables = {
  user: AuthUser | null;
};

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

app.use('/api/*', cors());

// ------------------------------------------------------------
// Session Token Helper (HMAC-SHA256 stateless token)
// ------------------------------------------------------------
async function signToken(payload: AuthUser, secret: string): Promise<string> {
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify({ ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 }))));
  const sig = await sha256Hex(`${encoded}.${secret}`);
  return `${encoded}.${sig}`;
}

async function verifyToken(token: string, secret: string): Promise<AuthUser | null> {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expected = await sha256Hex(`${encoded}.${secret}`);
    if (sig !== expected) return null;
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
    const user = await verifyToken(token, secret);
    c.set('user', user);
  } else {
    c.set('user', null);
  }
  await next();
});

async function writeAudit(
  db: D1Database,
  actor: { id: string; name: string; role: string },
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  metadata?: unknown
) {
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
}

async function getSettingsMap(db: D1Database): Promise<Record<string, string>> {
  const res = await db.prepare('SELECT key, value FROM app_settings').all<{ key: string; value: string }>();
  const map: Record<string, string> = {};
  for (const row of res.results || []) {
    map[row.key] = row.value;
  }
  return map;
}

async function queueAutomationNotification(
  db: D1Database,
  ruleKey: string,
  orderId: string | null,
  recipient: string,
  vars: Record<string, string>
) {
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
}

async function broadcastPushToInternal(
  env: Env,
  payload: { title: string; body: string; url?: string; tag?: string; orderNumber?: string }
): Promise<{ sent: number; failed: number }> {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_JWK) {
    return { sent: 0, failed: 0 };
  }
  const subs = await env.DB.prepare(
    "SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE is_active = 1 AND user_role IN ('owner', 'partner')"
  ).all<{ id: string; endpoint: string; p256dh: string; auth: string }>();

  let sent = 0;
  let failed = 0;
  for (const s of subs.results || []) {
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
  const settings = await getSettingsMap(c.env.DB);
  const statsOrders = await c.env.DB.prepare("SELECT COUNT(*) as c FROM orders WHERE status != 'dibatalkan'").first<{ c: number }>();

  return c.json({
    packages: (pkgs.results || []).map((p: Record<string, unknown>) => ({
      ...p,
      deliverables: JSON.parse(String(p.deliverables_json || '[]')),
    })),
    publicInfo: {
      officialWhatsapp: settings.official_whatsapp || '0858-1169-9699',
      officialWaUrl: settings.official_wa_url || 'https://wa.me/6285811699699',
      officeAddress: settings.office_address || 'Jl. AIPDA KS. Tubun (depan Gereja Immanuel), Sintang, Kalimantan Barat',
      bankName: settings.bank_name || 'Belum ditetapkan',
      bankAccountNumber: settings.bank_account_number || '[BELUM DIISI]',
      bankAccountHolder: settings.bank_account_holder || 'ANARA (Rekening Usaha)',
      totalHandledOrders: statsOrders?.c ?? 0,
    },
  });
});

// ============================================================
// 2. PUBLIC ORDER CREATION & CLIENT TRACKING
// ============================================================
app.post('/api/public/orders', async (c) => {
  const body = await c.req.json();
  const {
    client_name,
    client_whatsapp,
    client_email,
    package_id,
    brief,
    deadline,
    edu_track,
    edu_campus,
    edu_doc_type,
    tech_domain,
    include_source_code,
    referral_by,
  } = body;

  if (!client_name || !client_whatsapp || !package_id || !brief || !deadline) {
    return c.json({ error: 'Nama, WhatsApp, paket, brief, dan tenggat wajib diisi.' }, 400);
  }

  const pkg = await c.env.DB.prepare('SELECT * FROM packages WHERE id = ? AND is_active = 1')
    .bind(package_id)
    .first<Record<string, unknown>>();
  if (!pkg) {
    return c.json({ error: 'Paket tidak ditemukan.' }, 404);
  }

  const unit = String(pkg.unit) as UnitType;
  const assignee = getDefaultAssignee(unit);
  const year = new Date().getFullYear();
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM orders').first<{ c: number }>();
  const seq = String((countRow?.c || 0) + 1).padStart(3, '0');
  const orderNumber = `ANR-${year}-${seq}`;
  const orderId = generateId('ord');

  const quotedAmount = Number(pkg.price_min);
  const dpScheme = String(pkg.dp_scheme || '50/50') as '50/50' | '30/70';
  const dpRatio = dpScheme === '30/70' ? 0.3 : 0.5;
  const dpAmount = Math.round(quotedAmount * dpRatio);
  const remainingAmount = quotedAmount - dpAmount;

  await c.env.DB.prepare(
    `INSERT INTO orders (
      id, order_number, client_name, client_whatsapp, client_email, unit, package_id, package_name,
      brief, deadline, edu_track, edu_campus, edu_doc_type, tech_domain, include_source_code,
      status, assignee_id, assignee_name, quoted_amount, final_amount, dp_scheme, dp_amount, remaining_amount,
      referral_by, revision_count, max_revisions, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'penawaran_kontrak', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 0)`
  )
    .bind(
      orderId,
      orderNumber,
      String(client_name).trim(),
      String(client_whatsapp).trim(),
      client_email ? String(client_email).trim() : null,
      unit,
      pkg.id,
      pkg.name,
      String(brief).trim(),
      String(deadline),
      unit === 'edukasi' ? edu_track || 'reguler' : null,
      unit === 'edukasi' ? edu_campus || null : null,
      unit === 'edukasi' ? edu_doc_type || null : null,
      unit === 'tech' ? tech_domain || null : null,
      unit === 'tech' && include_source_code ? 1 : 0,
      assignee.id,
      assignee.name,
      quotedAmount,
      quotedAmount,
      dpScheme,
      dpAmount,
      remainingAmount,
      referral_by ? String(referral_by).trim() : null,
      Number(pkg.revisions_included || 2)
    )
    .run();

  // Attach SOP checklist (SOP-001 through SOP-008 + unit SOP 003/004/005)
  const checklist = getSopChecklistForUnit(unit);
  for (let i = 0; i < checklist.length; i++) {
    await c.env.DB.prepare(
      `INSERT INTO sop_checks (id, order_id, sop_code, label, is_done, sort_order) VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(generateId('chk'), orderId, checklist[i].code, checklist[i].label, i === 0 ? 1 : 0, i + 1)
      .run();
  }

  // Record initial event
  await c.env.DB.prepare(
    `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'created', ?, ?, ?)`
  )
    .bind(
      generateId('evt'),
      orderId,
      'Pesanan & Brief Diterima (SOP-001)',
      `Order ${orderNumber} masuk untuk unit ANARA ${unit.toUpperCase()}. Penanggung jawab otomatis: ${assignee.name}.`,
      String(client_name).trim()
    )
    .run();

  // Auto-generate official unit contract draft (04 Studio / 05 Tech / 06 Edukasi)
  const settings = await getSettingsMap(c.env.DB);
  const templateCode = unit === 'studio' ? '04' : unit === 'tech' ? '05' : '06';
  const prefix = unit === 'studio' ? 'PL-STU' : unit === 'tech' ? 'PL-TECH' : 'PL-EDU';
  const contractNumber = `${prefix}/${seq}/${year}`;
  const orderRecord = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();

  const doc = buildContractDocument({
    templateCode,
    contractNumber,
    bankAccount: `${settings.bank_name || 'Rekening Usaha'} — ${settings.bank_account_number || '[BELUM DIISI]'}`,
    activePhase: Number(settings.active_phase || 1),
    order: orderRecord,
  });

  const contractId = generateId('ctr');
  const verifyCode = generateVerifyCode();
  const docHash = await sha256Hex(`${contractNumber}|${doc.body}`);

  await c.env.DB.prepare(
    `INSERT INTO contracts (id, order_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, 'Sistem ANARA')`
  )
    .bind(
      contractId,
      orderId,
      templateCode,
      CONTRACT_TEMPLATES.find((t) => t.code === templateCode)?.name || 'Kontrak Klien',
      contractNumber,
      doc.title,
      doc.body,
      JSON.stringify(doc.fields),
      docHash,
      verifyCode
    )
    .run();

  // Queue automation notification
  await queueAutomationNotification(c.env.DB, 'order_created', orderId, String(client_whatsapp).trim(), {
    client_name: String(client_name).trim(),
    package_name: String(pkg.name),
    order_number: orderNumber,
  });

  await writeAudit(
    c.env.DB,
    { id: 'public-client', name: String(client_name).trim(), role: 'client' },
    'CREATE_ORDER',
    'orders',
    orderId,
    `Pesanan baru ${orderNumber} (${pkg.name}) dibuat dengan kontrak otomatis ${contractNumber}.`
  );

  // Send background Push Notification to Owner & Partner mobile devices
  const pushPromise = broadcastPushToInternal(c.env, {
    title: `Order Baru ANARA: ${orderNumber}`,
    body: `${String(client_name).trim()} memesan ${String(pkg.name)} (${formatIDR(quotedAmount)}). Ketuk untuk cek brief & kontrak.`,
    url: '/',
    tag: `order-${orderNumber}`,
    orderNumber,
  });
  try {
    c.executionCtx.waitUntil(pushPromise);
  } catch {
    await pushPromise;
  }

  return c.json(
    {
      order: orderRecord,
      contract: { id: contractId, contract_number: contractNumber, verify_code: verifyCode },
    },
    201
  );
});

app.get('/api/public/orders/:orderNumber', async (c) => {
  const orderNumber = c.req.param('orderNumber').trim().toUpperCase();
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
    .bind(orderNumber)
    .first<Record<string, unknown>>();
  if (!order) {
    return c.json({ error: `Pesanan ${orderNumber} tidak ditemukan. Periksa kembali nomor order Anda.` }, 404);
  }

  const events = await c.env.DB.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY created_at DESC')
    .bind(order.id)
    .all();
  const checks = await c.env.DB.prepare('SELECT * FROM sop_checks WHERE order_id = ? ORDER BY sort_order ASC')
    .bind(order.id)
    .all();
  const contracts = await c.env.DB.prepare('SELECT * FROM contracts WHERE order_id = ? ORDER BY created_at DESC')
    .bind(order.id)
    .all();
  const contractIds = (contracts.results || []).map((ct: Record<string, unknown>) => String(ct.id));
  const signatures: Record<string, unknown>[] = [];
  for (const cid of contractIds) {
    const sig = await c.env.DB.prepare('SELECT * FROM signatures WHERE contract_id = ?').bind(cid).first<Record<string, unknown>>();
    if (sig) signatures.push(sig);
  }
  const invoices = await c.env.DB.prepare('SELECT * FROM invoices WHERE order_id = ? ORDER BY created_at ASC')
    .bind(order.id)
    .all();
  const payments = await c.env.DB.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC')
    .bind(order.id)
    .all();
  const filesRaw = await c.env.DB.prepare('SELECT * FROM files WHERE order_id = ? ORDER BY created_at DESC')
    .bind(order.id)
    .all();

  const isFullyPaid = Number(order.is_fully_paid) === 1;
  // Security rule (Bagian 10): File akhir klien hanya dapat diunduh setelah pelunasan tercatat!
  const files = (filesRaw.results || []).map((f: Record<string, unknown>) => {
    const locked = Number(f.requires_full_payment) === 1 && !isFullyPaid;
    return {
      ...f,
      is_locked: locked,
      file_url: locked ? null : f.file_url,
    };
  });

  const settings = await getSettingsMap(c.env.DB);

  return c.json({
    order,
    events: events.results || [],
    sop_checks: checks.results || [],
    contracts: contracts.results || [],
    signatures,
    invoices: invoices.results || [],
    payments: payments.results || [],
    files,
    paymentInfo: {
      bankName: settings.bank_name || 'Rekening Usaha ANARA',
      bankAccountNumber: settings.bank_account_number || '[BELUM DIISI]',
      bankAccountHolder: settings.bank_account_holder || 'ANARA',
      officialWhatsapp: settings.official_whatsapp || '0858-1169-9699',
      officialWaUrl: settings.official_wa_url || 'https://wa.me/6285811699699',
    },
  });
});

// Digital Contract Signature (Bagian 5: Nama terang + kode konfirmasi WA + jejak IP & waktu & doc_hash)
app.post('/api/public/contracts/:contractId/sign', async (c) => {
  const contractId = c.req.param('contractId');
  const { signer_name, verify_code } = await c.req.json();

  if (!signer_name || !verify_code) {
    return c.json({ error: 'Nama terang dan kode konfirmasi WhatsApp wajib diisi.' }, 400);
  }

  const contract = await c.env.DB.prepare('SELECT * FROM contracts WHERE id = ?')
    .bind(contractId)
    .first<Record<string, unknown>>();
  if (!contract) return c.json({ error: 'Kontrak tidak ditemukan.' }, 404);
  if (contract.status === 'signed') return c.json({ error: 'Kontrak sudah disetujui sebelumnya.' }, 409);

  if (String(verify_code).trim() !== String(contract.verify_code).trim()) {
    return c.json({ error: 'Kode verifikasi tidak cocok. Gunakan kode konfirmasi yang dikirim via WhatsApp.' }, 400);
  }

  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || '127.0.0.1';
  const ua = c.req.header('User-Agent') || 'ANARA Web Client';

  const sigId = generateId('sig');
  await c.env.DB.prepare(
    `INSERT INTO signatures (id, contract_id, signer_name, verify_code_used, doc_hash, version, ip_address, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(sigId, contractId, String(signer_name).trim(), String(verify_code).trim(), contract.doc_hash, contract.version, ip, ua)
    .run();

  await c.env.DB.prepare("UPDATE contracts SET status = 'signed' WHERE id = ?").bind(contractId).run();

  // If tied to an order, auto-create DP invoice & move order status to menunggu_dp (SOP-002)
  if (contract.order_id) {
    const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?')
      .bind(contract.order_id)
      .first<Record<string, unknown>>();
    if (order) {
      await c.env.DB.prepare("UPDATE orders SET status = 'menunggu_dp', updated_at = datetime('now') WHERE id = ?")
        .bind(order.id)
        .run();

      const existingDp = await c.env.DB.prepare(
        "SELECT id FROM invoices WHERE order_id = ? AND invoice_type = 'dp'"
      )
        .bind(order.id)
        .first();

      if (!existingDp) {
        const dueDate = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
        await c.env.DB.prepare(
          `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
           VALUES (?, ?, ?, 'dp', ?, ?, 'unpaid')`
        )
          .bind(generateId('inv'), `INV-${order.order_number}-DP`, order.id, order.dp_amount, dueDate)
          .run();
      }

      await c.env.DB.prepare(
        `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'contract_signed', ?, ?, ?)`
      )
        .bind(
          generateId('evt'),
          order.id,
          'Kontrak Disetujui Secara Digital',
          `Ditandatangani elektronik oleh ${signer_name} (IP: ${ip}). Tagihan DP ${formatIDR(Number(order.dp_amount))} terbit otomatis.`,
          String(signer_name).trim()
        )
        .run();

      await queueAutomationNotification(c.env.DB, 'contract_signed', String(order.id), String(order.client_whatsapp), {
        client_name: String(order.client_name),
        contract_number: String(contract.contract_number),
        order_number: String(order.order_number),
        dp_amount: formatIDR(Number(order.dp_amount)),
      });
    }
  }

  await writeAudit(
    c.env.DB,
    { id: 'client-sign', name: String(signer_name).trim(), role: 'client' },
    'SIGN_CONTRACT',
    'contracts',
    contractId,
    `Persetujuan digital kontrak ${contract.contract_number} oleh ${signer_name} (IP ${ip}).`
  );

  return c.json({ ok: true, signature_id: sigId, ip_address: ip });
});

app.post('/api/public/orders/:orderNumber/payment-proof', async (c) => {
  const orderNumber = c.req.param('orderNumber').trim().toUpperCase();
  const { invoice_id, payer_name, transfer_ref, proof_note, proof_file } = await c.req.json();

  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
    .bind(orderNumber)
    .first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const inv = await c.env.DB.prepare('SELECT * FROM invoices WHERE id = ? AND order_id = ?')
    .bind(invoice_id, order.id)
    .first<Record<string, unknown>>();
  if (!inv) return c.json({ error: 'Tagihan tidak ditemukan.' }, 404);

  const paymentId = generateId('pay');
  await c.env.DB.prepare(
    `INSERT INTO payments (id, invoice_id, order_id, payer_name, amount, transfer_ref, proof_note, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`
  )
    .bind(
      paymentId,
      inv.id,
      order.id,
      String(payer_name || order.client_name).trim(),
      inv.amount,
      transfer_ref || 'Pembayaran QRIS Anara studio',
      proof_note || 'Bukti bayar QRIS dikirim klien'
    )
    .run();

  if (proof_file?.data_base64 && proof_file?.file_name) {
    const fileId = generateId('fil');
    await c.env.DB.prepare(
      `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
       VALUES (?, ?, 'bukti_bayar', ?, ?, ?, 0, 0, ?)`
    )
      .bind(
        fileId,
        order.id,
        String(proof_file.file_name),
        `/api/files/${fileId}/download`,
        Number(proof_file.file_size_kb || 128),
        String(payer_name || order.client_name).trim()
      )
      .run();
    await c.env.DB.prepare('INSERT OR REPLACE INTO file_blobs (file_id, mime_type, data_base64) VALUES (?, ?, ?)')
      .bind(fileId, String(proof_file.mime_type || 'image/jpeg'), String(proof_file.data_base64))
      .run();
  }

  await c.env.DB.prepare("UPDATE invoices SET status = 'pending_verification' WHERE id = ?").bind(inv.id).run();

  await c.env.DB.prepare(
    `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'payment_uploaded', ?, ?, ?)`
  )
    .bind(
      generateId('evt'),
      order.id,
      `Bukti Bayar QRIS ${inv.invoice_type === 'dp' ? 'DP' : 'Pelunasan'} Diunggah`,
      `Nominal ${formatIDR(Number(inv.amount))} (Ref: ${transfer_ref || 'QRIS'}). Menunggu konfirmasi Manager Keuangan (M. Fadilah Alkadri).`,
      String(payer_name || order.client_name).trim()
    )
    .run();

  return c.json({ ok: true, payment_id: paymentId }, 201);
});

// ============================================================
// 3. AUTHENTICATION (RBAC)
// ============================================================
app.get('/api/auth/profiles', async (c) => {
  const res = await c.env.DB.prepare(
    'SELECT id, name, role, title, unit FROM profiles WHERE is_active = 1 ORDER BY created_at ASC'
  ).all();
  return c.json({ profiles: res.results || [] });
});

app.post('/api/auth/login', async (c) => {
  const { profile_id, pin } = await c.req.json();
  if (!profile_id || !pin) {
    return c.json({ error: 'Pilih akun dan masukkan PIN akses.' }, 400);
  }
  const prof = await c.env.DB.prepare('SELECT * FROM profiles WHERE id = ? AND is_active = 1')
    .bind(profile_id)
    .first<Record<string, unknown>>();
  if (!prof) return c.json({ error: 'Akun tidak ditemukan.' }, 404);

  const expectedPin = String(prof.pin_hash).replace(/^PIN:/, '');
  if (String(pin).trim() !== expectedPin) {
    return c.json({ error: 'PIN salah. (PIN uji coba bawaan sistem: 2026)' }, 401);
  }

  const user: AuthUser = {
    id: String(prof.id),
    name: String(prof.name),
    role: prof.role as UserRole,
    title: String(prof.title),
    unit: String(prof.unit || 'all'),
  };
  const secret = c.env.SESSION_SECRET || 'anara-beyond-value-session-key-v1';
  const token = await signToken(user, secret);

  await writeAudit(c.env.DB, user, 'LOGIN', 'profiles', user.id, `${user.name} (${user.role}) masuk ke dasbor internal.`);

  return c.json({ token, user });
});

app.get('/api/auth/me', (c) => {
  const user = c.get('user');
  if (!user) return c.json({ user: null }, 401);
  return c.json({ user });
});

// Helper guard for internal routes
function requireInternal(c: { get: (k: 'user') => AuthUser | null }, allowedRoles?: UserRole[]): AuthUser | null {
  const user = c.get('user');
  if (!user) return null;
  if (allowedRoles && !allowedRoles.includes(user.role)) return null;
  return user;
}

// ============================================================
// 4. INTERNAL DASHBOARD SUMMARY & TARGET 2027
// ============================================================
app.get('/api/dashboard/summary', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const settings = await getSettingsMap(c.env.DB);
  const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const phaseRule = PHASE_RULES[activePhase];

  // Filter order count per unit (exclude edukasi for social_admin)
  let ordersQuery = 'SELECT unit, status, final_amount, is_fully_paid, assignee_id FROM orders';
  const ordersRes = await c.env.DB.prepare(ordersQuery).all<Record<string, unknown>>();
  const allOrders = ordersRes.results || [];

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

  // RBAC: worker & social_admin do NOT see cash/finance numbers!
  const canSeeFinance = user.role === 'owner' || user.role === 'partner';

  let finance = null;
  if (canSeeFinance) {
    const splits = await c.env.DB.prepare('SELECT * FROM finance_splits').all<Record<string, unknown>>();
    const ledger = await c.env.DB.prepare('SELECT * FROM cash_ledger').all<Record<string, unknown>>();
    const splitRows = splits.results || [];
    const ledgerRows = ledger.results || [];

    const totalRevenue = splitRows.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
    const totalOwnerProfit = splitRows.reduce((s, r) => s + Number(r.owner_profit_60 || 0), 0);
    const totalPartnerProfit = splitRows.reduce((s, r) => s + Number(r.partner_profit_40 || 0), 0);
    const cashBalance = ledgerRows
      .filter((l) => l.bucket === 'kas')
      .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0);
    const emergencyFund = Math.min(
      5000000,
      ledgerRows
        .filter((l) => l.bucket === 'darurat')
        .reduce((s, l) => s + (l.entry_type === 'in' ? Number(l.amount) : -Number(l.amount)), 0)
    );

    const now = new Date();
    const nextSettlementYear = now.getDate() > 5 ? (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()) : now.getFullYear();
    const nextSettlementMonth = now.getDate() > 5 ? ((now.getMonth() + 1) % 12) + 1 : now.getMonth() + 1;
    const nextSettlementDate = `${nextSettlementYear}-${String(nextSettlementMonth).padStart(2, '0')}-05`;

    const toolsThresholdMet = cashBalance >= 2000000;
    // SOP-011 recruitment: Omzet >= Rp12.000.000 selama 3 bulan beruntun & Kas >= Rp15.000.000
    const recruitmentThresholdMet = totalRevenue >= 12000000 && cashBalance >= 15000000;

    finance = {
      activePhase,
      phaseRule,
      monthlyRevenue: totalRevenue,
      cashBalance,
      emergencyFund,
      emergencyCap: 5000000,
      totalOwnerProfit,
      totalPartnerProfit,
      partnerHonorRole: phaseRule.partnerHonor,
      nextSettlementDate,
      toolsThresholdMet,
      recruitmentThresholdMet,
      targetMinimalMonthly: Number(settings.target_minimal_2027_monthly || 6500000),
      targetOptimalMonthly: Number(settings.target_optimal_2027_monthly || 14000000),
      monthlySeries: [
        { month: 'Okt', realisasi: 3200000, minimal: 6500000, optimal: 14000000 },
        { month: 'Nov', realisasi: 4850000, minimal: 6500000, optimal: 14000000 },
        { month: 'Des', realisasi: totalRevenue, minimal: 6500000, optimal: 14000000 },
        { month: 'Jan 27', realisasi: 0, minimal: 6500000, optimal: 14000000 },
      ],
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

// ============================================================
// 5. ORDERS KANBAN, SOP CHECKLIST & FILES (RBAC ENFORCED)
// ============================================================
app.get('/api/orders', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const res = await c.env.DB.prepare('SELECT * FROM orders ORDER BY updated_at DESC, created_at DESC').all<Record<string, unknown>>();
  let rows = res.results || [];

  // Enforce strict data privacy & RBAC (Bagian 2 & 10)
  if (user.role === 'worker') {
    rows = rows
      .filter((o) => o.assignee_id === user.id)
      .map((o) => ({
        ...o,
        quoted_amount: 0,
        final_amount: 0,
        dp_amount: 0,
        remaining_amount: 0,
        client_whatsapp: '[TERLINDUNGI]',
        client_email: null,
      }));
  } else if (user.role === 'social_admin') {
    // Admin medsos TIDAK BOLEH melihat naskah Edukasi & harga
    rows = rows
      .filter((o) => o.unit !== 'edukasi' && Number(o.media_consent) === 1)
      .map((o) => ({
        ...o,
        quoted_amount: 0,
        final_amount: 0,
        dp_amount: 0,
        remaining_amount: 0,
        client_whatsapp: '[TERLINDUNGI]',
        client_email: null,
      }));
  }

  // Attach checks, invoices, files count
  const enriched = [];
  for (const o of rows) {
    const checks = await c.env.DB.prepare('SELECT * FROM sop_checks WHERE order_id = ? ORDER BY sort_order ASC')
      .bind(o.id)
      .all();
    const invoices =
      user.role === 'owner' || user.role === 'partner'
        ? (await c.env.DB.prepare('SELECT * FROM invoices WHERE order_id = ?').bind(o.id).all()).results || []
        : [];
    const payments =
      user.role === 'owner' || user.role === 'partner'
        ? (await c.env.DB.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC').bind(o.id).all()).results || []
        : [];
    const files = (await c.env.DB.prepare('SELECT * FROM files WHERE order_id = ? ORDER BY created_at DESC').bind(o.id).all()).results || [];
    const contracts = (await c.env.DB.prepare('SELECT id, contract_number, template_code, status, verify_code FROM contracts WHERE order_id = ?').bind(o.id).all()).results || [];

    enriched.push({
      ...o,
      sop_checks: checks.results || [],
      invoices,
      payments,
      files,
      contracts,
    });
  }

  return c.json({ orders: enriched });
});

app.patch('/api/orders/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'worker']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const id = c.req.param('id');
  const existing = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Record<string, unknown>>();
  if (!existing) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  if (user.role === 'worker' && existing.assignee_id !== user.id) {
    return c.json({ error: 'Anda hanya dapat memperbarui order yang ditugaskan kepada Anda.' }, 403);
  }

  const body = await c.req.json();
  const nextStatus = body.status || existing.status;
  const nextFinalAmount =
    user.role === 'owner' && body.final_amount !== undefined ? Number(body.final_amount) : Number(existing.final_amount);
  const dpRatio = existing.dp_scheme === '30/70' ? 0.3 : 0.5;
  const nextDpAmount = Math.round(nextFinalAmount * dpRatio);
  const nextRemAmount = nextFinalAmount - nextDpAmount;
  const nextRevision = body.revision_count !== undefined ? Number(body.revision_count) : Number(existing.revision_count);
  const nextAssigneeId = user.role === 'owner' && body.assignee_id ? String(body.assignee_id) : String(existing.assignee_id);
  const nextAssigneeName = user.role === 'owner' && body.assignee_name ? String(body.assignee_name) : String(existing.assignee_name);
  const nextMediaConsent = body.media_consent !== undefined ? (body.media_consent ? 1 : 0) : Number(existing.media_consent);
  const nextTestiConsent = body.testimonial_consent !== undefined ? (body.testimonial_consent ? 1 : 0) : Number(existing.testimonial_consent);

  // Edukasi confidentiality: never allow media_consent for edukasi
  const safeMediaConsent = existing.unit === 'edukasi' ? 0 : nextMediaConsent;

  await c.env.DB.prepare(
    `UPDATE orders SET
      status = ?, final_amount = ?, dp_amount = ?, remaining_amount = ?,
      revision_count = ?, assignee_id = ?, assignee_name = ?,
      media_consent = ?, testimonial_consent = ?, updated_at = datetime('now')
     WHERE id = ?`
  )
    .bind(
      nextStatus,
      nextFinalAmount,
      nextDpAmount,
      nextRemAmount,
      nextRevision,
      nextAssigneeId,
      nextAssigneeName,
      safeMediaConsent,
      nextTestiConsent,
      id
    )
    .run();

  // If moving to menunggu_pelunasan, auto-generate pelunasan invoice
  if (nextStatus === 'menunggu_pelunasan' && existing.status !== 'menunggu_pelunasan') {
    const existingLn = await c.env.DB.prepare("SELECT id FROM invoices WHERE order_id = ? AND invoice_type = 'pelunasan'")
      .bind(id)
      .first();
    if (!existingLn) {
      const dueDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      await c.env.DB.prepare(
        `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
         VALUES (?, ?, ?, 'pelunasan', ?, ?, 'unpaid')`
      )
        .bind(generateId('inv'), `INV-${existing.order_number}-LN`, id, nextRemAmount, dueDate)
        .run();
    }
    await queueAutomationNotification(c.env.DB, 'final_approved', id, String(existing.client_whatsapp), {
      client_name: String(existing.client_name),
      order_number: String(existing.order_number),
      remaining_amount: formatIDR(nextRemAmount),
    });
  }

  if (nextStatus === 'revisi' && existing.status !== 'revisi') {
    await queueAutomationNotification(c.env.DB, 'draft_sent', id, String(existing.client_whatsapp), {
      client_name: String(existing.client_name),
      order_number: String(existing.order_number),
    });
  }

  await c.env.DB.prepare(
    `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'status_update', ?, ?, ?)`
  )
    .bind(
      generateId('evt'),
      id,
      `Pembaruan Tahap: ${nextStatus.replaceAll('_', ' ').toUpperCase()}`,
      `Diperbarui oleh ${user.name}.`,
      user.name
    )
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'UPDATE_ORDER',
    'orders',
    id,
    `Memperbarui order ${existing.order_number}: status ${existing.status} → ${nextStatus}.`
  );

  return c.json({ ok: true });
});

app.post('/api/orders/:id/sop/:checkId/toggle', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'worker']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const checkId = c.req.param('checkId');
  const chk = await c.env.DB.prepare('SELECT * FROM sop_checks WHERE id = ?').bind(checkId).first<Record<string, unknown>>();
  if (!chk) return c.json({ error: 'Checklist tidak ditemukan.' }, 404);

  const nextVal = Number(chk.is_done) === 1 ? 0 : 1;
  await c.env.DB.prepare("UPDATE sop_checks SET is_done = ?, checked_by = ?, checked_at = datetime('now') WHERE id = ?")
    .bind(nextVal, nextVal ? user.name : null, checkId)
    .run();

  return c.json({ ok: true, is_done: nextVal });
});

app.post('/api/orders/:id/files', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'worker']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const orderId = c.req.param('id');
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const { file_category, file_name, file_url, file_size_kb } = await c.req.json();
  if (!file_name || !file_category) return c.json({ error: 'Nama file dan kategori wajib diisi.' }, 400);

  const isEdu = order.unit === 'edukasi' ? 1 : 0;
  const requiresPaid = file_category === 'file_akhir' ? 1 : 0;
  const fileId = generateId('fil');

  await c.env.DB.prepare(
    `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(fileId, orderId, file_category, file_name, file_url || `#file-${fileId}`, Number(file_size_kb || 512), isEdu, requiresPaid, user.name)
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'UPLOAD_FILE',
    'files',
    fileId,
    `Mengunggah ${file_category} (${file_name}) untuk order ${order.order_number}.`
  );

  return c.json({ ok: true, file_id: fileId }, 201);
});

app.post('/api/orders/:id/files/upload', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'worker']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const orderId = c.req.param('id');
  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const { file_category, file_name, mime_type, data_base64, file_size_kb } = await c.req.json();
  if (!file_name || !data_base64) return c.json({ error: 'Berkas wajib dipilih.' }, 400);

  const fileId = generateId('fil');
  const fileUrl = `/api/files/${fileId}/download`;
  const isEdu = order.unit === 'edukasi' ? 1 : 0;
  const requiresPaid = file_category === 'file_akhir' ? 1 : 0;

  await c.env.DB.prepare(
    `INSERT INTO files (id, order_id, file_category, file_name, file_url, file_size_kb, is_edu_confidential, requires_full_payment, uploaded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(fileId, orderId, file_category || 'draf', file_name, fileUrl, Number(file_size_kb || 64), isEdu, requiresPaid, user.name)
    .run();

  await c.env.DB.prepare('INSERT OR REPLACE INTO file_blobs (file_id, mime_type, data_base64) VALUES (?, ?, ?)')
    .bind(fileId, mime_type || 'application/octet-stream', data_base64)
    .run();

  await writeAudit(c.env.DB, user, 'UPLOAD_FILE_REAL', 'files', fileId, `Mengunggah berkas nyata ${file_name} (${file_category}) ke order ${order.order_number}.`);
  return c.json({ ok: true, file_id: fileId, file_url: fileUrl }, 201);
});

app.get('/api/files/:fileId/download', async (c) => {
  const fileId = c.req.param('fileId');
  const meta = await c.env.DB.prepare('SELECT f.*, o.is_fully_paid FROM files f JOIN orders o ON o.id = f.order_id WHERE f.id = ?')
    .bind(fileId)
    .first<Record<string, unknown>>();
  if (!meta) return c.json({ error: 'File tidak ditemukan.' }, 404);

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
  const orderNumber = `ANR-${year}-${seq}`;
  const orderId = generateId('ord');

  const finalAmount = Math.max(0, Number(b.final_amount || 0));
  const dpScheme = (b.dp_scheme === '30/70' ? '30/70' : '50/50') as '50/50' | '30/70';
  const dpAmount = Math.round(finalAmount * (dpScheme === '30/70' ? 0.3 : 0.5));
  const remainingAmount = finalAmount - dpAmount;
  const initialStatus = b.status || 'menunggu_dp';

  await c.env.DB.prepare(
    `INSERT INTO orders (
      id, order_number, client_name, client_whatsapp, unit, package_id, package_name,
      brief, deadline, edu_track, edu_campus, edu_doc_type, tech_domain,
      status, assignee_id, assignee_name, quoted_amount, final_amount, dp_scheme, dp_amount, remaining_amount,
      referral_by, revision_count, max_revisions, is_sample
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 2, 0)`
  )
    .bind(
      orderId, orderNumber, String(b.client_name).trim(), String(b.client_whatsapp).trim(),
      unit, String(b.package_id || 'pkg-custom'), String(b.package_name).trim(),
      String(b.brief).trim(), String(b.deadline),
      unit === 'edukasi' ? b.edu_track || 'reguler' : null,
      unit === 'edukasi' ? b.edu_campus || null : null,
      unit === 'edukasi' ? b.edu_doc_type || null : null,
      unit === 'tech' ? b.tech_domain || null : null,
      initialStatus, assignee.id, assignee.name, finalAmount, finalAmount, dpScheme, dpAmount, remainingAmount,
      b.referral_by ? String(b.referral_by).trim() : null
    )
    .run();

  const checklist = getSopChecklistForUnit(unit);
  for (let i = 0; i < checklist.length; i++) {
    await c.env.DB.prepare('INSERT INTO sop_checks (id, order_id, sop_code, label, is_done, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(generateId('chk'), orderId, checklist[i].code, checklist[i].label, i === 0 ? 1 : 0, i + 1)
      .run();
  }

  // Auto-generate official contract + DP invoice
  const settings = await getSettingsMap(c.env.DB);
  const templateCode = unit === 'studio' ? '04' : unit === 'tech' ? '05' : '06';
  const prefix = unit === 'studio' ? 'PL-STU' : unit === 'tech' ? 'PL-TECH' : 'PL-EDU';
  const contractNumber = `${prefix}/${seq}/${year}`;
  const orderRecord = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  const doc = buildContractDocument({
    templateCode,
    contractNumber,
    bankAccount: `${settings.bank_name || 'QRIS Resmi ANARA (Anara studio)'} — ${settings.bank_account_number || 'NMID: ID1025433565310'}`,
    activePhase: Number(settings.active_phase || 1),
    order: orderRecord,
  });
  const ctrId = generateId('ctr');
  await c.env.DB.prepare(
    `INSERT INTO contracts (id, order_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, ?)`
  )
    .bind(
      ctrId, orderId, templateCode, CONTRACT_TEMPLATES.find((t) => t.code === templateCode)?.name || 'Kontrak',
      contractNumber, doc.title, doc.body, JSON.stringify(doc.fields),
      await sha256Hex(`${contractNumber}|${doc.body}`), generateVerifyCode(), user.name
    )
    .run();

  const invNumber = `INV-${orderNumber}-DP`;
  await c.env.DB.prepare(
    `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
     VALUES (?, ?, ?, 'dp', ?, ?, 'unpaid')`
  )
    .bind(generateId('inv'), invNumber, orderId, dpAmount, new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10))
    .run();

  await writeAudit(c.env.DB, user, 'CREATE_MANUAL_ORDER', 'orders', orderId, `Input pesanan manual ${orderNumber} (${b.client_name} · ${formatIDR(finalAmount)}) + Invoice ${invNumber}.`);
  return c.json({ order: orderRecord, contract: { id: ctrId, contract_number: contractNumber }, invoice_number: invNumber }, 201);
});

// ============================================================
// 6. PAYMENT CONFIRMATION (STRICTLY PARTNER / MANAGER KEUANGAN)
//    + AUTO-SPLIT FINANCE ENGINE ON FULL PAYMENT
// ============================================================
app.post('/api/payments/:orderId/confirm', async (c) => {
  const user = requireInternal(c);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  // Hak Akses Bagian 2: Pemilik TIDAK memegang kas harian; hanya Manager Keuangan (partner) yang mengonfirmasi bayar!
  if (user.role !== 'partner') {
    return c.json(
      {
        error:
          'Sesuai aturan pemisahan kas ANARA, konfirmasi pembayaran DP & pelunasan hanya dapat dilakukan oleh Manager Keuangan (M. Fadilah Alkadri). Pemilik tidak memegang kas harian.',
      },
      403
    );
  }

  const orderId = c.req.param('orderId');
  const { payment_type } = await c.req.json(); // 'dp' | 'pelunasan'

  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  if (payment_type === 'dp') {
    await c.env.DB.prepare(
      "UPDATE orders SET is_dp_paid = 1, status = 'pengerjaan', updated_at = datetime('now') WHERE id = ?"
    )
      .bind(orderId)
      .run();
    await c.env.DB.prepare(
      "UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE order_id = ? AND invoice_type = 'dp'"
    )
      .bind(orderId)
      .run();
    await c.env.DB.prepare(
      "UPDATE payments SET status = 'confirmed', confirmed_by = ?, confirmed_at = datetime('now') WHERE order_id = ? AND status = 'pending'"
    )
      .bind(user.name, orderId)
      .run();

    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'dp_confirmed', ?, ?, ?)`
    )
      .bind(
        generateId('evt'),
        orderId,
        'DP Dikonfirmasi Manager Keuangan',
        `Pembayaran DP ${formatIDR(Number(order.dp_amount))} dikonfirmasi. Order resmi masuk tahap Pengerjaan.`,
        user.name
      )
      .run();

    await queueAutomationNotification(c.env.DB, 'dp_confirmed', orderId, String(order.client_whatsapp), {
      client_name: String(order.client_name),
      order_number: String(order.order_number),
      assignee_name: String(order.assignee_name),
    });

    await writeAudit(
      c.env.DB,
      user,
      'CONFIRM_DP',
      'orders',
      orderId,
      `Konfirmasi DP ${formatIDR(Number(order.dp_amount))} untuk order ${order.order_number}.`
    );

    return c.json({ ok: true, stage: 'pengerjaan' });
  }

  if (payment_type === 'pelunasan') {
    const settings = await getSettingsMap(c.env.DB);
    const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;

    // Check current emergency fund balance
    const emgRow = await c.env.DB.prepare(
      "SELECT COALESCE(SUM(CASE WHEN entry_type='in' THEN amount ELSE -amount END), 0) as total FROM cash_ledger WHERE bucket = 'darurat'"
    ).first<{ total: number }>();
    const currentEmergency = Number(emgRow?.total || 0);

    const split = calculateFinanceSplit(
      Number(order.final_amount),
      activePhase,
      Boolean(order.referral_by && String(order.referral_by).trim().length > 0),
      currentEmergency
    );

    const monthKey = new Date().toISOString().slice(0, 7);

    // Prevent duplicate split
    const existingSplit = await c.env.DB.prepare('SELECT id FROM finance_splits WHERE order_id = ?').bind(orderId).first();
    if (!existingSplit) {
      await c.env.DB.prepare(
        `INSERT INTO finance_splits (
          id, order_id, order_number, unit, assignee_name, phase, gross_amount, referral_by, referral_amount,
          net_base, worker_pct, cash_pct, ops_pct, profit_pct,
          worker_amount, cash_amount, ops_amount, profit_amount,
          owner_profit_60, partner_profit_40, emergency_locked_20, month_key
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          generateId('spl'),
          orderId,
          order.order_number,
          order.unit,
          order.assignee_name,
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

      // Ledger entries
      await c.env.DB.prepare(
        `INSERT INTO cash_ledger (id, entry_type, bucket, order_id, description, amount, recorded_by) VALUES (?, 'in', 'kas', ?, ?, ?, ?)`
      )
        .bind(generateId('ldg'), orderId, `Alokasi Kas ${split.cashPct}% — Pelunasan ${order.order_number}`, split.cashAmount, user.name)
        .run();

      await c.env.DB.prepare(
        `INSERT INTO cash_ledger (id, entry_type, bucket, order_id, description, amount, recorded_by) VALUES (?, 'in', 'operasional', ?, ?, ?, ?)`
      )
        .bind(generateId('ldg'), orderId, `Alokasi Operasional ${split.opsPct}% — Pelunasan ${order.order_number}`, split.opsAmount, user.name)
        .run();

      if (split.emergencyLocked20 > 0) {
        await c.env.DB.prepare(
          `INSERT INTO cash_ledger (id, entry_type, bucket, order_id, description, amount, recorded_by) VALUES (?, 'in', 'darurat', ?, ?, ?, ?)`
        )
          .bind(
            generateId('ldg'),
            orderId,
            `Kunci Dana Darurat 20% Kas — ${order.order_number}`,
            split.emergencyLocked20,
            'Sistem Auto-Split'
          )
          .run();
      }
    }

    await c.env.DB.prepare(
      "UPDATE orders SET is_dp_paid = 1, is_fully_paid = 1, status = 'selesai', updated_at = datetime('now') WHERE id = ?"
    )
      .bind(orderId)
      .run();

    // Ensure pelunasan invoice exists & marked paid
    const existingLn = await c.env.DB.prepare("SELECT id FROM invoices WHERE order_id = ? AND invoice_type = 'pelunasan'")
      .bind(orderId)
      .first();
    if (existingLn) {
      await c.env.DB.prepare("UPDATE invoices SET status = 'paid', paid_at = datetime('now') WHERE id = ?")
        .bind(existingLn.id)
        .run();
    } else {
      await c.env.DB.prepare(
        `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status, paid_at)
         VALUES (?, ?, ?, 'pelunasan', ?, date('now'), 'paid', datetime('now'))`
      )
        .bind(generateId('inv'), `INV-${order.order_number}-LN`, orderId, order.remaining_amount)
        .run();
    }

    await c.env.DB.prepare(
      `INSERT INTO order_events (id, order_id, event_type, title, description, actor_name) VALUES (?, ?, 'settled', ?, ?, ?)`
    )
      .bind(
        generateId('evt'),
        orderId,
        'Pelunasan Dikonfirmasi & Auto-Split Tercatat (SOP-007 & 008)',
        `File akhir tanpa watermark terbuka. Bagi hasil Fase ${split.phase}: Pengerja ${formatIDR(split.workerAmount)}, Kas ${formatIDR(split.cashAmount)}, Ops ${formatIDR(split.opsAmount)}, Laba ${formatIDR(split.profitAmount)} (60/40).`,
        user.name
      )
      .run();

    await queueAutomationNotification(c.env.DB, 'payment_settled', orderId, String(order.client_whatsapp), {
      client_name: String(order.client_name),
      order_number: String(order.order_number),
    });

    await writeAudit(
      c.env.DB,
      user,
      'CONFIRM_SETTLEMENT_PAYMENT',
      'orders',
      orderId,
      `Konfirmasi pelunasan ${order.order_number} (${formatIDR(Number(order.final_amount))}) & auto-split Fase ${split.phase}.`
    );

    return c.json({ ok: true, split });
  }

  return c.json({ error: 'Jenis pembayaran harus dp atau pelunasan.' }, 400);
});

// ============================================================
// 7. CONTRACT GENERATOR (ALL 7 TEMPLATES)
// ============================================================
app.get('/api/contracts', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Mitra yang dapat mengakses generator kontrak.' }, 403);

  const contracts = await c.env.DB.prepare('SELECT * FROM contracts ORDER BY created_at DESC').all<Record<string, unknown>>();
  const sigs = await c.env.DB.prepare('SELECT * FROM signatures').all<Record<string, unknown>>();
  const sigByContract = new Map((sigs.results || []).map((s) => [String(s.contract_id), s]));

  return c.json({
    templates: CONTRACT_TEMPLATES,
    contracts: (contracts.results || []).map((ct) => ({
      ...ct,
      fields: JSON.parse(String(ct.fields_json || '{}')),
      signature: sigByContract.get(String(ct.id)) || null,
    })),
  });
});

app.post('/api/contracts/generate', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Mitra yang dapat menerbitkan kontrak.' }, 403);

  const { template_code, order_id, worker_id } = await c.req.json();
  const tpl = CONTRACT_TEMPLATES.find((t) => t.code === template_code);
  if (!tpl) return c.json({ error: 'Templat kontrak tidak valid (pilih 01–07).' }, 400);

  const settings = await getSettingsMap(c.env.DB);
  const year = new Date().getFullYear();
  const countRow = await c.env.DB.prepare('SELECT COUNT(*) as c FROM contracts WHERE template_code = ?')
    .bind(template_code)
    .first<{ c: number }>();
  const seq = String((countRow?.c || 0) + 1).padStart(3, '0');
  const contractNumber = tpl.prefix ? `${tpl.prefix}/${seq}/${year}` : `SK-ANARA/${year}`;

  const order = order_id
    ? await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order_id).first<Record<string, unknown>>()
    : null;
  const worker = worker_id
    ? await c.env.DB.prepare('SELECT * FROM workers WHERE id = ?').bind(worker_id).first<Record<string, unknown>>()
    : null;

  const doc = buildContractDocument({
    templateCode: tpl.code,
    contractNumber,
    bankAccount: `${settings.bank_name || 'Rekening Usaha'} — ${settings.bank_account_number || '[BELUM DIISI]'}`,
    activePhase: Number(settings.active_phase || 1),
    order,
    worker,
  });

  const contractId = generateId('ctr');
  const verifyCode = generateVerifyCode();
  const docHash = await sha256Hex(`${contractNumber}|${doc.body}`);

  await c.env.DB.prepare(
    `INSERT INTO contracts (id, order_id, worker_id, template_code, template_name, contract_number, title, body_text, fields_json, version, doc_hash, status, verify_code, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'sent', ?, ?)`
  )
    .bind(
      contractId,
      order_id || null,
      worker_id || null,
      tpl.code,
      tpl.name,
      contractNumber,
      doc.title,
      doc.body,
      JSON.stringify(doc.fields),
      docHash,
      verifyCode,
      user.name
    )
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'GENERATE_CONTRACT',
    'contracts',
    contractId,
    `Menerbitkan ${tpl.name} (${contractNumber}).`
  );

  return c.json({ ok: true, contract_id: contractId, contract_number: contractNumber, verify_code: verifyCode }, 201);
});

// ============================================================
// 8. FINANCE, AUTO-SPLIT HISTORY & SETTLEMENT TANGGAL 5
// ============================================================
app.get('/api/finance', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Modul keuangan hanya dapat diakses Pemilik dan Manager Keuangan.' }, 403);

  const splits = await c.env.DB.prepare('SELECT * FROM finance_splits ORDER BY created_at DESC').all();
  const ledger = await c.env.DB.prepare('SELECT * FROM cash_ledger ORDER BY created_at DESC').all();
  const settlements = await c.env.DB.prepare('SELECT * FROM settlements ORDER BY month_key DESC').all();
  const settings = await getSettingsMap(c.env.DB);

  return c.json({
    activePhase: Number(settings.active_phase || 1),
    phaseRules: PHASE_RULES,
    splits: splits.results || [],
    ledger: ledger.results || [],
    settlements: settlements.results || [],
  });
});

app.post('/api/finance/settlements', async (c) => {
  const user = requireInternal(c, ['partner']);
  if (!user) {
    return c.json({ error: 'Penyusunan laporan settlement tanggal 5 dilakukan oleh Manager Keuangan (M. Fadilah Alkadri).' }, 403);
  }

  const { month_key, notes } = await c.req.json();
  const targetMonth = month_key || new Date().toISOString().slice(0, 7);
  const settings = await getSettingsMap(c.env.DB);
  const activePhase = Number(settings.active_phase || 1) as 1 | 2 | 3;
  const rule = PHASE_RULES[activePhase];

  const splits = await c.env.DB.prepare('SELECT * FROM finance_splits WHERE month_key = ?')
    .bind(targetMonth)
    .all<Record<string, unknown>>();
  const rows = splits.results || [];

  const totalRevenue = rows.reduce((s, r) => s + Number(r.gross_amount || 0), 0);
  const ownerProfitTotal = rows.reduce((s, r) => s + Number(r.owner_profit_60 || 0), 0);
  const partnerProfitTotal = rows.reduce((s, r) => s + Number(r.partner_profit_40 || 0), 0);
  const workerFeeTotal = rows.reduce((s, r) => s + Number(r.worker_amount || 0), 0);
  const emergencyFundTotal = rows.reduce((s, r) => s + Number(r.emergency_locked_20 || 0), 0);

  const cashRow = await c.env.DB.prepare(
    "SELECT COALESCE(SUM(CASE WHEN entry_type='in' THEN amount ELSE -amount END), 0) as total FROM cash_ledger WHERE bucket = 'kas'"
  ).first<{ total: number }>();

  const id = `set-${targetMonth}`;
  await c.env.DB.prepare(
    `INSERT OR REPLACE INTO settlements (
      id, month_key, phase, total_revenue, owner_profit_total, partner_profit_total,
      partner_honor_role, worker_fee_total, emergency_fund_total, cash_balance_snapshot,
      status, prepared_by, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted', ?, ?)`
  )
    .bind(
      id,
      targetMonth,
      activePhase,
      totalRevenue,
      ownerProfitTotal,
      partnerProfitTotal,
      rule.partnerHonor,
      workerFeeTotal,
      emergencyFundTotal,
      Number(cashRow?.total || 0),
      user.name,
      notes || `Laporan settlement tanggal 5 periode ${targetMonth}`
    )
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'SUBMIT_SETTLEMENT',
    'settlements',
    id,
    `Mengajukan laporan settlement tanggal 5 periode ${targetMonth} untuk persetujuan Pemilik.`
  );

  return c.json({ ok: true, settlement_id: id }, 201);
});

app.post('/api/finance/settlements/:id/approve', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) {
    return c.json({ error: 'Hanya Pemilik (M. Wilda Alfiansyah, A.Md.Kes.) yang dapat menyetujui settlement tanggal 5.' }, 403);
  }

  const id = c.req.param('id');
  await c.env.DB.prepare(
    "UPDATE settlements SET status = 'approved', approved_by = ?, approved_at = datetime('now') WHERE id = ?"
  )
    .bind(user.name, id)
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'APPROVE_SETTLEMENT',
    'settlements',
    id,
    `Pemilik menyetujui laporan settlement ${id}. Laba (60/40) dan honor peran ditandai siap dibayar.`
  );

  return c.json({ ok: true });
});

// ============================================================
// 9. AUTOMATION, MEDIA CALENDAR, SETTINGS, WORKERS & AUDIT LOG
// ============================================================
app.get('/api/automation', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const rules = await c.env.DB.prepare('SELECT * FROM automation_rules ORDER BY id ASC').all();
  const notifications = await c.env.DB.prepare('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 30').all();
  return c.json({ rules: rules.results || [], notifications: notifications.results || [] });
});

app.patch('/api/automation/:id', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const id = c.req.param('id');
  const { is_enabled, wa_template } = await c.req.json();
  await c.env.DB.prepare(
    "UPDATE automation_rules SET is_enabled = COALESCE(?, is_enabled), wa_template = COALESCE(?, wa_template), updated_at = datetime('now') WHERE id = ?"
  )
    .bind(is_enabled !== undefined ? (is_enabled ? 1 : 0) : null, wa_template || null, id)
    .run();

  await writeAudit(c.env.DB, user, 'UPDATE_AUTOMATION', 'automation_rules', id, `Mengubah aturan automasi ${id}.`);
  return c.json({ ok: true });
});

app.post('/api/automation/run-check', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const summary = await runScheduledAutomations(c.env.DB);
  await writeAudit(c.env.DB, user, 'RUN_AUTOMATION_CHECK', 'automation_rules', null, `Menjalankan cek automasi manual: ${summary}.`);
  return c.json({ ok: true, summary });
});

app.get('/api/media-calendar', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const items = await c.env.DB.prepare('SELECT * FROM media_calendar ORDER BY scheduled_date ASC').all();
  return c.json({ items: items.results || [] });
});

app.post('/api/media-calendar', async (c) => {
  const user = requireInternal(c, ['owner', 'partner', 'social_admin']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const { unit, title, caption, scheduled_date, platform, order_id } = await c.req.json();
  if (unit === 'edukasi') {
    return c.json({ error: 'Naskah dan konten ANARA Edukasi bersifat rahasia dan dilarang diunggah ke media sosial.' }, 403);
  }
  if (!title || !caption || !scheduled_date) return c.json({ error: 'Judul, takarir, dan tanggal wajib diisi.' }, 400);

  const id = generateId('med');
  await c.env.DB.prepare(
    `INSERT INTO media_calendar (id, order_id, unit, title, caption, scheduled_date, platform, client_consent_verified, status, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, 'planned', ?)`
  )
    .bind(id, order_id || null, unit || 'brand', title, caption, scheduled_date, platform || 'Instagram', user.name)
    .run();

  await writeAudit(c.env.DB, user, 'CREATE_MEDIA_POST', 'media_calendar', id, `Menjadwalkan konten medsos "${title}" (${scheduled_date}).`);
  return c.json({ ok: true, id }, 201);
});

app.get('/api/settings', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Akses ditolak.' }, 403);

  const settings = await getSettingsMap(c.env.DB);
  const packages = await c.env.DB.prepare('SELECT * FROM packages ORDER BY sort_order ASC').all();
  const workers = await c.env.DB.prepare('SELECT * FROM workers ORDER BY created_at DESC').all();
  return c.json({ settings, packages: packages.results || [], workers: workers.results || [] });
});

app.patch('/api/settings', async (c) => {
  // Hak Akses Bagian 2: Hanya Pemilik yang boleh mengubah harga resmi, skema fase, rekening usaha, dan membuka lowongan!
  const user = requireInternal(c, ['owner']);
  if (!user) {
    return c.json(
      { error: 'Hanya Pemilik (M. Wilda Alfiansyah, A.Md.Kes.) yang dapat mengubah skema fase, rekening usaha, atau status lowongan.' },
      403
    );
  }

  const updates = await c.req.json();
  for (const [k, v] of Object.entries(updates)) {
    await c.env.DB.prepare(
      "INSERT OR REPLACE INTO app_settings (key, value, updated_by, updated_at) VALUES (?, ?, ?, datetime('now'))"
    )
      .bind(k, String(v), user.name)
      .run();
  }

  await writeAudit(c.env.DB, user, 'UPDATE_SETTINGS', 'app_settings', null, `Pemilik memperbarui pengaturan sistem: ${Object.keys(updates).join(', ')}.`);
  return c.json({ ok: true });
});

app.patch('/api/packages/:id', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat mengubah harga resmi katalog.' }, 403);

  const id = c.req.param('id');
  const { price_min, price_max, dp_scheme, is_active } = await c.req.json();
  await c.env.DB.prepare(
    `UPDATE packages SET
      price_min = COALESCE(?, price_min),
      price_max = COALESCE(?, price_max),
      dp_scheme = COALESCE(?, dp_scheme),
      is_active = COALESCE(?, is_active)
     WHERE id = ?`
  )
    .bind(price_min ?? null, price_max ?? null, dp_scheme ?? null, is_active !== undefined ? (is_active ? 1 : 0) : null, id)
    .run();

  await writeAudit(c.env.DB, user, 'UPDATE_PACKAGE', 'packages', id, `Pemilik memperbarui harga/aturan resmi paket ${id}.`);
  return c.json({ ok: true });
});

app.post('/api/workers', async (c) => {
  const user = requireInternal(c, ['owner']);
  if (!user) return c.json({ error: 'Hanya Pemilik yang dapat menambah pekerja atau admin medsos.' }, 403);

  const { name, role_type, specialty_unit, whatsapp, honor_rate, start_date } = await c.req.json();
  if (!name || !whatsapp) return c.json({ error: 'Nama dan WhatsApp wajib diisi.' }, 400);

  const id = generateId('wrk');
  await c.env.DB.prepare(
    `INSERT INTO workers (id, name, role_type, specialty_unit, whatsapp, honor_rate, start_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`
  )
    .bind(id, name, role_type || 'worker', specialty_unit || 'studio', whatsapp, Number(honor_rate || 0), start_date || new Date().toISOString().slice(0, 10))
    .run();

  await writeAudit(c.env.DB, user, 'ADD_WORKER', 'workers', id, `Menambahkan ${role_type === 'social_admin' ? 'Admin Medsos' : 'Pekerja Lepas'}: ${name}.`);
  return c.json({ ok: true, id }, 201);
});

app.get('/api/audit', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Jejak audit hanya dapat dilihat oleh Pemilik dan Mitra Pengelola.' }, 403);

  const logs = await c.env.DB.prepare('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 80').all();
  return c.json({ logs: logs.results || [] });
});

// ============================================================
// 9B. INVOICES & RECEIPTS MODULE
// ============================================================
app.get('/api/invoices', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Manager Keuangan yang dapat mengakses daftar invoice.' }, 403);

  const rows = await c.env.DB.prepare(
    `SELECT i.*, o.order_number, o.client_name, o.client_whatsapp, o.package_name, o.unit, o.final_amount, o.dp_scheme
     FROM invoices i
     JOIN orders o ON o.id = i.order_id
     ORDER BY i.created_at DESC`
  ).all();
  const s = await getSettingsMap(c.env.DB);

  return c.json({
    invoices: rows.results || [],
    bankInfo: {
      bankName: s.bank_name || 'Rekening Usaha ANARA',
      bankAccountNumber: s.bank_account_number || '[BELUM DIISI]',
      bankAccountHolder: s.bank_account_holder || 'ANARA (Rekening Usaha)',
    },
  });
});

app.post('/api/invoices', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Manager Keuangan yang dapat menerbitkan invoice.' }, 403);

  const { order_id, invoice_type, amount, due_date } = await c.req.json();
  if (!order_id || !invoice_type) return c.json({ error: 'Order dan jenis invoice wajib diisi.' }, 400);

  const order = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order_id).first<Record<string, unknown>>();
  if (!order) return c.json({ error: 'Order tidak ditemukan.' }, 404);

  const invAmount =
    Number(amount) > 0
      ? Number(amount)
      : invoice_type === 'dp'
      ? Number(order.dp_amount)
      : Number(order.remaining_amount);

  const suffix = invoice_type === 'dp' ? 'DP' : 'LN';
  const existingCount = await c.env.DB.prepare('SELECT COUNT(*) as c FROM invoices WHERE order_id = ? AND invoice_type = ?')
    .bind(order_id, invoice_type)
    .first<{ c: number }>();
  const extraIdx = (existingCount?.c || 0) > 0 ? `-${(existingCount?.c || 0) + 1}` : '';
  const invNumber = `INV-${order.order_number}-${suffix}${extraIdx}`;
  const invId = generateId('inv');
  const due = due_date || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);

  await c.env.DB.prepare(
    `INSERT INTO invoices (id, invoice_number, order_id, invoice_type, amount, due_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 'unpaid')`
  )
    .bind(invId, invNumber, order_id, invoice_type, invAmount, due)
    .run();

  await writeAudit(
    c.env.DB,
    user,
    'CREATE_INVOICE',
    'invoices',
    invId,
    `Menerbitkan ${invNumber} (${invoice_type.toUpperCase()} ${formatIDR(invAmount)}) untuk ${order.order_number}.`
  );

  return c.json({ ok: true, invoice_id: invId, invoice_number: invNumber }, 201);
});

// ============================================================
// 9C. WEB PUSH NOTIFICATIONS (ANDROID & iOS PWA BACKGROUND)
// ============================================================
app.get('/api/push/public-key', (c) => {
  return c.json({
    publicKey: c.env.VAPID_PUBLIC_KEY || '',
    enabled: Boolean(c.env.VAPID_PUBLIC_KEY && c.env.VAPID_PRIVATE_JWK),
  });
});

app.get('/api/push/status', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const total = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1').first<{ c: number }>();
  const mine = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1 AND profile_id = ?')
    .bind(user.id)
    .first<{ c: number }>();

  return c.json({
    subscriptionsCount: total?.c ?? 0,
    myDevices: mine?.c ?? 0,
  });
});

app.post('/api/push/subscribe', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Hanya Pemilik dan Mitra yang dapat berlangganan notifikasi order.' }, 403);

  const { endpoint, keys, device_info } = await c.req.json();
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return c.json({ error: 'Data langganan push perangkat tidak lengkap.' }, 400);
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
    .bind(generateId('psh'), user.id, user.name, user.role, endpoint, keys.p256dh, keys.auth, device_info || 'Mobile PWA')
    .run();

  const total = await c.env.DB.prepare('SELECT COUNT(*) as c FROM push_subscriptions WHERE is_active = 1').first<{ c: number }>();
  return c.json({ ok: true, activeDevices: total?.c ?? 1 });
});

app.post('/api/push/test', async (c) => {
  const user = requireInternal(c, ['owner', 'partner']);
  if (!user) return c.json({ error: 'Autentikasi diperlukan.' }, 401);

  const result = await broadcastPushToInternal(c.env, {
    title: 'ANARA — Tes Notifikasi HP Berhasil!',
    body: `Halo ${user.name.split(',')[0]}, notifikasi order baru ANARA sudah aktif dan akan berbunyi meski HP ditutup.`,
    url: '/',
    tag: 'anara-test',
  });

  return c.json({
    ok: result.sent > 0,
    ...result,
    message:
      result.sent > 0
        ? `Notifikasi tes terkirim ke ${result.sent} perangkat HP! Periksa bilah notifikasi Anda.`
        : 'Belum ada perangkat aktif atau kunci push sedang diproses. Ketuk "Aktifkan di HP Ini" terlebih dahulu.',
  });
});

// ============================================================
// 10. SCHEDULED AUTOMATIONS (Cloudflare Cron Trigger)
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

  // Check cash thresholds
  const cashRow = await db
    .prepare("SELECT COALESCE(SUM(CASE WHEN entry_type='in' THEN amount ELSE -amount END), 0) as total FROM cash_ledger WHERE bucket = 'kas'")
    .first<{ total: number }>();
  const cash = Number(cashRow?.total || 0);
  if (cash >= 2000000) {
    await queueAutomationNotification(db, 'threshold_alert', null, '0858-1169-9699', {
      threshold_detail: `Saldo kas usaha saat ini ${formatIDR(cash)} (telah melewati ambang Rp2.000.000 untuk belanja tools berbayar).`,
    });
  }

  await db
    .prepare("INSERT OR REPLACE INTO app_settings (key, value, updated_by, updated_at) VALUES ('last_backup_at', ?, 'Cloudflare Cron', datetime('now'))")
    .bind(new Date().toISOString())
    .run();

  return `${reminderCount} pengingat DP diperiksa, cek ambang kas selesai, stempel cadangan diperbarui.`;
}

// Serve static SPA assets for non-API routes (native ASSETS binding or GitHub Pages edge proxy)
app.all('*', async (c) => {
  if (c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  const url = new URL(c.req.url);
  const path = url.pathname === '/' ? '/index.html' : url.pathname;
  const upstreamUrl = `https://wildamari23-png.github.io/anara-app${path}`;
  const res = await fetch(upstreamUrl, {
    headers: { 'User-Agent': 'ANARA-Edge-Worker/1.1' },
  });
  if (res.status === 404 && !path.includes('.')) {
    const fallbackHtml = await fetch('https://wildamari23-png.github.io/anara-app/index.html');
    const html = (await fallbackHtml.text()).replaceAll('/anara-app/', '/');
    return new Response(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
  }
  const contentType = res.headers.get('Content-Type') || 'application/octet-stream';
  if (contentType.includes('text/html')) {
    const html = (await res.text()).replaceAll('/anara-app/', '/');
    return new Response(html, {
      status: res.status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
    });
  }
  return new Response(res.body, {
    status: res.status,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=3600',
    },
  });
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runScheduledAutomations(env.DB));
  },
};
