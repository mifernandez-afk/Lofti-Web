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
  var urgItems = urgencyEl ? Array.prototype.slice.call(urgencyEl.querySelectorAll('.rep-urg')) : [];

  function selectUrg(el) {
    urgItems.forEach(function(u) { u.classList.remove('active'); u.setAttribute('aria-checked', 'false'); u.setAttribute('tabindex', '-1'); });
    el.classList.add('active');
    el.setAttribute('aria-checked', 'true');
    el.setAttribute('tabindex', '0');
    selectedUrg = el.dataset.urg;
  }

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
    urgItems.forEach(function(el) { el.addEventListener('click', function() { selectUrg(el); el.focus(); }); });
    urgencyEl.addEventListener('keydown', function(e) {
      var idx = urgItems.indexOf(document.activeElement);
      if (idx < 0) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); var next = urgItems[(idx + 1) % urgItems.length]; selectUrg(next); next.focus(); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); var prev = urgItems[(idx - 1 + urgItems.length) % urgItems.length]; selectUrg(prev); prev.focus(); }
    });
    selectUrg(urgencyEl.querySelector('[data-urg="media"]'));
  }

  function showFieldError(input, msg) {
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (!span) {
      span = document.createElement('span');
      span.id = id;
      span.className = 'field-error';
      span.setAttribute('role', 'alert');
      input.parentNode.insertBefore(span, input.nextSibling);
    }
    span.textContent = msg;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
  }

  function clearFieldError(input) {
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (span) span.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }

  var descInput = document.getElementById('rep-desc');
  if (descInput) {
    descInput.addEventListener('blur', function() {
      if (!descInput.value.trim()) showFieldError(descInput, 'Describe el problema');
      else clearFieldError(descInput);
    });
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var desc = document.getElementById('rep-desc').value.trim();
      if (!selectedCat) { loftiToast('Selecciona un tipo de problema.'); return; }
      if (descInput) clearFieldError(descInput);
      if (!desc) { showFieldError(descInput, 'Describe el problema'); descInput.focus(); return; }

      var today = new Date().toISOString().split('T')[0];
      HISTORY.unshift({ date: today, category: selectedCat, desc: desc, urgency: selectedUrg, status: 'abierto' });
      renderHistory();

      form.reset();
      catsEl.querySelectorAll('.rep-cat').forEach(function(c) { c.classList.remove('active'); });
      selectedCat = '';
      if (urgencyEl) selectUrg(urgencyEl.querySelector('[data-urg="media"]'));

      loftiToast('Reporte enviado. Te notificaremos cuando sea revisado.');
    });
  }

  function renderHistory() {
    if (!historyList) return;
    if (HISTORY.length === 0) {
      historyList.innerHTML = '<div class="empty-state"><div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-wrench"/></svg></div><h3 class="h3">Sin reportes</h3><p>Cuando reportes un problema, aparecera aqui.</p></div>';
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
