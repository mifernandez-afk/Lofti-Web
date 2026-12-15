(function() {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);
  var isOwner = !!(SESSION && SESSION.isOwner());

  var LABELS = { dano: 'Daño estructural', filtracion: 'Filtración o humedad', eléctrico: 'Problema eléctrico', reparacion: 'Reparación general', otro: 'Otro' };
  var ICONS = { dano: '#i-warning', filtracion: '#i-drop', electrico: '#i-plug', reparacion: '#i-wrench', otro: '#i-wrench' };

  var STATE = {
    received:          { label: 'Recibida',             cls: 'abierto' },
    need_info:         { label: 'Necesitamos información', cls: 'abierto' },
    visit_proposed:    { label: 'Visita propuesta',      cls: 'en-proceso' },
    in_review:         { label: 'En revisión',           cls: 'en-proceso' },
    coordinating:      { label: 'Coordinando',           cls: 'en-proceso' },
    in_repair:         { label: 'En reparación',         cls: 'en-proceso' },
    solution_proposed: { label: 'Solución propuesta',    cls: 'en-proceso' },
    resolved:          { label: 'Resuelta',              cls: 'resuelto' },
    reopened:          { label: 'Reabierta',             cls: 'abierto' }
  };

  /* La máquina de estados manda, y además cada estado tiene su dueño: quien
     debe arreglar propone, y quien reportó confirma o reabre. Por eso esta
     tabla lleva `papel`: ofrecer un botón que el servicio va a rechazar es
     peor que no ofrecerlo. */
  var NEXT = {
    received: [
      { to: 'need_info',         label: 'Pedir más información', papel: 'responsable' },
      { to: 'visit_proposed',    label: 'Proponer una visita',   papel: 'responsable' },
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ],
    need_info: [
      { to: 'visit_proposed',    label: 'Proponer una visita',   papel: 'responsable' },
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ],
    visit_proposed: [
      { to: 'visit_proposed',    label: 'Proponer otro horario', papel: 'responsable' },
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ],
    in_review: [
      { to: 'coordinating',      label: 'Coordinando arreglo',   papel: 'responsable' },
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ],
    coordinating: [
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ],
    in_repair: [
      { to: 'solution_proposed', label: 'Proponer solución',     papel: 'responsable' },
      { to: 'need_info',         label: 'Pedir más información', papel: 'responsable' }
    ],
    solution_proposed: [
      { to: 'resolved',          label: 'Confirmar que quedó resuelto', papel: 'reportante' },
      { to: 'reopened',          label: 'Sigue el problema',            papel: 'reportante' }
    ],
    resolved: [
      { to: 'reopened',          label: 'Volvió a pasar',        papel: 'reportante' }
    ],
    reopened: [
      { to: 'visit_proposed',    label: 'Proponer una visita',   papel: 'responsable' },
      { to: 'in_repair',         label: 'En reparación',         papel: 'responsable' }
    ]
  };

  /* Papel en ESTE caso, no el rol global: el dueño de otra vivienda no es
     responsable de esta. */
  function papelEnCaso(m) {
    var yo = SESSION && SESSION.userId();
    if (!m || !yo) return null;
    if (m.ownerId === yo) return 'responsable';
    if (m.tenantId === yo) return 'reportante';
    return null;
  }

  function accionesDe(m) {
    var papel = papelEnCaso(m);
    return (NEXT[m.status] || []).filter(function (a) { return a.papel === papel; });
  }

  var form = document.getElementById('rep-form');
  var catsEl = document.getElementById('rep-categories');
  var urgencyEl = document.getElementById('rep-urgency');
  var historyList = document.getElementById('rep-history-list');
  var titleInput = document.getElementById('rep-title');
  var descInput = document.getElementById('rep-desc');

  var selectedCat = '';
  var selectedUrg = 'media';
  var urgItems = urgencyEl ? Array.prototype.slice.call(urgencyEl.querySelectorAll('.rep-urg')) : [];

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3000); }

  var MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  function stamp(ts) {
    var d = new Date(ts);
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ── Formulario (solo el inquilino reporta) ─────────────────────────── */
  function selectUrg(el) {
    if (!el) return;
    urgItems.forEach(function(u) { u.classList.remove('active'); u.setAttribute('aria-checked', 'false'); u.setAttribute('tabindex', '-1'); });
    el.classList.add('active');
    el.setAttribute('aria-checked', 'true');
    el.setAttribute('tabindex', '0');
    selectedUrg = el.dataset.urg;
  }

  if (catsEl) {
    catsEl.querySelectorAll('.rep-cat').forEach(function(el) {
      el.addEventListener('click', function() {
        catsEl.querySelectorAll('.rep-cat').forEach(function(c) { c.classList.remove('active'); });
        el.classList.add('active');
        selectedCat = el.dataset.cat;
      });
    });
  }

  if (urgencyEl) {
    urgItems.forEach(function(el) { el.addEventListener('click', function() { selectUrg(el); el.focus(); }); });
    urgencyEl.addEventListener('keydown', function(e) {
      var idx = urgItems.indexOf(document.activeElement);
      if (idx < 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); var next = urgItems[(idx + 1) % urgItems.length]; selectUrg(next); next.focus(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); var prev = urgItems[(idx - 1 + urgItems.length) % urgItems.length]; selectUrg(prev); prev.focus(); }
    });
    selectUrg(urgencyEl.querySelector('[data-urg="media"]'));
  }

  function showFieldError(input, msg) {
    if (!input) return;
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
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
  }

  function clearFieldError(input) {
    if (!input) return;
    var span = document.getElementById(input.id + '-error');
    if (span) span.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }

  if (descInput) {
    descInput.addEventListener('blur', function() {
      if (!descInput.value.trim()) showFieldError(descInput, 'Describe el problema');
      else clearFieldError(descInput);
    });
  }

  /* ── Elegir vivienda ────────────────────────────────────────────────
     La demo limitaba esto a activeContract(), que devuelve el primero. */
  function contratosVigentes() {
    if (!isDemo || typeof SERVICE.myContracts !== 'function') return [];
    return SERVICE.myContracts().filter(function (c) {
      return c.status === 'active' || c.status === 'signed';
    });
  }

  function contratoElegido() {
    var cs = contratosVigentes();
    if (cs.length === 0) return null;
    if (cs.length === 1) return cs[0];
    var sel = document.getElementById('rep-contrato');
    var id = sel && sel.value;
    if (!id) return null;
    return cs.filter(function (c) { return String(c.id) === String(id); })[0] || null;
  }

  function pintarContratos() {
    var grupo = document.getElementById('rep-contrato-grupo');
    var sel = document.getElementById('rep-contrato');
    if (!grupo || !sel) return;
    var cs = contratosVigentes();
    if (cs.length < 2) { grupo.hidden = true; return; }
    grupo.hidden = false;
    /* Primera opción vacía: nada preseleccionado. */
    sel.innerHTML = '<option value="">Elige una vivienda</option>'
      + cs.map(function (c) {
        var p = SERVICE.property(c.propertyId) || {};
        /* Dirección parcial, comuna y período, para distinguirlas. */
        var sector = p.sector ? p.sector + ' · ' : '';
        return '<option value="' + esc(c.id) + '">'
          + esc(sector + (p.comuna || '') + ' · desde ' + (c.startDate || '').slice(0, 7))
          + '</option>';
      }).join('');
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      if (!isDemo) { toast('Disponible al iniciar sesión.'); return; }

      /* Antes tomaba el primer contrato activo sin preguntar. Con mas de uno
         eso manda el problema a la vivienda equivocada, asi que hay que
         elegir y no se preselecciona ninguno. */
      var contract = contratoElegido();
      if (!contract) {
        toast(contratosVigentes().length > 1
          ? 'Elige de qué vivienda es el problema.'
          : 'Necesitas un contrato vigente para reportar un problema.');
        var sel = document.getElementById('rep-contrato');
        if (sel) sel.focus();
        return;
      }

      clearFieldError(titleInput);
      clearFieldError(descInput);
      var title = titleInput ? titleInput.value.trim() : '';
      var desc = descInput ? descInput.value.trim() : '';

      if (!selectedCat) { toast('Elige un tipo de problema.'); return; }
      if (!title) { showFieldError(titleInput, 'Escribe un resumen en una línea'); titleInput.focus(); return; }
      if (!desc) { showFieldError(descInput, 'Describe el problema'); descInput.focus(); return; }

      var r = SERVICE.createMaintenance(contract.id, title, desc, selectedCat, selectedUrg);
      if (!r.ok) { toast(r.error); return; }

      form.reset();
      catsEl.querySelectorAll('.rep-cat').forEach(function(c) { c.classList.remove('active'); });
      selectedCat = '';
      selectUrg(urgencyEl ? urgencyEl.querySelector('[data-urg="media"]') : null);
      toast('Solicitud enviada al propietario.');
      renderHistory();
    });
  }

  /* ── Historial compartido por las dos partes ────────────────────────── */
  function renderHistory() {
    if (!historyList) return;

    if (!isDemo) {
      historyList.innerHTML = '<div class="empty-state"><h3 class="h3">Disponible al iniciar sesión</h3>'
        + '<p>Las solicitudes se guardan en tu cuenta.</p></div>';
      return;
    }

    var items = SERVICE.myMaintenance();
    if (items.length === 0) {
      historyList.innerHTML = '<div class="empty-state">'
        + '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-wrench"/></svg></div>'
        + '<h3 class="h3">Todavía no hay solicitudes</h3>'
        + '<p>' + (isOwner
            ? 'Cuando un inquilino reporte un problema, aparece aquí.'
            : 'Lo que reportes queda aquí, con su estado y las respuestas.') + '</p></div>';
      return;
    }

    historyList.innerHTML = items.map(function (m) {
      var st = STATE[m.status] || { label: m.status, cls: 'abierto' };
      var other = SERVICE.user(SESSION.userId() === m.tenantId ? m.ownerId : m.tenantId) || {};
      var prop = SERVICE.property(m.propertyId);

      var replies = (m.replies || []).map(function (r) {
        var who = SERVICE.user(r.from) || {};
        return '<li><strong>' + esc(who.name || '') + '</strong> '
          + '<span class="muted">' + esc(stamp(r.at)) + '</span><br>' + esc(r.body) + '</li>';
      }).join('');

      var actions = accionesDe(m).map(function (a) {
        return '<button type="button" class="btn btn-ghost btn-sm" data-status="' + esc(m.id) + '" data-to="' + a.to + '">'
          + esc(a.label) + '</button>';
      }).join('');

      return '<div class="rep-item">'
        + '<div class="rep-item-icon"><svg class="i" width="20" height="20" aria-hidden="true"><use href="'
          + (ICONS[m.category] || '#i-wrench') + '"/></svg></div>'
        + '<div class="rep-item-body">'
          + '<div class="rep-item-head">'
            + '<strong>' + esc(m.title) + '</strong>'
            + '<span class="rep-item-status rep-item-status--' + st.cls + '">' + esc(st.label) + '</span>'
          + '</div>'
          + '<p class="rep-item-desc">' + esc(m.description) + '</p>'
          /* La urgencia es lo que declaró quien reportó. No promete nada
             sobre cuándo se atiende. */
          + (m.urgency ? '<p class="rep-item-urg muted small">Urgencia declarada: '
              + esc(m.urgency) + ' · no implica un plazo de atención</p>' : '')
          + '<span class="muted small">' + esc(LABELS[m.category] || m.category) + ' · '
            + esc(prop ? prop.titulo : '') + ' · con ' + esc(other.name || '') + ' · ' + esc(stamp(m.createdAt)) + '</span>'
          + (replies ? '<ul class="rep-replies">' + replies + '</ul>' : '')
          + '<div class="rep-item-actions">'
            + (isOwner ? actions : '')
            + '<button type="button" class="btn btn-ghost btn-sm" data-reply="' + esc(m.id) + '">Responder</button>'
          + '</div>'
        + '</div></div>';
    }).join('');

    Array.prototype.forEach.call(historyList.querySelectorAll('[data-status]'), function (b) {
      b.addEventListener('click', function () {
        var r = SERVICE.setMaintenanceStatus(this.dataset.status, this.dataset.to);
        if (!r.ok) { toast(r.error); return; }
        renderHistory();
      });
    });
    Array.prototype.forEach.call(historyList.querySelectorAll('[data-reply]'), function (b) {
      b.addEventListener('click', function () {
        var text = prompt('Escribe tu respuesta:');
        if (!text || !text.trim()) return;
        var r = SERVICE.replyMaintenance(this.dataset.reply, text.trim());
        if (!r.ok) { toast(r.error); return; }
        renderHistory();
      });
    });
  }

  /* El propietario no reporta: administra lo que le reportan. */
  if (isOwner) {
    var h1 = document.getElementById('rep-h1');
    var lead = document.getElementById('rep-lead');
    if (h1) h1.textContent = 'Mantención de tus propiedades';
    if (lead) lead.textContent = 'Lo que reportan tus inquilinos, con su estado y tus respuestas.';
  }

  if (isOwner && form) {
    var card = form.closest('.card');
    if (card) {
      card.innerHTML = '<h2 class="h3 section-heading">Solicitudes de tus inquilinos</h2>'
        + '<p class="muted">Quien arrienda reporta el problema desde su cuenta. '
        + 'Tú lo revisas, respondes y lo cierras cuando esté resuelto.</p>';
    }
  }

  renderHistory();
  pintarContratos();
})();
