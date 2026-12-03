'use strict';

// First-party events (clicks and real-user performance) live in Supabase.
//
// Everything reads and writes through PostgREST with the service role key, so
// both tables keep row level security on with no public policies. No connection
// is kept open, which is what serverless functions need.

const TABLE = 'hmhvn_events';

function config() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    '';
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

function isConfigured() {
  return config() !== null;
}

async function request(path, options) {
  const c = config();
  if (!c) return null;
  const opts = options || {};
  const res = await fetch(c.url + '/rest/v1' + path, {
    method: opts.method || 'GET',
    headers: Object.assign(
      {
        apikey: c.key,
        Authorization: 'Bearer ' + c.key,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      opts.headers || {}
    ),
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error('supabase ' + res.status + ': ' + text.slice(0, 300));
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (err) {
    return null;
  }
}

async function insertEvents(rows) {
  if (!rows || !rows.length) return;
  await request('/' + TABLE, { method: 'POST', body: rows, headers: { Prefer: 'return=minimal' } });
}

async function rpc(name, args) {
  return request('/rpc/' + name, { method: 'POST', body: args || {} });
}

// Sliding window counter used for the beacon flood guard and the login throttle.
async function rateHit(bucket, windowSeconds) {
  return Number(await rpc('hmhvn_rate_hit', { p_key: bucket, p_window_seconds: windowSeconds || 60 })) || 0;
}

// One round trip returns every number the dashboard shows.
async function stats(days) {
  return rpc('hmhvn_stats', { p_days: days });
}

// 120 days of history, matching what the dashboard claims.
async function prune() {
  return rpc('hmhvn_prune', {});
}

module.exports = {
  config,
  insertEvents,
  isConfigured,
  prune,
  rateHit,
  stats,
};
