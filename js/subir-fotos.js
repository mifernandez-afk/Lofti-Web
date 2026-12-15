/**
 * Fotografías del aviso, tomadas en vivo.
 *
 * Antes esta pantalla recibía archivos: clic, arrastre y selector del sistema.
 * Eso permitía publicar una vivienda con fotografías de otra, de un catálogo o
 * de hace cinco años, y era la última superficie inmobiliaria de Lofti que lo
 * permitía. Ahora el único origen es un fotograma de la cámara del aparato.
 *
 * Lo que esto consigue y lo que no. Reduce el uso de imágenes antiguas o
 * ajenas. No lo impide: un navegador ordinario no puede acreditar la
 * procedencia de los píxeles. Por eso la pantalla no promete «sin IA»,
 * «original garantizado», «inmueble verificado» ni «foto tomada hoy». Quien
 * controla la evidencia es el servidor, y todavía no lo hace.
 *
 * Las fotografías se guardan como Blob en IndexedDB, por dataset, igual que en
 * el estado del inmueble. No se guardan como data URL dentro de localStorage:
 * eso reventaba la cuota y la pantalla decía que había guardado.
 */
(function () {
  'use strict';

  var MAX_FOTOS = 10;

  var zona = document.getElementById('upload-zone');
  var galeria = document.getElementById('upload-gallery');
  var cuenta = document.getElementById('upload-count');
  if (!zona || !galeria) return;

  var SESSION = window.LOFTI_SESSION;
  var fotos = [];

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }
  function datasetId() { return SESSION && SESSION.isDemo() ? SESSION.datasetId() : 'sin-sesion'; }
  var RECURSO = 'aviso-nuevo';

  /* Identificador de la fotografía. crypto.getRandomValues, no Math.random:
     no es un token de seguridad, pero no cuesta nada hacerlo bien. */
  function nuevoId() {
    var a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return 'f-' + a[0].toString(36) + a[1].toString(36);
  }

  function refrescar() {
    if (!window.LOFTI_FOTOS || !window.LOFTI_FOTOS.disponible()) {
      galeria.innerHTML = '<p class="muted">Este navegador no puede guardar fotografías en la demostración.</p>';
      return Promise.resolve();
    }
    return window.LOFTI_FOTOS.listar(datasetId(), RECURSO).then(function (lista) {
      fotos = lista.sort(function (a, b) { return (a.tomadaEl || 0) - (b.tomadaEl || 0); });
      pintar();
    });
  }

  function pintar() {
    if (cuenta) cuenta.textContent = fotos.length ? fotos.length + ' de ' + MAX_FOTOS + ' fotografías' : '';

    if (!fotos.length) {
      galeria.innerHTML = '';
      return;
    }

    galeria.innerHTML = fotos.map(function (f, i) {
      var portada = i === 0;
      return '<div class="upload-thumb' + (portada ? ' upload-thumb--cover' : '') + '">'
        + '<img src="' + esc(f.url) + '" alt="' + esc(f.espacio || 'Fotografía del aviso') + '">'
        + (portada ? '<span class="upload-cover-badge">Portada</span>' : '')
        + '<div class="upload-thumb-actions">'
        + '<button type="button" class="upload-delete" data-del="' + esc(f.id) + '">Eliminar</button>'
        + '</div></div>';
    }).join('');

    galeria.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        window.LOFTI_FOTOS.borrar(b.dataset.del)
          .then(refrescar)
          .then(function () { toast('Fotografía eliminada.'); })
          .catch(function () { toast('No pudimos eliminar la fotografía.'); });
      });
    });
  }

  function guardar(blob) {
    if (fotos.length >= MAX_FOTOS) {
      return Promise.reject(new Error('Ya tienes ' + MAX_FOTOS + ' fotografías.'));
    }
    return window.LOFTI_FOTOS.guardar(datasetId(), RECURSO, nuevoId(), blob, {
      tomadaEl: Date.now(),
      /* De la cámara de este aparato, en esta sesión. No dice más que eso. */
      origen: 'captura-en-vivo'
    }).then(refrescar).then(function () { toast('Fotografía tomada.'); })
      .catch(function (e) {
        throw new Error(e && e.message === 'SIN_ESPACIO'
          ? 'No queda espacio en este navegador para más fotografías.'
          : 'No pudimos guardar la fotografía.');
      });
  }

  function tomar() {
    if (!window.LOFTI_CAMARA_DIALOGO) { toast('La cámara no está disponible.'); return; }
    if (fotos.length >= MAX_FOTOS) { toast('Ya tienes ' + MAX_FOTOS + ' fotografías.'); return; }
    window.LOFTI_CAMARA_DIALOGO.abrir({
      titulo: 'Fotografía del aviso',
      volverA: zona,
      onGuardar: guardar
    });
  }

  zona.addEventListener('click', tomar);
  zona.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tomar(); }
  });

  refrescar();
})();
