(function() {
  'use strict';
  var _fetch = window.fetch.bind(window);

  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function isDemo() {
    return !!(window.LOFTI_SESSION && window.LOFTI_SESSION.isDemo());
  }

  function blocked(url) {
    var err = new Error('Llamada a la API bloqueada en modo demostración: ' + url);
    err.name = 'LoftiDemoBlocked';
    return Promise.reject(err);
  }

  function loftiFetch(url, opts) {
    var isApi = typeof url === 'string' && url.indexOf('/api/') === 0;

    /* En modo demostración ninguna operación toca el backend real: ni lectura,
       ni escritura, ni autenticación, pagos, firma o verificación de identidad.
       Las páginas deben usar LOFTI_DEMO_SERVICE. */
    if (isApi && isDemo()) return blocked(url);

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
        /* Un 401 del backend real no debe cerrar una sesión de demostración. */
        if (!isAuthEndpoint && !isDemo()) {
          if (window.LOFTI_GATE) window.LOFTI_GATE.clearSessionOnly();
          else localStorage.removeItem('lofti-role');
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
    /* Una llamada bloqueada en demo es esperada: se registra, no se alarma. */
    if (e.reason && e.reason.name === 'LoftiDemoBlocked') {
      console.warn(e.reason.message);
      e.preventDefault();
      return;
    }
    console.error('Unhandled rejection:', e.reason);
    if (typeof loftiToast === 'function') {
      loftiToast('Ocurrió un error inesperado.', 4000);
    }
  });
})();
