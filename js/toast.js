(function() {
  var el = null;
  var timer = 0;
  var remaining = 0;
  var startedAt = 0;
  var VARIANTS = { success: 'toast--success', error: 'toast--error', warning: 'toast--warning' };
  var ICONS = { success: '✓ ', error: '✕ ', warning: '⚠ ', info: 'ℹ ' };
  var DEFAULT_MS = { error: 5000, warning: 4000 };

  function ensureEl() {
    if (!el) {
      el = document.createElement('div');
      el.className = 'lofti-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.addEventListener('mouseenter', pause);
      el.addEventListener('mouseleave', resume);
      el.addEventListener('focusin', pause);
      el.addEventListener('focusout', resume);
      document.body.appendChild(el);
    }
    return el;
  }

  function pause() {
    if (timer) { clearTimeout(timer); remaining = Math.max(remaining - (Date.now() - startedAt), 500); timer = 0; }
  }

  function resume() {
    if (!timer && remaining > 0) { startedAt = Date.now(); timer = setTimeout(dismiss, remaining); }
  }

  function dismiss() {
    if (el) { el.classList.remove('show'); clearTimeout(timer); timer = 0; remaining = 0; }
  }

  function onKey(e) { if (e.key === 'Escape' && el && el.classList.contains('show')) dismiss(); }
  document.addEventListener('keydown', onKey);

  window.loftiToast = function(msg, msOrOpts) {
    var opts = typeof msOrOpts === 'object' ? msOrOpts : { duration: msOrOpts };
    var variant = opts.variant || '';
    var ms = opts.duration || DEFAULT_MS[variant] || 3000;

    ensureEl();
    clearTimeout(timer);

    el.className = 'lofti-toast';
    if (VARIANTS[variant]) el.classList.add(VARIANTS[variant]);

    el.innerHTML = '';
    el.onclick = dismiss;
    var prefix = ICONS[variant] || '';
    var span = document.createElement('span');
    span.textContent = prefix + msg;
    el.appendChild(span);

    if (opts.dismissible !== false) {
      var btn = document.createElement('button');
      btn.className = 'toast-dismiss';
      btn.setAttribute('aria-label', 'Cerrar notificación');
      btn.textContent = '✕';
      btn.onclick = function(e) { e.stopPropagation(); dismiss(); };
      el.appendChild(btn);
    }

    el.classList.add('show');
    remaining = ms;
    startedAt = Date.now();
    timer = setTimeout(dismiss, ms);
  };

  window.loftiToast.dismiss = dismiss;
})();
