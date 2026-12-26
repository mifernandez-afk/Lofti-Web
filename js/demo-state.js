/**
 * Lofti — Estado demo: persistencia, migración y máquina de estados.
 *
 * Expone dos cosas:
 *   LOFTI_DEMO        máquina de estados del recorrido guiado de demo.html
 *                     (clave `lofti.demo.flow.v1`)
 *   LOFTI_DEMO_STORE  conjuntos de datos ficticios versionados y persistentes
 *                     (claves `lofti.demo.<datasetId>.v2`)
 *
 * El escenario con actividad y el de cuenta nueva viven en claves distintas,
 * de modo que reiniciar uno no afecta al otro.
 */

/* ── Máquina de estados ────────────────────────────────────────────── */
var LOFTI_DEMO = (function () {
  'use strict';
  var STORAGE_KEY = 'lofti.demo.flow.v1';
  var LEGACY_KEY = 'lofti.demo.v1';

  var TRANSITIONS = {
    'draft':           ['published'],
    'published':       ['paused', 'closed', 'rented'],
    'paused':          ['published', 'closed'],
    'rented':          ['published'],
    'closed':          [],
    'app_draft':       ['app_sent'],
    'app_sent':        ['app_reviewing'],
    'app_reviewing':   ['app_accepted', 'app_rejected', 'app_info_requested'],
    'app_info_requested': ['app_reviewing'],
    'app_accepted':    ['agreement_pending'],
    'app_rejected':    [],
    'agreement_pending': ['agreement_confirmed'],
    'agreement_confirmed': ['contract_draft'],
    'contract_draft':  ['contract_in_review'],
    'contract_in_review': ['contract_changes_requested', 'contract_pending_acceptance'],
    'contract_changes_requested': ['contract_draft'],
    'contract_pending_acceptance': ['contract_pending_signature', 'contract_in_review'],
    'contract_pending_signature': ['contract_signed'],
    'contract_signed': ['payment_pending', 'active'],
    'payment_pending': ['payment_approved', 'payment_rejected'],
    'payment_approved': ['active'],
    'payment_rejected': ['payment_pending'],
    'active':          ['terminated'],
    'terminated':      [],
    /* Mantenimiento. «resolved» ya no es terminal: un arreglo que no duro
       tiene que poder reabrirse, y antes la unica salida era abrir otro caso
       y perder el hilo. Tampoco se salta de «received» a «resolved»: quien
       reporta es quien confirma que quedo resuelto. */
    'received':        ['need_info', 'visit_proposed', 'in_review', 'in_repair', 'solution_proposed'],
    'need_info':       ['received', 'visit_proposed', 'in_repair', 'solution_proposed'],
    'visit_proposed':  ['need_info', 'visit_proposed', 'in_repair', 'solution_proposed'],
    'in_review':       ['coordinating', 'in_repair', 'solution_proposed'],
    'coordinating':    ['in_repair', 'solution_proposed'],
    'in_repair':       ['solution_proposed', 'need_info'],
    'solution_proposed': ['resolved', 'reopened'],
    'resolved':        ['reopened'],
    'reopened':        ['need_info', 'visit_proposed', 'in_repair', 'solution_proposed'],
    /* Visitas. «requested» es la que pidió el inquilino y el propietario
       todavía no mira: no es una visita acordada, es una petición. Solo
       cuando el propietario la acepta pasa a «scheduled», que es la que
       aparece en la agenda de los dos. */
    'requested':       ['scheduled', 'declined', 'cancelled'],
    'scheduled':       ['done', 'cancelled'],
    'declined':        [],
    'done':            [],
    'cancelled':       []
  };

  function defaultState() {
    return {
      version: 1,
      id: 'DEMO-' + String(Date.now()).slice(-6),
      role: 'inquilino',
      /* Estos valores son los del aviso 7 del catálogo («Habitación amplia
         en Ñuñoa», $260.000, 14 m², en js/demo-fixtures.js). El recorrido
         inventaba una pieza en Ñuñoa de 14 m² a $280.000, así que la misma
         vivienda costaba dos cifras distintas según la pantalla. */
      property: {
        type: 'room',
        title: 'Habitación amplia en Ñuñoa',
        commune: 'Ñuñoa',
        rent: 260000,
        rooms: 1,
        area: 14,
        description: 'Pieza amoblada con cama, escritorio y closet. Baño compartido con 1 residente. Cocina completa, WiFi incluido.',
        available: null,
        status: 'draft'
      },
      application: { status: 'app_draft' },
      agreement: {
        status: 'agreement_pending',
        rent: 260000,
        deposit: 260000,
        startDate: null,
        duration: 12,
        revision: 0,
        tenantAcceptedAt: null,
        landlordAcceptedAt: null
      },
      contract: { status: 'contract_draft', tenantAcceptedAt: null, landlordAcceptedAt: null },
      payment: { status: 'payment_pending', method: 'debit', simulatedReceiptId: null, paidAt: null }
    };
  }

  function load() {
    try {
      /* La v1 compartía clave con la bandera que leía el dashboard. Se descarta. */
      localStorage.removeItem(LEGACY_KEY);
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.version === 1) return s;
      }
    } catch (e) { /* almacenamiento no disponible */ }
    return defaultState();
  }

  function save(state) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* noop */ }
  }

  function reset() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
    return defaultState();
  }

  function canTransition(from, to) {
    var allowed = TRANSITIONS[from];
    return !!allowed && allowed.indexOf(to) !== -1;
  }

  function transition(state, field, newStatus) {
    var current = state[field] && state[field].status;
    if (!canTransition(current, newStatus)) {
      return { ok: false, error: 'Transición no permitida: ' + current + ' a ' + newStatus };
    }
    state[field].status = newStatus;
    save(state);
    return { ok: true, state: state };
  }

  function invalidateAcceptances(state) {
    state.contract.tenantAcceptedAt = null;
    state.contract.landlordAcceptedAt = null;
    state.contract.status = 'contract_draft';
    state.agreement.revision = (state.agreement.revision || 0) + 1;
    save(state);
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    load: load, save: save, reset: reset, defaultState: defaultState,
    canTransition: canTransition, transition: transition,
    invalidateAcceptances: invalidateAcceptances,
    TRANSITIONS: TRANSITIONS
  };
})();

