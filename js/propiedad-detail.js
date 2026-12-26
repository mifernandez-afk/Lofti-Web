(function() {
  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  var TIPO_LABEL = window.LOFTI_PROPERTY_TYPES || { departamento: 'Departamento', casa: 'Casa', habitacion: 'Pieza o habitación', estudio: 'Estudio' };
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var esc = function(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
  var _csrf = function() { var m = document.cookie.match(/(?:^|;\s*)lofti-csrf=([^;]*)/); return m ? decodeURIComponent(m[1]) : ''; };

  var API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '';

  var container = document.getElementById('prop-detail');
  if (!container) return;

  var params = new URLSearchParams(window.location.search);
  var propId = params.get('id');

  // Respaldo: localStorage (servidores de desarrollo que pierden la query)
  if (!propId) {
    try {
      var cached = JSON.parse(localStorage.getItem('lofti-prop-detail'));
      if (cached && cached.id) propId = cached.id;
    } catch(e) {}
  }

  function start() {
    if (!propId) { showNotFound(); return; }

    if (isDemo) {
      var p = SERVICE.property(propId);
      if (!p) { showNotFound(); return; }
      renderProperty(fromService(p), true);
      return;
    }

    container.innerHTML = '<p class="loading-placeholder">Cargando propiedad...</p>';

    fetch(API_BASE + '/api/properties/' + encodeURIComponent(propId))
      .then(function(r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function(p) {
        renderProperty({
          id: p.id, titulo: p.title, comuna: p.comuna, tipo: p.type, precio: p.price,
          piezas: p.rooms, m2: p.area || 0,
          bano: p.bathrooms === 1 ? '1 baño' : p.bathrooms + ' baños',
          desc: p.description, photo: (p.photos || [])[0] || null
        }, false);
      })
      .catch(function() {
        /* Sin servidor no se inventan datos: se dice que no se pudo cargar. */
        showError();
      });
  }

  function fromService(p) {
    return {
      id: p.id, titulo: p.titulo, comuna: p.comuna, sector: p.sector, tipo: p.tipo,
      /* `|| 0` convertía «sin informar» en «cero»: dos cosas distintas para
         quien va a pagar. Null se conserva y la ficha lo dice. */
      precio: p.precio, gastosComunes: p.gastosComunes == null ? null : p.gastosComunes,
      piezas: p.piezas, m2: p.m2,
      bano: p.banos === 1 ? '1 baño' : p.banos + ' baños',
      desc: p.descripcion,
      photo: (p.photos && p.photos.length) ? p.photos[0].src : null,
      status: p.status, ownerId: p.ownerId
    };
  }

  function showNotFound() {
    container.innerHTML = '<div class="empty-state">'
      + '<h2 class="h3">No encontramos esta vivienda</h2>'
      + '<p>Elige una desde el buscador.</p>'
      + '<a class="btn btn-brand" href="vivienda.html">Buscar vivienda</a></div>';
  }

  function showError() {
    container.innerHTML = '<div class="empty-state">'
      + '<h2 class="h3">No pudimos cargar esta vivienda</h2>'
      + '<p>Vuelve a intentarlo en unos minutos.</p>'
      + '<a class="btn btn-ghost" href="vivienda.html">Volver al buscador</a></div>';
  }

  /* ── Estado del inquilino frente a esta vivienda ─────────────────────── */
  function myState(d) {
    if (!isDemo) return null;
    var app = SERVICE.myApplications().filter(function (a) {
      return a.propertyId === d.id && a.tenantId === SESSION.userId();
    })[0] || null;
    var conv = SERVICE.myConversations().filter(function (c) { return c.propertyId === d.id; })[0] || null;
    var visit = SERVICE.myVisits().filter(function (v) {
      return v.propertyId === d.id && v.status === 'scheduled';
    })[0] || null;
    return { application: app, conversation: conv, visit: visit, saved: SERVICE.isSaved(d.id) };
  }

  var APP_LABEL = {
    app_sent: 'Postulación enviada. El propietario aún no la abre.',
    app_reviewing: 'El propietario está revisando tu postulación.',
    app_info_requested: 'El propietario te pidió información adicional.',
    app_accepted: 'Postulación aceptada. Revisa las condiciones del arriendo.',
    app_rejected: 'Esta postulación no prosperó.'
  };

  function renderProperty(d, demoFlag) {
    var tipoText = TIPO_LABEL[d.tipo] || d.tipo || '';
    var st = myState(d);
    var q = isDemo ? SERVICE.quoteOrNull(d.precio, 'debit', d.gastosComunes) : null;
    /* El total que se muestra incluye gastos comunes cuando estan declarados,
       igual que el buscador y guardados. Sin dato no se inventa la suma, y
       entonces la cifra no se llama «total»: falta algo que se paga igual. */
    var gcSinInformar = q ? q.gastosComunesClp === null : d.gastosComunes == null;
    var total = q ? (gcSinInformar ? q.tenantTotalClp : q.tenantTotalConGcClp)
                  : d.precio + window.LOFTI_TARIFAS.vigente().tenantFeeClp;
    var etiquetaTotal = gcSinInformar ? 'Costo mensual conocido' : 'Costo total mensual';
    var rented = d.status === 'rented';
    var mine = isDemo && d.ownerId === SESSION.userId();

    container.innerHTML =
      '<a href="vivienda.html" class="prop-back">&larr; Volver al buscador</a>'
      /* Recuadro de demostración retirado por decisión de la dueña. */
      + '<div class="prop-page-grid">'
        + '<div class="prop-page-photo' + (d.photo ? '' : ' prop-page-photo--empty') + '">'
          + (d.photo
              ? '<img src="' + esc(d.photo) + '" alt="' + esc(d.titulo) + '">'
              : '<span class="muted">Sin fotografías</span>')
        + '</div>'
        + '<div class="prop-page-info">'
          /* La comuna encabeza, igual que en guardados y en el buscador. */
          + '<p class="prop-page-comuna">'
            + esc(d.comuna) + (d.sector ? ' · ' + esc(d.sector) : '')
          + '</p>'
          + '<h1 class="prop-page-title">' + esc(d.titulo) + '</h1>'
          /* UNA línea de atributos. Dormitorios, baños y superficie salían
             aquí y otra vez en la tabla de datos; la tabla se queda con lo
             que esta línea no dice. */
          + '<p class="prop-page-meta">'
            + (tipoText ? esc(tipoText) + ' · ' : '')
            + d.piezas + (d.piezas > 1 ? ' dormitorios' : ' dormitorio')
            + ' · ' + esc(d.bano)
            + (d.m2 ? ' · ' + esc(d.m2) + ' m²' : '')
          + '</p>'
          /* La cifra grande es lo que se paga, igual que en el buscador y en
             guardados: antes la ficha encabezaba con la renta y la lista con
             el total, así que la misma vivienda decía dos números. Y el
             desglose se contradecía: sumaba los gastos comunes al total y en
             la misma frase decía que iban aparte. */
          + '<p class="prop-page-etq">' + etiquetaTotal + '</p>'
          + '<div class="prop-page-price">'
            + '<span class="prop-page-price-main">' + fmt(total) + '</span>'
            + '<span class="prop-page-price-per"> /mes</span>'
          + '</div>'
          + '<ul class="prop-page-desglose">'
            + '<li><span>Arriendo</span><b>' + fmt(d.precio) + '</b></li>'
            + '<li><span>Tarifa Lofti</span><b>' + fmt(window.LOFTI_TARIFAS.vigente().tenantFeeClp) + '</b></li>'
            + '<li><span>Gastos comunes</span><b>'
              + (gcSinInformar ? '<em class="prop-page-sininf">Sin informar</em>'
                 : d.gastosComunes === 0 ? '$0 · no tiene' : fmt(d.gastosComunes))
            + '</b></li>'
          + '</ul>'
          + '<div class="prop-page-divider"></div>'
          /* Tipo, comuna, dormitorios, baños y superficie ya están en la
             línea de atributos de arriba. Aquí queda lo que no está, más la
             superficie cuando nadie la declaró, que no son cero metros. */
          + '<div class="prop-page-details">'
            + item('Garantía', fmt(d.precio) + ' (1 mes)')
            + (d.m2 ? '' : item('Superficie', 'Sin indicar'))
          + '</div>'
          + '<div class="prop-page-divider"></div>'
          + (d.desc ? '<div class="prop-page-desc"><h3>Descripción</h3><p>' + esc(d.desc) + '</p></div>' : '')
          + stateBlock(st, rented, mine)
          + actionsBlock(st, rented, mine)
          + '<p class="prop-page-note">La garantía se acuerda directamente con el propietario. Lofti no la recibe ni la retiene.</p>'
        + '</div>'
      + '</div>';

    bindActions(d, st);
    document.title = d.titulo + ' | Lofti';
  }

  function humanDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return String(iso || '');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return Number(m[3]) + ' ' + months[Number(m[2]) - 1] + ' ' + m[1];
  }

  function item(label, value) {
    return '<div class="prop-page-detail-item"><span class="prop-page-detail-label">' + esc(label)
      + '</span><span class="prop-page-detail-value">' + esc(value) + '</span></div>';
  }

  function stateBlock(st, rented, mine) {
    if (mine) return '<p class="prop-page-status">Esta publicación es tuya.</p>';
    if (rented) return '<p class="prop-page-status">Esta vivienda ya está arrendada.</p>';
    if (!st) return '';
    var lines = [];
    if (st.application) lines.push(APP_LABEL[st.application.status] || st.application.status);
    if (st.visit) lines.push('Visita agendada para el ' + humanDate(st.visit.at) + (st.visit.time ? ' a las ' + st.visit.time : '') + '.');
    if (!lines.length) return '';
    return '<p class="prop-page-status">' + lines.map(esc).join(' ') + '</p>';
  }

  function actionsBlock(st, rented, mine) {
    if (mine || rented) {
      return '<div class="prop-page-actions prop-page-actions--sola"><a class="btn btn-ghost" href="vivienda.html">Ver otras viviendas</a></div>';
    }
    var canApply = !st || !st.application || st.application.status === 'app_rejected';
    var html = '<div class="prop-page-actions">';
    if (canApply) {
      html += '<button type="button" class="btn btn-brand" id="prop-page-apply">Postular a esta vivienda</button>';
    } else {
      html += '<a class="btn btn-brand" href="negociacion.html">Ver mi postulación</a>';
    }
    html += (st && st.conversation)
      ? '<a class="btn btn-ghost" href="mensajes?conv=' + encodeURIComponent(st.conversation.id) + '">Seguir la conversación</a>'
      : '<button type="button" class="btn btn-ghost" id="prop-page-contact">Escribir al propietario</button>';
    if (!st || !st.visit) {
      html += '<button type="button" class="btn btn-ghost" id="prop-page-visit">Agendar visita</button>';
    }
    html += '<button type="button" class="btn btn-ghost" id="prop-page-save">'
      + (st && st.saved ? 'Quitar de guardados' : 'Guardar') + '</button>';
    return html + '</div>';
  }

  function safeReturnUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (url.indexOf('//') === 0 || url.indexOf('://') !== -1) return null;
    if (url.charAt(0) !== '/') return null;
    return url;
  }

  function requireAuthAction(action) {
    if (SESSION && SESSION.role()) { action(); return; }
    var ret = safeReturnUrl(location.pathname + location.search);
    window.location.href = 'registro.html' + (ret ? '?return=' + encodeURIComponent(ret) : '');
  }

  function toast(msg) { if (typeof loftiToast === 'function') loftiToast(msg, 3000); }

  function bindActions(d) {
    var applyBtn = document.getElementById('prop-page-apply');
    var contactBtn = document.getElementById('prop-page-contact');
    var visitBtn = document.getElementById('prop-page-visit');
    var saveBtn = document.getElementById('prop-page-save');

    if (saveBtn) {
      saveBtn.addEventListener('click', function() {
        if (!isDemo) { toast('Disponible al iniciar sesión.'); return; }
        SERVICE.toggleSave(d.id);
        renderProperty(d, true);
      });
    }

    if (applyBtn) {
      applyBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          if (isDemo) {
            var r = SERVICE.createApplication(d.id);
            if (!r.ok) { toast(r.error); return; }
            toast('Postulación enviada.');
            renderProperty(d, true);
            return;
          }
          applyBtn.disabled = true;
          fetch('/api/applications', {
            method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json', 'x-csrf-token': _csrf() },
            body: JSON.stringify({ propertyId: d.id })
          })
          .then(function(r) { return r.json().then(function(b) { return { ok: r.ok, status: r.status, body: b }; }); })
          .then(function(res) {
            if (res.ok) toast('Postulación enviada.');
            else if (res.status === 409) toast('Ya postulaste a esta vivienda.');
            else toast(res.body.error || 'No pudimos enviar la postulación.');
            applyBtn.disabled = false;
          })
          .catch(function() { toast('Sin conexión con el servidor.'); applyBtn.disabled = false; });
        });
      });
    }

    if (contactBtn) {
      function startConversation() {
        var msg = prompt('Escribe tu mensaje al propietario:');
        if (!msg || !msg.trim()) return;
        if (isDemo) {
          var r = SERVICE.openConversation(d.id, msg.trim());
          if (!r.ok) { toast(r.error); return; }
          window.location.href = 'mensajes?conv=' + encodeURIComponent(r.conversation.id);
          return;
        }
        fetch('/api/conversations', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': _csrf() },
          body: JSON.stringify({ propertyId: d.id, message: msg.trim() })
        })
        .then(function(r) { return r.json().then(function(b) { return { ok: r.ok, body: b }; }); })
        .then(function(res) { toast(res.ok ? 'Mensaje enviado.' : (res.body.error || 'No pudimos enviar el mensaje.')); })
        .catch(function() { toast('Sin conexión con el servidor.'); });
      }

      contactBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          /* El chat se abre después de la verificación de identidad, que es lo
             que dice la propia pantalla y lo que afirma `docs/seguridad.html`.
             No hay proveedor KYC conectado: el modal lo declara y deja seguir
             en modo demostración. Cuando lo haya, aquí es donde se exige. */
          if (typeof window.openKYC === 'function') {
            window.openKYC(d, startConversation);
            return;
          }
          startConversation();
        });
      });
    }

    if (visitBtn) {
      visitBtn.addEventListener('click', function() {
        requireAuthAction(function() {
          if (!isDemo) { toast('Las visitas se coordinan desde tu panel.'); return; }
          abreFormularioVisita(d, visitBtn);
        });
      });
    }
  }
  /* Un formulario con los campos de fecha y hora del navegador. Antes eran
     dos window.prompt() encadenados que pedían teclear «AAAA-MM-DD» a mano;
     donde el navegador no los admite, la acción lanzaba «prompt() is not
     supported» y pedir una visita era imposible. */
  function abreFormularioVisita(d, btn) {
    if (document.getElementById('visita-form')) {
      var yaAbierto = document.getElementById('visita-dia');
      if (yaAbierto) yaAbierto.focus();
      return;
    }
    var hoy = new Date();
    var min = hoy.getFullYear() + '-'
      + String(hoy.getMonth() + 1).padStart(2, '0') + '-'
      + String(hoy.getDate()).padStart(2, '0');

    var f = document.createElement('form');
    f.id = 'visita-form';
    f.className = 'prop-visita';
    f.noValidate = true;
    f.innerHTML =
        '<p class="prop-visita-t">¿Cuándo quieres visitarla?</p>'
      + '<div class="prop-visita-campos">'
      +   '<div><label for="visita-dia">Día</label>'
      +   '<input type="date" id="visita-dia" min="' + min + '" required'
      +   ' aria-describedby="visita-error"></div>'
      +   '<div><label for="visita-hora">Hora <span class="muted">(opcional)</span></label>'
      +   '<input type="time" id="visita-hora"></div>'
      + '</div>'
      + '<p class="prop-visita-error" id="visita-error" role="status" aria-live="polite"></p>'
      + '<div class="prop-visita-acciones">'
      +   '<button type="submit" class="btn btn-brand btn-sm">Pedir la visita</button>'
      +   '<button type="button" class="btn btn-ghost btn-sm" data-cancelar>Cancelar</button>'
      + '</div>';

    btn.parentNode.insertAdjacentElement('afterend', f);
    btn.setAttribute('aria-expanded', 'true');
    var dia = document.getElementById('visita-dia');
    var hora = document.getElementById('visita-hora');
    var err = document.getElementById('visita-error');
    dia.focus();

    function cierra() {
      btn.setAttribute('aria-expanded', 'false');
      f.remove();
      btn.focus();
    }
    f.querySelector('[data-cancelar]').addEventListener('click', cierra);
    f.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); cierra(); }
    });
    dia.addEventListener('input', function () { err.textContent = ''; });

    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!dia.value) {
        err.textContent = 'Elige un día.';
        dia.setAttribute('aria-invalid', 'true');
        dia.focus();
        return;
      }
      dia.removeAttribute('aria-invalid');
      var r = SERVICE.requestVisit(d.id, dia.value, hora.value || '');
      if (!r.ok) { err.textContent = r.error; return; }
      f.remove();
      btn.setAttribute('aria-expanded', 'false');
      /* Nadie confirma nada: requestVisit la deja anotada y no hay pantalla
         del propietario que la acepte. Decir «el propietario la confirmará»
         prometía un paso que la demostración no tiene. */
      toast('Visita pedida. En la demostración queda anotada; no se envía ningún aviso.');
      renderProperty(d, true);
    });
  }

  start();
})();
