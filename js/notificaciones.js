(function() {
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var notifications = [];
  var currentFilter = 'all';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function _csrf() { var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; }

  function formatDate(str) {
    if (!str) return '';
    var d = new Date(str);
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  }

  var typeIcons = {
    application: 'i-shield',
    visit: 'i-ok',
    message: 'i-chat',
    payment: 'i-pay',
    system: 'i-bell'
  };

  var typeFilterMap = {
    application: 'contrato',
    visit: 'contrato',
    message: 'mensajes',
    payment: 'pagos',
    system: 'mensajes'
  };

  function dateGroup(dateStr) {
    var now = new Date();
    var today = now.toISOString().slice(0, 10);
    var d = new Date(dateStr).toISOString().slice(0, 10);
    var yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
    var weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10);

    if (d === today) return 'Hoy';
    if (d === yesterday) return 'Ayer';
    if (d >= weekAgo) return 'Esta semana';
    return 'Anteriores';
  }

  function filtered() {
    if (currentFilter === 'all') return notifications;
    if (currentFilter === 'unread') return notifications.filter(function(n) { return !n.read; });
    return notifications.filter(function(n) { return typeFilterMap[n.type] === currentFilter; });
  }

  function icon(id) {
    return '<svg class="i" width="20" height="20" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function render() {
    var container = document.getElementById('notif-list');
    var countEl = document.getElementById('notif-count');
    var markAllBtn = document.getElementById('notif-mark-all');
    if (!container) return;

    var unreadCount = notifications.filter(function(n) { return !n.read; }).length;
    if (countEl) {
      countEl.innerHTML = unreadCount > 0
        ? '<span class="notif-unread-badge">' + unreadCount + '</span> sin leer'
        : 'Al día';
    }

    if (markAllBtn) {
      markAllBtn.disabled = unreadCount === 0;
      markAllBtn.textContent = unreadCount > 0 ? 'Marcar todo como leído' : 'Todo leído';
    }

    var list = filtered();
    if (list.length === 0) {
      var emptyMsg = currentFilter === 'unread'
        ? 'No tienes notificaciones sin leer.'
        : currentFilter === 'all'
          ? 'Te avisaremos sobre pagos, contratos y más.'
          : 'No hay notificaciones en esta categoría.';
      container.innerHTML = '<div class="empty-state">'
        + '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-bell"/></svg></div>'
        + '<h2 class="h3">Sin notificaciones</h2>'
        + '<p>' + emptyMsg + '</p>'
        + '</div>';
      return;
    }

    var groups = {};
    var groupOrder = [];
    list.forEach(function(n) {
      var g = dateGroup(n.createdAt);
      if (!groups[g]) {
        groups[g] = [];
        groupOrder.push(g);
      }
      groups[g].push(n);
    });

    var html = '';
    groupOrder.forEach(function(g) {
      html += '<div class="notif-group-header">' + esc(g) + '</div>';
      groups[g].forEach(function(n) {
        var cls = 'notif-item' + (n.read ? '' : ' notif-item--unread');
        var ic = typeIcons[n.type] || 'i-bell';
        html += '<div class="' + cls + '" data-id="' + n.id + '">'
          + '<div class="notif-icon">' + icon(ic) + '</div>'
          + '<div class="notif-body">'
          + '<div class="notif-top">'
          + '<strong>' + esc(n.title) + '</strong>'
          + '</div>'
          + (n.body ? '<p>' + esc(n.body) + '</p>' : '')
          /* La fecha va en un renglón propio y dice de qué fecha habla: es
             cuándo llegó el aviso, no cuándo ocurre lo que anuncia. Pegada
             al título, una visita «el 22» y un aviso recibido «el 20» se
             leían como la misma fecha. */
          + '<p class="notif-fecha">Recibido el ' + esc(formatDate(n.createdAt)) + '</p>'
          + '</div>'
          + (!n.read ? '<button type="button" class="notif-read-btn" data-read="' + n.id + '" aria-label="Marcar como leído"></button>' : '')
          + '</div>';
      });
    });
    container.innerHTML = html;

    container.querySelectorAll('.notif-read-btn').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        markRead(Number(this.dataset.read));
      });
    });
  }

  /* La forma que guarda el servicio no es la que pinta esta página. */
  function adapt(n) {
    return { id: n.id, type: n.kind, title: n.title, body: '',
             read: !!n.read, createdAt: n.at };
  }

  function demoLoad() {
    notifications = (SERVICE.myNotifications() || []).map(adapt);
    render();
  }

  async function markRead(id) {
    if (SERVICE) { SERVICE.markNotificationsRead(id); demoLoad(); return; }
    try {
      var res = await fetch('/api/notifications/' + id + '/read', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'x-csrf-token': _csrf() }
      });
      if (res.ok) {
        var n = notifications.find(function(x) { return x.id === id; });
        if (n) n.read = true;
        render();
      }
    } catch(e) {}
  }

  async function markAllRead() {
    if (SERVICE) {
      SERVICE.markNotificationsRead();
      demoLoad();
      if (typeof loftiToast === 'function') loftiToast('Todas las notificaciones marcadas como leídas.');
      return;
    }
    try {
      var res = await fetch('/api/notifications/read-all', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'x-csrf-token': _csrf() }
      });
      if (res.ok) {
        notifications.forEach(function(n) { n.read = true; });
        render();
        if (typeof loftiToast === 'function') loftiToast('Todas las notificaciones marcadas como leídas.');
      }
    } catch(e) {}
  }

  function setupFilters() {
    var filters = document.getElementById('notif-filters');
    if (!filters) return;
    filters.addEventListener('click', function(e) {
      var btn = e.target.closest('.notif-filter');
      if (!btn) return;
      currentFilter = btn.dataset.filter;
      filters.querySelectorAll('.notif-filter').forEach(function(b) { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      render();
    });
  }

  function setupMarkAll() {
    var btn = document.getElementById('notif-mark-all');
    if (!btn) return;
    btn.addEventListener('click', markAllRead);
  }

  async function loadNotifications() {
    var container = document.getElementById('notif-list');
    if (container && notifications.length === 0) {
      container.innerHTML = '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:60%"></div><div class="skeleton skeleton-line-short"></div></div></div>'
        + '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:80%"></div><div class="skeleton skeleton-line-short"></div></div></div>';
    }
    /* En demostración no hay backend. Pedírselo dejaba la página en «Sin
       notificaciones» mientras la campana de la navegación mostraba las que
       sí existen en el dataset. §9.2 */
    if (SERVICE) { demoLoad(); return; }
    try {
      var res = await fetch('/api/notifications', { credentials: 'include' });
      if (!res.ok) { render(); return; }
      notifications = await res.json();
      render();
    } catch(e) { render(); }
  }

  loadNotifications();
  setupFilters();
  setupMarkAll();
})();
