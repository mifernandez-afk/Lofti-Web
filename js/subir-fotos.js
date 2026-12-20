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
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var fotos = [];

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }
  function datasetId() { return SESSION && SESSION.isDemo() ? SESSION.datasetId() : 'sin-sesion'; }
  /* Antes era la constante 'aviso-nuevo' para todos los borradores: las
     fotografías de un departamento reaparecían en el aviso del siguiente, y al
     publicar el segundo se publicaban las del primero. Ahora el recurso lleva
     dueño y propiedad, y sin propiedad esta pantalla no guarda nada. */
  var REGLAS = window.LOFTI_FOTOS_REGLAS;

  function propiedadDeLaURL() {
    try {
      return new URLSearchParams(location.search).get('propiedad') || '';
    } catch (e) { return ''; }
  }

  var propiedadId = propiedadDeLaURL();
  var RECURSO = null;
  try {
    RECURSO = REGLAS.recursoDeAviso(
      SESSION && SESSION.userId ? SESSION.userId() : '', propiedadId);
  } catch (e) {
    RECURSO = null;
  }

  /* Sin propiedad válida no hay dónde guardar: RECURSO es null y cada foto
     que se tomara se perdería al recargar. La zona dejaba igual de abierta
     la cámara. Ahora dice por qué no y lleva de vuelta a publicar. */
  if (!RECURSO) {
    zona.replaceWith(avisoSinPropiedad());
    if (galeria) galeria.hidden = true;
    var cuenta = document.getElementById('upload-count');
    if (cuenta) cuenta.hidden = true;
    return;
  }

  function avisoSinPropiedad() {
    var d = document.createElement('div');
    d.className = 'upload-sin-prop';
    d.innerHTML = '<p><strong>Todavía no hay un aviso al que agregar fotos.</strong></p>'
      + '<p class="muted">Las fotografías se guardan dentro del aviso de una propiedad '
      + 'concreta. Crea o abre el aviso y vuelve desde ahí: así no se mezclan con las de '
      + 'otra vivienda.</p>'
      + '<a class="btn btn-brand" href="publicar">Volver a publicar</a>';
    return d;
  }

  /* Identificador de la fotografía. crypto.getRandomValues, no Math.random:
     no es un token de seguridad, pero no cuesta nada hacerlo bien. */
  function nuevoId() {
    var a = new Uint32Array(2);
    crypto.getRandomValues(a);
    return 'f-' + a[0].toString(36) + a[1].toString(36);
  }

  /* Recorrido guiado. Los cinco primeros son los que pide el encargo; los tres
     últimos solo si la propiedad los tiene. Una pieza o un estudio no tienen
     por qué cumplir los cinco: por eso «cuando corresponda» se resuelve
     dejando saltar un ambiente, no quitándolo de la lista. */
  var AMBIENTES = [
    { clave: 'living',        nombre: 'Living o espacio principal', obligatorio: true },
    { clave: 'cocina',        nombre: 'Cocina',                     obligatorio: true },
    { clave: 'dormitorio',    nombre: 'Dormitorio',                 obligatorio: true },
    { clave: 'bano',          nombre: 'Baño',                       obligatorio: true },
    { clave: 'acceso',        nombre: 'Vista o acceso',             obligatorio: true },
    { clave: 'terraza',       nombre: 'Terraza',                    obligatorio: false },
    { clave: 'estacionamiento', nombre: 'Estacionamiento',          obligatorio: false },
    { clave: 'bodega',        nombre: 'Bodega',                     obligatorio: false }
  ];

  function ambiente(clave) {
    for (var i = 0; i < AMBIENTES.length; i++) {
      if (AMBIENTES[i].clave === clave) return AMBIENTES[i];
    }
    return null;
  }

  function tieneAmbiente(clave) {
    return fotos.some(function (f) { return f.espacio === clave; });
  }

  /** El siguiente ambiente obligatorio sin fotografía, o null si están todos. */
  function siguienteAmbiente() {
    for (var i = 0; i < AMBIENTES.length; i++) {
      if (AMBIENTES[i].obligatorio && !tieneAmbiente(AMBIENTES[i].clave)) return AMBIENTES[i];
    }
    return null;
  }

  /* Lo que el servicio necesita para decidir si el aviso se publica. Los Blob
     se quedan en IndexedDB; esto es solo la relación entre aviso y fotos, que
     es lo que tiene que persistir junto a la propiedad. */
  function sincronizarConElAviso() {
    if (!propiedadId || !SERVICE || !SERVICE.registrarFotosDeAviso) return;
    SERVICE.registrarFotosDeAviso(propiedadId, fotos.map(function (f) {
      return {
        id: f.id,
        espacio: f.espacio || null,
        portada: f.portada === true,
        tomadaEl: f.tomadaEl || null,
        origen: f.origen || null
      };
    }));
  }

  function refrescar() {
    if (!window.LOFTI_FOTOS || !window.LOFTI_FOTOS.disponible()) {
      galeria.innerHTML = '<p class="muted">Este navegador no puede guardar fotografías en la demostración.</p>';
      return Promise.resolve();
    }
    /* Sin borrador hay que pintar igual: es justo cuando toca explicar por
       qué esta pantalla no puede guardar nada. Antes salía aquí y la pantalla
       quedaba muda. */
    if (!RECURSO) { pintar(); return Promise.resolve(); }

    /* Leer las fotografías es leer blobs de IndexedDB, y con cinco o más
       imágenes de cámara se nota. La galería quedaba vacía mientras tanto, lo
       que se lee como «no hay fotos». El cargador se retira sí o sí: también
       si la lectura falla, porque un cargador eterno es peor que un error. */
    var espera = window.LOFTI_CARGANDO
      ? window.LOFTI_CARGANDO.mostrar(galeria, 'Buscando tus fotografías')
      : null;

    return window.LOFTI_FOTOS.listar(datasetId(), RECURSO).then(function (lista) {
      fotos = lista.sort(function (a, b) { return (a.tomadaEl || 0) - (b.tomadaEl || 0); });
      sincronizarConElAviso();
      pintar();
    })['catch'](function (e) {
      galeria.innerHTML = '<p class="muted">No se pudieron leer las fotografías guardadas '
        + 'en este navegador. Vuelve a abrir la página.</p>';
      throw e;
    })['finally'](function () {
      if (espera) espera.quitar();
    });
  }

  function pintar() {
    if (!RECURSO) {
      galeria.innerHTML = '<p class="muted">Esta pantalla necesita saber de qué propiedad son '
        + 'las fotografías. Empieza desde <a href="publicar">Publicar propiedad</a>.</p>';
      if (cuenta) cuenta.textContent = '';
      if (zona) { zona.setAttribute('aria-disabled', 'true'); zona.tabIndex = -1; }
      return;
    }

    var revision = REGLAS.revisarFotosDeAviso(fotos.map(function (f) {
      return { id: f.id, portada: f.portada === true };
    }));
    var pendiente = siguienteAmbiente();

    if (cuenta) {
      var partes = [fotos.length + ' de ' + MAX_FOTOS + ' fotografías'];
      if (!revision.ok && revision.faltan > 0) {
        partes.push('faltan ' + revision.faltan + ' para publicar');
      } else if (!revision.ok) {
        partes.push(revision.error);
      } else {
        partes.push('listo para publicar');
      }
      if (pendiente) partes.push('sigue: ' + pendiente.nombre.toLowerCase());
      cuenta.textContent = partes.join(' · ');
    }

    /* El recorrido: qué ambiente está cubierto y cuál falta. */
    var recorrido = '<ul class="upload-rooms">' + AMBIENTES.map(function (a) {
      var hecho = tieneAmbiente(a.clave);
      return '<li class="upload-room' + (hecho ? ' is-done' : '')
        + (a.obligatorio ? '' : ' upload-room--opt') + '">'
        + esc(a.nombre)
        + (a.obligatorio ? '' : ' <span class="upload-room-opt">opcional</span>')
        + '</li>';
    }).join('') + '</ul>';

    if (!fotos.length) {
      galeria.innerHTML = recorrido;
      return;
    }

    galeria.innerHTML = recorrido + '<div class="upload-grid">' + fotos.map(function (f) {
      var esPortada = f.portada === true;
      var amb = ambiente(f.espacio);
      return '<div class="upload-thumb' + (esPortada ? ' upload-thumb--cover' : '') + '">'
        + '<img src="' + esc(f.url) + '" alt="'
          + esc(amb ? amb.nombre : 'Fotografía del aviso') + '">'
        + (amb ? '<span class="upload-thumb-room">' + esc(amb.nombre) + '</span>' : '')
        + (esPortada ? '<span class="upload-cover-badge">Portada</span>' : '')
        + '<div class="upload-thumb-actions">'
        + (esPortada ? ''
            : '<button type="button" class="upload-cover-btn" data-portada="' + esc(f.id) + '">'
              + 'Usar de portada</button>')
        + '<button type="button" class="upload-delete" data-del="' + esc(f.id) + '">Eliminar</button>'
        + '</div></div>';
    }).join('') + '</div>';

    galeria.querySelectorAll('[data-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        /* Borrar una fotografía no se deshace: el Blob se va de IndexedDB y
           hay que volver a tomarla. Antes bastaba un clic. */
        var f = fotos.filter(function (x) { return x.id === b.dataset.del; })[0];
        var amb = f && ambiente(f.espacio);
        window.LOFTI_DIALOG.confirmar({
          titulo: '¿Eliminar esta fotografía?',
          texto: (amb ? 'Es la del ' + amb.nombre.toLowerCase() + '. ' : '')
            + 'Tendrás que tomarla otra vez con la cámara.',
          confirmar: 'Eliminar',
          volver: 'Conservarla'
        }).then(function (sí) {
          if (!sí) return;
          return window.LOFTI_FOTOS.borrar(b.dataset.del)
            .then(refrescar)
            .then(function () { toast('Fotografía eliminada.'); })
            .catch(function () { toast('No pudimos eliminar la fotografía.'); });
        });
      });
    });

    /* Una sola portada: marcar una desmarca la anterior, de modo que nunca
       hay dos decidiendo qué ve quien busca. */
    galeria.querySelectorAll('[data-portada]').forEach(function (b) {
      b.addEventListener('click', function () {
        var elegida = b.dataset.portada;
        var cambios = fotos.map(function (f) {
          return window.LOFTI_FOTOS.marcar(f.id, { portada: f.id === elegida });
        });
        Promise.all(cambios)
          .then(refrescar)
          .then(function () { toast('Portada actualizada.'); })
          .catch(function () { toast('No pudimos cambiar la portada.'); });
      });
    });
  }

  var espacioEnCurso = null;

  function guardar(blob) {
    if (fotos.length >= MAX_FOTOS) {
      return Promise.reject(new Error('Ya tienes ' + MAX_FOTOS + ' fotografías.'));
    }
    if (!RECURSO) {
      return Promise.reject(new Error('Esta pantalla no sabe de qué propiedad son estas fotografías.'));
    }
    return window.LOFTI_FOTOS.guardar(datasetId(), RECURSO, nuevoId(), blob, {
      tomadaEl: Date.now(),
      espacio: espacioEnCurso,
      /* La primera deja de ser portada por ser la primera: lo es porque
         alguien tiene que serlo al empezar, y luego se puede cambiar. */
      portada: fotos.length === 0,
      /* De la cámara de este aparato, en esta sesión. No dice más que eso.
         No acredita que la vivienda sea esa ni que la foto sea de hoy. */
      origen: 'captura-en-vivo'
    }).then(refrescar).then(function () { toast('Fotografía tomada.'); })
      .catch(function (e) {
        throw new Error(e && e.message === 'SIN_ESPACIO'
          ? 'No queda espacio en este navegador para más fotografías.'
          : 'No pudimos guardar la fotografía.');
      });
  }

  function tomar(clave) {
    if (!RECURSO) {
      toast('Empieza desde Publicar propiedad: esta pantalla no sabe de qué aviso son.');
      return;
    }
    if (!window.LOFTI_CAMARA_DIALOGO) { toast('La cámara no está disponible.'); return; }
    if (fotos.length >= MAX_FOTOS) { toast('Ya tienes ' + MAX_FOTOS + ' fotografías.'); return; }

    var destino = clave ? ambiente(clave) : siguienteAmbiente();
    espacioEnCurso = destino ? destino.clave : null;
    window.LOFTI_CAMARA_DIALOGO.abrir({
      titulo: destino ? destino.nombre : 'Fotografía del aviso',
      volverA: zona,
      onGuardar: guardar
    });
  }

  zona.addEventListener('click', function () { tomar(); });
  zona.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tomar(); }
  });

  refrescar();
})();
