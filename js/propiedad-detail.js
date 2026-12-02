(function() {
  var IMGS = ['img/ejemplo__requisitos_de_una_pie.webp', 'img/card.webp', 'img/ejemplo_de_publicaci_n.webp', 'img/img_15.webp'];
  var TIPO_LABEL = window.LOFTI_PROPERTY_TYPES || { departamento: 'Departamento', casa: 'Casa', habitacion: 'Pieza o habitación', estudio: 'Estudio' };
  var TINT = {
    'Las Condes': '#e8f5e9', 'Providencia': '#fce4ec',
    'Ñuñoa': '#fff3e0', 'Santiago': '#fbe9e7', 'Macul': '#e8f5e9'
  };
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };

  var container = document.getElementById('prop-detail');
  if (!container) return;

  var raw;
  try { raw = JSON.parse(localStorage.getItem('lofti-prop-detail')); } catch(e) {}
  if (!raw) {
    container.innerHTML = '<div style="text-align:center;padding:60px 0">'
      + '<h2 style="font:500 1.5rem/1.3 var(--display);color:var(--ink);margin:0 0 12px">Propiedad no encontrada</h2>'
      + '<p style="color:var(--muted);margin:0 0 20px">Selecciona una propiedad desde el explorador.</p>'
      + '<a class="btn btn-brand" href="vivienda.html">Ver propiedades</a></div>';
    return;
  }

  var d = raw;
  var img = IMGS[(d.id - 1) % IMGS.length];
  var tint = TINT[d.comuna] || '#f5f0eb';
  var tipoText = TIPO_LABEL[d.tipo] || d.tipo || '';

  container.innerHTML =
    '<a href="vivienda.html" class="prop-back">&larr; Volver a propiedades</a>'
    + '<div class="prop-page-grid">'
      + '<div class="prop-page-photo" style="background:' + tint + '">'
        + '<img src="' + img + '" alt="' + esc(d.titulo) + '">'
        + '<span class="prop-page-badge">Ejemplo</span>'
      + '</div>'
      + '<div class="prop-page-info">'
        + '<h1 class="prop-page-title">' + esc(d.titulo) + '</h1>'
        + '<p class="prop-page-meta">'
          + (tipoText ? esc(tipoText) + ' · ' : '')
          + esc(d.comuna) + ' · ' + esc(d.m2) + ' m² · ' + esc(d.bano)
          + ' · ' + d.piezas + (d.piezas > 1 ? ' piezas' : ' pieza')
        + '</p>'
        + '<div class="prop-page-price">'
          + '<span class="prop-page-price-main">' + fmt(d.precio) + '</span>'
          + '<span class="prop-page-price-per"> /mes</span>'
        + '</div>'
        + '<p class="prop-page-total">Total con Lofti: ' + fmt(d.precio + 10000) + '/mes (incluye comision Lofti)</p>'
        + '<div class="prop-page-divider"></div>'
        + '<div class="prop-page-details">'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Tipo</span><span class="prop-page-detail-value">' + esc(tipoText) + '</span></div>'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Comuna</span><span class="prop-page-detail-value">' + esc(d.comuna) + '</span></div>'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Superficie</span><span class="prop-page-detail-value">' + d.m2 + ' m²</span></div>'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Dormitorios</span><span class="prop-page-detail-value">' + d.piezas + '</span></div>'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Baños</span><span class="prop-page-detail-value">' + esc(d.bano) + '</span></div>'
          + '<div class="prop-page-detail-item"><span class="prop-page-detail-label">Garantía</span><span class="prop-page-detail-value">' + fmt(d.precio) + ' (1 mes)</span></div>'
        + '</div>'
        + '<div class="prop-page-divider"></div>'
        + (d.desc ? '<div class="prop-page-desc"><h3>Descripción</h3><p>' + esc(d.desc) + '</p></div>' : '')
        + '<p class="prop-page-note">Puedes mirar la propiedad sin registrarte. Para agendar una visita o hablar con el dueño, será necesario verificar tu identidad (en desarrollo).</p>'
        + '<div class="prop-page-actions">'
          + '<button type="button" class="btn btn-brand" id="prop-page-apply">Postular</button>'
          + '<button type="button" class="btn btn-ghost" id="prop-page-contact">Contactar al dueño</button>'
          + '<button type="button" class="btn btn-ghost" id="prop-page-visit">Agendar visita</button>'
        + '</div>'
        + '<p class="prop-page-status" id="prop-page-status" hidden></p>'
      + '</div>'
    + '</div>';

  function safeReturnUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (url.indexOf('//') === 0 || url.indexOf('://') !== -1) return null;
    if (url.charAt(0) !== '/') return null;
    return url;
  }

  function requireAuth(action) {
    var role = null;
    try { role = localStorage.getItem('lofti-role'); } catch(e) {}
    if (role) {
      action();
    } else {
      var ret = safeReturnUrl(location.pathname);
      var url = 'registro.html';
      if (ret) url += '?return=' + encodeURIComponent(ret);
      window.location.href = url;
    }
  }

  // §75: Apply to property via API
  var applyBtn = document.getElementById('prop-page-apply');
  if (applyBtn) {
    applyBtn.addEventListener('click', function() {
      requireAuth(function() {
        if (!d.id) {
          if (typeof loftiToast === 'function') loftiToast('Propiedad sin ID.');
          return;
        }
        applyBtn.disabled = true;
        fetch('/api/applications', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ propertyId: d.id })
        })
        .then(function(r) { return r.json().then(function(b) { return { ok: r.ok, status: r.status, body: b }; }); })
        .then(function(res) {
          if (res.ok) {
            if (typeof loftiToast === 'function') loftiToast('Postulación enviada.');
            var st = document.getElementById('prop-page-status');
            if (st) { st.hidden = false; st.textContent = 'Postulación enviada. Estado: pendiente.'; }
          } else if (res.status === 409) {
            if (typeof loftiToast === 'function') loftiToast('Ya postulaste a esta propiedad.');
          } else {
            if (typeof loftiToast === 'function') loftiToast(res.body.error || 'Error al postular.');
          }
          applyBtn.disabled = false;
        })
        .catch(function() {
          if (typeof loftiToast === 'function') loftiToast('Error de conexión.');
          applyBtn.disabled = false;
        });
      });
    });
  }

  // §77: Contact owner — start conversation via API
  document.getElementById('prop-page-contact').addEventListener('click', function() {
    requireAuth(function() {
      if (!d.id) {
        if (typeof loftiToast === 'function') loftiToast('Propiedad sin ID.');
        return;
      }
      var msg = prompt('Escribe un mensaje al dueño:');
      if (!msg || !msg.trim()) return;
      fetch('/api/conversations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId: d.id, message: msg.trim() })
      })
      .then(function(r) { return r.json().then(function(b) { return { ok: r.ok, status: r.status, body: b }; }); })
      .then(function(res) {
        if (res.ok) {
          if (typeof loftiToast === 'function') loftiToast('Mensaje enviado. Ve a Mensajes para continuar.');
        } else if (res.status === 409) {
          if (typeof loftiToast === 'function') loftiToast('Ya tienes una conversación. Ve a Mensajes.');
        } else {
          if (typeof loftiToast === 'function') loftiToast(res.body.error || 'Error al enviar.');
        }
      })
      .catch(function() {
        if (typeof loftiToast === 'function') loftiToast('Error de conexión.');
      });
    });
  });

  // Visit button (placeholder until application accepted)
  document.getElementById('prop-page-visit').addEventListener('click', function() {
    requireAuth(function() {
      if (typeof loftiToast === 'function') loftiToast('Las visitas se coordinan después de que tu postulación sea aceptada.');
    });
  });

  document.title = esc(d.titulo) + ' | Lofti';
})();
