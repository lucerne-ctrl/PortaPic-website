-- PortaPic Neon PostgreSQL Migration 003
-- Adds blocked_dates table for admin offline/internal schedule blocking

CREATE TABLE IF NOT EXISTS blocked_dates (
  id SERIAL PRIMARY KEY,
  blocked_date DATE UNIQUE NOT NULL,
  reason VARCHAR(255) NOT NULL DEFAULT 'Acara internal / offline',
  blocked_slots INTEGER NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE blocked_dates
  ADD COLUMN IF NOT EXISTS blocked_slots INTEGER NOT NULL DEFAULT 2;

CREATE UNIQUE INDEX IF NOT EXISTS idx_blocked_dates_unique_date
  ON blocked_dates (blocked_date);
