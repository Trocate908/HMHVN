'use strict';

// Server-rendered pages for the owner dashboard. Everything here is public
// markup; the numbers are fetched from /api/stats with the session cookie.

const BRAND = 'Home Haven ZA';

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
:root{--bg:#f6f5f0;--surface:#fff;--ink:#13241b;--muted:#5d6b61;--deep:#0e2a1c;--deep2:#071a10;--brass:#b8975a;--line:#e3e1d7;--good:#2e7d4f;--ok:#a8791f;--poor:#b4453c;--serif:Georgia,"Times New Roman",serif;--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
html,body{margin:0}
body{background:var(--bg);color:var(--ink);font:15px/1.5 var(--sans);-webkit-font-smoothing:antialiased}
h1,h2,h3{font-family:var(--serif);font-weight:400;margin:0;letter-spacing:-.01em}
a{color:inherit}
button{font:inherit;cursor:pointer}
.sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
`;

const LOGIN_CSS = `
body.login{min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(120% 90% at 50% 0%,#173b28 0%,#0e2a1c 45%,#071a10 100%)}
.login .card{width:min(420px,100%);background:var(--surface);border:1px solid rgba(255,255,255,.14);border-radius:4px;padding:36px 32px 30px;box-shadow:0 30px 80px rgba(0,0,0,.35)}
.login .mark{width:46px;height:46px;border:1px solid var(--brass);color:var(--brass);display:grid;place-items:center;font-family:var(--serif);font-size:17px;letter-spacing:.06em;border-radius:50%;margin-bottom:22px}
.login h1{font-size:26px;margin-bottom:6px}
.login p.sub{margin:0 0 26px;color:var(--muted);font-size:14px}
.login label{display:block;font-size:13px;font-weight:600;margin-bottom:7px}
.login input{width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:2px;background:#fbfbf8;font:inherit;color:var(--ink)}
.login input:focus-visible{outline:none;border-color:var(--brass);box-shadow:0 0 0 3px rgba(184,151,90,.25)}
.login button{width:100%;margin-top:18px;padding:13px;border:1px solid var(--deep);background:var(--deep);color:#f2f4ef;border-radius:2px;font-weight:600;letter-spacing:.01em}
.login button:hover{background:#153a28}
.login .msg{margin:0 0 18px;padding:11px 13px;border-radius:2px;font-size:13.5px;background:#fdf1ef;border:1px solid #f0cdc9;color:#8f342c}
.login .msg.ok{background:#eef6f0;border-color:#cbe2d2;color:#26623f}
.login .meta{margin-top:22px;padding-top:16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted);display:flex;justify-content:space-between;gap:12px}
.login .meta a{text-decoration:none;border-bottom:1px solid var(--line)}
`;

const DASH_CSS = `
body.dash{padding-bottom:40px}
.top{background:var(--deep);color:#eef2ea;border-bottom:3px solid var(--brass)}
.top .in{max-width:1200px;margin:0 auto;padding:16px 22px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:13px}
.brand .mark{width:38px;height:38px;border:1px solid var(--brass);border-radius:50%;display:grid;place-items:center;color:var(--brass);font-family:var(--serif);font-size:14px;letter-spacing:.05em}
.brand strong{display:block;font-family:var(--serif);font-weight:400;font-size:17px;letter-spacing:.01em}
.brand small{display:block;font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:rgba(238,242,234,.62);margin-top:1px}
.top .right{display:flex;align-items:center;gap:14px}
.pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border:1px solid rgba(255,255,255,.2);border-radius:999px;font-size:12.5px;color:rgba(238,242,234,.86)}
.pill i{width:7px;height:7px;border-radius:50%;background:#6bd08c;box-shadow:0 0 0 0 rgba(107,208,140,.7);animation:pulse 2.4s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(107,208,140,.55)}70%{box-shadow:0 0 0 7px rgba(107,208,140,0)}100%{box-shadow:0 0 0 0 rgba(107,208,140,0)}}
.ghost{background:transparent;border:1px solid rgba(255,255,255,.3);color:#eef2ea;border-radius:2px;padding:8px 14px;font-size:13px}
.ghost:hover{border-color:#fff}
main{max-width:1200px;margin:0 auto;padding:24px 22px 0;display:grid;gap:18px}
.notice{margin:0;padding:13px 16px;border-radius:2px;font-size:13.5px;line-height:1.55;background:#eef6f0;border:1px solid #cbe2d2;color:#255f3d}
.notice.warn{background:#fdf7ec;border-color:#eddcb8;color:#7a5a15}
.notice code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;background:rgba(0,0,0,.05);padding:1px 5px;border-radius:2px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line)}
.kpi{background:var(--surface);padding:18px 18px 16px}
.kpi .lab{font-size:11.5px;letter-spacing:.13em;text-transform:uppercase;color:var(--muted);display:block}
.kpi .val{font-family:var(--serif);font-size:34px;line-height:1.15;margin-top:8px;font-variant-numeric:tabular-nums}
.kpi .delta{font-size:12.5px;color:var(--muted);margin-top:4px}
.kpi .delta.up{color:var(--good)}.kpi .delta.down{color:var(--poor)}
.cols{display:grid;grid-template-columns:1.65fr 1fr;gap:18px}
.card{background:var(--surface);border:1px solid var(--line);padding:18px}
.card>h2{font-size:19px;margin-bottom:2px}
.card .hint{color:var(--muted);font-size:12.5px;margin:2px 0 14px}
.cardhead{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:2px;overflow:hidden}
.seg button{background:transparent;border:0;padding:6px 11px;font-size:12.5px;color:var(--muted)}
.seg button+button{border-left:1px solid var(--line)}
.seg button.on{background:var(--deep);color:#f0f3ee}
.chartwrap{margin-top:14px}
canvas{display:block;width:100%}
.legend{display:flex;gap:16px;font-size:12px;color:var(--muted);margin-top:8px}
.legend span{display:inline-flex;align-items:center;gap:6px}
.legend i{display:inline-block;width:14px;height:2px;background:var(--brass)}
.legend i.dash{background:var(--deep);height:0;border-top:2px dashed var(--deep)}
.live-num{font-family:var(--serif);font-size:44px;line-height:1;font-variant-numeric:tabular-nums}
.live-row{display:flex;align-items:baseline;gap:10px;margin:6px 0 18px}
.live-row span{color:var(--muted);font-size:13px}
.mini{display:grid;gap:11px;padding-top:14px;border-top:1px solid var(--line)}
.mini div{display:flex;justify-content:space-between;gap:10px;font-size:13.5px}
.mini div span{color:var(--muted)}
.mini div b{font-weight:600;font-variant-numeric:tabular-nums}
.barlist{display:grid;gap:10px;margin-top:14px}
.bar{display:grid;grid-template-columns:minmax(96px,170px) 1fr auto;align-items:center;gap:12px;font-size:13.5px}
.bar .bl{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar .bt{height:7px;background:#eef0ea;border-radius:999px;overflow:hidden}
.bar .bt i{display:block;height:100%;background:var(--brass);border-radius:999px}
.bar b{font-variant-numeric:tabular-nums;font-weight:600;font-size:13px}
.empty{color:var(--muted);font-size:13.5px;margin:14px 0 0}
.tricols{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.vitals{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line);margin-top:14px}
.vital{background:#fbfbf8;padding:14px 16px}
.vital .lab{font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);display:flex;justify-content:space-between;align-items:center;gap:8px}
.vital .num{font-family:var(--serif);font-size:26px;margin-top:6px;font-variant-numeric:tabular-nums}
.vital .num em{font-style:normal;font-size:12px;color:var(--muted);margin-left:3px}
.vital .rate{font-size:11px;padding:2px 7px;border-radius:999px;letter-spacing:.04em;text-transform:uppercase;background:#eef0ea;color:var(--muted)}
.vital .rate.good{background:#e6f2ea;color:#26623f}
.vital .rate.ok{background:#fbf2df;color:#8a6516}
.vital .rate.poor{background:#fbeae8;color:#94362e}
.vital .note{font-size:11.5px;color:var(--muted);margin-top:4px}
footer{max-width:1200px;margin:22px auto 0;padding:0 22px;font-size:12px;color:var(--muted);display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
footer a{text-decoration:none;border-bottom:1px solid var(--line)}
.strip{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);border:1px solid var(--line);margin-top:14px}
.strip .cell{background:#fbfbf8;padding:14px 16px}
.strip .lab{font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--muted);display:block}
.strip .num{font-family:var(--serif);font-size:24px;margin-top:6px;font-variant-numeric:tabular-nums}
@media(max-width:980px){.kpis{grid-template-columns:repeat(2,1fr)}.cols,.tricols{grid-template-columns:1fr}.vitals{grid-template-columns:repeat(2,1fr)}.strip{grid-template-columns:repeat(2,1fr)}}
@media(max-width:560px){.kpi .val{font-size:28px}.bar{grid-template-columns:1fr auto;gap:6px 10px}.bar .bt{grid-column:1/-1}}
`;

function shell(opts) {
  const bodyClass = opts.bodyClass || '';
  const css = opts.css || '';
  return (
    '<!doctype html><html lang="en-ZA"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex, nofollow, noarchive">' +
    '<meta name="color-scheme" content="light">' +
    '<title>' + opts.title + '</title>' +
    '<style>' + BASE_CSS + css + '</style>' +
    '</head><body class="' + bodyClass + '">' +
    opts.body +
    '</body></html>'
  );
}

function loginPage(opts) {
  const o = opts || {};
  let message = '';
  if (o.error) message = '<p class="msg" role="alert">' + o.error + '</p>';
  else if (o.message) message = '<p class="msg ok" role="status">' + o.message + '</p>';

  const body =
    '<div class="card">' +
    '<div class="mark" aria-hidden="true">HH</div>' +
    '<h1>Owner sign in</h1>' +
    '<p class="sub">Enter the site password to open the ' + BRAND + ' dashboard.</p>' +
    message +
    '<form method="post" action="/admin" autocapitalize="off" spellcheck="false">' +
    '<label for="password">Password</label>' +
    '<input id="password" name="password" type="password" autocomplete="current-password" required autofocus>' +
    '<button type="submit">Open dashboard</button>' +
    '</form>' +
    '<div class="meta"><span>Private area</span><a href="/">Back to the website</a></div>' +
    '</div>';

  return shell({ title: 'Owner sign in — ' + BRAND, bodyClass: 'login', css: LOGIN_CSS, body: body });
}

function setupPage(kind) {
  const missing =
    '<li><code>ADMIN_PASSWORD</code> — a password of at least 8 characters for this dashboard.</li>' +
    '<li><code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> — the database that keeps clicks and real-user performance (Supabase project → Settings → API).</li>' +
    '<li><code>GA4_PROPERTY_ID</code> and <code>GA_SERVICE_ACCOUNT_JSON</code> — read visitors, pageviews, sources and engagement live from Google Analytics 4.</li>';

  const body =
    '<div class="card">' +
    '<div class="mark" aria-hidden="true">HH</div>' +
    '<h1>Dashboard setup needed</h1>' +
    '<p class="sub">The dashboard is deployed but not connected yet.</p>' +
    '<div class="msg ok" style="background:#f7f6f1;border-color:#e3e1d7;color:#3f4b43">' +
    '<strong style="display:block;margin-bottom:8px">Add these in Vercel → Project → Settings → Environment Variables, then redeploy:</strong>' +
    '<ul style="margin:0;padding-left:18px;line-height:1.7">' + missing + '</ul>' +
    '<p style="margin:10px 0 0">Run <code>supabase/hmhvn-schema.sql</code> once in the Supabase SQL editor to create the tables, and in Google Analytics add the service account e-mail as a <em>Viewer</em> on the property.</p>' +
    '</div>' +
    '<div class="meta"><span>Private area</span><a href="/">Back to the website</a></div>' +
    '</div>';

  return shell({ title: 'Setup needed — ' + BRAND, bodyClass: 'login', css: LOGIN_CSS, body: body });
}

function dashboardPage(opts) {
  const o = opts || {};

  const body =
    '<header class="top"><div class="in">' +
    '<div class="brand"><span class="mark" aria-hidden="true">HH</span><div><strong>' + BRAND + '</strong><small>Owner dashboard</small></div></div>' +
    '<div class="right">' +
    '<span class="pill"><i aria-hidden="true"></i><span id="live-pill" aria-live="polite">checking…</span></span>' +
    '<form method="post" action="/admin" style="margin:0"><input type="hidden" name="action" value="logout"><button class="ghost" type="submit">Sign out</button></form>' +
    '</div></div></header>' +

    '<main>' +
    '<p class="notice" id="notice" hidden></p>' +

    '<section class="kpis" aria-label="Today at a glance">' +
    kpi('Visitors today', 'k-visitors', 'k-visitors-d') +
    kpi('Pageviews today', 'k-views', 'k-views-d') +
    kpi('Clicks today', 'k-clicks', 'k-clicks-d') +
    kpi('Click-through rate', 'k-rate', 'k-rate-d') +
    '</section>' +

    '<section class="cols">' +
    '<article class="card">' +
    '<div class="cardhead"><div><h2>Traffic</h2><p class="hint" id="range-hint">Pageviews and visitors, last 14 days</p></div>' +
    '<div class="seg" id="seg" role="group" aria-label="Date range">' +
    '<button type="button" data-d="7">7 days</button>' +
    '<button type="button" data-d="14" class="on" aria-pressed="true">14 days</button>' +
    '<button type="button" data-d="30">30 days</button>' +
    '</div></div>' +
    '<div class="chartwrap"><canvas id="chart" height="220" role="img" aria-label="Traffic over time"></canvas></div>' +
    '<div class="legend"><span><i aria-hidden="true"></i>Pageviews</span><span><i class="dash" aria-hidden="true"></i>Visitors</span></div>' +
    '</article>' +

    '<article class="card">' +
    '<h2>Right now</h2><p class="hint">Activity on the live website</p>' +
    '<div class="live-row"><span class="live-num" id="live-num">0</span><span id="live-text">visitors in the last 5 minutes</span></div>' +
    '<div class="mini">' +
    '<div><span>Last recorded visit</span><b id="last-seen">—</b></div>' +
    '<div><span>Pageviews, all time</span><b id="total-views">0</b></div>' +
    '<div><span>Visitors, all time</span><b id="total-visitors">0</b></div>' +
    '<div><span>Clicks, all time</span><b id="total-clicks">0</b></div>' +
    '</div></article>' +
    '</section>' +

    '<section class="cols">' +
    '<article class="card"><h2>What people click</h2><p class="hint" id="clicks-hint">Buttons, WhatsApp, phone numbers and product enquiries</p><div class="barlist" id="clicks"></div></article>' +
    '<article class="card"><h2>Pages</h2><p class="hint">Most viewed pages in this range</p><div class="barlist" id="pages"></div></article>' +
    '</section>' +

    '<article class="card"><h2>Engagement</h2><p class="hint" id="eng-hint">From Google Analytics, last 14 days</p>' +
    '<div class="strip">' +
    cell('Sessions', 'eng-sessions') +
    cell('Average session', 'eng-avg') +
    cell('Engagement rate', 'eng-rate') +
    cell('Key events', 'eng-key') +
    '</div></article>' +

    '<section class="tricols">' +
    '<article class="card"><h2>Sources</h2><p class="hint">Where visitors come from</p><div class="barlist" id="referrers"></div></article>' +
    '<article class="card"><h2>Countries</h2><p class="hint">Visitor location</p><div class="barlist" id="countries"></div></article>' +
    '<article class="card"><h2>Devices</h2><p class="hint">How the site is being viewed</p><div class="barlist" id="devices"></div></article>' +
    '</section>' +

    '<article class="card"><h2>Website performance</h2><p class="hint">Real user measurements from visits in the last 120 days (75th percentile)</p><div class="vitals" id="vitals"></div></article>' +
    '</main>' +

    '<footer><span id="updated">Loading…</span><span><a href="/" target="_blank" rel="noreferrer">View website</a></span></footer>' +
    '<script src="/dashboard.js" defer></script>';

  return shell({ title: 'Owner dashboard — ' + BRAND, bodyClass: 'dash', css: DASH_CSS, body: body });
}

function cell(label, valueId) {
  return (
    '<div class="cell"><span class="lab">' + label + '</span>' +
    '<div class="num" id="' + valueId + '">—</div></div>'
  );
}

function kpi(label, valueId, deltaId) {
  return (
    '<div class="kpi"><span class="lab">' + label + '</span>' +
    '<div class="val" id="' + valueId + '">0</div>' +
    '<div class="delta" id="' + deltaId + '">&nbsp;</div></div>'
  );
}

module.exports = { dashboardPage, loginPage, setupPage };
