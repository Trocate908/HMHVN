(function () {
  'use strict';

  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1') return;

  var state = { days: 14, data: null, loading: false };

  function el(id) {
    return document.getElementById(id);
  }

  function num(value) {
    var n = parseInt(value, 10);
    return isFinite(n) ? n : 0;
  }

  function fmt(value) {
    return num(value).toLocaleString('en-ZA');
  }

  function shortNum(value) {
    var n = num(value);
    if (n >= 1000000) return (Math.round(n / 100000) / 10) + 'm';
    if (n >= 1000) return (Math.round(n / 100) / 10) + 'k';
    return String(n);
  }

  function rate(clicks, views) {
    if (!views) return '0%';
    return Math.round((clicks / views) * 100) + '%';
  }

  function setText(id, value) {
    var node = el(id);
    if (node) node.textContent = value;
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clock(seconds) {
    var total = Math.max(0, Math.round(num(seconds)));
    var mins = Math.floor(total / 60);
    var secs = total % 60;
    return mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function shortDate(iso) {
    var parts = String(iso || '').split('-');
    if (parts.length !== 3) return '';
    return Number(parts[2]) + ' ' + (MONTHS[Number(parts[1]) - 1] || '');
  }

  function ago(iso) {
    if (!iso) return 'no visits yet';
    var t = new Date(iso).getTime();
    if (!isFinite(t)) return 'no visits yet';
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }

  function delta(id, today, before) {
    var node = el(id);
    if (!node) return;
    node.className = 'delta';
    if (!before && !today) {
      node.textContent = 'no activity yet';
      return;
    }
    if (!before) {
      node.textContent = 'first activity today';
      return;
    }
    var change = Math.round(((today - before) / before) * 100);
    if (change === 0) {
      node.textContent = 'same as yesterday';
      return;
    }
    node.className = 'delta ' + (change > 0 ? 'up' : 'down');
    node.textContent = (change > 0 ? '\u2191 ' : '\u2193 ') + Math.abs(change) + '% vs yesterday';
  }

  function niceMax(value) {
    if (value <= 4) return 4;
    var power = Math.pow(10, Math.floor(Math.log(value) / Math.LN10));
    var scaled = value / power;
    var step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
    return step * power;
  }

  function draw(series) {
    var canvas = el('chart');
    if (!canvas) return;
    var box = canvas.parentNode;
    var width = Math.max(280, box.clientWidth || 600);
    var height = 220;
    var dpr = Math.min(2, window.devicePixelRatio || 1);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = '100%';
    canvas.style.height = height + 'px';

    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    var padL = 42;
    var padR = 10;
    var padT = 14;
    var padB = 26;
    var innerW = Math.max(20, width - padL - padR);
    var innerH = height - padT - padB;
    var max = 4;
    var i;

    for (i = 0; i < series.length; i += 1) {
      max = Math.max(max, num(series[i].pageviews), num(series[i].visitors));
    }
    max = niceMax(max);

    ctx.font = '11px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
    ctx.textBaseline = 'middle';

    for (var g = 0; g <= 4; g += 1) {
      var y = padT + (innerH * g) / 4;
      ctx.strokeStyle = '#eceae1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, Math.round(y) + 0.5);
      ctx.lineTo(width - padR, Math.round(y) + 0.5);
      ctx.stroke();
      ctx.fillStyle = '#8a948c';
      ctx.textAlign = 'right';
      ctx.fillText(shortNum((max * (4 - g)) / 4), padL - 8, y);
    }

    function px(index) {
      if (series.length < 2) return padL + innerW / 2;
      return padL + (innerW * index) / (series.length - 1);
    }

    function py(value) {
      return padT + innerH - (num(value) / max) * innerH;
    }

    if (series.length) {
      ctx.beginPath();
      ctx.moveTo(px(0), py(series[0].pageviews));
      for (i = 1; i < series.length; i += 1) ctx.lineTo(px(i), py(series[i].pageviews));
      ctx.lineTo(px(series.length - 1), padT + innerH);
      ctx.lineTo(px(0), padT + innerH);
      ctx.closePath();
      var fill = ctx.createLinearGradient(0, padT, 0, padT + innerH);
      fill.addColorStop(0, 'rgba(184,151,90,.34)');
      fill.addColorStop(1, 'rgba(184,151,90,.02)');
      ctx.fillStyle = fill;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(px(0), py(series[0].pageviews));
      for (i = 1; i < series.length; i += 1) ctx.lineTo(px(i), py(series[i].pageviews));
      ctx.strokeStyle = '#b8975a';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.setLineDash([4, 4]);
      ctx.moveTo(px(0), py(series[0].visitors));
      for (i = 1; i < series.length; i += 1) ctx.lineTo(px(i), py(series[i].visitors));
      ctx.strokeStyle = '#0e2a1c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#8a948c';
      ctx.textAlign = 'center';
      var step = Math.max(1, Math.ceil(series.length / 7));
      for (i = 0; i < series.length; i += 1) {
        if (i % step !== 0 && i !== series.length - 1) continue;
        ctx.fillText(shortDate(series[i].date), Math.min(width - padR - 16, Math.max(padL + 16, px(i))), height - 8);
      }
    }
  }

  function bars(node, rows, options) {
    if (!node) return;
    node.textContent = '';
    if (!rows || !rows.length) {
      var empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = options && options.empty ? options.empty : 'No data yet.';
      node.appendChild(empty);
      return;
    }
    var total = 0;
    var i;
    for (i = 0; i < rows.length; i += 1) total += num(rows[i].count);
    for (i = 0; i < rows.length; i += 1) {
      var row = document.createElement('div');
      row.className = 'bar';

      var label = document.createElement('span');
      label.className = 'bl';
      label.textContent = (options && options.prettify ? options.prettify(rows[i].name) : rows[i].name) || '/';

      var track = document.createElement('span');
      track.className = 'bt';
      var fill = document.createElement('i');
      var pct = total ? Math.max(2, Math.round((num(rows[i].count) / total) * 100)) : 0;
      fill.style.width = pct + '%';
      track.appendChild(fill);

      var value = document.createElement('b');
      value.textContent = fmt(rows[i].count);

      row.appendChild(label);
      row.appendChild(track);
      row.appendChild(value);
      node.appendChild(row);
    }
  }

  function deviceName(name) {
    if (name === 'mobile') return 'Mobile';
    if (name === 'tablet') return 'Tablet';
    if (name === 'desktop') return 'Desktop';
    return name || 'Unknown';
  }

  function countryName(code) {
    if (!code || code === 'XX') return 'Unknown';
    if (String(code).length !== 2) return code;
    try {
      if (window.Intl && Intl.DisplayNames) {
        return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code;
      }
    } catch (err) {
      /* fall through */
    }
    return code;
  }

  function vitalsBlock(data) {
    var host = el('vitals');
    if (!host) return;
    host.textContent = '';
    var defs = [
      { key: 'lcp', label: 'LCP', unit: 's', scale: 0.001, digits: 2, note: 'Largest content paint' },
      { key: 'cls', label: 'CLS', unit: '', scale: 1, digits: 3, note: 'Layout shift' },
      { key: 'inp', label: 'INP', unit: 'ms', scale: 1, digits: 0, note: 'Interaction delay' },
      { key: 'ttfb', label: 'TTFB', unit: 's', scale: 0.001, digits: 2, note: 'Server response' }
    ];

    defs.forEach(function (def) {
      var info = (data && data.vitals && data.vitals[def.key]) || { p75: null, samples: 0, rating: 'unknown' };
      var cell = document.createElement('div');
      cell.className = 'vital';

      var lab = document.createElement('div');
      lab.className = 'lab';
      var labText = document.createElement('span');
      labText.textContent = def.label;
      var chip = document.createElement('span');
      chip.className = 'rate ' + (info.rating || 'unknown');
      chip.textContent = info.p75 === null ? 'no data' : info.rating === 'ok' ? 'needs work' : info.rating;
      lab.appendChild(labText);
      lab.appendChild(chip);

      var value = document.createElement('div');
      value.className = 'num';
      if (info.p75 === null) {
        value.textContent = '—';
      } else {
        value.textContent = (info.p75 * def.scale).toFixed(def.digits);
        if (def.unit) {
          var em = document.createElement('em');
          em.textContent = def.unit;
          value.appendChild(em);
        }
      }

      var note = document.createElement('div');
      note.className = 'note';
      note.textContent = def.note + (info.samples ? ' · ' + fmt(info.samples) + ' samples' : '');

      cell.appendChild(lab);
      cell.appendChild(value);
      cell.appendChild(note);
      host.appendChild(cell);
    });
  }

  function applyNotice(data, notice) {
    var sources = data.sources || {};
    var analytics = sources.analytics || {};
    var database = sources.firstParty || {};
    notice.hidden = false;
    notice.className = 'notice warn';
    if (!analytics.configured && !database.configured) {
      notice.innerHTML =
        'Nothing is connected yet, so no numbers are being recorded. Add <code>ADMIN_PASSWORD</code>, <code>SUPABASE_URL</code> and <code>SUPABASE_SERVICE_ROLE_KEY</code> in Vercel, then redeploy.';
      return;
    }
    if (analytics.configured && !analytics.ok) {
      notice.innerHTML =
        'Google Analytics could not be read' +
        (analytics.error ? ' (' + esc(analytics.error) + ')' : '') +
        '. Check <code>GA4_PROPERTY_ID</code> and that the service account is a Viewer on that property. The site tracker numbers are shown below meanwhile.';
      return;
    }
    if (!analytics.configured) {
      notice.innerHTML =
        'Live Google Analytics figures are not connected yet. Add <code>GA4_PROPERTY_ID</code> and <code>GA_SERVICE_ACCOUNT_JSON</code> in Vercel to read visitors, pageviews, sources and engagement straight from your GA4 property. Until then these numbers come from the site tracker.';
      return;
    }
    if (data.anyData === false) {
      notice.className = 'notice';
      notice.textContent =
        'Google Analytics is connected but has no activity for this range yet. Open the website in a browser and this page will fill in within a minute.';
      return;
    }
    notice.hidden = true;
    notice.textContent = '';
  }

  function render() {
    var data = state.data || {};
    var today = data.today || { pageviews: 0, visitors: 0, clicks: 0 };
    var yesterday = data.yesterday || { pageviews: 0, visitors: 0, clicks: 0 };
    var totals = data.totals || { pageviews: 0, clicks: 0, visitors: 0 };
    var notice = el('notice');

    if (notice) applyNotice(data, notice);

    setText('k-visitors', fmt(today.visitors));
    setText('k-views', fmt(today.pageviews));
    setText('k-clicks', fmt(today.clicks));
    setText('k-rate', rate(num(today.clicks), num(today.pageviews)));

    delta('k-visitors-d', num(today.visitors), num(yesterday.visitors));
    delta('k-views-d', num(today.pageviews), num(yesterday.pageviews));
    delta('k-clicks-d', num(today.clicks), num(yesterday.clicks));
    delta('k-rate-d', num(today.pageviews) ? num(today.clicks) / num(today.pageviews) : 0, num(yesterday.pageviews) ? num(yesterday.clicks) / num(yesterday.pageviews) : 0);

    setText('live-num', fmt(data.live));
    setText('live-text', data.liveLabel || 'visitors in the last 5 minutes');
    setText('live-pill', num(data.live) === 1 ? '1 visitor now' : fmt(data.live) + ' visitors now');
    setText('last-seen', ago(data.lastSeen));
    setText('total-views', fmt(totals.pageviews));
    setText('total-visitors', fmt(totals.visitors));
    setText('total-clicks', fmt(totals.clicks));

    var eng = data.engagement || null;
    setText('eng-sessions', eng ? fmt(eng.sessions) : '\u2014');
    setText('eng-avg', eng ? clock(eng.avgSessionSeconds) : '\u2014');
    setText('eng-rate', eng && typeof eng.engagementRate === 'number' ? Math.round(eng.engagementRate * 1000) / 10 + '%' : '\u2014');
    setText('eng-key', eng ? fmt(eng.keyEvents) : '\u2014');
    setText('eng-hint', eng ? 'From Google Analytics, last ' + state.days + ' days' : 'Google Analytics is not connected yet');
    var provider =
      data.sources && data.sources.analytics && data.sources.analytics.ok ? 'Google Analytics' : 'the site tracker';
    setText('range-hint', 'Pageviews and visitors from ' + provider + ', last ' + state.days + ' days');
    setText('updated', 'Updated ' + new Date().toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' }));

    draw(data.series || []);
    bars(el('clicks'), data.clicks || [], { empty: 'No clicks recorded yet.' });
    bars(el('pages'), data.pages || [], { empty: 'No pageviews recorded yet.' });
    bars(el('referrers'), data.referrers || [], { prettify: function (name) { return name; }, empty: 'No external sources yet.' });
    bars(el('countries'), data.countries || [], { prettify: countryName, empty: 'No location data yet.' });
    bars(el('devices'), data.devices || [], { prettify: deviceName, empty: 'No device data yet.' });
    vitalsBlock(data);
  }

  function load() {
    if (state.loading) return;
    state.loading = true;
    fetch('/api/stats?days=' + state.days, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (res) {
        if (res.status === 401) {
          window.location.href = '/admin';
          throw new Error('signed out');
        }
        if (!res.ok) throw new Error('stats unavailable');
        return res.json();
      })
      .then(function (data) {
        state.data = data;
        state.loading = false;
        render();
      })
      .catch(function (err) {
        state.loading = false;
        var notice = el('notice');
        if (notice && err && err.message !== 'signed out') {
          notice.hidden = false;
          notice.className = 'notice warn';
          notice.textContent = 'Could not load the numbers. Check the connection and refresh.';
        }
      });
  }

  var seg = el('seg');
  if (seg) {
    seg.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-d]');
      if (!button) return;
      state.days = parseInt(button.getAttribute('data-d'), 10) || 14;
      Array.prototype.forEach.call(seg.querySelectorAll('button'), function (node) {
        var on = node === button;
        node.classList.toggle('on', on);
        if (on) node.setAttribute('aria-pressed', 'true');
        else node.removeAttribute('aria-pressed');
      });
      load();
    });
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (state.data) draw(state.data.series || []);
    }, 150);
  });

  load();
  setInterval(load, 60000);
})();
