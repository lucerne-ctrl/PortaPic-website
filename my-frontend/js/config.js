// Frontend API & Local Dev Clean-URL Compatibility Configuration
(function () {
  const host = window.location.hostname;
  const isLocal =
    !host ||
    host === 'localhost' ||
    host === '127.0.0.1' ||
    window.location.protocol === 'file:';

  const localHost = host === '127.0.0.1' ? '127.0.0.1' : 'localhost';
  const API_BASE_URL = isLocal
    ? `http://${localHost}:3000/api`
    : '/api';

  const LOCAL_PAGE_MAP = {
    '/': 'index.html',
    '/booking': 'booking.html',
    '/custom-frame': 'custom-frame.html',
    '/simulasi': 'simulasi.html',
    '/confirmation': 'confirmation.html',
    '/admin': 'admin.html',
  };

  function resolveUrl(cleanPath) {
    if (!isLocal || !cleanPath || typeof cleanPath !== 'string') return cleanPath;
    if (!cleanPath.startsWith('/') || cleanPath.startsWith('//')) return cleanPath;

    const match = /^(\/[^?#]*)(\?[^#]*)?(#.*)?$/.exec(cleanPath);
    if (!match) return cleanPath;
    const base = match[1].replace(/\/+$/, '') || '/';
    const query = match[2] || '';
    const hash = match[3] || '';
    const mapped = LOCAL_PAGE_MAP[base];
    return mapped ? `${mapped}${query}${hash}` : cleanPath;
  }

  window.PORTAPIC_CONFIG = {
    API_BASE_URL,
    isLocal,
    resolveUrl,
  };

  // Start prefetching full schedule immediately on pages with a public calendar (before DOMContentLoaded / load)
  if (document.getElementById('cal-grid') || document.getElementById('bcal-grid')) {
    window.PORTAPIC_SCHEDULE_PROMISE = fetch(`${API_BASE_URL}/schedule?all=true`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }

  // On local Live Server, rewrite clean-URL links (/booking, /, /#paket, etc.) to *.html automatically
  if (isLocal) {
    function rewriteLocalAnchors() {
      document.querySelectorAll('a[href^="/"]').forEach((anchor) => {
        const href = anchor.getAttribute('href');
        if (!href || href.startsWith('//')) return;
        const resolved = resolveUrl(href);
        if (resolved !== href) anchor.setAttribute('href', resolved);
      });
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', rewriteLocalAnchors);
    } else {
      rewriteLocalAnchors();
    }

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//')) return;
      const resolved = resolveUrl(href);
      if (resolved !== href) {
        e.preventDefault();
        if (window.PORTAPIC_TRANSITION && window.PORTAPIC_TRANSITION.go) {
          window.PORTAPIC_TRANSITION.go(resolved);
        } else {
          window.location.href = resolved;
        }
      }
    });
  }
})();
