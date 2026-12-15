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
      tenantFeeClp: 10000,
      tenantTotalClp: q.tenantTotalClp,
      gastosComunesClp: q.gastosComunesClp,
      tenantTotalConGcClp: q.tenantTotalConGcClp,
      ownerFeeClp: 10000,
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
        status: 'scheduled', at: date, time: time || '', createdAt: Date.now()
      };
      d.visits.push(v);
      notify(p.ownerId, 'visit', 'Visita solicitada para el ' + date + (time ? ' a las ' + time : ''));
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

  function activeContract() {
    return myContracts().filter(function (c) { return c.status === 'active'; })[0] || null;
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
      id: 'pay-' + F.period(nextMonth), contractId: contract.id, period: F.period(nextMonth),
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
    return STORE().reset(S().datasetId());
  }

  return {
    quote: quote,
    quoteOrNull: quoteOrNull,
    me: me, user: user, counterpart: counterpart,
    property: property, catalog: catalog, myProperties: myProperties,
    createDraft: createDraft, updateProperty: updateProperty,
    publishProperty: publishProperty, setPropertyStatus: setPropertyStatus,
    isSaved: isSaved, toggleSave: toggleSave, savedProperties: savedProperties,
    myConversations: myConversations, messagesOf: messagesOf, lastMessage: lastMessage,
    unreadFor: unreadFor, openConversation: openConversation, sendMessage: sendMessage,
    markConversationRead: markConversationRead,
    myApplications: myApplications, applicationsForProperty: applicationsForProperty,
    createApplication: createApplication, setApplicationStatus: setApplicationStatus,
    myVisits: myVisits, requestVisit: requestVisit, setVisitStatus: setVisitStatus,
    myNegotiations: myNegotiations, proposeTerms: proposeTerms, acceptTerms: acceptTerms,
    myContracts: myContracts, activeContract: activeContract,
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
