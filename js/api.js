(function() {
  'use strict';
  var _fetch = window.fetch.bind(window);

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function loftiFetch(url, opts) {
    var isApi = typeof url === 'string' && url.indexOf('/api/') === 0;
    if (isApi) {
      opts = Object.assign({}, opts);
      if (!opts.credentials) opts.credentials = 'include';
      var method = (opts.method || 'GET').toUpperCase();
      if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        opts.headers = Object.assign({}, opts.headers);
        if (!opts.headers['x-csrf-token']) {
          opts.headers['x-csrf-token'] = csrf();
        }
      }
    }
    return _fetch(url, opts).then(function(res) {
      if (isApi && res.status === 401) {
        var isAuthEndpoint = /\/api\/auth\/(login|register|change-password)/.test(url);
        if (!isAuthEndpoint) {
          localStorage.removeItem('lofti-role');
          if (window.location.pathname !== '/puerta' && window.location.pathname !== '/puerta.html') {
            window.location.replace('/puerta');
          }
        }
      }
      return res;
    }, function(err) {
      if (err && err.name === 'AbortError') throw err;
      if (isApi && typeof loftiToast === 'function') {
        loftiToast('Error de conexión. Verifica tu internet.', 4000);
      }
      throw err;
    });
  }

  window.fetch = loftiFetch;
  window.loftiApi = loftiFetch;

  window.addEventListener('unhandledrejection', function(e) {
    if (e.reason && e.reason.name === 'AbortError') return;
    console.error('Unhandled rejection:', e.reason);
    if (typeof loftiToast === 'function') {
      loftiToast('Ocurrió un error inesperado.', 4000);
    }
  });
})();
