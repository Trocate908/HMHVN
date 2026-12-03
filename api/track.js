'use strict';

const { clientKey, returningVisitorHash, visitorHash } = require('./_lib/auth');
const { readBody } = require('./_lib/http');
const { saDay } = require('./_lib/time');
const store = require('./_lib/supabase');

const BOTS =
  /bot|crawler|spider|crawl|slurp|bingpreview|facebookexternalhit|headlesschrome|phantomjs|curl\/|wget|python-requests|python-urllib|scrapy|go-http-client|lighthouse|pagespeed|vercel-screenshot|google-inspectiontool|gtmetrix|uptime|monitor/i;

const RATE_LIMIT = 240;

function end(res) {
  res.statusCode = 204;
  res.end();
}

function cleanPath(value) {
  let path = String(value || '/');
  const cut = path.search(/[?#]/);
  if (cut > -1) path = path.slice(0, cut);
  if (path.charAt(0) !== '/') path = '/' + path;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1 && path.charAt(path.length - 1) === '/') path = path.slice(0, -1);
  return path.slice(0, 100) || '/';
}

function cleanLabel(value) {
  const label = String(value || '')
    .replace(/[\u0000-\u001f]/g, '')
    .trim();
  return label.slice(0, 60);
}

function referrerHost(value) {
  if (!value) return '';
  try {
    const url = new URL(String(value));
    if (!/^https?:$/.test(url.protocol)) return '';
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    if (!host || host === 'homehaven.co.zw' || host === 'hmhvn.vercel.app' || host === 'localhost') return '';
    return host.slice(0, 60);
  } catch (err) {
    return '';
  }
}

function deviceOf(req, hint) {
  const ua = String(req.headers['user-agent'] || '');
  if (/ipad|tablet|playbook|silk|kindle/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return 'mobile';
  if (String(hint || '') === 'mobile' || String(hint || '') === 'tablet') return String(hint);
  return 'desktop';
}

function number(value, max) {
  const n = Number(value);
  if (!isFinite(n) || n < 0) return null;
  return Math.min(n, max);
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') {
    end(res);
    return;
  }
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end();
    return;
  }

  const ua = String(req.headers['user-agent'] || '');
  if (!ua || BOTS.test(ua)) {
    end(res);
    return;
  }

  let body;
  try {
    body = await readBody(req, 4096);
  } catch (err) {
    body = null;
  }
  if (!body || typeof body !== 'object') {
    end(res);
    return;
  }

  // Accept the beacon even when the database is missing so the public page
  // never waits on an unconfigured backend.
  if (!store.isConfigured()) {
    end(res);
    return;
  }

  const type = String(body.t || '');
  if (type !== 'pv' && type !== 'click' && type !== 'vitals') {
    end(res);
    return;
  }

  const day = saDay();
  const client = returningVisitorHash(req);
  let row = null;

  if (type === 'pv') {
    row = {
      day,
      type,
      visitor: visitorHash(req, day),
      path: cleanPath(body.p),
      referrer: referrerHost(body.r) || null,
      country: String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2) || 'XX',
      device: deviceOf(req, body.d),
    };
  } else if (type === 'click') {
    const label = cleanLabel(body.k);
    if (!label) {
      end(res);
      return;
    }
    row = { day, type, visitor: client, label, path: cleanPath(body.p) };
  } else {
    const samples = {
      lcp: number(body.lcp, 120000),
      cls: number(body.cls, 10),
      inp: number(body.inp, 120000),
      ttfb: number(body.ttfb, 120000),
    };
    if (samples.lcp === null && samples.cls === null && samples.inp === null && samples.ttfb === null) {
      end(res);
      return;
    }
    row = Object.assign({ day, type, visitor: client, path: cleanPath(body.p) }, samples);
  }

  try {
    // Cheap flood guard: 240 beacons per minute per client.
    const hits = await store.rateHit('track:' + clientKey(req), 60);
    if (hits > RATE_LIMIT) {
      end(res);
      return;
    }
    await store.insertEvents([row]);
  } catch (err) {
    // Analytics must never break the page or surface errors to visitors.
  }

  end(res);
};
