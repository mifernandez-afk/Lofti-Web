(function() {
  'use strict';

  var role = localStorage.getItem('lofti-role') || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  // ── Demo contracts ──
  var DEMO_CONTRACTS = [
    {
      id: 1, version: 2, status: 'active',
      property: 'Depto 1D 1B, Santiago Centro',
      otherName: isOwner ? 'Camila Rojas' : 'Felipe Araya',
      rentClp: 350000, durationMonths: 6, startDate: '2027-01-01',
      depositMonths: 1, commonExpenses: 'Compartido', pets: 'Permitidas',
      tenantSigned: true, ownerSigned: true,
      createdAt: '2026-12-15T10:00:00Z'
    },
    {
      id: 2, version: 1, status: 'draft',
      property: 'Casa 3D 2B, Nunoa',
      otherName: isOwner ? 'Diego Soto' : 'Andres Pereira',
      rentClp: 480000, durationMonths: 12, startDate: '2027-01-15',
      depositMonths: 1, commonExpenses: 'Inquilino', pets: 'Permitidas',
      tenantSigned: false, ownerSigned: false,
      createdAt: '2026-12-01T14:00:00Z'
    }
  ];

  var STATUS_LABELS = {
    draft: 'Borrador', review: 'En revision', pending_signature: 'Pendiente firma',
    signed: 'Firmado', active: 'Activo', terminated: 'Terminado'
  };
  var STATUS_CLASS = {
    draft: 'ctr-status--draft', review: 'ctr-status--review', pending_signature: 'ctr-status--pending',
    signed: 'ctr-status--signed', active: 'ctr-status--active', terminated: 'ctr-status--terminated'
  };

  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  var listEl = document.getElementById('ctr-list');
  var detailEl = document.getElementById('ctr-detail');
  var backBtn = document.getElementById('ctr-back');
  var isDemo = true;
  var contracts = DEMO_CONTRACTS;

  function fetchContracts(cb) {
    fetch('/api/contracts', { credentials: 'same-origin' })
      .then(function(r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function(data) { cb(data, false); })
      .catch(function() { cb(DEMO_CONTRACTS, true); });
  }

  function renderList() {
    if (!listEl) return;
    detailEl.style.display = 'none';
    listEl.style.display = '';

    var html = isDemo ? '<div class="neg-demo-banner">DATOS DE DEMOSTRACION</div>' : '';

    if (contracts.length === 0) {
      html += '<div class="empty-state"><h2 class="h3">Sin contratos</h2><p>Los contratos se generan al llegar a un acuerdo en una negociacion.</p></div>';
      listEl.innerHTML = html;
      return;
    }

    html += '<div class="ctr-cards">';
    for (var i = 0; i < contracts.length; i++) {
      var c = contracts[i];
      var label = STATUS_LABELS[c.status] || c.status;
      var cls = STATUS_CLASS[c.status] || '';
      html += '<button type="button" class="ctr-card" data-idx="' + i + '">'
        + '<div class="ctr-card-top">'
        + '<strong>' + c.property + '</strong>'
        + '<span class="ctr-status ' + cls + '">' + label + '</span>'
        + '</div>'
        + '<div class="ctr-card-info">'
        + '<span>' + c.otherName + '</span>'
        + '<span>v' + c.version + '</span>'
        + '<span>' + fmt(c.rentClp) + '/mes</span>'
        + '</div>'
        + '</button>';
    }
    html += '</div>';
    listEl.innerHTML = html;

    listEl.querySelectorAll('.ctr-card').forEach(function(el) {
      el.addEventListener('click', function() {
        renderDetail(contracts[parseInt(this.dataset.idx, 10)]);
      });
    });
  }

  function renderDetail(c) {
    if (!detailEl) return;
    listEl.style.display = 'none';
    detailEl.style.display = '';

    var label = STATUS_LABELS[c.status] || c.status;
    var cls = STATUS_CLASS[c.status] || '';
    var isSigned = c.tenantSigned && c.ownerSigned;
    var garantiaAmt = c.rentClp * (c.depositMonths || 1);

    var html = isDemo ? '<div class="neg-demo-banner">DATOS DE DEMOSTRACION</div>' : '';
    html += '<div class="ctr-detail-header">'
      + '<h2 class="h3">' + c.property + '</h2>'
      + '<span class="ctr-status ' + cls + '">' + label + ' · v' + c.version + '</span>'
      + '</div>';

    html += '<div class="neg-contract-preview neg-contract-box">'
      + '<div class="neg-contract-head">'
      + '<img src="img/principal.png" alt="Lofti" class="neg-contract-logo">'
      + '<h4 class="neg-contract-title">CONTRATO DE ARRIENDO HABITACIONAL</h4>'
      + '<p class="neg-contract-subtitle">Generado a traves de Lofti · Modelo referencial · Version ' + c.version + '</p>'
      + '</div>'
      + '<p><b>PRIMERO: Inmueble.</b> <mark>' + c.property + '</mark>, uso exclusivamente habitacional.</p>'
      + '<p><b>SEGUNDO: Renta.</b> <mark>' + fmt(c.rentClp) + '</mark>/mes, pagadera por mes anticipado.</p>'
      + '<p><b>TERCERO: Plazo.</b> <mark>' + c.durationMonths + ' meses</mark> desde <mark>' + c.startDate + '</mark>.</p>'
      + '<p><b>CUARTO: Garantia.</b> <mark>' + (c.depositMonths || 1) + ' mes(es) (' + fmt(garantiaAmt) + ')</mark>.'
      + ' <em class="neg-garantia-nota">La garantia es un acuerdo directo entre propietario y arrendatario. Lofti no recauda, retiene ni administra garantias.</em></p>'
      + '<p><b>QUINTO: Gastos comunes.</b> <mark>' + (c.commonExpenses || 'Inquilino') + '</mark>.</p>'
      + '<p><b>SEXTO: Mascotas.</b> <mark>' + (c.pets || 'No permitidas') + '</mark>.</p>'
      + '<p><b>SEPTIMO: Firma.</b> Firma electronica simple (Ley 19.799). Proveedor pendiente de integracion.</p>'
      + '<div class="neg-contract-footer"><p class="neg-contract-disclaimer">Este es un modelo referencial generado por Lofti. No constituye asesoria legal.</p></div>'
      + '</div>';

    // Signature status
    html += '<div class="ctr-sig-section mt-md">'
      + '<h3 class="label">Estado de firma</h3>'
      + '<div class="sign-row">'
      + '<div class="sign-card' + (c.ownerSigned ? ' signed' : '') + '"><b>Propietario</b><span class="st">' + (c.ownerSigned ? '✓ Firmado' : 'Pendiente') + '</span></div>'
      + '<div class="sign-card' + (c.tenantSigned ? ' signed' : '') + '"><b>Arrendatario</b><span class="st">' + (c.tenantSigned ? '✓ Firmado' : 'Pendiente') + '</span></div>'
      + '</div>';

    if (!isSigned) {
      html += '<div class="neg-firma-notice mt-sm">'
        + '<b>⚠ Firma electronica pendiente de integracion</b>'
        + '<p>Requiere proveedor certificado (Ley 19.799).</p>'
        + '</div>';
    }
    html += '</div>';

    // Delivery deed / inventory section (§84)
    if (isSigned) {
      html += '<div class="ctr-acta-section mt-md">'
        + '<h3 class="label">Acta de entrega e inventario</h3>'
        + '<p class="proc-note">Documento generado al inicio del arriendo. Registra el estado del inmueble y sus items.</p>'
        + '<div class="ctr-acta-preview">'
        + '<p class="neg-demo-banner">DEMOSTRACION</p>'
        + '<table class="ctr-acta-table"><thead><tr><th>Item</th><th>Estado</th><th>Observaciones</th></tr></thead><tbody>'
        + '<tr><td>Llaves (juego principal)</td><td><span class="ctr-estado ctr-estado--bueno">Bueno</span></td><td>2 llaves entregadas</td></tr>'
        + '<tr><td>Pintura muros</td><td><span class="ctr-estado ctr-estado--bueno">Bueno</span></td><td>Blanco, recien pintado</td></tr>'
        + '<tr><td>Piso flotante</td><td><span class="ctr-estado ctr-estado--regular">Regular</span></td><td>Desgaste menor en living</td></tr>'
        + '<tr><td>Cocina (encimera)</td><td><span class="ctr-estado ctr-estado--bueno">Bueno</span></td><td>4 quemadores funcionando</td></tr>'
        + '<tr><td>Bano (griferia)</td><td><span class="ctr-estado ctr-estado--bueno">Bueno</span></td><td>Sin filtraciones</td></tr>'
        + '</tbody></table>'
        + '</div>'
        + '</div>';
    }

    detailEl.innerHTML = html;
  }

  if (backBtn) {
    backBtn.addEventListener('click', function() {
      renderList();
    });
  }

  fetchContracts(function(data, demo) {
    contracts = data;
    isDemo = demo;
    renderList();
  });
})();
