(function() {
  var el = null;
  var timer = 0;
  window.loftiToast = function(msg, ms) {
    if (!el) {
      el = document.createElement('div');
      el.className = 'lofti-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    clearTimeout(timer);
    el.textContent = msg;
    el.classList.add('show');
    timer = setTimeout(function() { el.classList.remove('show'); }, ms || 3000);
  };
})();
