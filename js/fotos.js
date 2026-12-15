/**
 * Reglas de las fotografías de un aviso — copia para el navegador.
 *
 * Fuente única: fotos-core.mjs. Los cuerpos de MINIMO_FOTOS, recursoDeAviso y
 * revisarFotosDeAviso son idénticos; lo único que cambia es `export` por
 * `window`. La prueba js/fotos.test.js compara las dos copias: si divergen,
 * falla. La misma regla la aplican el servicio de demostración y el servidor,
 * y una publicación no puede pasar por un lado y no por el otro.
 *
 * No usar type="module": el proyecto carga IIFE.
 */
(function () {
  'use strict';

  /* Cinco es lo que pide el encargo: living, cocina, dormitorio, baño y acceso.
     Antes no se exigía ninguna, ni en la demostración ni en el servidor. */
  var MINIMO_FOTOS = 5;

  /** Identificador del recurso donde viven las fotos de un aviso concreto.
   *
   * Antes era la constante 'aviso-nuevo' para todos los borradores: las
   * fotografías de un departamento aparecían en el aviso del siguiente, y al
   * publicar el segundo se publicaban las del primero.
   */
  function recursoDeAviso(ownerId, propertyId) {
    if (ownerId == null || ownerId === '' || propertyId == null || propertyId === '') {
      throw new Error('Propiedad sin identificar: no se pueden guardar fotografías sin saber de cuál son');
    }
    return 'property:' + String(ownerId) + ':' + String(propertyId);
  }

  /** ¿Puede publicarse este aviso con las fotografías que tiene? */
  function revisarFotosDeAviso(fotos) {
    var lista = Array.isArray(fotos) ? fotos : [];
    var faltan = Math.max(0, MINIMO_FOTOS - lista.length);

    if (faltan > 0) {
      return {
        ok: false,
        faltan: faltan,
        error: lista.length === 0
          ? 'Este aviso todavía no tiene fotografías. Necesitas ' + MINIMO_FOTOS + '.'
          : 'Te ' + (faltan === 1 ? 'falta 1 fotografía' : 'faltan ' + faltan + ' fotografías')
            + ': tienes ' + lista.length + ' de ' + MINIMO_FOTOS + '.'
      };
    }

    var portadas = lista.filter(function (f) { return f && f.portada === true; });
    if (portadas.length === 0) {
      return { ok: false, faltan: 0, error: 'Elige cuál es la fotografía de portada.' };
    }
    /* Dos portadas no es un detalle estético: decide qué ve quien busca. */
    if (portadas.length > 1) {
      return { ok: false, faltan: 0, error: 'Hay ' + portadas.length + ' fotografías marcadas como portada. Deja solo una.' };
    }

    return { ok: true, faltan: 0, portada: portadas[0].id };
  }

  window.LOFTI_FOTOS_REGLAS = {
    MINIMO_FOTOS: MINIMO_FOTOS,
    recursoDeAviso: recursoDeAviso,
    revisarFotosDeAviso: revisarFotosDeAviso
  };
})();
