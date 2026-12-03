'use strict';

// Live numbers straight from the owner's Google Analytics 4 property through
// the GA4 Data API. A service account is used (no OAuth dance, no stored user
// consent): GA_SERVICE_ACCOUNT_JSON is the key file's JSON, and the service
// account's email must be added as a Viewer on the property.
//
// GA4_ACCESS_TOKEN is honoured instead when a token is supplied directly.

const crypto = require('crypto');

const SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://analyticsdata.googleapis.com/v1beta/properties/';
const CACHE_MS = 60 * 1000;

let cachedToken = null;
const cachedSummaries = new Map();

function serviceAccount() {
  const raw = String(process.env.GA_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (!raw) return null;
  const text = raw.charAt(0) === '{' ? raw : Buffer.from(raw, 'base64').toString('utf8');
  try {
    const parsed = JSON.parse(text);
    if (!parsed.client_email || !parsed.private_key) return null;
    parsed.private_key = String(parsed.private_key).replace(/\\n/g, '\n');
    return parsed;
  } catch (err) {
    return null;
  }
}

function propertyId() {
  return String(process.env.GA4_PROPERTY_ID || process.env.GA_PROPERTY_ID || '')
    .trim()
    .replace(/^properties\//i, '');
}

function isConfigured() {
  if (!propertyId()) return false;
  return Boolean(serviceAccount()) || Boolean(String(process.env.GA4_ACCESS_TOKEN || '').trim());
}

function base64url(value) {
  return Buffer.from(value).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function accessToken() {
  const direct = String(process.env.GA4_ACCESS_TOKEN || '').trim();
  if (direct) return direct;
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30000) return cachedToken.value;

  const account = serviceAccount();
  if (!account) throw new Error('Google Analytics service account is not configured');

  const issuedAt = Math.floor(Date.now() / 1000);
  const signingInput =
    base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) +
    '.' +
    base64url(
      JSON.stringify({
        iss: account.client_email,
        scope: SCOPE,
        aud: TOKEN_URL,
        iat: issuedAt,
        exp: issuedAt + 3600,
      })
    );
  const signature = crypto.createSign('RSA-SHA256').update(signingInput).sign(String(account.private_key));
  const assertion = signingInput + '.' + base64url(signature);

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body:
      'grant_type=' +
      encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') +
      '&assertion=' +
      encodeURIComponent(assertion),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload || !payload.access_token) {
    const detail = payload && payload.error_description ? payload.error_description : 'status ' + res.status;
    throw new Error('Google token request failed: ' + detail);
  }
  cachedToken = {
    value: payload.access_token,
    expiresAt: Date.now() + (Number(payload.expires_in) || 3600) * 1000,
  };
  return cachedToken.value;
}

async function call(method, body) {
  const token = await accessToken();
  const id = propertyId();
  const res = await fetch(API + encodeURIComponent(id) + ':' + method, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      payload && payload.error && payload.error.message ? payload.error.message : 'request failed (' + res.status + ')';
    throw new Error('Google Analytics: ' + message);
  }
  return payload || {};
}

function runReport(body) {
  return call('runReport', body);
}

function runRealtime(body) {
  return call('runRealtimeReport', body);
}

function rowsOf(report) {
  return Array.isArray(report && report.rows) ? report.rows : [];
}

function metricAt(values, index) {
  const entry = Array.isArray(values) ? values[index] : null;
  const n = entry ? Number(entry.value) : 0;
  return Number.isFinite(n) ? n : 0;
}

function dimensionAt(row, index) {
  const entry = row && Array.isArray(row.dimensionValues) ? row.dimensionValues[index] : null;
  return entry && entry.value ? String(entry.value) : '';
}

function isoDate(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length !== 8) return '';
  return digits.slice(0, 4) + '-' + digits.slice(4, 6) + '-' + digits.slice(6, 8);
}

function breakdown(report) {
  return rowsOf(report)
    .map((row) => ({ name: dimensionAt(row, 0), count: metricAt(row.metricValues, 0) }))
    .filter((entry) => entry.name && entry.count > 0);
}

function sourceName(value) {
  const name = String(value || '').trim();
  if (!name || name === '(not set)') return 'Unknown';
  if (name === '(direct)') return 'Direct';
  return name.slice(0, 60);
}

async function summary(days) {
  const cacheKey = String(days);
  const cached = cachedSummaries.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;

  const range = [{ startDate: days - 1 + 'daysAgo', endDate: 'today' }];
  const [byDate, totals, pages, sources, countries, devices, realtime] = await Promise.all([
    runReport({
      dateRanges: range,
      dimensions: [{ name: 'date' }],
      metrics: [{ name: 'totalUsers' }, { name: 'screenPageViews' }, { name: 'sessions' }],
      limit: 400,
    }),
    runReport({
      dateRanges: range,
      metrics: [
        { name: 'totalUsers' },
        { name: 'screenPageViews' },
        { name: 'sessions' },
        { name: 'engagementRate' },
        { name: 'averageSessionDuration' },
        { name: 'keyEvents' },
      ],
    }),
    runReport({
      dateRanges: range,
      dimensions: [{ name: 'pagePath' }],
      metrics: [{ name: 'screenPageViews' }],
      limit: 8,
      orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
    }),
    runReport({
      dateRanges: range,
      dimensions: [{ name: 'sessionSource' }],
      metrics: [{ name: 'sessions' }],
      limit: 6,
      orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
    }),
    runReport({
      dateRanges: range,
      dimensions: [{ name: 'country' }],
      metrics: [{ name: 'totalUsers' }],
      limit: 6,
      orderBys: [{ metric: { metricName: 'totalUsers' }, desc: true }],
    }),
    runReport({
      dateRanges: range,
      dimensions: [{ name: 'deviceCategory' }],
      metrics: [{ name: 'totalUsers' }],
      limit: 4,
      orderBys: [{ metric: { metricName: 'totalUsers' }, desc: true }],
    }),
    runRealtime({ metrics: [{ name: 'activeUsers' }] }),
  ]);

  const totalValues = rowsOf(totals).length ? rowsOf(totals)[0].metricValues : [];
  const realtimeValues = rowsOf(realtime).length ? rowsOf(realtime)[0].metricValues : [];

  const value = {
    ok: true,
    propertyId: propertyId(),
    live: metricAt(realtimeValues, 0),
    totals: {
      visitors: metricAt(totalValues, 0),
      pageviews: metricAt(totalValues, 1),
      sessions: metricAt(totalValues, 2),
    },
    series: rowsOf(byDate)
      .map((row) => ({
        date: isoDate(dimensionAt(row, 0)),
        visitors: metricAt(row.metricValues, 0),
        pageviews: metricAt(row.metricValues, 1),
        sessions: metricAt(row.metricValues, 2),
      }))
      .filter((point) => point.date),
    engagement: {
      sessions: metricAt(totalValues, 2),
      engagementRate: Math.round(Number((totalValues[3] || {}).value) * 1000 || 0) / 1000,
      avgSessionSeconds: Math.round(Number((totalValues[4] || {}).value) || 0),
      keyEvents: Math.round(Number((totalValues[5] || {}).value) || 0),
    },
    pages: breakdown(pages),
    referrers: breakdown(sources).map((entry) => ({ name: sourceName(entry.name), count: entry.count })),
    countries: breakdown(countries),
    devices: breakdown(devices),
  };

  cachedSummaries.set(cacheKey, { at: Date.now(), value });
  return value;
}

module.exports = {
  isConfigured,
  propertyId,
  runReport,
  runRealtime,
  summary,
};
