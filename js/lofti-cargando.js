/**
 * El cargador de Lofti: las ventanas del edificio se encienden.
 *
 * La idea original era trazar el contorno del logo, como se dibuja a mano.
 * Eso necesita el logotipo en SVG y Lofti solo tiene img/principal.png: un
 * contorno inventado no sería el logo, sería un parecido.
 *
 * Lo que sí está en la marca es el edificio. La «fti» del logotipo son dos
 * bloques de ventanas olivas, y una casa que se ilumina mientras esperas dice
 * lo mismo que el trazo sin falsificar nada. Las ventanas se encienden una a
 * una, en orden.
 *
 * Qué NO hace. No mide el progreso real ni finge medirlo: una barra que
 * avanza sola hasta el 90 % y se queda ahí miente. Esto solo ocupa el espacio
 * mientras algo verdadero termina, y quien lo llama decide cuándo se va.
 *
 * Con prefers-reduced-motion las ventanas se quedan encendidas, quietas.
 */
(function () {
  'use strict';

  var VENTANAS = 9;   /* 3 × 3, como el bloque del logotipo */

  /**
   * Pinta el cargador dentro de un elemento.
   * @param {Element} host  dónde va
   * @param {string} texto  qué se está esperando, en palabras de la persona
   * @returns {{quitar: function}} para retirarlo cuando el trabajo termina
   */
  function mostrar(host, texto) {
    if (!host) return { quitar: function () {} };

    var caja = document.createElement('div');
    caja.className = 'lf-cargando';
    /* role=status para que un lector de pantalla anuncie la espera; el dibujo
       en sí no se lee, solo el texto. */
    caja.setAttribute('role', 'status');

    var edificio = document.createElement('div');
    edificio.className = 'lf-cargando-edificio';
    edificio.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < VENTANAS; i++) {
      var v = document.createElement('span');
      v.className = 'lf-cargando-ventana';
      /* El retraso sale del índice, no de un temporizador: la animación la
         lleva el CSS y no hay nada que limpiar si esto se quita a medias. */
      v.style.animationDelay = (i * 110) + 'ms';
      edificio.appendChild(v);
    }
    caja.appendChild(edificio);

    var p = document.createElement('p');
    p.className = 'lf-cargando-texto';
    p.textContent = texto || 'Un momento';
    caja.appendChild(p);

    host.appendChild(caja);

    return {
      quitar: function () {
        if (caja.parentNode) caja.parentNode.removeChild(caja);
      }
    };
  }

  window.LOFTI_CARGANDO = { mostrar: mostrar };
})();
