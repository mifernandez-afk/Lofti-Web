(function() {
  var HISTORY = [
    { date: '2025-10-15', category: 'filtracion', desc: 'Filtracion en techo del bano, goteo constante cuando llueve.', urgency: 'alta', status: 'en-proceso' },
    { date: '2025-09-02', category: 'reparacion', desc: 'Puerta del balcon no cierra bien, entra aire frio.', urgency: 'media', status: 'resuelto' },
    { date: '2025-07-20', category: 'electrico', desc: 'Enchufe de la cocina no funciona, se fue la corriente en ese sector.', urgency: 'alta', status: 'resuelto' }
  ];

  var LABELS = { dano: 'Dano estructural', filtracion: 'Filtracion', electrico: 'Electrico', reparacion: 'Reparacion' };
  var ICONS = { dano: '#i-warning', filtracion: '#i-drop', electrico: '#i-plug', reparacion: '#i-wrench' };

  var form = document.getElementById('rep-form');
  var catsEl = document.getElementById('rep-categories');
  var urgencyEl = document.getElementById('rep-urgency');
  var historyList = document.getElementById('rep-history-list');

  var selectedCat = '';
  var selectedUrg = 'media';

  if (catsEl) {
    catsEl.querySelectorAll('.rep-cat').forEach(function(el) {
      el.addEventListener('click', function() {
        catsEl.querySelectorAll('.rep-cat').forEach(function(c) { c.classList.remove('active'); });
        el.classList.add('active');
        selectedCat = el.dataset.cat;
      });
    });
  }

  if (urgencyEl) {
    urgencyEl.querySelectorAll('.rep-urg').forEach(function(el) {
      el.addEventListener('click', function() {
        urgencyEl.querySelectorAll('.rep-urg').forEach(function(u) { u.classList.remove('active'); });
        el.classList.add('active');
        selectedUrg = el.dataset.urg;
      });
    });
    urgencyEl.querySelector('[data-urg="media"]').classList.add('active');
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var desc = document.getElementById('rep-desc').value.trim();
      if (!selectedCat) { alert('Selecciona tipo de problema.'); return; }
      if (!desc) return;

      var today = new Date().toISOString().split('T')[0];
      HISTORY.unshift({ date: today, category: selectedCat, desc: desc, urgency: selectedUrg, status: 'abierto' });
      renderHistory();

      form.reset();
      catsEl.querySelectorAll('.rep-cat').forEach(function(c) { c.classList.remove('active'); });
      selectedCat = '';

      var msg = document.getElementById('rep-success');
      if (!msg) {
        msg = document.createElement('div');
        msg.id = 'rep-success';
        msg.style.cssText = 'padding:12px 16px;background:var(--success-bg,#e8f5e9);border:1px solid var(--success,#2e7d32);border-radius:8px;margin:12px 0;font-size:.875rem;color:var(--success,#2e7d32)';
        form.parentNode.insertBefore(msg, form.nextSibling);
      }
      msg.textContent = 'Reporte enviado (demo). Recibiras una notificacion cuando sea revisado.';
      msg.hidden = false;
      setTimeout(function() { msg.hidden = true; }, 5000);
    });
  }

  function renderHistory() {
    if (!historyList) return;
    if (HISTORY.length === 0) {
      historyList.innerHTML = '<p class="muted" style="text-align:center;padding:24px">Sin reportes anteriores.</p>';
      return;
    }
    historyList.innerHTML = HISTORY.map(function(r) {
      var icon = ICONS[r.category] || '#i-wrench';
      var label = LABELS[r.category] || r.category;
      var statusLabel = r.status === 'resuelto' ? 'Resuelto' : r.status === 'en-proceso' ? 'En proceso' : 'Abierto';
      return '<div class="rep-item">'
        + '<div class="rep-item-icon"><svg class="i" width="20" height="20" aria-hidden="true"><use href="' + icon + '"/></svg></div>'
        + '<div class="rep-item-body">'
        + '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:4px">'
        + '<strong style="font-size:.9375rem">' + label + '</strong>'
        + '<span class="rep-item-status rep-item-status--' + r.status + '">' + statusLabel + '</span>'
        + '</div>'
        + '<p style="margin:0;font-size:.875rem;color:var(--ink-2)">' + r.desc + '</p>'
        + '<span class="muted" style="font-size:.75rem">' + r.date + ' · Urgencia: ' + r.urgency + '</span>'
        + '</div></div>';
    }).join('');
  }

  renderHistory();
})();
