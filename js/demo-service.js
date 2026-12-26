/**
 * Lofti — Operaciones del escenario de demostración.
 *
 * Toda escritura de la experiencia demo pasa por aquí. Nunca llama a endpoints
 * reales de autenticación, pagos, firma ni verificación, y nunca usa el backend
 * real como respaldo de una acción demo.
 *
 * Los montos se calculan con quoteMonthly (js/pricing.js), que es la copia de
 * navegador de js/pricing-core.mjs. No se duplican cálculos aquí.
 *
 * Requiere, en este orden: pricing.js, demo-fixtures.js, demo-state.js,
 * demo-session.js.
 */
var LOFTI_DEMO_SERVICE = (function () {
  'use strict';

  var S = function () { return window.LOFTI_SESSION; };
  var STORE = function () { return window.LOFTI_DEMO_STORE; };
  var FLOW = function () { return window.LOFTI_DEMO; };

  function ds() { return STORE().get(S().datasetId()); }
  function patch(fn) { return STORE().patch(S().datasetId(), fn); }

  function uid(prefix) {
    var n;
    if (window.crypto && window.crypto.getRandomValues) {
      var a = new Uint32Array(2);
      window.crypto.getRandomValues(a);
      n = a[0].toString(36) + a[1].toString(36);
    } else {
      n = String(Date.now()).slice(-8);
    }
    return prefix + '-' + n;
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ── Montos ────────────────────────────────────────────────────────
     Campos inequívocos: renta contractual, fee de cada parte, comisión de
     pasarela y neto del propietario. `rentClp` nunca significa "total pagado". */
  /* Para una propiedad que todavía no tiene arriendo: null en vez de
     excepción. quote() sigue siendo estricta, que es lo que protege los
     montos; esto solo dice "aún no hay nada que cotizar". */
  function quoteOrNull(rentClp, method, gastosComunesClp) {
    if (!rentClp || rentClp <= 0) return null;
    return quote(rentClp, method, gastosComunesClp);
  }

  function quote(rentClp, method, gastosComunesClp) {
    var q = window.quoteMonthly({
      rentClp: rentClp, method: method || 'debit',
      gastosComunesClp: gastosComunesClp == null ? null : gastosComunesClp
    });
    return {
      rentClp: rentClp,
      /* De q, no escrito a mano: si cambia la tarifa, el desglose tiene que
         seguir sumando el total que esta justo encima. */
      tenantFeeClp: q.tenantFeeClp,
      tenantTotalClp: q.tenantTotalClp,
      gastosComunesClp: q.gastosComunesClp,
      tenantTotalConGcClp: q.tenantTotalConGcClp,
      ownerFeeClp: q.landlordFeeClp,
      gatewayFeeClp: q.ventiFeeClp,
      ownerNetClp: q.ownerNetClp,
      method: method || 'debit',
      warnings: q.warnings
    };
  }

  /* ── Usuarios ──────────────────────────────────────────────────────── */
  function me() { return byId(ds().users, S().userId()); }
  function user(id) { return byId(ds().users, id); }
  function counterpart(conversation) {
    var mine = S().userId();
    var other = conversation.participants.filter(function (p) { return p !== mine; })[0];
    return user(other);
  }

  /* ── Propiedades ───────────────────────────────────────────────────── */
  function property(id) { return byId(ds().properties, Number(id)) || byId(ds().properties, id); }

  function catalog(filters) {
    filters = filters || {};
    return ds().properties.filter(function (p) {
      if (p.status !== 'published') return false;
      if (filters.comuna && p.comuna !== filters.comuna) return false;
      if (filters.tipo && p.tipo !== filters.tipo) return false;
      if (filters.maxPrice && p.precio > filters.maxPrice) return false;
      if (filters.rooms && p.piezas < filters.rooms) return false;
      if (filters.banos && p.banos < filters.banos) return false;
      return true;
    });
  }

  function myProperties() {
    var mine = S().userId();
    return ds().properties.filter(function (p) { return p.ownerId === mine; });
  }

  function createDraft(fields) {
    return patch(function (d) {
      var maxId = d.properties.reduce(function (m, p) { return Math.max(m, Number(p.id) || 0); }, 100);
      var p = {
        id: maxId + 1, ownerId: S().userId(), status: 'draft',
        titulo: '', comuna: '', sector: null, tipo: 'departamento',
        precio: 0, gastosComunes: 0, piezas: 1, banos: 1, m2: 0,
        amoblado: false, lat: null, lng: null, disponible: null,
        photos: [], descripcion: '', demo: true, createdAt: Date.now()
      };
      Object.keys(fields || {}).forEach(function (k) { p[k] = fields[k]; });
      d.properties.push(p);
      return p;
    });
  }

  function updateProperty(id, fields) {
    return patch(function () {
      var p = property(id);
      if (!p) return { ok: false, error: 'Propiedad no encontrada' };
      if (p.ownerId !== S().userId()) return { ok: false, error: 'La propiedad no es de esta cuenta' };
      Object.keys(fields || {}).forEach(function (k) { p[k] = fields[k]; });
      p.updatedAt = Date.now();
      return { ok: true, property: p };
    });
  }

  /* La relación entre un aviso y sus fotografías vive con la propiedad, no en
     IndexedDB: los Blob se quedan allí, pero cuántas hay y cuál es la portada
     tiene que estar donde se decide si el aviso se publica. */
  function REGLAS() {
    if (!window.LOFTI_FOTOS_REGLAS) {
      throw new Error('Faltan las reglas de fotografías: carga js/fotos.js antes que js/demo-service.js');
    }
    return window.LOFTI_FOTOS_REGLAS;
  }

  function registrarFotosDeAviso(propertyId, lista) {
    var p = property(propertyId);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    if (p.ownerId !== S().userId()) return { ok: false, error: 'La propiedad no es de esta cuenta' };
    return patch(function () {
      p.fotos = (Array.isArray(lista) ? lista : []).map(function (f) {
        return {
          id: String(f.id),
          espacio: f.espacio || null,
          portada: f.portada === true,
          tomadaEl: f.tomadaEl || null,
          origen: f.origen || null
        };
      });
      return { ok: true, fotos: p.fotos.length };
    });
  }

  /* Valida antes de publicar: un botón que solo muestra "publicado" no sirve. */
  function publishProperty(id) {
    var p = property(id);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    if (p.ownerId !== S().userId()) return { ok: false, error: 'La propiedad no es de esta cuenta' };
    var missing = [];
    if (!p.titulo) missing.push('título');
    if (!p.comuna) missing.push('comuna');
    if (!p.precio || p.precio <= 0) missing.push('renta');
    if (!p.piezas) missing.push('dormitorios');
    if (!p.disponible) missing.push('fecha de disponibilidad');
    if (missing.length) return { ok: false, error: 'Falta completar: ' + missing.join(', ') };

    /* Antes se publicaba sin una sola fotografía. La regla es la misma que
       aplica el servidor: js/fotos.js, espejo de js/fotos-core.mjs. */
    var revision = REGLAS().revisarFotosDeAviso(p.fotos);
    if (!revision.ok) return { ok: false, error: revision.error, faltanFotos: revision.faltan };
    if (!FLOW().canTransition(p.status, 'published')) {
      return { ok: false, error: 'Transición no permitida: ' + p.status + ' a published' };
    }
    return patch(function () {
      p.status = 'published';
      p.publishedAt = Date.now();
      notify(p.ownerId, 'property', 'Publicaste ' + p.titulo);
      return { ok: true, property: p };
    });
  }

  function setPropertyStatus(id, status) {
    var p = property(id);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    if (p.ownerId !== S().userId()) return { ok: false, error: 'La propiedad no es de esta cuenta' };
    if (!FLOW().canTransition(p.status, status)) {
      return { ok: false, error: 'Transición no permitida: ' + p.status + ' a ' + status };
    }
    return patch(function () { p.status = status; return { ok: true, property: p }; });
  }

  /* ── Guardados ─────────────────────────────────────────────────────── */
  function isSaved(propertyId) {
    var mine = S().userId();
    return ds().saved.some(function (s) { return s.userId === mine && s.propertyId === Number(propertyId); });
  }

  function toggleSave(propertyId) {
    var pid = Number(propertyId);
    return patch(function (d) {
      var mine = S().userId();
      var i = -1;
      for (var k = 0; k < d.saved.length; k++) {
        if (d.saved[k].userId === mine && d.saved[k].propertyId === pid) { i = k; break; }
      }
      if (i >= 0) { d.saved.splice(i, 1); return { saved: false }; }
      d.saved.push({ userId: mine, propertyId: pid, at: Date.now() });
      return { saved: true };
    });
  }

  function savedProperties() {
    var mine = S().userId();
    return ds().saved
      .filter(function (s) { return s.userId === mine; })
      .map(function (s) { return property(s.propertyId); })
      .filter(Boolean);
  }

  /* ── Conversaciones ────────────────────────────────────────────────── */
  function myConversations() {
    var mine = S().userId();
    return ds().conversations
      .filter(function (c) { return c.participants.indexOf(mine) !== -1; })
      .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  }

  function messagesOf(conversationId) {
    return ds().messages
      .filter(function (m) { return m.conversationId === conversationId; })
      .sort(function (a, b) { return a.at - b.at; });
  }

  function lastMessage(conversationId) {
    var list = messagesOf(conversationId);
    return list.length ? list[list.length - 1] : null;
  }

  function unreadFor(conversation) {
    var mine = S().userId();
    return (conversation.unread && conversation.unread[mine]) || 0;
  }

  function openConversation(propertyId, body) {
    var p = property(propertyId);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    var mine = S().userId();
    if (p.ownerId === mine) return { ok: false, error: 'Es tu propia propiedad' };
    return patch(function (d) {
      var existing = d.conversations.filter(function (c) {
        return c.propertyId === p.id && c.participants.indexOf(mine) !== -1;
      })[0];
      if (!existing) {
        existing = {
          id: uid('conv'), propertyId: p.id, participants: [mine, p.ownerId],
          topic: 'inquiry', unread: {}, updatedAt: Date.now()
        };
        existing.unread[mine] = 0;
        existing.unread[p.ownerId] = 0;
        d.conversations.push(existing);
      }
      if (body) {
        d.messages.push({ id: uid('msg'), conversationId: existing.id, from: mine, body: body, at: Date.now() });
        existing.unread[p.ownerId] = (existing.unread[p.ownerId] || 0) + 1;
        existing.updatedAt = Date.now();
      }
      return { ok: true, conversation: existing };
    });
  }

  function sendMessage(conversationId, body) {
    body = String(body || '').trim();
    if (!body) return { ok: false, error: 'El mensaje está vacío' };
    var mine = S().userId();
    return patch(function (d) {
      var c = byId(d.conversations, conversationId);
      if (!c) return { ok: false, error: 'Conversación no encontrada' };
      if (c.participants.indexOf(mine) === -1) return { ok: false, error: 'No participas en esta conversación' };
      var msg = { id: uid('msg'), conversationId: conversationId, from: mine, body: body, at: Date.now() };
      d.messages.push(msg);
      c.participants.forEach(function (p) {
        if (p !== mine) c.unread[p] = (c.unread[p] || 0) + 1;
      });
      c.updatedAt = Date.now();
      return { ok: true, message: msg };
    });
  }

  function markConversationRead(conversationId) {
    var mine = S().userId();
    return patch(function (d) {
      var c = byId(d.conversations, conversationId);
      if (c) c.unread[mine] = 0;
      return { ok: !!c };
    });
  }

  /* ── Postulaciones ─────────────────────────────────────────────────── */
  function myApplications() {
    var mine = S().userId();
    return ds().applications.filter(function (a) {
      return a.tenantId === mine || a.ownerId === mine;
    });
  }

  /* ── Postulación vinculada a una conversación ──────────────────────────
     Un hilo y una postulación son la misma gestión solo cuando el vínculo es
     inequívoco. Tomar la primera postulación del aviso abría la de otra
     persona en cuanto había dos interesados en la misma vivienda.

     Cuatro condiciones, todas obligatorias: el aviso coincide, las dos partes
     de la postulación participan en el hilo, y quien mira es una de ellas.
     Si quedan dos candidatas, no hay vínculo: null, y la pantalla no ofrece
     la acción. Un enlace al caso equivocado es peor que ninguno.

     `applicationId` en la conversación manda sobre la deducción, y aun así se
     comprueba: un identificador que apunta a otro aviso o a terceros no abre
     nada. Esto es la demostración; en producción los permisos se validan en
     el servidor (requireApplicationAccess). */
  function applicationForConversation(conversation) {
    if (!conversation) return null;
    var mine = S().userId();
    var participants = conversation.participants || [];
    if (participants.indexOf(mine) === -1) return null;
    var pid = Number(conversation.propertyId);
    if (!pid) return null;

    function vinculada(a) {
      return Number(a.propertyId) === pid
        && participants.indexOf(a.tenantId) !== -1
        && participants.indexOf(a.ownerId) !== -1
        && (a.tenantId === mine || a.ownerId === mine);
    }

    if (conversation.applicationId) {
      var fijada = byId(ds().applications, conversation.applicationId);
      return fijada && vinculada(fijada) ? fijada : null;
    }

    var candidatas = ds().applications.filter(vinculada);
    /* Una postulación rechazada y otra nueva de la misma persona en el mismo
       aviso no son ambigüedad: la cerrada ya no es la gestión en curso. */
    if (candidatas.length > 1) {
      candidatas = candidatas.filter(function (a) { return a.status !== 'app_rejected'; });
    }
    return candidatas.length === 1 ? candidatas[0] : null;
  }

  function applicationsForProperty(propertyId) {
    var pid = Number(propertyId);
    return ds().applications.filter(function (a) { return a.propertyId === pid; });
  }

  function createApplication(propertyId, note) {
    var p = property(propertyId);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    if (p.status !== 'published') return { ok: false, error: 'La propiedad no está publicada' };
    var mine = S().userId();
    if (p.ownerId === mine) return { ok: false, error: 'Es tu propia propiedad' };
    return patch(function (d) {
      var dup = d.applications.filter(function (a) {
        return a.propertyId === p.id && a.tenantId === mine && a.status !== 'app_rejected';
      })[0];
      if (dup) return { ok: false, error: 'Ya tienes una postulación en esta propiedad', application: dup };
      var app = {
        id: uid('app'), propertyId: p.id, tenantId: mine, ownerId: p.ownerId,
        status: 'app_sent', note: String(note || ''), createdAt: Date.now(), updatedAt: Date.now()
      };
      d.applications.push(app);
      notify(p.ownerId, 'application', 'Tienes una postulación por revisar en ' + p.comuna);
      return { ok: true, application: app };
    });
  }

  function setApplicationStatus(applicationId, status) {
    return patch(function (d) {
      var app = byId(d.applications, applicationId);
      if (!app) return { ok: false, error: 'Postulación no encontrada' };
      var mine = S().userId();
      if (app.ownerId !== mine && app.tenantId !== mine) {
        return { ok: false, error: 'La postulación no pertenece a esta cuenta' };
      }
      if (!FLOW().canTransition(app.status, status)) {
        return { ok: false, error: 'Transición no permitida: ' + app.status + ' a ' + status };
      }
      /* Un piso arrendado no se puede volver a arrendar. Sin esto, el
         propietario aceptaba una segunda postulación sobre la misma vivienda
         y quedaban dos acuerdos abiertos para un solo inmueble. El servidor
         hace la misma comprobación en server/routes/applications.js: aquí es
         el espejo, no el control. */
      if (status === 'app_accepted') {
        var arrendado = d.contracts.some(function (c) {
          return c.propertyId === app.propertyId
            && (c.status === 'active' || c.status === 'contract_signed');
        });
        if (arrendado) {
          return { ok: false, error: 'Esta vivienda ya está arrendada. Termina el contrato vigente antes de aceptar otra postulación.' };
        }
        /* No se comprueba si ya hay un acuerdo abierto: una negociación no
           tiene estado de rechazo en este flujo, así que una que se quede a
           medias dejaría la vivienda bloqueada para siempre. Lo que manda es
           el contrato. */
      }

      app.status = status;
      app.updatedAt = Date.now();
      var p = property(app.propertyId);
      if (status === 'app_accepted') {
        d.negotiations.push({
          id: uid('neg'), applicationId: app.id, propertyId: app.propertyId,
          tenantId: app.tenantId, ownerId: app.ownerId, status: 'agreement_pending',
          revision: 0, rentClp: p ? p.precio : 0, depositClp: p ? p.precio : 0,
          startDate: null, months: 12,
          tenantAcceptedAt: null, ownerAcceptedAt: null, updatedAt: Date.now()
        });
        notify(app.tenantId, 'application', 'Aceptaron tu postulación. Revisa las condiciones.');
      } else if (status === 'app_rejected') {
        notify(app.tenantId, 'application', 'Tu postulación no fue aceptada.');
      } else if (status === 'app_info_requested') {
        notify(app.tenantId, 'application', 'Te pidieron información adicional en tu postulación.');
      }
      return { ok: true, application: app };
    });
  }

  /* ── Visitas ───────────────────────────────────────────────────────── */
  function myVisits() {
    var mine = S().userId();
    return ds().visits.filter(function (v) { return v.tenantId === mine || v.ownerId === mine; });
  }

  function requestVisit(propertyId, date, time) {
    var p = property(propertyId);
    if (!p) return { ok: false, error: 'Propiedad no encontrada' };
    if (!date) return { ok: false, error: 'Falta la fecha de la visita' };
    var mine = S().userId();
    return patch(function (d) {
      var v = {
        id: uid('v'), propertyId: p.id, tenantId: mine, ownerId: p.ownerId,
        /* Pedida, no acordada: hasta que el propietario la acepte no hay
           visita, y decirle «agendada» al inquilino sería mentirle. */
        status: 'requested', at: date, time: time || '', createdAt: Date.now()
      };
      d.visits.push(v);
      notify(p.ownerId, 'visit', 'Te piden visitar el ' + date + (time ? ' a las ' + time : '') + '. Tienes que aceptarla o rechazarla.');
      return { ok: true, visit: v };
    });
  }

  function setVisitStatus(visitId, status) {
    return patch(function (d) {
      var v = byId(d.visits, visitId);
      if (!v) return { ok: false, error: 'Visita no encontrada' };
      if (!FLOW().canTransition(v.status, status)) {
        return { ok: false, error: 'Transición no permitida: ' + v.status + ' a ' + status };
      }
      v.status = status;
      return { ok: true, visit: v };
    });
  }

  /* ── Negociación ───────────────────────────────────────────────────── */
  function myNegotiations() {
    var mine = S().userId();
    return ds().negotiations.filter(function (n) { return n.tenantId === mine || n.ownerId === mine; });
  }

  /* Cambiar una condición invalida las aceptaciones previas de ambas partes. */
  function proposeTerms(negotiationId, terms) {
    return patch(function (d) {
      var n = byId(d.negotiations, negotiationId);
      if (!n) return { ok: false, error: 'Negociación no encontrada' };
      var mine = S().userId();
      if (n.tenantId !== mine && n.ownerId !== mine) {
        return { ok: false, error: 'La negociación no pertenece a esta cuenta' };
      }
      /* Sin estas guardas, una renta con decimales entraba en localStorage y
         al repintar quoteMonthly lanzaba: la pagina de negociacion quedaba en
         blanco, y seguia en blanco en cada recarga porque el valor malo ya
         estaba guardado. El contrato es el mismo que exige quoteMonthly, y
         aqui es donde toca, no en una sola pantalla que llame. */
      if (terms.rentClp != null && (!Number.isSafeInteger(terms.rentClp) || terms.rentClp <= 0)) {
        return { ok: false, error: 'La renta debe ser un entero positivo en CLP' };
      }
      if (terms.depositClp != null && (!Number.isSafeInteger(terms.depositClp) || terms.depositClp < 0)) {
        return { ok: false, error: 'La garantía debe ser un entero en CLP, cero o más' };
      }
      if (terms.months != null && (!Number.isSafeInteger(terms.months) || terms.months < 1 || terms.months > 60)) {
        return { ok: false, error: 'La duración debe ser un entero de 1 a 60 meses' };
      }
      var changed = false;
      ['rentClp', 'depositClp', 'startDate', 'months'].forEach(function (k) {
        if (terms[k] != null && terms[k] !== n[k]) { n[k] = terms[k]; changed = true; }
      });
      if (changed) {
        n.tenantAcceptedAt = null;
        n.ownerAcceptedAt = null;
        n.revision = (n.revision || 0) + 1;
        n.status = 'agreement_pending';
      }
      n.updatedAt = Date.now();
      return { ok: true, negotiation: n, invalidated: changed };
    });
  }

  function acceptTerms(negotiationId) {
    return patch(function (d) {
      var n = byId(d.negotiations, negotiationId);
      if (!n) return { ok: false, error: 'Negociación no encontrada' };
      var mine = S().userId();
      if (!n.startDate) return { ok: false, error: 'Falta acordar la fecha de inicio' };
      if (n.tenantId === mine) n.tenantAcceptedAt = Date.now();
      else if (n.ownerId === mine) n.ownerAcceptedAt = Date.now();
      else return { ok: false, error: 'La negociación no pertenece a esta cuenta' };
      if (n.tenantAcceptedAt && n.ownerAcceptedAt && n.status === 'agreement_pending') {
        n.status = 'agreement_confirmed';
      }
      n.updatedAt = Date.now();
      return { ok: true, negotiation: n, bothAccepted: n.status === 'agreement_confirmed' };
    });
  }

  /* ── Contratos ─────────────────────────────────────────────────────── */
  function myContracts() {
    var mine = S().userId();
    return ds().contracts.filter(function (c) { return c.tenantId === mine || c.ownerId === mine; });
  }

  /* Todos los arriendos vigentes, no solo el primero. Un propietario con dos
     pisos arrendados tiene dos, y las pantallas que llamaban a
     activeContract() escondían el segundo sin decirlo. */
  function activeContracts() {
    return myContracts().filter(function (c) { return c.status === 'active'; });
  }
  function activeContract() {
    return activeContracts()[0] || null;
  }

  /* ── Estado del inmueble: entrada y salida ─────────────────────────────
     Espejo de lo que hace el servidor en `server/routes/contracts.js`, con una
     diferencia que la pantalla declara: aquí el resguardo lo calcula el propio
     navegador, así que vale como ensayo, no como respaldo. El servidor es el
     que examina el EXIF y firma la hora de recepción. */

  var FASES = ['entrada', 'salida'];
  var ESTADOS_POR_FASE = {
    entrada: ['contract_signed', 'active'],
    salida: ['active']
  };

  /* Los arreglos se crean al vuelo para no subir la versión del dataset y
     borrarle a nadie la demostración que tenga a medio andar. */
  function fotosEstado(d) { if (!d.conditionPhotos) d.conditionPhotos = []; return d.conditionPhotos; }
  function fasesEstado(d) { if (!d.conditionPhases) d.conditionPhases = []; return d.conditionPhases; }

  function faseCerrada(f) { return !!(f && f.tenantConfirmedAt && f.ownerConfirmedAt); }

  function miContrato(d, contractId) {
    var mine = S().userId();
    var c = byId(d.contracts, contractId);
    if (!c) return { error: 'Contrato no encontrado' };
    if (c.tenantId !== mine && c.ownerId !== mine) return { error: 'El contrato no pertenece a esta cuenta' };
    return { contract: c };
  }

  function conditionReport(contractId) {
    var d = ds();
    var r = miContrato(d, contractId);
    if (r.error) return { ok: false, error: r.error };
    var fotos = d.conditionPhotos || [];
    var fases = d.conditionPhases || [];
    var out = { ok: true };
    FASES.forEach(function (f) {
      var est = fases.filter(function (x) { return x.contractId === contractId && x.phase === f; })[0] || null;
      out[f] = {
        photos: fotos.filter(function (p) { return p.contractId === contractId && p.phase === f; }),
        tenantConfirmedAt: est ? est.tenantConfirmedAt : null,
        ownerConfirmedAt: est ? est.ownerConfirmedAt : null,
        closed: faseCerrada(est),
        canAdd: !faseCerrada(est) && ESTADOS_POR_FASE[f].indexOf(r.contract.status) >= 0
      };
    });
    return out;
  }

  /* items: [{ dataUrl, name, bytes, sha256 }] — el hash lo calculó la página
     con crypto.subtle sobre los bytes del archivo. */
  function guardarFotosEstado(contractId, phase, room, caption, items) {
    return patch(function (d) {
      var r = miContrato(d, contractId);
      if (r.error) return { ok: false, error: r.error };
      if (FASES.indexOf(phase) < 0) return { ok: false, error: 'La fase debe ser "entrada" o "salida"' };
      room = String(room || '').trim();
      if (!room) return { ok: false, error: 'Indica el espacio que fotografiaste' };
      if (!items || !items.length) return { ok: false, error: 'No se recibieron fotografías' };
      if (ESTADOS_POR_FASE[phase].indexOf(r.contract.status) < 0) {
        return { ok: false, error: phase === 'entrada'
          ? 'El estado de entrada se registra con el contrato firmado.'
          : 'El estado de salida se registra con el arriendo en curso.' };
      }

      var fotos = fotosEstado(d), fases = fasesEstado(d);
      var est = fases.filter(function (x) { return x.contractId === contractId && x.phase === phase; })[0];
      if (faseCerrada(est)) {
        return { ok: false, error: 'Las dos partes ya confirmaron este registro; no admite más fotografías.' };
      }

      var mine = S().userId();
      var ahora = Date.now();
      var maxId = fotos.reduce(function (m, p) { return Math.max(m, p.id); }, 0);
      var creadas = items.map(function (it, i) {
        var foto = {
          id: maxId + 1 + i,
          contractId: contractId,
          phase: phase,
          room: room,
          caption: String(caption || '').trim() || null,
          /* Referencia al Blob en IndexedDB. Antes aqui iba la imagen entera
             como data URL y el dataset no cabia en localStorage. */
          fotoId: it.fotoId || null,
          src: it.dataUrl || null,
          name: it.name || null,
          bytes: it.bytes || 0,
          sha256: it.sha256 || null,
          addedById: mine,
          receivedAt: ahora
        };
        fotos.push(foto);
        return foto;
      });

      if (!est) fases.push({ contractId: contractId, phase: phase, tenantConfirmedAt: null, ownerConfirmedAt: null });

      var otra = r.contract.tenantId === mine ? r.contract.ownerId : r.contract.tenantId;
      notify(otra, 'contract', 'Se agregaron fotografías al estado de ' + phase + ' del inmueble.');
      return { ok: true, photos: creadas };
    });
  }

  /* Las fotografías son lo único que la demostración guarda que puede no caber
     en localStorage. Si la escritura no entró, el almacén ya descartó la copia
     en memoria, así que basta con decirlo en lugar de informar un éxito que la
     recarga desmiente. */
  function addConditionPhotos(contractId, phase, room, caption, items) {
    var out = guardarFotosEstado(contractId, phase, room, caption, items);
    if (out.ok && STORE().lastWriteFailed()) {
      return { ok: false, error: 'No queda espacio en este navegador para más fotografías de demostración. Reinicia el escenario para empezar de nuevo.' };
    }
    return out;
  }

  function confirmConditionPhase(contractId, phase) {
    return patch(function (d) {
      var r = miContrato(d, contractId);
      if (r.error) return { ok: false, error: r.error };
      if (FASES.indexOf(phase) < 0) return { ok: false, error: 'Fase no válida' };

      var fases = fasesEstado(d);
      var est = fases.filter(function (x) { return x.contractId === contractId && x.phase === phase; })[0];
      if (!est) return { ok: false, error: 'Todavía no hay fotografías de esta fase' };
      if (faseCerrada(est)) return { ok: false, error: 'Este registro ya está cerrado' };

      var mine = S().userId();
      var esInquilino = r.contract.tenantId === mine;
      if (esInquilino ? est.tenantConfirmedAt : est.ownerConfirmedAt) {
        return { ok: false, error: 'Ya confirmaste este registro' };
      }
      if (esInquilino) est.tenantConfirmedAt = Date.now(); else est.ownerConfirmedAt = Date.now();

      var otra = esInquilino ? r.contract.ownerId : r.contract.tenantId;
      notify(otra, 'contract', faseCerrada(est)
        ? 'El estado de ' + phase + ' quedó confirmado por las dos partes.'
        : 'La otra parte confirmó el estado de ' + phase + '. Falta tu confirmación.');
      return { ok: true, phase: est, closed: faseCerrada(est) };
    });
  }

  function createContractFromNegotiation(negotiationId) {
    return patch(function (d) {
      var n = byId(d.negotiations, negotiationId);
      if (!n) return { ok: false, error: 'Negociación no encontrada' };
      if (n.status !== 'agreement_confirmed') {
        return { ok: false, error: 'Ambas partes deben aceptar las condiciones primero' };
      }
      var months = n.months || 12;
      var start = new Date(n.startDate + 'T00:00:00');
      var end = new Date(start.getFullYear(), start.getMonth() + months, start.getDate() - 1);
      var F = window.LOFTI_DEMO_FIXTURES;
      var c = {
        id: uid('c'), negotiationId: n.id, propertyId: n.propertyId,
        tenantId: n.tenantId, ownerId: n.ownerId, status: 'contract_draft',
        rentClp: n.rentClp, depositClp: n.depositClp,
        startDate: n.startDate, endDate: F.iso(end), months: months,
        tenantAcceptedAt: null, ownerAcceptedAt: null,
        tenantSignedAt: null, ownerSignedAt: null, signedAt: null,
        demoDocument: true, createdAt: Date.now()
      };
      d.contracts.push(c);
      n.status = 'contract_draft';
      return { ok: true, contract: c };
    });
  }

  function setContractStatus(contractId, status) {
    return patch(function (d) {
      var c = byId(d.contracts, contractId);
      if (!c) return { ok: false, error: 'Contrato no encontrado' };
      if (!FLOW().canTransition(c.status, status)) {
        return { ok: false, error: 'Transición no permitida: ' + c.status + ' a ' + status };
      }
      c.status = status;
      return { ok: true, contract: c };
    });
  }

  /* Aceptar no es firmar: son dos pasos distintos. */
  function acceptContract(contractId) {
    return patch(function (d) {
      var c = byId(d.contracts, contractId);
      if (!c) return { ok: false, error: 'Contrato no encontrado' };
      var mine = S().userId();
      if (c.tenantId === mine) c.tenantAcceptedAt = Date.now();
      else if (c.ownerId === mine) c.ownerAcceptedAt = Date.now();
      else return { ok: false, error: 'El contrato no pertenece a esta cuenta' };
      if (c.tenantAcceptedAt && c.ownerAcceptedAt && c.status === 'contract_pending_acceptance') {
        c.status = 'contract_pending_signature';
      }
      return { ok: true, contract: c };
    });
  }

  /* Firma simulada. No genera documentos con validez legal ni usa proveedores. */
  /* Firma cada parte la suya. El arriendo empieza cuando firman las dos:
     una sola firma no pone en marcha un contrato. §23 */
  function signContractSimulated(contractId) {
    return patch(function (d) {
      var c = byId(d.contracts, contractId);
      if (!c) return { ok: false, error: 'Contrato no encontrado' };
      if (c.status !== 'contract_pending_signature') {
        return { ok: false, error: 'El contrato aún no está listo para firma' };
      }
      var mine = S().userId();
      if (mine !== c.tenantId && mine !== c.ownerId) {
        return { ok: false, error: 'El contrato no pertenece a esta cuenta' };
      }
      var isTenant = mine === c.tenantId;
      if (isTenant ? c.tenantSignedAt : c.ownerSignedAt) {
        return { ok: false, error: 'Ya firmaste este contrato' };
      }
      var now = Date.now();
      if (isTenant) c.tenantSignedAt = now; else c.ownerSignedAt = now;
      c.simulatedSignature = true;

      if (!c.tenantSignedAt || !c.ownerSignedAt) {
        notify(isTenant ? c.ownerId : c.tenantId, 'contract',
          'La otra parte firmó el contrato de demostración. Falta tu firma.');
        return { ok: true, contract: c, bothSigned: false };
      }

      c.status = 'contract_signed';
      c.signedAt = now;
      var p = property(c.propertyId);
      if (p && FLOW().canTransition(p.status, 'rented')) p.status = 'rented';
      c.status = 'active';
      ensurePendingPayment(d, c);
      notify(c.tenantId, 'contract', 'Contrato de demostración firmado. Revisa tu primer pago.');
      notify(c.ownerId, 'contract', 'Contrato de demostración firmado.');
      return { ok: true, contract: c, bothSigned: true };
    });
  }

  /* ── Pagos ─────────────────────────────────────────────────────────── */
  function paymentsOf(contractId) {
    return ds().payments
      .filter(function (p) { return p.contractId === contractId; })
      .sort(function (a, b) { return a.period < b.period ? -1 : 1; });
  }

  function myPayments() {
    var ids = myContracts().map(function (c) { return c.id; });
    return ds().payments
      .filter(function (p) { return ids.indexOf(p.contractId) !== -1; })
      .sort(function (a, b) { return a.period < b.period ? 1 : -1; });
  }

  function nextPayment(contractId) {
    return paymentsOf(contractId).filter(function (p) {
      return p.status === 'payment_pending' || p.status === 'payment_rejected';
    })[0] || null;
  }

  function ensurePendingPayment(d, contract) {
    var F = window.LOFTI_DEMO_FIXTURES;
    var existing = d.payments.filter(function (p) { return p.contractId === contract.id; });
    var hasOpen = existing.some(function (p) {
      return p.status === 'payment_pending' || p.status === 'payment_rejected';
    });
    if (hasOpen) return;
    var start = new Date(contract.startDate + 'T00:00:00');
    var base = existing.length
      ? new Date(existing[existing.length - 1].period + '-01T00:00:00')
      : new Date(start.getFullYear(), start.getMonth() - 1, 1);
    var nextMonth = new Date(base.getFullYear(), base.getMonth() + 1, 1);
    var due = new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 5);
    d.payments.push({
      /* El id lleva el contrato, no solo el período. Con dos arriendos a la
         vez, los dos cobros de enero se llamaban «pay-2027-01» y byId
         devolvía el primero: el segundo arriendo no se podía cobrar. */
      id: 'pay-' + contract.id + '-' + F.period(nextMonth),
      contractId: contract.id, period: F.period(nextMonth),
      dueDate: F.iso(due), rentClp: contract.rentClp, method: null,
      status: 'payment_pending', paidAt: null, receiptId: null, attempts: 0
    });
  }

  /**
   * Resultado simulado explícito: 'approved' o 'rejected'. Nunca por tiempo.
   * Idempotente por período: un período aprobado no se vuelve a cobrar.
   */
  function simulatePayment(paymentId, method, outcome) {
    if (method !== 'debit' && method !== 'credit') {
      return { ok: false, error: 'Medio de pago inválido' };
    }
    if (outcome !== 'approved' && outcome !== 'rejected') {
      return { ok: false, error: 'Resultado simulado inválido' };
    }
    return patch(function (d) {
      var pay = byId(d.payments, paymentId);
      if (!pay) return { ok: false, error: 'Pago no encontrado' };
      var c = byId(d.contracts, pay.contractId);
      if (!c) return { ok: false, error: 'Contrato no encontrado' };
      if (c.tenantId !== S().userId()) return { ok: false, error: 'El pago no corresponde a esta cuenta' };
      if (pay.status === 'approved') {
        return { ok: false, error: 'El período ' + pay.period + ' ya está pagado', payment: pay };
      }
      var from = pay.status === 'payment_rejected' ? 'payment_rejected' : 'payment_pending';
      var to = outcome === 'approved' ? 'payment_approved' : 'payment_rejected';
      if (from === 'payment_rejected' && to === 'payment_rejected') from = 'payment_pending';
      if (!FLOW().canTransition(from, to)) {
        return { ok: false, error: 'Transición de pago no permitida desde ' + pay.status };
      }
      pay.method = method;
      pay.attempts = (pay.attempts || 0) + 1;
      if (outcome === 'rejected') {
        pay.status = 'payment_rejected';
        pay.lastAttemptAt = Date.now();
        notify(c.tenantId, 'payment', 'El pago simulado de ' + pay.period + ' fue rechazado. Puedes reintentar.');
        return { ok: true, payment: pay, approved: false, quote: quote(pay.rentClp, method) };
      }
      pay.status = 'approved';
      pay.paidAt = window.LOFTI_DEMO_FIXTURES.iso(new Date());
      pay.receiptId = 'DEMO-' + pay.period.replace('-', '') + '-' + ('000' + pay.attempts).slice(-4);
      pay.settlement = quote(pay.rentClp, method);
      ensurePendingPayment(d, c);
      notify(c.tenantId, 'payment', 'Pago simulado de ' + pay.period + ' aprobado.');
      notify(c.ownerId, 'payment', 'Pago simulado de ' + pay.period + ' registrado. Revisa la liquidación estimada.');
      return { ok: true, payment: pay, approved: true, quote: pay.settlement };
    });
  }

  function retryPayment(paymentId) {
    return patch(function (d) {
      var pay = byId(d.payments, paymentId);
      if (!pay) return { ok: false, error: 'Pago no encontrado' };
      if (pay.status !== 'payment_rejected') return { ok: false, error: 'El pago no está rechazado' };
      pay.status = 'payment_pending';
      return { ok: true, payment: pay };
    });
  }

  /* Liquidación estimada, no transferencia realizada. */
  function settlementFor(payment) {
    return payment.settlement || quote(payment.rentClp, payment.method || 'debit');
  }

  /* ── Mantenimiento ─────────────────────────────────────────────────── */
  function myMaintenance() {
    var mine = S().userId();
    return ds().maintenance
      .filter(function (m) { return m.tenantId === mine || m.ownerId === mine; })
      .sort(function (a, b) { return b.createdAt - a.createdAt; });
  }

  var URGENCIAS = ['baja', 'media', 'alta'];

  /* La urgencia es un campo, no texto pegado al final de la descripcion: asi
     se puede filtrar, ordenar y, sobre todo, distinguir la urgencia que
     declara quien reporta de la atencion que nadie ha garantizado. */
  function createMaintenance(contractId, title, description, category, urgency) {
    title = String(title || '').trim();
    if (!title) return { ok: false, error: 'Falta el título de la solicitud' };
    return patch(function (d) {
      var c = byId(d.contracts, contractId);
      if (!c) return { ok: false, error: 'Contrato no encontrado' };
      if (c.tenantId !== S().userId()) return { ok: false, error: 'El contrato no pertenece a esta cuenta' };
      var m = {
        id: uid('m'), contractId: c.id, propertyId: c.propertyId,
        tenantId: c.tenantId, ownerId: c.ownerId, title: title,
        category: category || 'otro', status: 'received',
        urgency: URGENCIAS.indexOf(urgency) !== -1 ? urgency : 'media',
        description: String(description || ''), attachments: [],
        createdAt: Date.now(), updatedAt: Date.now(), replies: []
      };
      d.maintenance.push(m);
      notify(c.ownerId, 'maintenance', 'Nueva solicitud de mantenimiento: ' + title);
      return { ok: true, request: m };
    });
  }

  function replyMaintenance(requestId, body) {
    body = String(body || '').trim();
    if (!body) return { ok: false, error: 'La respuesta está vacía' };
    return patch(function (d) {
      var m = byId(d.maintenance, requestId);
      if (!m) return { ok: false, error: 'Solicitud no encontrada' };
      var mine = S().userId();
      if (m.tenantId !== mine && m.ownerId !== mine) {
        return { ok: false, error: 'La solicitud no pertenece a esta cuenta' };
      }
      m.replies.push({ from: mine, body: body, at: Date.now() });
      m.updatedAt = Date.now();
      var to = mine === m.ownerId ? m.tenantId : m.ownerId;
      notify(to, 'maintenance', 'Respondieron tu solicitud: ' + m.title);
      return { ok: true, request: m };
    });
  }

  /* Quien puede llevar cada estado. Antes no habia ninguna comprobacion: con
     el id a mano, cualquier cuenta cambiaba el estado de cualquier caso, y el
     propietario podia dar por resuelto su propio arreglo sin que el inquilino
     dijera nada.

     El reparto: quien debe arreglar propone y avanza el trabajo; quien
     reporto confirma que quedo resuelto, o lo reabre. */
  var ESTADO_LO_LLEVA = {
    need_info: 'responsable',
    visit_proposed: 'responsable',
    in_review: 'responsable',
    coordinating: 'responsable',
    in_repair: 'responsable',
    solution_proposed: 'responsable',
    received: 'cualquiera',
    resolved: 'reportante',
    reopened: 'reportante'
  };

  /* Papel del actor EN ESTE CASO, no su rol global: el propietario de otra
     vivienda no es responsable de esta. */
  function papelEnCaso(m) {
    var yo = S().userId();
    if (m.ownerId === yo) return 'responsable';
    if (m.tenantId === yo) return 'reportante';
    return null;
  }

  function setMaintenanceStatus(requestId, status) {
    return patch(function (d) {
      var m = byId(d.maintenance, requestId);
      if (!m) return { ok: false, error: 'Solicitud no encontrada' };

      var papel = papelEnCaso(m);
      if (!papel) return { ok: false, error: 'Esta solicitud no es de esta cuenta' };

      if (!FLOW().canTransition(m.status, status)) {
        return { ok: false, error: 'Transición no permitida: ' + m.status + ' a ' + status };
      }

      var exigido = ESTADO_LO_LLEVA[status];
      if (exigido && exigido !== 'cualquiera' && exigido !== papel) {
        return {
          ok: false,
          error: exigido === 'reportante'
            ? 'Solo quien reportó el problema puede darlo por resuelto o reabrirlo.'
            : 'Solo quien debe resolverlo puede llevar la solicitud a ese estado.'
        };
      }

      m.status = status;
      m.updatedAt = Date.now();
      return { ok: true, request: m };
    });
  }

  /* ── Garantia · modelo A ─────────────────────────────────────────────
     «La garantia se entrega directamente al receptor pactado. Lofti guarda el
     registro, no el dinero.» Ninguna de estas operaciones mueve fondos ni
     puede moverlos: registran lo que las partes declaran y dejan constancia
     de quien lo declaro.

     Los modelos B, C y D del capitulo 9 no existen aqui, ni desactivados ni
     ocultos: no hay codigo que puedan activar. Las cuentas las hace
     conciliarGarantia, que es la misma del nucleo. */

  function garantiaDe(contractId) {
    return (ds().guarantees || []).filter(function (g) { return g.contractId === contractId; })[0] || null;
  }

  /* Papel en ESTA garantia. Aportante y beneficiario no son lo mismo y no
     pueden hacer lo mismo. */
  function papelEnGarantia(g) {
    var yo = S().userId();
    if (g.beneficiarioId === yo) return 'beneficiario';
    if ((g.aportantes || []).some(function (a) { return a.userId === yo; })) return 'aportante';
    return null;
  }

  function fichaGarantia(contractId) {
    var g = garantiaDe(contractId);
    if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
    var papel = papelEnGarantia(g);
    if (!papel) return { ok: false, error: 'Esta garantía no es de esta cuenta' };

    var cuentas = window.conciliarGarantia({
      respaldadoClp: g.respaldadoClp,
      reajusteClp: g.reajusteClp || 0,
      descuentos: g.descuentos || [],
      devoluciones: g.devoluciones || []
    });

    return {
      ok: true, guarantee: g, papel: papel, cuentas: cuentas,
      /* Mientras falte identidad validada no se afirma que el receptor este
         verificado: se dice que esta pendiente. */
      beneficiarioVerificado: g.beneficiarioVerificado === true,
      /* Dicho en voz alta en la respuesta, no solo en la pantalla. */
      aviso: 'Lofti no recibe, retiene ni devuelve este dinero. Solo guarda el registro.'
    };
  }

  function eventoGarantia(g, accion, detalle) {
    g.eventos = g.eventos || [];
    g.eventos.push({
      actorId: S().userId(), accion: accion, at: Date.now(),
      detalle: detalle == null ? null : String(detalle).slice(0, 300)
    });
    g.updatedAt = Date.now();
  }

  function soloPapel(g, exigido, queHace) {
    var papel = papelEnGarantia(g);
    if (!papel) return 'Esta garantía no es de esta cuenta';
    if (papel !== exigido) {
      return exigido === 'beneficiario'
        ? 'Solo quien recibió la garantía puede ' + queHace + '.'
        : 'Solo quien entregó la garantía puede ' + queHace + '.';
    }
    return null;
  }

  /* El aportante informa que entrego. Informar no es confirmar. */
  function informarEntregaGarantia(contractId, datos) {
    var d0 = datos || {};
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'aportante', 'informar la entrega');
      if (mal) return { ok: false, error: mal };
      if (g.entrega && g.entrega.confirmadaEl) {
        /* Nada de ediciones destructivas sobre lo ya confirmado. */
        return { ok: false, error: 'La recepción ya está confirmada. Para rectificar hay que pedir revisión.' };
      }
      g.entrega = {
        declaradaEl: Date.now(),
        medio: String(d0.medio || '').slice(0, 60),
        constancia: String(d0.constancia || '').slice(0, 200),
        confirmadaEl: null
      };
      eventoGarantia(g, 'informar_entrega', d0.medio);
      return { ok: true, guarantee: g };
    });
  }

  /* El beneficiario confirma que recibio. Un comprobante no basta: lo que
     cuenta es que quien recibe lo diga. */
  function confirmarRecepcionGarantia(contractId) {
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'beneficiario', 'confirmar la recepción');
      if (mal) return { ok: false, error: mal };
      if (!g.entrega || !g.entrega.declaradaEl) {
        return { ok: false, error: 'Todavía nadie informó la entrega.' };
      }
      if (g.entrega.confirmadaEl) return { ok: false, error: 'Ya está confirmada.' };
      g.entrega.confirmadaEl = Date.now();
      eventoGarantia(g, 'confirmar_recepcion');
      return { ok: true, guarantee: g };
    });
  }

  function proponerDescuentoGarantia(contractId, concepto, montoClp, evidencia) {
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'beneficiario', 'proponer un descuento');
      if (mal) return { ok: false, error: mal };
      if (!Number.isSafeInteger(montoClp) || montoClp <= 0) {
        return { ok: false, error: 'El monto del descuento debe ser un entero positivo en CLP' };
      }
      if (!String(concepto || '').trim()) {
        return { ok: false, error: 'Falta el concepto del descuento' };
      }
      g.descuentos = g.descuentos || [];
      g.descuentos.push({
        id: uid('gd'), concepto: String(concepto).trim().slice(0, 140),
        montoClp: montoClp, estado: 'propuesto',
        evidencia: String(evidencia || '').slice(0, 200),
        propuestoEl: Date.now()
      });
      eventoGarantia(g, 'proponer_descuento', concepto + ' · ' + montoClp);
      return { ok: true, guarantee: g };
    });
  }

  /* El aportante acepta u objeta. Discrepar de un descuento no impide seguir
     con el resto: por eso cada descuento lleva su propio estado. */
  function responderDescuentoGarantia(contractId, descuentoId, respuesta) {
    if (respuesta !== 'aceptado' && respuesta !== 'objetado') {
      return { ok: false, error: 'La respuesta solo puede ser aceptar u objetar' };
    }
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'aportante', 'aceptar u objetar un descuento');
      if (mal) return { ok: false, error: mal };
      var dsc = (g.descuentos || []).filter(function (x) { return x.id === descuentoId; })[0];
      if (!dsc) return { ok: false, error: 'Descuento no encontrado' };
      if (dsc.estado !== 'propuesto') {
        return { ok: false, error: 'Ese descuento ya fue respondido (' + dsc.estado + ').' };
      }
      dsc.estado = respuesta;
      dsc.respondidoEl = Date.now();
      eventoGarantia(g, respuesta === 'aceptado' ? 'aceptar_descuento' : 'objetar_descuento', dsc.concepto);
      return { ok: true, guarantee: g };
    });
  }

  /* Incidencias de pago del art. 23 de la Ley 18.101 y supuestos vecinos.
     Es un registro, no una gestión: Lofti no recibe la renta, no suspende
     plazos y no da por acreditada una negativa del arrendador. */
  function registrarIncidenciaDePago(datos) {
    return patch(function (d) {
      var c = (myContracts() || [])[0];
      if (!c) return { ok: false, error: 'No tienes un arriendo vigente.' };

      var obligacion = String((datos && datos.obligacion) || '').trim();
      if (!obligacion) return { ok: false, error: 'Dinos qué debías pagar.' };

      var importe = datos && datos.importeClp;
      if (!Number.isSafeInteger(importe) || importe <= 0) {
        return { ok: false, error: 'El importe debe ser un número de pesos.' };
      }
      if (!datos.fecha) return { ok: false, error: 'Dinos cuándo intentaste pagar.' };

      d.paymentIncidents = d.paymentIncidents || [];
      var inc = {
        id: uid('pi'),
        contractId: c.id,
        reportedById: S().userId(),
        supuesto: String((datos.supuesto || '')).slice(0, 40),
        obligacion: obligacion.slice(0, 140),
        importeClp: importe,
        fecha: String(datos.fecha).slice(0, 10),
        evidencia: String(datos.evidencia || '').trim().slice(0, 200) || null,
        /* Sin soporte conectado no se promete revisión por nadie. */
        estado: 'registrado',
        registradoEl: Date.now()
      };
      d.paymentIncidents.push(inc);
      return { ok: true, incident: inc };
    });
  }

  function incidenciasDePago() {
    var d = ds();
    return (d.paymentIncidents || []).filter(function (i) {
      return i.reportedById === S().userId();
    });
  }

  /* Retirar un descuento propio. Sin esto, una objecion sustituida por un
     acuerdo posterior se queda contada como disputa para siempre y la
     garantia no puede cerrar nunca. Solo lo retira quien lo propuso, y se
     retira el descuento entero: no se edita el monto encima. */
  function retirarDescuentoGarantia(contractId, descuentoId) {
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'beneficiario', 'retirar un descuento');
      if (mal) return { ok: false, error: mal };
      var dsc = (g.descuentos || []).filter(function (x) { return x.id === descuentoId; })[0];
      if (!dsc) return { ok: false, error: 'Descuento no encontrado' };
      if (dsc.estado === 'retirado') return { ok: false, error: 'Ese descuento ya está retirado.' };
      if (dsc.estado === 'aceptado') {
        /* Lo ya aceptado por la otra parte no se deshace de un lado solo. */
        return { ok: false, error: 'Un descuento ya aceptado no se retira solo: hay que pedir revisión.' };
      }
      dsc.estado = 'retirado';
      dsc.retiradoEl = Date.now();
      eventoGarantia(g, 'retirar_descuento', dsc.concepto);
      return { ok: true, guarantee: g };
    });
  }

  /* Constancia de una devolucion hecha fuera de Lofti. Sin constancia queda
     declarada, no devuelta: mostrar «Devuelta» por cargar un comprobante
     seria afirmar algo que nadie acredito. */
  function registrarDevolucionGarantia(contractId, montoClp, constancia, medio) {
    return patch(function () {
      var g = garantiaDe(contractId);
      if (!g) return { ok: false, error: 'Este contrato no tiene garantía registrada' };
      var mal = soloPapel(g, 'beneficiario', 'registrar una devolución');
      if (mal) return { ok: false, error: mal };
      if (!Number.isSafeInteger(montoClp) || montoClp <= 0) {
        return { ok: false, error: 'El monto devuelto debe ser un entero positivo en CLP' };
      }
      /* El tope es lo que queda sin controversia, no el saldo entero: con un
         descuento aceptado de 200.000 sobre 450.000, devolver los 450.000
         dejaba el control en 650.000 contra una base de 450.000, la ficha en
         `cuadra: false` y la garantia sin forma de cerrar, porque no hay
         ninguna funcion que anule una devolucion. El recorte lo hace
         conciliarGarantia, que es quien ya sabe el orden de las cubetas.
         `yaDevuelto` suma todas las devoluciones, con constancia o sin ella,
         para que las que no constan tampoco se puedan apilar. */
      var cuentas = window.conciliarGarantia({
        respaldadoClp: g.respaldadoClp,
        reajusteClp: g.reajusteClp || 0,
        descuentos: g.descuentos || [],
        devoluciones: g.devoluciones || []
      });
      var yaDevuelto = (g.devoluciones || []).reduce(function (a, x) { return a + x.montoClp; }, 0);
      if (yaDevuelto + montoClp > cuentas.sinControversiaClp) {
        return { ok: false, error: 'La devolución superaría lo que no está en controversia.' };
      }
      g.devoluciones = g.devoluciones || [];
      g.devoluciones.push({
        id: uid('gv'), montoClp: montoClp, medio: String(medio || '').slice(0, 60),
        constancia: String(constancia || '').slice(0, 200),
        /* Solo con constancia cuenta como devuelto. */
        confirmada: !!String(constancia || '').trim(),
        registradaEl: Date.now()
      });
      eventoGarantia(g, 'registrar_devolucion', montoClp);
      return { ok: true, guarantee: g };
    });
  }

  /* ── Notificaciones ────────────────────────────────────────────────── */
  function notify(userId, kind, title) {
    var d = ds();
    d.notifications.unshift({ id: uid('n'), userId: userId, kind: kind, title: title, at: Date.now(), read: false });
  }

  function myNotifications() {
    var mine = S().userId();
    return ds().notifications
      .filter(function (n) { return n.userId === mine; })
      .sort(function (a, b) { return b.at - a.at; });
  }

  /* Sin id marca todas las mías. Con id, solo esa, y solo si es mía. */
  function markNotificationsRead(id) {
    var mine = S().userId();
    return patch(function (d) {
      d.notifications.forEach(function (n) {
        if (n.userId !== mine) return;
        if (id === undefined || id === null || n.id === id) n.read = true;
      });
    });
  }

  function unreadNotificationCount() {
    return myNotifications().filter(function (n) { return !n.read; }).length;
  }

  function unreadMessageCount() {
    return myConversations().reduce(function (sum, c) { return sum + unreadFor(c); }, 0);
  }

  /* ── Reinicio del escenario activo ─────────────────────────────────── */
  function resetScenario() {
    /* Las fotografías viven en IndexedDB, fuera del dataset. Sin esto, un
       escenario reiniciado seguía mostrando las fotos de antes. */
    if (window.LOFTI_FOTOS && window.LOFTI_FOTOS.disponible()) {
      try { window.LOFTI_FOTOS.borrarDataset(S().datasetId()); } catch (e) { /* noop */ }
    }
    return STORE().reset(S().datasetId());
  }

  return {
    quote: quote,
    quoteOrNull: quoteOrNull,
    me: me, user: user, counterpart: counterpart,
    property: property, catalog: catalog, myProperties: myProperties,
    createDraft: createDraft, updateProperty: updateProperty,
    publishProperty: publishProperty, setPropertyStatus: setPropertyStatus,
    registrarFotosDeAviso: registrarFotosDeAviso,
    fichaGarantia: fichaGarantia,
    informarEntregaGarantia: informarEntregaGarantia,
    confirmarRecepcionGarantia: confirmarRecepcionGarantia,
    proponerDescuentoGarantia: proponerDescuentoGarantia,
    responderDescuentoGarantia: responderDescuentoGarantia,
    registrarIncidenciaDePago: registrarIncidenciaDePago,
    incidenciasDePago: incidenciasDePago,
    retirarDescuentoGarantia: retirarDescuentoGarantia,
    registrarDevolucionGarantia: registrarDevolucionGarantia,
    isSaved: isSaved, toggleSave: toggleSave, savedProperties: savedProperties,
    myConversations: myConversations, messagesOf: messagesOf, lastMessage: lastMessage,
    unreadFor: unreadFor, openConversation: openConversation, sendMessage: sendMessage,
    markConversationRead: markConversationRead,
    myApplications: myApplications, applicationsForProperty: applicationsForProperty,
    applicationForConversation: applicationForConversation,
    createApplication: createApplication, setApplicationStatus: setApplicationStatus,
    myVisits: myVisits, requestVisit: requestVisit, setVisitStatus: setVisitStatus,
    myNegotiations: myNegotiations, proposeTerms: proposeTerms, acceptTerms: acceptTerms,
    myContracts: myContracts, activeContract: activeContract,
    activeContracts: activeContracts,
    conditionReport: conditionReport, addConditionPhotos: addConditionPhotos,
    confirmConditionPhase: confirmConditionPhase,
    createContractFromNegotiation: createContractFromNegotiation,
    setContractStatus: setContractStatus, acceptContract: acceptContract,
    signContractSimulated: signContractSimulated,
    paymentsOf: paymentsOf, myPayments: myPayments, nextPayment: nextPayment,
    simulatePayment: simulatePayment, retryPayment: retryPayment, settlementFor: settlementFor,
    myMaintenance: myMaintenance, createMaintenance: createMaintenance,
    replyMaintenance: replyMaintenance, setMaintenanceStatus: setMaintenanceStatus,
    myNotifications: myNotifications, markNotificationsRead: markNotificationsRead,
    unreadNotificationCount: unreadNotificationCount, unreadMessageCount: unreadMessageCount,
    resetScenario: resetScenario,
    dataset: ds
  };
})();
if (typeof window !== 'undefined') window.LOFTI_DEMO_SERVICE = LOFTI_DEMO_SERVICE;
