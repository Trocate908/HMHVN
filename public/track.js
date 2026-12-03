(function () {
  'use strict';

  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.msDoNotTrack === '1') return;

  var sentVitals = false;

  function post(payload) {
    try {
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon('/api/track', blob)) return;
      }
      fetch('/api/track', {
        method: 'POST',
        body: body,
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        keepalive: true,
        credentials: 'omit'
      }).catch(function () {});
    } catch (err) {
      /* analytics must never break the page */
    }
  }

  function text(node) {
    return (node && node.textContent ? node.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function labelFor(node) {
    if (node.dataset && node.dataset.track) return node.dataset.track;

    var href = node.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) return 'Phone call';
    if (/wa\.me|whatsapp\.com/i.test(href)) return 'WhatsApp';
    if (href.indexOf('mailto:') === 0) return 'Email';
    if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl/i.test(href)) return 'Directions';
    if (/facebook\.com/i.test(href)) return 'Facebook';
    if (/instagram\.com/i.test(href)) return 'Instagram';

    if (node.closest && node.closest('.vf')) return 'Showroom video';
    if (node.classList.contains('g')) return 'Gallery photo';
    if (node.classList.contains('add')) return 'Add to enquiry list';
    if (node.classList.contains('ask')) return 'Product enquiry';
    if (node.classList.contains('btn')) {
      var btn = text(node);
      return btn ? 'Button: ' + btn : 'Button';
    }
    if (node.closest && node.closest('nav')) {
      var nav = text(node);
      return nav ? 'Menu: ' + nav : 'Menu';
    }
    if (node.closest && node.closest('.filters')) {
      var filter = text(node);
      return filter ? 'Filter: ' + filter : 'Filter';
    }
    return '';
  }

  post({ t: 'pv', p: window.location.pathname, r: document.referrer || '' });

  document.addEventListener(
    'click',
    function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var node = target.closest('a,button,.g,.vf');
      if (!node) return;
      var label = labelFor(node);
      if (!label) return;
      post({ t: 'click', k: label, p: window.location.pathname });
    },
    { capture: true, passive: true }
  );

  var lcp = 0;
  var cls = 0;
  var inp = 0;

  try {
    if ('PerformanceObserver' in window) {
      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (entry) {
          if (entry.startTime > lcp) lcp = entry.startTime;
        });
      }).observe({ type: 'largest-contentful-paint', buffered: true });

      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (entry) {
          if (!entry.hadRecentInput) cls += entry.value;
        });
      }).observe({ type: 'layout-shift', buffered: true });

      new PerformanceObserver(function (list) {
        list.getEntries().forEach(function (entry) {
          if (entry.duration > inp) inp = entry.duration;
        });
      }).observe({ type: 'event', durationThreshold: 104, buffered: true });
    }
  } catch (err) {
    /* older browsers simply skip vitals */
  }

  function ttfb() {
    try {
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (nav && nav.responseStart) return Math.round(nav.responseStart);
    } catch (err) {
      /* ignore */
    }
    return 0;
  }

  function flush() {
    if (sentVitals) return;
    sentVitals = true;
    if (!lcp && !cls && !inp && !ttfb()) return;
    post({
      t: 'vitals',
      lcp: Math.round(lcp),
      cls: Math.round(cls * 1000) / 1000,
      inp: Math.round(inp),
      ttfb: ttfb()
    });
  }

  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flush();
  });
  setTimeout(flush, 15000);
})();
