/**
 * Lofti — Sesión de demostración.
 *
 * Separa cuatro conceptos que antes vivían en la clave `lofti-role`:
 *   mode      'demo' | 'real'   — origen de los datos
 *   role      'inquilino' | 'propietario'
 *   scenario  'activity' | 'blank'
 *   userId    identificador del usuario ficticio activo
 *   datasetId conjunto de datos ficticios al que pertenece
 *
 * Los códigos de la puerta NO son autenticación. Solo eligen una experiencia
 * ficticia. El control de acceso real es y sigue siendo responsabilidad del
 * servidor (server/middleware/auth.js).
 */
var LOFTI_SESSION = (function () {
  'use strict';

  var KEY = 'lofti.session.v1';
  var LEGACY_ROLE_KEY = 'lofti-role';


  /* Una sola clave. No trae rol, así que la puerta pregunta cuál, y cae en
     la cuenta con actividad, que es la que deja ver un arriendo andando por
     los dos lados. INQUILINO, ARRENDADOR y NUEVA se eliminaron: eran cuatro
     claves para dos vistas de la misma cuenta, y había que saberlas de
     memoria. Con esto, ds-blank queda sin forma de entrar desde la puerta. */
  var CODES = {
    DEMO: { mode: 'demo', role: null, scenario: 'activity', datasetId: 'ds-activity' },
    /* Trabajo contra el backend de verdad, en la máquina de quien desarrolla.
       No es una clave secreta ni pretende serlo: `startFromCode` la rechaza si
       el host no es local, y aunque alguien la escriba en la puerta de
       www.loftichile.cl allí no hay servidor al que llamar. Entra como
       propietario porque es el lado que publica y sube el certificado. */
    LOCAL: { mode: 'real', role: 'propietario', scenario: 'activity', datasetId: 'ds-activity' }
  };

  var ROLE_LABEL = { inquilino: 'Inquilino', propietario: 'Propietario' };

  function userFor(datasetId, role) {
    if (!role) return null;
    var map = (window.LOFTI_DEMO_FIXTURES && window.LOFTI_DEMO_FIXTURES.DEMO_USER) || {};
    return (map[datasetId] && map[datasetId][role]) || null;
  }

  /* La sesión vive en localStorage, donde cualquiera puede escribir. Esto no
     la convierte en autenticación —el control de acceso real es del servidor—
     pero sí evita que un valor inventado apague el modo demostración y deje a
     la página hablando con el backend. Lo que no calza, no vale. §9.2 */
  /* Ya existe un modo real, y solo en la máquina de quien desarrolla.
     `server/` no se despliega —`.vercelignore` lo excluye—, así que en
     www.loftichile.cl no hay backend con el que hablar y una sesión real no
     significaría nada; en local sí, porque `npm run dev` sirve el sitio y la
     API en el mismo origen.

     La condición no es una bandera guardada sino el host desde el que se
     sirvió la página, que quien abre el navegador no elige. Escribir
     `mode:'real'` a mano en localStorage de loftichile.cl no sirve de nada:
     `valid()` devuelve null, la sesión no existe y `gate.js` manda a la
     puerta. Ese es justamente el riesgo que el comentario anterior señalaba,
     y por eso la puerta nueva no la abre un valor escrito, sino el origen. */
  function host() {
    try { return String(window.location.hostname || '').toLowerCase(); } catch (e) { return ''; }
  }

  function esLocal() {
    var h = host();
    /* Lista cerrada. Nada de «contiene localhost»: `localhost.loftichile.cl`
       es un dominio ajeno y pasaría. */
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]'
      || /\.localhost$/.test(h);
  }

  /* El piloto: un sitio aparte, privado, donde el servidor sí corre y se
     puede comprobar el cotejo del Conservador contra el backend de verdad.
     No es loftichile.cl y no debe serlo nunca: ahí no hay servidor, y la
     lista de abajo es la única razón por la que esta pantalla abre el modo
     real fuera de una máquina de desarrollo.

     Nombres exactos, uno por uno. Ni comodines ni «termina en onrender.com»:
     cualquiera puede llamar a su servicio `lofti-algo` y heredaría el
     permiso. Añadir un host aquí es decidir que ese sitio puede escribir en
     una base de datos real, así que se añade a mano y se mira dos veces. */
  var HOSTS_DEL_PILOTO = ['lofti-piloto.onrender.com'];

  function esPiloto() {
    var h = host();
    for (var i = 0; i < HOSTS_DEL_PILOTO.length; i++) {
      if (h === HOSTS_DEL_PILOTO[i]) return true;
    }
    return false;
  }

  /* Dónde se permite el modo real. El servidor no delega en esto: su control
     de acceso sigue siendo `requireAuth`, y sin sesión no hay nada que ver.
     Esto solo decide qué pantalla se dibuja. */
  function hostPermitido() { return esLocal() || esPiloto(); }

  var VALID_MODE = { demo: true, real: true };
  var VALID_ROLE = { inquilino: true, propietario: true };
  var VALID_DATASET = { 'ds-activity': true, 'ds-blank': true };

  function valid(s) {
    if (!s || s.v !== 1) return null;
    /* Comparación estricta, no `VALID_MODE[s.mode]`. Una lectura directa sobre
       un objeto corriente recorre también la cadena de prototipos, así que
       mode 'constructor', 'toString' o '__proto__' pasaba la validación y, como
       isDemo() sí compara estricto contra 'demo', la sesión quedaba válida y
       fuera de modo demostración: justo lo que el comentario de arriba dice que
       no puede ocurrir. De paso se saltaba la comprobación del conjunto de
       datos, que cuelga de esta misma comparación. */
    if (s.mode !== 'demo' && s.mode !== 'real') return null;
    /* El modo real solo vale si la página se sirvió desde un host local. En
       cualquier otro sitio la sesión se descarta entera, no se degrada a
       demostración: una sesión real caducada o copiada a otro dominio tiene
       que mandar a la puerta, no colar a alguien dentro con datos ficticios. */
    if (s.mode === 'real' && !hostPermitido()) return null;
    if (s.role !== null && s.role !== undefined
        && s.role !== 'inquilino' && s.role !== 'propietario') return null;
    if (!Object.prototype.hasOwnProperty.call(VALID_DATASET, s.datasetId)) return null;
    return s;
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = valid(JSON.parse(raw));
        if (s) return s;
      }
    } catch (e) { /* almacenamiento no disponible */ }
    return migrateLegacy();
  }

  /* Sesiones creadas antes de esta versión guardaban solo el rol. */
  function migrateLegacy() {
    var legacy = null;
    try { legacy = localStorage.getItem(LEGACY_ROLE_KEY); } catch (e) { return null; }
    if (!legacy) return null;
    var role = (legacy === 'propietario' || legacy === 'dueño') ? 'propietario' : 'inquilino';
    var s = {
      v: 1, mode: 'demo', role: role, scenario: 'activity',
      datasetId: 'ds-activity', userId: userFor('ds-activity', role),
      startedAt: Date.now(), migratedFrom: 'lofti-role'
    };
    write(s);
    return s;
  }

  function write(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      /* Compatibilidad con scripts que aún leen `lofti-role`. */
      if (s.role) localStorage.setItem(LEGACY_ROLE_KEY, s.role);
      else localStorage.removeItem(LEGACY_ROLE_KEY);
    } catch (e) { /* almacenamiento no disponible */ }
    return s;
  }

  function startFromCode(code) {
    /* Sin distinguir mayúsculas ni espacios de sobra: en un teléfono el
       teclado escribe «Demo» o «demo» y exigir «DEMO» exacto hacía la clave
       casi imposible de acertar. Las claves siguen estando en mayúsculas. */
    var cfg = CODES[String(code == null ? '' : code).trim().toUpperCase()];
    if (!cfg) return null;
    /* La misma condición que `valid()`, aquí para que la puerta no llegue a
       escribir una sesión que luego se descartaría al leerla. */
    if (cfg.mode === 'real' && !hostPermitido()) return null;
    return write({
      v: 1, mode: cfg.mode, role: cfg.role, scenario: cfg.scenario,
      datasetId: cfg.datasetId, userId: userFor(cfg.datasetId, cfg.role),
      startedAt: Date.now()
    });
  }

  function setRole(role) {
    if (role !== 'inquilino' && role !== 'propietario') return null;
    var s = read();
    if (!s) return null;
    s.role = role;
    s.userId = userFor(s.datasetId, role);
    return write(s);
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(LEGACY_ROLE_KEY);
    } catch (e) { /* almacenamiento no disponible */ }
  }

  function current() { return read(); }
  function isDemo() { var s = read(); return !!s && s.mode === 'demo'; }
  function needsRole() { var s = read(); return !!s && !s.role; }
  function role() { var s = read(); return s ? s.role : null; }
  function isOwner() { return role() === 'propietario'; }
  function userId() { var s = read(); return s ? s.userId : null; }
  function datasetId() { var s = read(); return s ? s.datasetId : null; }
  function scenario() { var s = read(); return s ? s.scenario : null; }
  function roleLabel() { return ROLE_LABEL[role()] || ''; }

  function isReal() { var s = read(); return !!s && s.mode === 'real'; }

  return {
    KEY: KEY,
    CODES: CODES,
    esLocal: esLocal,
    esPiloto: esPiloto,
    hostPermitido: hostPermitido,
    isReal: isReal,
    startFromCode: startFromCode,
    setRole: setRole,
    clear: clear,
    current: current,
    isDemo: isDemo,
    needsRole: needsRole,
    role: role,
    isOwner: isOwner,
    userId: userId,
    datasetId: datasetId,
    scenario: scenario,
    roleLabel: roleLabel
  };
})();
if (typeof window !== 'undefined') window.LOFTI_SESSION = LOFTI_SESSION;
