(function() {
  var el = null;
  var timer = 0;
  var remaining = 0;
  var startedAt = 0;
  var VARIANTS = { success: 'toast--success', error: 'toast--error', warning: 'toast--warning' };

  /* Trazados de Phosphor (MIT), los iconos del proyecto, escritos aquí en
     lugar de <use href="#i-ok"> porque cada página define solo los símbolos
     que usa: siete de las que cargan este archivo no tienen ninguno, y una
     referencia rota no pinta nada.
     Antes eran los caracteres ✓ ✕ ⚠ ℹ pegados delante del mensaje. Se
     dibujaban distinto en cada sistema, y sobre todo entraban en el texto que
     lee un lector de pantalla: el aviso empezaba por «marca de verificación»
     en vez de por lo que había pasado. */
  var ICONOS = {
    success: 'M40 144l40 40 96-104',
    error: 'M72 72l112 112M184 72L72 184',
    warning: 'M128 80v56M128 180a8 8 0 100 .1M24 200h208L128 24z',
    info: 'M120 120h8v56h8M128 84a6 6 0 100 .1'
  };
  var DEFAULT_MS = { error: 5000, warning: 4000 };

  /* El icono repite lo que el color ya dice y lo que el texto explica, así
     que va oculto para quien escucha la página. */
  function icono(variante) {
    var d = ICONOS[variante];
    if (!d) return null;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 256 256');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '18');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('class', 'toast-icon');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
    return svg;
  }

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

    var ico = icono(variant);
    if (ico) el.appendChild(ico);

    var span = document.createElement('span');
    /* Solo el mensaje: el icono ya no se cuela en lo que se lee en voz alta. */
    span.textContent = msg;
    el.appendChild(span);

    if (opts.dismissible !== false) {
      var btn = document.createElement('button');
      btn.className = 'toast-dismiss';
      btn.setAttribute('aria-label', 'Cerrar notificación');
      var x = icono('error');
      x.setAttribute('width', '14');
      x.setAttribute('height', '14');
      btn.appendChild(x);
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
