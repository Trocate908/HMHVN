'use strict';

const { isAuthed } = require('./_lib/auth');
const { json, query } = require('./_lib/http');
const { saDays } = require('./_lib/time');
const store = require('./_lib/supabase');
const ga = require('./_lib/ga');

const VITALS = ['lcp', 'cls', 'inp', 'ttfb'];

const THRESHOLDS = {
  lcp: [2500, 4000],
  cls: [0.1, 0.25],
  inp: [200, 500],
  ttfb: [800, 1800],
};

function rating(metric, value) {
  const limits = THRESHOLDS[metric];
  if (!limits || value === null || value === undefined) return 'unknown';
  if (value <= limits[0]) return 'good';
  if (value <= limits[1]) return 'ok';
  return 'poor';
}

function number(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

// Google Analytics omits days without traffic, so every requested date is laid
// out first and the two sources are merged onto that scaffold.
function fillSeries(dates, points, clicks) {
  const byDate = {};
  (points || []).forEach((point) => {
    if (point && point.date) byDate[point.date] = point;
  });
  return dates.map((date) => {
    const point = byDate[date] || {};
    return {
      date,
      pageviews: number(point.pageviews),
      visitors: number(point.visitors),
      sessions: number(point.sessions),
      clicks: number(clicks[date]),
    };
  });
}

function vitalsOf(source) {
  const out = {};
  VITALS.forEach((metric) => {
    const entry = (source && source[metric]) || null;
    const raw = entry && entry.p75 !== null && entry.p75 !== undefined ? Number(entry.p75) : null;
    const p75 = Number.isFinite(raw) ? raw : null;
    out[metric] = { p75, samples: entry ? number(entry.samples) : 0, rating: rating(metric, p75) };
  });
  return out;
}

module.exports = async (req, res) => {
  if (!isAuthed(req)) {
    json(res, 401, { error: 'unauthorized' });
    return;
  }

  const requested = parseInt(query(req).searchParams.get('days') || '14', 10);
  const days = Math.min(90, Math.max(7, Number.isFinite(requested) ? requested : 14));
  const dates = saDays(days);

  const firstPartyConfigured = store.isConfigured();
  const analyticsConfigured = ga.isConfigured();

  let firstParty = null;
  let firstPartyError = null;
  if (firstPartyConfigured) {
    try {
      firstParty = await store.stats(days);
      store.prune().catch(() => {});
    } catch (err) {
      firstPartyError = String((err && err.message) || 'unavailable').slice(0, 200);
    }
  }

  let analytics = null;
  let analyticsError = null;
  if (analyticsConfigured) {
    try {
      analytics = await ga.summary(days);
    } catch (err) {
      analyticsError = String((err && err.message) || 'unavailable').slice(0, 200);
    }
  }

  const liveGa = Boolean(analytics && analytics.ok);

  const clicksByDate = {};
  ((firstParty && firstParty.series) || []).forEach((point) => {
    clicksByDate[point.date] = number(point.clicks);
  });

  const series = fillSeries(dates, liveGa ? analytics.series : (firstParty && firstParty.series) || [], clicksByDate);
  const today = series[series.length - 1];
  const yesterday = series[series.length - 2] || {
    date: dates[0],
    pageviews: 0,
    visitors: 0,
    sessions: 0,
    clicks: 0,
  };

  const totals =
    firstParty && firstParty.totals
      ? {
          pageviews: number(firstParty.totals.pageviews),
          visitors: number(firstParty.totals.visitors),
          clicks: number(firstParty.totals.clicks),
        }
      : {
          pageviews: liveGa ? number(analytics.totals.pageviews) : 0,
          visitors: liveGa ? number(analytics.totals.visitors) : 0,
          clicks: 0,
        };

  const live = liveGa ? number(analytics.live) : number(firstParty && firstParty.live);
  const anyData = series.some((point) => point.pageviews > 0 || point.clicks > 0) || totals.pageviews > 0;

  json(res, 200, {
    generatedAt: new Date().toISOString(),
    days,
    configured: firstPartyConfigured || analyticsConfigured,
    anyData,
    today,
    yesterday,
    totals,
    series,
    live,
    liveLabel: liveGa
      ? 'active users in Google Analytics (last 30 minutes)'
      : 'visitors in the last 5 minutes',
    lastSeen: (firstParty && firstParty.lastSeen) || null,
    pages: liveGa ? analytics.pages : (firstParty && firstParty.pages) || [],
    referrers: liveGa ? analytics.referrers : (firstParty && firstParty.referrers) || [],
    countries: liveGa ? analytics.countries : (firstParty && firstParty.countries) || [],
    devices: liveGa ? analytics.devices : (firstParty && firstParty.devices) || [],
    clicks: (firstParty && firstParty.clicks) || [],
    engagement: liveGa ? analytics.engagement : null,
    vitals: vitalsOf(firstParty && firstParty.vitals),
    sources: {
      analytics: {
        configured: analyticsConfigured,
        ok: liveGa,
        propertyId: analyticsConfigured ? ga.propertyId() : '',
        error: analyticsError,
      },
      firstParty: { configured: firstPartyConfigured, ok: firstPartyConfigured && !firstPartyError, error: firstPartyError },
    },
  });
};
