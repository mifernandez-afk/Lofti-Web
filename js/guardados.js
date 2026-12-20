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

  /* Una sola línea de atributos, con las palabras enteras. «2D 1B» obliga a
     descifrar dos abreviaturas que no ahorran ni una línea. */
  function atributos(p) {
    var partes = [p.piezas + (Number(p.piezas) === 1 ? ' dormitorio' : ' dormitorios')];
    if (p.banos != null) partes.push(p.banos + (Number(p.banos) === 1 ? ' baño' : ' baños'));
    if (p.m2) partes.push(p.m2 + ' m²');
    return partes.join(' · ');
  }

  /* Gastos comunes en cero no son gastos comunes sin declarar: en el segundo
     caso el inquilino va a pagar algo que esta ficha no dice, así que la
     cifra de arriba no puede llamarse «total». */
  function precioDe(q) {
    if (!q) return { etiqueta: 'Sin arriendo definido', monto: null, desglose: '' };
    var gcSinInformar = q.gastosComunesClp === null;
    var desglose = fmt(q.rentClp) + ' de arriendo + ' + fmt(q.tenantFeeClp) + ' de Lofti';
    if (gcSinInformar) desglose += '. Gastos comunes sin informar.';
    else if (q.gastosComunesClp === 0) desglose += '. Sin gastos comunes.';
    else desglose += ' + ' + fmt(q.gastosComunesClp) + ' de gastos comunes.';
    return {
      etiqueta: gcSinInformar ? 'Costo mensual conocido' : 'Costo total mensual',
      monto: gcSinInformar ? q.tenantTotalClp : q.tenantTotalConGcClp,
      desglose: desglose
    };
  }

  function empty(title, body) {
    return '<div class="empty-state">'
      + '<div class="empty-state-icon"><svg width="32" height="32" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-heart"/></svg></div>'
      + '<h2 class="h3">' + esc(title) + '</h2>'
      + '<p>' + esc(body) + '</p>'
      + '<a href="vivienda.html" class="btn btn-brand btn-sm">Buscar vivienda</a>'
      + '</div>';
  }

  /* Quitar de guardados no avisa a nadie y no se puede volver atrás con el
     botón del navegador: un deshacer evita tener que buscar la vivienda otra
     vez. El aviso vive fuera de la lista para que al volver a pintarla no se
     borre a sí mismo. */
  function pintarDeshacer(prop) {
    var host = document.getElementById('fav-undo');
    if (!host) return;
    if (!prop) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="fav-undo" role="status">'
      + '<span>Quitaste <strong>' + esc(prop.titulo) + '</strong> de guardados.</span>'
      + '<button type="button" class="btn btn-ghost btn-sm" id="fav-undo-btn">Deshacer</button>'
      + '</div>';
    var btn = document.getElementById('fav-undo-btn');
    btn.addEventListener('click', function () {
      SERVICE.toggleSave(prop.id);
      render();
      if (window.loftiToast) window.loftiToast('Vuelve a estar en guardados');
    });
    btn.focus();
  }

  function render(quitada) {
    pintarDeshacer(quitada || null);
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

      /* Misma jerarquía que la ficha: foto, comuna, atributos, costo total.
         Antes el título mandaba aquí y la comuna allá, y la misma vivienda
         se leía distinta en cada pantalla. */
      var pr = precioDe(q);

      return '<div class="fav-card" data-id="' + esc(p.id) + '">'
        + '<div class="exp-photo fav-card-photo">' + photo + '</div>'
        + '<div class="fav-card-body">'
          + '<p class="fav-card-comuna">' + esc(p.comuna) + '</p>'
          + '<h3>' + esc(p.titulo) + '</h3>'
          + '<p class="fav-card-attr">' + esc(atributos(p)) + '</p>'
          /* Manda el total y debajo va el desglose, igual que en el buscador:
             la renta arriba y el total abajo era el orden inverso, así que la
             misma vivienda mostraba una cifra aquí y otra en la lista. */
          + (pr.monto === null
            ? '<div class="fav-card-price">' + esc(pr.etiqueta) + '</div>'
            : '<p class="fav-card-etq">' + esc(pr.etiqueta) + '</p>'
              + '<div class="fav-card-price">' + fmt(pr.monto) + ' /mes</div>')
          + (pr.desglose ? '<p class="muted small">' + esc(pr.desglose) + '</p>' : '')
          + '<div class="fav-card-actions">'
            + '<a class="btn btn-brand btn-sm" href="propiedad?id=' + esc(p.id) + '" data-detail="' + esc(p.id) + '">Ver detalle</a>'
            + '<button type="button" class="fav-remove" data-remove="' + esc(p.id) + '">Quitar de guardados</button>'
          + '</div>'
        + '</div></div>';
    }).join('') + '</div>';

    Array.prototype.forEach.call(container.querySelectorAll('[data-remove]'), function (btn) {
      btn.addEventListener('click', function () {
        var id = this.dataset.remove;
        var prop = props.filter(function (p) { return String(p.id) === String(id); })[0];
        SERVICE.toggleSave(id);
        render(prop || null);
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
