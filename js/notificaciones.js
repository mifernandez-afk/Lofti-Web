(function() {
  var NOTIFICATIONS = [
    { id: 1, type: 'pagos', icon: 'i-pay', title: 'Pago pendiente', body: 'El pago de diciembre 2026 vence el 5 de diciembre. Monto: $460.000.', date: '2026-11-30', read: false, action: { label: 'Ir a pagos', href: 'dashboard.html' } },
    { id: 2, type: 'mensajes', icon: 'i-chat', title: 'Nuevo mensaje', body: 'Carolina te envió un mensaje sobre el calefont.', date: '2026-11-29', read: false, action: { label: 'Ver mensaje', href: 'mensajes.html' } },
    { id: 3, type: 'contrato', icon: 'i-contract', title: 'Reajuste IPC aplicado', body: 'La renta se ajustó de $450.000 a $460.000 según variación IPC.', date: '2026-10-15', read: true },
    { id: 4, type: 'pagos', icon: 'i-ok', title: 'Pago recibido', body: 'El pago de noviembre 2026 fue procesado correctamente.', date: '2026-11-04', read: true },
    { id: 5, type: 'pagos', icon: 'i-ok', title: 'Pago recibido', body: 'El pago de octubre 2026 fue procesado correctamente.', date: '2026-10-05', read: true },
    { id: 6, type: 'contrato', icon: 'i-shield', title: 'Contrato firmado', body: 'El contrato de arriendo fue firmado por ambas partes.', date: '2026-09-01', read: true },
    { id: 7, type: 'contrato', icon: 'i-ok', title: 'Verificación aprobada', body: 'Tu verificación de identidad fue aprobada exitosamente.', date: '2026-08-28', read: true },
    { id: 8, type: 'mensajes', icon: 'i-bell', title: 'Bienvenido a Lofti', body: 'Tu cuenta fue creada. Explora propiedades y encuentra tu hogar.', date: '2026-08-25', read: true }
  ];

  var currentFilter = 'all';

  function formatDate(str) {
    if (!str) return '';
    var d = str.split('-');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return parseInt(d[2], 10) + ' ' + months[parseInt(d[1], 10) - 1] + ' ' + d[0];
  }

  function icon(id) {
    return '<svg class="i" width="20" height="20" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function filtered() {
    if (currentFilter === 'all') return NOTIFICATIONS;
    if (currentFilter === 'unread') return NOTIFICATIONS.filter(function(n) { return !n.read; });
    return NOTIFICATIONS.filter(function(n) { return n.type === currentFilter; });
  }

  function render() {
    var container = document.getElementById('notif-list');
    var countEl = document.getElementById('notif-count');
    if (!container) return;

    var unreadCount = NOTIFICATIONS.filter(function(n) { return !n.read; }).length;
    if (countEl) countEl.textContent = unreadCount > 0 ? unreadCount + ' sin leer' : 'Al dia';

    var list = filtered();
    if (list.length === 0) {
      container.innerHTML = '<div class="notif-empty"><p class="muted">Sin notificaciones en esta categoria.</p></div>';
      return;
    }

    var html = '';
    list.forEach(function(n) {
      var cls = 'notif-item' + (n.read ? '' : ' notif-item--unread');
      html += '<div class="' + cls + '" data-id="' + n.id + '">'
        + '<div class="notif-icon">' + icon(n.icon) + '</div>'
        + '<div class="notif-body">'
        + '<div class="notif-top">'
        + '<strong>' + n.title + '</strong>'
        + '<span class="muted">' + formatDate(n.date) + '</span>'
        + '</div>'
        + '<p>' + n.body + '</p>'
        + (n.action ? '<a href="' + n.action.href + '" class="btn btn-ghost btn-sm" style="margin-top:6px;align-self:flex-start">' + n.action.label + '</a>' : '')
        + '</div>'
        + (!n.read ? '<button type="button" class="notif-read-btn" data-read="' + n.id + '" aria-label="Marcar como leido"></button>' : '')
        + '</div>';
    });
    container.innerHTML = html;

    container.querySelectorAll('.notif-read-btn').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var id = parseInt(this.dataset.read, 10);
        var notif = NOTIFICATIONS.find(function(n) { return n.id === id; });
        if (notif) notif.read = true;
        render();
      });
    });
  }

  function setupFilters() {
    var filters = document.getElementById('notif-filters');
    if (!filters) return;
    filters.addEventListener('click', function(e) {
      var btn = e.target.closest('.notif-filter');
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      filters.querySelectorAll('.notif-filter').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      render();
    });
  }

  function setupMarkAll() {
    var btn = document.getElementById('notif-mark-all');
    if (!btn) return;
    btn.addEventListener('click', function() {
      NOTIFICATIONS.forEach(function(n) { n.read = true; });
      render();
    });
  }

  render();
  setupFilters();
  setupMarkAll();
})();
