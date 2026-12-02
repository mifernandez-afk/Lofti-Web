(function() {
  'use strict';

  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  var MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

  function formatDate(d) {
    if (!d) return '';
    var dt = typeof d === 'string' ? new Date(d) : d;
    return dt.getDate() + ' de ' + MONTHS[dt.getMonth()] + ' de ' + dt.getFullYear();
  }

  function today() { return formatDate(new Date()); }

  // ── Document header HTML ──
  function docHeader(title, subtitle, version) {
    return '<div class="doc-header">'
      + '<img src="img/principal.png" alt="Lofti" class="doc-header-logo">'
      + '<h1 class="doc-header-title">' + esc(title) + '</h1>'
      + (subtitle ? '<p class="doc-header-subtitle">' + esc(subtitle) + '</p>' : '')
      + '</div>'
      + (version ? '<div class="doc-version-info"><span>Version ' + esc(String(version)) + '</span><span>Fecha: ' + today() + '</span></div>' : '');
  }

  // ── Document footer HTML ──
  function docFooter(isDemo) {
    return '<div class="doc-footer">'
      + '<p class="doc-footer-disclaimer">Este documento es un modelo referencial generado por Lofti. No constituye asesoria legal.</p>'
      + '<p class="doc-footer-meta">Lofti — Gestion de arriendos · Santiago de Chile · ' + new Date().getFullYear() + '</p>'
      + '</div>';
  }

  // ── Demo watermark ──
  function demoBanner() {
    return '<div class="doc-demo-mark">DOCUMENTO DE DEMOSTRACION — Datos ficticios</div>';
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
      + (signed ? 'Firmado' : 'Pendiente de firma') + '</p>'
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

  function openViewer(title, version, contentHTML) {
    var v = ensureViewer();
    v.querySelector('.doc-toolbar-title').textContent = title;
    v.querySelector('.doc-toolbar-version').textContent = version ? 'v' + version : '';
    v.querySelector('.doc-viewer-body').innerHTML = '<div class="doc-page">' + contentHTML + '</div>';
    v.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeViewer() {
    if (!viewerEl) return;
    viewerEl.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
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
      + '<style>.doc-viewer,.doc-viewer-inner,.doc-viewer-body{all:unset;display:block}'
      + '.doc-print-wrap{max-width:700px;margin:20mm auto;padding:0 15mm}'
      + '@media print{.doc-print-wrap{margin:0;padding:20mm 15mm 20mm 20mm}}</style>'
      + '</head><body><div class="doc-print-wrap">' + body.innerHTML + '</div></body></html>');
    w.document.close();
    w.onload = function() { w.print(); };
  }

  // ── Build specific document types ──

  // Contract
  function contractHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner();
    html += docHeader(
      'CONTRATO DE ARRIENDO HABITACIONAL',
      'Generado a traves de Lofti · Modelo referencial',
      data.version || 1
    );

    html += conditionSummary([
      ['Inmueble', '<mark>' + esc(data.property || '') + '</mark>'],
      ['Renta mensual', '<mark>' + fmt(data.rent || 0) + '</mark>'],
      ['Plazo', '<mark>' + (data.durationMonths || 12) + ' meses</mark>'],
      ['Inicio', '<mark>' + (data.startDate ? formatDate(data.startDate) : 'Por definir') + '</mark>'],
      ['Garantia', '<mark>' + (data.depositMonths || 1) + ' mes(es) (' + fmt((data.rent || 0) * (data.depositMonths || 1)) + ')</mark>'],
      ['Gastos comunes', '<mark>' + esc(data.commonExpenses || 'Inquilino') + '</mark>'],
      ['Mascotas', '<mark>' + esc(data.pets || 'No permitidas') + '</mark>']
    ]);

    html += '<h2>Clausulas</h2>';

    var clauses = [
      ['PRIMERO: Inmueble', 'El arrendador entrega en arriendo el inmueble ubicado en <mark>' + esc(data.property || '') + '</mark>, para uso exclusivamente habitacional.'],
      ['SEGUNDO: Renta', 'La renta de arrendamiento se fija en <mark>' + fmt(data.rent || 0) + '</mark> mensuales, pagadera por mes anticipado dentro de los primeros 5 dias habiles de cada mes.'],
      ['TERCERO: Plazo', 'El presente contrato tendra una duracion de <mark>' + (data.durationMonths || 12) + ' meses</mark>, contados a partir del <mark>' + (data.startDate ? formatDate(data.startDate) : '___') + '</mark>.'],
      ['CUARTO: Garantia', 'El arrendatario entrega al arrendador la suma de <mark>' + fmt((data.rent || 0) * (data.depositMonths || 1)) + '</mark>, equivalente a ' + (data.depositMonths || 1) + ' mes(es) de renta, en concepto de garantia.'],
      ['QUINTO: Gastos comunes', 'Los gastos comunes seran de cargo del <mark>' + esc(data.commonExpenses || 'inquilino') + '</mark>.'],
      ['SEXTO: Mascotas', 'Respecto a mascotas en el inmueble: <mark>' + esc(data.pets || 'No permitidas') + '</mark>.'],
      ['SEPTIMO: Firma electronica', 'Las partes acuerdan que la firma del presente contrato se realizara mediante firma electronica simple, conforme a la Ley 19.799. Proveedor pendiente de integracion.']
    ];

    for (var i = 0; i < clauses.length; i++) {
      html += '<div class="doc-clause doc-no-break">'
        + '<span class="doc-clause-num">' + esc(clauses[i][0]) + '</span> '
        + '<span class="doc-clause-body">' + clauses[i][1] + '</span>'
        + '</div>';
    }

    html += '<p class="doc-clause"><em>La garantia es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantias.</em></p>';

    html += signaturesHTML(
      { name: data.ownerName || '', rut: data.ownerRut || '', signed: data.ownerSigned },
      { name: data.tenantName || '', rut: data.tenantRut || '', signed: data.tenantSigned }
    );

    html += docFooter(isDemo);
    return html;
  }

  // Delivery act
  function deliveryActHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner();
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
      html += '<h2>Inventario de items</h2>';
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
    if (isDemo) html += demoBanner();
    html += docHeader('INVENTARIO FOTOGRAFICO', 'Registro visual del estado del inmueble', 1);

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
    if (isDemo) html += demoBanner();
    html += docHeader('REGISTRO DE GARANTIA', 'Constancia de entrega de garantia de arriendo', 1);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">N° ' + esc(data.folio) + '</span></p>';
    }

    html += '<p>Se deja constancia que con fecha <mark>' + formatDate(data.date || new Date()) + '</mark>, '
      + 'el arrendatario ha entregado al arrendador la suma de <mark>' + fmt(data.amount || 0) + '</mark> '
      + 'en concepto de garantia de arriendo.</p>';

    html += conditionSummary([
      ['Inmueble', esc(data.property || '')],
      ['Direccion', esc(data.address || '')],
      ['Monto garantia', fmt(data.amount || 0)],
      ['Equivalente a', (data.months || 1) + ' mes(es) de renta'],
      ['Forma de pago', esc(data.paymentMethod || 'Por definir')],
      ['Fecha', formatDate(data.date || new Date())]
    ]);

    html += '<p>Este monto sera devuelto al termino del contrato, previa verificacion del estado del inmueble, dentro de los 30 dias siguientes a la restitucion.</p>';
    html += '<p><em>La garantia es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantias.</em></p>';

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
    if (isDemo) html += demoBanner();
    html += docHeader('COMPROBANTE DE PAGO', 'Recibo de pago de arriendo', 1);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">Folio N° ' + esc(data.folio) + '</span></p>';
    }

    html += conditionSummary([
      ['Periodo', esc(data.period || '')],
      ['Inmueble', esc(data.property || '')],
      ['Direccion', esc(data.address || '')],
      ['Arrendatario', esc(data.tenantName || '')],
      ['Fecha de pago', formatDate(data.paidDate || new Date())]
    ]);

    html += '<h2>Desglose economico</h2>';
    html += breakdownHTML([
      { label: 'Arriendo mensual', amount: data.rent || 0 },
      { label: 'Cargo Lofti (arrendatario)', amount: data.loftiFee || 10000 },
      { label: 'Total pagado', amount: (data.rent || 0) + (data.loftiFee || 10000), total: true }
    ]);

    html += '<p><b>Propietario:</b> ' + esc(data.ownerName || '') + '</p>';
    html += '<p><b>Estado:</b> <span style="color:var(--success);font-weight:600">' + esc(data.status || 'Pagado') + '</span></p>';

    html += docFooter(isDemo);
    return html;
  }

  // Landlord settlement
  function landlordSettlementHTML(data, isDemo) {
    var html = '';
    if (isDemo) html += demoBanner();
    html += docHeader('LIQUIDACION DEL PROPIETARIO', 'Detalle de transferencia al propietario', 1);

    if (data.folio) {
      html += '<p style="text-align:center"><span style="font-family:var(--mono);color:var(--muted)">N° ' + esc(data.folio) + '</span></p>';
    }

    html += conditionSummary([
      ['Periodo', esc(data.period || '')],
      ['Inmueble', esc(data.property || '')],
      ['Propietario', esc(data.ownerName || '')],
      ['RUT', esc(data.ownerRut || '')],
      ['Fecha liquidacion', formatDate(data.date || new Date())]
    ]);

    html += '<h2>Desglose economico</h2>';

    var ventiDebit = data.ventiDebitFee || 0;
    var ventiCredit = data.ventiCreditFee || 0;
    var ventiFee = data.ventiFee || ventiDebit || ventiCredit;
    var loftiFee = data.loftiFeeOwner || 10000;
    var netAmount = (data.rent || 0) - loftiFee - ventiFee;

    var rows = [
      { label: 'Arriendo cobrado al arrendatario', amount: data.rent || 0 },
      { label: 'Cargo Lofti (propietario)', amount: -loftiFee }
    ];
    if (ventiFee > 0) {
      rows.push({ label: 'Comision Venti (gateway de pago)', amount: -ventiFee });
    }
    rows.push({ label: 'Monto transferido al propietario', amount: netAmount, total: true });

    html += breakdownHTML(rows);

    html += '<p style="font-size:.8125rem;color:var(--muted)">Nota: Venti es el gateway de pago. Su comision (1.30%+IVA debito, 1.60%+IVA credito) es cargo del propietario. No es ingreso Lofti.</p>';
    html += '<p style="font-size:.8125rem;color:var(--muted)">Lofti cobra $10.000/mes al propietario y $10.000/mes al arrendatario por contrato activo. Total ingreso Lofti: $20.000/mes.</p>';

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
