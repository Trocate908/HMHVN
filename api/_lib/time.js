'use strict';

// Home Haven trades in South Africa: every "day" follows Africa/Johannesburg
// (UTC+2 all year, no daylight saving).
const OFFSET_MS = 2 * 60 * 60 * 1000;

function saDay(date = new Date()) {
  return new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

function saDays(count, from = new Date()) {
  const out = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    out.push(saDay(new Date(from.getTime() - i * 24 * 60 * 60 * 1000)));
  }
  return out;
}

module.exports = { saDay, saDays };
