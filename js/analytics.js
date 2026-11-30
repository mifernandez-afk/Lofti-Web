window._esc=function(s){if(typeof s!=='string')return s;return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');};
(function () {
  window.dataLayer = window.dataLayer || [];
  var track = function(event, props) { window.dataLayer.push(Object.assign({ event: event }, props || {})); };
  window._loftiTrack = track;
  document.addEventListener('click', function(e) { var el = e.target.closest('[data-track]'); if (el) track('cta_click', { id: el.dataset.track, role: el.dataset.role || null }); });
  var last = 'top';
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es) { es.forEach(function(en) { if (en.isIntersecting && en.target.id) { last = en.target.id; track('section_view', { id: en.target.id }); } }); }, { threshold: .35 });
    document.querySelectorAll('main section[id]').forEach(function(s) { io.observe(s); });
  }
  addEventListener('pagehide', function() { track('page_exit', { last_section: last }); });
})();
