const crypto = require('crypto');

const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const ADMIN_COOKIE_NAME = isProduction ? '__Host-pp_admin' : 'pp_admin_token';
const TOKEN_TTL_SECONDS = 4 * 60 * 60; // 4 hours
const JWT_ISSUER = 'portapic-admin';
const JWT_AUDIENCE = 'portapic-dashboard';

// In-memory revoked JTI registry (jti -> exp unix seconds)
const revokedJtis = new Map();

function pruneRevokedJtis() {
  const now = Math.floor(Date.now() / 1000);
  for (const [jti, exp] of revokedJtis.entries()) {
    if (exp <= now) revokedJtis.delete(jti);
  }
}

function revokeJti(jti, exp) {
  if (!jti) return;
  pruneRevokedJtis();
  const expiry = typeof exp === 'number' ? exp : Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS;
  revokedJtis.set(String(jti), expiry);
}

function isJtiRevoked(jti) {
  if (!jti) return true;
  pruneRevokedJtis();
  return revokedJtis.has(String(jti));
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
      !claims.jti ||
      isJtiRevoked(claims.jti)
    ) {
      return null;
    }
    return claims;
  } catch (_) {
    return null;
  }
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
  safeEqual,
  getValidatedJwtSecret,
  verifyPasswordConstantTime,
  signAdminJwt,
  verifyAdminJwt,
  revokeJti,
  getAdminCookie,
};
