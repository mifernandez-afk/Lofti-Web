/**
 * Lofti — Gate de la demostración.
 *
 * Reemplaza el script en línea que estaba duplicado en cada página.
 * Debe cargarse de forma síncrona en <head>, antes de cualquier otro script.
 *
 * Esto NO es autenticación. Solo decide qué experiencia ficticia se muestra.
 * El control de acceso real vive en el servidor (server/middleware/auth.js) y
 * no depende de nada que el navegador pueda modificar.
 *
 * No depende de los demás módulos demo: lee el almacenamiento directamente
 * para poder ejecutarse primero.
 */
(function () {
  'use strict';

  var SESSION_KEY = 'lofti.session.v1';
  var LEGACY_ROLE_KEY = 'lofti-role';

  /* Claves que se borran al salir. Lista explícita: nunca un barrido por prefijo. */
  var DEMO_KEYS = [
    SESSION_KEY,
    LEGACY_ROLE_KEY,
    'lofti-prop-detail',
    'lofti.demo.flow.v1',
    'lofti.demo.v1',
    'lofti.demo.ds-activity.v2',
    'lofti.demo.ds-blank.v2'
  ];

  function clearDemo() {
    DEMO_KEYS.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) { /* noop */ }
    });
    try { sessionStorage.clear(); } catch (e) { /* noop */ }
  }

  /* Solo la sesión. Los datos ficticios se conservan. */
  function clearSessionOnly() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* noop */ }
    try { localStorage.removeItem(LEGACY_ROLE_KEY); } catch (e) { /* noop */ }
  }

  function readSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.v === 1) return s;
      }
      var legacy = localStorage.getItem(LEGACY_ROLE_KEY);
      if (legacy) return { v: 1, role: legacy === 'propietario' || legacy === 'dueño' ? 'propietario' : 'inquilino' };
    } catch (e) { /* almacenamiento no disponible */ }
    return null;
  }

  function toGate() {
    try {
      sessionStorage.setItem('lofti-return', location.pathname + location.search + location.hash);
    } catch (e) { /* noop */ }
    location.replace('/puerta');
  }

  window.LOFTI_GATE = {
    DEMO_KEYS: DEMO_KEYS,
    clearDemo: clearDemo,
    clearSessionOnly: clearSessionOnly
  };

  try {
    if (/[?&]exit/.test(location.search)) {
      clearDemo();
      try { fetch('/api/auth/logout', { method: 'POST' }); } catch (e) { /* noop */ }
      location.replace('/puerta');
      return;
    }
    var session = readSession();
    /* Sin sesión, o con código DEMO al que todavía no se le eligió perfil. */
    if (!session || !session.role) toGate();
  } catch (e) {
    location.replace('/puerta');
  }
})();
