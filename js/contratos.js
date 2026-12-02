(function() {
  'use strict';

  var docs = window.loftiDocs;
  var role; try { role = localStorage.getItem('lofti-role'); } catch(e) {} role = role || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  var DEMO_CONTRACTS = [
    {
      id: 1, version: 2, status: 'active',
      property: 'Depto 1D 1B, Santiago Centro',
      address: 'Av. Libertador Bernardo O\'Higgins 1234, piso 5',
      comuna: 'Santiago',
      ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9',
      tenantName: 'Martin Soto Vergara', tenantRut: '98.765.432-1',
      otherName: isOwner ? 'Martin Soto Vergara' : 'Carolina Munoz Sepulveda',
      rent: 350000, durationMonths: 6, startDate: '2027-01-01',
      depositMonths: 1, commonExpenses: 'Compartido', pets: 'Permitidas',
      tenantSigned: true, ownerSigned: true,
      createdAt: '2026-12-15T10:00:00Z'
    },
    {
      id: 2, version: 1, status: 'draft',
      property: 'Casa 3D 2B, Nunoa',
      address: 'Calle Los Olmos 456',
      comuna: 'Nunoa',
      ownerName: 'Andres Pereira Diaz', ownerRut: '11.222.333-4',
      tenantName: 'Diego Soto Fernandez', tenantRut: '55.666.777-8',
      otherName: isOwner ? 'Diego Soto Fernandez' : 'Andres Pereira Diaz',
      rent: 480000, durationMonths: 12, startDate: '2027-01-15',
      depositMonths: 1, commonExpenses: 'Inquilino', pets: 'Permitidas',
      tenantSigned: false, ownerSigned: false,
      createdAt: '2026-12-01T14:00:00Z'
    }
  ];

  var DEMO_DELIVERY = {
    items: [
      { name: 'Llaves (juego principal)', status: 'bueno', statusLabel: 'Bueno', notes: '2 llaves entregadas' },
      { name: 'Pintura muros', status: 'bueno', statusLabel: 'Bueno', notes: 'Blanco, recien pintado' },
      { name: 'Piso flotante', status: 'regular', statusLabel: 'Regular', notes: 'Desgaste menor en living' },
      { name: 'Cocina (encimera)', status: 'bueno', statusLabel: 'Bueno', notes: '4 quemadores funcionando' },
      { name: 'Bano (griferia)', status: 'bueno', statusLabel: 'Bueno', notes: 'Sin filtraciones' },
      { name: 'Ventanas', status: 'bueno', statusLabel: 'Bueno', notes: 'Cierres funcionando' },
      { name: 'Calefont', status: 'bueno', statusLabel: 'Bueno', notes: 'Funcionamiento normal' }
    ],
    meters: [
      { service: 'Electricidad', reading: '12.450 kWh' },
      { service: 'Agua', reading: '345 m³' },
      { service: 'Gas', reading: '890 m³' }
    ],
    observations: 'Ambas partes declaran conformidad con el estado del inmueble.'
  };

  var DEMO_PHOTOS = {
    rooms: [
      { name: 'Living-Comedor', photos: [
        { src: 'img/ejemplo__requisitos_de_una_pie.webp', caption: 'Vista general living' },
        { src: 'img/card.webp', caption: 'Piso flotante, estado general' }
      ]},
      { name: 'Cocina', photos: [
        { src: 'img/ejemplo_de_publicaci_n.webp', caption: 'Encimera y muebles' }
      ]},
      { name: 'Dormitorio principal', photos: [
        { src: 'img/img_15.webp', caption: 'Vista desde entrada' }
      ]}
    ]
  };

  var STATUS_LABELS = {
    draft: 'Borrador', in_review: 'En revision', pending_acceptance: 'Pendiente aceptacion',
    pending_signature: 'Pendiente firma', signed: 'Firmado', active: 'Activo',
    terminated: 'Terminado', cancelled: 'Cancelado'
  };
  var STATUS_CLASS = {
    draft: 'ctr-status--draft', in_review: 'ctr-status--review', pending_acceptance: 'ctr-status--pending',
    pending_signature: 'ctr-status--pending', signed: 'ctr-status--signed', active: 'ctr-status--active',
    terminated: 'ctr-status--terminated', cancelled: 'ctr-status--terminated'
  };

  var fmt = docs ? docs.fmt : function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };

  var listEl = document.getElementById('ctr-list');
  var detailEl = document.getElementById('ctr-detail');
  var backBtn = document.getElementById('ctr-back');
  var isDemo = true;
  var contracts = DEMO_CONTRACTS;

  function fetchContracts(cb) {
    fetch('/api/contracts', { credentials: 'same-origin' })
      .then(function(r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function(data) { cb(data, false); })
      .catch(function(err) {
        console.error('Contracts API error:', err);
        if (typeof loftiToast === 'function') loftiToast('Error al cargar contratos. Verifica tu conexión.', 4000);
        cb([], true);
      });
  }

  function renderList() {
    if (!listEl) return;
    detailEl.style.display = 'none';
    listEl.style.display = '';

    var html = isDemo ? '<div class="doc-demo-mark">DATOS DE DEMOSTRACION</div>' : '';

    if (contracts.length === 0) {
      html += '<div class="empty-state">'
        + '<h2 class="h3">Sin contratos</h2>'
        + '<p>Los contratos se generan al llegar a un acuerdo en una negociacion.</p>'
        + '<a href="vivienda.html" class="btn btn-brand btn-sm">Buscar vivienda</a>'
        + '</div>';
      listEl.innerHTML = html;
      return;
    }

    html += '<div class="ctr-cards">';
    for (var i = 0; i < contracts.length; i++) {
      var c = contracts[i];
      var label = STATUS_LABELS[c.status] || c.status;
      var cls = STATUS_CLASS[c.status] || '';
      var created = c.createdAt ? new Date(c.createdAt).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
      html += '<button type="button" class="ctr-card" data-idx="' + i + '">'
        + '<div class="ctr-card-top">'
        + '<strong>' + esc(c.property) + '</strong>'
        + '<span class="ctr-status ' + cls + '">' + esc(label) + '</span>'
        + '</div>'
        + '<div class="ctr-card-info">'
        + '<span>' + esc(c.otherName) + '</span>'
        + '<span>v' + c.version + ' · ' + c.durationMonths + ' meses</span>'
        + '<span>' + fmt(c.rent) + '/mes</span>'
        + '</div>'
        + (created ? '<div class="ctr-card-info muted" style="font-size:.75rem">Creado ' + created + '</div>' : '')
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

    var html = isDemo ? '<div class="doc-demo-mark">DATOS DE DEMOSTRACION</div>' : '';
    html += '<div class="ctr-detail-header">'
      + '<h2 class="h3">' + esc(c.property) + '</h2>'
      + '<span class="ctr-status ' + cls + '">' + esc(label) + ' · v' + c.version + '</span>'
      + '</div>';

    // Contract status timeline
    var TIMELINE_STAGES = ['draft', 'in_review', 'pending_acceptance', 'pending_signature', 'signed', 'active', 'terminated'];
    var TIMELINE_LABELS = { draft: 'Borrador', in_review: 'Revision', pending_acceptance: 'Aceptacion', pending_signature: 'Firma', signed: 'Firmado', active: 'Activo', terminated: 'Terminado' };
    var stageIdx = TIMELINE_STAGES.indexOf(c.status);
    if (stageIdx < 0) stageIdx = 0;

    html += '<div class="ctr-timeline">';
    for (var s = 0; s < TIMELINE_STAGES.length; s++) {
      var done = s <= stageIdx;
      var current = s === stageIdx;
      var dotColor = done ? 'var(--brand)' : 'var(--line)';
      var lineColor = s < stageIdx ? 'var(--brand)' : 'var(--line)';
      if (s > 0) {
        html += '<div class="ctr-timeline-line" style="background:' + lineColor + '"></div>';
      }
      html += '<div class="ctr-timeline-stage">'
        + '<div class="ctr-timeline-dot" style="width:' + (current ? '12' : '8') + 'px;height:' + (current ? '12' : '8') + 'px;background:' + dotColor + (current ? ';box-shadow:0 0 0 3px var(--brand-soft)' : '') + '"></div>'
        + '<span class="ctr-timeline-label" style="color:' + (done ? 'var(--ink)' : 'var(--muted)') + '">' + TIMELINE_LABELS[TIMELINE_STAGES[s]] + '</span>'
        + '</div>';
    }
    html += '</div>';

    // Party info
    html += '<div class="ctr-parties">'
      + '<div class="sign-card"><b>Propietario</b><span class="st">' + esc(c.ownerName) + '</span><span class="muted" style="font-size:12px">RUT ' + esc(c.ownerRut) + '</span></div>'
      + '<div class="sign-card"><b>Arrendatario</b><span class="st">' + esc(c.tenantName) + '</span><span class="muted" style="font-size:12px">RUT ' + esc(c.tenantRut) + '</span></div>'
      + '</div>';

    // Clause count
    html += '<div class="ctr-clause-bar">'
      + '<span class="label">Clausulas</span>'
      + '<span>8 clausulas en contrato v' + c.version + '</span>'
      + '</div>';

    // Document actions
    html += '<div class="ctr-doc-actions">'
      + '<button type="button" class="btn btn-brand btn-sm" data-doc="contract">Ver contrato</button>';

    if (isSigned) {
      html += '<button type="button" class="btn btn-ghost btn-sm" data-doc="delivery">Acta de entrega</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-doc="photos">Inventario fotografico</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-doc="guarantee">Registro de garantia</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" data-doc="receipt">Comprobante de pago</button>';
      if (isOwner) {
        html += '<button type="button" class="btn btn-ghost btn-sm" data-doc="settlement">Liquidacion propietario</button>';
      }
    }
    html += '</div>';

    // Signature status
    html += '<div class="ctr-sig-section mt-md">'
      + '<h3 class="label">Estado de firma</h3>'
      + '<div class="sign-row">'
      + '<div class="sign-card' + (c.ownerSigned ? ' signed' : '') + '"><b>Propietario</b><span class="st">' + (c.ownerSigned ? '✓ Firmado' : 'Pendiente') + '</span></div>'
      + '<div class="sign-card' + (c.tenantSigned ? ' signed' : '') + '"><b>Arrendatario</b><span class="st">' + (c.tenantSigned ? '✓ Firmado' : 'Pendiente') + '</span></div>'
      + '</div>';

    if (!isSigned) {
      html += '<div class="neg-firma-notice mt-sm">'
        + '<b>Firma electronica pendiente de integracion</b>'
        + '<p>Requiere proveedor certificado (Ley 19.799).</p>'
        + '</div>';
    }
    html += '</div>';

    // Next steps based on status
    var nextSteps = {
      draft: 'Propietario puede enviar contrato a revision.',
      in_review: 'Propietario revisa condiciones y envia a aceptacion del arrendatario.',
      pending_acceptance: 'Arrendatario debe aceptar condiciones o solicitar cambios.',
      pending_signature: 'Contrato listo para firma. Ambas partes deben firmar.',
      signed: 'Contrato firmado. Coordinar entrega de llaves y primer pago.',
      active: 'Contrato vigente. Pagos se gestionan desde el dashboard.',
      terminated: 'Contrato finalizado.',
      cancelled: 'Contrato cancelado.'
    };
    var stepMsg = nextSteps[c.status] || '';
    if (stepMsg) {
      html += '<div class="ctr-next-step">'
        + '<span class="label">Proximo paso</span>'
        + '<span>' + stepMsg + '</span>'
        + '</div>';
    }

    detailEl.innerHTML = html;

    // Bind document buttons
    detailEl.querySelectorAll('[data-doc]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        openDocument(this.dataset.doc, c);
      });
    });
  }

  function openDocument(type, c) {
    if (!docs) return;

    var contractData = {
      property: c.property, rent: c.rent, durationMonths: c.durationMonths,
      startDate: c.startDate, depositMonths: c.depositMonths,
      commonExpenses: c.commonExpenses, pets: c.pets, version: c.version,
      ownerName: c.ownerName, ownerRut: c.ownerRut, ownerSigned: c.ownerSigned,
      tenantName: c.tenantName, tenantRut: c.tenantRut, tenantSigned: c.tenantSigned
    };

    var depMonths = typeof c.depositMonths === 'number' ? c.depositMonths : 1;

    switch (type) {
      case 'contract':
        docs.openViewer('Contrato de Arriendo', c.version, docs.contractHTML(contractData, isDemo));
        break;

      case 'delivery':
        if (isDemo) {
          var deliveryData = Object.assign({}, DEMO_DELIVERY, {
            date: c.startDate, address: c.address || c.property, comuna: c.comuna || '',
            ownerName: c.ownerName, ownerRut: c.ownerRut,
            tenantName: c.tenantName, tenantRut: c.tenantRut,
            ownerSigned: false, tenantSigned: false
          });
          docs.openViewer('Acta de Entrega', 1, docs.deliveryActHTML(deliveryData, true));
        } else if (c.delivery) {
          docs.openViewer('Acta de Entrega', 1, docs.deliveryActHTML(c.delivery, false));
        } else {
          docs.openViewer('Acta de Entrega', 1, docs.pendingDocHTML('Acta de Entrega', 'No se ha registrado acta de entrega para este contrato.'));
        }
        break;

      case 'photos':
        if (isDemo) {
          var photoData = Object.assign({}, DEMO_PHOTOS, {
            date: c.startDate, address: c.address || c.property
          });
          docs.openViewer('Inventario Fotografico', 1, docs.photoInventoryHTML(photoData, true));
        } else if (c.photos) {
          docs.openViewer('Inventario Fotografico', 1, docs.photoInventoryHTML(c.photos, false));
        } else {
          docs.openViewer('Inventario Fotografico', 1, docs.pendingDocHTML('Inventario Fotografico', 'No se ha registrado inventario fotografico para este contrato.'));
        }
        break;

      case 'guarantee':
        if (isDemo) {
          docs.openViewer('Registro de Garantia', 1, docs.guaranteeRegistryHTML({
            date: c.startDate, amount: c.rent * depMonths,
            months: depMonths,
            property: c.property, address: c.address || c.property,
            ownerName: c.ownerName, ownerRut: c.ownerRut,
            tenantName: c.tenantName, tenantRut: c.tenantRut
          }, true));
        } else if (c.guarantee) {
          docs.openViewer('Registro de Garantia', 1, docs.guaranteeRegistryHTML(c.guarantee, false));
        } else {
          docs.openViewer('Registro de Garantia', 1, docs.pendingDocHTML('Registro de Garantia', 'No se ha registrado informacion de garantia para este contrato.'));
        }
        break;

      case 'receipt':
        if (isDemo) {
          docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML({
            period: 'Ejemplo', property: c.property, address: c.address || c.property,
            tenantName: c.tenantName, rent: c.rent, loftiFee: 10000,
            ownerName: c.ownerName
          }, true));
        } else if (c.lastPayment) {
          docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML(c.lastPayment, false));
        } else {
          docs.openViewer('Comprobante de Pago', 1, docs.pendingDocHTML('Comprobante de Pago', 'No hay pagos registrados para este contrato.'));
        }
        break;

      case 'settlement':
        if (isDemo) {
          docs.openViewer('Liquidacion Propietario', 1, docs.landlordSettlementHTML({
            period: 'Ejemplo', property: c.property,
            ownerName: c.ownerName, ownerRut: c.ownerRut,
            rent: c.rent, loftiFeeOwner: 10000,
            ventiFee: Math.round(c.rent * 0.013 * 1.19)
          }, true));
        } else if (c.lastSettlement) {
          docs.openViewer('Liquidacion Propietario', 1, docs.landlordSettlementHTML(c.lastSettlement, false));
        } else {
          docs.openViewer('Liquidacion Propietario', 1, docs.pendingDocHTML('Liquidacion del Propietario', 'No hay liquidaciones registradas para este contrato.'));
        }
        break;
    }
  }

  if (backBtn) {
    backBtn.addEventListener('click', function() {
      renderList();
    });
  }

  if (listEl) {
    listEl.innerHTML = '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:70%"></div><div class="skeleton skeleton-line-short"></div></div></div>'
      + '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:50%"></div><div class="skeleton skeleton-line-short"></div></div></div>';
  }

  fetchContracts(function(data, demo) {
    contracts = data;
    isDemo = demo;
    renderList();
  });
})();
