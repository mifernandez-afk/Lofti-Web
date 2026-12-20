(function() {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);
  var isOwner = !!(SESSION && SESSION.isOwner());

  var activeId = null;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  function el(id) { return document.getElementById(id); }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3000); }

  var MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  function humanDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '—';
    return Number(m[3]) + ' ' + MONTHS[Number(m[2]) - 1] + ' ' + m[1];
  }
  /* La hora sola mentía. Esta conversación va del 16 al 19 de diciembre y los
     cuatro mensajes decían «00:35», porque solo se imprimía HH:MM: un mensaje
     de hace tres días se leía como de hace un rato. En una negociación, cuándo
     contestó la otra parte es parte del trato. Hoy solo la hora; ayer y antes,
     también el día. El valor exacto va en el atributo datetime. */
  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function soloFecha(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function timeOf(ts) {
    var d = new Date(ts);
    var hora = d.toTimeString().slice(0, 5);
    var dias = Math.round((soloFecha(new Date()) - soloFecha(d)) / 86400000);
    if (dias <= 0) return hora;
    if (dias === 1) return 'ayer ' + hora;
    if (dias < 7) return d.toLocaleDateString('es-CL', { weekday: 'long' }) + ' ' + hora;
    return d.getDate() + ' ' + MESES[d.getMonth()]
      + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '')
      + ' ' + hora;
  }
  function fechaCompleta(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      + ', ' + d.toTimeString().slice(0, 5);
  }

  /* ── Un caso = una postulación y lo que vino después de ella ────────── */
  function cases() {
    var mine = SESSION.userId();
    return SERVICE.myApplications().map(function (app) {
      var neg = SERVICE.myNegotiations().filter(function (n) { return n.applicationId === app.id; })[0] || null;
      var contract = neg
        ? SERVICE.myContracts().filter(function (c) { return c.negotiationId === neg.id; })[0] || null
        : null;
      var prop = SERVICE.property(app.propertyId);
      var otherId = app.tenantId === mine ? app.ownerId : app.tenantId;
      var other = SERVICE.user(otherId) || { name: 'Lofti', initials: '?' };
      /* Una misma propiedad puede tener varios interesados: la conversación
         es la que incluye a la contraparte de ESTE caso, no la primera. */
      var conv = SERVICE.myConversations().filter(function (c) {
        return c.propertyId === app.propertyId && c.participants.indexOf(otherId) !== -1;
      })[0] || null;
      return { app: app, negotiation: neg, contract: contract, property: prop, other: other, conversation: conv };
    }).sort(function (a, b) { return b.app.updatedAt - a.app.updatedAt; });
  }

  function current() {
    var list = cases();
    return list.filter(function (c) { return c.app.id === activeId; })[0] || null;
  }

  /* ── Paso actual del caso ───────────────────────────────────────────── */
  var STEPS = ['Postulación', 'Condiciones', 'Contrato', 'Firma', 'Listo'];

  function stepOf(c) {
    if (c.contract) {
      if (c.contract.status === 'active') return 5;
      if (c.contract.status === 'contract_pending_signature') return 4;
      return 3;
    }
    if (c.negotiation) return 2;
    return 1;
  }

  var APP_STATE = {
    app_sent:           { label: 'Enviada',           tone: '' },
    app_reviewing:      { label: 'En revisión',       tone: '' },
    app_info_requested: { label: 'Falta información', tone: 'warn' },
    app_accepted:       { label: 'Aceptada',          tone: 'ok' },
    app_rejected:       { label: 'No prosperó',       tone: 'bad' }
  };

  function caseState(c) {
    if (c.contract && c.contract.status === 'active') return { label: 'Arriendo vigente', tone: 'ok' };
    if (c.contract) return { label: 'Contrato en curso', tone: '' };
    if (c.negotiation) {
      return c.negotiation.status === 'agreement_confirmed'
        ? { label: 'Condiciones acordadas', tone: 'ok' }
        : { label: 'Negociando condiciones', tone: '' };
    }
    return APP_STATE[c.app.status] || { label: c.app.status, tone: '' };
  }

  /* ── Lista lateral ──────────────────────────────────────────────────── */
  function renderList() {
    var list = el('neg-conv-list');
    if (!list) return;
    var items = cases();

    if (items.length === 0) {
      list.innerHTML = '<div class="empty-state" style="padding:32px 16px">'
        + '<h2 class="h3">' + (isOwner ? 'Todavía no hay interesados' : 'Todavía no has postulado') + '</h2>'
        + '<p>' + (isOwner
            ? 'Cuando alguien postule a una de tus propiedades, aparece aquí.'
            : 'Cuando postules a una vivienda, aquí sigues cada paso del proceso.') + '</p>'
        + '<a class="btn btn-brand btn-sm" href="' + (isOwner ? 'publicar.html' : 'vivienda.html') + '">'
        + (isOwner ? 'Publicar propiedad' : 'Buscar vivienda') + '</a></div>';
      return;
    }

    list.innerHTML = items.map(function (c) {
      var st = caseState(c);
      var abierta = c.app.id === activeId;
      /* aria-current, no solo una clase de color. Cuál de las conversaciones
         está abierta se decía únicamente con el fondo: quien no distingue ese
         contraste, o quien escucha la página, oía dos botones iguales. */
      return '<button type="button" class="neg-conv-item' + (abierta ? ' neg-conv-item--active' : '')
        + '"' + (abierta ? ' aria-current="true"' : '')
        + ' data-case="' + esc(c.app.id) + '">'
        + '<div class="av">' + esc(c.other.initials || '?') + '</div>'
        + '<div class="neg-conv-info">'
          + '<div class="neg-conv-top"><strong>' + esc(c.other.name) + '</strong>'
          + '<span class="state' + (st.tone ? ' state--' + st.tone : '') + '">' + esc(st.label) + '</span></div>'
          + '<span class="muted">' + esc(c.property ? c.property.titulo : '') + '</span>'
        + '</div></button>';
    }).join('');

    Array.prototype.forEach.call(list.querySelectorAll('.neg-conv-item'), function (btn) {
      btn.addEventListener('click', function () { open(this.dataset.case); });
    });
  }

  function open(id) {
    activeId = id;
    var main = el('neg-main'), empty = el('neg-empty'), side = el('neg-sidebar');
    if (main) main.classList.add('neg-main--open');
    if (empty) empty.hidden = true;
    if (side) side.classList.add('neg-sidebar--hidden');
    render();
  }

  /* ── Cabecera, pasos y chat ─────────────────────────────────────────── */
  function renderHeader(c) {
    var info = el('neg-main-info');
    if (!info) return;
    /* Un h2 de verdad, no un <strong>. La zona principal no tenía ningún
       encabezado: el único h1 de la página vivía dentro del <aside>, así que
       la conversación que estabas leyendo no tenía nombre para quien recorre
       la página por encabezados. El id lo usa el aria-labelledby de .neg-main. */
    info.innerHTML = '<h2 class="neg-main-title" id="neg-main-title">' + esc(c.other.name) + '</h2>'
      + '<span class="msg-chat-sub">' + esc(c.property ? c.property.titulo : '') + '</span>';
  }

  function renderSteps(c) {
    var ol = el('neg-steps');
    if (!ol) return;
    var step = stepOf(c);
    /* .neg-steps ya numera con un contador CSS y dibuja la línea entre pasos. */
    ol.innerHTML = STEPS.map(function (label, i) {
      var n = i + 1;
      var cls = n < step ? 'done' : (n === step ? 'active' : '');
      return '<li class="' + cls + '"' + (n === step ? ' aria-current="step"' : '') + '>'
        + esc(label) + '</li>';
    }).join('');
  }

  function renderChat(c) {
    var box = el('neg-chat');
    if (!box) return;
    if (!c.conversation) {
      box.innerHTML = '<p class="muted" style="padding:12px">Todavía no hay mensajes sobre esta vivienda.</p>';
      return;
    }
    var mine = SESSION.userId();
    box.innerHTML = SERVICE.messagesOf(c.conversation.id).map(function (m) {
      var me = m.from === mine;
      return '<div class="msg-bubble ' + (me ? 'msg-bubble--me' : 'msg-bubble--other') + '">'
        + (me ? '' : '<span class="msg-sender">' + esc((SERVICE.user(m.from) || {}).name) + '</span>')
        + '<p>' + esc(m.body) + '</p>'
        /* <time> y no <span>: la fecha completa queda legible para quien pase
           el puntero y para quien lea la página con un lector de pantalla. */
        + '<time class="msg-time" datetime="' + esc(new Date(m.at).toISOString()) + '"'
        + ' title="' + esc(fechaCompleta(m.at)) + '">' + esc(timeOf(m.at)) + '</time></div>';
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  /* ── Paso 1: la postulación ─────────────────────────────────────────── */
  function stepApplication(c) {
    var a = c.app;
    var st = APP_STATE[a.status] || { label: a.status };
    var html = '<section class="neg-block"><h3 class="h3">Postulación</h3>'
      + '<p class="muted">Estado: ' + esc(st.label) + '.</p>'
      + (a.note ? '<blockquote class="neg-note">' + esc(a.note) + '</blockquote>' : '');

    if (a.status === 'app_rejected') {
      return html + '<p>Esta postulación no prosperó. El caso queda cerrado.</p></section>';
    }

    if (isOwner) {
      if (a.status === 'app_sent') {
        html += '<div class="neg-actions"><button type="button" class="btn btn-brand" data-act="review">Abrir y revisar</button></div>';
      } else if (a.status === 'app_reviewing' || a.status === 'app_info_requested') {
        if (a.status === 'app_info_requested') {
          html += '<p>Le pediste información adicional. Puedes seguir cuando responda.</p>'
            + '<div class="neg-actions"><button type="button" class="btn btn-ghost" data-act="back-review">Volver a revisión</button></div>';
        } else {
          html += '<p>Decide con la información que tienes y lo que hayan conversado. '
            + 'Lofti no entrega puntajes crediticios ni verificaciones de identidad.</p>'
            + '<div class="neg-actions">'
            + '<button type="button" class="btn btn-brand" data-act="accept">Aceptar postulación</button>'
            + '<button type="button" class="btn btn-ghost" data-act="info">Pedir más información</button>'
            + '<button type="button" class="btn btn-ghost" data-act="reject">Rechazar</button>'
            + '</div>';
        }
      }
    } else if (a.status === 'app_accepted') {
      html += '<p>El propietario aceptó tu postulación. Sigue en las condiciones.</p>';
    } else if (a.status === 'app_info_requested') {
      html += '<p>El propietario te pidió más información. Respóndele por el chat.</p>';
    } else {
      html += '<p>El propietario todavía no resuelve tu postulación.</p>';
    }
    return html + '</section>';
  }

  /* ── Paso 2: las condiciones ────────────────────────────────────────── */
  function stepTerms(c) {
    var n = c.negotiation;
    var mine = SESSION.userId();
    var iAccepted = n.tenantId === mine ? !!n.tenantAcceptedAt : !!n.ownerAcceptedAt;
    var otherAccepted = n.tenantId === mine ? !!n.ownerAcceptedAt : !!n.tenantAcceptedAt;
    var q = SERVICE.quote(n.rentClp);
    var locked = n.status !== 'agreement_pending';

    var html = '<section class="neg-block"><h3 class="h3">Condiciones del arriendo</h3>'
      /* «Propuesta 0» no se entiende. Sin revisiones, las condiciones son las
         que venían de la postulación, no una propuesta numerada. */
      + '<p class="muted">' + (n.revision ? 'Propuesta ' + n.revision + '. ' : 'Condiciones iniciales. ')
      + 'Cambiar cualquier condición deja sin efecto las aceptaciones de ambas partes.</p>'
      + '<form class="neg-terms" id="neg-terms">'
        + field('rentClp', 'Renta mensual', 'number', n.rentClp, locked)
        + field('depositClp', 'Garantía', 'number', n.depositClp, locked)
        + field('startDate', 'Fecha de inicio', 'date', n.startDate || '', locked)
        + field('months', 'Duración (meses)', 'number', n.months || 12, locked)
      + '</form>'
      + '<dl class="neg-quote">'
        + '<dt>El inquilino paga cada mes</dt><dd>' + fmt(q.tenantTotalClp) + '</dd>'
        + '<dt>El propietario recibe</dt><dd>' + fmt(q.ownerNetClp) + '</dd>'
      + '</dl>'
      + '<p class="muted small">Incluye ' + fmt(window.LOFTI_TARIFAS.vigente().tenantFeeClp)
        + ' de Lofti al inquilino, ' + fmt(window.LOFTI_TARIFAS.vigente().landlordFeeClp)
        + ' al propietario y ' + fmt(q.gatewayFeeClp)
        + ' de la pasarela de pago, que se descuentan de lo que recibe el propietario.</p>';

    if (locked) {
      html += '<p class="neg-ok">Ambas partes aceptaron estas condiciones'
        + (c.contract ? ', y ya hay un contrato en curso.' : '.') + '</p>';
      if (!c.contract) {
        html += '<div class="neg-actions"><button type="button" class="btn btn-brand" data-act="make-contract">Generar contrato</button></div>';
      }
    } else {
      html += '<p>' + (iAccepted ? 'Ya aceptaste.' : 'Todavía no aceptas.') + ' '
        + (otherAccepted ? 'La otra parte aceptó.' : 'La otra parte todavía no acepta.') + '</p>'
        + '<div class="neg-actions">'
        + '<button type="button" class="btn btn-ghost" data-act="propose">Proponer estos cambios</button>'
        + (iAccepted ? '' : '<button type="button" class="btn btn-brand" data-act="accept-terms">Aceptar condiciones</button>')
        + '</div>';
    }
    return html + '</section>';
  }

  function field(name, label, type, value, disabled) {
    return '<label class="neg-field"><span>' + esc(label) + '</span>'
      + '<input type="' + type + '" name="' + name + '" value="' + esc(value) + '"'
      + (disabled ? ' disabled' : '') + '></label>';
  }

  /* ── Paso 3 y 4: contrato y firma ───────────────────────────────────── */
  var CONTRACT_STATE = {
    contract_draft: 'Borrador',
    contract_in_review: 'En revisión',
    contract_changes_requested: 'Con cambios pedidos',
    contract_pending_acceptance: 'Pendiente de aceptación',
    contract_pending_signature: 'Pendiente de firma',
    contract_signed: 'Firmado',
    active: 'Vigente'
  };

  function stepContract(c) {
    var k = c.contract;
    var mine = SESSION.userId();
    var iAccepted = k.tenantId === mine ? !!k.tenantAcceptedAt : !!k.ownerAcceptedAt;
    var otherAccepted = k.tenantId === mine ? !!k.ownerAcceptedAt : !!k.tenantAcceptedAt;

    var html = '<section class="neg-block"><h3 class="h3">Contrato</h3>'
      + '<p class="demo-watermark-inline">DOCUMENTO DE DEMOSTRACIÓN — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA</p>'
      + '<dl class="neg-quote">'
        + '<dt>Estado</dt><dd>' + esc(CONTRACT_STATE[k.status] || k.status) + '</dd>'
        + '<dt>Renta</dt><dd>' + fmt(k.rentClp) + '</dd>'
        + '<dt>Garantía</dt><dd>' + fmt(k.depositClp) + '</dd>'
        + '<dt>Desde</dt><dd>' + humanDate(k.startDate) + '</dd>'
        + '<dt>Hasta</dt><dd>' + humanDate(k.endDate) + '</dd>'
      + '</dl>'
      + '<p class="muted small">Lofti no es parte de este contrato: lo firman propietario e inquilino. '
        + 'Lofti tampoco recibe ni retiene la garantía.</p>';

    if (k.status === 'contract_draft' || k.status === 'contract_in_review' || k.status === 'contract_changes_requested') {
      html += '<p>El borrador todavía no está abierto a aceptación.</p>'
        + '<div class="neg-actions"><button type="button" class="btn btn-brand" data-act="open-acceptance">Poner en aceptación</button></div>';
    } else if (k.status === 'contract_pending_acceptance') {
      html += '<p>' + (iAccepted ? 'Ya aceptaste el contrato.' : 'Todavía no aceptas el contrato.') + ' '
        + (otherAccepted ? 'La otra parte aceptó.' : 'La otra parte todavía no acepta.') + '</p>'
        + '<p class="muted small">Aceptar no es firmar. La firma es el paso siguiente.</p>'
        + (iAccepted ? '' : '<div class="neg-actions"><button type="button" class="btn btn-brand" data-act="accept-contract">Aceptar contrato</button></div>');
    } else if (k.status === 'contract_pending_signature') {
      var iSigned = k.tenantId === mine ? !!k.tenantSignedAt : !!k.ownerSignedAt;
      var otherSigned = k.tenantId === mine ? !!k.ownerSignedAt : !!k.tenantSignedAt;
      html += '<p>' + (iSigned ? 'Ya firmaste.' : 'Ambas partes aceptaron. Falta tu firma.') + ' '
        + (otherSigned ? 'La otra parte firmó.' : 'La otra parte todavía no firma.') + '</p>'
        + '<p class="muted small">Esta firma es simulada. No hay proveedor de firma electrónica conectado '
        + 'y el documento no tiene validez legal.</p>'
        + (iSigned ? '' : '<div class="neg-actions"><button type="button" class="btn btn-brand" data-act="sign">Firmar (simulado)</button></div>');
    } else if (k.status === 'active') {
      html += '<p class="neg-ok">Contrato vigente desde el ' + humanDate(k.startDate) + '.</p>'
        + '<div class="neg-actions"><a class="btn btn-ghost" href="historial-pagos.html">Ir a los pagos</a>'
        + '<a class="btn btn-ghost" href="contratos.html">Ver documentos</a></div>';
    }
    return html + '</section>';
  }

  /* ── Cuerpo ─────────────────────────────────────────────────────────── */
  function renderBody(c) {
    var body = el('neg-body');
    if (!body) return;
    var html = stepApplication(c);
    if (c.negotiation) html += stepTerms(c);
    if (c.contract) html += stepContract(c);
    body.innerHTML = html;
    bindActions(c);
  }

  function render() {
    var c = current();
    if (!c) { renderList(); return; }
    renderList();
    renderHeader(c);
    renderSteps(c);
    renderChat(c);
    renderBody(c);
  }

  /* ── Acciones ───────────────────────────────────────────────────────── */
  function bindActions(c) {
    var body = el('neg-body');
    if (!body) return;
    Array.prototype.forEach.call(body.querySelectorAll('[data-act]'), function (btn) {
      btn.addEventListener('click', function () { act(this.dataset.act, c); });
    });
  }

  function act(what, c) {
    var r;
    if (what === 'review')       r = SERVICE.setApplicationStatus(c.app.id, 'app_reviewing');
    else if (what === 'back-review') r = SERVICE.setApplicationStatus(c.app.id, 'app_reviewing');
    else if (what === 'accept')  r = SERVICE.setApplicationStatus(c.app.id, 'app_accepted');
    else if (what === 'reject')  r = SERVICE.setApplicationStatus(c.app.id, 'app_rejected');
    else if (what === 'info')    r = SERVICE.setApplicationStatus(c.app.id, 'app_info_requested');
    else if (what === 'propose') r = propose(c);
    else if (what === 'accept-terms') r = SERVICE.acceptTerms(c.negotiation.id);
    else if (what === 'make-contract') r = SERVICE.createContractFromNegotiation(c.negotiation.id);
    else if (what === 'open-acceptance') r = openAcceptance(c);
    else if (what === 'accept-contract') r = SERVICE.acceptContract(c.contract.id);
    else if (what === 'sign')    r = SERVICE.signContractSimulated(c.contract.id);
    else return;

    if (!r || !r.ok) { toast((r && r.error) || 'No se pudo completar la acción'); render(); return; }
    if (what === 'propose' && r.invalidated) toast('Cambiaste una condición: las aceptaciones quedaron sin efecto.');
    else if (what === 'sign') toast('Contrato de demostración firmado.');
    render();
  }

  function propose(c) {
    var form = el('neg-terms');
    if (!form) return { ok: false, error: 'Formulario no disponible' };
    var terms = {
      rentClp: Number(form.rentClp.value),
      depositClp: Number(form.depositClp.value),
      startDate: form.startDate.value || null,
      months: Number(form.months.value)
    };
    if (!terms.rentClp || terms.rentClp < 1) return { ok: false, error: 'La renta debe ser mayor que cero' };
    if (!terms.months || terms.months < 1) return { ok: false, error: 'La duración debe ser de al menos un mes' };
    if (!terms.startDate) return { ok: false, error: 'Falta la fecha de inicio' };
    return SERVICE.proposeTerms(c.negotiation.id, terms);
  }

  /* El borrador llega a aceptación pasando por revisión: la máquina de
     estados no admite saltos. */
  function openAcceptance(c) {
    var k = c.contract;
    if (k.status === 'contract_changes_requested') {
      var back = SERVICE.setContractStatus(k.id, 'contract_draft');
      if (!back.ok) return back;
    }
    if (k.status !== 'contract_in_review') {
      var up = SERVICE.setContractStatus(k.id, 'contract_in_review');
      if (!up.ok) return up;
    }
    return SERVICE.setContractStatus(k.id, 'contract_pending_acceptance');
  }

  /* ── Chat ───────────────────────────────────────────────────────────── */
  function setupChat() {
    var form = el('neg-form'), input = el('neg-input');
    if (!form || !input) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = current();
      var text = input.value.trim();
      if (!text || !c) return;
      var r = c.conversation
        ? SERVICE.sendMessage(c.conversation.id, text)
        : SERVICE.openConversation(c.app.propertyId, text);
      if (!r.ok) { toast(r.error); return; }
      input.value = '';
      render();
      input.focus();
    });
  }

  function setupBack() {
    var back = el('neg-back');
    if (!back) return;
    back.addEventListener('click', function () {
      var main = el('neg-main'), side = el('neg-sidebar');
      var lista = el('neg-conv-list');
      /* Volver no reinicia la lista: conserva su posición y devuelve el foco
         a la conversación de la que vienes. */
      var pos = lista ? lista.scrollTop : 0;
      if (main) main.classList.remove('neg-main--open');
      if (side) side.classList.remove('neg-sidebar--hidden');
      if (lista) {
        lista.scrollTop = pos;
        var abierta = lista.querySelector('[aria-current="true"]');
        if (abierta) abierta.focus({ preventScroll: true });
      }
    });
  }

  /* El menú, el encabezado y el título de la pestaña decían tres cosas
     distintas del mismo sitio: «Postulaciones» o «Interesados» en la barra,
     «Negociaciones» en el encabezado y «Negociación» en la pestaña. Pulsabas
     una palabra y llegabas a otra. Ahora las tres son la del rol. */
  function nombrarPagina() {
    var nombre = isOwner ? 'Interesados' : 'Postulaciones';
    var h1 = document.getElementById('neg-list-title');
    if (h1) h1.textContent = nombre;
    document.title = nombre + ' | Lofti';
  }

  function init() {
    nombrarPagina();
    if (!isDemo) {
      var list = el('neg-conv-list');
      if (list) {
        list.innerHTML = '<div class="empty-state" style="padding:32px 16px">'
          + '<h2 class="h3">Disponible al iniciar sesión</h2>'
          + '<p>Las postulaciones y contratos se gestionan desde tu cuenta.</p></div>';
      }
      return;
    }
    renderList();
    setupChat();
    setupBack();

    var items = cases();
    var wanted = new URLSearchParams(location.search).get('caso');
    var target = items.filter(function (c) { return c.app.id === wanted; })[0]
      || (window.matchMedia('(min-width: 861px)').matches ? items[0] : null);
    if (target) open(target.app.id);
  }

  init();
})();
