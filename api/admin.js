'use strict';

const { checkPassword, clearCookie, clientKey, isAuthed, isConfigured, issueSession, sessionCookie } = require('./_lib/auth');
const store = require('./_lib/supabase');
const { readBody, query } = require('./_lib/http');
const { dashboardPage, loginPage, setupPage } = require('./_lib/ui');

const LOGIN_ATTEMPTS = 8;
const LOGIN_WINDOW_SECONDS = 15 * 60;

function sendPage(res, status, markup, extraHeaders) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extraHeaders) {
    Object.keys(extraHeaders).forEach((name) => res.setHeader(name, extraHeaders[name]));
  }
  res.end(markup);
}

function sameOrigin(req) {
  const origin = req.headers.origin || req.headers.referer || '';
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch (err) {
    return false;
  }
}

async function throttleLogin(req) {
  if (!store.isConfigured()) return { blocked: false };
  try {
    const hits = await store.rateHit('login:' + clientKey(req), LOGIN_WINDOW_SECONDS);
    return { blocked: hits > LOGIN_ATTEMPTS };
  } catch (err) {
    return { blocked: false };
  }
}

module.exports = async (req, res) => {
  const url = query(req);

  if (req.method === 'POST') {
    let body;
    try {
      body = (await readBody(req, 2048)) || {};
    } catch (err) {
      body = {};
    }

    if (String(body.action || '') === 'logout') {
      sendPage(res, 200, loginPage({ message: 'You have been signed out.' }), { 'Set-Cookie': clearCookie() });
      return;
    }

    if (!sameOrigin(req)) {
      sendPage(res, 403, loginPage({ error: 'Request blocked: it did not come from this site.' }));
      return;
    }

    if (!isConfigured()) {
      sendPage(res, 503, setupPage('password'));
      return;
    }

    const limit = await throttleLogin(req);
    if (limit.blocked) {
      sendPage(res, 429, loginPage({ error: 'Too many attempts. Please wait 15 minutes and try again.' }));
      return;
    }

    if (!checkPassword(body.password)) {
      sendPage(res, 401, loginPage({ error: 'That password is not correct.' }));
      return;
    }

    res.statusCode = 303;
    res.setHeader('Location', '/admin');
    res.setHeader('Set-Cookie', sessionCookie(req, issueSession()));
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.end();
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.setHeader('Allow', 'GET, HEAD, POST');
    res.end();
    return;
  }

  if (!isConfigured()) {
    sendPage(res, 503, setupPage('password'));
    return;
  }

  if (!isAuthed(req)) {
    sendPage(res, 401, loginPage({}));
    return;
  }

  sendPage(res, 200, dashboardPage({}));
};
