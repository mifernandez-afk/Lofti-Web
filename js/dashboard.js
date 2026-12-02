(function() {
  'use strict';

  // ─── Constants ───
  var LOFTI_TENANT_FEE = 10000;
  var LOFTI_LANDLORD_FEE = 10000;
  var DEMO_WATERMARK = 'DOCUMENTO DE EJEMPLO — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA';
  var DEMO_BADGE = 'DEMOSTRACIÓN — Datos ficticios';

  // ─── Role detection ───
  var role; try { role = localStorage.getItem('lofti-role'); } catch(e) {} role = role || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  // ─── State ───
  var state = {
    mode: 'loading',   // 'loading' | 'live' | 'demo' | 'error'
    user: null,
    properties: [],     // owner's properties
    contracts: [],      // active contracts (future API)
    payments: [],       // payment history (future API)
    applications: [],   // tenant applications (future API)
    visits: []          // scheduled visits (future API)
  };

  // ─── Demo data (isolated, only used when mode === 'demo') ───
  var DEMO = {
    user: isOwner
      ? { name: 'Carolina Muñoz', initials: 'CM', role: 'Propietaria' }
      : { name: 'Martín Soto', initials: 'MS', role: 'Inquilino' },
    property: {
      title: 'Depto 2D 1B, Santiago Centro',
      address: 'Av. Libertador Bernardo O\'Higgins 1234, piso 8',
      comuna: 'Santiago',
      rent: 450000,
      startDate: '2026-09-01',
      endDate: '2027-08-31',
      status: 'active'
    },
    payments: [
      { month: 'Diciembre 2026', rentAmount: 460000, dueDate: '2026-12-05', status: 'pending' },
      { month: 'Noviembre 2026', rentAmount: 460000, dueDate: '2026-11-05', status: 'paid', paidDate: '2026-11-04' },
      { month: 'Octubre 2026', rentAmount: 460000, dueDate: '2026-10-05', status: 'paid', paidDate: '2026-10-05' },
      { month: 'Septiembre 2026', rentAmount: 450000, dueDate: '2026-09-05', status: 'paid', paidDate: '2026-09-03' }
    ],
    docs: [
      { name: 'Contrato de arriendo', type: 'PDF', date: '2026-09-01', icon: 'i-contract' },
      { name: 'Acta de entrega', type: 'PDF', date: '2026-09-01', icon: 'i-key' },
      { name: 'Registro de garantia', type: 'PDF', date: '2026-09-01', icon: 'i-shield' },
      { name: 'Comprobante noviembre', type: 'PDF', date: '2026-11-05', icon: 'i-pay' },
      { name: 'Comprobante octubre', type: 'PDF', date: '2026-10-05', icon: 'i-pay' },
      { name: 'Liquidacion noviembre', type: 'PDF', date: '2026-11-05', icon: 'i-doc', ownerOnly: true },
      { name: 'Liquidacion octubre', type: 'PDF', date: '2026-10-05', icon: 'i-doc', ownerOnly: true }
    ],
    activity: [
      { text: 'Pago de noviembre recibido', date: '2026-11-04', type: 'ok' },
      { text: 'Reajuste IPC aplicado: $450.000 a $460.000', date: '2026-10-15', type: 'warn' },
      { text: 'Pago de octubre recibido', date: '2026-10-05', type: 'ok' },
      { text: 'Contrato firmado por ambas partes', date: '2026-09-01', type: 'ok' },
      { text: 'Verificación de identidad aprobada', date: '2026-08-28', type: 'ok' },
      { text: 'Cuenta creada en Lofti', date: '2026-08-25', type: 'ok' }
    ]
  };

  // ─── Helpers ───
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  function icon(id, size) {
    return '<svg class="i" width="' + (size || 20) + '" height="' + (size || 20) + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function formatDate(str) {
    if (!str) return '—';
    var parts = str.split('-');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return parseInt(parts[2], 10) + ' ' + months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
  }

  function monthsBetween(a, b) {
    var da = new Date(a), db = new Date(b);
    return (db.getFullYear() - da.getFullYear()) * 12 + (db.getMonth() - da.getMonth());
  }

  function tenantTotal(p) { return p.rentAmount + LOFTI_TENANT_FEE; }
  function landlordNet(p) { return p.rentAmount - LOFTI_LANDLORD_FEE; }

  function escapeHtml(str) {
    var d = document.createElement('div');
    d.appendChild(document.createTextNode(str));
    return d.innerHTML;
  }

  function el(id) { return document.getElementById(id); }

  // ─── Demo watermark banner ───
  function renderDemoBanner() {
    if (state.mode !== 'demo') return;
    var existing = document.getElementById('dash-demo-banner');
    if (existing) return;
    var banner = document.createElement('div');
    banner.id = 'dash-demo-banner';
    banner.className = 'dash-demo-banner';
    banner.setAttribute('role', 'status');
    banner.innerHTML = icon('i-warn', 16) + ' <span>' + DEMO_BADGE + '</span>';
    var main = el('main');
    if (main) main.insertBefore(banner, main.firstChild);
  }

  // ─── Empty state builder ───
  function emptyState(iconId, title, description, action) {
    var html = '<div class="dash-empty">'
      + '<div class="dash-empty-icon">' + icon(iconId, 40) + '</div>'
      + '<h3 class="dash-empty-title">' + escapeHtml(title) + '</h3>'
      + '<p class="dash-empty-desc">' + escapeHtml(description) + '</p>';
    if (action) {
      html += '<a href="' + escapeHtml(action.href) + '" class="btn btn-brand btn-sm">'
        + escapeHtml(action.label) + '</a>';
    }
    html += '</div>';
    return html;
  }

  // ─── Error state ───
  function errorState(message) {
    return '<div class="dash-empty dash-error">'
      + '<div class="dash-empty-icon">' + icon('i-warn', 40) + '</div>'
      + '<h3 class="dash-empty-title">No se pudo cargar</h3>'
      + '<p class="dash-empty-desc">' + escapeHtml(message || 'Error de conexión con el servidor.') + '</p>'
      + '<button type="button" class="btn btn-ghost btn-sm" onclick="location.reload()">Reintentar</button>'
      + '</div>';
  }

  // ─── API layer ───
  function fetchAPI(url) {
    return fetch(url, { credentials: 'same-origin' })
      .then(function(r) {
        if (!r.ok) throw new Error(r.status + '');
        return r.json();
      });
  }

  function loadDashboardData() {
    state.mode = 'loading';
    renderLoading();

    var userP = fetchAPI('/api/auth/me').then(function(u) {
      state.user = u;
    }).catch(function() { state.user = null; });

    var propsP = isOwner
      ? fetchAPI('/api/properties?owner=me').then(function(r) {
          state.properties = r.items || r || [];
        }).catch(function() { state.properties = []; })
      : Promise.resolve();

    Promise.all([userP, propsP]).then(function() {
      var hasUser = state.user && state.user.id;
      if (!hasUser) {
        // API unavailable — check if demo was explicitly enabled
        var demoFlag; try { demoFlag = localStorage.getItem('lofti.demo.v1'); } catch(e) {}
        if (demoFlag === 'active') {
          state.mode = 'demo';
        } else {
          // No API, no demo flag: show real empty state
          state.mode = 'live';
        }
      } else {
        state.mode = 'live';
      }
      renderDashboard();
    });
  }

  // ─── Loading skeleton ───
  function skeletonRows(n) {
    var html = '';
    for (var i = 0; i < n; i++) {
      html += '<div class="skeleton-row" aria-hidden="true">'
        + '<div class="skeleton skeleton-circle"></div>'
        + '<div style="flex:1;display:flex;flex-direction:column;gap:8px">'
        + '<div class="skeleton skeleton-line" style="width:' + (60 + i * 10) + '%"></div>'
        + '<div class="skeleton skeleton-line-short"></div>'
        + '</div></div>';
    }
    return html;
  }

  function renderLoading() {
    var stats = el('dash-stats');
    if (stats) {
      stats.innerHTML = Array(4).join('<div class="dash-stat skeleton"></div>');
    }
    var panels = ['contract-card', 'payments-card', 'docs-card', 'activity-card'];
    panels.forEach(function(id) {
      var card = el(id);
      if (card) card.innerHTML = skeletonRows(3);
    });
  }

  // ─── Main render orchestrator ───
  function renderDashboard() {
    if (state.mode === 'demo') {
      renderDemoBanner();
    }
    renderGreeting();
    renderStats();
    renderQuickActions();
    updateTabsForRole();
    renderContractPanel();
    renderPaymentsPanel();
    renderDocsPanel();
    renderActivityPanel();
    if (isOwner) renderPropertiesPanel();
    setupTabs();
  }

  // ─── Greeting ───
  function renderGreeting() {
    var av = el('dash-avatar');
    var nameEl = el('dash-name');
    var roleEl = el('dash-role-label');

    if (state.mode === 'demo') {
      var u = DEMO.user;
      if (av) av.textContent = u.initials;
      if (nameEl) nameEl.textContent = 'Hola, ' + u.name.split(' ')[0];
      var paid = DEMO.payments.filter(function(p) { return p.status === 'paid'; }).length;
      var statusHint = isOwner
        ? paid + ' de ' + DEMO.payments.length + ' pagos recibidos este periodo'
        : 'Contrato vigente hasta ' + formatDate(DEMO.property.endDate);
      if (roleEl) roleEl.innerHTML = escapeHtml(u.role) + ' &mdash; ' + escapeHtml(DEMO.property.title)
        + ' &middot; <a href="perfil.html" style="color:var(--brand)">Editar perfil</a>'
        + '<br><span style="font-size:.8125rem;color:var(--muted)">' + escapeHtml(statusHint) + '</span>';
      return;
    }

    // Live mode
    var user = state.user;
    if (user && user.name) {
      var initials = user.name.split(' ').map(function(w) { return w[0]; }).join('').toUpperCase().slice(0, 2);
      if (av) av.textContent = initials;
      if (nameEl) nameEl.textContent = 'Hola, ' + user.name.split(' ')[0];
      var roleLabel = isOwner ? 'Propietario' : 'Inquilino';
      if (roleEl) roleEl.innerHTML = escapeHtml(roleLabel)
        + ' &middot; <a href="perfil.html" style="color:var(--brand)">Editar perfil</a>';
    } else {
      if (av) av.textContent = '—';
      if (nameEl) nameEl.textContent = 'Mi arriendo';
      var label = isOwner ? 'Propietario' : 'Inquilino';
      if (roleEl) roleEl.innerHTML = escapeHtml(label)
        + ' &middot; <a href="perfil.html" style="color:var(--brand)">Completar perfil</a>';
    }
  }

  // ─── Stats ───
  function renderStats() {
    var grid = el('dash-stats');
    if (!grid) return;

    if (state.mode === 'demo') {
      renderDemoStats(grid);
      return;
    }

    // Live: stats based on actual state
    var hasContracts = state.contracts.length > 0;
    var stats;

    if (isOwner) {
      var propCount = state.properties.length;
      if (hasContracts) {
        stats = [
          { label: 'Propiedades', value: propCount + '', icon: 'i-house', cls: '' },
          { label: 'Contratos activos', value: state.contracts.length + '', icon: 'i-contract', cls: 'stat-ok' },
          { label: 'Ingresos mensuales', value: '—', icon: 'i-pay', cls: '' },
          { label: 'Estado', value: 'Activo', icon: 'i-shield', cls: 'stat-ok' }
        ];
      } else {
        stats = [
          { label: 'Propiedades', value: propCount + '', icon: 'i-house', cls: '' },
          { label: 'Publicadas', value: state.properties.filter(function(p) { return p.available; }).length + '', icon: 'i-ok', cls: propCount > 0 ? 'stat-ok' : '' },
          { label: 'Postulaciones', value: '0', icon: 'i-doc', cls: '' },
          { label: 'Visitas', value: '0', icon: 'i-clock', cls: '' }
        ];
      }
    } else {
      if (hasContracts) {
        stats = [
          { label: 'Próximo pago', value: '—', icon: 'i-pay', cls: 'stat-warn' },
          { label: 'Vence', value: '—', icon: 'i-clock', cls: '' },
          { label: 'Contrato', value: 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
          { label: 'Documentos', value: '0', icon: 'i-doc', cls: '' }
        ];
      } else {
        stats = [
          { label: 'Postulaciones', value: '0', icon: 'i-doc', cls: '' },
          { label: 'Visitas', value: '0', icon: 'i-clock', cls: '' },
          { label: 'Guardados', value: '0', icon: 'i-heart', cls: '' },
          { label: 'Perfil', value: state.user ? 'Creado' : 'Pendiente', icon: 'i-shield', cls: state.user ? 'stat-ok' : 'stat-warn' }
        ];
      }
    }

    grid.innerHTML = stats.map(function(s) {
      return '<div class="dash-stat ' + s.cls + '">'
        + '<div class="ico">' + icon(s.icon) + '</div>'
        + '<div><span class="dash-stat-value">' + s.value + '</span>'
        + '<span class="dash-stat-label">' + s.label + '</span></div>'
        + '</div>';
    }).join('');
  }

  function dueDateCls(dueDate) {
    if (!dueDate) return '';
    var now = new Date(); now.setHours(0,0,0,0);
    var due = new Date(dueDate + 'T00:00:00');
    var diff = (due - now) / 86400000;
    if (diff < 0) return 'stat-danger';
    if (diff <= 5) return 'stat-warn';
    return '';
  }

  function progressBar(paid, total) {
    var pct = total > 0 ? Math.round((paid / total) * 100) : 0;
    return '<div class="dash-progress"><div class="dash-progress-fill" style="width:' + pct + '%"></div></div>';
  }

  function statusDot(color) {
    return '<span class="status-dot" style="background:var(--' + color + ')"></span>';
  }

  function renderDemoStats(grid) {
    var pending = DEMO.payments.filter(function(p) { return p.status === 'pending'; });
    var paid = DEMO.payments.filter(function(p) { return p.status === 'paid'; }).length;
    var nextPay = pending[0];
    var dueCls = nextPay ? dueDateCls(nextPay.dueDate) : '';
    var stats = isOwner ? [
      { label: 'Renta mensual', value: fmt(DEMO.property.rent), icon: 'i-house', cls: '' },
      { label: 'Próximo cobro', value: nextPay ? nextPay.dueDate.slice(5) : '—', icon: 'i-clock', cls: dueCls },
      { label: 'Estado contrato', value: statusDot('success') + 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
      { label: 'Pagos recibidos', value: paid + '/' + DEMO.payments.length, icon: 'i-pay', cls: 'stat-ok', extra: progressBar(paid, DEMO.payments.length) }
    ] : [
      { label: 'Próximo pago', value: nextPay ? fmt(tenantTotal(nextPay)) : '—', icon: 'i-pay', cls: dueCls || 'stat-warn' },
      { label: 'Vence', value: nextPay ? nextPay.dueDate.slice(5) : '—', icon: 'i-clock', cls: dueCls },
      { label: 'Contrato', value: statusDot('success') + 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
      { label: 'Documentos', value: DEMO.docs.length, icon: 'i-doc', cls: '' }
    ];

    grid.innerHTML = stats.map(function(s) {
      return '<div class="dash-stat ' + s.cls + '">'
        + '<div class="ico">' + icon(s.icon) + '</div>'
        + '<div><span class="dash-stat-value">' + s.value + '</span>'
        + '<span class="dash-stat-label">' + s.label + '</span>'
        + (s.extra || '') + '</div>'
        + '</div>';
    }).join('');
  }

  // ─── Quick actions ───
  function renderQuickActions() {
    var grid = el('dash-quick');
    if (!grid) return;

    var links;
    if (isOwner) {
      links = [
        { href: 'publicar.html', label: 'Publicar propiedad', ic: 'i-house' },
        { href: 'mensajes.html', label: 'Chat', ic: 'i-doc' },
        { href: 'negociacion.html', label: 'Negociaciones', ic: 'i-contract' },
        { href: 'notificaciones.html', label: 'Notificaciones', ic: 'i-bell' },
        { href: 'historial-pagos.html', label: 'Historial pagos', ic: 'i-pay' },
        { href: 'reviews.html', label: 'Valoraciones', ic: 'i-ok' },
        { href: 'reportar.html', label: 'Reportar problema', ic: 'i-warn' }
      ];
    } else {
      links = [
        { href: 'vivienda.html', label: 'Explorar viviendas', ic: 'i-house' },
        { href: 'mensajes.html', label: 'Chat', ic: 'i-doc' },
        { href: 'companeros.html', label: 'Buscar compañero', ic: 'i-heart' },
        { href: 'negociacion.html', label: 'Negociaciones', ic: 'i-contract' },
        { href: 'notificaciones.html', label: 'Notificaciones', ic: 'i-bell' },
        { href: 'guardados.html', label: 'Guardados', ic: 'i-heart' },
        { href: 'reportar.html', label: 'Reportar problema', ic: 'i-warn' }
      ];
    }

    grid.innerHTML = links.map(function(l) {
      return '<a href="' + l.href + '" class="dash-quick-link">'
        + '<div class="ico">' + icon(l.ic) + '</div>'
        + '<span>' + escapeHtml(l.label) + '</span></a>';
    }).join('');
  }

  // ─── Tab management ───
  function updateTabsForRole() {
    var tablist = document.querySelector('.dash-tabs');
    if (!tablist) return;

    var hasContracts = state.mode === 'demo' || state.contracts.length > 0;

    function tabBtn(name, label, active) {
      return '<button role="tab" class="dash-tab' + (active ? ' active' : '') + '" id="tab-' + name + '" aria-selected="' + (active ? 'true' : 'false') + '" aria-controls="panel-' + name + '" data-tab="' + name + '">' + label + '</button>';
    }

    if (isOwner) {
      tablist.innerHTML = tabBtn('propiedades', 'Mis propiedades', true)
        + tabBtn('contrato', 'Contratos', false)
        + tabBtn('pagos', 'Pagos', false)
        + tabBtn('actividad', 'Actividad', false);
    } else {
      if (hasContracts) {
        tablist.innerHTML = tabBtn('contrato', 'Contrato', true)
          + tabBtn('pagos', 'Pagos', false)
          + tabBtn('documentos', 'Documentos', false)
          + tabBtn('actividad', 'Actividad', false);
      } else {
        tablist.innerHTML = tabBtn('busqueda', 'Mi búsqueda', true)
          + tabBtn('postulaciones', 'Postulaciones', false)
          + tabBtn('actividad', 'Actividad', false);
      }
    }

    document.querySelectorAll('.dash-panel[role="tabpanel"]').forEach(function(p) {
      var name = p.id.replace('panel-', '');
      p.setAttribute('aria-labelledby', 'tab-' + name);
    });
  }

  // ─── Contract panel ───
  function renderContractPanel() {
    var card = el('contract-card');
    if (!card) return;

    if (state.mode === 'demo') {
      renderDemoContract(card);
      return;
    }

    // Live mode — no contract model yet
    if (isOwner) {
      card.innerHTML = emptyState('i-contract', 'Sin contratos activos',
        'Cuando un arrendatario acepte tu propiedad, aquí verás el contrato.',
        { href: 'publicar.html', label: 'Publicar propiedad' });
    } else {
      card.innerHTML = emptyState('i-contract', 'Sin contrato activo',
        'Explora viviendas y postula para comenzar tu arriendo.',
        { href: 'vivienda.html', label: 'Explorar viviendas' });
    }
  }

  function renderDemoContract(card) {
    var p = DEMO.property;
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
    return '<div class="row"><span>' + escapeHtml(label) + '</span><strong>' + escapeHtml(value) + '</strong></div>';
  }

  // ─── Payments panel ───
  function renderPaymentsPanel() {
    var card = el('payments-card');
    if (!card) return;

    if (state.mode === 'demo') {
      renderDemoPayments(card);
      return;
    }

    card.innerHTML = emptyState('i-pay', 'Sin pagos registrados',
      isOwner
        ? 'Los pagos de tus arrendatarios aparecerán aquí cuando haya contratos activos.'
        : 'Tu historial de pagos aparecerá aquí cuando tengas un contrato activo.',
      isOwner
        ? null
        : { href: 'vivienda.html', label: 'Explorar viviendas' });
  }

  function renderDemoPayments(card) {
    var html = '<div class="card-h"><h2 class="h3">Historial de pagos</h2></div>';

    DEMO.payments.forEach(function(p) {
      var total = tenantTotal(p);
      var statusHtml = p.status === 'paid'
        ? '<span class="state ok">' + icon('i-ok', 14) + ' Pagado</span>'
        : '<span class="state warn">' + icon('i-warn', 14) + ' Pendiente</span>';

      html += '<div class="dash-pay-row">'
        + '<div class="ico">' + icon('i-pay') + '</div>'
        + '<div class="dash-pay-info">'
        + '<strong>' + escapeHtml(p.month) + '</strong>'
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
      var pending = DEMO.payments.filter(function(p) { return p.status === 'pending'; });
      if (pending.length) {
        html += '<div style="margin-top:16px">'
          + '<button type="button" class="btn btn-brand" id="dash-pay-btn">Pagar ' + escapeHtml(pending[0].month) + ' — ' + fmt(tenantTotal(pending[0])) + '</button>'
          + '<p class="muted" style="margin:8px 0 0;font-size:.8125rem">Integración con Venti pendiente de configuración. Botón ilustrativo.</p>'
          + '</div>';
      }
    }

    card.innerHTML = html;

    var payBtn = el('dash-pay-btn');
    if (payBtn) {
      payBtn.addEventListener('click', function() {
        if (typeof loftiToast === 'function') loftiToast('Integración con Venti pendiente de configuración.');
      });
    }
  }

  // ─── Docs panel ───
  function renderDocsPanel() {
    var card = el('docs-card');
    if (!card) return;

    if (state.mode === 'demo') {
      renderDemoDocs(card);
      return;
    }

    card.innerHTML = emptyState('i-doc', 'Sin documentos',
      'Tus documentos contractuales aparecerán aquí cuando tengas un contrato activo.',
      null);
  }

  function renderDemoDocs(card) {
    var visible = DEMO.docs.filter(function(d) { return !d.ownerOnly || isOwner; });
    var counts = {};
    visible.forEach(function(d) {
      var cat = d.icon === 'i-contract' ? 'Contratos' : d.icon === 'i-pay' ? 'Comprobantes' : d.icon === 'i-doc' ? 'Liquidaciones' : 'Otros';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    var summary = Object.keys(counts).map(function(k) { return counts[k] + ' ' + k.toLowerCase(); }).join(' · ');

    var html = '<div class="card-h"><h2 class="h3">Documentos</h2><span class="muted" style="font-size:.8125rem">' + visible.length + ' archivos — ' + summary + '</span></div>';

    visible.forEach(function(d) {
      html += '<div class="dash-doc-row">'
        + '<div class="ico">' + icon(d.icon) + '</div>'
        + '<div class="dash-doc-info">'
        + '<strong>' + escapeHtml(d.name) + '</strong>'
        + '<span class="muted">' + escapeHtml(d.type) + ' — ' + formatDate(d.date) + '</span>'
        + '</div>'
        + '<button type="button" class="btn btn-ghost btn-sm dash-doc-dl" data-doc="' + escapeHtml(d.name) + '">Descargar</button>'
        + '</div>';
    });

    card.innerHTML = html;

    card.querySelectorAll('.dash-doc-dl').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var docName = this.dataset.doc;
        if (docName === 'Contrato de arriendo') downloadContractPDF();
        else if (docName === 'Acta de entrega') downloadActaEntrega();
        else if (docName === 'Registro de garantia') downloadComprobanteGarantia();
        else if (docName === 'Comprobante noviembre') downloadBoleta('Noviembre 2026', 460000, '2026-11-04', '2026-1104-002');
        else if (docName === 'Comprobante octubre') downloadBoleta('Octubre 2026', 460000, '2026-10-05', '2026-1005-001');
        else if (docName === 'Liquidacion noviembre') downloadLiquidacion('Noviembre 2026', 460000, '2026-11-05', '2026-1105-LIQ-001');
        else if (docName === 'Liquidacion octubre') downloadLiquidacion('Octubre 2026', 460000, '2026-10-05', '2026-1005-LIQ-001');
      });
    });
  }

  // ─── Activity panel ───
  function renderActivityPanel() {
    var card = el('activity-card');
    if (!card) return;

    if (state.mode === 'demo') {
      renderDemoActivity(card);
      return;
    }

    card.innerHTML = emptyState('i-clock', 'Sin actividad reciente',
      'Tu actividad en Lofti aparecerá aquí a medida que uses la plataforma.',
      null);
  }

  function renderDemoActivity(card) {
    var html = '<div class="card-h"><h2 class="h3">Actividad reciente</h2></div>'
      + '<div class="dash-timeline">';

    DEMO.activity.forEach(function(a) {
      var dotCls = a.type === 'ok' ? 'dash-dot-ok' : (a.type === 'warn' ? 'dash-dot-warn' : '');
      html += '<div class="dash-tl-item">'
        + '<div class="dash-dot ' + dotCls + '"></div>'
        + '<div class="dash-tl-content">'
        + '<span>' + escapeHtml(a.text) + '</span>'
        + '<span class="muted" style="font-size:.8125rem">' + formatDate(a.date) + '</span>'
        + '</div></div>';
    });

    html += '</div>';
    card.innerHTML = html;
  }

  // ─── Owner: Mis propiedades panel (§65) ───
  function renderPropertiesPanel() {
    var panelsContainer = document.querySelector('.dash-panels');
    if (!panelsContainer) return;

    // Create panel if not exists
    var panel = el('panel-propiedades');
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'dash-panel';
      panel.id = 'panel-propiedades';
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', 'tab-propiedades');
      panel.innerHTML = '<div class="card" id="properties-card"></div>';
      panelsContainer.insertBefore(panel, panelsContainer.firstChild);
    }

    var card = el('properties-card');
    if (!card) return;

    if (state.mode === 'demo') {
      // Demo: show the demo property
      var p = DEMO.property;
      card.innerHTML = '<div class="card-h"><h2 class="h3">Mis propiedades</h2>'
        + '<a href="publicar.html" class="btn btn-brand btn-sm">Publicar nueva</a></div>'
        + '<div class="dash-prop-list">'
        + '<div class="dash-prop-item">'
        + '<div class="ico">' + icon('i-house') + '</div>'
        + '<div class="dash-prop-info">'
        + '<strong>' + escapeHtml(p.title) + '</strong>'
        + '<span class="muted">' + escapeHtml(p.comuna) + ' — ' + fmt(p.rent) + '/mes</span>'
        + '</div>'
        + '<span class="state ok">' + icon('i-ok', 14) + ' Arrendada</span>'
        + '</div></div>';
      return;
    }

    // Live: show actual properties
    if (state.properties.length === 0) {
      card.innerHTML = emptyState('i-house', 'Sin propiedades publicadas',
        'Publica tu primera propiedad para comenzar a recibir postulaciones.',
        { href: 'publicar.html', label: 'Publicar propiedad' });
      return;
    }

    var html = '<div class="card-h"><h2 class="h3">Mis propiedades</h2>'
      + '<a href="publicar.html" class="btn btn-brand btn-sm">Publicar nueva</a></div>'
      + '<div class="dash-prop-list">';

    state.properties.forEach(function(p) {
      var statusMap = {
        active: { label: 'Publicada', cls: 'ok', ic: 'i-ok' },
        paused: { label: 'Pausada', cls: 'warn', ic: 'i-clock' },
        rented: { label: 'Arrendada', cls: 'ok', ic: 'i-ok' },
        draft: { label: 'Borrador', cls: '', ic: 'i-doc' }
      };
      var st = statusMap[p.status] || statusMap.active;

      html += '<div class="dash-prop-item">'
        + '<div class="ico">' + icon('i-house') + '</div>'
        + '<div class="dash-prop-info">'
        + '<strong>' + escapeHtml(p.title) + '</strong>'
        + '<span class="muted">' + escapeHtml(p.comuna) + ' — ' + fmt(p.price) + '/mes</span>'
        + '</div>'
        + '<span class="state ' + st.cls + '">' + icon(st.ic, 14) + ' ' + escapeHtml(st.label) + '</span>'
        + '</div>';
    });

    html += '</div>';
    card.innerHTML = html;
  }

  // ─── Tenant: Search/applications panels (§59-§60) ───
  function renderSearchPanel() {
    var panel = el('panel-busqueda');
    if (!panel) return;
    var card = panel.querySelector('.card') || panel;

    card.innerHTML = '<div class="card-h"><h2 class="h3">Mi búsqueda</h2></div>'
      + emptyState('i-house', 'Encuentra tu próximo hogar',
        'Explora viviendas disponibles, guarda tus favoritas y postula cuando estés listo.',
        { href: 'vivienda.html', label: 'Explorar viviendas' })
      + '<div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">'
      + '<a href="companeros.html" class="btn btn-ghost btn-sm">Buscar compañero</a>'
      + '<a href="perfil.html" class="btn btn-ghost btn-sm">Completar perfil</a>'
      + '</div>';
  }

  function renderApplicationsPanel() {
    var panel = el('panel-postulaciones');
    if (!panel) return;
    var card = panel.querySelector('.card') || panel;

    card.innerHTML = emptyState('i-doc', 'Sin postulaciones',
      'Cuando postules a una vivienda, verás el estado de tu postulación aquí.',
      { href: 'vivienda.html', label: 'Explorar viviendas' });
  }

  // ─── Tab setup ───
  function setupTabs() {
    var tabs = Array.from(document.querySelectorAll('.dash-tab'));
    var panelsContainer = document.querySelector('.dash-panels');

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
      var target = el('panel-' + tab.dataset.tab);
      if (target) target.hidden = false;
    }

    // Create extra panels for tenant without contract before visibility setup
    if (!isOwner && state.mode !== 'demo' && state.contracts.length === 0) {
      ensurePanel('busqueda');
      ensurePanel('postulaciones');
      renderSearchPanel();
      renderApplicationsPanel();
    }

    // Ensure correct panel visibility: first tab's panel visible
    var allPanels = document.querySelectorAll('.dash-panel');
    allPanels.forEach(function(p) { p.hidden = true; });
    if (tabs[0]) {
      var firstPanel = el('panel-' + tabs[0].dataset.tab);
      if (firstPanel) firstPanel.hidden = false;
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

  function ensurePanel(name) {
    if (el('panel-' + name)) return;
    var panelsContainer = document.querySelector('.dash-panels');
    if (!panelsContainer) return;
    var panel = document.createElement('div');
    panel.className = 'dash-panel';
    panel.id = 'panel-' + name;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', 'tab-' + name);
    panel.hidden = true;
    panel.innerHTML = '<div class="card"></div>';
    panelsContainer.appendChild(panel);
  }

  // ─── Demo document generators (preserved from original) ───
  function contractHTML() {
    var p = DEMO.property;
    var docs = window.loftiDocs;
    if (docs) {
      return '<div class="doc-page">' + docs.contractHTML({
        property: p.address + ', ' + p.comuna,
        rent: p.rent, durationMonths: 12,
        startDate: p.startDate, depositMonths: 1,
        commonExpenses: 'Inquilino', pets: 'No permitidas', version: 1,
        ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9', ownerSigned: true,
        tenantName: 'Martin Soto Vergara', tenantRut: '98.765.432-1', tenantSigned: true
      }, true) + '</div>';
    }
    return '<p>Documento no disponible.</p>';
  }

  function showFullContract() {
    var docs = window.loftiDocs;
    if (docs) {
      docs.openViewer('Contrato de Arriendo', 1, docs.contractHTML(demoContractData(), true));
    }
  }

  function downloadContractPDF() {
    var docs = window.loftiDocs;
    if (docs) {
      docs.openViewer('Contrato de Arriendo', 1, docs.contractHTML(demoContractData(), true));
    }
  }

  function demoContractData() {
    var p = DEMO.property;
    return {
      property: p.address + ', ' + p.comuna, rent: p.rent,
      durationMonths: 12, startDate: p.startDate, depositMonths: 1,
      commonExpenses: 'Inquilino', pets: 'No permitidas', version: 1,
      ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9', ownerSigned: true,
      tenantName: 'Martin Soto Vergara', tenantRut: '98.765.432-1', tenantSigned: true
    };
  }

  function downloadActaEntrega() {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    docs.openViewer('Acta de Entrega', 1, docs.deliveryActHTML({
      date: p.startDate, address: p.address, comuna: p.comuna,
      ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9', ownerSigned: true,
      tenantName: 'Martin Soto Vergara', tenantRut: '98.765.432-1', tenantSigned: true,
      items: [
        { name: 'Electricidad', status: 'bueno', statusLabel: 'Bueno', notes: 'Funcionando correctamente' },
        { name: 'Agua caliente', status: 'bueno', statusLabel: 'Bueno', notes: 'Funcionando correctamente' },
        { name: 'Gas', status: 'bueno', statusLabel: 'Bueno', notes: 'Funcionando correctamente' },
        { name: 'Cerraduras', status: 'bueno', statusLabel: 'Bueno', notes: '2 juegos de llaves entregados' },
        { name: 'Ventanas', status: 'bueno', statusLabel: 'Bueno', notes: 'Cierres funcionando' }
      ],
      meters: [
        { service: 'Electricidad', reading: '12.450 kWh' },
        { service: 'Agua', reading: '345 m³' },
        { service: 'Gas', reading: '890 m³' }
      ],
      observations: 'Ambas partes declaran conformidad con el estado del inmueble.'
    }, true));
  }

  function downloadComprobanteGarantia() {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    docs.openViewer('Registro de Garantia', 1, docs.guaranteeRegistryHTML({
      folio: '2026-0901-001', date: p.startDate,
      amount: p.rent, months: 1, paymentMethod: 'Transferencia bancaria',
      property: p.title, address: p.address + ', ' + p.comuna,
      ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9',
      tenantName: 'Martin Soto Vergara', tenantRut: '98.765.432-1'
    }, true));
  }

  function downloadBoleta(month, rentAmount, paidDate, folio) {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML({
      folio: folio, period: month,
      property: p.title, address: p.address + ', ' + p.comuna,
      tenantName: 'Martin Soto Vergara',
      rent: rentAmount, loftiFee: LOFTI_TENANT_FEE,
      paidDate: paidDate, ownerName: 'Carolina Munoz Sepulveda',
      status: 'Pagado'
    }, true));
  }

  function downloadLiquidacion(month, rentAmount, date, folio) {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    var ventiFee = Math.round(rentAmount * 0.013 * 1.19);
    docs.openViewer('Liquidacion Propietario', 1, docs.landlordSettlementHTML({
      folio: folio, period: month, property: p.title,
      ownerName: 'Carolina Munoz Sepulveda', ownerRut: '12.345.678-9',
      rent: rentAmount, loftiFeeOwner: LOFTI_LANDLORD_FEE,
      ventiFee: ventiFee, date: date
    }, true));
  }

  // ─── Init ───
  loadDashboardData();
})();
