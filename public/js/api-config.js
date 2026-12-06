// Cầu nối API & WebSocket khi tách Frontend (Firebase Hosting) và Backend SCADA (Render).
// Chạy localhost / Render same-origin -> tự động dùng relative path ('').
// Ghi đè nhanh qua URL: ?api=https://your-service.onrender.com (hoặc ?api=reset để xóa).
(function () {
  if (typeof window === 'undefined') return;

  const STORAGE_KEY = 'aquaharvest_api_base';
  const DEFAULT_RENDER_API_BASE = 'https://aquaharvest-scada-api.onrender.com';
  const normalize = (u) => String(u || '').trim().replace(/\/+$/, '');

  try {
    const param = new URLSearchParams(window.location.search).get('api');
    if (param === 'reset' || param === 'local') {
      window.localStorage.removeItem(STORAGE_KEY);
    } else if (param && /^https?:\/\//i.test(param)) {
      window.localStorage.setItem(STORAGE_KEY, normalize(param));
    }
  } catch (_) {}

  let stored = '';
  try { stored = window.localStorage.getItem(STORAGE_KEY) || ''; } catch (_) {}

  const isFirebaseHost = /(?:^|\.)(?:web\.app|firebaseapp\.com)$/i.test(window.location.hostname);
  const apiBase = normalize(stored || window.AQUAHARVEST_API_BASE || (isFirebaseHost ? DEFAULT_RENDER_API_BASE : ''));

  window.AQUAHARVEST_API_BASE = apiBase;
  window.apiUrl = (p) => (apiBase && typeof p === 'string' && p.startsWith('/api/')) ? apiBase + p : p;
  if (!apiBase) return;

  const wsBase = apiBase.replace(/^http/i, 'ws');

  // Rewrite REST /api/* calls
  const nativeFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return nativeFetch(apiBase + input, init);
    }
    return nativeFetch(input, init);
  };

  // Rewrite WebSocket /ws/* calls targeting same-origin host
  const NativeWS = window.WebSocket;
  window.WebSocket = function (url, protocols) {
    let target = url;
    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.host === window.location.host && parsed.pathname.startsWith('/ws/')) {
        target = wsBase + parsed.pathname + parsed.search;
      }
    } catch (_) {}
    return protocols !== undefined ? new NativeWS(target, protocols) : new NativeWS(target);
  };
  window.WebSocket.prototype = NativeWS.prototype;
  window.WebSocket.CONNECTING = NativeWS.CONNECTING;
  window.WebSocket.OPEN = NativeWS.OPEN;
  window.WebSocket.CLOSING = NativeWS.CLOSING;
  window.WebSocket.CLOSED = NativeWS.CLOSED;

  // Rewrite <a href="/api/..."> links (CSV export, print report)
  const rewriteLinks = () => {
    document.querySelectorAll('a[href^="/api/"]').forEach((a) => {
      const raw = a.getAttribute('href');
      if (raw) a.setAttribute('href', apiBase + raw);
    });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', rewriteLinks, { once: true });
  } else {
    rewriteLinks();
  }
  document.addEventListener('click', (e) => {
    const a = e.target && e.target.closest ? e.target.closest('a[href^="/api/"]') : null;
    if (a) a.setAttribute('href', apiBase + a.getAttribute('href'));
  }, true);
})();
