(function() {
  var IMGS = ['img/ejemplo__requisitos_de_una_pie.webp', 'img/card.webp', 'img/ejemplo_de_publicaci_n.webp', 'img/img_15.webp'];
  var TIPO_LABEL = window.LOFTI_PROPERTY_TYPES || { departamento: 'Departamento', casa: 'Casa', habitacion: 'Pieza o habitación', estudio: 'Estudio' };
  var TINT = {
    'Las Condes': '#e8f5e9', 'Providencia': '#fce4ec',
    'Ñuñoa': '#fff3e0', 'Santiago': '#fbe9e7', 'Macul': '#e8f5e9'
  };
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var _csrf = function() { var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; };

  var DEMO_DATA = [
    { id: 1, titulo: 'Departamento luminoso en Providencia', comuna: 'Providencia', tipo: 'departamento', precio: 420000, piezas: 2, m2: 48, bano: '1 baño', demo: true },
    { id: 2, titulo: 'Departamento en Ñuñoa, cerca del metro', comuna: 'Ñuñoa', tipo: 'departamento', precio: 380000, piezas: 2, m2: 52, bano: '1 baño', demo: true },
    { id: 3, titulo: 'Casa familiar en Las Condes', comuna: 'Las Condes', tipo: 'casa', precio: 590000, piezas: 3, m2: 74, bano: '2 baños', demo: true },
    { id: 4, titulo: 'Estudio en Santiago Centro', comuna: 'Santiago', tipo: 'estudio', precio: 270000, piezas: 1, m2: 34, bano: '1 baño', demo: true },
    { id: 5, titulo: 'Casa con terraza en Macul', comuna: 'Macul', tipo: 'casa', precio: 450000, piezas: 3, m2: 68, bano: '2 baños', demo: true },
    { id: 6, titulo: 'Habitación luminosa en Providencia', comuna: 'Providencia', tipo: 'habitacion', precio: 330000, piezas: 1, m2: 16, bano: 'baño compartido', demo: true },
    { id: 7, titulo: 'Habitación amplia en Ñuñoa', comuna: 'Ñuñoa', tipo: 'habitacion', precio: 260000, piezas: 1, m2: 14, bano: 'baño privado', demo: true },
    { id: 8, titulo: 'Departamento en Santiago, buen metro', comuna: 'Santiago', tipo: 'departamento', precio: 340000, piezas: 2, m2: 50, bano: '1 baño', demo: true }
  ];

  var API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '';

  var container = document.getElementById('prop-detail');
  if (!container) return;

  var params = new URLSearchParams(window.location.search);
  var propId = params.get('id');

  // Fallback: localStorage (dev servers that strip query params)
  var localProp = null;
  if (!propId) {
    try { localProp = JSON.parse(localStorage.getItem('lofti-prop-detail')); } catch(e) {}
    if (localProp && localProp.id) propId = localProp.id;
  }

  if (!propId) {
    showNotFound();
    return;
  }

  container.innerHTML = '<p class="loading-placeholder">Cargando propiedad...</p>';

  // If we have cached data from navigation, render immediately then try API
  if (localProp && String(localProp.id) === String(propId)) {
    renderProperty(localProp, !!localProp.demo);
    return;
  }

  fetch(API_BASE + '/api/properties/' + encodeURIComponent(propId))
    .then(function(r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    })
    .then(function(p) {
      var d = {
        id: p.id, titulo: p.title, comuna: p.comuna, tipo: p.type, precio: p.price,
        piezas: p.rooms, m2: p.area || 0,
        bano: p.bathrooms === 1 ? '1 baño' : p.bathrooms + ' baños',
        desc: p.description,
        photos: p.photos || []
      };
      renderProperty(d, false);
    })
    .catch(function(err) {
      console.warn('Property API unavailable, using demo data:', err);
      var numId = parseInt(propId, 10);
      var demo = null;
      for (var i = 0; i < DEMO_DATA.length; i++) {
        if (DEMO_DATA[i].id === numId) { demo = DEMO_DATA[i]; break; }
      }
      if (demo) {
        renderProperty(demo, true);
      } else {
        showNotFound();
      }
    });

  function showNotFound() {
    container.innerHTML = '<div style="text-align:center;padding:60px 0">'
      + '<h2 style="font:500 1.5rem/1.3 var(--display);color:var(--ink);margin:0 0 12px">Propiedad no encontrada</h2>'
      + '<p style="color:var(--muted);margin:0 0 20px">Selecciona una propiedad desde el explorador.</p>'
      + '<a class="btn btn-brand" href="vivienda.html">Ver propiedades</a></div>';
  }

  function renderProperty(d, isDemo) {
    var img = (d.photos && d.photos.length) ? esc(d.photos[0]) : IMGS[(d.id - 1) % IMGS.length];
    var tint = TINT[d.comuna] || '#f5f0eb';
    var tipoText = TIPO_LABEL[d.tipo] || d.tipo || '';

    container.innerHTML =
      '<a href="vivienda.html" class="prop-back">&larr; Volver a propiedades</a>'
      + (isDemo ? '<div class="demo-banner" role="status">Datos de demostración — esta vivienda, precios y ubicación son ficticios.</div>' : '')
      + '<div class="prop-page-grid">'
        + '<div class="prop-page-photo" style="background:' + tint + '">'
          + '<img src="' + img + '" alt="' + esc(d.titulo) + '">'
          + (isDemo ? '<span class="prop-page-badge">Ejemplo</span>' : '')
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

    bindActions(d);
    document.title = esc(d.titulo) + ' | Lofti';
  }

  function safeReturnUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (url.indexOf('//') === 0 || url.indexOf('://') !== -1) return null;
    if (url.charAt(0) !== '/') return null;
    return url;
  }

  function requireAuthAction(action) {
    var role = null;
    try { role = localStorage.getItem('lofti-role'); } catch(e) {}
    if (role) {
      action();
    } else {
      var ret = safeReturnUrl(location.pathname + location.search);
      var url = 'registro.html';
      if (ret) url += '?return=' + encodeURIComponent(ret);
      window.location.href = url;
    }
  }

  function bindActions(d) {
    var applyBtn = document.getElementById('prop-page-apply');
    if (applyBtn) {
      applyBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          if (!d.id) {
            if (typeof loftiToast === 'function') loftiToast('Propiedad sin ID.');
            return;
          }
          applyBtn.disabled = true;
          fetch('/api/applications', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': _csrf() },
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

    var contactBtn = document.getElementById('prop-page-contact');
    if (contactBtn) {
      contactBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          if (!d.id) {
            if (typeof loftiToast === 'function') loftiToast('Propiedad sin ID.');
            return;
          }
          var msg = prompt('Escribe un mensaje al dueño:');
          if (!msg || !msg.trim()) return;
          fetch('/api/conversations', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': _csrf() },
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
    }

    var visitBtn = document.getElementById('prop-page-visit');
    if (visitBtn) {
      visitBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          if (typeof loftiToast === 'function') loftiToast('Las visitas se coordinan después de que tu postulación sea aceptada.');
        });
      });
    }
  }
})();
