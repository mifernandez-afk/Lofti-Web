/**
 * Botones que dicen en qué estado están.
 *
 * Catorce sitios del proyecto hacían lo mismo a mano: `btn.disabled = true` y
 * cambiar el texto. Ninguno ponía `aria-busy`, así que un lector de pantalla
 * anunciaba «Guardando…» como si fuera una etiqueta nueva del botón y no un
 * trabajo en curso, y al terminar no anunciaba nada.
 *
 * Por qué `conEstados` recibe la función y no se expone un `setEstado` suelto.
 * Un `setEstado(boton, 'hecho')` que cualquiera puede llamar permite escribir
 * «Pago confirmado» sin que nadie haya cobrado: basta un `setTimeout`. Aquí el
 * estado final lo decide la promesa que devuelve el trabajo, y no hay forma de
 * pedir «hecho» sin que algo se haya resuelto. Es la misma regla que el resto
 * del proyecto aplica a pagos y verificaciones: el resultado viene del
 * servicio, nunca de un temporizador del navegador.
 *
 * El texto de reposo se guarda al empezar y se restituye al fallar, de modo
 * que un error no deja el botón diciendo «Enviando…» para siempre.
 */
(function () {
  'use strict';

  /* Tiempo que el estado «hecho» permanece a la vista antes de volver al
     reposo. No confirma nada: lo confirmado ya ocurrió cuando la promesa se
     resolvió. Esto solo gobierna cuándo se puede volver a pulsar. */
  var VISTA_HECHO = 2200;

  function esBoton(n) {
    return n instanceof HTMLButtonElement || (n && n.tagName === 'BUTTON');
  }

  function ponerEstado(boton, estado, texto) {
    boton.dataset.estado = estado;
    boton.disabled = estado === 'trabajando' || estado === 'hecho';
    boton.setAttribute('aria-busy', String(estado === 'trabajando'));
    if (texto != null) boton.textContent = texto;
  }

  /**
   * Ejecuta `trabajo` mostrando el progreso en el botón.
   *
   * @param {HTMLButtonElement} boton
   * @param {{trabajando: string, hecho: string}} textos
   * @param {function(): (Promise|*)} trabajo  Lo que de verdad hace la acción.
   *   Si devuelve una promesa, el botón espera. Si la promesa se rompe, o si
   *   resuelve en `{ok: false}`, el botón vuelve a su texto y el error sube a
   *   quien llamó, para que la página decida qué decir.
   * @returns {Promise} la de `trabajo`, para encadenar.
   */
  function conEstados(boton, textos, trabajo) {
    if (!esBoton(boton)) return Promise.reject(new Error('conEstados necesita un <button>'));
    if (boton.disabled) return Promise.resolve();   // ya está en marcha

    var reposo = boton.textContent;
    ponerEstado(boton, 'trabajando', textos && textos.trabajando);

    return Promise.resolve()
      .then(function () { return trabajo(); })
      .then(function (r) {
        /* Un servicio que contesta `{ok: false}` no es un éxito, aunque la
           promesa se haya resuelto. Es el contrato que usan demo-service y las
           rutas del servidor. */
        if (r && r.ok === false) {
          ponerEstado(boton, 'reposo', reposo);
          return r;
        }
        ponerEstado(boton, 'hecho', textos && textos.hecho);
        window.setTimeout(function () {
          if (boton.isConnected) ponerEstado(boton, 'reposo', reposo);
        }, VISTA_HECHO);
        return r;
      })
      .catch(function (e) {
        ponerEstado(boton, 'reposo', reposo);
        throw e;
      });
  }

  window.LOFTI_UI = { conEstados: conEstados, VISTA_HECHO: VISTA_HECHO };
})();
