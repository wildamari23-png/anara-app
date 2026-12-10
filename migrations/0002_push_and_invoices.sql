-- ============================================================
-- Migration 0002: Web Push Subscriptions (Android & iOS PWA)
-- + Invoice metadata enhancements
-- ============================================================

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device_info TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_push_role ON push_subscriptions(user_role);
CREATE INDEX IF NOT EXISTS idx_push_profile ON push_subscriptions(profile_id);
