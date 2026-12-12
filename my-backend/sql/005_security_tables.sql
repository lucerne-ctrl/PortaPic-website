-- PortaPic Neon PostgreSQL Migration 005
-- Persistent admin JWT revocation & serverless-safe public write rate limiting

CREATE TABLE IF NOT EXISTS admin_revoked_jtis (
  jti TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_revoked_jtis_expires_at
  ON admin_revoked_jtis (expires_at);

CREATE TABLE IF NOT EXISTS api_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  count INT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_reset_at
  ON api_rate_limits (reset_at);
