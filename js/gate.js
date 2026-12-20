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
    'lofti.propertyView',
    'lofti.demo.flow.v1',
    'lofti.demo.v1',
    'lofti.demo.ds-activity.v2',
    'lofti.demo.ds-blank.v2',
    'lofti.demo.ds-activity.v3',
    'lofti.demo.ds-blank.v3',
    'lofti.demo.ds-activity.v4',
    'lofti.demo.ds-blank.v4'
  ];

  /* Las fotografías de la demostración no viven en localStorage sino en
     IndexedDB (js/foto-store.js), así que borrar las claves de arriba las
     dejaba intactas: al salir y volver a entrar seguían a la vista las de la
     sesión anterior. Aquí se borra la base entera.

     El nombre está escrito a mano porque este archivo corre de forma síncrona
     en el <head>, antes que cualquier otro módulo, y no puede depender de
     foto-store.js. Si ese nombre cambia, hay que cambiarlo aquí también. */
  var FOTOS_DB = 'lofti-fotos';

  function clearDemo() {
    DEMO_KEYS.forEach(function (k) {
      try { localStorage.removeItem(k); } catch (e) { /* noop */ }
    });
    try { sessionStorage.clear(); } catch (e) { /* noop */ }
    try {
      if (window.indexedDB && indexedDB.deleteDatabase) indexedDB.deleteDatabase(FOTOS_DB);
    } catch (e) { /* noop */ }
  }

  /* Solo la sesión. Los datos ficticios se conservan. */
  function clearSessionOnly() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* noop */ }
    try { localStorage.removeItem(LEGACY_ROLE_KEY); } catch (e) { /* noop */ }
  }

  /* Misma validación que demo-session.js, repetida porque el gate corre
     antes que cualquier otro módulo y no puede depender de ellos. */
  /* Solo 'demo'. Hoy no existe un modo real en el navegador, y permitirlo
     dejaría que un valor escrito a mano apague el bloqueo de /api/. Cuando
     haya sesión real, vendrá con autenticación de verdad y su propia forma. */
  var VALID_MODE = { demo: true };
  var VALID_ROLE = { inquilino: true, propietario: true };
  var VALID_DATASET = { 'ds-activity': true, 'ds-blank': true };

  function valid(s) {
    if (!s || s.v !== 1) return null;
    /* Misma corrección que en demo-session.js y por el mismo motivo: la lectura
       directa VALID_MODE[s.mode] leía la cadena de prototipos, así que
       mode 'constructor' o '__proto__' daba una sesión válida con isDemo()
       falso, y la rama de ?exit llamaba al backend real. */
    if (s.mode !== 'demo') return null;
    if (s.role !== null && s.role !== undefined
        && s.role !== 'inquilino' && s.role !== 'propietario') return null;
    if (!Object.prototype.hasOwnProperty.call(VALID_DATASET, s.datasetId)) return null;
    return s;
  }

  function readSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (raw) {
        var s = valid(JSON.parse(raw));
        if (s) return s;
      }
      var legacy = localStorage.getItem(LEGACY_ROLE_KEY);
      /* Con `mode` puesto, igual que hace migrateLegacy en demo-session.js.
         Sin él, isDemo() daba falso y la rama de `?exit` llamaba a
         /api/auth/logout en el servidor real: gate.js corre en <head>, antes
         de que js/api.js envuelva fetch, así que el bloqueo de demostración
         no podía pararlo. */
      if (legacy) return { v: 1, mode: 'demo', role: legacy === 'propietario' || legacy === 'dueño' ? 'propietario' : 'inquilino' };
    } catch (e) { /* almacenamiento no disponible */ }
    return null;
  }

  function toGate() {
    try {
      sessionStorage.setItem('lofti-return', location.pathname + location.search + location.hash);
    } catch (e) { /* noop */ }
    location.replace('/puerta');
  }

  /* Una sesión de demostración no habla con el servidor real. Ni siquiera
     para cerrar sesión: §9.2 del encargo prohíbe que un código de acceso
     toque el backend. gate.js corre antes que LOFTI_SESSION, así que lee la
     sesión por su cuenta. */
  function isDemo() {
    var s = readSession();
    return !!(s && s.mode === 'demo');
  }

  window.LOFTI_GATE = {
    DEMO_KEYS: DEMO_KEYS,
    isDemo: isDemo,
    clearDemo: clearDemo,
    clearSessionOnly: clearSessionOnly
  };

  try {
    if (/[?&]exit/.test(location.search)) {
      var wasDemo = isDemo();
      clearDemo();
      if (!wasDemo) {
        try { fetch('/api/auth/logout', { method: 'POST' }); } catch (e) { /* noop */ }
      }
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
