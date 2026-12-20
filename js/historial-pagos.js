(function() {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);
  var isOwner = !!(SESSION && SESSION.isOwner());

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  /* Los totales de la pasarela cambian al moverse entre pasos y al cambiar de
     medio de pago: se emiten como celda con clave y js/monto-animado.js los
     rellena, de modo que la cifra ruede aunque el modal se vuelva a pintar
     entero. Sin el módulo, texto formateado a secas. */
  function monto(clave, valor) {
    return window.LOFTI_MONTO ? window.LOFTI_MONTO.html(clave, valor) : fmt(valor);
  }
  function el(id) { return document.getElementById(id); }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3000); }

  var MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var MONTHS_SHORT = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];

  function periodLabel(period) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(period || ''));
    if (!m) return String(period || '');
    return MONTHS[Number(m[2]) - 1] + ' ' + m[1];
  }
  function humanDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '—';
    return Number(m[3]) + ' ' + MONTHS_SHORT[Number(m[2]) - 1] + ' ' + m[1];
  }

  /* El servicio guarda 'approved' al cerrar el período, no 'payment_approved':
     ese último es solo la clave de transición de la máquina de estados. */
  var APPROVED = 'approved';
  var STATUS = {
    payment_pending:  { label: 'Pendiente', cls: 'pay-status--pendiente' },
    approved:         { label: 'Pagado',    cls: 'pay-status--pagado' },
    payment_rejected: { label: 'Rechazado', cls: 'pay-status--fallido' }
  };
  var METHOD_LABEL = { debit: 'Tarjeta de débito', credit: 'Tarjeta de crédito' };

  var body = el('pay-body');
  var summaryEl = el('pay-summary');
  var filterStatus = el('pay-filter-status');
  var filterYear = el('pay-filter-year');
  var exportBtn = el('pay-export');
  var paginationEl = el('pay-pagination');

  var payments = [];
  var contract = null;
  var contracts = [];

  /* ── Datos ──────────────────────────────────────────────────────────── */
  function load() {
    if (!isDemo) {
      payments = [];
      render();
      return;
    }
    /* Todos los arriendos vigentes, no solo el primero: un propietario con
       dos pisos arrendados veía los pagos de uno y del otro nada, sin que
       nada en pantalla dijera que faltaban. */
    contracts = SERVICE.activeContracts ? SERVICE.activeContracts() : [];
    contract = contracts[0] || null;
    payments = contracts.reduce(function (acc, c) {
      return acc.concat(SERVICE.paymentsOf(c.id));
    }, []).sort(function (a, b) {
      return String(b.period).localeCompare(String(a.period));
    });
    render();
  }

  function filtered() {
    var year = filterYear ? filterYear.value : '';
    var status = filterStatus ? filterStatus.value : '';
    return payments.filter(function (p) {
      if (year && String(p.period).slice(0, 4) !== year) return false;
      if (status && p.status !== status) return false;
      return true;
    });
  }

  /* ── Tabla ──────────────────────────────────────────────────────────── */
  function fillYears() {
    if (!filterYear) return;
    var years = [];
    payments.forEach(function (p) {
      var y = String(p.period).slice(0, 4);
      if (y && years.indexOf(y) === -1) years.push(y);
    });
    years.sort().reverse();
    var keep = filterYear.value;
    filterYear.innerHTML = '<option value="">Todos los años</option>'
      + years.map(function (y) { return '<option value="' + y + '">' + y + '</option>'; }).join('');
    if (keep) filterYear.value = keep;
  }

  /* El propietario llega a esta pantalla desde «Cobros» y no paga: cobra. El
     mismo título y la misma bajada para los dos decían «Revisa tus pagos» a
     quien los recibe. */
  function nombrarPagina() {
    var t = el('pay-title'), l = el('pay-lead');
    if (t) t.textContent = isOwner ? 'Cobros' : 'Historial de pagos';
    if (l) {
      l.textContent = isOwner
        ? 'Revisa lo que has recibido mes a mes y descarga cada comprobante.'
        : 'Revisa tus pagos anteriores y descarga recibos.';
    }
    document.title = (isOwner ? 'Cobros' : 'Historial de pagos') + ' | Lofti';
  }

  function render() {
    fillYears();
    var rows = filtered();

    /* Las tarjetas resumen todo el historial, nunca lo filtrado: filtrar por
       «Pendiente» dejaría «Pagado en total» en $0, que es exacto y no sirve
       de nada. Lo que faltaba era decirlo. */
    var aviso = el('pay-filter-note');
    if (aviso) {
      var filtrando = rows.length !== payments.length;
      aviso.hidden = !filtrando;
      if (filtrando) {
        aviso.textContent = rows.length === 0
          ? 'Ningún pago coincide con el filtro. Las cifras de arriba son de todo el historial.'
          : 'Viendo ' + rows.length + ' de ' + payments.length
            + ' pagos. Las cifras de arriba son de todo el historial.';
      }
    }

    if (summaryEl) {
      var paid = 0, pending = 0, rejected = 0, count = 0, nRejected = 0, estimado = false;
      payments.forEach(function (p) {
        var q = SERVICE ? SERVICE.quote(p.rentClp, p.method) : null;
        var amount = isOwner ? (q ? q.ownerNetClp : p.rentClp) : (q ? q.tenantTotalClp : p.rentClp);
        if (p.status === APPROVED) { paid += amount; count++; return; }
        /* Un cobro rechazado no es un cobro por vencer. Antes el «else» los
           sumaba juntos: un marzo que falló hace nueve meses engordaba la
           cifra «Pendiente» junto al arriendo de enero, y nada decía cuál era
           cuál. La tabla ya los distingue —«Rechazado» con «Reintentar pago»
           frente a «Pendiente» con «Pagar»—; el resumen no. */
        if (p.status === 'payment_rejected') { rejected += amount; nRejected++; return; }
        pending += amount;
        /* Sin medio de pago elegido el neto del propietario es estimación, y
           cada fila lo dice. La tarjeta sumaba estimaciones y cifras firmes y
           las presentaba como una sola cantidad exacta. */
        if (isOwner && !p.method) estimado = true;
      });
      /* Lo que falta por pagar va primero y ocupa el ancho: es el dato por el
         que se entra. Detrás, los acumulados en dos columnas compactas. Con
         tres tarjetas iguales en el móvil quedaban dos arriba y una huérfana
         debajo, y la más importante podía caer en cualquiera de las tres. */
      summaryEl.innerHTML =
        card(fmt(pending), isOwner ? 'Por recibir' : 'Por pagar',
             estimado ? 'estimado' : '', 'pay-summary-card--principal')
        + (nRejected
            ? card(fmt(rejected), nRejected === 1 ? 'Rechazado' : 'Rechazados', '', 'pay-summary-card--fallido')
            : '')
        + card(fmt(paid), isOwner ? 'Recibido en total' : 'Pagado en total')
        + card(String(count), count === 1 ? 'Mes pagado' : 'Meses pagados');
    }

    if (!body) return;

    if (rows.length === 0) {
      body.innerHTML = '<tr><td colspan="6" style="padding:32px 16px">'
        + '<div class="empty-state"><h2 class="h3">Todavía no hay pagos</h2>'
        + '<p>' + (isOwner
            ? 'Cuando un contrato esté vigente, aquí aparecen los cobros mes a mes.'
            : 'Cuando tengas un contrato vigente, aquí aparece cada mes de arriendo.') + '</p>'
        + '</div></td></tr>';
      if (paginationEl) paginationEl.innerHTML = '';
      return;
    }

    body.innerHTML = rows.map(function (p) {
      var st = STATUS[p.status] || { label: p.status, cls: '' };
      var q = SERVICE.quote(p.rentClp, p.method);
      var amount = isOwner ? q.ownerNetClp : q.tenantTotalClp;
      var action = '';
      if (!isOwner && (p.status === 'payment_pending' || p.status === 'payment_rejected')) {
        action = '<button type="button" class="btn btn-brand btn-sm" data-pay="' + esc(p.id) + '">'
          + (p.status === 'payment_rejected' ? 'Reintentar pago' : 'Pagar') + '</button>';
      } else if (p.status === APPROVED) {
        action = '<button type="button" class="pay-receipt-btn" data-receipt="' + esc(p.id) + '">Comprobante</button>';
      }
      return '<tr>'
        + '<td>' + etiqueta('Fecha') + esc(humanDate(p.dueDate)) + '</td>'
        + '<td class="pay-concepto">' + etiqueta('Concepto') + 'Arriendo ' + esc(periodLabel(p.period))
          /* Con un solo arriendo la vivienda sobra: es la única. Con dos, sin
             ella no se sabe de cuál es la fila. */
          + (contracts.length > 1 && propertyTitle(p)
            ? '<span class="pay-vivienda">' + esc(propertyTitle(p)) + '</span>' : '')
        + '</td>'
        + '<td>' + etiqueta('Método') + esc(p.method ? (METHOD_LABEL[p.method] || p.method) : '—') + '</td>'
        /* Sin medio de pago elegido, la comisión de la pasarela todavía no
           está determinada: el neto del propietario es una estimación. */
        /* El desglose, debajo del monto: once filas de «Arriendo enero
           $460.000» sobre una renta de $450.000 dejaban el cargo de Lofti
           invisible justo donde se paga. */
        + '<td class="pay-amount">' + etiqueta('Monto') + fmt(amount)
          + ((isOwner && !p.method) ? ' <span class="muted small">estimado</span>' : '')
          + '<span class="pay-desglose">' + (isOwner
            ? fmt(q.rentClp) + ' menos ' + fmt(q.ownerFeeClp) + ' de Lofti'
              + (p.method ? ' y ' + fmt(q.gatewayFeeClp) + ' de pasarela' : '')
            : fmt(q.rentClp) + ' + ' + fmt(q.tenantFeeClp) + ' de Lofti')
          + '</span></td>'
        + '<td>' + etiqueta('Estado') + '<span class="pay-status ' + st.cls + '">' + esc(st.label) + '</span></td>'
        + '<td class="pay-accion">' + action + '</td>'
        + '</tr>';
    }).join('');

    Array.prototype.forEach.call(body.querySelectorAll('[data-pay]'), function (b) {
      b.addEventListener('click', function () { openGateway(this.dataset.pay); });
    });
    Array.prototype.forEach.call(body.querySelectorAll('[data-receipt]'), function (b) {
      b.addEventListener('click', function () { showReceipt(this.dataset.receipt); });
    });
    if (paginationEl) paginationEl.innerHTML = '';
  }

  /* En celular la tabla se convierte en fichas verticales. La cabecera deja
     de verse, asi que cada celda lleva su etiqueta en el DOM y no en un
     ::before: el contenido generado no lo anuncian todos los lectores de
     pantalla. En escritorio la etiqueta va con display:none, que la saca del
     arbol de accesibilidad y evita que se lea dos veces junto al <th>. */
  function etiqueta(texto) {
    return '<span class="pay-td-label">' + esc(texto) + '</span>';
  }

  function card(value, label, nota, extraCls) {
    return '<div class="pay-summary-card' + (extraCls ? ' ' + extraCls : '') + '">'
      + '<strong>' + esc(value) + (nota ? ' <span class="pay-summary-nota">' + esc(nota) + '</span>' : '') + '</strong>'
      + '<span>' + esc(label) + '</span></div>';
  }

  /* ── Pasarela de pago en cinco pasos (§17) ──────────────────────────────
     Sin números de tarjeta, CVV, credenciales bancarias ni RUT. El
     resultado lo elige quien prueba: nunca un temporizador que "aprueba"
     solo. El adaptador real de Venti sigue en NOT_CONFIGURED. */

  var GW_STEPS = ['Resumen', 'Medio de pago', 'Confirmación', 'Resultado', 'Comprobante'];
  var gw = null;

  function openGateway(paymentId) {
    var p = payments.filter(function (x) { return x.id === paymentId; })[0];
    if (!p) { toast('No encontramos ese período'); return; }
    gw = { payment: p, step: 1, method: 'debit', outcome: null, result: null };
    renderGateway();
  }

  function closeGateway() {
    /* El id, antes de soltar gw: load() vuelve a pintar la tabla y destruye el
       botón que abrió la pasarela, así que el foco que _modalTrap devuelve
       apunta a un nodo que ya no existe. Hay que buscarlo otra vez. */
    var idPagado = gw && gw.payment ? gw.payment.id : null;
    gw = null;
    var host = el('pay-gateway');
    /* Soltar antes de quitar: _modalTrap.close libera el fondo y quita la
       inercia del resto de la página. */
    if (host && window._modalTrap) window._modalTrap.close(host);
    if (host) host.remove();
    document.body.classList.remove('modal-open');
    load();
    if (idPagado && body) {
      var vuelta = body.querySelector('[data-pay="' + idPagado + '"], [data-receipt="' + idPagado + '"]');
      if (vuelta) vuelta.focus();
    }
  }

  function gatewayHost() {
    var host = el('pay-gateway');
    if (!host) {
      host = document.createElement('div');
      host.id = 'pay-gateway';
      host.className = 'modal-backdrop';
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-modal', 'true');
      host.setAttribute('aria-labelledby', 'pay-gw-title');
      document.body.appendChild(host);
      document.body.classList.add('modal-open');
      /* El modal se declaraba aria-modal="true" y dejaba el fondo entero
         alcanzable: el lector de pantalla oía que el resto de la página está
         oculto mientras el teclado se iba justo ahí. Pulsabas «Pagar» y el
         foco se quedaba detrás, en la tabla. _modalTrap mete el foco dentro,
         vuelve inerte lo demás y lo devuelve al cerrar. */
      if (window._modalTrap) window._modalTrap.open(host);
      host.dataset.reciénAbierto = '1';
    }
    return host;
  }

  function renderGateway() {
    if (!gw) return;
    var host = gatewayHost();
    var p = gw.payment;
    var q = SERVICE.quote(p.rentClp, gw.method);

    var steps = '<ol class="gw-steps">' + GW_STEPS.map(function (label, i) {
      var n = i + 1;
      var cls = n < gw.step ? 'done' : (n === gw.step ? 'active' : '');
      return '<li class="' + cls + '">' + esc(label) + '</li>';
    }).join('') + '</ol>';

    host.innerHTML = '<div class="modal-panel gw-panel">'
      + '<div class="gw-head">'
        + '<h2 class="h3" id="pay-gw-title">Pagar arriendo de ' + esc(periodLabel(p.period)) + '</h2>'
        + '<button type="button" class="modal-close" id="gw-close" aria-label="Cerrar">&times;</button>'
      + '</div>'
      + '<p class="demo-watermark-inline">PAGO DE DEMOSTRACIÓN — NO SE MUEVE DINERO REAL</p>'
      + steps
      + '<div class="gw-body">' + gatewayStep(p, q) + '</div>'
      + '</div>';
    if (window.LOFTI_MONTO) window.LOFTI_MONTO.scan(host);

    var close = el('gw-close');
    if (close) close.addEventListener('click', closeGateway);
    host.addEventListener('click', function (e) { if (e.target === host) closeGateway(); });

    /* gatewayHost() crea el modal vacío y solo después se le pone el
       contenido, así que cuando _modalTrap buscó algo que enfocar no había
       nada. El foco entra aquí, una sola vez por apertura: en los pasos
       siguientes se queda donde lo dejó quien navega. */
    if (host.dataset.reciénAbierto && close) {
      delete host.dataset.reciénAbierto;
      close.focus();
    }

    Array.prototype.forEach.call(host.querySelectorAll('[data-gw]'), function (b) {
      b.addEventListener('click', function () { gatewayAction(this.dataset.gw); });
    });
    Array.prototype.forEach.call(host.querySelectorAll('[name="gw-method"]'), function (r) {
      r.addEventListener('change', function () { gw.method = this.value; renderGateway(); });
    });
    Array.prototype.forEach.call(host.querySelectorAll('[name="gw-outcome"]'), function (r) {
      r.addEventListener('change', function () { gw.outcome = this.value; });
    });
  }

  function gatewayStep(p, q) {
    if (gw.step === 1) {
      return '<dl class="neg-quote">'
          + '<dt>Arriendo de ' + esc(periodLabel(p.period)) + '</dt><dd>' + monto('gw-renta', q.rentClp) + '</dd>'
          + '<dt>Comisión Lofti</dt><dd>' + monto('gw-fee', q.tenantFeeClp) + '</dd>'
          + '<dt>Total a pagar</dt><dd>' + monto('gw-total', q.tenantTotalClp) + '</dd>'
        + '</dl>'
        + '<p class="muted small">Vence el ' + esc(humanDate(p.dueDate)) + '. '
        + 'La garantía no pasa por Lofti y no se cobra aquí.</p>'
        + '<div class="neg-actions"><button type="button" class="btn btn-brand" data-gw="next">Continuar</button></div>';
    }

    if (gw.step === 2) {
      return '<fieldset class="gw-field"><legend>¿Con qué medio pagas?</legend>'
          + radio('gw-method', 'debit', 'Tarjeta de débito', gw.method === 'debit')
          + radio('gw-method', 'credit', 'Tarjeta de crédito', gw.method === 'credit')
        + '</fieldset>'
        + '<p class="muted small">Esta demostración no pide número de tarjeta, CVV, clave ni RUT. '
        + 'La pasarela real no está conectada.</p>'
        + '<dl class="neg-quote">'
          + '<dt>Tú pagas</dt><dd>' + monto('gw-total', q.tenantTotalClp) + '</dd>'
          + '<dt>Comisión de la pasarela, a cargo del propietario</dt><dd>' + monto('gw-pasarela', q.gatewayFeeClp) + '</dd>'
          + '<dt>El propietario recibe</dt><dd>' + monto('gw-neto', q.ownerNetClp) + '</dd>'
        + '</dl>'
        + '<div class="neg-actions">'
          + '<button type="button" class="btn btn-ghost" data-gw="back">Volver</button>'
          + '<button type="button" class="btn btn-brand" data-gw="next">Continuar</button>'
        + '</div>';
    }

    if (gw.step === 3) {
      return '<p>Vas a pagar <strong>' + monto('gw-total', q.tenantTotalClp) + '</strong> con '
        + esc(METHOD_LABEL[gw.method]) + ', por el arriendo de ' + esc(periodLabel(p.period)) + '.</p>'
        + '<fieldset class="gw-field"><legend>Resultado que quieres probar</legend>'
          + radio('gw-outcome', 'approved', 'La pasarela aprueba el pago', gw.outcome === 'approved')
          + radio('gw-outcome', 'rejected', 'La pasarela rechaza el pago', gw.outcome === 'rejected')
        + '</fieldset>'
        + '<p class="muted small">Eliges el resultado a propósito: así puedes ver también el camino '
        + 'del rechazo y el reintento. Ningún temporizador aprueba nada por su cuenta.</p>'
        + '<div class="neg-actions">'
          + '<button type="button" class="btn btn-ghost" data-gw="back">Volver</button>'
          + '<button type="button" class="btn btn-brand" data-gw="submit">Confirmar pago</button>'
        + '</div>';
    }

    if (gw.step === 4) {
      var r = gw.result;
      if (r && r.ok && r.payment.status === APPROVED) {
        return '<p class="neg-ok">Pago aprobado.</p>'
          + '<p>Quedó registrado el arriendo de ' + esc(periodLabel(p.period)) + '.</p>'
          + '<div class="neg-actions"><button type="button" class="btn btn-brand" data-gw="next">Ver comprobante</button></div>';
      }
      return '<p class="gw-bad">La pasarela rechazó el pago.</p>'
        + '<p>El período sigue pendiente. Puedes intentarlo otra vez con el mismo medio u otro.</p>'
        + '<div class="neg-actions">'
          + '<button type="button" class="btn btn-brand" data-gw="retry">Reintentar</button>'
          + '<button type="button" class="btn btn-ghost" data-gw="close">Cerrar</button>'
        + '</div>';
    }

    var paid = gw.result && gw.result.payment;
    var pq = paid ? SERVICE.quote(paid.rentClp, paid.method) : q;

    /* El comprobante en papel reemplaza a la lista de campos. Solo se pinta
       si hay un pago aprobado de verdad: lofti-receipt.js devuelve cadena
       vacía para cualquier otro estado, y entonces se cae a la lista. */
    var papel = paid && window.LOFTI_RECEIPT
      ? window.LOFTI_RECEIPT.render(paid, { titulo: propertyTitle(paid) })
      : '';

    if (papel) {
      return papel
        /* Lo que el papel no dice, porque es del propietario y no de quien
           paga, se queda fuera del comprobante. */
        + '<p class="gw-owner-note muted">El propietario recibe '
          + monto('gw-neto', pq.ownerNetClp) + ' por este período.</p>'
        + '<div class="neg-actions">'
          + '<button type="button" class="btn btn-secondary" data-gw="print">Descargar comprobante</button>'
          + '<button type="button" class="btn btn-brand" data-gw="close">Listo</button>'
        + '</div>';
    }

    return '<dl class="neg-quote">'
        + '<dt>Comprobante</dt><dd>' + esc(paid ? paid.receiptId : '—') + '</dd>'
        + '<dt>Período</dt><dd>' + esc(periodLabel(p.period)) + '</dd>'
        + '<dt>Medio</dt><dd>' + esc(METHOD_LABEL[paid ? paid.method : gw.method]) + '</dd>'
        + '<dt>Pagaste</dt><dd>' + monto('gw-total', pq.tenantTotalClp) + '</dd>'
        + '<dt>El propietario recibe</dt><dd>' + monto('gw-neto', pq.ownerNetClp) + '</dd>'
      + '</dl>'
      + '<p class="demo-watermark-inline">DOCUMENTO DE DEMOSTRACIÓN — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA</p>'
      + '<div class="neg-actions"><button type="button" class="btn btn-brand" data-gw="close">Listo</button></div>';
  }

  function radio(name, value, label, checked) {
    var id = name + '-' + value;
    return '<label class="gw-radio" for="' + id + '">'
      + '<input type="radio" id="' + id + '" name="' + name + '" value="' + value + '"'
      + (checked ? ' checked' : '') + '>'
      + '<span>' + esc(label) + '</span></label>';
  }

  /* De qué vivienda es este pago. Sin contrato o sin propiedad se devuelve
     vacío y el comprobante omite la línea, en vez de decir «undefined». */
  function contratoDe(pago) {
    if (!pago || !pago.contractId) return contract;
    for (var i = 0; i < contracts.length; i++) {
      if (contracts[i].id === pago.contractId) return contracts[i];
    }
    return contract;
  }

  /* De qué vivienda es ESTE pago. Antes salía siempre del primer contrato, así
     que con dos arriendos el comprobante nombraba la vivienda equivocada. */
  function propertyTitle(pago) {
    var c = contratoDe(pago);
    if (!c || !c.propertyId || !SERVICE.property) return '';
    var p = SERVICE.property(c.propertyId);
    return p && p.titulo ? p.titulo : '';
  }

  function gatewayAction(what) {
    if (!gw) return;
    if (what === 'close') { closeGateway(); return; }
    /* Imprimir es lo que el navegador ya sabe hacer, y el diálogo de impresión
       deja guardar en PDF. Un generador de PDF propio sería otra dependencia
       para el mismo resultado. El CSS de impresión está en el bloque V9-7. */
    if (what === 'print') { window.print(); return; }
    if (what === 'back')  { gw.step = Math.max(1, gw.step - 1); renderGateway(); return; }
    if (what === 'next')  { gw.step = Math.min(5, gw.step + 1); renderGateway(); return; }
    if (what === 'retry') { gw.step = 2; gw.outcome = null; gw.result = null; renderGateway(); return; }

    if (what === 'submit') {
      if (!gw.outcome) { toast('Elige el resultado que quieres probar'); return; }
      /* Un período rechazado vuelve a pendiente antes de reintentar: la
         máquina de estados no va de rechazado a aprobado de un salto. */
      if (gw.payment.status === 'payment_rejected') {
        var back = SERVICE.retryPayment(gw.payment.id);
        if (!back.ok) { toast(back.error); return; }
      }
      var r = SERVICE.simulatePayment(gw.payment.id, gw.method, gw.outcome);
      if (!r.ok) { toast(r.error); return; }
      gw.result = r;
      gw.step = 4;
      /* Releer: el servicio pudo abrir el período siguiente. */
      load();
      gw.payment = payments.filter(function (x) { return x.id === gw.payment.id; })[0] || gw.payment;
      renderGateway();
    }
  }

  /* ── Comprobante de un pago ya aprobado ─────────────────────────────── */
  function showReceipt(paymentId) {
    var p = payments.filter(function (x) { return x.id === paymentId; })[0];
    if (!p) return;
    gw = { payment: p, step: 5, method: p.method, outcome: 'approved', result: { ok: true, payment: p } };
    renderGateway();
  }

  /* ── Exportar ───────────────────────────────────────────────────────── */
  if (exportBtn) {
    exportBtn.addEventListener('click', function () {
      var rows = filtered();
      if (rows.length === 0) { toast('No hay pagos que exportar'); return; }
      var csv = 'Periodo,Vence,Medio,Renta,Total inquilino,Neto propietario,Estado,Comprobante\n';
      rows.forEach(function (p) {
        var q = SERVICE.quote(p.rentClp, p.method);
        csv += [p.period, p.dueDate, p.method || '', q.rentClp, q.tenantTotalClp,
                q.ownerNetClp, p.status, p.receiptId || ''].join(',') + '\n';
      });
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'pagos-lofti-demostracion.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  if (filterYear) filterYear.addEventListener('change', render);
  if (filterStatus) filterStatus.addEventListener('change', render);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && gw) closeGateway();
  });

  nombrarPagina();
  load();
})();
