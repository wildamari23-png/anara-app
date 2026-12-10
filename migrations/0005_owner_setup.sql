-- ============================================================
-- Migration 0005: Allow 100/0 (Tanpa DP) on packages catalog
-- ============================================================

CREATE TABLE IF NOT EXISTS packages_v2 (
  id TEXT PRIMARY KEY,
  unit TEXT NOT NULL CHECK (unit IN ('studio', 'edukasi', 'tech')),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  tagline TEXT NOT NULL,
  description TEXT NOT NULL,
  price_type TEXT NOT NULL CHECK (price_type IN ('fixed', 'range')),
  price_min INTEGER NOT NULL,
  price_max INTEGER NOT NULL,
  dp_scheme TEXT DEFAULT '50/50' CHECK (dp_scheme IN ('50/50', '30/70', '100/0')),
  est_days INTEGER DEFAULT 7,
  revisions_included INTEGER DEFAULT 2,
  deliverables_json TEXT NOT NULL,
  is_featured INTEGER DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now'))
);

INSERT OR REPLACE INTO packages_v2 SELECT * FROM packages;
DROP TABLE packages;
ALTER TABLE packages_v2 RENAME TO packages;
