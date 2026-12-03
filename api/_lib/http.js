'use strict';

function parseMaybe(raw) {
  if (!raw) return {};
  const text = String(raw).trim();
  if (!text) return {};
  if (text.charAt(0) === '{' || text.charAt(0) === '[') {
    try {
      return JSON.parse(text);
    } catch (err) {
      return null;
    }
  }
  const out = {};
  new URLSearchParams(text).forEach((value, k) => {
    out[k] = value;
  });
  return out;
}

async function readBody(req, limit = 8192) {
  const existing = req.body;
  if (existing && typeof existing === 'object' && !Buffer.isBuffer(existing)) return existing;
  if (typeof existing === 'string') return parseMaybe(existing);
  if (Buffer.isBuffer(existing)) return parseMaybe(existing.toString('utf8'));

  const chunks = [];
  let size = 0;
  await new Promise((resolve, reject) => {
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', resolve);
    req.on('error', reject);
  });
  return parseMaybe(Buffer.concat(chunks).toString('utf8'));
}

function query(req) {
  try {
    return new URL(req.url || '/', 'https://homehaven.local');
  } catch (err) {
    return new URL('https://homehaven.local/');
  }
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.end(JSON.stringify(body));
}

function html(res, status, body, headers) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (headers) {
    Object.keys(headers).forEach((name) => res.setHeader(name, headers[name]));
  }
  res.end(body);
}

module.exports = { html, json, parseMaybe, query, readBody };
