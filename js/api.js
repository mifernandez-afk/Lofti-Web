(function() {
  function csrf() {
    var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  window.loftiApi = function(url, opts) {
    opts = opts || {};
    opts.credentials = 'include';
    var method = (opts.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      if (!opts.headers) opts.headers = {};
      opts.headers['x-csrf-token'] = csrf();
    }
    return fetch(url, opts);
  };
})();
