(function() {
  'use strict';

  // ── Demo data (§79) — separated from logic ──
  var role; try { role = localStorage.getItem('lofti-role'); } catch(e) {} role = role || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  var DEMO_CONVERSATIONS = [
    {
      id: 1,
      otherName: isOwner ? 'Laura Reyes' : 'Valentina Munoz',
      otherInitials: isOwner ? 'LR' : 'VM',
      otherRole: isOwner ? 'Inquilina' : 'Propietaria',
      property: 'Depto 2D 1B, Providencia',
      status: 'negociando',
      step: 1,
      offer: 600000,
      contractVersion: 1,
      terms: {
        renta:     { label: 'Renta mensual', value: 600000, type: 'money', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        plazo:     { label: 'Plazo (meses)', value: 12, type: 'number', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        garantia:  { label: 'Garantia (meses de renta)', value: 1, type: 'number', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        gastos:    { label: 'Gastos comunes', value: 'Inquilino', type: 'select', options: ['Inquilino', 'Propietario', 'Compartido'], locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        mascotas:  { label: 'Mascotas', value: 'No permitidas', type: 'select', options: ['Permitidas', 'No permitidas', 'Consultar'], locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        inicio:    { label: 'Fecha inicio', value: '2027-02-01', type: 'date', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true }
      },
      bothSigned: false,
      messages: [
        { from: 'other', text: 'Hola! Vi tu publicacion del depto en Providencia, me interesa mucho.', time: '14:30' },
        { from: 'me', text: 'Hola! Si, esta disponible desde febrero. Pasa a visitarlo cuando quieras.', time: '14:35' },
        { from: 'other', text: 'Genial, ya lo visite ayer. Me gusto bastante. La renta es $600.000?', time: '14:40' },
        { from: 'me', text: 'Exacto, $600.000 mensuales mas gastos comunes.', time: '14:42' }
      ]
    },
    {
      id: 2,
      otherName: isOwner ? 'Diego Soto' : 'Andres Pereira',
      otherInitials: isOwner ? 'DS' : 'AP',
      otherRole: isOwner ? 'Inquilino' : 'Propietario',
      property: 'Casa 3D 2B, Nunoa',
      status: 'acordado',
      step: 2,
      offer: 480000,
      contractVersion: 1,
      terms: {
        renta:     { label: 'Renta mensual', value: 480000, type: 'money', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        plazo:     { label: 'Plazo (meses)', value: 12, type: 'number', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        garantia:  { label: 'Garantia (meses de renta)', value: 1, type: 'number', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        gastos:    { label: 'Gastos comunes', value: 'Inquilino', type: 'select', options: ['Inquilino', 'Propietario', 'Compartido'], locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        mascotas:  { label: 'Mascotas', value: 'Permitidas', type: 'select', options: ['Permitidas', 'No permitidas', 'Consultar'], locked: false, changed: false, acceptedByMe: true, acceptedByOther: true },
        inicio:    { label: 'Fecha inicio', value: '2027-01-15', type: 'date', locked: false, changed: false, acceptedByMe: true, acceptedByOther: true }
      },
      bothSigned: false,
      messages: [
        { from: 'other', text: 'Hola, estoy interesado en la casa de Nunoa.', time: '10:00' },
        { from: 'me', text: 'Hola! Si, disponible. La renta es $500.000.', time: '10:15' },
        { from: 'other', text: 'Me parece un poco alto. Podriamos llegar a $460.000?', time: '10:20' },
        { from: 'me', text: 'Te propongo $480.000 y cerramos.', time: '10:25' },
        { from: 'other', text: 'Dale, $480.000 me parece justo. Acepto!', time: '10:30' }
      ]
    },
    {
      id: 3,
      otherName: isOwner ? 'Camila Rojas' : 'Felipe Araya',
      otherInitials: isOwner ? 'CR' : 'FA',
      otherRole: isOwner ? 'Inquilina' : 'Propietario',
      property: 'Depto 1D 1B, Santiago Centro',
      status: 'firmado',
      step: 4,
      offer: 350000,
      contractVersion: 2,
      terms: {
        renta:     { label: 'Renta mensual', value: 350000, type: 'money', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        plazo:     { label: 'Plazo (meses)', value: 6, type: 'number', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        garantia:  { label: 'Garantia (meses de renta)', value: 1, type: 'number', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        gastos:    { label: 'Gastos comunes', value: 'Compartido', type: 'select', options: ['Inquilino', 'Propietario', 'Compartido'], locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        mascotas:  { label: 'Mascotas', value: 'Permitidas', type: 'select', options: ['Permitidas', 'No permitidas', 'Consultar'], locked: true, changed: false, acceptedByMe: true, acceptedByOther: true },
        inicio:    { label: 'Fecha inicio', value: '2027-01-01', type: 'date', locked: true, changed: false, acceptedByMe: true, acceptedByOther: true }
      },
      bothSigned: true,
      messages: [
        { from: 'other', text: 'Todo listo, ya firme el contrato!', time: '16:00' },
        { from: 'me', text: 'Perfecto, yo tambien. Nos coordinamos para la entrega de llaves.', time: '16:05' }
      ]
    }
  ];

  // ── API layer — tries backend, falls back to demo ──
  function fetchNegotiations(callback) {
    fetch('/api/negotiations', { credentials: 'same-origin' })
      .then(function(r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function(data) { callback(data, false); })
      .catch(function(err) {
        console.error('Negotiations API error:', err);
        if (typeof loftiToast === 'function') loftiToast('Error al cargar negociaciones. Verifica tu conexión.', 4000);
        callback([], true);
      });
  }

  // ── State ──
  var CONVERSATIONS = DEMO_CONVERSATIONS;
  var STEP_NAMES = ['Chat', 'Acuerdo', 'Contrato', 'Firma', 'Pago'];
  var activeConv = null;
  var currentStep = 0;
  var isDemo = true;

  // ── DOM refs ──
  var sidebar = document.getElementById('neg-sidebar');
  var convList = document.getElementById('neg-conv-list');
  var mainArea = document.getElementById('neg-main');
  var emptyState = document.getElementById('neg-empty');
  var mainInfo = document.getElementById('neg-main-info');
  var stepsBar = document.getElementById('neg-steps');
  var roleBox = document.getElementById('neg-role');
  var chatEl = document.getElementById('neg-chat');
  var bodyEl = document.getElementById('neg-body');
  var form = document.getElementById('neg-form');
  var inputEl = document.getElementById('neg-input');
  var backBtn = document.getElementById('neg-back');

  // ── Helpers ──
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  function fmtTermValue(term) {
    if (term.type === 'money') return fmt(term.value);
    if (term.type === 'date') {
      var d = new Date(term.value + 'T12:00:00');
      return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
    }
    if (term.type === 'number') return String(term.value);
    return term.value;
  }

  function hasPendingChanges(conv) {
    var keys = Object.keys(conv.terms);
    for (var i = 0; i < keys.length; i++) {
      if (conv.terms[keys[i]].changed) return true;
    }
    return false;
  }

  function pendingChangeCount(conv) {
    var count = 0;
    var keys = Object.keys(conv.terms);
    for (var i = 0; i < keys.length; i++) {
      if (conv.terms[keys[i]].changed) count++;
    }
    return count;
  }

  function demoBanner() {
    return isDemo ? '<div class="neg-demo-banner">DATOS DE DEMOSTRACION</div>' : '';
  }

  // ── Render: conversation list ──
  function renderConvList() {
    convList.innerHTML = CONVERSATIONS.map(function(c) {
      var statusLabel = c.status === 'negociando' ? 'Negociando' : c.status === 'acordado' ? 'Acordado' : 'Firmado';
      var statusClass = 'neg-status--' + c.status;
      var stateClass = c.status === 'negociando' ? 'state warn' : 'state ok';
      var active = activeConv && activeConv.id === c.id ? ' neg-conv-item--active' : '';
      var lastMsg = c.messages[c.messages.length - 1];
      var changeBadge = hasPendingChanges(c) ? ' <span class="neg-change-badge">' + pendingChangeCount(c) + ' cambio(s)</span>' : '';
      return '<button type="button" class="neg-conv-item' + active + '" data-id="' + c.id + '">'
        + '<div class="av">' + esc(c.otherInitials) + '</div>'
        + '<div class="neg-conv-info">'
        + '<div class="neg-conv-top">'
        + '<strong>' + esc(c.otherName) + '</strong>'
        + '<span class="neg-conv-status ' + statusClass + ' ' + stateClass + '">' + statusLabel + changeBadge + '</span>'
        + '</div>'
        + '<div class="neg-conv-prop">' + c.property + '</div>'
        + '<div class="neg-conv-preview">' + lastMsg.text + '</div>'
        + '</div></button>';
    }).join('');

    convList.querySelectorAll('.neg-conv-item').forEach(function(el) {
      el.addEventListener('click', function() {
        var id = parseInt(this.dataset.id, 10);
        var conv = CONVERSATIONS.find(function(c) { return c.id === id; });
        if (conv) openConversation(conv);
      });
    });
  }

  function openConversation(conv) {
    activeConv = conv;
    currentStep = conv.step;
    sidebar.classList.add('neg-sidebar--hidden');
    mainArea.style.display = 'flex';
    emptyState.style.display = 'none';

    mainInfo.innerHTML = '<div class="av av--sm">' + esc(conv.otherInitials) + '</div>'
      + '<div><strong class="neg-info-name">' + esc(conv.otherName) + '</strong>'
      + '<span class="neg-info-detail">' + esc(conv.otherRole) + ' · ' + esc(conv.property) + '</span></div>';

    renderRoleBar();
    renderSteps();
    renderChat();
    renderBody();
    renderConvList();
  }

  function goBack() {
    activeConv = null;
    sidebar.classList.remove('neg-sidebar--hidden');
    mainArea.style.display = '';
    emptyState.style.display = '';
    renderConvList();
  }

  function renderRoleBar() {
    roleBox.innerHTML = '<button type="button" aria-pressed="' + (!isOwner) + '">Ver como inquilino</button>'
      + '<button type="button" aria-pressed="' + (isOwner) + '">Ver como dueno</button>';
    roleBox.children[0].addEventListener('click', function() {
      try { localStorage.setItem('lofti-role', 'inquilino'); } catch(e) {}
      location.reload();
    });
    roleBox.children[1].addEventListener('click', function() {
      try { localStorage.setItem('lofti-role', 'propietario'); } catch(e) {}
      location.reload();
    });
  }

  function renderSteps() {
    stepsBar.innerHTML = STEP_NAMES.map(function(name, i) {
      var cls = i < currentStep ? 'done' : (i === currentStep ? 'active' : '');
      var attrs = i < currentStep ? ' tabindex="0" role="button" data-step="' + i + '"' : '';
      return '<li class="' + cls + '"' + attrs + '>' + name + '</li>';
    }).join('');

    stepsBar.querySelectorAll('[data-step]').forEach(function(li) {
      function goStep() {
        currentStep = parseInt(li.dataset.step, 10);
        renderSteps();
        renderBody();
      }
      li.addEventListener('click', goStep);
      li.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goStep(); }
      });
    });
  }

  function renderChat() {
    if (!activeConv) return;
    chatEl.innerHTML = activeConv.messages.map(function(m) {
      return '<div class="bubble ' + m.from + '">'
        + '<span class="bubble-text">' + esc(m.text) + '</span>'
        + '<span class="bubble-time">' + esc(m.time) + '</span>'
        + '</div>';
    }).join('');
    chatEl.scrollTop = chatEl.scrollHeight;
  }

  function renderBody() {
    if (!activeConv) return;
    if (currentStep === 0) renderStepChat();
    else if (currentStep === 1) renderStepAcuerdo();
    else if (currentStep === 2) renderStepContrato();
    else if (currentStep === 3) renderStepFirma();
    else if (currentStep === 4) renderStepPago();
  }

  // ── Step 0: Chat ──
  function renderStepChat() {
    bodyEl.innerHTML = demoBanner()
      + '<div class="neg-step-info">'
      + '<p class="proc-note">Conversa con ' + activeConv.otherName + ' sobre la propiedad. Cuando esten listos, propongan las condiciones del arriendo.</p>'
      + '<button type="button" class="btn btn-brand btn-full" id="neg-to-acuerdo">Proponer condiciones del arriendo</button>'
      + '</div>';
    document.getElementById('neg-to-acuerdo').addEventListener('click', function() {
      currentStep = 1;
      activeConv.step = 1;
      renderSteps();
      renderBody();
    });
  }

  // ── Terms editor (shared by Acuerdo + Contrato) ──
  function renderTermsEditor(readOnly) {
    var terms = activeConv.terms;
    var keys = Object.keys(terms);
    var html = '';

    if (hasPendingChanges(activeConv)) {
      html += '<div class="neg-change-badge neg-changes-banner">'
        + '<b>' + pendingChangeCount(activeConv) + ' cambio(s) pendiente(s) de aceptar</b></div>';
    }

    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var t = terms[key];
      var lockedClass = (t.locked || readOnly) ? ' neg-term-row--locked' : '';
      var changedClass = t.changed ? ' neg-contract-changed' : '';
      var inputHtml = '';

      if (readOnly || t.locked) {
        inputHtml = '<span class="neg-term-input neg-term-input--readonly">' + fmtTermValue(t);
        if (t.locked && !readOnly && isOwner) inputHtml += ' <span class="neg-lock-hint" title="No negociable">🔒</span>';
        inputHtml += '</span>';
      } else if (t.type === 'money') {
        inputHtml = '<div class="neg-edit-row neg-edit-row--fill"><span class="neg-currency">$</span>'
          + '<input type="text" class="neg-term-input neg-amount-input" data-key="' + key + '" aria-label="' + t.label + '" value="' + Math.round(t.value).toLocaleString('es-CL') + '"></div>';
      } else if (t.type === 'select') {
        inputHtml = '<select class="neg-term-input" data-key="' + key + '" aria-label="' + t.label + '">';
        for (var j = 0; j < t.options.length; j++) {
          inputHtml += '<option' + (t.options[j] === t.value ? ' selected' : '') + '>' + t.options[j] + '</option>';
        }
        inputHtml += '</select>';
      } else if (t.type === 'date') {
        inputHtml = '<input type="date" class="neg-term-input" data-key="' + key + '" aria-label="' + t.label + '" value="' + t.value + '">';
      } else {
        inputHtml = '<input type="number" class="neg-term-input" data-key="' + key + '" aria-label="' + t.label + '" value="' + t.value + '" min="1">';
      }

      var lockBtn = '';
      if (isOwner && !readOnly && !activeConv.bothSigned) {
        var lockActive = t.locked ? ' neg-term-lock--active' : '';
        lockBtn = '<button type="button" class="neg-term-lock' + lockActive + '" data-lock="' + key + '" title="' + (t.locked ? 'No negociable (bloqueado)' : 'Negociable (desbloquear)') + '">' + (t.locked ? '🔒' : '🔓') + '</button>';
      }

      var statusBadge = '';
      if (!readOnly && !isOwner) {
        statusBadge = t.locked
          ? '<span class="neg-term-badge neg-term-badge--locked">Fijado</span>'
          : '<span class="neg-term-badge neg-term-badge--open">Negociable</span>';
      }
      html += '<div class="neg-term-row' + lockedClass + changedClass + '">'
        + '<div class="neg-term-label-wrap"><span class="neg-term-label">' + t.label + '</span>' + statusBadge + '</div>'
        + inputHtml
        + lockBtn
        + '</div>';
    }

    return html;
  }

  function bindTermEvents() {
    document.querySelectorAll('.neg-term-input[data-key]').forEach(function(input) {
      input.addEventListener('change', function() {
        var key = this.dataset.key;
        var t = activeConv.terms[key];
        var newVal;
        if (t.type === 'money') {
          newVal = parseInt(this.value.replace(/\./g, '').replace(/,/g, ''), 10);
          if (isNaN(newVal) || newVal < 1) return;
        } else if (t.type === 'number') {
          newVal = parseInt(this.value, 10);
          if (isNaN(newVal) || newVal < 1) return;
        } else if (t.type === 'date') {
          newVal = this.value;
        } else {
          newVal = this.value;
        }
        if (newVal !== t.value) {
          t.value = newVal;
          t.changed = true;
          t.acceptedByMe = true;
          t.acceptedByOther = false;
          if (key === 'renta') activeConv.offer = newVal;
          activeConv.contractVersion = (activeConv.contractVersion || 1) + 1;
          activeConv.messages.push({
            from: 'me',
            text: 'He modificado "' + t.label + '" a ' + fmtTermValue(t) + '. Revisa los cambios.',
            time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
          });
          if (isDemo && typeof loftiToast === 'function') {
            loftiToast('Cambio registrado (demo). Requiere integracion backend.', 3000);
          }
          renderChat();
          renderBody();
          renderConvList();
        }
      });
    });

    document.querySelectorAll('[data-lock]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var key = this.dataset.lock;
        activeConv.terms[key].locked = !activeConv.terms[key].locked;
        renderBody();
      });
    });
  }

  // ── Step 1: Acuerdo ──
  function renderStepAcuerdo() {
    bodyEl.innerHTML = demoBanner()
      + '<div class="neg-step-info">'
      + '<p class="proc-note">' + (isOwner
        ? 'Define las condiciones del arriendo. Las marcadas con 🔒 no son negociables. Como dueno, puedes bloquear/desbloquear cada campo.'
        : 'Revisa las condiciones propuestas.<br><span class="neg-legend-row"><span class="neg-term-badge neg-term-badge--open">Negociable</span> = puedes editar y proponer cambios</span><br><span class="neg-legend-row"><span class="neg-term-badge neg-term-badge--locked">Fijado</span> = condicion fija, no se puede modificar</span>') + '</p>'
      + '<div class="neg-terms-list" id="neg-terms">' + renderTermsEditor(false) + '</div>'
      + '<div id="neg-acuerdo-actions"></div>'
      + '<div class="neg-cancel-bar">'
      + '<button type="button" class="btn btn-ghost btn-sm" id="neg-cancel-acuerdo">Volver a chat</button>'
      + '</div>'
      + '</div>';

    bindTermEvents();

    var actsEl = document.getElementById('neg-acuerdo-actions');

    if (activeConv.status === 'negociando') {
      if (isOwner) {
        actsEl.innerHTML = '<button type="button" class="btn btn-brand btn-full" id="neg-send-terms">Enviar condiciones al inquilino</button>'
          + '<div class="neg-sim-box mt-sm">'
          + '<button type="button" class="btn btn-ghost btn-sm" id="neg-sim-accept">Simular: inquilino acepta</button>'
          + '</div>';
        document.getElementById('neg-send-terms').addEventListener('click', function() {
          activeConv.messages.push({
            from: 'me',
            text: 'He enviado las condiciones del arriendo: Renta ' + fmt(activeConv.offer) + '/mes, plazo ' + activeConv.terms.plazo.value + ' meses.',
            time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
          });
          renderChat();
          this.textContent = 'Condiciones enviadas';
          this.disabled = true;
        });
        document.getElementById('neg-sim-accept').addEventListener('click', function() {
          var keys = Object.keys(activeConv.terms);
          for (var i = 0; i < keys.length; i++) {
            activeConv.terms[keys[i]].changed = false;
            activeConv.terms[keys[i]].acceptedByMe = true;
            activeConv.terms[keys[i]].acceptedByOther = true;
          }
          activeConv.status = 'acordado';
          currentStep = 2;
          activeConv.step = 2;
          activeConv.messages.push({ from: 'other', text: 'Acepto todas las condiciones. Generemos el contrato!', time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) });
          renderChat();
          renderSteps();
          renderBody();
          renderConvList();
        });
      } else {
        var changesMade = hasPendingChanges(activeConv);
        var changesCount = pendingChangeCount(activeConv);
        actsEl.innerHTML = '<div class="neg-edit-actions">'
          + '<button type="button" class="btn btn-brand" id="neg-accept-terms">Aceptar todas las condiciones</button>'
          + '<button type="button" class="btn ' + (changesMade ? 'btn-accent' : 'btn-ghost') + '" id="neg-send-counter-terms"' + (!changesMade ? ' disabled title="Edita un campo negociable primero"' : '') + '>'
          + (changesMade ? 'Enviar contraoferta (' + changesCount + ' cambio' + (changesCount > 1 ? 's' : '') + ')' : 'Edita un campo para contraoferta')
          + '</button>'
          + '</div>'
          + (!changesMade ? '<p class="proc-note neg-hint">Modifica los campos marcados <b>Negociable</b> arriba para enviar una contrapropuesta.</p>' : '');
        document.getElementById('neg-accept-terms').addEventListener('click', function() {
          var keys = Object.keys(activeConv.terms);
          for (var i = 0; i < keys.length; i++) {
            activeConv.terms[keys[i]].changed = false;
            activeConv.terms[keys[i]].acceptedByMe = true;
            activeConv.terms[keys[i]].acceptedByOther = true;
          }
          activeConv.status = 'acordado';
          currentStep = 2;
          activeConv.step = 2;
          activeConv.messages.push({ from: 'me', text: 'Acepto todas las condiciones!', time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) });
          renderChat();
          renderSteps();
          renderBody();
          renderConvList();
        });
        var counterBtn = document.getElementById('neg-send-counter-terms');
        if (counterBtn && !counterBtn.disabled) {
          counterBtn.addEventListener('click', function() {
            var changes = [];
            var keys = Object.keys(activeConv.terms);
            for (var i = 0; i < keys.length; i++) {
              if (activeConv.terms[keys[i]].changed) changes.push(activeConv.terms[keys[i]].label + ': ' + fmtTermValue(activeConv.terms[keys[i]]));
            }
            activeConv.messages.push({
              from: 'me',
              text: 'Contraoferta enviada: ' + changes.join(', ') + '.',
              time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
            });
            activeConv.messages.push({
              from: 'other',
              text: 'Revisare los cambios propuestos.',
              time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
            });
            renderChat();
            renderBody();
          });
        }
      }
    } else {
      actsEl.innerHTML = '<div class="neg-proposal neg-proposal--agreed mt-sm">'
        + '<div class="neg-proposal-header">'
        + '<span class="neg-proposal-from">Acuerdo alcanzado</span>'
        + '<span class="neg-proposal-amount">' + fmt(activeConv.offer) + '/mes</span>'
        + '</div></div>'
        + '<button type="button" class="btn btn-brand btn-full mt-sm" id="neg-to-contrato">Ver contrato</button>';
      var tc = document.getElementById('neg-to-contrato');
      if (tc) tc.addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
    }

    document.getElementById('neg-cancel-acuerdo').addEventListener('click', function() {
      currentStep = 0;
      activeConv.step = 0;
      activeConv.status = 'negociando';
      renderSteps();
      renderBody();
    });
  }

  // ── Step 2: Contrato (§81-§82 versionado) ──
  function renderStepContrato() {
    var isSigned = activeConv.bothSigned;
    var canEdit = !isSigned && activeConv.step < 4;
    var t = activeConv.terms;
    var rentaFmt = t.renta ? fmt(t.renta.value) : fmt(activeConv.offer);
    var plazo = t.plazo ? t.plazo.value : 12;
    var garantia = t.garantia ? t.garantia.value : 1;
    var gastos = t.gastos ? t.gastos.value : 'Inquilino';
    var mascotas = t.mascotas ? t.mascotas.value : 'No permitidas';
    var inicio = t.inicio ? fmtTermValue(t.inicio) : '1 de febrero de 2027';
    var version = activeConv.contractVersion || 1;

    bodyEl.innerHTML = demoBanner()
      + '<div class="neg-step-info">'
      + (isSigned
        ? '<div class="neg-locked-notice"><b>🔒 Contrato firmado</b><p>Este contrato fue firmado por ambas partes y no puede ser modificado.</p></div>'
        : '<p class="proc-note">Revisa las condiciones del contrato. ' + (canEdit ? 'Puedes editar los campos negociables antes de firmar. Los cambios quedan destacados hasta que ambas partes acepten.' : '') + '</p>')
      + '<div class="neg-contract-preview neg-contract-box">'
      + '<div class="neg-contract-head">'
      + '<img src="img/principal.png" alt="Lofti" class="neg-contract-logo">'
      + '<h4 class="neg-contract-title">CONTRATO DE ARRIENDO HABITACIONAL</h4>'
      + '<p class="neg-contract-subtitle">Generado a traves de Lofti · Modelo referencial · Version ' + version + '</p>'
      + '</div>'
      + '<p><b>PRIMERO: Inmueble.</b> Se da en arriendo el inmueble ubicado en <mark>' + activeConv.property + '</mark>, para uso exclusivamente habitacional.</p>'
      + '<p' + (t.renta && t.renta.changed ? ' class="neg-contract-changed"' : '') + '><b>SEGUNDO: Renta.</b> La renta mensual de arriendo sera de <mark>' + rentaFmt + '</mark>, pagadera por mes anticipado dentro de los primeros 5 dias habiles de cada mes.' + (t.renta && t.renta.locked ? ' <span class="neg-lock-hint">🔒 No negociable</span>' : '') + (t.renta && t.renta.changed ? ' <span class="neg-change-badge">Modificado</span>' : '') + '</p>'
      + '<p' + (t.plazo && t.plazo.changed ? ' class="neg-contract-changed"' : '') + '><b>TERCERO: Plazo.</b> El plazo del arriendo sera de <mark>' + plazo + ' meses</mark>, contados desde el <mark>' + inicio + '</mark>, renovable automaticamente por periodos iguales.' + (t.plazo && t.plazo.changed ? ' <span class="neg-change-badge">Modificado</span>' : '') + '</p>'
      + '<p' + (t.garantia && t.garantia.changed ? ' class="neg-contract-changed"' : '') + '><b>CUARTO: Garantia.</b> El arrendatario entregara una garantia equivalente a <mark>' + garantia + ' mes(es) de renta (' + fmt(t.renta ? t.renta.value * garantia : activeConv.offer * garantia) + ')</mark>.'
      + ' <em class="neg-garantia-nota">La garantia es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantias.</em>'
      + (t.garantia && t.garantia.changed ? ' <span class="neg-change-badge">Modificado</span>' : '') + '</p>'
      + '<p><b>QUINTO: IVA.</b> La renta de arriendo de inmueble con destino habitacional no esta afecta a IVA, siempre que el arrendador sea persona natural y el inmueble se destine exclusivamente a habitacion.</p>'
      + '<p' + (t.gastos && t.gastos.changed ? ' class="neg-contract-changed"' : '') + '><b>SEXTO: Gastos comunes.</b> Los gastos comunes ordinarios seran de cargo del <mark>' + gastos + '</mark>.' + (t.gastos && t.gastos.changed ? ' <span class="neg-change-badge">Modificado</span>' : '') + '</p>'
      + '<p' + (t.mascotas && t.mascotas.changed ? ' class="neg-contract-changed"' : '') + '><b>SEPTIMO: Mascotas.</b> <mark>' + mascotas + '</mark>.' + (t.mascotas && t.mascotas.locked ? ' <span class="neg-lock-hint">🔒 No negociable</span>' : '') + (t.mascotas && t.mascotas.changed ? ' <span class="neg-change-badge">Modificado</span>' : '') + '</p>'
      + '<p><b>OCTAVO: Firma.</b> Firma electronica simple (Ley 19.799). Proveedor de firma pendiente de integracion.</p>'
      + '<div class="neg-contract-footer">'
      + '<p class="neg-contract-disclaimer">Este es un modelo referencial generado por Lofti. No constituye asesoria legal.</p>'
      + '</div>'
      + '</div>'
      + '<div class="neg-btn-row"><button type="button" class="btn btn-ghost btn-sm" id="neg-download-contract">Descargar contrato (PDF)</button></div>'
      + (canEdit ? '<div class="neg-terms-list mt-md" id="neg-terms"><p class="neg-edit-heading">Editar condiciones:</p>' + renderTermsEditor(false) + '</div>' : '')
      + '<div class="mt-md" id="neg-contrato-actions"></div>'
      + '<div class="neg-cancel-bar">'
      + '<button type="button" class="btn btn-ghost btn-sm" id="neg-back-acuerdo">' + (isSigned ? 'Volver a resumen' : 'Volver a negociacion') + '</button>'
      + '</div>'
      + '</div>';

    if (canEdit) bindTermEvents();

    var dlBtn = document.getElementById('neg-download-contract');
    if (dlBtn) dlBtn.addEventListener('click', function() { downloadContract(); });

    var actsEl = document.getElementById('neg-contrato-actions');

    if (hasPendingChanges(activeConv) && canEdit) {
      actsEl.innerHTML = '<div class="neg-change-badge neg-changes-notice">'
        + '<b>Hay cambios pendientes de aceptacion. Ambas partes deben aceptar antes de firmar.</b></div>'
        + '<div class="neg-edit-actions mt-sm">'
        + '<button type="button" class="btn btn-brand btn-sm" id="neg-accept-changes">Aceptar cambios</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" id="neg-sim-other-accept">Simular: otra parte acepta</button>'
        + '</div>';

      document.getElementById('neg-accept-changes').addEventListener('click', function() {
        var keys = Object.keys(activeConv.terms);
        for (var i = 0; i < keys.length; i++) {
          activeConv.terms[keys[i]].acceptedByMe = true;
        }
        checkAllAccepted();
        renderBody();
      });
      document.getElementById('neg-sim-other-accept').addEventListener('click', function() {
        var keys = Object.keys(activeConv.terms);
        for (var i = 0; i < keys.length; i++) {
          activeConv.terms[keys[i]].acceptedByOther = true;
        }
        checkAllAccepted();
        renderBody();
        renderConvList();
      });
    } else if (!isSigned) {
      actsEl.innerHTML = '<button type="button" class="btn btn-brand btn-full" id="neg-to-firma">Revisar y firmar</button>';
      document.getElementById('neg-to-firma').addEventListener('click', function() {
        currentStep = 3;
        activeConv.step = 3;
        renderSteps();
        renderBody();
      });
    }

    document.getElementById('neg-back-acuerdo').addEventListener('click', function() {
      currentStep = isSigned ? 4 : 1;
      renderSteps();
      renderBody();
    });
  }

  function checkAllAccepted() {
    var keys = Object.keys(activeConv.terms);
    for (var i = 0; i < keys.length; i++) {
      var t = activeConv.terms[keys[i]];
      if (t.acceptedByMe && t.acceptedByOther) {
        t.changed = false;
      }
    }
  }

  function downloadContract() {
    if (!activeConv) return;
    var contractEl = document.querySelector('.neg-contract-preview');
    if (!contractEl) return;
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
      + '<title>Contrato de Arriendo - Lofti</title>'
      + '<style>'
      + 'body{font-family:"Geist",system-ui,sans-serif;max-width:700px;margin:40px auto;padding:0 24px;color:#1F1B19;line-height:1.6}'
      + 'h4{color:#6B1518;text-align:center;font-size:1.125rem;margin:0 0 12px}'
      + 'p{margin:0 0 10px;font-size:.9375rem}'
      + 'mark{background:rgba(174,164,50,.25);padding:1px 4px;border-radius:3px}'
      + 'img{height:32px;display:block;margin:0 auto 8px}'
      + '.neg-change-badge{display:none}'
      + '.neg-garantia-nota{font-size:.8125rem;color:#6B625A}'
      + '@media print{body{margin:20px}}'
      + '</style></head><body>'
      + contractEl.innerHTML
      + '</body></html>');
    w.document.close();
    // Print dialog is UI-initiated, acceptable here
    w.print();
  }

  // ── Step 3: Firma (§83 — NOT_CONFIGURED) ──
  function renderStepFirma() {
    if (hasPendingChanges(activeConv)) {
      bodyEl.innerHTML = demoBanner()
        + '<div class="neg-step-info">'
        + '<div class="neg-locked-notice"><b>⚠ Cambios pendientes</b><p>Hay cambios en las condiciones que ambas partes deben aceptar antes de poder firmar.</p></div>'
        + '<button type="button" class="btn btn-brand btn-full mt-md" id="neg-review-changes">Revisar cambios en contrato</button>'
        + '<div class="neg-cancel-bar"><button type="button" class="btn btn-ghost btn-sm" id="neg-back-from-firma">Volver</button></div>'
        + '</div>';
      document.getElementById('neg-review-changes').addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
      document.getElementById('neg-back-from-firma').addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
      return;
    }

    var youLabel = isOwner ? 'Tu (dueno)' : 'Tu (inquilino)';
    var otherLabel = activeConv.otherName;
    var signMe = false;
    var signOther = false;

    function paintFirma() {
      bodyEl.innerHTML = demoBanner()
        + '<div class="neg-step-info">'
        + '<div class="neg-firma-notice">'
        + '<b>⚠ Firma electronica pendiente de integracion</b>'
        + '<p>La firma electronica requiere un proveedor certificado segun Ley 19.799. Esta funcionalidad se habilitara cuando el proveedor este integrado.</p>'
        + '</div>'
        + '<p class="proc-note">Ambas partes firman con firma simple. Una vez firmado, el contrato NO puede ser modificado.</p>'
        + '<div class="neg-locked-notice"><b>⚠ Importante</b><p>Al firmar, todas las condiciones quedan definitivas. Revisa el contrato antes de firmar.</p></div>'
        + '<div class="sign-row">'
        + '<div class="sign-card' + (signMe ? ' signed' : '') + '"><b>' + youLabel + '</b><span class="st">' + (signMe ? '✓ Firmado' : 'Pendiente') + '</span></div>'
        + '<div class="sign-card' + (signOther ? ' signed' : '') + '"><b>' + otherLabel + '</b><span class="st">' + (signOther ? '✓ Firmado' : 'Pendiente') + '</span></div>'
        + '</div>'
        + '<div id="neg-firma-actions"></div>'
        + '<div class="neg-cancel-bar">'
        + (signMe ? '' : '<button type="button" class="btn btn-ghost btn-sm" id="neg-back-review">Volver a revisar contrato</button>')
        + '</div></div>';

      var acts = document.getElementById('neg-firma-actions');
      if (!signMe) {
        acts.innerHTML = '<button type="button" class="btn btn-brand btn-full" id="neg-sign" disabled title="Firma electronica pendiente de integracion con proveedor certificado">Firmar con firma electronica (no disponible)</button>'
          + '<div class="neg-sim-box mt-sm"><button type="button" class="btn btn-ghost btn-sm" id="neg-sim-sign-me">Simular firma propia (demo)</button></div>';
        document.getElementById('neg-sim-sign-me').addEventListener('click', function() {
          signMe = true;
          if (typeof loftiToast === 'function') loftiToast('Firma simulada (demo). Requiere proveedor certificado.', 3000);
          paintFirma();
        });
        var backReview = document.getElementById('neg-back-review');
        if (backReview) backReview.addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
      } else if (!signOther) {
        acts.innerHTML = '<p class="proc-note">Esperando firma de ' + otherLabel + '...</p>'
          + '<div class="neg-sim-box mt-sm"><button type="button" class="btn btn-ghost btn-sm" id="neg-sim-sign">Simular firma contraparte (demo)</button></div>';
        document.getElementById('neg-sim-sign').addEventListener('click', function() { signOther = true; paintFirma(); });
      } else {
        activeConv.bothSigned = true;
        activeConv.status = 'firmado';
        var keys = Object.keys(activeConv.terms);
        for (var i = 0; i < keys.length; i++) {
          activeConv.terms[keys[i]].locked = true;
          activeConv.terms[keys[i]].changed = false;
        }
        acts.innerHTML = '<div class="proc-done"><div class="big">✓</div><b class="neg-done-title">Contrato firmado (simulacion demo)</b>'
          + '<p class="proc-note mt-sm">En produccion, la firma requiere proveedor certificado (Ley 19.799). El contrato ya no puede ser modificado.</p></div>'
          + '<button type="button" class="btn btn-brand btn-full mt-sm" id="neg-to-pago">Ir al primer pago</button>';
        document.getElementById('neg-to-pago').addEventListener('click', function() {
          currentStep = 4;
          activeConv.step = 4;
          renderSteps();
          renderBody();
          renderConvList();
        });
        renderConvList();
      }
    }
    paintFirma();
  }

  // ── Step 4: Pago (§86-§88 — Venti NOT_CONFIGURED) ──
  function renderStepPago() {
    var amt = activeConv.offer;
    var loftiFee = 10000;

    // §86: Use quoteMonthly if available
    var quote = null;
    if (typeof window.quoteMonthly === 'function') {
      try {
        quote = window.quoteMonthly({ rentClp: amt, method: 'debit' });
      } catch (e) { /* fallback below */ }
    }

    var tenantTotal = quote ? quote.tenantTotalClp : (amt + loftiFee);
    var ownerNet = quote ? quote.ownerNetClp : (amt - loftiFee);
    var ventiFee = quote ? quote.ventiFeeClp : 0;
    var loftiTotal = quote ? quote.loftiFeeTotalClp : (loftiFee * 2);

    if (!isOwner) {
      bodyEl.innerHTML = demoBanner()
        + '<div class="neg-step-info">'
        + '<div class="neg-firma-notice">'
        + '<b>⚠ Pasarela de pago pendiente de integracion</b>'
        + '<p>La pasarela Venti no esta configurada. Los pagos quedaran en estado pendiente hasta que se integre el proveedor.</p>'
        + '</div>'
        + '<div class="neg-pago-detail">'
        + '<div class="pay2-row"><span>Renta (primer mes)</span><b class="mono">' + fmt(amt) + '</b></div>'
        + '<div class="pay2-row sub"><span>Cargo Lofti</span><span>' + fmt(loftiFee) + '</span></div>'
        + '<div class="pay2-row total"><span>Total a pagar</span><b>' + fmt(tenantTotal) + '</b></div>'
        + '</div>'
        + '<div class="neg-garantia-box">'
        + '<p><b>Garantia</b>: ' + fmt(amt * (activeConv.terms.garantia ? activeConv.terms.garantia.value : 1)) + '</p>'
        + '<p class="neg-garantia-nota">La garantia es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantias.</p>'
        + '</div>'
        + '<button type="button" class="btn btn-brand btn-full" id="neg-pay" disabled title="Pasarela de pago pendiente de integracion">Pagar con Venti (no disponible)</button>'
        + '<p class="proc-note mt-sm">El pago se habilitara cuando Venti este integrado.</p>'
        + '<div class="neg-cancel-bar"><button type="button" class="btn btn-ghost btn-sm" id="neg-view-contract">Ver contrato firmado</button></div>'
        + '</div>';
      var vc = document.getElementById('neg-view-contract');
      if (vc) vc.addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
    } else {
      bodyEl.innerHTML = demoBanner()
        + '<div class="neg-step-info">'
        + '<div class="neg-firma-notice">'
        + '<b>⚠ Pasarela de pago pendiente de integracion</b>'
        + '<p>Venti no esta configurada. Los pagos se habilitaran cuando se integre la pasarela.</p>'
        + '</div>'
        + '<p class="proc-note">El inquilino paga dentro de Lofti. Venti procesa y te abona a tu cuenta.</p>'
        + '<div class="neg-pago-detail">'
        + '<div class="pay2-row"><span>Renta</span><b class="mono">' + fmt(amt) + '</b></div>'
        + '<div class="pay2-row sub"><span>Cargo Lofti</span><span>-' + fmt(loftiFee) + '</span></div>'
        + (ventiFee > 0 ? '<div class="pay2-row sub"><span>Comision Venti (estimada)</span><span>-' + fmt(ventiFee) + '</span></div>' : '')
        + '<div class="pay2-row total"><span>Abono estimado a tu cuenta</span><b>' + fmt(ownerNet) + '</b></div>'
        + '</div>'
        + '<div class="neg-pago-detail mt-sm">'
        + '<div class="pay2-row sub"><span>Ingreso Lofti por contrato</span><span>' + fmt(loftiTotal) + '/mes</span></div>'
        + '</div>'
        + '<p class="proc-note mt-sm">El pago se habilitara cuando Venti este integrado.</p>'
        + '<div class="neg-cancel-bar"><button type="button" class="btn btn-ghost btn-sm" id="neg-view-contract2">Ver contrato firmado</button></div>'
        + '</div>';
      var vc2 = document.getElementById('neg-view-contract2');
      if (vc2) vc2.addEventListener('click', function() { currentStep = 2; renderSteps(); renderBody(); });
    }
  }

  // ── Chat form ──
  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var text = inputEl.value.trim();
      if (!text || !activeConv) return;
      activeConv.messages.push({ from: 'me', text: text, time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }) });
      inputEl.value = '';
      renderChat();
    });
  }

  if (backBtn) {
    backBtn.addEventListener('click', goBack);
  }

  // ── Init ──
  if (convList) convList.innerHTML = '<div class="loading-placeholder" style="padding:2rem;text-align:center;color:var(--muted)">Cargando negociaciones...</div>';
  fetchNegotiations(function(data, demo) {
    CONVERSATIONS = data;
    isDemo = demo;
    renderConvList();
  });
})();
