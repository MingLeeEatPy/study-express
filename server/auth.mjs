import crypto from 'node:crypto';
import { db } from './db.mjs';

export const SESSION_COOKIE = 'tt_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Simple in-memory rate limiter for auth endpoints (per IP)
const rateBuckets = new Map();
export function checkRateLimit(ip, limit = 15, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const key = ip || 'unknown';
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.start > windowMs) {
    bucket = { count: 0, start: now };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function parseDeviceName(ua = '') {
  const s = String(ua);
  let os = '未知设备';
  if (/iPad/i.test(s) || (/Macintosh/i.test(s) && /Mobile/i.test(s))) os = 'iPad';
  else if (/iPhone/i.test(s)) os = 'iPhone';
  else if (/Windows/i.test(s)) os = 'Windows 电脑';
  else if (/Macintosh/i.test(s)) os = 'Mac 电脑';
  else if (/Android/i.test(s)) os = 'Android 设备';
  else if (/Linux/i.test(s)) os = 'Linux 设备';

  let browser = '';
  if (/Edg\//i.test(s)) browser = 'Edge';
  else if (/Chrome\//i.test(s) && !/Chromium/i.test(s)) browser = 'Chrome';
  else if (/Safari\//i.test(s) && !/Chrome/i.test(s)) browser = 'Safari';
  else if (/Firefox\//i.test(s)) browser = 'Firefox';

  return browser ? `${os} · ${browser}` : os;
}

export function createSession(userId, req) {
  const sessionId = crypto.randomUUID();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const ua = req.headers['user-agent'] || '';
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString().split(',')[0].trim();
  const deviceName = parseDeviceName(ua);

  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, device_name, user_agent, ip, expires_at, created_at, last_seen_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, tokenHash, deviceName, ua.slice(0, 300), ip.slice(0, 64), expiresAt, now, now);

  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(now, userId);

  return { sessionId, rawToken, expiresAt, deviceName };
}

export function setSessionCookie(res, rawToken, req) {
  const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.cookie(SESSION_COOKIE, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(isSecure),
    maxAge: SESSION_TTL_MS,
    path: '/'
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, { path: '/' });
}

export function parseCookieHeader(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      out[k] = decodeURIComponent(v);
    }
  }
  return out;
}

export function authenticateToken(rawToken) {
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken);
  const now = Date.now();
  const row = db.prepare(`
    SELECT s.id AS session_id, s.expires_at, s.device_name,
           u.id, u.username, u.display_name, u.avatar_emoji, u.avatar_color, u.avatar_url, u.role, u.share_intent, u.created_at
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(tokenHash);

  if (!row) return null;
  if (row.expires_at < now) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }

  db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(now, row.session_id);

  return {
    sessionId: row.session_id,
    deviceName: row.device_name,
    user: {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarEmoji: row.avatar_emoji,
      avatarColor: row.avatar_color,
      avatarUrl: row.avatar_url || '',
      role: row.role,
      shareIntent: Boolean(row.share_intent),
      createdAt: row.created_at
    }
  };
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];
  const auth = authenticateToken(token);
  if (!auth) {
    return res.status(401).json({ error: '请先登录账号' });
  }
  req.auth = auth;
  next();
}
