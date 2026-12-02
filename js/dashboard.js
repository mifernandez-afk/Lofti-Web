(function() {
  var role = localStorage.getItem('lofti-role') || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  var LOFTI_TENANT_FEE = 10000;
  var LOFTI_LANDLORD_FEE = 10000;

  var DEMO_USER = isOwner
    ? { name: 'Carolina Muñoz', initials: 'CM', role: 'Propietaria' }
    : { name: 'Martín Soto', initials: 'MS', role: 'Inquilino' };

  var DEMO_PROPERTY = {
    title: 'Depto 2D 1B, Santiago Centro',
    address: 'Av. Libertador Bernardo O\'Higgins 1234, piso 8',
    comuna: 'Santiago',
    rent: 450000,
    startDate: '2026-09-01',
    endDate: '2027-08-31',
    status: 'active'
  };

  var DEMO_PAYMENTS = [
    { month: 'Diciembre 2026', rentAmount: 460000, dueDate: '2026-12-05', status: 'pending' },
    { month: 'Noviembre 2026', rentAmount: 460000, dueDate: '2026-11-05', status: 'paid', paidDate: '2026-11-04' },
    { month: 'Octubre 2026', rentAmount: 460000, dueDate: '2026-10-05', status: 'paid', paidDate: '2026-10-05' },
    { month: 'Septiembre 2026', rentAmount: 450000, dueDate: '2026-09-05', status: 'paid', paidDate: '2026-09-03' }
  ];

  function tenantTotal(p) { return p.rentAmount + LOFTI_TENANT_FEE; }
  function landlordNet(p) { return p.rentAmount - LOFTI_LANDLORD_FEE; }

  var DEMO_DOCS = [
    { name: 'Contrato de arriendo', type: 'PDF', date: '2026-09-01', icon: 'i-contract' },
    { name: 'Acta de entrega', type: 'PDF', date: '2026-09-01', icon: 'i-key' },
    { name: 'Comprobante garantía', type: 'PDF', date: '2026-09-01', icon: 'i-shield' },
    { name: 'Comprobante noviembre', type: 'PDF', date: '2026-11-05', icon: 'i-pay' },
    { name: 'Comprobante octubre', type: 'PDF', date: '2026-10-05', icon: 'i-pay' }
  ];

  var DEMO_ACTIVITY = [
    { text: 'Pago de noviembre recibido', date: '2026-11-04', type: 'ok' },
    { text: 'Reajuste IPC aplicado: $450.000 a $460.000', date: '2026-10-15', type: 'warn' },
    { text: 'Pago de octubre recibido', date: '2026-10-05', type: 'ok' },
    { text: 'Contrato firmado por ambas partes', date: '2026-09-01', type: 'ok' },
    { text: 'Verificación de identidad aprobada', date: '2026-08-28', type: 'ok' },
    { text: 'Cuenta creada en Lofti', date: '2026-08-25', type: 'ok' }
  ];

  function fmt(n) { return '$' + n.toLocaleString('es-CL'); }

  function icon(id, size) {
    return '<svg class="i" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function contractHTML() {
    var p = DEMO_PROPERTY;
    return '<div style="max-width:700px;margin:0 auto;font-family:Geist,system-ui,sans-serif;color:#1F1B19;line-height:1.7">'
      + '<img src="img/principal.png" alt="Lofti" style="height:28px;display:block;margin:0 auto 12px">'
      + '<div style="text-align:center;font-size:.75rem;font-weight:700;color:#A3261E;border:2px solid #A3261E;border-radius:6px;padding:6px 12px;margin:0 0 16px;letter-spacing:.03em">' + DEMO_WATERMARK + '</div>'
      + '<h4 style="color:#6B1518;text-align:center;font-size:1.125rem;margin:0 0 20px">CONTRATO DE ARRIENDO</h4>'
      + '<p>En Santiago de Chile, con fecha 1 de septiembre de 2026, entre:</p>'
      + '<p><b>ARRENDADOR:</b> Carolina Munoz Sepulveda, RUT 12.345.678-9, con domicilio en ' + p.address + ', comuna de ' + p.comuna + '.</p>'
      + '<p><b>ARRENDATARIO:</b> Martin Soto Vergara, RUT 98.765.432-1, con domicilio en Av. Providencia 2140, depto 503, comuna de Providencia.</p>'
      + '<p>Se ha convenido el siguiente contrato de arriendo:</p>'
      + '<p><b>PRIMERO:</b> El arrendador entrega en arriendo al arrendatario el inmueble ubicado en ' + p.address + ', comuna de ' + p.comuna + ', correspondiente a un ' + p.title + '.</p>'
      + '<p><b>SEGUNDO:</b> La renta mensual de arriendo sera de <mark>' + fmt(p.rent) + '</mark> (cuatrocientos cincuenta mil pesos), pagaderos dentro de los primeros 5 dias de cada mes.</p>'
      + '<p><b>TERCERO:</b> El plazo del arriendo es de 12 meses, desde el <mark>' + formatDate(p.startDate) + '</mark> hasta el <mark>' + formatDate(p.endDate) + '</mark>.</p>'
      + '<p><b>CUARTO:</b> El arrendatario entrega en este acto la suma de $450.000 (cuatrocientos cincuenta mil pesos) en concepto de garantia, equivalente a un mes de renta.</p>'
      + '<p><b>QUINTO:</b> El inmueble se destinara exclusivamente a habitacion del arrendatario y su grupo familiar. No podra subarrendar total ni parcialmente sin autorizacion escrita del arrendador.</p>'
      + '<p><b>SEXTO:</b> El arrendatario se obliga a mantener el inmueble en buen estado de conservacion y a restituirlo al termino del contrato en las mismas condiciones en que lo recibio, salvo el deterioro por uso normal.</p>'
      + '<p><b>SEPTIMO:</b> Los gastos comunes, electricidad, agua y gas seran de cargo del arrendatario.</p>'
      + '<p><b>OCTAVO:</b> La renta se reajustara anualmente segun la variacion del IPC.</p>'
      + '<p><b>NOVENO:</b> Cualquier controversia sera resuelta por los tribunales ordinarios de justicia de Santiago.</p>'
      + '<div style="text-align:center;font-size:.75rem;font-weight:700;color:#A3261E;border:2px solid #A3261E;border-radius:6px;padding:6px 12px;margin:24px 0 8px;letter-spacing:.03em">' + DEMO_WATERMARK + '</div>'
      + '<p style="font-size:.8125rem;color:#5C5349;text-align:center"><em>Documento referencial generado por Lofti. No constituye asesoria legal. Nombres y RUT son ficticios.</em></p>'
      + '</div>';
  }

  function showFullContract() {
    var existing = document.getElementById('dash-contract-overlay');
    if (existing) { existing.remove(); return; }
    var ov = document.createElement('div');
    ov.id = 'dash-contract-overlay';
    ov.className = 'dash-overlay';
    var box = document.createElement('div');
    box.className = 'dash-modal-box';
    box.innerHTML = '<button type="button" id="dash-contract-close" class="dash-modal-close">&times;</button>'
      + contractHTML();
    ov.appendChild(box);
    document.body.appendChild(ov);
    function closeOv() { ov.remove(); document.removeEventListener('keydown', onEsc); }
    function onEsc(e) { if (e.key === 'Escape') closeOv(); }
    ov.addEventListener('click', function(e) { if (e.target === ov) closeOv(); });
    document.getElementById('dash-contract-close').addEventListener('click', closeOv);
    document.addEventListener('keydown', onEsc);
  }

  function downloadContractPDF() {
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
      + '<title>Contrato de Arriendo - Lofti</title>'
      + '<style>'
      + 'body{font-family:"Geist",system-ui,sans-serif;max-width:700px;margin:40px auto;padding:0 24px;color:#1F1B19;line-height:1.7}'
      + 'h4{color:#6B1518;text-align:center;font-size:1.125rem;margin:0 0 20px}'
      + 'p{margin:0 0 10px;font-size:.9375rem}'
      + 'mark{background:rgba(174,164,50,.25);padding:1px 4px;border-radius:3px}'
      + 'img{height:28px;display:block;margin:0 auto 12px}'
      + '@media print{body{margin:20px}}'
      + '</style></head><body>'
      + contractHTML()
      + '</body></html>');
    w.document.close();
    setTimeout(function() { w.print(); }, 300);
  }

  var DEMO_WATERMARK = 'DOCUMENTO DE EJEMPLO — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA';

  function docPrintStyle() {
    return 'body{font-family:"Geist",system-ui,sans-serif;max-width:700px;margin:40px auto;padding:0 24px;color:#1F1B19;line-height:1.7}'
      + 'h4{color:#6B1518;text-align:center;font-size:1.125rem;margin:0 0 20px}'
      + 'p{margin:0 0 10px;font-size:.9375rem}'
      + 'mark{background:rgba(174,164,50,.25);padding:1px 4px;border-radius:3px}'
      + 'img{height:28px;display:block;margin:0 auto 12px}'
      + 'table{width:100%;border-collapse:collapse;margin:12px 0}'
      + 'th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #E6DED4;font-size:.9375rem}'
      + 'th{font-weight:600;color:#1F1B19}'
      + '.doc-watermark{text-align:center;font-size:.75rem;font-weight:700;color:#A3261E;border:2px solid #A3261E;border-radius:6px;padding:6px 12px;margin:0 0 16px;letter-spacing:.03em}'
      + '@media print{body{margin:20px}.doc-watermark{-webkit-print-color-adjust:exact;print-color-adjust:exact}}';
  }

  function docHeader() {
    return '<img src="img/principal.png" alt="Lofti" style="height:28px;display:block;margin:0 auto 12px">'
      + '<div class="doc-watermark">' + DEMO_WATERMARK + '</div>';
  }

  function docFooter() {
    return '<div class="doc-watermark" style="margin-top:24px">' + DEMO_WATERMARK + '</div>'
      + '<p style="margin-top:8px;font-size:.8125rem;color:#5C5349;text-align:center"><em>Documento referencial generado por Lofti. No constituye asesoria legal. Nombres y RUT son ficticios.</em></p>';
  }

  function openDocWindow(title, bodyHTML) {
    var w = window.open('', '_blank');
    if (!w) return;
    w.document.write('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">'
      + '<title>' + title + ' - Lofti</title>'
      + '<style>' + docPrintStyle() + '</style></head><body>'
      + bodyHTML
      + '</body></html>');
    w.document.close();
    setTimeout(function() { w.print(); }, 300);
  }

  function downloadActaEntrega() {
    var p = DEMO_PROPERTY;
    var html = docHeader()
      + '<h4>ACTA DE ENTREGA DE INMUEBLE</h4>'
      + '<p>En Santiago de Chile, con fecha ' + formatDate(p.startDate) + ', se realiza la entrega del inmueble ubicado en ' + p.address + ', comuna de ' + p.comuna + '.</p>'
      + '<p><b>ARRENDADOR:</b> Carolina Munoz Sepulveda, RUT 12.345.678-9</p>'
      + '<p><b>ARRENDATARIO:</b> Martin Soto Vergara, RUT 98.765.432-1</p>'
      + '<p><b>1. Estado general del inmueble:</b> Buen estado de conservacion. Pintura en buen estado. Pisos laminados sin daños visibles.</p>'
      + '<p><b>2. Instalaciones:</b></p>'
      + '<table><tr><th>Item</th><th>Estado</th></tr>'
      + '<tr><td>Electricidad</td><td>Funcionando correctamente</td></tr>'
      + '<tr><td>Agua caliente</td><td>Funcionando correctamente</td></tr>'
      + '<tr><td>Gas</td><td>Funcionando correctamente</td></tr>'
      + '<tr><td>Cerraduras</td><td>Buen estado, 2 juegos de llaves entregados</td></tr>'
      + '<tr><td>Ventanas</td><td>Buen estado, cierres funcionando</td></tr></table>'
      + '<p><b>3. Medidores al momento de entrega:</b></p>'
      + '<table><tr><th>Servicio</th><th>Lectura</th></tr>'
      + '<tr><td>Electricidad</td><td>12.450 kWh</td></tr>'
      + '<tr><td>Agua</td><td>345 m³</td></tr>'
      + '<tr><td>Gas</td><td>890 m³</td></tr></table>'
      + '<p><b>4. Observaciones:</b> Ninguna observacion adicional. Ambas partes declaran conformidad con el estado del inmueble.</p>'
      + '<p style="margin-top:24px"><b>Firma arrendador:</b> ____________________</p>'
      + '<p><b>Firma arrendatario:</b> ____________________</p>'
      + docFooter();
    openDocWindow('Acta de Entrega', html);
  }

  function downloadComprobanteGarantia() {
    var p = DEMO_PROPERTY;
    var html = docHeader()
      + '<h4>COMPROBANTE DE GARANTIA</h4>'
      + '<p style="text-align:center;font-size:.875rem;color:#5C5349">N° 2026-0901-001</p>'
      + '<p>Se deja constancia que con fecha ' + formatDate(p.startDate) + ', el arrendatario ha entregado al arrendador la suma de <mark>' + fmt(p.rent) + '</mark> (cuatrocientos cincuenta mil pesos) en concepto de garantia de arriendo.</p>'
      + '<table><tr><th>Concepto</th><th>Detalle</th></tr>'
      + '<tr><td>Inmueble</td><td>' + p.title + '</td></tr>'
      + '<tr><td>Direccion</td><td>' + p.address + ', ' + p.comuna + '</td></tr>'
      + '<tr><td>Monto garantia</td><td>' + fmt(p.rent) + '</td></tr>'
      + '<tr><td>Equivalente a</td><td>1 mes de renta</td></tr>'
      + '<tr><td>Forma de pago</td><td>Transferencia bancaria</td></tr>'
      + '<tr><td>Fecha</td><td>' + formatDate(p.startDate) + '</td></tr></table>'
      + '<p><b>Arrendador:</b> Carolina Munoz Sepulveda, RUT 12.345.678-9</p>'
      + '<p><b>Arrendatario:</b> Martin Soto Vergara, RUT 98.765.432-1</p>'
      + '<p>Este monto sera devuelto al termino del contrato, previa verificacion del estado del inmueble, dentro de los 30 dias siguientes a la restitucion.</p>'
      + docFooter();
    openDocWindow('Comprobante de Garantia', html);
  }

  function downloadBoleta(month, rentAmount, paidDate, folio) {
    var p = DEMO_PROPERTY;
    var total = rentAmount + LOFTI_TENANT_FEE;
    var html = docHeader()
      + '<h4>COMPROBANTE DE PAGO</h4>'
      + '<p style="text-align:center;font-size:.875rem;color:#5C5349">Folio N° ' + folio + '</p>'
      + '<table><tr><th>Campo</th><th>Detalle</th></tr>'
      + '<tr><td>Periodo</td><td>' + month + '</td></tr>'
      + '<tr><td>Inmueble</td><td>' + p.title + '</td></tr>'
      + '<tr><td>Direccion</td><td>' + p.address + ', ' + p.comuna + '</td></tr>'
      + '<tr><td>Arrendatario</td><td>Martin Soto Vergara</td></tr>'
      + '<tr><td>Monto arriendo</td><td>' + fmt(rentAmount) + '</td></tr>'
      + '<tr><td>Cargo Lofti (arrendatario)</td><td>' + fmt(LOFTI_TENANT_FEE) + '</td></tr>'
      + '<tr><td>Total pagado</td><td><mark>' + fmt(total) + '</mark></td></tr>'
      + '<tr><td>Fecha de pago</td><td>' + formatDate(paidDate) + '</td></tr>'
      + '<tr><td>Estado</td><td style="color:#16a34a;font-weight:600">Pagado</td></tr></table>'
      + '<p><b>Propietario:</b> Carolina Munoz Sepulveda</p>'
      + '<p><b>Plataforma:</b> Lofti — Gestion de arriendos</p>'
      + docFooter();
    openDocWindow('Comprobante ' + month, html);
  }

  function renderGreeting() {
    var av = document.getElementById('dash-avatar');
    var nameEl = document.getElementById('dash-name');
    var roleEl = document.getElementById('dash-role-label');
    if (av) av.textContent = DEMO_USER.initials;
    if (nameEl) nameEl.textContent = 'Hola, ' + DEMO_USER.name.split(' ')[0];
    var paid = DEMO_PAYMENTS.filter(function(p){return p.status==='paid';}).length;
    var statusHint = isOwner
      ? paid + ' de ' + DEMO_PAYMENTS.length + ' pagos recibidos este periodo'
      : 'Contrato vigente hasta ' + formatDate(DEMO_PROPERTY.endDate);
    if (roleEl) roleEl.innerHTML = DEMO_USER.role + ' &mdash; ' + DEMO_PROPERTY.title
      + ' &middot; <a href="perfil.html" style="color:var(--brand)">Editar perfil</a>'
      + '<br><span style="font-size:.8125rem;color:var(--muted)">' + statusHint + '</span>';
  }

  function renderStats() {
    var grid = document.getElementById('dash-stats');
    if (!grid) return;
    var pending = DEMO_PAYMENTS.filter(function(p) { return p.status === 'pending'; });
    var nextPay = pending[0];

    var stats = isOwner ? [
      { label: 'Renta mensual', value: fmt(DEMO_PROPERTY.rent), icon: 'i-house', cls: '' },
      { label: 'Proximo cobro', value: nextPay ? nextPay.dueDate.slice(5) : '—', icon: 'i-clock', cls: '' },
      { label: 'Estado contrato', value: 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
      { label: 'Pagos recibidos', value: DEMO_PAYMENTS.filter(function(p){return p.status==='paid';}).length + '/' + DEMO_PAYMENTS.length, icon: 'i-pay', cls: 'stat-ok' }
    ] : [
      { label: 'Proximo pago', value: nextPay ? fmt(tenantTotal(nextPay)) : '—', icon: 'i-pay', cls: 'stat-warn' },
      { label: 'Vence', value: nextPay ? nextPay.dueDate.slice(5) : '—', icon: 'i-clock', cls: '' },
      { label: 'Contrato', value: 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
      { label: 'Documentos', value: DEMO_DOCS.length, icon: 'i-doc', cls: '' }
    ];

    grid.innerHTML = stats.map(function(s) {
      return '<div class="dash-stat ' + s.cls + '">'
        + '<div class="ico">' + icon(s.icon) + '</div>'
        + '<div><span class="dash-stat-value">' + s.value + '</span>'
        + '<span class="dash-stat-label">' + s.label + '</span></div>'
        + '</div>';
    }).join('');
  }

  function renderContract() {
    var card = document.getElementById('contract-card');
    if (!card) return;
    var p = DEMO_PROPERTY;
    var months = monthsBetween(p.startDate, p.endDate);
    var elapsed = monthsBetween(p.startDate, new Date().toISOString().slice(0, 10));
    var pct = Math.min(100, Math.round((elapsed / months) * 100));

    card.innerHTML = '<div class="card-h"><h2 class="h3">Contrato vigente</h2>'
      + '<span class="state ok">' + icon('i-ok', 14) + ' Activo</span></div>'
      + '<div class="dash-contract-grid">'
      + contractRow('Propiedad', p.title)
      + contractRow('Dirección', p.address)
      + contractRow('Comuna', p.comuna)
      + contractRow('Renta mensual', fmt(p.rent))
      + contractRow('Inicio', formatDate(p.startDate))
      + contractRow('Término', formatDate(p.endDate))
      + contractRow('Duración', months + ' meses')
      + '</div>'
      + '<div class="dash-contract-progress">'
      + '<div class="dash-contract-bar"><div class="dash-contract-fill" style="width:' + pct + '%"></div></div>'
      + '<span class="muted" style="font-size:.8125rem">' + elapsed + ' de ' + months + ' meses transcurridos</span>'
      + '</div>'
      + '<div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">'
      + '<button type="button" class="btn btn-brand btn-sm" id="dash-view-contract">Ver contrato completo</button>'
      + '<button type="button" class="btn btn-ghost btn-sm" id="dash-download-pdf">Descargar PDF</button>'
      + '</div>';

    var viewBtn = card.querySelector('#dash-view-contract');
    var dlBtn = card.querySelector('#dash-download-pdf');
    if (viewBtn) viewBtn.addEventListener('click', showFullContract);
    if (dlBtn) dlBtn.addEventListener('click', downloadContractPDF);
  }

  function contractRow(label, value) {
    return '<div class="row"><span>' + label + '</span><strong>' + value + '</strong></div>';
  }

  function renderPayments() {
    var card = document.getElementById('payments-card');
    if (!card) return;
    var html = '<div class="card-h"><h2 class="h3">Historial de pagos</h2></div>';

    DEMO_PAYMENTS.forEach(function(p) {
      var total = tenantTotal(p);
      var statusHtml = p.status === 'paid'
        ? '<span class="state ok">' + icon('i-ok', 14) + ' Pagado</span>'
        : '<span class="state warn">' + icon('i-warn', 14) + ' Pendiente</span>';

      html += '<div class="dash-pay-row">'
        + '<div class="ico">' + icon('i-pay') + '</div>'
        + '<div class="dash-pay-info">'
        + '<strong>' + p.month + '</strong>'
        + '<span class="muted">' + (p.status === 'paid' ? 'Pagado el ' + formatDate(p.paidDate) : 'Vence el ' + formatDate(p.dueDate)) + '</span>'
        + '<span class="muted" style="font-size:.75rem">Arriendo ' + fmt(p.rentAmount) + ' + Lofti ' + fmt(LOFTI_TENANT_FEE) + '</span>'
        + '</div>'
        + '<div class="dash-pay-right">'
        + '<span class="dash-pay-amount">' + fmt(total) + '</span>'
        + statusHtml
        + '</div>'
        + '</div>';
    });

    if (!isOwner) {
      var pending = DEMO_PAYMENTS.filter(function(p){return p.status==='pending';});
      if (pending.length) {
        html += '<div style="margin-top:16px">'
          + '<button type="button" class="btn btn-brand" id="dash-pay-btn">Pagar ' + pending[0].month + ' — ' + fmt(tenantTotal(pending[0])) + '</button>'
          + '<p class="muted" style="margin:8px 0 0;font-size:.8125rem">Integración con Venti pendiente de configuración. Botón ilustrativo.</p>'
          + '</div>';
      }
    }

    card.innerHTML = html;

    var payBtn = document.getElementById('dash-pay-btn');
    if (payBtn) {
      payBtn.addEventListener('click', function() {
        loftiToast('Integración con Venti pendiente de configuración.');
      });
    }
  }

  function renderDocs() {
    var card = document.getElementById('docs-card');
    if (!card) return;
    var html = '<div class="card-h"><h2 class="h3">Documentos</h2></div>';

    DEMO_DOCS.forEach(function(d) {
      html += '<div class="dash-doc-row">'
        + '<div class="ico">' + icon(d.icon) + '</div>'
        + '<div class="dash-doc-info">'
        + '<strong>' + d.name + '</strong>'
        + '<span class="muted">' + d.type + ' — ' + formatDate(d.date) + '</span>'
        + '</div>'
        + '<button type="button" class="btn btn-ghost btn-sm dash-doc-dl" data-doc="' + d.name + '">Descargar</button>'
        + '</div>';
    });

    card.innerHTML = html;

    card.querySelectorAll('.dash-doc-dl').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var docName = this.dataset.doc;
        if (docName === 'Contrato de arriendo') {
          downloadContractPDF();
        } else if (docName === 'Acta de entrega') {
          downloadActaEntrega();
        } else if (docName === 'Comprobante garantía') {
          downloadComprobanteGarantia();
        } else if (docName === 'Comprobante noviembre') {
          downloadBoleta('Noviembre 2026', 460000, '2026-11-04', '2026-1104-002');
        } else if (docName === 'Comprobante octubre') {
          downloadBoleta('Octubre 2026', 460000, '2026-10-05', '2026-1005-001');
        }
      });
    });
  }

  function renderActivity() {
    var card = document.getElementById('activity-card');
    if (!card) return;
    var html = '<div class="card-h"><h2 class="h3">Actividad reciente</h2></div>'
      + '<div class="dash-timeline">';

    DEMO_ACTIVITY.forEach(function(a) {
      var dotCls = a.type === 'ok' ? 'dash-dot-ok' : (a.type === 'warn' ? 'dash-dot-warn' : '');
      html += '<div class="dash-tl-item">'
        + '<div class="dash-dot ' + dotCls + '"></div>'
        + '<div class="dash-tl-content">'
        + '<span>' + a.text + '</span>'
        + '<span class="muted" style="font-size:.8125rem">' + formatDate(a.date) + '</span>'
        + '</div></div>';
    });

    html += '</div>';
    card.innerHTML = html;
  }

  function setupTabs() {
    var tabs = Array.from(document.querySelectorAll('.dash-tab'));

    function activateTab(tab) {
      tabs.forEach(function(t) {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
        t.setAttribute('tabindex', '-1');
      });
      tab.classList.add('active');
      tab.setAttribute('aria-selected', 'true');
      tab.setAttribute('tabindex', '0');
      tab.focus();
      var panels = document.querySelectorAll('.dash-panel');
      panels.forEach(function(p) { p.hidden = true; });
      var target = document.getElementById('panel-' + tab.dataset.tab);
      if (target) target.hidden = false;
    }

    tabs.forEach(function(tab, i) {
      tab.setAttribute('tabindex', tab.classList.contains('active') ? '0' : '-1');
      tab.addEventListener('click', function() { activateTab(tab); });
      tab.addEventListener('keydown', function(e) {
        var idx = -1;
        if (e.key === 'ArrowRight') idx = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') idx = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') idx = 0;
        else if (e.key === 'End') idx = tabs.length - 1;
        if (idx >= 0) { e.preventDefault(); activateTab(tabs[idx]); }
      });
    });
  }

  function monthsBetween(a, b) {
    var da = new Date(a), db = new Date(b);
    return (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth());
  }

  function formatDate(str) {
    if (!str) return '—';
    var parts = str.split('-');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return parseInt(parts[2], 10) + ' ' + months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
  }

  function renderQuickActions() {
    var grid = document.getElementById('dash-quick');
    if (!grid) return;
    var links = [
      { href: 'mensajes.html', label: 'Chat', ic: 'i-doc' },
      { href: 'negociacion.html', label: 'Negociaciones', ic: 'i-contract' },
      { href: 'notificaciones.html', label: 'Notificaciones', ic: 'i-bell' },
      { href: 'historial-pagos.html', label: 'Historial pagos', ic: 'i-pay' },
      { href: 'guardados.html', label: 'Guardados', ic: 'i-heart' },
      { href: 'reviews.html', label: 'Valoraciones', ic: 'i-ok' },
      { href: 'reportar.html', label: 'Reportar problema', ic: 'i-warn' }
    ];
    if (isOwner) {
      links.push({ href: 'publicar.html', label: 'Publicar propiedad', ic: 'i-house' });
    }
    grid.innerHTML = links.map(function(l) {
      return '<a href="' + l.href + '" class="dash-quick-link">'
        + '<div class="ico">' + icon(l.ic) + '</div>'
        + '<span>' + l.label + '</span></a>';
    }).join('');
  }

  renderGreeting();
  renderStats();
  renderQuickActions();
  renderContract();
  renderPayments();
  renderDocs();
  renderActivity();
  setupTabs();
})();
