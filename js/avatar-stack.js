/**
 * Lofti — pila de caras de un grupo.
 *
 * En reposo las caras se solapan un tercio. Al pasar el ratón o al entrar con
 * el teclado, el grupo se abre a 6 px de separación con un rebote corto; cada
 * cara se levanta y crece un poco al pasar por encima, y muestra el nombre
 * arriba. La pila entera es una sola parada de tabulador: dentro se mueve con
 * las flechas, Inicio y Fin.
 *
 * Sin imágenes remotas. Las iniciales se dibujan a partir del nombre: el
 * único origen externo del sitio son las teselas de OpenFreeMap. Los nombres
 * vienen de js/demo-fixtures.js, el elenco de la demostración; aquí no se
 * inventa gente.
 */
(function () {
  'use strict';

  var esc = window._esc || function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  /* Primera letra del nombre y primera del último apellido. */
  function iniciales(nombre) {
    var partes = String(nombre || '').trim().split(/\s+/);
    partes = partes.filter(function (p) { return p; });
    if (!partes.length) return '?';
    return (partes[0].charAt(0)
      + (partes.length > 1 ? partes[partes.length - 1].charAt(0) : '')).toUpperCase();
  }

  function cara(p, i, clase) {
    var nombre = p.name || p.nombre || '';
    var sigla = p.initials || iniciales(nombre);
    var leido = p.lectura || (nombre + (p.nota ? ', ' + p.nota : ''));
    return '<span class="av-stack-item' + (clase ? ' ' + clase : '') + '" role="listitem"'
      + ' tabindex="' + (i === 0 ? '0' : '-1') + '" style="--i:' + i + '">'
      + '<span class="av-stack-face" aria-hidden="true">' + esc(sigla) + '</span>'
      + '<span class="av-stack-name" aria-hidden="true">' + esc(nombre) + '</span>'
      + '<span class="vh">' + esc(leido) + '</span>'
      + '</span>';
  }

  /* personas: [{ name, initials?, nota?, hueco? }]. Con hueco:true la cara es
     un lugar todavía libre del grupo, no una persona. */
  function html(personas, opts) {
    opts = opts || {};
    personas = (personas || []).filter(function (p) { return p && (p.name || p.nombre); });
    if (!personas.length) return '';
    var max = opts.max || 4;
    var visibles = personas.slice(0, max);
    var resto = personas.slice(max);
    var out = '<div class="av-stack" role="list" aria-label="'
      + esc(opts.label || 'Integrantes del grupo') + '">';
    visibles.forEach(function (p, i) {
      out += cara(p, i, p.hueco ? 'av-stack-item--hueco' : '');
    });
    if (resto.length) {
      var nombres = resto.map(function (p) { return p.name || p.nombre; }).join(', ');
      out += cara({ name: nombres, initials: '+' + resto.length,
        lectura: resto.length + ' más: ' + nombres }, visibles.length, 'av-stack-more');
    }
    return out + '</div>';
  }

  /* Tabulador rodante: una sola parada por pila, y dentro las flechas. */
  document.addEventListener('keydown', function (e) {
    var it = e.target && e.target.closest ? e.target.closest('.av-stack-item') : null;
    if (!it) return;
    var lista = Array.prototype.slice.call(it.parentNode.querySelectorAll('.av-stack-item'));
    var i = lista.indexOf(it), j;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(lista.length - 1, i + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1);
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = lista.length - 1;
    else return;
    e.preventDefault();
    lista.forEach(function (x) { x.setAttribute('tabindex', '-1'); });
    lista[j].setAttribute('tabindex', '0');
    lista[j].focus();
  });

  window.LOFTI_AVATARES = { html: html, iniciales: iniciales };
})();
