/**
 * Captura en vivo desde la cámara del aparato.
 *
 * Qué resuelve y qué no. La única forma de crear una fotografía nueva en las
 * superficies inmobiliarias de Lofti es capturar un fotograma en vivo. Eso
 * reduce el uso de imágenes antiguas o editadas, y no lo impide: un navegador
 * ordinario no puede garantizar la procedencia de los píxeles. No se promete
 * «sin IA», «original garantizado» ni «foto tomada hoy» por usar la cámara.
 * Quien controla la evidencia es el servidor.
 *
 * Por qué no basta `<input type="file" capture="environment">`. En el teléfono
 * abre la cámara, pero es una sugerencia del navegador: el escritorio lo
 * ignora y muestra el selector de archivos, y hasta en el teléfono la persona
 * puede elegir una foto de la galería. Aquí se abre `getUserMedia` y el
 * fotograma sale de un canvas, nunca de un archivo.
 *
 * El contador `version` existe por las carreras. Entre pedir la cámara y
 * recibirla pasa tiempo: la persona puede cancelar, cerrar el diálogo o
 * cambiar de habitación. Cada apertura incrementa la versión, y un stream o
 * un fotograma que llega con versión vieja se descarta en lugar de guardarse
 * en el sitio equivocado.
 *
 * Este módulo solo habla con el aparato. Los estados de pantalla, el guardado
 * y las reglas de publicación son de quien lo usa.
 */
