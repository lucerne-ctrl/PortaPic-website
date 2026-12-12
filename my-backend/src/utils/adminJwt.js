const crypto = require('crypto');
const pool = require('../config/db');

const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const ADMIN_COOKIE_NAME = isProduction ? '__Host-pp_admin' : 'pp_admin_token';
const TOKEN_TTL_SECONDS = 4 * 60 * 60; // 4 hours
const JWT_ISSUER = 'portapic-admin';
const JWT_AUDIENCE = 'portapic-dashboard';

// Cold-start cached promise to ensure admin_revoked_jtis table exists in Neon
let revokedTablePromise = null;

function ensureRevokedJtisTable() {
  if (!revokedTablePromise) {
    revokedTablePromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS admin_revoked_jtis (
          jti TEXT PRIMARY KEY,
          expires_at TIMESTAMPTZ NOT NULL
        )
      `);
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_admin_revoked_jtis_expires_at
          ON admin_revoked_jtis (expires_at)
      `);
    })().catch((err) => {
      revokedTablePromise = null;
      throw err;
    });
  }
  return revokedTablePromise;
}

async function revokeJti(jti, exp) {
  if (!jti) return;
  await ensureRevokedJtisTable();
  const expirySec =
    typeof exp === 'number' && Number.isFinite(exp)
      ? exp
      : Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  await pool.query(
    `INSERT INTO admin_revoked_jtis (jti, expires_at)
     VALUES ($1, TO_TIMESTAMP($2))
     ON CONFLICT (jti) DO NOTHING`,
    [String(jti), expirySec]
  );
  // Opportunistically prune expired revocation entries (non-blocking)
  pool
    .query(`DELETE FROM admin_revoked_jtis WHERE expires_at < NOW()`)
    .catch(() => {});
}

async function isJtiRevoked(jti) {
  if (!jti) return true;
  await ensureRevokedJtisTable();
  const { rows } = await pool.query(
    `SELECT 1 FROM admin_revoked_jtis WHERE jti = $1 AND expires_at > NOW() LIMIT 1`,
    [String(jti)]
  );
  return rows.length > 0;
}

function isPlaceholderSecret(val) {
  if (typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (trimmed.length < 32) return true;
  return /^(replace[-_]?with|changeme|your[-_]?|example|default|test[-_]?secret)/i.test(trimmed);
}

function getValidatedJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || isPlaceholderSecret(secret)) {
    return null;
  }
  return secret;
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const normalized = String(str).replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64').toString('utf8');
}

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a), 'utf8').digest();
  const hb = crypto.createHash('sha256').update(String(b), 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function verifyPasswordConstantTime(submittedPassword) {
  const configuredHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const configuredPlain = process.env.ADMIN_PASSWORD || '';

  // Preferred slow KDF format: scrypt$<saltHex>$<hashHex>
  const scryptMatch = /^scrypt\$([a-f0-9]{16,128})\$([a-f0-9]{64,128})$/i.exec(configuredHash);
  if (scryptMatch) {
    const salt = Buffer.from(scryptMatch[1], 'hex');
    const expectedKey = Buffer.from(scryptMatch[2], 'hex');
    const derivedKey = crypto.scryptSync(submittedPassword, salt, expectedKey.length, {
      N: 16384,
      r: 8,
      p: 1,
    });
    return crypto.timingSafeEqual(derivedKey, expectedKey);
  }

  // Backward-compatible SHA-256 hex format (for zero-downtime migration before rotating env)
  const submittedDigest = crypto.createHash('sha256').update(submittedPassword, 'utf8').digest();

  if (/^[a-f0-9]{64}$/i.test(configuredHash)) {
    const expectedDigest = Buffer.from(configuredHash, 'hex');
    return crypto.timingSafeEqual(submittedDigest, expectedDigest);
  }

  if (configuredPlain && !/^replace[-_]?with/i.test(configuredPlain.trim())) {
    const expectedDigest = crypto.createHash('sha256').update(configuredPlain, 'utf8').digest();
    return crypto.timingSafeEqual(submittedDigest, expectedDigest);
  }

  return null; // Not configured
}

function signAdminJwt(payload = {}) {
  const secret = getValidatedJwtSecret();
  if (!secret) throw new Error('JWT_SECRET is missing or insecure');

  const now = Math.floor(Date.now() / 1000);
  const jti = crypto.randomUUID();
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      sub: 'admin',
      role: 'admin',
      ...payload,
      iss: JWT_ISSUER,
      aud: JWT_AUDIENCE,
      jti,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    })
  );
  const signingInput = `${header}.${body}`;
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(signingInput, 'utf8').digest()
  );
  return `${signingInput}.${signature}`;
}

function verifyAdminJwt(token) {
  const secret = getValidatedJwtSecret();
  if (!secret || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, bodyB64, sigB64] = parts;

  // Algorithm pinning: strictly HS256
  let header;
  try {
    header = JSON.parse(base64UrlDecode(headerB64));
  } catch (_) {
    return null;
  }
  if (!header || header.alg !== 'HS256' || header.typ !== 'JWT') {
    return null;
  }

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', secret).update(`${headerB64}.${bodyB64}`, 'utf8').digest()
  );
  if (!safeEqual(sigB64, expectedSig)) return null;

  try {
    const claims = JSON.parse(base64UrlDecode(bodyB64));
    const now = Math.floor(Date.now() / 1000);
    if (
      !claims ||
      claims.iss !== JWT_ISSUER ||
      claims.aud !== JWT_AUDIENCE ||
      typeof claims.exp !== 'number' ||
      claims.exp <= now ||
      typeof claims.jti !== 'string' ||
      !claims.jti
    ) {
      return null;
    }
    return claims;
  } catch (_) {
    return null;
  }
}

async function verifyAdminJwtActive(token) {
  const claims = verifyAdminJwt(token);
  if (!claims) return null;
  if (await isJtiRevoked(claims.jti)) return null;
  return claims;
}

function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;
  cookieHeader.split(';').forEach((part) => {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) return;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch (_) {
        cookies[key] = val;
      }
    }
  });
  return cookies;
}

function getAdminCookie(req) {
  const cookies = parseCookies(req.headers && req.headers.cookie);
  return cookies[ADMIN_COOKIE_NAME] || '';
}

module.exports = {
  isProduction,
  ADMIN_COOKIE_NAME,
  TOKEN_TTL_SECONDS,
  isPlaceholderSecret,
  safeEqual,
  getValidatedJwtSecret,
  verifyPasswordConstantTime,
  signAdminJwt,
  verifyAdminJwt,
  verifyAdminJwtActive,
  revokeJti,
  isJtiRevoked,
  getAdminCookie,
};