/* ── Conjuntos de datos ficticios ──────────────────────────────────── */
var LOFTI_DEMO_STORE = (function () {
  'use strict';
  /* v3: las fixtures ganaron publicadaEn. Un dataset v2 guardado antes del
     cambio no tiene ese campo, y el buscador ordenaba por nada sin decirlo.
     Subir la version descarta las copias viejas en vez de leer campos que no
     estan. Cada cambio de forma de las fixtures sube este numero.

     v4: las fixtures ganaron `guarantees`. Un dataset v3 no lo tiene y la
     pantalla de garantia decia que el contrato no tenia ninguna.

     v5: tres propiedades cambiaron de comuna para quedar dentro de las cinco
     del mercado base. Aqui no cambia la forma del dato sino su contenido, y
     un dataset v4 guardado antes seguia mostrando Las Condes y Macul para
     siempre, porque el catalogo solo se siembra la primera vez. */
  var VERSION = 8;
  var cache = {};

  function keyFor(datasetId) { return 'lofti.demo.' + datasetId + '.v' + VERSION; }

  /* Las versiones anteriores ya no se leen: borrarlas libera la cuota. */
  (function purgarViejas() {
    try {
      for (var i = localStorage.length - 1; i >= 0; i--) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('lofti.demo.') !== 0) continue;
        var m = k.match(/\.v(\d+)$/);
        if (m && Number(m[1]) < VERSION) localStorage.removeItem(k);
      }
    } catch (e) { /* navegacion privada */ }
  })();

  function build(datasetId) {
    if (!window.LOFTI_DEMO_FIXTURES) {
      throw new Error('demo-fixtures.js debe cargarse antes de demo-state.js');
    }
    return window.LOFTI_DEMO_FIXTURES.build(datasetId, new Date());
  }

  function get(datasetId) {
    if (!datasetId) return null;
    if (cache[datasetId]) return cache[datasetId];
    var ds = null;
    try {
      var raw = localStorage.getItem(keyFor(datasetId));
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.datasetId === datasetId) ds = parsed;
      }
    } catch (e) { /* almacenamiento no disponible o JSON inválido */ }
    if (!ds) {
      ds = build(datasetId);
      save(datasetId, ds);
    }
    cache[datasetId] = ds;
    return ds;
  }

  /* Cierto cuando la última escritura no entró. Lo consulta quien guarda algo
     que puede no caber, como las fotografías del estado del inmueble. Sin
     esto, el error quedaba atrapado y la pantalla decía que había guardado. */
  var ultimoFalloDeEscritura = false;
  function lastWriteFailed() { return ultimoFalloDeEscritura; }

  function save(datasetId, ds) {
    cache[datasetId] = ds;
    try {
      localStorage.setItem(keyFor(datasetId), JSON.stringify(ds));
      ultimoFalloDeEscritura = false;
    } catch (e) {
      /* No hay espacio. La copia en memoria ya cambió y la del disco no, así
         que se descarta la de memoria: las dos deben decir lo mismo. La
         siguiente lectura vuelve a traer lo que sí quedó guardado. */
      ultimoFalloDeEscritura = true;
      delete cache[datasetId];
    }
    return ds;
  }

  /* Aplica un cambio y persiste. fn puede devolver un valor para el llamador. */
  function patch(datasetId, fn) {
    var ds = get(datasetId);
    var out = fn(ds);
    save(datasetId, ds);
    return out === undefined ? ds : out;
  }

  function reset(datasetId) {
    try { localStorage.removeItem(keyFor(datasetId)); } catch (e) { /* noop */ }
    delete cache[datasetId];
    return get(datasetId);
  }

  /* Borra solo las claves demo. Nunca toca sesión, preferencias ni datos reales. */
  function clearAllDemoData() {
    var ids = (window.LOFTI_DEMO_FIXTURES && window.LOFTI_DEMO_FIXTURES.DATASETS) || [];
    ids.forEach(function (id) {
      try { localStorage.removeItem(keyFor(id)); } catch (e) { /* noop */ }
      delete cache[id];
    });
    try { localStorage.removeItem(LOFTI_DEMO.STORAGE_KEY); } catch (e) { /* noop */ }
  }

  /* Descarta la copia en memoria. El almacenamiento no se toca. */
  function clearCache() { cache = {}; }

  return {
    VERSION: VERSION,
    keyFor: keyFor,
    clearCache: clearCache,
    get: get,
    save: save,
    patch: patch,
    lastWriteFailed: lastWriteFailed,
    reset: reset,
    clearAllDemoData: clearAllDemoData
  };
})();

if (typeof window !== 'undefined') {
  window.LOFTI_DEMO = LOFTI_DEMO;
  window.LOFTI_DEMO_STORE = LOFTI_DEMO_STORE;
}
