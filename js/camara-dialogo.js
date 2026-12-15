/**
 * Diálogo de captura, compartido por las pantallas que toman fotografías.
 *
 * Estaba escrito dentro de js/estado-inmueble.js. Al aparecer la segunda
 * pantalla con cámara —las fotografías de la vivienda— copiarlo habría dejado
 * dos diálogos que se separan con el tiempo: el arreglo de uno no llega al
 * otro. Vive aquí una sola vez.
 *
 * Estados: preparando, esperando permiso, lista, revisión, guardando y error.
 * No se guarda nada, ni en el servidor ni en el navegador, hasta que la
 * persona confirma; si descarta, no queda copia. Si el guardado falla, la
 * fotografía sigue en pantalla para reintentar.
 *
 * Uso:
 *   LOFTI_CAMARA_DIALOGO.abrir({
 *     titulo: 'Cocina',
 *     volverA: boton,                       // recupera el foco al cerrar
 *     onGuardar: function (blob) { ... }    // promesa; al resolver, cierra
 *   });
 *
 * Depende de js/camara.js y, si está, de js/modal-trap.js.
 */
(function () {
  'use strict';

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }


  function abrir(opciones) {
    var o = opciones || {};
    var titulo = String(o.titulo || 'Tomar fotografía');
    var volverA = o.volverA || null;   // elemento que recupera el foco al cerrar
    var ov = document.createElement('div');
    ov.className = 'modal-ov estado-cam-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', titulo);
    ov.innerHTML =
      '<div class="modal estado-cam">'
      + '<h2 class="estado-cam-tit">' + esc(titulo) + '</h2>'
      + '<p class="estado-cam-estado" id="cam-estado" role="status">Preparando la cámara…</p>'
      + '<div class="estado-cam-vista">'
      + '<video id="cam-video" playsinline muted aria-label="Vista de la cámara"></video>'
      + '<img id="cam-previa" alt="Fotografía recién tomada" hidden>'
      + '</div>'
      + '<div class="estado-cam-botones">'
      + '<button type="button" class="btn btn-brand" id="cam-disparar" disabled>Tomar</button>'
      + '<button type="button" class="btn btn-brand" id="cam-usar" hidden>Usar foto</button>'
      + '<button type="button" class="btn btn-ghost" id="cam-repetir" hidden>Repetir</button>'
      + '<button type="button" class="btn btn-ghost" id="cam-cerrar">Cancelar</button>'
      + '</div></div>';
    document.body.appendChild(ov);

    var vid = ov.querySelector('#cam-video');
    var previa = ov.querySelector('#cam-previa');
    var txt = ov.querySelector('#cam-estado');
    var bDisparar = ov.querySelector('#cam-disparar');
    var bUsar = ov.querySelector('#cam-usar');
    var bRepetir = ov.querySelector('#cam-repetir');
    var bCerrar = ov.querySelector('#cam-cerrar');

    var tomada = null;   // { blob, width, height }
    var urlPrevia = null;
    var guardando = false;

    function decir(m) { txt.textContent = m; }

    var cam = window.LOFTI_CAMARA.crear(vid, {
      onEstado: function (e) {
        if (e === 'esperando-permiso') decir('Esperando tu permiso para usar la cámara…');
        else if (e === 'lista') { decir('Encuadra el espacio y toma la fotografía.'); bDisparar.disabled = false; }
        else if (e === 'interrumpida') { decir('La cámara se interrumpió.'); bDisparar.disabled = true; }
      }
    });

    function limpiarPrevia() {
      if (urlPrevia) { URL.revokeObjectURL(urlPrevia); urlPrevia = null; }
      previa.removeAttribute('src');
      previa.hidden = true;
    }

    function cerrar() {
      cam.destruir();
      limpiarPrevia();
      tomada = null;
      if (window._modalTrap) window._modalTrap.close(ov);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (volverA && typeof volverA.focus === 'function') volverA.focus();
    }

    function aRevision(foto) {
      tomada = foto;
      limpiarPrevia();
      urlPrevia = URL.createObjectURL(foto.blob);
      previa.src = urlPrevia;
      previa.hidden = false;
      vid.hidden = true;
      bDisparar.hidden = true;
      bUsar.hidden = false;
      bRepetir.hidden = false;
      decir('Revisa la fotografía. Si no se ve bien, repítela.');
      bUsar.focus();
    }

    function aEncuadre() {
      limpiarPrevia();
      tomada = null;
      vid.hidden = false;
      bDisparar.hidden = false;
      bUsar.hidden = true;
      bRepetir.hidden = true;
      bDisparar.disabled = !cam.estaLista();
      decir(cam.estaLista() ? 'Encuadra el espacio y toma la fotografía.' : 'Preparando la cámara…');
      bDisparar.focus();
    }

    bDisparar.addEventListener('click', function () {
      bDisparar.disabled = true;
      cam.capturar().then(aRevision).catch(function (e) {
        decir(window.LOFTI_CAMARA.motivo(e));
        bDisparar.disabled = !cam.estaLista();
      });
    });

    bRepetir.addEventListener('click', aEncuadre);
    bCerrar.addEventListener('click', function () { if (!guardando) cerrar(); });

    bUsar.addEventListener('click', function () {
      /* Dos toques seguidos no deben guardar dos veces. */
      if (guardando || !tomada) return;
      guardando = true;
      bUsar.disabled = true;
      bRepetir.disabled = true;
      decir('Guardando…');
      /* La cámara se apaga al pasar a guardar: no hace falta seguir
         encendida y gasta batería. */
      cam.cerrar();

      /* Quien usa el diálogo decide qué hacer con el fotograma. Si su
         promesa falla, la foto sigue en pantalla para reintentar: no se
         pierde por un error de guardado. */
      Promise.resolve(o.onGuardar(tomada.blob, tomada))
        .then(function () { cerrar(); })
        .catch(function (e) {
          guardando = false;
          bUsar.disabled = false;
          bRepetir.disabled = false;
          decir(e.message || 'No pudimos guardar la fotografía.');
        });
    });

    if (window._modalTrap) window._modalTrap.open(ov, bCerrar);

    cam.abrir().catch(function (e) {
      decir(window.LOFTI_CAMARA.motivo(e));
      bDisparar.hidden = true;
    });
  }

  window.LOFTI_CAMARA_DIALOGO = { abrir: abrir };
})();
