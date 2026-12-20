(function() {
  'use strict';

  // ─── Constants ───
  /* Las dos tarifas salen de js/pricing.js: un escenario de cobro distinto no
     puede dejar el panel con las cifras del anterior. */
  var LOFTI_TENANT_FEE = window.LOFTI_TARIFAS.vigente().tenantFeeClp;
  var LOFTI_LANDLORD_FEE = window.LOFTI_TARIFAS.vigente().landlordFeeClp;
  var DEMO_WATERMARK = 'DOCUMENTO DE DEMOSTRACIÓN — SIN VALIDEZ CONTRACTUAL NI TRIBUTARIA';
  var DEMO_BADGE = 'DEMOSTRACIÓN — Datos ficticios';

  // ─── Rol y modo: desde la sesión, no desde una bandera suelta ───
  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var role = (SESSION && SESSION.role()) || 'inquilino';
  var isOwner = role === 'propietario';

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

  // ─── Datos demo: derivados del servicio demo, nunca duplicados aquí ───
  // Campos inequívocos: rentClp es la renta contractual, nunca el total pagado.
  var DEMO = { user: null, property: null, payments: [], docs: [], activity: [], contract: null };

  var MONTH_NAMES = ['enero','febrero','marzo','abril','mayo','junio',
                     'julio','agosto','septiembre','octubre','noviembre','diciembre'];

  function periodLabel(period) {
    var parts = String(period).split('-');
    var name = MONTH_NAMES[parseInt(parts[1], 10) - 1] || '';
    return name.charAt(0).toUpperCase() + name.slice(1) + ' ' + parts[0];
  }

  /* Cuál de los arriendos vigentes mira el panel. Null = el primero. */
  var contratoElegido = null;

  function arriendosVigentes() {
    return SERVICE.activeContracts ? SERVICE.activeContracts() : [];
  }

  function buildDemo() {
    var me = SERVICE.me();
    /* Antes era activeContract(), que devuelve el primero: un propietario con
       dos pisos arrendados veía uno y del otro nada. Con más de uno, el panel
       pinta un selector y esto respeta su elección. */
    var vigentes = arriendosVigentes();
    var contract = null;
    for (var i = 0; i < vigentes.length; i++) {
      if (vigentes[i].id === contratoElegido) { contract = vigentes[i]; break; }
    }
    if (!contract) { contract = vigentes[0] || null; contratoElegido = contract ? contract.id : null; }
    var prop = contract ? SERVICE.property(contract.propertyId) : null;
    var pays = contract ? SERVICE.paymentsOf(contract.id).slice().reverse() : [];

    DEMO.contract = contract;
    DEMO.user = {
      name: me ? me.name : 'Tu cuenta',
      initials: me ? me.initials : 'TU',
      role: isOwner ? 'Propietario' : 'Inquilino'
    };
    DEMO.property = prop ? {
      title: prop.titulo,
      address: prop.sector || prop.comuna,
      comuna: prop.comuna,
      rent: contract.rentClp,
      startDate: contract.startDate,
      endDate: contract.endDate,
      status: contract.status
    } : null;
    DEMO.payments = pays.map(function(p) {
      return {
        id: p.id,
        month: periodLabel(p.period),
        rentClp: p.rentClp,
        dueDate: p.dueDate,
        status: p.status === 'approved' ? 'paid' : (p.status === 'payment_rejected' ? 'rejected' : 'pending'),
        paidDate: p.paidAt,
        receiptId: p.receiptId,
        method: p.method
      };
    });

    DEMO.docs = [];
    if (contract) {
      DEMO.docs.push({ name: 'Contrato de arriendo', type: 'PDF', date: contract.startDate, icon: 'i-contract', kind: 'contract' });
      DEMO.docs.push({ name: 'Acta de entrega', type: 'PDF', date: contract.startDate, icon: 'i-key', kind: 'handover' });
      DEMO.docs.push({ name: 'Registro de garantía', type: 'PDF', date: contract.startDate, icon: 'i-shield', kind: 'deposit' });
      DEMO.payments.filter(function(p) { return p.status === 'paid'; }).slice(0, 2).forEach(function(p) {
        DEMO.docs.push({ name: 'Comprobante ' + p.month.toLowerCase(), type: 'PDF', date: p.paidDate,
                         icon: 'i-pay', kind: 'receipt', payment: p });
        DEMO.docs.push({ name: 'Liquidación ' + p.month.toLowerCase(), type: 'PDF', date: p.paidDate,
                         icon: 'i-doc', kind: 'settlement', ownerOnly: true, payment: p });
      });
    }

    DEMO.activity = SERVICE.myNotifications().slice(0, 8).map(function(n) {
      var d = new Date(n.at);
      var m = d.getMonth() + 1, day = d.getDate();
      return {
        text: n.title,
        date: d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day,
        type: n.kind === 'payment' ? 'ok' : 'info'
      };
    });
  }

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

  // El total del inquilino se calcula sobre la renta contractual, una sola vez.
  function tenantTotal(p) { return SERVICE.quote(p.rentClp, p.method || 'debit').tenantTotalClp; }
  function landlordNet(p) { return SERVICE.quote(p.rentClp, p.method || 'debit').ownerNetClp; }

  function escapeHtml(str) {
    var d = document.createElement('div');
    d.appendChild(document.createTextNode(str));
    return d.innerHTML;
  }

  function el(id) { return document.getElementById(id); }

  function ownerName() {
    var c = DEMO.contract;
    var u = c ? SERVICE.user(c.ownerId) : null;
    return u ? u.name : '—';
  }

  /* El RUT sale del usuario cuando lo tiene. El inquilino de la
     demostración es inventado y no tiene, así que sigue diciendo que no
     aplica, que es la verdad. */
  function ownerRut() {
    var c = DEMO.contract;
    var u = c ? SERVICE.user(c.ownerId) : null;
    return (u && u.rut) || 'No aplica (demostración)';
  }

  function tenantName() {
    var c = DEMO.contract;
    var u = c ? SERVICE.user(c.tenantId) : null;
    return u ? u.name : '—';
  }

  /* La franja «DEMOSTRACIÓN — Datos ficticios» bajo la barra se quitó por
     decisión de la dueña del proyecto: ocupaba el primer renglón de cada
     pantalla del panel. Las marcas DENTRO de los documentos, comprobantes y
     pagos simulados se mantienen: esas sí dicen que un papel no vale, y no
     son decoración. La clave DEMO y el aislamiento de la demostración no
     cambian. */
  function renderDemoBanner() {
    var existing = document.getElementById('dash-demo-banner');
    if (existing) existing.remove();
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

    /* En modo demostración no se consulta el backend real: ni autenticación,
       ni escrituras, ni respaldo ante error. §11.3 */
    if (SESSION && SESSION.isDemo()) {
      buildDemo();
      /* Cuenta nueva: hay demostración, pero el usuario aún no tiene actividad.
         Cae en los estados vacíos, que explican cómo empezar. §27 y §28 */
      state.mode = DEMO.contract || (isOwner && SERVICE.myProperties().length) ? 'demo' : 'demo-blank';
      renderDashboard();
      return;
    }

    var userP = fetchAPI('/api/auth/me').then(function(u) {
      state.user = u;
    }).catch(function() { state.user = null; });

    var propsP = isOwner
      ? fetchAPI('/api/properties?owner=me').then(function(r) {
          state.properties = r.items || r || [];
        }).catch(function() { state.properties = []; })
      : Promise.resolve();

    Promise.all([userP, propsP]).then(function() {
      /* Modo real: un fallo de la API nunca activa datos ficticios. */
      state.mode = 'live';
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
    renderDemoBanner();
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

    if (state.mode === 'demo-blank') {
      var nu = DEMO.user;
      if (av) av.textContent = nu.initials;
      if (nameEl) nameEl.textContent = isOwner ? 'Publica tu primera propiedad' : 'Empieza a buscar vivienda';
      if (roleEl) roleEl.innerHTML = escapeHtml(nu.role)
        + ' <span class="dash-sep">·</span> <a class="dash-perfil" href="perfil">Completar perfil</a>'
        + '<br><span style="font-size:.8125rem;color:var(--muted)">'
        + (isOwner
            ? 'Agrega la información y las fotografías de tu vivienda para comenzar a recibir consultas.'
            : 'Guarda las propiedades que te interesen y escribe a los propietarios desde aquí.')
        + '</span>';
      return;
    }

    if (state.mode === 'demo') {
      var u = DEMO.user;
      if (av) av.textContent = u.initials;
      /* «Hola, Martín» con el nombre subrayado en el color del rol: el mismo
         trazo de los titulares aprobados. Si no hay nombre, el saludo cede el
         sitio al contexto y no queda un «Hola, » suelto. */
      var nombre = (u.name || '').split(' ')[0];
      if (nameEl) {
        nameEl.innerHTML = nombre
          ? 'Hola, <span class="dash-nombre dash-nombre--' + (isOwner ? 'propietario' : 'inquilino') + '">'
            + escapeHtml(nombre) + '</span>'
          : (isOwner ? 'Mis propiedades' : 'Mi hogar');
      }
      /* El contexto: dónde vive, o cuántas propiedades administra. */
      var nProps = (SERVICE.myProperties ? SERVICE.myProperties() : []).length;
      var contexto = isOwner
        ? 'Mis propiedades · ' + nProps
        : (DEMO.property ? 'Mi hogar · ' + (DEMO.property.comuna || DEMO.property.address || DEMO.property.title)
                         : 'Todavía sin arriendo vigente');
      if (roleEl) roleEl.innerHTML = escapeHtml(contexto)
        + ' <span class="dash-sep">·</span> <a class="dash-perfil" href="perfil">Editar perfil</a>';
      return;
    }

    // Live mode
    var user = state.user;
    if (user && user.name) {
      var initials = user.name.split(' ').map(function(w) { return w[0]; }).join('').toUpperCase().slice(0, 2);
      if (av) av.textContent = initials;
      if (nameEl) nameEl.textContent = user.name.split(' ')[0];
      if (nameEl) nameEl.innerHTML = 'Hola, <span class="dash-nombre dash-nombre--'
        + (isOwner ? 'propietario' : 'inquilino') + '">'
        + escapeHtml(user.name.split(' ')[0]) + '</span>';
      var roleLabel = isOwner ? 'Mis propiedades' : 'Mi hogar';
      if (roleEl) roleEl.innerHTML = escapeHtml(roleLabel)
        + ' <span class="dash-sep">·</span> <a class="dash-perfil" href="perfil">Editar perfil</a>';
    } else {
      if (av) av.textContent = '—';
      if (nameEl) nameEl.textContent = isOwner ? 'Mis propiedades' : 'Mi hogar';
      var label = isOwner ? 'Propietario' : 'Inquilino';
      if (roleEl) roleEl.innerHTML = escapeHtml(label)
        + ' <span class="dash-sep">·</span> <a class="dash-perfil" href="perfil">Completar perfil</a>';
    }
  }

  /* El título de la pestaña también cambia: el propietario no tiene arriendo. */
  if (isOwner) document.title = 'Mis propiedades | Lofti';

  // ─── Stats ───
  /* Con un solo arriendo no hay nada que elegir y el selector no se pinta. */
  function renderSelectorArriendo(grid) {
    var previo = document.getElementById('dash-contrato-sel-wrap');
    if (previo) previo.remove();
    var vigentes = arriendosVigentes();
    if (vigentes.length < 2) return;

    var wrap = document.createElement('div');
    wrap.id = 'dash-contrato-sel-wrap';
    wrap.className = 'dash-contrato-sel';
    var opciones = vigentes.map(function (c) {
      var pr = SERVICE.property(c.propertyId);
      var titulo = pr && pr.titulo ? pr.titulo : 'Arriendo ' + c.id;
      return '<option value="' + escapeHtml(c.id) + '"'
        + (c.id === contratoElegido ? ' selected' : '') + '>' + escapeHtml(titulo) + '</option>';
    }).join('');
    wrap.innerHTML = '<label for="dash-contrato-sel">Arriendo que estás viendo</label>'
      + '<select id="dash-contrato-sel">' + opciones + '</select>';
    grid.parentNode.insertBefore(wrap, grid);

    document.getElementById('dash-contrato-sel').addEventListener('change', function () {
      contratoElegido = this.value;
      buildDemo();
      renderDashboard();
      var nuevo = document.getElementById('dash-contrato-sel');
      if (nuevo) nuevo.focus();
    });
  }

  /* ── El bloque principal ──────────────────────────────────────────────
     Antes eran cuatro cifras sueltas en fila: el importe arriba, la fecha al
     lado, el botón de pagar cinco secciones más abajo y el desglose en
     ninguna parte. Ahora el dinero del mes es una sola tarjeta del color del
     rol, con su fecha, su desglose y su acción pegados, y al lado va lo que
     se consulta: el arriendo o las propiedades. */

  function fila(href, titulo, detalle, enlace) {
    return '<a class="dash-fila" href="' + href + '">'
      + '<span class="dash-fila-txt">'
      + '<span class="dash-fila-t">' + escapeHtml(titulo) + '</span>'
      + '<span class="dash-fila-d">' + escapeHtml(detalle) + '</span>'
      + '</span>'
      + '<span class="dash-fila-a">' + escapeHtml(enlace || 'Ver')
      + ' <svg class="i" width="16" height="16" aria-hidden="true"><use href="#i-arrow"/></svg></span>'
      + '</a>';
  }

  /* Un estado por cada situación real del cobro, con su texto y su acción.
     «Pagar arriendo» solo aparece cuando queda algo por pagar y no hay un
     envío en curso: nada de pagar dos veces el mismo mes. */
  function estadoDelPago(nextPay) {
    if (!DEMO.contract) {
      return { tono: 'neutro', titulo: 'Sin arriendo vigente', monto: null,
               nota: 'Cuando firmes un contrato, aquí verás el próximo pago.',
               accion: { href: 'vivienda', texto: 'Buscar vivienda' } };
    }
    if (!nextPay) {
      return { tono: 'ok', titulo: 'Al día', monto: null,
               nota: 'No tienes pagos programados pendientes.',
               accion: { href: 'historial-pagos', texto: 'Ver historial de pagos' } };
    }
    var q = SERVICE.quote(nextPay.rentClp, nextPay.method || 'debit');
    var dias = diasHasta(nextPay.dueDate);
    var base = {
      monto: fmt(q.tenantTotalClp),
      desglose: fmt(q.rentClp) + ' de arriendo + ' + fmt(q.tenantFeeClp) + ' de Lofti'
    };
    if (nextPay.status === 'rejected') {
      return Object.assign(base, { tono: 'alerta', titulo: 'Pago rechazado · ' + formatDate(nextPay.dueDate),
        nota: 'El cobro no se completó. Puedes volver a intentarlo.',
        accion: { href: 'pago-rechazado', texto: 'Reintentar el pago' } });
    }
    if (dias !== null && dias < 0) {
      return Object.assign(base, { tono: 'alerta', titulo: 'Atrasado desde el ' + formatDate(nextPay.dueDate),
        nota: 'Esta es la fecha original de vencimiento y el saldo pendiente.',
        accion: { href: 'historial-pagos', texto: 'Pagar arriendo' } });
    }
    return Object.assign(base, { tono: 'rol', titulo: 'Próximo pago · ' + formatDate(nextPay.dueDate),
      nota: '', accion: { href: 'historial-pagos', texto: 'Pagar arriendo' } });
  }

  function diasHasta(iso) {
    if (!iso) return null;
    var hoy = new Date(); hoy.setHours(0, 0, 0, 0);
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return null;
    return Math.round((d - hoy) / 86400000);
  }

  /* El propietario: ingreso neto estimado, nunca «recibido». La fecha es la
     del vencimiento del inquilino, y se dice así: no es una liquidación
     confirmada. */
  function estadoDelIngreso(nextPay) {
    if (!DEMO.contract) {
      return { tono: 'neutro', titulo: 'Sin contrato vigente', monto: null,
               nota: 'Publica o administra tus propiedades para empezar a recibir arriendos.',
               accion: { href: 'publicar', texto: 'Publicar propiedad' } };
    }
    if (!nextPay) {
      return { tono: 'ok', titulo: 'Sin cobros programados', monto: null,
               nota: 'No hay un próximo cobro pendiente en este contrato.',
               accion: { href: 'historial-pagos', texto: 'Ver historial de ingresos' } };
    }
    var q = SERVICE.quote(nextPay.rentClp, nextPay.method || 'debit');
    var sinMetodo = !nextPay.method;
    return {
      tono: 'rol',
      titulo: 'Próximo ingreso · vence el ' + formatDate(nextPay.dueDate),
      monto: fmt(q.ownerNetClp),
      /* «Estimado» no es un adorno: la comisión de pasarela depende del medio
         con que pague el inquilino, y mientras no pague no se sabe cuál es. */
      desglose: 'Neto estimado' + (sinMetodo ? ', a falta del medio de pago' : '')
        + ' · ' + (DEMO.property ? DEMO.property.title : ''),
      nota: 'Es una estimación sobre la fecha de vencimiento del inquilino, no una liquidación confirmada.',
      accion: { href: 'historial-pagos', texto: 'Ver desglose' }
    };
  }

  function pintarTarjetaPrincipal(host, e) {
    var tonoCls = e.tono === 'rol' ? (isOwner ? 'dash-dinero--propietario' : 'dash-dinero--inquilino')
      : 'dash-dinero--' + e.tono;
    host.innerHTML = '<div class="dash-dinero ' + tonoCls + '">'
      + '<p class="dash-dinero-cuando">' + escapeHtml(e.titulo) + '</p>'
      + (e.monto ? '<p class="dash-dinero-monto">' + escapeHtml(e.monto) + '</p>' : '')
      + (e.desglose ? '<p class="dash-dinero-desglose">' + escapeHtml(e.desglose) + '</p>' : '')
      + (e.nota ? '<p class="dash-dinero-nota">' + escapeHtml(e.nota) + '</p>' : '')
      + '<a class="btn btn-brand dash-dinero-btn" href="' + e.accion.href + '">'
      + escapeHtml(e.accion.texto) + '</a>'
      + '</div>';
  }

  function pintarColumnaB(host) {
    if (isOwner) {
      var mias = SERVICE.myProperties ? SERVICE.myProperties() : [];
      host.innerHTML = '<h2 class="dash-col-title">'
        + (mias.length ? 'Mis propiedades' : 'Tu primera propiedad') + '</h2>'
        + (mias.length
            ? '<div class="dash-fila-list">' + mias.slice(0, 4).map(function (pr) {
                return fila('propiedad?id=' + encodeURIComponent(pr.id),
                  (pr.comuna || pr.titulo || 'Propiedad'),
                  etiquetaEstado(pr) + (pr.precioClp ? ' · ' + fmt(pr.precioClp) : ''),
                  accionDeEstado(pr));
              }).join('') + '</div>'
            : '<p class="dash-col-vacio">Todavía no publicas ninguna propiedad.</p>')
        + '<a class="dash-col-pie" href="publicar">Publicar propiedad</a>';
      return;
    }

    if (!DEMO.contract) {
      host.innerHTML = '<h2 class="dash-col-title">Tu búsqueda</h2>'
        + '<div class="dash-fila-list">'
        + fila('vivienda', 'Buscar vivienda', 'Filtra por comuna y presupuesto', 'Buscar')
        + fila('guardados', 'Guardados', 'Las viviendas que marcaste', 'Ver')
        + fila('negociacion', 'Postulaciones', 'El estado de cada una', 'Ver')
        + '</div>';
      return;
    }

    var pagados = DEMO.payments.filter(function (p) { return p.status === 'paid'; }).length;
    host.innerHTML = '<h2 class="dash-col-title">Tu arriendo</h2>'
      + '<div class="dash-fila-list">'
      + fila('contratos', 'Contrato vigente',
             DEMO.property && DEMO.property.endDate ? 'Hasta el ' + formatDate(DEMO.property.endDate) : 'En curso',
             'Ver contrato')
      + fila('contratos', 'Documentos',
             DEMO.docs.length + (DEMO.docs.length === 1 ? ' archivo' : ' archivos'), 'Ver documentos')
      + fila('historial-pagos', 'Historial de pagos',
             pagados + (pagados === 1 ? ' cuota pagada' : ' cuotas pagadas'), 'Ver pagos')
      + fila('garantia', 'Garantía', 'Quién la tiene y por cuánto', 'Ver detalle')
      + '</div>';
  }

  /* Solo estados que existen en la lógica del proyecto. */
  var ESTADOS_PROP = {
    draft: 'Borrador', review: 'En revisión', published: 'Publicada',
    paused: 'Pausada', rented: 'Arrendada', ended: 'Finalizada'
  };
  function etiquetaEstado(pr) { return ESTADOS_PROP[pr.status] || 'Sin estado'; }
  function accionDeEstado(pr) {
    if (pr.status === 'rented') return 'Administrar';
    if (pr.status === 'published') return 'Ver interesados';
    if (pr.status === 'draft') return 'Continuar';
    return 'Ver';
  }

  function renderStats() {
    var grid = el('dash-stats');
    if (!grid) return;
    if (state.mode === 'demo') renderSelectorArriendo(grid);

    if (state.mode === 'demo') {
      renderDemoStats(grid);
      return;
    }

    /* Cuenta sin contrato ni propiedades. No hay dinero del mes que mostrar,
       así que no se pinta una tarjeta financiera vacía; la columna de al
       lado sí lleva por dónde empezar. */
    if (state.mode === 'demo-blank') {
      grid.innerHTML = '';
      var cA = el('dash-col-a'), cB = el('dash-col-b');
      if (cA) cA.innerHTML = '';
      if (cB) pintarColumnaB(cB);
      return;
    }

    // Live: stats based on actual state
    var hasContracts = state.contracts.length > 0;
    var stats;

    /* Modo real: el servidor todavía no entrega postulaciones, visitas ni
       documentos, así que esas tarjetas van en «—». Decir «0» sería afirmar
       que no hay ninguna. */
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
          { label: 'Postulaciones', value: '—', icon: 'i-doc', cls: '' },
          { label: 'Visitas', value: '—', icon: 'i-clock', cls: '' }
        ];
      }
    } else {
      if (hasContracts) {
        stats = [
          { label: 'Próximo pago', value: '—', icon: 'i-pay', cls: 'stat-warn' },
          { label: 'Vence', value: '—', icon: 'i-clock', cls: '' },
          { label: 'Contrato', value: 'Vigente', icon: 'i-contract', cls: 'stat-ok' },
          { label: 'Documentos', value: '—', icon: 'i-doc', cls: '' }
        ];
      } else {
        stats = [
          { label: 'Postulaciones', value: '—', icon: 'i-doc', cls: '' },
          { label: 'Visitas', value: '—', icon: 'i-clock', cls: '' },
          { label: 'Guardados', value: '—', icon: 'i-heart', cls: '' },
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
    /* En modo real el servidor todavía no entrega importes ni vencimientos,
       así que la tarjeta de dinero no se inventa: la rejilla de arriba dice
       lo que hay y las columnas quedan vacías. Mezclar las dos fuentes daría
       una cifra de demostración en una cuenta real. */
    var colA = el('dash-col-a'), colB = el('dash-col-b');
    if (colA) colA.innerHTML = '';
    if (colB) colB.innerHTML = '';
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

  function renderDemoStats(grid) {
    var colA = el('dash-col-a');
    var colB = el('dash-col-b');
    if (!colA || !colB) return;

    /* El siguiente cobro por resolver: lo rechazado va antes que lo
       pendiente, porque es lo que espera una acción. Nunca uno ya pagado. */
    var porResolver = DEMO.payments.filter(function (p) { return p.status === 'rejected'; })
      .concat(DEMO.payments.filter(function (p) { return p.status === 'pending'; }));
    var nextPay = porResolver[0] || null;

    pintarTarjetaPrincipal(colA, isOwner ? estadoDelIngreso(nextPay) : estadoDelPago(nextPay));
    pintarColumnaB(colB);
    /* La rejilla vieja de cuatro cifras ya no se pinta: su contenido está
       repartido entre la tarjeta y la columna de al lado. */
    grid.innerHTML = '';
  }

  // ─── Quick actions ───
  function renderQuickActions() {
    var grid = el('dash-quick');
    if (!grid) return;
    var titulo = el('dash-seg-title');
    var accion = el('dash-seg-accion');

    var housed = !!DEMO.contract || state.contracts.length > 0;

    if (titulo) titulo.textContent = isOwner ? 'Gestiones' : 'Seguimiento';
    if (accion) {
      /* El propietario no reporta un problema de su propio piso: publica. */
      accion.textContent = isOwner ? 'Publicar propiedad' : 'Reportar problema';
      accion.href = isOwner ? 'publicar' : 'reportar';
    }

    var filas = [];

    /* Una conversación abierta es seguimiento, no una acción rápida: se
       nombra a la persona y la vivienda, y lleva a ese hilo. */
    var convs = (state.mode === 'demo' && SERVICE.myConversations) ? SERVICE.myConversations() : [];
    if (convs.length) {
      var c = convs[0];
      var otro = SERVICE.counterpart ? SERVICE.counterpart(c) : null;
      var pr = SERVICE.property(c.propertyId);
      filas.push(fila('mensajes?conv=' + encodeURIComponent(c.id),
        otro && otro.name ? otro.name : 'Conversación',
        pr && pr.titulo ? pr.titulo : 'Mensajes', 'Ver mensajes'));
    }

    if (isOwner) {
      filas.push(fila('negociacion', 'Interesados y postulaciones',
        'Revisar, responder y agendar visitas', 'Ver'));
      filas.push(fila('contratos', 'Contratos', 'Vigentes, por firmar y terminados', 'Ver'));
      if (housed) filas.push(fila('historial-pagos', 'Ingresos', 'Cobros, liquidaciones y comprobantes', 'Ver'));
      filas.push(fila('garantia', 'Garantías', 'Qué registra Lofti y quién tiene el dinero', 'Ver'));
    } else if (housed) {
      filas.push(fila('contratos', 'Estado del inmueble',
        'Fotos de entrada y de salida', 'Ver'));
    } else {
      filas.push(fila('vivienda', 'Buscar vivienda', 'Filtra por comuna y presupuesto', 'Buscar'));
      filas.push(fila('companeros', 'Arrendar juntos', 'Buscar con quién compartir', 'Ver'));
    }

    /* La entrada de ayuda cierra la lista en los dos perfiles: reparaciones,
       cambios de ocupantes y término del contrato se piden desde ahí. */
    filas.push(fila('ayuda', 'Ayuda y gestiones',
      'Reparaciones, pagos, cambios o terminar el arriendo', 'Entrar'));

    grid.innerHTML = '<div class="dash-fila-list">' + filas.join('') + '</div>';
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
          + tabBtn('postulaciones', 'Postulaciones', false)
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
        { href: 'vivienda.html', label: 'Buscar vivienda' });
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

    card.innerHTML = emptyState('i-pay', 'Todavía no tienes pagos',
      isOwner
        ? 'Los pagos de tus arrendatarios aparecerán aquí cuando haya contratos activos.'
        : 'Tu historial de pagos aparecerá aquí cuando tengas un contrato activo.',
      isOwner
        ? null
        : { href: 'vivienda.html', label: 'Buscar vivienda' });
  }

  function renderDemoPayments(card) {
    var html = '<div class="card-h"><h2 class="h3">Historial de pagos</h2></div>';

    DEMO.payments.forEach(function(p) {
      var total = tenantTotal(p);
      var statusHtml = p.status === 'paid'
        ? '<span class="state ok">' + icon('i-ok', 14) + ' Pagado</span>'
        : (p.status === 'rejected'
            ? '<span class="state miss">' + icon('i-warn', 14) + ' Rechazado</span>'
            : '<span class="state warn">' + icon('i-warn', 14) + ' Pendiente</span>');

      html += '<div class="dash-pay-row">'
        + '<div class="ico">' + icon('i-pay') + '</div>'
        + '<div class="dash-pay-info">'
        + '<strong>' + escapeHtml(p.month) + '</strong>'
        + '<span class="muted">' + (p.status === 'paid' ? 'Pagado el ' + formatDate(p.paidDate) : 'Vence el ' + formatDate(p.dueDate)) + '</span>'
        + '<span class="muted" style="font-size:.75rem">Renta ' + fmt(p.rentClp) + ' + servicio Lofti ' + fmt(LOFTI_TENANT_FEE) + '</span>'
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

    card.innerHTML = emptyState('i-doc', 'Todavía no tienes documentos',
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
        + '<button type="button" class="btn btn-ghost btn-sm dash-doc-dl" data-doc-index="' + visible.indexOf(d) + '">Descargar</button>'
        + '</div>';
    });

    card.innerHTML = html;

    card.querySelectorAll('.dash-doc-dl').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var d = visible[Number(this.dataset.docIndex)];
        if (!d) return;
        var pay = d.payment;
        if (d.kind === 'contract') downloadContractPDF();
        else if (d.kind === 'handover') downloadActaEntrega();
        else if (d.kind === 'deposit') downloadComprobanteGarantia();
        else if (d.kind === 'receipt') downloadBoleta(pay.month, pay.rentClp, pay.paidDate, pay.receiptId, pay.method);
        else if (d.kind === 'settlement') downloadLiquidacion(pay.month, pay.rentClp, pay.paidDate, pay.receiptId, pay.method);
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

    card.innerHTML = emptyState('i-clock', 'Todavía no tienes actividad',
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

    /* Todas las propiedades de la cuenta, no solo la arrendada: publicadas,
       borradores y pausadas también son parte del trabajo del propietario. §20 */
    if (SERVICE && SESSION && SESSION.isDemo()) {
      renderOwnerProperties(card);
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

  var PROP_STATE = {
    published: { label: 'Publicada', cls: 'ok',   ic: 'i-ok' },
    paused:    { label: 'Pausada',   cls: 'warn', ic: 'i-clock' },
    rented:    { label: 'Arrendada', cls: 'ok',   ic: 'i-ok' },
    draft:     { label: 'Borrador',  cls: '',     ic: 'i-doc' },
    closed:    { label: 'Cerrada',   cls: '',     ic: 'i-doc' }
  };

  function renderOwnerProperties(card) {
    var props = SERVICE.myProperties();

    if (props.length === 0) {
      card.innerHTML = '<div class="card-h"><h2 class="h3">Mis propiedades</h2></div>'
        + emptyState('i-house', 'Todavía no publicas nada',
          'Publica tu primera propiedad y empieza a recibir postulaciones.',
          { href: 'publicar.html', label: 'Publicar propiedad' });
      return;
    }

    var order = { published: 0, rented: 1, paused: 2, draft: 3, closed: 4 };
    props.sort(function (a, b) { return (order[a.status] || 9) - (order[b.status] || 9); });

    var html = '<div class="card-h"><h2 class="h3">Mis propiedades</h2>'
      + '<a href="publicar.html" class="btn btn-brand btn-sm">Publicar nueva</a></div>'
      + '<div class="dash-prop-list">';

    props.forEach(function (p) {
      var st = PROP_STATE[p.status] || { label: p.status, cls: '', ic: 'i-house' };
      var interested = SERVICE.applicationsForProperty(p.id).filter(function (a) {
        return a.status !== 'app_rejected';
      }).length;

      var meta = escapeHtml(p.comuna || 'Sin comuna');
      /* Un borrador sin precio no se puede cotizar: quoteMonthly rechaza el 0
         y la excepción se llevaba el panel entero. */
      if (p.precio) {
        meta += ' · ' + fmt(p.precio) + '/mes · recibes ' + fmt(SERVICE.quote(p.precio).ownerNetClp);
      } else {
        meta += ' · sin arriendo definido';
      }

      var action = p.status === 'draft'
        ? '<a class="btn btn-ghost btn-sm" href="publicar?id=' + encodeURIComponent(p.id) + '">Terminar borrador</a>'
        : (interested
            ? '<a class="btn btn-ghost btn-sm" href="negociacion.html">'
              + interested + (interested === 1 ? ' interesado' : ' interesados') + '</a>'
            : '');

      html += '<div class="dash-prop-item">'
        + '<div class="ico">' + icon('i-house') + '</div>'
        + '<div class="dash-prop-info">'
          + '<strong>' + escapeHtml(p.titulo || 'Borrador sin título') + '</strong>'
          + '<span class="muted">' + meta + '</span>'
        + '</div>'
        + '<span class="state ' + st.cls + '">' + icon(st.ic, 14) + ' ' + escapeHtml(st.label) + '</span>'
        + action
        + '</div>';
    });

    card.innerHTML = html + '</div>';
  }

  // ─── Tenant: Search/applications panels (§59-§60) ───
  function renderSearchPanel() {
    var panel = el('panel-busqueda');
    if (!panel) return;
    var card = panel.querySelector('.card') || panel;

    card.innerHTML = '<div class="card-h"><h2 class="h3">Mi búsqueda</h2></div>'
      + emptyState('i-house', 'Encuentra tu próximo hogar',
        'Explora viviendas disponibles, guarda tus favoritas y postula cuando estés listo.',
        { href: 'vivienda.html', label: 'Buscar vivienda' })
      + '<div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap">'
      + '<a href="companeros.html" class="btn btn-ghost btn-sm">Buscar compañero</a>'
      + '<a href="perfil.html" class="btn btn-ghost btn-sm">Completar perfil</a>'
      + '</div>';
  }

  var APP_STATE = {
    app_draft:            { label: 'Borrador',          tone: '' },
    app_sent:             { label: 'Enviada',           tone: '' },
    app_reviewing:        { label: 'En revisión',       tone: '' },
    app_info_requested:   { label: 'Falta información', tone: 'warn' },
    app_accepted:         { label: 'Aceptada',          tone: 'ok' },
    app_rejected:         { label: 'No prosperó',       tone: 'bad' }
  };

  function renderApplicationsPanel() {
    var panel = el('panel-postulaciones');
    if (!panel) return;
    var card = panel.querySelector('.card') || panel;

    if (!SERVICE || !SESSION || !SESSION.isDemo()) {
      card.innerHTML = emptyState('i-doc', 'Todavía no has postulado',
        'Cuando postules a una vivienda, el estado aparece aquí.',
        { href: 'vivienda.html', label: 'Buscar vivienda' });
      return;
    }

    var mine = SESSION.userId();
    var apps = SERVICE.myApplications().filter(function (a) { return a.tenantId === mine; });

    if (apps.length === 0) {
      card.innerHTML = '<div class="card-h"><h2 class="h3">Mis postulaciones</h2></div>'
        + emptyState('i-doc', 'Todavía no has postulado',
          'Cuando postules a una vivienda, aquí sigues su estado paso a paso.',
          { href: 'vivienda.html', label: 'Buscar vivienda' });
      return;
    }

    apps.sort(function (a, b) { return b.updatedAt - a.updatedAt; });

    var rows = apps.map(function (a) {
      var prop = SERVICE.property(a.propertyId);
      var st = APP_STATE[a.status] || { label: a.status, tone: '' };
      var q = prop ? SERVICE.quoteOrNull(prop.precio) : null;
      return '<li class="dash-app-row">'
        + '<div class="dash-app-main">'
          + '<a href="propiedad?id=' + encodeURIComponent(a.propertyId) + '">'
          + escapeHtml(prop ? prop.titulo : 'Vivienda ' + a.propertyId) + '</a>'
          + '<span class="muted">' + escapeHtml(prop ? prop.comuna : '')
          + (q ? ' · ' + fmt(q.tenantTotalClp) + '/mes con Lofti' : '') + '</span>'
        + '</div>'
        + '<span class="state' + (st.tone ? ' state--' + st.tone : '') + '">' + escapeHtml(st.label) + '</span>'
        + (a.status === 'app_accepted'
            ? '<a class="btn btn-brand btn-sm" href="negociacion.html">Ver condiciones</a>'
            : '')
        + '</li>';
    }).join('');

    card.innerHTML = '<div class="card-h"><h2 class="h3">Mis postulaciones</h2>'
      + '<span class="muted">' + apps.length + (apps.length === 1 ? ' postulación' : ' postulaciones') + '</span></div>'
      + '<ul class="dash-app-list">' + rows + '</ul>';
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

    // Paneles extra del inquilino, antes de decidir cuál queda visible
    if (!isOwner) {
      var housedNow = !!DEMO.contract || state.contracts.length > 0;
      if (!housedNow) { ensurePanel('busqueda'); renderSearchPanel(); }
      ensurePanel('postulaciones');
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
        ownerName: 'María Ignacia Fernández Ibáñez', ownerRut: '20.283.993-2', ownerSigned: true,
        tenantName: 'Martin Soto Vergara', tenantRut: 'No aplica (demostración)', tenantSigned: true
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
      ownerName: 'María Ignacia Fernández Ibáñez', ownerRut: '20.283.993-2', ownerSigned: true,
      tenantName: 'Martin Soto Vergara', tenantRut: 'No aplica (demostración)', tenantSigned: true
    };
  }

  function downloadActaEntrega() {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    docs.openViewer('Acta de Entrega', 1, docs.deliveryActHTML({
      date: p.startDate, address: p.address, comuna: p.comuna,
      ownerName: 'María Ignacia Fernández Ibáñez', ownerRut: '20.283.993-2', ownerSigned: true,
      tenantName: 'Martin Soto Vergara', tenantRut: 'No aplica (demostración)', tenantSigned: true,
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
      ownerName: ownerName(), ownerRut: ownerRut(),
      tenantName: tenantName(), tenantRut: 'No aplica (demostración)'
    }, true));
  }

  function downloadBoleta(month, rentClp, paidDate, folio, method) {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML({
      folio: folio, period: month,
      property: p.title, address: p.address + ', ' + p.comuna,
      tenantName: tenantName(),
      rent: rentClp, loftiFee: SERVICE.quote(rentClp, method || 'debit').tenantFeeClp,
      paidDate: paidDate, ownerName: ownerName(),
      status: 'Pagado'
    }, true));
  }

  function downloadLiquidacion(month, rentClp, date, folio, method) {
    var docs = window.loftiDocs;
    if (!docs) return;
    var p = DEMO.property;
    var q = SERVICE.quote(rentClp, method || 'debit');
    docs.openViewer('Liquidación Propietario', 1, docs.landlordSettlementHTML({
      folio: folio, period: month, property: p.title,
      ownerName: ownerName(), ownerRut: ownerRut(),
      rent: q.rentClp, loftiFeeOwner: q.ownerFeeClp,
      ventiFee: q.gatewayFeeClp, date: date
    }, true));
  }

  // ─── Init ───
  loadDashboardData();
})();
