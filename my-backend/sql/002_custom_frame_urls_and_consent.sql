-- PortaPic Neon PostgreSQL Migration 002
-- Adds cloud upload URLs to custom_frames and UU PDP privacy consent tracking to bookings

ALTER TABLE custom_frames
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS reference_file_url TEXT;

ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS privacy_consent BOOLEAN NOT NULL DEFAULT TRUE;
