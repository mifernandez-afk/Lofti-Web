(function() {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  var form = document.getElementById('pub-form');
  if (!form) return;

  var stepsEl = document.getElementById('pub-steps');
  var backBtn = document.getElementById('pub-back');
  var nextBtn = document.getElementById('pub-next');
  var pubBtn = document.getElementById('pub-publish');
  var errorEl = document.getElementById('pub-error');
  var savedEl = document.getElementById('pub-saved');
  var moneyEl = document.getElementById('pub-money');
  var reviewEl = document.getElementById('pub-review');

  var STEPS = ['Qué publicas', 'Características', 'Condiciones', 'Descripción', 'Revisar'];
  var LAST = STEPS.length;
  var step = 1;
  var draftId = null;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3000); }

  var MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  function humanDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '—';
    return Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1];
  }

  /* En modo real manda js/publicar-real.js, que dibuja su propio formulario
     contra la API. Este asistente es el de la demostración y se aparta sin
     tocar el formulario: si pintara aquí su estado vacío, borraría lo que el
     otro acaba de poner. */
  if (SESSION && typeof SESSION.isReal === 'function' && SESSION.isReal()) return;

  if (!isDemo) {
    form.innerHTML = '<div class="empty-state"><h2 class="h3">Disponible al iniciar sesión</h2>'
      + '<p>Publicar una propiedad requiere una cuenta de propietario.</p>'
      + '<a class="btn btn-brand" href="registro.html">Ingresar</a></div>';
    if (stepsEl) stepsEl.remove();
    return;
  }

  /* ── Campos por paso ────────────────────────────────────────────────── */
  /* La clave interna no se muestra: «habitacion» no es como se dice. */
  var TIPOS = {
    departamento: 'Departamento',
    casa: 'Casa',
    habitacion: 'Pieza o habitación'
  };

  var FIELDS = {
    1: [
      { id: 'pub-title',  key: 'titulo', label: 'título', required: true },
      { id: 'pub-type',   key: 'tipo',   label: 'tipo de propiedad', required: true },
      { id: 'pub-comuna', key: 'comuna', label: 'comuna', required: true },
      { id: 'pub-sector', key: 'sector' }
    ],
    2: [
      { id: 'pub-rooms', key: 'piezas', label: 'dormitorios', required: true, number: true, min: 1 },
      { id: 'pub-baths', key: 'banos',  label: 'baños', required: true, number: true, min: 1 },
      { id: 'pub-size',  key: 'm2',     number: true },
      { id: 'pub-amoblado', key: 'amoblado', bool: true }
    ],
    3: [
      { id: 'pub-price', key: 'precio', label: 'arriendo mensual', required: true, number: true, min: 50000 },
      { id: 'pub-gc',    key: 'gastosComunes', number: true },
      { id: 'pub-avail', key: 'disponible', label: 'fecha de disponibilidad', required: true }
    ],
    4: [
      { id: 'pub-desc', key: 'descripcion' }
    ],
    5: []
  };

  function valueOf(f) {
    var input = document.getElementById(f.id);
    if (!input) return null;
    var raw = String(input.value || '').trim();
    if (f.bool) return raw === 'true';
    if (f.number) return raw === '' ? 0 : Number(raw);
    return raw;
  }

  function collect(n) {
    var out = {};
    (FIELDS[n] || []).forEach(function (f) { out[f.key] = valueOf(f); });
    return out;
  }

  function validate(n) {
    var problems = [];
    (FIELDS[n] || []).forEach(function (f) {
      var input = document.getElementById(f.id);
      if (!input) return;
      clearError(input);
      var v = valueOf(f);
      if (f.required && (v === '' || v === 0 || v == null)) {
        problems.push('Falta ' + f.label + '.');
        markError(input, 'Falta ' + f.label);
        return;
      }
      if (f.number && f.min && v && v < f.min) {
        problems.push(f.label.charAt(0).toUpperCase() + f.label.slice(1) + ': el mínimo es ' + fmt(f.min) + '.');
        markError(input, 'El mínimo es ' + fmt(f.min));
      }
    });
    return problems;
  }

  /* Cada campo con su propio mensaje. Antes los tres apuntaban con
     aria-describedby al mismo nodo del resumen, así que enfocar el select de
     comuna leía «Falta título. Falta tipo de propiedad. Falta comuna.»: tres
     errores, uno de ellos el suyo, y había que adivinar cuál. El resumen al pie
     se queda, que es lo que ve quien mira la pantalla. */
  function markError(input, msg) {
    input.setAttribute('aria-invalid', 'true');
    input.classList.add('prf-input--error');
    if (!msg) { input.setAttribute('aria-describedby', 'pub-error'); return; }
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (!span) {
      span = document.createElement('span');
      span.id = id;
      span.className = 'field-error';
      span.setAttribute('role', 'alert');
      input.parentNode.insertBefore(span, input.nextSibling);
    }
    span.textContent = msg;
    input.setAttribute('aria-describedby', id);
  }
  function clearError(input) {
    var span = document.getElementById(input.id + '-error');
    if (span) span.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    input.classList.remove('prf-input--error');
  }
  function showError(msgs) {
    if (!errorEl) return;
    if (!msgs || !msgs.length) { errorEl.hidden = true; errorEl.textContent = ''; return; }
    errorEl.hidden = false;
    errorEl.textContent = msgs.join(' ');
    /* Con los campos vacíos, el resumen se escribía a 958px del borde
       superior, fuera de pantalla, y el foco se quedaba donde estaba:
       pulsar «Continuar» no parecía hacer nada. */
    var primero = document.querySelector('.prf-input--error');
    if (primero) { primero.focus({ preventScroll: true }); }
    (primero || errorEl).scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  /* ── Borrador: se guarda al avanzar, no al final ────────────────────── */
  function saveStep(n) {
    var fields = collect(n);
    if (!draftId) {
      var created = SERVICE.createDraft(fields);
      draftId = created.id;
      refrescarEnlaceDeFotos();
      return true;
    }
    var r = SERVICE.updateProperty(draftId, fields);
    if (!r.ok) { showError([r.error]); return false; }
    return true;
  }

  /* El enlace a las fotografías no puede ser fijo: la pantalla de fotos tiene
     que saber de qué borrador son. Sin borrador todavía, se crea uno vacío al
     pulsar, que es lo que hace falta para tener un identificador. */
  function refrescarEnlaceDeFotos() {
    var a = document.getElementById('pub-fotos-link');
    var estado = document.getElementById('pub-fotos-estado');
    if (a && draftId) a.href = 'subir-fotos?propiedad=' + encodeURIComponent(draftId);
    if (!estado) return;
    var p = draftId ? SERVICE.property(draftId) : null;
    var n = p && Array.isArray(p.fotos) ? p.fotos.length : 0;
    if (!draftId) { estado.textContent = ''; return; }
    var reglas = window.LOFTI_FOTOS_REGLAS;
    var r = reglas ? reglas.revisarFotosDeAviso(p ? p.fotos : []) : { ok: false, error: '' };
    estado.textContent = r.ok
      ? 'Tienes ' + n + ' fotografías y una portada elegida.'
      : r.error;
  }

  function noteSaved() {
    if (!savedEl) return;
    savedEl.textContent = 'Borrador guardado';
    setTimeout(function () { if (savedEl) savedEl.textContent = ''; }, 2500);
  }

  /* ── Pintado ────────────────────────────────────────────────────────── */
  /* La lista de pasos se ve pero no se oye: cambiar de paso no anunciaba
     nada. El texto vive en un role="status", así que el lector de pantalla
     lee «Paso 3 de 5 · Condiciones» al avanzar. */
  function renderProgress() {
    var bar = document.getElementById('pub-progress');
    var txt = document.getElementById('pub-progress-text');
    if (bar) { bar.value = step; bar.max = LAST; }
    if (txt) txt.textContent = 'Paso ' + step + ' de ' + LAST + ' · ' + STEPS[step - 1];
    /* El paisaje solo acompaña al primer paso. Va aquí y no en un escuchador
       propio porque esta función ya corre en cada cambio de paso, incluidos
       los borradores recuperados y la navegación hacia atrás: un segundo
       contador del estado se desincroniza del primero tarde o temprano. */
    var paisaje = document.querySelector('.lofti-vista.publicar .ciudad');
    if (paisaje) paisaje.hidden = step !== 1;
  }

  function renderSteps() {
    renderProgress();
    if (!stepsEl) return;
    stepsEl.innerHTML = STEPS.map(function (label, i) {
      var n = i + 1;
      var cls = n < step ? 'done' : (n === step ? 'active' : '');
      return '<li class="' + cls + '"' + (n === step ? ' aria-current="step"' : '') + '>' + esc(label) + '</li>';
    }).join('');
  }

  function renderMoney() {
    if (!moneyEl) return;
    var price = valueOf({ id: 'pub-price', key: 'precio', number: true });
    if (!price) { moneyEl.innerHTML = ''; return; }
    var q = SERVICE.quote(price, 'debit');
    moneyEl.innerHTML = '<dt>El inquilino paga cada mes</dt><dd>' + fmt(q.tenantTotalClp) + '</dd>'
      + '<dt>Tú recibes, con débito</dt><dd>' + fmt(q.ownerNetClp) + '</dd>'
      + '<dt>Comisión Lofti</dt><dd>' + fmt(q.ownerFeeClp) + '</dd>'
      + '<dt>Comisión de la pasarela</dt><dd>' + fmt(q.gatewayFeeClp) + '</dd>';
  }

  function renderReview() {
    if (!reviewEl) return;
    var p = draftId ? SERVICE.property(draftId) : null;
    if (!p) { reviewEl.innerHTML = '<p class="muted">Completa los pasos anteriores.</p>'; return; }
    var q = SERVICE.quoteOrNull(p.precio, 'debit');
    reviewEl.innerHTML = '<dl class="neg-quote">'
      + row('Título', p.titulo)
      + row('Tipo', TIPOS[p.tipo] || p.tipo)
      + row('Comuna', p.comuna + (p.sector ? ' · ' + p.sector : ''))
      + row('Dormitorios', String(p.piezas))
      + row('Baños', String(p.banos))
      + row('Superficie', p.m2 ? p.m2 + ' m²' : 'Sin indicar')
      + row('Amoblado', p.amoblado ? 'Sí' : 'No')
      + row('Arriendo', fmt(p.precio || 0))
      /* 0 es «no tiene», null es «sin indicar». Ver contratos.js. */
      + row('Gastos comunes', p.gastosComunes == null ? 'Sin indicar' : fmt(p.gastosComunes))
      + row('Disponible desde', humanDate(p.disponible))
      + row('Fotos', (p.photos && p.photos.length) ? String(p.photos.length) : 'Sin fotografías')
      + row('Tú recibes', q ? fmt(q.ownerNetClp) : 'Falta el arriendo')
      + '</dl>'
      + (p.descripcion ? '<blockquote class="neg-note">' + esc(p.descripcion) + '</blockquote>' : '');
  }

  function row(label, value) {
    return '<dt>' + esc(label) + '</dt><dd>' + esc(value || '—') + '</dd>';
  }

  /* En qué paso se quedó. Los campos ya volvían del borrador, pero el
     asistente arrancaba siempre en el primero, así que quien iba por el
     cuarto tenía que pulsar «Continuar» tres veces para llegar a donde
     estaba. Va aparte del borrador y no dentro de la propiedad: el paso es
     de la pantalla, no del inmueble. Lleva el id del borrador para no
     devolver a nadie al paso cuatro de otro aviso. */
  var CLAVE_PASO = 'lofti.publicar.paso.v1';

  function recordarPaso(n) {
    if (!draftId) return;
    try { localStorage.setItem(CLAVE_PASO, JSON.stringify({ id: draftId, paso: n })); } catch (e) {}
  }

  function pasoRecordado() {
    try {
      var g = JSON.parse(localStorage.getItem(CLAVE_PASO) || 'null');
      if (!g || g.id !== draftId) return 1;
      var n = Number(g.paso);
      return n >= 1 && n <= LAST ? n : 1;
    } catch (e) { return 1; }
  }

  function show(n) {
    step = n;
    recordarPaso(n);
    Array.prototype.forEach.call(document.querySelectorAll('.pub-step'), function (fs) {
      fs.hidden = Number(fs.dataset.step) !== n;
    });
    renderSteps();
    if (n === 3) renderMoney();
    if (n === LAST) renderReview();
    if (backBtn) backBtn.hidden = n === 1;
    if (nextBtn) nextBtn.hidden = n === LAST;
    if (pubBtn) pubBtn.hidden = n !== LAST;
    showError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ── Navegación ─────────────────────────────────────────────────────── */
  if (nextBtn) {
    nextBtn.addEventListener('click', function () {
      var problems = validate(step);
      if (problems.length) { showError(problems); return; }
      if (!saveStep(step)) return;
      noteSaved();
      show(Math.min(LAST, step + 1));
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', function () {
      /* Guardar antes de retroceder: lo escrito no se pierde. */
      if (step < LAST) saveStep(step);
      show(Math.max(1, step - 1));
    });
  }

  if (pubBtn) {
    pubBtn.addEventListener('click', function () {
      if (!draftId) { showError(['Todavía no hay un borrador que publicar.']); return; }

      /* El botón queda deshabilitado mientras se publica, así que dos clics
         seguidos no publican dos veces. «Publicada» solo se pinta si
         publishProperty devolvió ok: un `{ok:false}` devuelve el botón a su
         texto sin más. */
      window.LOFTI_UI.conEstados(pubBtn,
        { trabajando: 'Publicando…', hecho: 'Publicada' },
        function () { return SERVICE.publishProperty(draftId); }
      ).then(function (r) {
        if (!r.ok && r.faltanFotos !== undefined) {
          /* No se queda en el error: se dice a dónde ir a resolverlo. */
          showError([r.error + ' Tómalas en «Fotos de tu propiedad».']);
          refrescarEnlaceDeFotos();
          return;
        }
        if (!r.ok) { showError([r.error]); return; }
        toast('Aviso publicado.');
        /* Algunos servidores de desarrollo pierden la query: el id también va
           por localStorage, igual que desde el buscador. */
        try { localStorage.setItem('lofti-prop-detail', JSON.stringify({ id: draftId })); } catch (e) {}
        window.location.href = 'propiedad?id=' + encodeURIComponent(draftId);
      }).catch(function (e) {
        showError([(e && e.message) || 'No pudimos publicar el aviso.']);
      });
    });
  }

  var priceInput = document.getElementById('pub-price');
  if (priceInput) priceInput.addEventListener('input', renderMoney);

  /* ── Retomar un borrador existente ──────────────────────────────────── */
  function resume() {
    var wanted = new URLSearchParams(location.search).get('id');
    var drafts = SERVICE.myProperties().filter(function (p) { return p.status === 'draft'; });
    var p = wanted
      ? SERVICE.property(wanted)
      : drafts.sort(function (a, b) { return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0); })[0];
    if (!p || p.status !== 'draft' || p.ownerId !== SESSION.userId()) return;

    draftId = p.id;
    Object.keys(FIELDS).forEach(function (n) {
      FIELDS[n].forEach(function (f) {
        var input = document.getElementById(f.id);
        if (!input || p[f.key] == null) return;
        /* Un 0 heredado del borrador se muestra vacío: es ausencia de dato,
           no un precio de cero. */
        if (f.number && !p[f.key]) { input.value = ''; return; }
        input.value = f.bool ? String(!!p[f.key]) : String(p[f.key]);
      });
    });
    if (savedEl) savedEl.textContent = 'Retomamos tu borrador';
    return pasoRecordado();
  }

  var pasoInicial = resume() || 1;
  /* Al retomar un borrador el enlace tiene que apuntar ya a sus fotografías,
     y el estado decir cuántas faltan sin tener que pulsar nada. */
  refrescarEnlaceDeFotos();
  show(pasoInicial);
})();
