-- ============================================================
-- Migration 0003: Real File Storage (file_blobs) + QRIS & WA 085811699699
-- ============================================================

CREATE TABLE IF NOT EXISTS file_blobs (
  file_id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);

-- Update official payment method to QRIS Anara studio & phone 085811699699
INSERT OR REPLACE INTO app_settings (key, value, updated_by, updated_at) VALUES
  ('bank_name', 'QRIS Resmi ANARA (Anara studio)', 'Pemilik', datetime('now')),
  ('bank_account_number', 'NMID: ID1025433565310 (A01)', 'Pemilik', datetime('now')),
  ('bank_account_holder', 'Anara studio · Satu QRIS Untuk Semua', 'Pemilik', datetime('now')),
  ('qris_image_url', './qris-anara.jpg', 'Pemilik', datetime('now')),
  ('official_whatsapp', '0858-1169-9699', 'Pemilik', datetime('now')),
  ('official_wa_url', 'https://wa.me/6285811699699', 'Pemilik', datetime('now'));

UPDATE profiles SET whatsapp = '0858-1169-9699' WHERE whatsapp = '0581-1699-699';

UPDATE automation_rules
SET wa_template = REPLACE(wa_template, '0581-1699-699', '0858-1169-9699');

UPDATE automation_rules
SET wa_template = REPLACE(wa_template, 'rekening usaha ANARA', 'QRIS Resmi Anara studio (NMID ID1025433565310)');

UPDATE contracts
SET body_text = REPLACE(REPLACE(body_text, '0581-1699-699', '0858-1169-9699'), 'rekening usaha ANARA', 'QRIS Resmi Anara studio (NMID ID1025433565310)');
