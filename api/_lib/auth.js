'use strict';

const crypto = require('crypto');

const COOKIE_NAME = 'hmhvn_admin';
const SESSION_SECONDS = 12 * 60 * 60;

function adminPassword() {
  return process.env.ADMIN_PASSWORD || '';
}

function isConfigured() {
  return adminPassword().length >= 8;
}

// The session key and the visitor hashes both derive from a server secret.
// ADMIN_SESSION_SECRET is optional; the admin password is a safe fallback
// because it never leaves the server.
function secretKey() {
  const material = process.env.ADMIN_SESSION_SECRET || adminPassword() || 'hmhvn-unconfigured';
  return crypto.createHash('sha256').update('hmhvn/dashboard/v1|' + material).digest();
}

function digest(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

function safeEqualString(a, b) {
  const left = digest(a);
  const right = digest(b);
  return crypto.timingSafeEqual(left, right);
}

function checkPassword(input) {
  if (!isConfigured()) return false;
  return safeEqualString(input == null ? '' : input, adminPassword());
}

function sign(expiresAt) {
  return crypto.createHmac('sha256', secretKey()).update('v1:' + expiresAt).digest('hex');
}

function issueSession() {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return expiresAt + '.' + sign(expiresAt);
}

function verifySession(token) {
  if (!token || typeof token !== 'string') return false;
  const dot = token.indexOf('.');
  if (dot <= 0) return false;
  const expiresAt = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!/^\d{1,12}$/.test(expiresAt)) return false;
  const expected = sign(expiresAt);
  if (signature.length !== expected.length) return false;
  let ok = false;
  try {
    ok = crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  } catch (err) {
    return false;
  }
  if (!ok) return false;
  return Number(expiresAt) * 1000 > Date.now();
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  String(header)
    .split(';')
    .forEach((part) => {
      const eq = part.indexOf('=');
      if (eq < 1) return;
      const name = part.slice(0, eq).trim();
      const value = part.slice(eq + 1).trim();
      if (!name) return;
      out[name] = decodeURIComponent(value);
    });
  return out;
}

function sessionCookie(req, token) {
  const secure = String(req.headers['x-forwarded-proto'] || '').split(',')[0] === 'https' || Boolean(req.headers['x-vercel-id']);
  return [
    COOKIE_NAME + '=' + token,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    'Max-Age=' + SESSION_SECONDS,
    secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

function clearCookie() {
  return COOKIE_NAME + '=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0';
}

function isAuthed(req) {
  if (!isConfigured()) return false;
  const cookies = parseCookies(req.headers.cookie);
  return verifySession(cookies[COOKIE_NAME]);
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  if (forwarded) return forwarded;
  return String(req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || '');
}

// Visitor identity: a keyed hash of (day, ip, user agent). Raw IP addresses are
// never stored, and the hash changes every day for the daily counters.
function visitorHash(req, day) {
  const ua = String(req.headers['user-agent'] || '');
  return crypto
    .createHmac('sha256', secretKey())
    .update(day + '|' + clientIp(req) + '|' + ua)
    .digest('hex')
    .slice(0, 32);
}

function returningVisitorHash(req) {
  const ua = String(req.headers['user-agent'] || '');
  return crypto
    .createHmac('sha256', secretKey())
    .update('lifetime|' + clientIp(req) + '|' + ua)
    .digest('hex')
    .slice(0, 32);
}

function clientKey(req) {
  const ua = String(req.headers['user-agent'] || '');
  return crypto.createHash('sha256').update(clientIp(req) + '|' + ua).digest('hex').slice(0, 24);
}

module.exports = {
  COOKIE_NAME,
  checkPassword,
  clearCookie,
  clientKey,
  clientIp,
  isAuthed,
  isConfigured,
  issueSession,
  returningVisitorHash,
  sessionCookie,
  verifySession,
  visitorHash,
};
