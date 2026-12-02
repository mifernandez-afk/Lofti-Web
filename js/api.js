(function() {
  'use strict';
  var _fetch = window.fetch.bind(window);

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function loftiFetch(url, opts) {
    if (typeof url === 'string' && url.indexOf('/api/') === 0) {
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
    return _fetch(url, opts);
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
