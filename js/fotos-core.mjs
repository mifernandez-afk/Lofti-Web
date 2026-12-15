/**
 * Reglas de las fotografías de un aviso.
 *
 * Fuente única. Copia para el navegador: fotos.js (mantener en sincronía).
 *
 * Existe como módulo aparte porque la misma regla la aplican dos sitios: el
 * servicio de demostración y el servidor real. Escrita dos veces, acabarían
 * divergiendo y una publicación pasaría por un lado y no por el otro.
 */

/* Cinco es lo que pide el encargo: living, cocina, dormitorio, baño y acceso.
   Antes no se exigía ninguna, ni en la demostración ni en el servidor. */
export var MINIMO_FOTOS = 5;

/** Identificador del recurso donde viven las fotos de un aviso concreto.
 *
 * Antes era la constante 'aviso-nuevo' para todos los borradores: las
 * fotografías de un departamento aparecían en el aviso del siguiente, y al
 * publicar el segundo se publicaban las del primero.
 */
export function recursoDeAviso(ownerId, propertyId) {
  if (ownerId == null || ownerId === '' || propertyId == null || propertyId === '') {
    throw new Error('Propiedad sin identificar: no se pueden guardar fotografías sin saber de cuál son');
  }
  return 'property:' + String(ownerId) + ':' + String(propertyId);
}

/** ¿Puede publicarse este aviso con las fotografías que tiene? */
export function revisarFotosDeAviso(fotos) {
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
