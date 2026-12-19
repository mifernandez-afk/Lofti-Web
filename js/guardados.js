(function() {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  var container = document.getElementById('fav-list');
  var countEl = document.getElementById('fav-count');
  if (!container) return;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  function empty(title, body) {
    return '<div class="empty-state">'
      + '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-heart"/></svg></div>'
      + '<h2 class="h3">' + esc(title) + '</h2>'
      + '<p>' + esc(body) + '</p>'
      + '<a href="vivienda.html" class="btn btn-brand btn-sm">Buscar vivienda</a>'
      + '</div>';
  }

  function render() {
    if (!isDemo) {
      if (countEl) countEl.textContent = '';
      container.innerHTML = empty('Disponible al iniciar sesión',
        'Tus propiedades guardadas quedan en tu cuenta.');
      return;
    }

    var props = SERVICE.savedProperties();

    if (props.length === 0) {
      if (countEl) countEl.textContent = '';
      container.innerHTML = empty('Todavía no guardas ninguna',
        'Cuando una vivienda te interese, guárdala y la encuentras acá.');
      return;
    }

    if (countEl) {
      countEl.textContent = props.length + (props.length === 1 ? ' propiedad guardada' : ' propiedades guardadas');
    }

    container.innerHTML = '<div class="fav-grid">' + props.map(function (p) {
      var q = SERVICE.quoteOrNull(p.precio, 'debit', p.gastosComunes);
      /* Las fotos del catálogo son { src, alt }, no cadenas. */
      var first = (p.photos && p.photos[0]) || null;
      var photo = first
        ? '<img class="exp-img" src="' + esc(first.src || first) + '" alt="' + esc(first.alt || '') + '" loading="lazy">'
        : '<div class="exp-img exp-img--none" aria-hidden="true"><svg class="i" width="32" height="32"><use href="#i-house"/></svg></div>';

      return '<div class="fav-card" data-id="' + esc(p.id) + '">'
        + '<div class="exp-photo fav-card-photo">' + photo + '</div>'
        + '<div class="fav-card-body">'
          + '<h3>' + esc(p.titulo) + '</h3>'
          + '<p class="muted">' + esc(p.comuna) + ' · ' + esc(p.piezas) + 'D '
            + esc(p.banos) + 'B' + (p.m2 ? ' · ' + esc(p.m2) + ' m²' : '') + '</p>'
          /* Manda el total y debajo va el desglose, igual que en el buscador:
             la renta arriba y el total abajo era el orden inverso, así que la
             misma vivienda mostraba una cifra aquí y otra en la lista. */
          + '<div class="fav-card-price">'
            + (q ? fmt(q.tenantTotalConGcClp !== null ? q.tenantTotalConGcClp : q.tenantTotalClp) + ' /mes'
                 : 'Sin arriendo definido')
          + '</div>'
          + (q
            ? '<p class="muted small">' + fmt(q.rentClp) + ' de arriendo + '
                + fmt(q.tenantFeeClp) + ' de Lofti'
                + (q.gastosComunesClp ? ' + ' + fmt(q.gastosComunesClp) + ' de gastos comunes' : '')
                + '</p>'
            : '')
          + '<div class="fav-card-actions">'
            + '<a class="btn btn-brand btn-sm" href="propiedad?id=' + esc(p.id) + '" data-detail="' + esc(p.id) + '">Ver detalle</a>'
            + '<button type="button" class="fav-remove" data-remove="' + esc(p.id) + '">Quitar de guardados</button>'
          + '</div>'
        + '</div></div>';
    }).join('') + '</div>';

    Array.prototype.forEach.call(container.querySelectorAll('[data-remove]'), function (btn) {
      btn.addEventListener('click', function () {
        SERVICE.toggleSave(this.dataset.remove);
        render();
      });
    });

    /* Algunos servidores de desarrollo pierden la query al reescribir la URL. */
    Array.prototype.forEach.call(container.querySelectorAll('[data-detail]'), function (a) {
      a.addEventListener('click', function () {
        try { localStorage.setItem('lofti-prop-detail', JSON.stringify({ id: Number(this.dataset.detail) })); } catch (e) {}
      });
    });
  }

  render();
})();
