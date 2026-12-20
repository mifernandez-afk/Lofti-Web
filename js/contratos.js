(function() {
  'use strict';

  var docs = window.loftiDocs;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var SESSION = window.LOFTI_SESSION;
  var role = (SESSION && SESSION.role()) || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  function fechaCorta(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' });
  }
  /* «Del X al Y»: el plazo del arriendo, calculado desde el inicio y los meses
     pactados. setMonth corrige solo el desbordamiento de año. */
  function vigencia(inicio, meses) {
    if (!inicio || !meses) return '';
    var a = new Date(inicio);
    if (isNaN(a)) return '';
    var b = new Date(a.getTime());
    b.setMonth(b.getMonth() + Number(meses));
    return 'Del ' + fechaCorta(a) + ' al ' + fechaCorta(b);
  }

  /* Agrupa por espacio las fotografías del estado del inmueble, separando
     entrada de salida, para que el inventario las muestre como documento. */
  function roomsDesdeEstado(contractId) {
    if (!SERVICE || typeof SERVICE.conditionReport !== 'function') return null;
    var r = SERVICE.conditionReport(contractId);
    if (!r || !r.ok) return null;
    var rooms = [];
    ['entrada', 'salida'].forEach(function (fase) {
      (r[fase].photos || []).forEach(function (p) {
        var nombre = (fase === 'entrada' ? 'Entrada — ' : 'Salida — ') + p.room;
        var grupo = rooms.filter(function (x) { return x.name === nombre; })[0];
        if (!grupo) { grupo = { name: nombre, photos: [] }; rooms.push(grupo); }
        grupo.photos.push({ src: p.src, caption: p.caption || '' });
      });
    });
    return rooms.length ? rooms : null;
  }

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
  var contracts = [];

  /* La forma que pinta esta página no es la que guarda el servicio. Esto
     traduce una por otra. Lo que el dataset no tiene no se inventa: se dice
     que no está definido. §3 */
  function adapt(c) {
    var prop = SERVICE.property(c.propertyId) || {};
    var owner = SERVICE.user(c.ownerId) || {};
    var tenant = SERVICE.user(c.tenantId) || {};
    var mine = SERVICE.me();
    var amOwner = mine && mine.id === c.ownerId;
    var pays = SERVICE.paymentsOf(c.id) || [];
    var paid = pays.filter(function (x) { return x.status === 'approved'; });
    var last = paid.length ? paid[paid.length - 1] : null;
    var q = last ? SERVICE.quote(last.rentClp, last.method) : null;
    var sinRut = 'No aplica (demostración)';

    return {
      id: c.id,
      version: c.revision || 1,
      status: String(c.status).replace(/^contract_/, ''),
      property: prop.titulo || 'Propiedad',
      address: (prop.sector ? prop.sector + ', ' : '') + (prop.comuna || ''),
      comuna: prop.comuna || '',
      ownerName: owner.nombre || owner.name || 'Propietario',
      ownerRut: owner.rut || sinRut,
      tenantName: tenant.nombre || tenant.name || 'Inquilino',
      tenantRut: tenant.rut || sinRut,
      otherName: amOwner ? (tenant.nombre || tenant.name) : (owner.nombre || owner.name),
      rent: c.rentClp,
      durationMonths: c.months,
      startDate: c.startDate,
      depositMonths: c.rentClp ? Math.round((c.depositClp || 0) / c.rentClp) : 0,
      /* `== null`, no la verdad del valor: 0 es «no tiene» y null es «no se
         declaro». Con `?` la casa de Las Condes, que tiene 0, decia aqui «no
         definido» y en la ficha «$0 · no tiene». */
      commonExpenses: prop.gastosComunes == null ? 'No definido en la demostración' : fmt(prop.gastosComunes) + ' al mes',
      pets: 'No definido en la demostración',
      createdAt: c.tenantAcceptedAt || null,
      tenantSigned: !!(c.tenantSignedAt || c.signedAt),
      ownerSigned: !!(c.ownerSignedAt || c.signedAt),
      delivery: DEMO_DELIVERY,
      photos: DEMO_PHOTOS,
      guarantee: null,
      lastPayment: last && q ? {
        folio: last.receiptId, period: last.period,
        property: prop.titulo, address: (prop.sector || '') + ', ' + (prop.comuna || ''),
        tenantName: tenant.nombre || tenant.name,
        rent: last.rentClp, loftiFee: q.tenantFeeClp,
        paidDate: last.paidAt, ownerName: owner.nombre || owner.name,
        status: 'Pagado'
      } : null,
      lastSettlement: last && q ? {
        folio: last.receiptId, period: last.period, property: prop.titulo,
        ownerName: owner.nombre || owner.name, ownerRut: sinRut,
        rent: q.rentClp, loftiFeeOwner: q.ownerFeeClp,
        ventiFee: q.gatewayFeeClp, date: last.paidAt
      } : null
    };
  }

  /* Sin red. En modo demostración no hay backend que consultar: pedírselo
     solo mostraba «Error al cargar contratos» sobre una página vacía, con un
     contrato vigente en el dataset. §9.2 */
  function fetchContracts(cb) {
    if (!SERVICE) { cb([], true); return; }
    try {
      cb((SERVICE.myContracts() || []).map(adapt), true);
    } catch (e) {
      console.error('Contratos (demostración):', e);
      cb([], true);
    }
  }

  function renderList() {
    if (!listEl) return;
    detailEl.style.display = 'none';
    listEl.style.display = '';

    /* Sin recuadro «DATOS DE DEMOSTRACIÓN» sobre la lista: la marca dentro
       del documento abierto sí se mantiene (js/lofti-docs.js). */
    var html = '';

    if (contracts.length === 0) {
      html += '<div class="empty-state">'
        + '<h2 class="h3">Sin contratos</h2>'
        + '<p>Los contratos se generan al llegar a un acuerdo en una negociación.</p>'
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
      /* La tarjeta decía «Creado 19 feb 2026»: la fecha del documento, no la
         del arriendo. De un contrato vigente lo que se busca es desde cuándo
         corre y cuándo vence —aquí, del 28 feb 2026 al 28 feb 2027—, y entre
         «12 meses» y la fecha de creación no se deducía ninguna de las dos.
         Sin fecha de inicio se cae a la de creación, dicha como tal. */
      var created = vigencia(c.startDate, c.durationMonths)
        || (c.createdAt ? 'Creado ' + fechaCorta(c.createdAt) : '');
      /* Tres renglones, no uno apretado. Antes la contraparte, la versión, la
         duración y la renta iban seguidos en la misma línea y ninguna de las
         cuatro se leía: el monto sin etiqueta podía ser la renta, la garantía
         o el total del año. */
      html += '<button type="button" class="ctr-card" data-idx="' + i + '">'
        + '<div class="ctr-card-top">'
        + '<strong>' + esc(c.property) + '</strong>'
        + '<span class="ctr-status ' + cls + '">' + esc(label) + '</span>'
        + '</div>'
        + '<div class="ctr-card-quien">' + esc(c.otherName)
        + (created ? ' <span class="ctr-sep">·</span> ' + esc(created) : '')
        + '</div>'
        + '<div class="ctr-card-pie">'
        + '<span class="ctr-card-monto"><span class="ctr-card-etq">Renta mensual</span>'
        + fmt(c.rent) + '</span>'
        /* contratos.html no carga el sprite de iconos: la flecha va en línea. */
        + '<span class="ctr-card-ver">Ver contrato'
        + ' <svg width="15" height="15" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">'
        + '<path d="M221.66,133.66l-72,72a8,8,0,0,1-11.32-11.32L196.69,136H40a8,8,0,0,1,0-16H196.69'
        + 'L138.34,61.66a8,8,0,0,1,11.32-11.32l72,72A8,8,0,0,1,221.66,133.66Z"/></svg></span>'
        + '</div>'
        + '<div class="ctr-card-ver-dato">Versión ' + c.version + ' · ' + c.durationMonths + ' meses</div>'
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

    /* Sin recuadro «DATOS DE DEMOSTRACIÓN» sobre la lista: la marca dentro
       del documento abierto sí se mantiene (js/lofti-docs.js). */
    var html = '';
    html += '<div class="ctr-detail-header">'
      + '<h2 class="h3">' + esc(c.property) + '</h2>'
      + '<span class="ctr-status ' + cls + '">' + esc(label) + ' · v' + c.version + '</span>'
      + '</div>';

    // Contract status timeline
    var TIMELINE_STAGES = ['draft', 'in_review', 'pending_acceptance', 'pending_signature', 'signed', 'active', 'terminated'];
    var TIMELINE_LABELS = { draft: 'Borrador', in_review: 'Revisión', pending_acceptance: 'Aceptación', pending_signature: 'Firma', signed: 'Firmado', active: 'Activo', terminated: 'Terminado' };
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
      /* «Inquilino» en la interfaz; «arrendatario» queda para el documento. */
      + '<div class="sign-card"><b>Inquilino</b><span class="st">' + esc(c.tenantName) + '</span><span class="muted" style="font-size:12px">RUT ' + esc(c.tenantRut) + '</span></div>'
      + '</div>';

    // Clause count
    html += '<div class="ctr-clause-bar">'
      + '<span class="label">Cláusulas</span>'
      + '<span>8 cláusulas en contrato v' + c.version + '</span>'
      + '</div>';

    /* Antes eran siete pastillas iguales en fila: el contrato pesaba lo mismo
       que la liquidación, y la fila envolvía en dos renglones sin decir qué
       mirar primero. El contrato es la acción; lo demás son documentos que se
       consultan, y van en una lista con su sitio. */
    html += '<div class="ctr-doc-actions">'
      + '<button type="button" class="btn btn-brand" data-doc="contract">Ver contrato</button>';

    if (isSigned) {
      html += '<a class="btn btn-secondary" href="estado-inmueble?contrato='
        + encodeURIComponent(c.id) + '">Fotografiar el estado</a>';
    }
    html += '</div>';

    if (isSigned) {
      html += '<div class="ctr-docs">'
        + '<h3 class="ctr-docs-t">Documentos del contrato</h3>'
        + '<ul class="ctr-docs-list">'
        + '<li><button type="button" data-doc="delivery">Acta de entrega</button></li>'
        /* El inventario es el documento; el estado es donde se fotografía. */
        + '<li><button type="button" data-doc="photos">Inventario fotográfico</button></li>'
        + '<li><button type="button" data-doc="guarantee">Registro de garantía</button></li>'
        + '<li><button type="button" data-doc="receipt">Comprobante de pago</button></li>'
        + (isOwner ? '<li><button type="button" data-doc="settlement">Liquidación del propietario</button></li>' : '')
        + '</ul></div>';
    }

    // Signature status
    /* Antes eran dos tarjetones verdes con un «✓ Firmado (simulado)» dentro.
       Es un dato de dos palabras por parte: una línea basta. Y «(simulado)»
       es lenguaje de quien programa, no de quien arrienda: lo que hay que
       decir es que la firma todavía no tiene valor legal, en esas palabras.
       En la interfaz se dice «Inquilino», no «Arrendatario». */
    function firmaDe(nombre, firmado) {
      return '<li class="ctr-firma' + (firmado ? ' is-ok' : '') + '">'
        + '<span class="ctr-firma-quien">' + nombre + '</span>'
        + '<span class="ctr-firma-est">' + (firmado ? 'Firmado' : 'Sin firmar') + '</span>'
        + '</li>';
    }

    html += '<div class="ctr-sig-section mt-md">'
      + '<h3 class="ctr-docs-t">Firmas</h3>'
      + '<ul class="ctr-firmas">'
      + firmaDe('Propietario', c.ownerSigned)
      + firmaDe('Inquilino', c.tenantSigned)
      + '</ul>'
      + (isSigned
          ? '<p class="ctr-firma-aviso">Firma de demostración: no tiene valor legal '
            + 'mientras no se integre un proveedor certificado (Ley 19.799).</p>'
          : '');

    if (!isSigned) {
      html += '<div class="neg-firma-notice mt-sm">'
        + '<b>Firma electrónica pendiente de integración</b>'
        + '<p>Requiere proveedor certificado (Ley 19.799).</p>'
        + '</div>';
    }
    html += '</div>';

    // Next steps based on status
    /* Estaban sin tildes («revision», «envia», «aceptacion») y en voz de
       sistema. Y «dashboard» no es una palabra del sitio: la pantalla se
       llama panel. */
    var nextSteps = {
      draft: 'El propietario puede enviar el contrato a revisión.',
      in_review: 'El propietario revisa las condiciones y las envía al inquilino.',
      pending_acceptance: 'El inquilino acepta las condiciones o pide cambios.',
      pending_signature: 'El contrato está listo. Faltan las dos firmas.',
      signed: 'Contrato firmado. Queda coordinar la entrega de llaves y el primer pago.',
      active: 'Contrato vigente. Los pagos se gestionan desde el panel.',
      terminated: 'Contrato terminado.',
      cancelled: 'Contrato cancelado.'
    };
    var stepMsg = nextSteps[c.status] || '';
    if (stepMsg) {
      html += '<div class="ctr-next-step">'
        + '<span class="label">Próximo paso</span>'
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
          /* Si se fotografió el estado del inmueble, el inventario muestra esas
             fotografías y no las del ejemplo: son las que firman las partes. */
          var propias = roomsDesdeEstado(c.id);
          var photoData = propias
            ? { date: c.startDate, address: c.address || c.property, rooms: propias }
            : Object.assign({}, DEMO_PHOTOS, { date: c.startDate, address: c.address || c.property });
          docs.openViewer('Inventario Fotográfico', 1, docs.photoInventoryHTML(photoData, true));
        } else if (c.photos) {
          docs.openViewer('Inventario Fotográfico', 1, docs.photoInventoryHTML(c.photos, false));
        } else {
          docs.openViewer('Inventario Fotográfico', 1, docs.pendingDocHTML('Inventario Fotográfico', 'No se ha registrado inventario fotográfico para este contrato.'));
        }
        break;

      case 'guarantee':
        if (isDemo) {
          docs.openViewer('Registro de Garantía', 1, docs.guaranteeRegistryHTML({
            date: c.startDate, amount: c.rent * depMonths,
            months: depMonths,
            property: c.property, address: c.address || c.property,
            ownerName: c.ownerName, ownerRut: c.ownerRut,
            tenantName: c.tenantName, tenantRut: c.tenantRut
          }, true));
        } else if (c.guarantee) {
          docs.openViewer('Registro de Garantía', 1, docs.guaranteeRegistryHTML(c.guarantee, false));
        } else {
          docs.openViewer('Registro de Garantía', 1, docs.pendingDocHTML('Registro de Garantía', 'No se ha registrado información de garantía para este contrato.'));
        }
        break;

      case 'receipt':
        if (isDemo) {
          docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML({
            period: 'Ejemplo', property: c.property, address: c.address || c.property,
            tenantName: c.tenantName, rent: c.rent, loftiFee: window.LOFTI_TARIFAS.vigente().tenantFeeClp,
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
          docs.openViewer('Liquidación Propietario', 1, docs.landlordSettlementHTML({
            period: 'Ejemplo', property: c.property,
            ownerName: c.ownerName, ownerRut: c.ownerRut,
            rent: c.rent, loftiFeeOwner: window.LOFTI_TARIFAS.vigente().landlordFeeClp,
            ventiFee: Math.round(c.rent * 0.013 * 1.19)
          }, true));
        } else if (c.lastSettlement) {
          docs.openViewer('Liquidación Propietario', 1, docs.landlordSettlementHTML(c.lastSettlement, false));
        } else {
          docs.openViewer('Liquidación Propietario', 1, docs.pendingDocHTML('Liquidación del Propietario', 'No hay liquidaciónes registradas para este contrato.'));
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
