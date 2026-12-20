(function() {
  'use strict';

  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var depositVal = function(v) { return typeof v === 'number' ? v : 1; };

  var MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  function formatDate(d) {
    if (!d) return '';
    var dt = typeof d === 'string' ? new Date(d) : d;
    return dt.getDate() + ' de ' + MONTHS[dt.getMonth()] + ' de ' + dt.getFullYear();
  }

  function today() { return formatDate(new Date()); }

  // ── Document header HTML ──
  function docHeader(title, subtitle, version, docDate) {
    var dateStr = docDate ? formatDate(docDate) : today();
    return '<div class="doc-header">'
      + '<img src="img/principal.png" alt="Lofti" class="doc-header-logo">'
      + '<h1 class="doc-header-title">' + esc(title) + '</h1>'
      + (subtitle ? '<p class="doc-header-subtitle">' + esc(subtitle) + '</p>' : '')
      + '</div>'
      + (version ? '<div class="doc-version-info"><span>Versión ' + esc(String(version)) + '</span><span>Fecha: ' + dateStr + '</span></div>' : '');
  }

  // ── Document footer HTML ──
  function docFooter(isDemo) {
    return '<div class="doc-footer">'
      + '<p class="doc-footer-disclaimer">Este documento es un modelo referencial generado por Lofti. No constituye asesoría legal.</p>'
      + '<p class="doc-footer-meta">Lofti — Gestión de arriendos · Santiago de Chile · ' + new Date().getFullYear() + '</p>'
      + '</div>';
  }

  // ── Demo watermark ──
  function demoBanner(docType) {
    var suffix = docType ? ' (' + esc(docType) + ')' : '';
    return '<div class="doc-demo-mark">DOCUMENTO DE DEMOSTRACIÓN' + suffix + ' — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA</div>';
  }

  // ── Condition summary (key-value grid) ──
  function conditionSummary(pairs) {
    var html = '<dl class="doc-conditions">';
    for (var i = 0; i < pairs.length; i++) {
      html += '<dt>' + esc(pairs[i][0]) + '</dt><dd>' + pairs[i][1] + '</dd>';
    }
    return html + '</dl>';
  }

  // ── Signature block ──
  function signaturesHTML(owner, tenant) {
    return '<div class="doc-signatures doc-no-break">'
      + sigBlock('Arrendador (Propietario)', owner)
      + sigBlock('Arrendatario', tenant)
      + '</div>';
  }

  function sigBlock(label, data) {
    var signed = data && data.signed;
    return '<div class="doc-sig-block">'
      + '<p class="doc-sig-label">' + esc(label) + '</p>'
      + '<p class="doc-sig-name">' + esc(data ? data.name : '____________________') + '</p>'
      + (data && data.rut ? '<p class="doc-sig-rut">RUT: ' + esc(data.rut) + '</p>' : '')
      + '<p class="doc-sig-status ' + (signed ? 'doc-sig-status--signed' : 'doc-sig-status--pending') + '">'
      + (signed ? 'Firmado (simulado)' : 'Pendiente de firma') + '</p>'
      + '</div>';
  }

  // ── Payment breakdown ──
  function breakdownHTML(rows) {
    var html = '<div class="doc-breakdown">';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var cls = r.total ? ' doc-breakdown-row--total' : '';
      html += '<div class="doc-breakdown-row' + cls + '">'
        + '<span>' + esc(r.label) + '</span>'
        + '<span class="doc-breakdown-amount">' + fmt(r.amount) + '</span>'
        + '</div>';
    }
    return html + '</div>';
  }

  // ── Data table ──
  function dataTable(headers, rows) {
    var html = '<table class="doc-table"><thead><tr>';
    for (var h = 0; h < headers.length; h++) {
      html += '<th>' + esc(headers[h]) + '</th>';
    }
    html += '</tr></thead><tbody>';
    for (var r = 0; r < rows.length; r++) {
      html += '<tr>';
      for (var c = 0; c < rows[r].length; c++) {
        html += '<td>' + rows[r][c] + '</td>';
      }
      html += '</tr>';
    }
    return html + '</tbody></table>';
  }

  // ── Document viewer ──
  var viewerEl = null;

  function ensureViewer() {
    if (viewerEl) return viewerEl;
    viewerEl = document.createElement('div');
    viewerEl.className = 'doc-viewer';
    viewerEl.setAttribute('aria-hidden', 'true');
    viewerEl.setAttribute('role', 'dialog');
    viewerEl.setAttribute('aria-label', 'Visor de documento');
    viewerEl.innerHTML = '<div class="doc-viewer-inner">'
      + '<div class="doc-viewer-toolbar">'
      + '<div><span class="doc-toolbar-title"></span><span class="doc-toolbar-version"></span></div>'
      + '<div class="doc-viewer-actions">'
      + '<button type="button" class="doc-btn-print" aria-label="Imprimir">Imprimir</button>'
      + '<button type="button" class="doc-viewer-close" aria-label="Cerrar">&times;</button>'
      + '</div></div>'
      + '<div class="doc-viewer-body"></div>'
      + '</div>';
    document.body.appendChild(viewerEl);

    viewerEl.querySelector('.doc-viewer-close').addEventListener('click', closeViewer);
    viewerEl.querySelector('.doc-btn-print').addEventListener('click', printDoc);
    viewerEl.addEventListener('click', function(e) {
      if (e.target === viewerEl) closeViewer();
    });
    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && viewerEl.getAttribute('aria-hidden') === 'false') closeViewer();
    });
    return viewerEl;
  }

  /* El visor se abría sin llevarse el foco: quien navega con el teclado pulsaba
     «Ver contrato» y el foco se quedaba detrás, de modo que el siguiente Tab
     recorría la página tapada en vez del contrato. Y al cerrar, el foco no
     volvía al botón que lo abrió.

     No se usa window._modalTrap, que hace justo esto, porque oculta con la
     propiedad hidden y este visor se oculta con aria-hidden más CSS: al cerrar
     le pondría display:none y se perdería la transición. Son catorce líneas;
     el apaño para convivir con las dos formas de ocultar sería peor. */
  var SEL_FOCO = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var focoPrevio = null;

  function inertizarFondo(poner) {
    Array.prototype.forEach.call(document.body.children, function (el) {
      if (el === viewerEl || el.tagName === 'SCRIPT' || el.tagName === 'LINK' || el.tagName === 'STYLE') return;
      if (poner) { el.setAttribute('inert', ''); el.setAttribute('aria-hidden', 'true'); }
      else { el.removeAttribute('inert'); el.removeAttribute('aria-hidden'); }
    });
  }

  function atraparTab(e) {
    if (e.key !== 'Tab' || !viewerEl) return;
    var nodos = Array.prototype.slice.call(viewerEl.querySelectorAll(SEL_FOCO));
    if (!nodos.length) return;
    var primero = nodos[0], ultimo = nodos[nodos.length - 1];
    if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  }

  function openViewer(title, version, contentHTML) {
    var v = ensureViewer();
    v.querySelector('.doc-toolbar-title').textContent = title;
    v.querySelector('.doc-toolbar-version').textContent = version ? 'v' + version : '';
    v.querySelector('.doc-viewer-body').innerHTML = '<div class="doc-page">' + contentHTML + '</div>';
    v.setAttribute('aria-hidden', 'false');
    v.setAttribute('aria-modal', 'true');
    document.body.style.overflow = 'hidden';

    focoPrevio = document.activeElement;
    inertizarFondo(true);
    document.addEventListener('keydown', atraparTab);
    var cerrar = v.querySelector('.doc-viewer-close');
    if (cerrar) cerrar.focus();
  }

  function closeViewer() {
    if (!viewerEl) return;
    viewerEl.setAttribute('aria-hidden', 'true');
    viewerEl.removeAttribute('aria-modal');
    document.body.style.overflow = '';

    document.removeEventListener('keydown', atraparTab);
    inertizarFondo(false);
    if (focoPrevio && focoPrevio.focus) focoPrevio.focus();
    focoPrevio = null;
  }

  function printDoc() {
    if (!viewerEl) return;
    var body = viewerEl.querySelector('.doc-viewer-body');
    if (!body) return;
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
      + '<title>Documento Lofti</title>'
      + '<link rel="preconnect" href="https://fonts.googleapis.com">'
      + '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap" rel="stylesheet">'
      + '<link rel="stylesheet" href="css/lofti-docs.css">'
      + '<style>:root{'
      + '--brand:#6B1518;--brand-soft:#F2CBCC;--brand-tint:#F8EDEC;'
      + '--match:#AEA432;--home:#CEDAFF;--surface:#F6F1EA;--paper:#FFFFFF;'
      + '--ink:#1F1B19;--ink-2:#3D3632;--muted:#6B625A;'
      + '--line:#E6DED4;--line-strong:#D5CABD;'
      + '--success:#3F6B2A;--warning:#A45A12;--danger:#A3261E;'
      + '--display:Newsreader,Georgia,serif;--sans:Geist,system-ui,sans-serif;--mono:"Geist Mono",monospace;'
      + '--r-sm:6px;--r:8px;--r-lg:12px;--fade-t:.2s'
      + '}'
      + '.doc-viewer,.doc-viewer-inner,.doc-viewer-body{all:unset;display:block}'
      + '.doc-print-wrap{max-width:700px;margin:20mm auto;padding:0 15mm}'
      + '@page{size:A4;margin:20mm 15mm 20mm 20mm}'
      + '@media print{.doc-print-wrap{margin:0;padding:0}}</style>'
      + '</head><body><div class="doc-print-wrap">' + body.innerHTML + '</div></body></html>');
    w.document.close();
    w.onload = function() { w.print(); };
  }

  // ── Build specific document types ──

  // Contract
  function contractHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('contrato');
    var depM = depositVal(data.depositMonths);
    var depAmt = (data.rent || 0) * depM;

    html += docHeader(
      'CONTRATO DE ARRIENDO HABITACIONAL',
      'Generado a través de Lofti · Modelo referencial',
      data.version || 1,
      data.createdAt || data.startDate
    );

    html += conditionSummary([
      ['Inmueble', '<strong>' + esc(data.property || '') + '</strong>'],
      ['Renta mensual', '<strong>' + fmt(data.rent || 0) + '</strong>'],
      ['Plazo', '<strong>' + (data.durationMonths || 12) + ' meses</strong>'],
      ['Inicio', '<strong>' + (data.startDate ? formatDate(data.startDate) : 'Por definir') + '</strong>'],
      ['Garantía', '<strong>' + depM + ' mes(es)' + (depM > 0 ? ' (' + fmt(depAmt) + ')' : '') + '</strong>'],
      ['Gastos comunes', '<strong>' + esc(data.commonExpenses || 'Inquilino') + '</strong>'],
      ['Mascotas', '<strong>' + esc(data.pets || 'No permitidas') + '</strong>']
    ]);

    html += '<h2>Cláusulas</h2>';

    var clauses = [
      ['PRIMERO: Inmueble', 'El arrendador entrega en arriendo el inmueble ubicado en <strong>' + esc(data.property || '') + '</strong>, para uso exclusivamente habitacional.'],
      ['SEGUNDO: Renta', 'La renta de arrendamiento se fija en <strong>' + fmt(data.rent || 0) + '</strong> mensuales, pagadera por mes anticipado dentro de los primeros 5 días hábiles de cada mes.'],
      ['TERCERO: Plazo', 'El presente contrato tendrá una duración de <strong>' + (data.durationMonths || 12) + ' meses</strong>, contados a partir del <strong>' + (data.startDate ? formatDate(data.startDate) : '___') + '</strong>.'],
      ['CUARTO: Garantía', depM > 0
        ? 'El arrendatario entrega al arrendador la suma de <strong>' + fmt(depAmt) + '</strong>, equivalente a ' + depM + ' mes(es) de renta, en concepto de garantía.'
        : 'Las partes acuerdan que no se requiere garantía para el presente contrato.'],
      ['QUINTO: Gastos comunes', 'Los gastos comunes serán de cargo del <strong>' + esc(data.commonExpenses || 'inquilino') + '</strong>.'],
      ['SEXTO: Mascotas', 'Respecto a mascotas en el inmueble: <strong>' + esc(data.pets || 'No permitidas') + '</strong>.'],
      ['SÉPTIMO: Firma electrónica', 'Las partes acuerdan que la firma del presente contrato se realizará mediante firma electrónica simple, conforme a la Ley 19.799. Proveedor pendiente de integración.']
    ];

    if (data.specialTerms) {
      clauses.push(['OCTAVO: Condiciones especiales', esc(data.specialTerms)]);
    }

    for (var i = 0; i < clauses.length; i++) {
      html += '<div class="doc-clause doc-no-break">'
        + '<span class="doc-clause-num">' + esc(clauses[i][0]) + '</span> '
        + '<span class="doc-clause-body">' + clauses[i][1] + '</span>'
        + '</div>';
    }

    html += '<p class="doc-clause"><em>La garantía es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantías.</em></p>';

    html += signaturesHTML(
      { name: data.ownerName || '', rut: data.ownerRut || '', signed: data.ownerSigned },
      { name: data.tenantName || '', rut: data.tenantRut || '', signed: data.tenantSigned }
    );

    html += docFooter(isDemo);
    return html;
  }

  // Pending document placeholder
  function pendingDocHTML(title, reason) {
    return docHeader(title, '', null)
      + '<div style="text-align:center;padding:40px 20px;color:var(--muted,#5C5349)">'
      + '<p style="font-size:1.125rem;font-weight:500;margin:0 0 8px">Documento pendiente</p>'
      + '<p style="margin:0">' + esc(reason || 'Sin registro disponible para este documento.') + '</p>'
      + '</div>'
      + docFooter(false);
  }

  // Delivery act
  function deliveryActHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('acta de entrega');
    html += docHeader('ACTA DE ENTREGA DE INMUEBLE', 'Registro del estado al momento de entrega', data.version || 1);

    html += '<p>En Santiago de Chile, con fecha <mark>' + formatDate(data.date || new Date()) + '</mark>, '
      + 'se realiza la entrega del inmueble ubicado en <mark>' + esc(data.address || '') + '</mark>, '
      + 'comuna de <mark>' + esc(data.comuna || '') + '</mark>.</p>';

    if (data.items && data.items.length) {
      var rows = [];
      for (var i = 0; i < data.items.length; i++) {
        var it = data.items[i];
        var estado = '<span class="doc-estado doc-estado--' + (it.status || 'bueno') + '">' + esc(it.statusLabel || it.status || 'Bueno') + '</span>';
        rows.push([esc(it.name || ''), estado, esc(it.notes || '')]);
      }
      html += '<h2>Inventario de ítems</h2>';
      html += dataTable(['Item', 'Estado', 'Observaciones'], rows);
    }

    if (data.meters && data.meters.length) {
      var mrows = [];
      for (var m = 0; m < data.meters.length; m++) {
        mrows.push([esc(data.meters[m].service || ''), esc(data.meters[m].reading || '')]);
      }
      html += '<h2>Lecturas de medidores</h2>';
      html += dataTable(['Servicio', 'Lectura'], mrows);
    }

    if (data.observations) {
      html += '<h2>Observaciones</h2><p>' + esc(data.observations) + '</p>';
    }

    html += signaturesHTML(
      { name: data.ownerName || '', rut: data.ownerRut || '', signed: data.ownerSigned },
      { name: data.tenantName || '', rut: data.tenantRut || '', signed: data.tenantSigned }
    );

    html += docFooter(isDemo);
    return html;
  }

  // Photo inventory
  function photoInventoryHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('inventario fotográfico');
    html += docHeader('INVENTARIO FOTOGRÁFICO', 'Registro visual del estado del inmueble', 1);

    html += '<p>Inmueble: <mark>' + esc(data.address || '') + '</mark> · Fecha: <mark>' + formatDate(data.date || new Date()) + '</mark></p>';

    if (data.rooms) {
      for (var r = 0; r < data.rooms.length; r++) {
        var room = data.rooms[r];
        html += '<h2 class="doc-no-break">' + esc(room.name || 'Espacio') + '</h2>';
        if (room.photos && room.photos.length) {
          html += '<div class="doc-photo-grid doc-no-break">';
          for (var p = 0; p < room.photos.length; p++) {
            html += '<figure class="doc-photo-item">'
              + '<img src="' + esc(room.photos[p].src || '') + '" alt="' + esc(room.photos[p].caption || '') + '">'
              + '<figcaption>' + esc(room.photos[p].caption || '') + '</figcaption>'
              + '</figure>';
          }
          html += '</div>';
        }
      }
    }

    html += docFooter(isDemo);
    return html;
  }

  // Guarantee registry
  function guaranteeRegistryHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('registro de garantía');
    html += docHeader('REGISTRO DE GARANTÍA', 'Constancia de garantía de arriendo', 1, data.date);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">N° ' + esc(data.folio) + '</span></p>';
    }

    var depMonths = depositVal(data.months);
    var hasEvidence = data.delivered === true;
    var deliveryVerb = hasEvidence ? 'ha entregado' : 'se compromete a entregar';

    html += '<p>Se deja constancia que el arrendatario ' + deliveryVerb + ' al arrendador la suma de <strong>' + fmt(data.amount || 0) + '</strong> '
      + 'en concepto de garantía de arriendo.</p>';

    var pairs = [
      ['Inmueble', esc(data.property || '')],
      ['Dirección', esc(data.address || '')],
      ['Monto garantía', fmt(data.amount || 0)],
      ['Equivalente a', depMonths + ' mes(es) de renta'],
      ['Forma de pago', esc(data.paymentMethod || 'Por definir')],
      ['Estado', hasEvidence ? 'Entrega registrada' : 'Pendiente de confirmación']
    ];
    if (data.date) pairs.push(['Fecha acordada', formatDate(data.date)]);

    html += conditionSummary(pairs);

    html += '<p>El monto de garantía sera devuelto al termino del contrato, previa verificación del estado del inmueble, en el plazo que las partes acuerden o según lo establecido en el contrato.</p>';
    html += '<p><em>La garantía es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra fondos de garantía.</em></p>';

    html += signaturesHTML(
      { name: data.ownerName || '', rut: data.ownerRut || '' },
      { name: data.tenantName || '', rut: data.tenantRut || '' }
    );

    html += docFooter(isDemo);
    return html;
  }

  // Payment receipt (tenant)
  function paymentReceiptHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('comprobante de pago');
    html += docHeader('COMPROBANTE DE PAGO', 'Recibo de pago de arriendo', 1, data.paidDate);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">Folio N° ' + esc(data.folio) + '</span></p>';
    }

    var pairs = [
      ['Periodo', esc(data.period || '')],
      ['Inmueble', esc(data.property || '')],
      ['Arrendatario', esc(data.tenantName || '')]
    ];
    if (data.address) pairs.push(['Dirección', esc(data.address)]);
    if (data.paidDate) pairs.push(['Fecha de pago', formatDate(data.paidDate)]);
    if (data.transactionRef) pairs.push(['Referencia', '<span style="font-family:var(--mono)">' + esc(data.transactionRef) + '</span>']);

    html += conditionSummary(pairs);

    html += '<h2>Desglose económico</h2>';
    var loftiFee = typeof data.loftiFee === 'number' ? data.loftiFee : window.LOFTI_TARIFAS.vigente().tenantFeeClp;
    html += breakdownHTML([
      { label: 'Arriendo mensual', amount: data.rent || 0 },
      { label: 'Cargo Lofti (arrendatario)', amount: loftiFee },
      { label: 'Total pagado', amount: (data.rent || 0) + loftiFee, total: true }
    ]);

    if (data.ownerName) html += '<p><b>Propietario:</b> ' + esc(data.ownerName) + '</p>';

    var statusColor = data.status === 'Pagado' ? 'var(--success)' : 'var(--warning)';
    html += '<p><b>Estado:</b> <span style="color:' + statusColor + ';font-weight:600">' + esc(data.status || 'Sin confirmar') + '</span></p>';

    html += docFooter(isDemo);
    return html;
  }

  // Landlord settlement
  function landlordSettlementHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner('liquidación');
    html += docHeader('LIQUIDACIÓN DEL PROPIETARIO', 'Detalle de liquidación al propietario', 1, data.date);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">N° ' + esc(data.folio) + '</span></p>';
    }

    var pairs = [
      ['Periodo', esc(data.period || '')],
      ['Inmueble', esc(data.property || '')],
      ['Propietario', esc(data.ownerName || '')]
    ];
    if (data.ownerRut) pairs.push(['RUT', esc(data.ownerRut)]);
    if (data.date) pairs.push(['Fecha liquidación', formatDate(data.date)]);
    var isTransferred = data.settlementStatus === 'transferred';
    pairs.push(['Estado', isTransferred ? 'Transferido' : 'Pendiente de liquidacion']);

    html += conditionSummary(pairs);

    html += '<h2>Desglose económico</h2>';

    var ventiDebit = data.ventiDebitFee || 0;
    var ventiCredit = data.ventiCreditFee || 0;
    var ventiFee = data.ventiFee || ventiDebit || ventiCredit;
    var loftiFee = typeof data.loftiFeeOwner === 'number' ? data.loftiFeeOwner : window.LOFTI_TARIFAS.vigente().landlordFeeClp;
    var netAmount = (data.rent || 0) - loftiFee - ventiFee;

    var rows = [
      { label: 'Arriendo cobrado al arrendatario', amount: data.rent || 0 },
      { label: 'Cargo Lofti (propietario)', amount: -loftiFee }
    ];
    if (ventiFee > 0) {
      rows.push({ label: 'Comisión Venti (gateway de pago)', amount: -ventiFee });
    }
    var totalLabel = isTransferred ? 'Monto transferido al propietario' : 'Monto neto estimado';
    rows.push({ label: totalLabel, amount: netAmount, total: true });

    html += breakdownHTML(rows);

    html += '<p style="font-size:.8125rem;color:var(--muted)">Nota: Venti es el gateway de pago. Su comisión (1.30%+IVA débito, 1.60%+IVA crédito) es cargo del propietario. No es ingreso Lofti.</p>';
    var T = window.LOFTI_TARIFAS.vigente();
    html += '<p style="font-size:.8125rem;color:var(--muted)">Lofti cobra ' + fmt(T.landlordFeeClp)
      + '/mes al propietario y ' + fmt(T.tenantFeeClp) + '/mes al arrendatario por contrato activo. '
      + 'Total ingreso Lofti: ' + fmt(window.LOFTI_TARIFAS.totalClp()) + '/mes.</p>';

    html += docFooter(isDemo);
    return html;
  }

  // ── Public API ──
  window.loftiDocs = {
    fmt: fmt,
    esc: esc,
    formatDate: formatDate,
    docHeader: docHeader,
    docFooter: docFooter,
    demoBanner: demoBanner,
    conditionSummary: conditionSummary,
    signaturesHTML: signaturesHTML,
    breakdownHTML: breakdownHTML,
    dataTable: dataTable,
    openViewer: openViewer,
    closeViewer: closeViewer,
    contractHTML: contractHTML,
    deliveryActHTML: deliveryActHTML,
    photoInventoryHTML: photoInventoryHTML,
    guaranteeRegistryHTML: guaranteeRegistryHTML,
    paymentReceiptHTML: paymentReceiptHTML,
    landlordSettlementHTML: landlordSettlementHTML
  };
})();