(function () {
  'use strict';

  /* Causas distintas, mensajes distintos. Decirle a alguien que bloqueó el
     permiso cuando lo bloqueó el sitio lo manda a buscar donde no está. */
  var MOTIVOS = {
    SIN_CONTEXTO_SEGURO: 'La cámara necesita una conexión segura (HTTPS). Abre Lofti desde su dirección habitual.',
    SIN_API: 'Este navegador no permite tomar fotografías desde la página.',
    NotAllowedError: 'No tenemos permiso para usar la cámara. Revisa los permisos del sitio en tu navegador.',
    NotFoundError: 'No encontramos ninguna cámara en este aparato.',
    NotReadableError: 'Otra aplicación está usando la cámara. Ciérrala y vuelve a intentarlo.',
    OverconstrainedError: 'No pudimos usar la cámara trasera. Prueba con otra cámara.',
    SecurityError: 'El navegador bloqueó la cámara en esta página.',
    AbortError: 'La cámara se interrumpió antes de empezar.',
    ESPERAR_VIDEO: 'La imagen todavía no está lista. Espera un momento y vuelve a tomarla.',
    SIN_FOTO: 'No pudimos guardar el fotograma. Vuelve a intentarlo.',
    CAPTURA_CANCELADA: 'La captura se canceló.'
  };

  function motivo(err) {
    if (!err) return 'No pudimos usar la cámara.';
    return MOTIVOS[err.name] || MOTIVOS[err.message] || 'No pudimos usar la cámara.';
  }

  /* Política de permisos del sitio, cuando el navegador la expone. Permite
     distinguir «lo bloqueó el sitio» de «lo bloqueó la persona» antes de
     pedir nada. */
  function permitidaPorElSitio() {
    try {
      if (document.featurePolicy && document.featurePolicy.allowsFeature) {
        return document.featurePolicy.allowsFeature('camera');
      }
      if (document.permissionsPolicy && document.permissionsPolicy.allowsFeature) {
        return document.permissionsPolicy.allowsFeature('camera');
      }
    } catch (e) { /* el navegador no la expone */ }
    return null; // no se sabe
  }

  function crearCamara(video, opciones) {
    var opts = opciones || {};
    var stream = null;
    var version = 0;
    var listo = false;
    var escuchas = [];
    var avisar = typeof opts.onEstado === 'function' ? opts.onEstado : function () {};

    function enlazar(obj, evento, fn) {
      obj.addEventListener(evento, fn);
      escuchas.push(function () { obj.removeEventListener(evento, fn); });
    }

    function soltarEscuchas() {
      for (var i = 0; i < escuchas.length; i++) escuchas[i]();
      escuchas = [];
    }

    function cerrar() {
      version++;
      listo = false;
      soltarEscuchas();
      if (stream) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        stream = null;
      }
      try {
        video.pause();
        video.srcObject = null;
      } catch (e) { /* el elemento ya no está en el documento */ }
      avisar('cerrada');
    }

    function abrir() {
      cerrar();
      var intento = ++version;
      listo = false;

      if (!window.isSecureContext) {
        return Promise.reject(new Error('SIN_CONTEXTO_SEGURO'));
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.reject(new Error('SIN_API'));
      }
      if (permitidaPorElSitio() === false) {
        return Promise.reject(new Error('SecurityError'));
      }

      avisar('esperando-permiso');
      return navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: opts.facingMode || 'environment' } }
      }).then(function (nuevo) {
        /* Llegó tarde: la persona ya canceló o abrió otra captura. */
        if (intento !== version) {
          nuevo.getTracks().forEach(function (t) { t.stop(); });
          return false;
        }
        stream = nuevo;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.srcObject = nuevo;

        /* Si la pista termina sola —cámara desconectada, otra app la toma—
           hay que decirlo en lugar de dejar un recuadro negro. */
        var pista = nuevo.getVideoTracks()[0];
        if (pista) {
          enlazar(pista, 'ended', function () {
            if (intento === version) { cerrar(); avisar('interrumpida'); }
          });
        }
        /* El disparador no se habilita hasta que hay un fotograma de verdad. */
        enlazar(video, 'loadeddata', function () {
          if (intento === version) { listo = true; avisar('lista'); }
        });

        return video.play().then(function () {
          if (intento !== version) return false;
          if (video.readyState >= 2) { listo = true; avisar('lista'); }
          return true;
        });
      }).catch(function (error) {
        if (intento === version) cerrar();
        throw error;
      });
    }

    function capturar() {
      var intento = version;
      return new Promise(function (resolve, reject) {
        var w = video.videoWidth;
        var h = video.videoHeight;
        var pista = stream && stream.getVideoTracks()[0];
        if (!listo || !w || !h || video.readyState < 2 || !pista || pista.readyState !== 'live') {
          reject(new Error('ESPERAR_VIDEO'));
          return;
        }
        var canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        var ctx = canvas.getContext('2d');
        if (!ctx) {
          canvas.width = canvas.height = 0;
          reject(new Error('SIN_FOTO'));
          return;
        }
        /* Sin espejo: el resultado debe coincidir con lo que se ve. */
        ctx.drawImage(video, 0, 0, w, h);
        canvas.toBlob(function (b) {
          canvas.width = canvas.height = 0;
          if (intento !== version) { reject(new Error('CAPTURA_CANCELADA')); return; }
          if (!b) { reject(new Error('SIN_FOTO')); return; }
          resolve({ blob: b, width: w, height: h });
        }, 'image/jpeg', opts.calidad || 0.92);
      });
    }

    /* Una pestaña oculta o que se abandona no deja la cámara encendida. */
    function alOcultarse() {
      if (document.visibilityState === 'hidden') cerrar();
    }
    document.addEventListener('visibilitychange', alOcultarse);
    window.addEventListener('pagehide', cerrar);

    function destruir() {
      cerrar();
      document.removeEventListener('visibilitychange', alOcultarse);
      window.removeEventListener('pagehide', cerrar);
    }

    return {
      abrir: abrir,
      capturar: capturar,
      cerrar: cerrar,
      destruir: destruir,
      estaLista: function () { return listo; }
    };
  }

  window.LOFTI_CAMARA = {
    crear: crearCamara,
    motivo: motivo,
    permitidaPorElSitio: permitidaPorElSitio,
    disponible: function () {
      return !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }
  };
})();
