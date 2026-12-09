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

  /* Códigos de entrada. Mayúsculas exactas. */
  var CODES = {
    INQUILINO:  { mode: 'demo', role: 'inquilino',   scenario: 'activity', datasetId: 'ds-activity' },
    ARRENDADOR: { mode: 'demo', role: 'propietario', scenario: 'activity', datasetId: 'ds-activity' },
    DEMO:       { mode: 'demo', role: null,          scenario: 'blank',    datasetId: 'ds-blank' }
  };

  var ROLE_LABEL = { inquilino: 'Inquilino', propietario: 'Propietario' };

  function userFor(datasetId, role) {
    if (!role) return null;
    var map = (window.LOFTI_DEMO_FIXTURES && window.LOFTI_DEMO_FIXTURES.DEMO_USER) || {};
    return (map[datasetId] && map[datasetId][role]) || null;
  }

  function read() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.v === 1) return s;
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
    var cfg = CODES[String(code)];
    if (!cfg) return null;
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

  return {
    KEY: KEY,
    CODES: CODES,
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
