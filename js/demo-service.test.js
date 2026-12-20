/**
 * Pruebas de la capa demo: montos, pagos (débito, crédito, rechazo, reintento,
 * idempotencia), persistencia compartida entre roles y aislamiento del escenario
 * de cuenta nueva.
 *
 * Los módulos demo son IIFE de navegador. Se cargan en el ámbito global con un
 * localStorage mínimo en memoria.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

/* ── Entorno mínimo de navegador ─────────────────────────────────────── */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
  clear: () => store.clear(),
  key: (i) => Array.from(store.keys())[i] ?? null,
  get length() { return store.size; }
};
globalThis.window = globalThis;

for (const f of ['pricing.js', 'fotos.js', 'demo-fixtures.js', 'demo-state.js', 'demo-session.js', 'demo-service.js']) {
  runInThisContext(readFileSync(new URL(f, import.meta.url), 'utf8'), { filename: f });
}

const SESSION = globalThis.LOFTI_SESSION;
const SERVICE = globalThis.LOFTI_DEMO_SERVICE;
const STORE = globalThis.LOFTI_DEMO_STORE;

/* Borra almacenamiento y caché en memoria: equivale a un navegador limpio. */
function resetAll() {
  STORE.clearCache();
  store.clear();
}

function freshOwnerSameData() {
  /* Mismo dataset, otra cuenta: sin reiniciar, para comprobar que lo que
     escribe el inquilino lo ve el propietario. */
  SESSION.setRole('propietario');
  return SERVICE;
}

/* DEMO es la única clave y no trae rol, así que entrar es siempre
   startFromCode + setRole. Se recibe el rol, no un código. */
function freshActivity(role) {
  resetAll();
  SESSION.startFromCode('DEMO');
  SESSION.setRole(role === 'ARRENDADOR' ? 'propietario' : 'inquilino');
  STORE.reset(SESSION.datasetId());
  return SERVICE;
}

/* ds-blank ya no tiene clave en la puerta. Sigue existiendo para quien
   guardó esa sesión antes, y para que ?exit la borre, así que las pruebas
   de aislamiento entran escribiéndola igual que la habría dejado el
   navegador. */
function entrarEnBlanco(role) {
  localStorage.setItem('lofti.session.v1', JSON.stringify({
    v: 1, mode: 'demo', role: role, scenario: 'blank',
    datasetId: 'ds-blank',
    userId: role === 'propietario' ? 'u-new-owner' : 'u-new-tenant',
    startedAt: new Date().toISOString()
  }));
  return SERVICE;
}

/* ── Códigos de acceso ───────────────────────────────────────────────── */
test('elegir inquilino abre la cuenta con actividad', () => {
  freshActivity('INQUILINO');
  const s = SESSION.current();
  assert.equal(s.role, 'inquilino');
  assert.equal(s.scenario, 'activity');
  assert.equal(s.userId, 'u-tenant-1');
});

test('elegir propietario abre la misma cuenta por el otro lado', () => {
  freshActivity('ARRENDADOR');
  const s = SESSION.current();
  assert.equal(s.role, 'propietario');
  assert.equal(s.scenario, 'activity');
  assert.equal(s.userId, 'u-owner-1');
});

test('DEMO entra sin rol y cae en la cuenta con actividad', () => {
  resetAll();
  SESSION.startFromCode('DEMO');
  assert.equal(SESSION.needsRole(), true);
  assert.equal(SESSION.scenario(), 'activity');
  assert.equal(SESSION.datasetId(), 'ds-activity');
  SESSION.setRole('inquilino');
  assert.equal(SESSION.userId(), 'u-tenant-1');
});

test('los dos roles de DEMO miran el mismo conjunto de datos', () => {
  resetAll();
  SESSION.startFromCode('DEMO');
  SESSION.setRole('inquilino');
  const comoInquilino = SESSION.datasetId();
  SESSION.setRole('propietario');
  assert.equal(SESSION.datasetId(), comoInquilino);
  assert.equal(SESSION.userId(), 'u-owner-1');
});

test('la cuenta sin actividad sigue en pie para quien ya la tenía', () => {
  entrarEnBlanco('inquilino');
  assert.equal(SESSION.scenario(), 'blank');
  assert.equal(SESSION.datasetId(), 'ds-blank');
  assert.equal(SESSION.userId(), 'u-new-tenant');
});

test('DEMO es la única clave; el resto no abre nada', () => {
  assert.equal(SESSION.startFromCode('ARRENDATARIO'), null);
  assert.equal(SESSION.startFromCode('INQUILINO'), null);
  assert.equal(SESSION.startFromCode('ARRENDADOR'), null);
  assert.equal(SESSION.startFromCode('NUEVA'), null);
  assert.equal(SESSION.startFromCode('qwerty'), null);
  assert.equal(SESSION.startFromCode(''), null);
  assert.equal(SESSION.startFromCode(null), null);
});

/* La clave se escribe en un teléfono: el teclado pone mayúscula inicial y
   deja espacios al pegar. Exigirla exacta la hacía casi imposible. */
test('la clave no distingue mayúsculas ni espacios de sobra', () => {
  resetAll();
  assert.equal(SESSION.startFromCode('demo').datasetId, 'ds-activity');
  assert.equal(SESSION.startFromCode('  Demo  ').datasetId, 'ds-activity');
  assert.equal(SESSION.startFromCode('DEMO ').datasetId, 'ds-activity');
});

/* ── Montos del ejemplo de §26 ───────────────────────────────────────── */
test('renta $450.000 con débito', () => {
  const q = freshActivity('INQUILINO').quote(450000, 'debit');
  assert.equal(q.rentClp, 450000);
  assert.equal(q.tenantFeeClp, 10000);
  assert.equal(q.tenantTotalClp, 460000);
  assert.equal(q.ownerFeeClp, 10000);
  assert.equal(q.gatewayFeeClp, 6962);
  assert.equal(q.ownerNetClp, 433038);
});

/* SERVICE.quote renombra los campos de quoteMonthly, y leer un nombre que no
   existe devuelve undefined, que fmt imprime como «$NaN» sin que nada falle.
   Pasó: el panel y el historial del propietario mostraron «$NaN de Lofti».
   Esta prueba nombra los campos que la interfaz lee, para que renombrar uno
   rompa aquí y no en pantalla. */
test('quote expone con estos nombres todo lo que la interfaz imprime', () => {
  const q = freshActivity('INQUILINO').quote(450000, 'debit');
  for (const campo of ['rentClp', 'tenantFeeClp', 'tenantTotalClp',
                       'ownerFeeClp', 'gatewayFeeClp', 'ownerNetClp']) {
    assert.ok(Number.isSafeInteger(q[campo]), campo + ' no es un entero: ' + q[campo]);
  }
  /* Y cuadra: lo que paga el arrendatario y lo que recibe el propietario
     salen los dos de la misma renta. */
  assert.equal(q.rentClp + q.tenantFeeClp, q.tenantTotalClp);
  assert.equal(q.rentClp - q.ownerFeeClp - q.gatewayFeeClp, q.ownerNetClp);
});

test('con gastos comunes el total del arrendatario los suma una sola vez', () => {
  const q = freshActivity('INQUILINO').quote(450000, 'debit', 55000);
  assert.equal(q.gastosComunesClp, 55000);
  assert.equal(q.tenantTotalConGcClp, q.tenantTotalClp + 55000);
});

test('renta $450.000 con crédito', () => {
  const q = freshActivity('INQUILINO').quote(450000, 'credit');
  assert.equal(q.tenantTotalClp, 460000);
  assert.equal(q.gatewayFeeClp, 8568);
  assert.equal(q.ownerNetClp, 431432);
});

/* ── Pagos ───────────────────────────────────────────────────────────── */
test('pago rechazado, reintento y aprobación', () => {
  const svc = freshActivity('INQUILINO');
  const contract = svc.activeContract();
  assert.ok(contract, 'el inquilino con actividad tiene contrato activo');

  const pending = svc.nextPayment(contract.id);
  assert.ok(pending);
  assert.equal(pending.status, 'payment_pending');

  const rejected = svc.simulatePayment(pending.id, 'debit', 'rejected');
  assert.equal(rejected.ok, true);
  assert.equal(rejected.approved, false);
  assert.equal(rejected.payment.status, 'payment_rejected');
  assert.equal(rejected.payment.attempts, 1);

  const retried = svc.retryPayment(pending.id);
  assert.equal(retried.ok, true);
  assert.equal(retried.payment.status, 'payment_pending');

  const approved = svc.simulatePayment(pending.id, 'debit', 'approved');
  assert.equal(approved.approved, true);
  assert.equal(approved.payment.status, 'approved');
  assert.match(approved.payment.receiptId, /^DEMO-\d{6}-\d{4}$/);
  assert.equal(approved.quote.ownerNetClp, 433038);
});

test('un período aprobado no se cobra dos veces', () => {
  const svc = freshActivity('INQUILINO');
  const contract = svc.activeContract();
  const pending = svc.nextPayment(contract.id);
  svc.simulatePayment(pending.id, 'debit', 'approved');
  const again = svc.simulatePayment(pending.id, 'debit', 'approved');
  assert.equal(again.ok, false);
  assert.match(again.error, /ya está pagado/);
});

test('aprobar genera el siguiente período pendiente', () => {
  const svc = freshActivity('INQUILINO');
  const contract = svc.activeContract();
  const first = svc.nextPayment(contract.id);
  svc.simulatePayment(first.id, 'credit', 'approved');
  const next = svc.nextPayment(contract.id);
  assert.ok(next);
  assert.notEqual(next.period, first.period);
  assert.equal(next.status, 'payment_pending');
});

test('medio de pago y resultado inválidos se rechazan', () => {
  const svc = freshActivity('INQUILINO');
  const pending = svc.nextPayment(svc.activeContract().id);
  assert.equal(svc.simulatePayment(pending.id, 'efectivo', 'approved').ok, false);
  assert.equal(svc.simulatePayment(pending.id, 'debit', 'quizas').ok, false);
});

/* ── Dataset compartido entre roles ──────────────────────────────────── */
test('el mensaje del inquilino llega al propietario al cambiar de rol', () => {
  const svc = freshActivity('INQUILINO');
  const conv = svc.myConversations().filter((c) => c.propertyId === 20)[0];
  assert.ok(conv);
  const sent = svc.sendMessage(conv.id, 'Confirmo el jueves a las 19:00.');
  assert.equal(sent.ok, true);

  SESSION.setRole('propietario');
  assert.equal(SESSION.userId(), 'u-owner-1');
  const ownerConv = svc.myConversations().filter((c) => c.id === conv.id)[0];
  assert.ok(ownerConv, 'la conversación es visible para el propietario');
  assert.ok(svc.unreadFor(ownerConv) >= 1, 'queda como no leído');
  const last = svc.lastMessage(conv.id);
  assert.equal(last.body, 'Confirmo el jueves a las 19:00.');
  assert.equal(last.from, 'u-tenant-1');

  const reply = svc.sendMessage(conv.id, 'Perfecto, confirmado.');
  assert.equal(reply.ok, true);
  SESSION.setRole('inquilino');
  assert.equal(svc.lastMessage(conv.id).body, 'Perfecto, confirmado.');
});

test('el pago del inquilino aparece en la cuenta del propietario', () => {
  const svc = freshActivity('INQUILINO');
  const contract = svc.activeContract();
  const pending = svc.nextPayment(contract.id);
  svc.simulatePayment(pending.id, 'debit', 'approved');

  SESSION.setRole('propietario');
  const paid = svc.paymentsOf(contract.id).filter((p) => p.period === pending.period)[0];
  assert.equal(paid.status, 'approved');
  const settlement = svc.settlementFor(paid);
  assert.equal(settlement.ownerNetClp, 433038);
  assert.ok(svc.myNotifications().some((n) => n.kind === 'payment'));
});

test('la persistencia sobrevive a recargar la página', () => {
  const svc = freshActivity('INQUILINO');
  const conv = svc.myConversations()[0];
  svc.sendMessage(conv.id, 'Mensaje que debe persistir.');
  /* Simula recarga: se vacía la caché en memoria, no el almacenamiento. */
  STORE.clearCache();
  const raw = JSON.parse(localStorage.getItem(STORE.keyFor('ds-activity')));
  assert.ok(raw.messages.some((m) => m.body === 'Mensaje que debe persistir.'));
  assert.ok(SERVICE.messagesOf(conv.id).some((m) => m.body === 'Mensaje que debe persistir.'));
});

/* ── Aislamiento del escenario de cuenta nueva ───────────────────────── */
test('la cuenta nueva no tiene actividad propia pero sí catálogo', () => {
  resetAll();
  entrarEnBlanco('inquilino');
  assert.equal(SERVICE.myConversations().length, 0);
  assert.equal(SERVICE.savedProperties().length, 0);
  assert.equal(SERVICE.myApplications().length, 0);
  assert.equal(SERVICE.myContracts().length, 0);
  assert.equal(SERVICE.myPayments().length, 0);
  assert.equal(SERVICE.activeContract(), null);
  assert.ok(SERVICE.catalog().length >= 5, 'el catálogo sigue disponible');
});

test('la cuenta nueva de propietario no tiene propiedades propias', () => {
  resetAll();
  entrarEnBlanco('propietario');
  assert.equal(SERVICE.myProperties().length, 0);
});

test('el escenario vacío y el escenario con actividad no se mezclan', () => {
  resetAll();
  entrarEnBlanco('inquilino');
  const draftProp = SERVICE.catalog()[0];
  SERVICE.toggleSave(draftProp.id);
  assert.equal(SERVICE.savedProperties().length, 1);

  SESSION.startFromCode('DEMO');
  SESSION.setRole('inquilino');
  assert.equal(SESSION.datasetId(), 'ds-activity');
  assert.equal(SERVICE.savedProperties().length, 2, 'el escenario con actividad conserva sus guardados');

  entrarEnBlanco('inquilino');
  assert.equal(SERVICE.savedProperties().length, 1, 'el escenario vacío conserva el suyo');
});

test('reiniciar un escenario no borra el otro', () => {
  resetAll();
  entrarEnBlanco('inquilino');
  SERVICE.toggleSave(SERVICE.catalog()[0].id);

  SESSION.startFromCode('DEMO');
  SESSION.setRole('inquilino');
  SERVICE.toggleSave(SERVICE.catalog()[0].id);
  const beforeReset = SERVICE.savedProperties().length;
  SERVICE.resetScenario();
  assert.equal(SERVICE.savedProperties().length, 2, 'vuelve a los guardados de fábrica');
  assert.notEqual(beforeReset, 0);

  entrarEnBlanco('inquilino');
  assert.equal(SERVICE.savedProperties().length, 1, 'el escenario vacío quedó intacto');
});

/* ── Postulaciones y negociación ─────────────────────────────────────── */
test('postular dos veces a la misma propiedad se rechaza', () => {
  const svc = freshActivity('INQUILINO');
  const target = svc.catalog().filter((p) => p.id === 2)[0];
  const first = svc.createApplication(target.id, 'Me interesa.');
  assert.equal(first.ok, true);
  assert.equal(first.application.status, 'app_sent');
  const second = svc.createApplication(target.id, 'Insisto.');
  assert.equal(second.ok, false);
});

test('la postulación no salta de enviada a aceptada', () => {
  const svc = freshActivity('ARRENDADOR');
  const app = svc.applicationsForProperty(21).filter((a) => a.status === 'app_sent')[0];
  assert.ok(app);
  const jump = svc.setApplicationStatus(app.id, 'app_accepted');
  assert.equal(jump.ok, false);
  assert.match(jump.error, /Transición no permitida/);
  assert.equal(svc.setApplicationStatus(app.id, 'app_reviewing').ok, true);
  assert.equal(svc.setApplicationStatus(app.id, 'app_accepted').ok, true);
});

/* Un piso arrendado no se puede volver a arrendar. Sin esta prueba nadie
   defiende la regla: el propietario aceptaba una segunda postulación sobre
   la misma vivienda y quedaban dos acuerdos abiertos para un solo inmueble. */
test('no se acepta una postulación de una vivienda ya arrendada', () => {
  const svc = freshActivity('INQUILINO');
  /* La propiedad 21 llega con dos postulaciones: app-2, aceptada y ya en
     negociación, y app-3, todavía enviada. Se lleva app-2 hasta contrato
     firmado y después se intenta aceptar app-3, que es el camino por el que
     el mismo piso quedaba arrendado dos veces. */
  const neg = svc.myNegotiations()[0];
  svc.acceptTerms(neg.id);
  SESSION.setRole('propietario');
  svc.acceptTerms(neg.id);
  const c = svc.createContractFromNegotiation(neg.id).contract;
  svc.setContractStatus(c.id, 'contract_in_review');
  svc.setContractStatus(c.id, 'contract_pending_acceptance');
  svc.acceptContract(c.id);
  SESSION.setRole('inquilino');
  svc.acceptContract(c.id);
  svc.signContractSimulated(c.id);
  SESSION.setRole('propietario');
  assert.equal(svc.signContractSimulated(c.id).contract.status, 'active');

  const otra = svc.applicationsForProperty(c.propertyId)
    .filter((a) => a.status === 'app_sent')[0];
  assert.ok(otra, 'queda una postulación sin resolver sobre el mismo piso');
  assert.equal(svc.setApplicationStatus(otra.id, 'app_reviewing').ok, true);
  const aceptar = svc.setApplicationStatus(otra.id, 'app_accepted');
  assert.equal(aceptar.ok, false, 'no se puede arrendar dos veces el mismo piso');
  assert.match(aceptar.error, /ya está arrendada/);
});

test('activeContracts devuelve todos los vigentes, no solo el primero', () => {
  const svc = freshActivity('ARRENDADOR');
  const todos = svc.activeContracts();
  assert.ok(Array.isArray(todos));
  assert.equal(svc.activeContract(), todos[0] || null);
});

test('aceptar una postulación crea la negociación', () => {
  const svc = freshActivity('ARRENDADOR');
  const app = svc.applicationsForProperty(21).filter((a) => a.status === 'app_sent')[0];
  svc.setApplicationStatus(app.id, 'app_reviewing');
  svc.setApplicationStatus(app.id, 'app_accepted');
  const neg = svc.myNegotiations().filter((n) => n.applicationId === app.id)[0];
  assert.ok(neg);
  assert.equal(neg.status, 'agreement_pending');
  assert.equal(neg.rentClp, 390000);
});

test('cambiar una condición invalida las aceptaciones', () => {
  const svc = freshActivity('INQUILINO');
  const neg = svc.myNegotiations()[0];
  svc.acceptTerms(neg.id);
  SESSION.setRole('propietario');
  const both = svc.acceptTerms(neg.id);
  assert.equal(both.bothAccepted, true);
  assert.equal(both.negotiation.status, 'agreement_confirmed');

  const changed = svc.proposeTerms(neg.id, { rentClp: 430000 });
  assert.equal(changed.invalidated, true);
  assert.equal(changed.negotiation.tenantAcceptedAt, null);
  assert.equal(changed.negotiation.ownerAcceptedAt, null);
  assert.equal(changed.negotiation.status, 'agreement_pending');
  assert.equal(changed.negotiation.revision, 1);
});

test('aceptar no es firmar', () => {
  const svc = freshActivity('INQUILINO');
  const neg = svc.myNegotiations()[0];
  svc.acceptTerms(neg.id);
  SESSION.setRole('propietario');
  svc.acceptTerms(neg.id);
  const created = svc.createContractFromNegotiation(neg.id);
  assert.equal(created.ok, true);
  const c = created.contract;
  assert.equal(c.status, 'contract_draft');
  assert.equal(svc.signContractSimulated(c.id).ok, false, 'no se puede firmar un borrador');
  svc.setContractStatus(c.id, 'contract_in_review');
  svc.setContractStatus(c.id, 'contract_pending_acceptance');
  svc.acceptContract(c.id);
  SESSION.setRole('inquilino');
  const accepted = svc.acceptContract(c.id);
  assert.equal(accepted.contract.status, 'contract_pending_signature');
  const firmaInquilino = svc.signContractSimulated(c.id);
  assert.equal(firmaInquilino.ok, true);
  assert.equal(firmaInquilino.bothSigned, false, 'una sola firma no activa nada');
  assert.equal(firmaInquilino.contract.status, 'contract_pending_signature');
  SESSION.setRole('propietario');
  const signed = svc.signContractSimulated(c.id);
  assert.equal(signed.ok, true);
  assert.equal(signed.contract.simulatedSignature, true);
  assert.equal(signed.contract.status, 'active');
  assert.ok(svc.nextPayment(c.id), 'el contrato firmado deja un pago pendiente');
});

/* ── Publicación ─────────────────────────────────────────────────────── */
test('publicar un borrador incompleto se rechaza con el detalle', () => {
  const svc = freshActivity('ARRENDADOR');
  const draft = svc.myProperties().filter((p) => p.status === 'draft')[0];
  assert.ok(draft);
  const refused = svc.publishProperty(draft.id);
  assert.equal(refused.ok, false);
  assert.match(refused.error, /Falta completar/);
  assert.equal(svc.property(draft.id).status, 'draft');
});

test('un borrador completo se publica y entra al catálogo', () => {
  const svc = freshActivity('ARRENDADOR');
  const draft = svc.createDraft({
    titulo: 'Departamento 1D en Providencia', comuna: 'Providencia', tipo: 'departamento',
    precio: 410000, piezas: 1, banos: 1, m2: 36, disponible: '2027-02-01'
  });
  /* Un borrador con todos los datos pero sin fotografías ya no se publica. */
  const sinFotos = svc.publishProperty(draft.id);
  assert.equal(sinFotos.ok, false, 'un aviso sin fotografías no entra al catálogo');
  assert.equal(sinFotos.faltanFotos, 5);
  assert.ok(!svc.catalog().some((p) => p.id === draft.id));

  svc.registrarFotosDeAviso(draft.id, fotosDe(5));
  const published = svc.publishProperty(draft.id);
  assert.equal(published.ok, true);
  assert.equal(published.property.status, 'published');
  assert.ok(svc.catalog().some((p) => p.id === draft.id));
});

const fotosDe = (n, portadas = 1) => Array.from({ length: n }, (_, i) => ({
  id: 'f' + i, espacio: 'living', portada: i < portadas, tomadaEl: Date.now(), origen: 'captura-en-vivo'
}));

test('cuatro fotografías no bastan, y cinco sin portada tampoco', () => {
  const svc = freshActivity('ARRENDADOR');
  const draft = svc.createDraft({
    titulo: 'Estudio en Ñuñoa', comuna: 'Ñuñoa', tipo: 'estudio',
    precio: 320000, piezas: 1, banos: 1, m2: 28, disponible: '2027-03-01'
  });

  svc.registrarFotosDeAviso(draft.id, fotosDe(4));
  const cuatro = svc.publishProperty(draft.id);
  assert.equal(cuatro.ok, false);
  assert.equal(cuatro.faltanFotos, 1);
  assert.match(cuatro.error, /tienes 4 de 5/);

  svc.registrarFotosDeAviso(draft.id, fotosDe(5, 0));
  const sinPortada = svc.publishProperty(draft.id);
  assert.equal(sinPortada.ok, false);
  assert.match(sinPortada.error, /portada/);

  svc.registrarFotosDeAviso(draft.id, fotosDe(5, 2));
  const dosPortadas = svc.publishProperty(draft.id);
  assert.equal(dosPortadas.ok, false);
  assert.match(dosPortadas.error, /2 fotografías marcadas como portada/);

  svc.registrarFotosDeAviso(draft.id, fotosDe(5));
  assert.equal(svc.publishProperty(draft.id).ok, true);
});

test('las fotografías de un borrador no son las de otro', () => {
  const svc = freshActivity('ARRENDADOR');
  const a = svc.createDraft({ titulo: 'Piso A', comuna: 'Ñuñoa', tipo: 'departamento',
    precio: 400000, piezas: 2, banos: 1, m2: 50, disponible: '2027-02-01' });
  const b = svc.createDraft({ titulo: 'Piso B', comuna: 'Ñuñoa', tipo: 'departamento',
    precio: 450000, piezas: 2, banos: 1, m2: 55, disponible: '2027-02-01' });

  svc.registrarFotosDeAviso(a.id, fotosDe(5));
  /* Antes las fotos vivían en una sola cubeta, 'aviso-nuevo', y publicar B
     pasaba la validación con las fotografías de A. */
  const bSinFotos = svc.publishProperty(b.id);
  assert.equal(bSinFotos.ok, false, 'B no hereda las fotografías de A');
  assert.equal(svc.publishProperty(a.id).ok, true);
});

test('nadie registra fotografías en la propiedad de otra cuenta', () => {
  const svc = freshActivity('ARRENDADOR');
  const ajena = svc.catalog().filter((p) => p.ownerId !== 'u-owner-1')[0];
  const r = svc.registrarFotosDeAviso(ajena.id, fotosDe(5));
  assert.equal(r.ok, false);
  assert.match(r.error, /no es de esta cuenta/);
});

test('no se puede publicar la propiedad de otra cuenta', () => {
  const svc = freshActivity('ARRENDADOR');
  const other = svc.catalog().filter((p) => p.ownerId !== 'u-owner-1')[0];
  const refused = svc.setPropertyStatus(other.id, 'paused');
  assert.equal(refused.ok, false);
  assert.match(refused.error, /no es de esta cuenta/);
});

/* ── Mantenimiento ───────────────────────────────────────────────────── */
test('la solicitud de mantenimiento recorre sus estados', () => {
  const svc = freshActivity('INQUILINO');
  const contract = svc.activeContract();
  const created = svc.createMaintenance(contract.id, 'Problema con el calefón', 'No calienta el agua.', 'gasfiteria');
  assert.equal(created.ok, true);
  assert.equal(created.request.status, 'received');

  SESSION.setRole('propietario');
  assert.ok(svc.myMaintenance().some((m) => m.id === created.request.id));
  assert.equal(svc.replyMaintenance(created.request.id, 'Mando un técnico el lunes.').ok, true);
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'in_review').ok, true);
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'coordinating').ok, true);
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'solution_proposed').ok, true);

  /* El propietario propone la solución; no la da por buena él mismo. */
  const cierraElDueno = svc.setMaintenanceStatus(created.request.id, 'resolved');
  assert.equal(cierraElDueno.ok, false, 'quien arregla no confirma su propio arreglo');
  assert.match(cierraElDueno.error, /reportó/);

  SESSION.setRole('inquilino');
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'resolved').ok, true);
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'in_review').ok, false);
  /* Un arreglo que no duró se reabre en el mismo hilo. */
  assert.equal(svc.setMaintenanceStatus(created.request.id, 'reopened').ok, true);
});

/* ── Coherencia del dataset ──────────────────────────────────────────── */
test('identificadores únicos y referencias válidas', () => {
  const svc = freshActivity('INQUILINO');
  const d = svc.dataset();
  for (const key of ['users', 'properties', 'conversations', 'messages', 'applications',
                     'visits', 'negotiations', 'contracts', 'payments', 'maintenance', 'notifications']) {
    const ids = d[key].map((x) => x.id);
    assert.equal(new Set(ids).size, ids.length, `ids duplicados en ${key}`);
  }
  const userIds = new Set(d.users.map((u) => u.id));
  const propIds = new Set(d.properties.map((p) => p.id));
  const convIds = new Set(d.conversations.map((c) => c.id));
  const contractIds = new Set(d.contracts.map((c) => c.id));

  d.properties.forEach((p) => assert.ok(userIds.has(p.ownerId), `propiedad ${p.id} sin propietario`));
  d.conversations.forEach((c) => {
    assert.ok(propIds.has(c.propertyId), `conversación ${c.id} sin propiedad`);
    c.participants.forEach((u) => assert.ok(userIds.has(u), `participante ${u} inexistente`));
  });
  d.messages.forEach((m) => {
    assert.ok(convIds.has(m.conversationId), `mensaje ${m.id} sin conversación`);
    assert.ok(userIds.has(m.from), `mensaje ${m.id} sin autor`);
  });
  d.applications.forEach((a) => {
    assert.ok(propIds.has(a.propertyId));
    assert.ok(userIds.has(a.tenantId) && userIds.has(a.ownerId));
  });
  d.payments.forEach((p) => {
    assert.ok(contractIds.has(p.contractId), `pago ${p.id} sin contrato`);
    assert.ok(p.rentClp > 0, `pago ${p.id} sin renta`);
  });
  d.maintenance.forEach((m) => assert.ok(contractIds.has(m.contractId)));
  d.negotiations.forEach((n) => assert.ok(propIds.has(n.propertyId)));
});

test('la propiedad arrendada no aparece en el catálogo', () => {
  const svc = freshActivity('ARRENDADOR');
  const rented = svc.property(20);
  assert.equal(rented.status, 'rented');
  assert.equal(svc.catalog().some((p) => p.id === 20), false);
});

test('no hay períodos de pago duplicados', () => {
  const svc = freshActivity('INQUILINO');
  const periods = svc.paymentsOf(svc.activeContract().id).map((p) => p.period);
  assert.equal(new Set(periods).size, periods.length);
});

test('el historial de pagos tiene exactamente un período abierto', () => {
  const svc = freshActivity('INQUILINO');
  const open = svc.paymentsOf(svc.activeContract().id)
    .filter((p) => p.status === 'payment_pending' || p.status === 'payment_rejected');
  assert.equal(open.length, 1);
});

/* ── Recorrido buscar → postular → conversar (§15) ────────────────────── */

test('postular desde el catálogo deja la postulación a la vista del propietario', () => {
  const svc = freshActivity('INQUILINO');
  const already = svc.myApplications().map((a) => a.propertyId);
  const target = svc.catalog().find(
    (p) => p.ownerId === 'u-owner-1' && already.indexOf(p.id) === -1
  ) || svc.catalog().find((p) => already.indexOf(p.id) === -1);
  assert.ok(target, 'el catálogo debe ofrecer una vivienda sin postulación previa');

  const r = svc.createApplication(target.id);
  assert.equal(r.ok, true);
  assert.equal(r.application.status, 'app_sent');

  const owner = freshOwnerSameData();
  const seen = owner.applicationsForProperty(target.id).find((a) => a.id === r.application.id);
  assert.ok(seen, 'la postulación recién creada queda en el dataset compartido');
  assert.equal(seen.tenantId, 'u-tenant-1');
});

test('escribir al propietario abre una conversación que ambos ven', () => {
  const svc = freshActivity('INQUILINO');
  const target = svc.catalog().find((p) => p.ownerId === 'u-owner-2');
  const r = svc.openConversation(target.id, 'Hola, ¿sigue disponible?');
  assert.equal(r.ok, true);

  const mineLast = svc.lastMessage(r.conversation.id);
  assert.equal(mineLast.body, 'Hola, ¿sigue disponible?');

  SESSION.setRole('propietario');
  assert.equal(SERVICE.myConversations().some((c) => c.id === r.conversation.id), false,
    'u-owner-1 no participa en una conversación de u-owner-2');
});

test('no se puede postular ni escribir a la propiedad propia', () => {
  const svc = freshActivity('ARRENDADOR');
  const own = svc.myProperties().find((p) => p.status === 'published');
  assert.equal(svc.createApplication(own.id).ok, false);
  assert.equal(svc.openConversation(own.id, 'hola').ok, false);
});

/* ── Pasarela: rechazo, reintento y contrato (§16 y §17) ──────────────── */

test('un pago rechazado necesita volver a pendiente antes de aprobarse', () => {
  const svc = freshActivity('INQUILINO');
  const pending = svc.nextPayment(svc.activeContract().id);

  assert.equal(svc.simulatePayment(pending.id, 'debit', 'rejected').ok, true);
  assert.equal(svc.paymentsOf(svc.activeContract().id)
    .find((p) => p.id === pending.id).status, 'payment_rejected');

  /* El salto directo no existe en la máquina de estados. */
  assert.equal(svc.simulatePayment(pending.id, 'debit', 'approved').ok, false);

  assert.equal(svc.retryPayment(pending.id).ok, true);
  const ok = svc.simulatePayment(pending.id, 'debit', 'approved');
  assert.equal(ok.ok, true);
  assert.equal(ok.payment.status, 'approved');
  assert.ok(/^DEMO-\d{6}-\d{4}$/.test(ok.payment.receiptId));
});

test('el contrato pasa por aceptación antes de la firma', () => {
  const svc = freshActivity('ARRENDADOR');
  const neg = svc.myNegotiations().find((n) => n.status === 'agreement_pending');
  assert.ok(neg, 'debe existir una negociación abierta');

  svc.proposeTerms(neg.id, { startDate: '2027-04-01' });
  svc.acceptTerms(neg.id);
  SESSION.setRole('inquilino');
  SERVICE.acceptTerms(neg.id);

  const made = SERVICE.createContractFromNegotiation(neg.id);
  assert.equal(made.ok, true);
  const id = made.contract.id;

  /* Firmar un borrador no se puede. */
  assert.equal(SERVICE.signContractSimulated(id).ok, false);

  SERVICE.setContractStatus(id, 'contract_in_review');
  SERVICE.setContractStatus(id, 'contract_pending_acceptance');
  SERVICE.acceptContract(id);
  /* Con una sola aceptación tampoco. */
  assert.equal(SERVICE.signContractSimulated(id).ok, false);

  SESSION.setRole('propietario');
  SERVICE.acceptContract(id);
  const firmaProp = SERVICE.signContractSimulated(id);
  assert.equal(firmaProp.ok, true);
  assert.equal(firmaProp.bothSigned, false);
  SESSION.setRole('inquilino');
  const signed = SERVICE.signContractSimulated(id);
  assert.equal(signed.ok, true);
  assert.equal(signed.contract.simulatedSignature, true);
  assert.equal(SERVICE.property(signed.contract.propertyId).status, 'rented');
});

/* ── Publicación por pasos y mantención (§18 y §21) ───────────────────── */

test('publicar exige los datos mínimos, no solo apretar el botón', () => {
  const svc = freshActivity('ARRENDADOR');
  const draft = svc.createDraft({ titulo: 'Estudio en Ñuñoa' });

  const sinNada = svc.publishProperty(draft.id);
  assert.equal(sinNada.ok, false);
  assert.match(sinNada.error, /comuna/);
  assert.equal(svc.property(draft.id).status, 'draft');

  svc.updateProperty(draft.id, { comuna: 'Ñuñoa', precio: 380000, piezas: 1, banos: 1 });
  assert.equal(svc.publishProperty(draft.id).ok, false, 'falta la fecha de disponibilidad');

  svc.updateProperty(draft.id, { disponible: '2027-05-01' });
  /* Con todos los datos sigue faltando lo que ve quien busca: las fotografías. */
  const sinFotos = svc.publishProperty(draft.id);
  assert.equal(sinFotos.ok, false);
  assert.match(sinFotos.error, /fotograf/);

  svc.registrarFotosDeAviso(draft.id, fotosDe(5));
  const ok = svc.publishProperty(draft.id);
  assert.equal(ok.ok, true);
  assert.equal(svc.property(draft.id).status, 'published');
  assert.ok(svc.catalog().some((p) => p.id === draft.id), 'debe aparecer en el catálogo');
});

test('el borrador guarda lo escrito entre un paso y otro', () => {
  const svc = freshActivity('ARRENDADOR');
  const draft = svc.createDraft({ titulo: 'Casa en Macul', tipo: 'casa' });
  svc.updateProperty(draft.id, { piezas: 3, banos: 2 });
  svc.updateProperty(draft.id, { precio: 520000 });

  const saved = svc.property(draft.id);
  assert.equal(saved.titulo, 'Casa en Macul');
  assert.equal(saved.piezas, 3);
  assert.equal(saved.precio, 520000);
  assert.equal(saved.status, 'draft', 'guardar no publica');
});

test('la mantención la abre el inquilino y la cierra el propietario', () => {
  const svc = freshActivity('INQUILINO');
  const made = svc.createMaintenance(svc.activeContract().id,
    'Filtración en el baño del fondo', 'Gotea desde el techo.', 'filtracion');
  assert.equal(made.ok, true);
  assert.equal(made.request.status, 'received');

  SESSION.setRole('propietario');
  const mine = SERVICE.myMaintenance().find((m) => m.id === made.request.id);
  assert.ok(mine, 'el propietario ve la solicitud de su inquilino');

  assert.equal(SERVICE.setMaintenanceStatus(mine.id, 'in_review').ok, true);
  assert.equal(SERVICE.setMaintenanceStatus(mine.id, 'received').ok, false);

  assert.equal(SERVICE.replyMaintenance(mine.id, 'Mando al gásfiter el jueves.').ok, true);
  assert.equal(SERVICE.setMaintenanceStatus(mine.id, 'solution_proposed').ok, true);

  SESSION.setRole('inquilino');
  const seen = SERVICE.myMaintenance().find((m) => m.id === made.request.id);
  assert.equal(seen.status, 'solution_proposed');
  assert.equal(seen.replies.length, 1, 'la respuesta la ve la otra parte');
  /* Cierra quien reportó, que es quien sabe si quedó resuelto. */
  assert.equal(SERVICE.setMaintenanceStatus(seen.id, 'resolved').ok, true);
});

test('el estado de un caso no lo cambia quien no es parte de el', () => {
  const svc = freshActivity('INQUILINO');
  const made = svc.createMaintenance(svc.activeContract().id,
    'Enchufe suelto en la cocina', 'Chispea al conectar.', 'electricidad');
  assert.equal(made.ok, true);

  /* Un tercero con el id a mano no cambia nada: antes esta funcion no
     comprobaba ninguna relacion con el caso. */
  const caso = svc.dataset().maintenance.find((m) => m.id === made.request.id);
  const tenantReal = caso.tenantId;
  const ownerReal = caso.ownerId;
  caso.tenantId = 'u-nadie';
  caso.ownerId = 'u-tampoco';
  const ajeno = svc.setMaintenanceStatus(made.request.id, 'solution_proposed');
  assert.equal(ajeno.ok, false);
  assert.match(ajeno.error, /no es de esta cuenta/);
  caso.tenantId = tenantReal;
  caso.ownerId = ownerReal;
});

test('un borrador sin arriendo no se puede cotizar y no rompe la vista', function () {
  freshActivity('ARRENDADOR');
  var draft = SERVICE.createDraft({ titulo: 'Pieza en Ñuñoa', comuna: 'Ñuñoa' });

  assert.equal(SERVICE.quoteOrNull(draft.precio), null, 'sin precio no hay cotización');
  assert.equal(SERVICE.quoteOrNull(0), null);
  assert.throws(function () { SERVICE.quote(0); }, /entero positivo/,
    'quote sigue siendo estricta: es lo que protege los montos');

  var q = SERVICE.quoteOrNull(450000);
  assert.equal(q.tenantTotalClp, 460000);
});

test('el contrato se activa solo cuando firman las dos partes', function () {
  var SERVICE = freshActivity('ARRENDADOR');
  var neg = SERVICE.myNegotiations()[0];
  SERVICE.acceptTerms(neg.id);
  freshOwnerSameData();
  SESSION.setRole('inquilino');
  SERVICE.acceptTerms(neg.id);

  var created = SERVICE.createContractFromNegotiation(neg.id);
  assert.ok(created.ok, created.error);
  var id = created.contract.id;

  SERVICE.setContractStatus(id, 'contract_in_review');
  SERVICE.setContractStatus(id, 'contract_pending_acceptance');
  SERVICE.acceptContract(id);
  SESSION.setRole('propietario');
  SERVICE.acceptContract(id);

  var uno = SERVICE.signContractSimulated(id);
  assert.ok(uno.ok);
  assert.equal(uno.bothSigned, false, 'una firma no basta');
  assert.equal(uno.contract.status, 'contract_pending_signature');

  assert.equal(SERVICE.signContractSimulated(id).ok, false, 'no se firma dos veces');

  SESSION.setRole('inquilino');
  var dos = SERVICE.signContractSimulated(id);
  assert.ok(dos.ok);
  assert.equal(dos.bothSigned, true);
  assert.equal(dos.contract.status, 'active');
  assert.ok(dos.contract.tenantSignedAt && dos.contract.ownerSignedAt);
});

test('una sesion inventada en localStorage no vale', function () {
  freshActivity('INQUILINO');

  function forzar(obj) {
    globalThis.localStorage.setItem('lofti.session.v1', JSON.stringify(obj));
    globalThis.localStorage.removeItem('lofti-role');
  }

  var base = { v: 1, mode: 'demo', role: 'inquilino', scenario: 'activity', datasetId: 'ds-activity' };

  forzar(Object.assign({}, base, { role: 'admin' }));
  assert.equal(SESSION.role(), null, 'un rol inventado no se acepta');

  forzar(Object.assign({}, base, { mode: 'real' }));
  assert.equal(SESSION.role(), null, 'un modo inventado no apaga la demostracion');
  assert.equal(SESSION.isDemo(), false, 'sin sesion valida no hay sesion de demo');

  forzar(Object.assign({}, base, { datasetId: 'ds-produccion' }));
  assert.equal(SESSION.role(), null, 'un dataset inventado no se acepta');

  /* Las claves heredadas de Object.prototype tambien son inventadas. La
     comprobacion era `VALID_MODE[s.mode]`, una lectura directa que recorre la
     cadena de prototipos, asi que 'constructor' y '__proto__' pasaban: la
     sesion quedaba valida y isDemo() devolvia false, que es justo el estado que
     suelta el bloqueo de /api/ y manda la rama de ?exit al backend real. */
  ['constructor', '__proto__', 'toString', 'valueOf', 'hasOwnProperty'].forEach(function (clave) {
    forzar(Object.assign({}, base, { mode: clave }));
    assert.equal(SESSION.role(), null, 'mode ' + clave + ' no se acepta');
    assert.equal(SESSION.isDemo(), false, 'mode ' + clave + ' no deja una sesion de demo');

    forzar(Object.assign({}, base, { role: clave }));
    assert.equal(SESSION.role(), null, 'role ' + clave + ' no se acepta');

    forzar(Object.assign({}, base, { datasetId: clave }));
    assert.equal(SESSION.role(), null, 'datasetId ' + clave + ' no se acepta');
  });

  forzar(base);
  assert.equal(SESSION.role(), 'inquilino', 'la sesion legitima sigue valiendo');
  assert.equal(SESSION.isDemo(), true);
});

test('markNotificationsRead marca una sola cuando recibe un id', () => {
  const S = freshActivity('INQUILINO');
  const antes = S.myNotifications();
  const sinLeer = antes.filter((n) => !n.read);
  assert.ok(sinLeer.length >= 2, 'el escenario necesita al menos dos sin leer');

  S.markNotificationsRead(sinLeer[0].id);

  const despues = S.myNotifications();
  const byId = (id) => despues.find((n) => n.id === id);
  assert.equal(byId(sinLeer[0].id).read, true, 'la elegida queda leida');
  assert.equal(byId(sinLeer[1].id).read, false, 'las demas no se tocan');

  S.markNotificationsRead();
  assert.equal(S.myNotifications().every((n) => n.read), true, 'sin id marca todas');
});

/* ── Estado del inmueble ───────────────────────────────────────────────── */

test('el estado del inmueble guarda, comparte y cierra la etapa', () => {
  const svc = freshActivity('INQUILINO');
  const id = svc.activeContract().id;
  const foto = { name: 'a.jpg', bytes: 1024, sha256: 'a'.repeat(64), dataUrl: 'data:image/jpeg;base64,AA' };

  const puesta = svc.addConditionPhotos(id, 'entrada', 'Living', 'Muro', [foto]);
  assert.equal(puesta.ok, true);
  assert.equal(svc.conditionReport(id).entrada.photos.length, 1);

  assert.equal(svc.addConditionPhotos(id, 'entrada', '', '', [foto]).ok, false, 'exige el espacio');
  assert.equal(svc.addConditionPhotos(id, 'otra', 'Living', '', [foto]).ok, false, 'exige una fase valida');

  assert.equal(svc.confirmConditionPhase(id, 'entrada').closed, false, 'falta la otra parte');
  assert.equal(svc.confirmConditionPhase(id, 'entrada').ok, false, 'no confirma dos veces');

  const duenio = freshOwnerSameData();
  assert.equal(duenio.conditionReport(id).entrada.photos.length, 1, 'la otra parte ve la fotografia');
  assert.equal(duenio.confirmConditionPhase(id, 'entrada').closed, true, 'la segunda cierra');
  assert.equal(duenio.addConditionPhotos(id, 'entrada', 'Cocina', '', [foto]).ok, false, 'cerrada no admite mas');
});

test('si no cabe en el navegador, lo dice en lugar de perder la fotografia', () => {
  const svc = freshActivity('INQUILINO');
  const id = svc.activeContract().id;
  const foto = { name: 'a.jpg', bytes: 1024, sha256: 'b'.repeat(64), dataUrl: 'data:image/jpeg;base64,AA' };

  const real = globalThis.localStorage.setItem;
  globalThis.localStorage.setItem = () => {
    const e = new Error('quota');
    e.name = 'QuotaExceededError';
    throw e;
  };
  const res = svc.addConditionPhotos(id, 'entrada', 'Living', '', [foto]);
  globalThis.localStorage.setItem = real;

  assert.equal(res.ok, false, 'no informa un exito que la recarga desmiente');
  assert.match(res.error, /espacio/i);

  /* La copia en memoria se descarto, asi que la lectura vuelve al disco y
     ninguna de las dos tiene la fotografia que no se guardo. */
  assert.equal(svc.conditionReport(id).entrada.photos.length, 0, 'nada quedo a medias');
});

/* ── Garantía modelo A ───────────────────────────────────────────────────
   Recorre el ejemplo del capítulo 9.8 con las operaciones reales, no solo
   con la aritmética: quién puede hacer cada cosa importa tanto como que las
   cifras cuadren. */

test('la garantía recorre el ejemplo 9.8 y cierra en 510.000 y 90.000', () => {
  const svc = freshActivity('INQUILINO');
  const cid = svc.activeContract().id;

  /* El dataset trae $450.000; el ejemplo del manual usa $600.000. */
  const ds = svc.dataset();
  ds.guarantees[0].respaldadoClp = 600000;
  ds.guarantees[0].aportantes[0].montoClp = 600000;

  let ficha = svc.fichaGarantia(cid);
  assert.equal(ficha.ok, true);
  assert.equal(ficha.papel, 'aportante', 'el inquilino aporta');
  assert.equal(ficha.cuentas.sinControversiaClp, 600000);
  assert.match(ficha.aviso, /no recibe, retiene ni devuelve/);

  /* El aportante no propone descuentos sobre su propia garantía. */
  const inquilinoPropone = svc.proponerDescuentoGarantia(cid, 'Pintura', 60000);
  assert.equal(inquilinoPropone.ok, false);
  assert.match(inquilinoPropone.error, /Solo quien recibió/);

  SESSION.setRole('propietario');
  assert.equal(SERVICE.proponerDescuentoGarantia(cid, 'Pintura del living', 60000, 'foto-1').ok, true);
  assert.equal(SERVICE.proponerDescuentoGarantia(cid, 'Puerta del dormitorio', 90000, 'foto-2').ok, true);

  /* Proponer no descuenta: los $150.000 siguen fuera de lo confirmado. */
  let vistaDueno = SERVICE.fichaGarantia(cid);
  assert.equal(vistaDueno.cuentas.descuentoDefinitivoClp, 0);
  assert.equal(vistaDueno.cuentas.descuentoPropuestoClp, 150000);
  assert.equal(vistaDueno.cuentas.cuadra, true);

  /* Y el beneficiario no se responde a sí mismo. */
  const ids = vistaDueno.guarantee.descuentos.map((d) => d.id);
  const duenoResponde = SERVICE.responderDescuentoGarantia(cid, ids[0], 'aceptado');
  assert.equal(duenoResponde.ok, false);
  assert.match(duenoResponde.error, /Solo quien entregó/);

  SESSION.setRole('inquilino');
  assert.equal(SERVICE.responderDescuentoGarantia(cid, ids[0], 'aceptado').ok, true);
  assert.equal(SERVICE.responderDescuentoGarantia(cid, ids[1], 'objetado').ok, true);
  /* Dos veces la misma respuesta no se registra dos veces. */
  assert.equal(SERVICE.responderDescuentoGarantia(cid, ids[1], 'aceptado').ok, false);

  ficha = SERVICE.fichaGarantia(cid);
  assert.equal(ficha.cuentas.sinControversiaClp, 450000, 'sin controversia');
  assert.equal(ficha.cuentas.descuentoDefinitivoClp, 60000, 'aceptados');
  assert.equal(ficha.cuentas.disputadoClp, 90000, 'disputados');
  assert.equal(ficha.cuentas.cuadra, true);

  /* Devolución de lo no discutido, con constancia. */
  SESSION.setRole('propietario');
  assert.equal(SERVICE.registrarDevolucionGarantia(cid, 450000, 'transferencia-8821', 'transferencia').ok, true);
  ficha = SERVICE.fichaGarantia(cid);
  assert.equal(ficha.cuentas.devueltoConfirmadoClp, 450000);
  assert.equal(ficha.cuentas.resuelta, false, 'queda la controversia de 90.000');

  /* Se aceptan $30.000 más de la controversia y se devuelven $60.000. */
  assert.equal(SERVICE.proponerDescuentoGarantia(cid, 'Acuerdo sobre la puerta', 30000, 'acta').ok, true);
  const vista2 = SERVICE.fichaGarantia(cid);
  const nuevo = vista2.guarantee.descuentos.find((d) => d.estado === 'propuesto');
  SESSION.setRole('inquilino');
  assert.equal(SERVICE.responderDescuentoGarantia(cid, nuevo.id, 'aceptado').ok, true);
  /* Y se retira la objeción original, que quedó sustituida por el acuerdo. */
  const dsAhora = SERVICE.dataset().guarantees[0];
  dsAhora.descuentos.find((d) => d.id === ids[1]).estado = 'retirado';

  SESSION.setRole('propietario');
  assert.equal(SERVICE.registrarDevolucionGarantia(cid, 60000, 'transferencia-9140', 'transferencia').ok, true);

  ficha = SERVICE.fichaGarantia(cid);
  assert.equal(ficha.cuentas.devueltoConfirmadoClp, 510000, 'restituidos');
  assert.equal(ficha.cuentas.descuentoDefinitivoClp, 90000, 'descontados');
  assert.equal(ficha.cuentas.devueltoConfirmadoClp + ficha.cuentas.descuentoDefinitivoClp, 600000);
  assert.equal(ficha.cuentas.disputadoClp, 0);
  assert.equal(ficha.cuentas.cuadra, true);
  assert.equal(ficha.cuentas.resuelta, true);
});

test('una devolución sin constancia no se muestra como devuelta', () => {
  const svc = freshActivity('ARRENDADOR');
  const cid = SERVICE.myContracts()[0].id;
  assert.equal(SERVICE.registrarDevolucionGarantia(cid, 450000, '', 'efectivo').ok, true);
  const ficha = SERVICE.fichaGarantia(cid);
  assert.equal(ficha.cuentas.devueltoConfirmadoClp, 0);
  assert.equal(ficha.cuentas.devueltoDeclaradoClp, 450000);
  assert.equal(ficha.cuentas.resuelta, false);
});

test('las devoluciones no pueden superar el saldo respaldado', () => {
  freshActivity('ARRENDADOR');
  const cid = SERVICE.myContracts()[0].id;
  assert.equal(SERVICE.registrarDevolucionGarantia(cid, 450000, 'c-1').ok, true);
  const extra = SERVICE.registrarDevolucionGarantia(cid, 1000, 'c-2');
  assert.equal(extra.ok, false);
  assert.match(extra.error, /no está en controversia/);
});

/* El fallo que esta prueba fija: el tope miraba el saldo entero y no lo que
   quedaba libre, asi que con un descuento aceptado se podia devolver de mas y
   dejar la garantia descuadrada para siempre, porque no hay ninguna funcion
   que anule una devolucion. */
test('una devolución no puede superar lo que no está en controversia', () => {
  freshActivity('ARRENDADOR');
  const cid = SERVICE.myContracts()[0].id;
  const base = SERVICE.fichaGarantia(cid).cuentas.baseClp;
  assert.equal(base, 450000);

  assert.equal(
    SERVICE.proponerDescuentoGarantia(cid, 'Daño en el muro', 200000).ok, true);

  /* El aportante es la otra cuenta del mismo dataset: acepta el descuento. */
  SESSION.setRole('inquilino');
  const dsc = SERVICE.fichaGarantia(cid).guarantee.descuentos[0];
  assert.equal(SERVICE.responderDescuentoGarantia(cid, dsc.id, 'aceptado').ok, true);

  freshOwnerSameData();
  assert.equal(SERVICE.fichaGarantia(cid).cuentas.sinControversiaClp, 250000);

  const demas = SERVICE.registrarDevolucionGarantia(cid, 450000, 'c-1');
  assert.equal(demas.ok, false, 'el saldo entero con un descuento ya aceptado');

  const justo = SERVICE.registrarDevolucionGarantia(cid, 250000, 'c-1');
  assert.equal(justo.ok, true);
  const cuentas = SERVICE.fichaGarantia(cid).cuentas;
  assert.equal(cuentas.cuadra, true);
  assert.equal(cuentas.controlClp, cuentas.baseClp);
});

/* proposeTerms no comprobaba nada: una renta con decimales entraba en
   localStorage y al repintar quoteMonthly lanzaba, dejando la pagina de
   negociacion en blanco en cada recarga. */
test('proposeTerms rechaza los términos que quoteMonthly no admite', () => {
  const svc = freshActivity('INQUILINO');
  const n = svc.myNegotiations()[0];
  assert.ok(n, 'hace falta una negociación en el escenario');

  const conDecimales = svc.proposeTerms(n.id, { rentClp: 450000.5 });
  assert.equal(conDecimales.ok, false);
  assert.match(conDecimales.error, /entero positivo/);

  assert.equal(svc.proposeTerms(n.id, { rentClp: 0 }).ok, false);
  assert.equal(svc.proposeTerms(n.id, { depositClp: -780000 }).ok, false);
  assert.equal(svc.proposeTerms(n.id, { months: 0 }).ok, false);
  assert.equal(svc.proposeTerms(n.id, { months: 61 }).ok, false);

  /* Lo bueno sigue pasando, y la renta mala no se guardó por el camino. */
  const bien = svc.proposeTerms(n.id, { rentClp: 460000, months: 12 });
  assert.equal(bien.ok, true);
  assert.equal(bien.negotiation.rentClp, 460000);
  assert.doesNotThrow(() => svc.quote(svc.myNegotiations()[0].rentClp));
});

test('la recepción confirmada no se sobrescribe informando otra entrega', () => {
  const svc = freshActivity('INQUILINO');
  const cid = svc.activeContract().id;
  const otra = svc.informarEntregaGarantia(cid, { medio: 'efectivo', constancia: 'x' });
  assert.equal(otra.ok, false, 'lo confirmado no se edita');
  assert.match(otra.error, /pedir revisión/);
});

test('el beneficiario no se da por verificado sin identidad validada', () => {
  const svc = freshActivity('INQUILINO');
  const ficha = svc.fichaGarantia(svc.activeContract().id);
  assert.equal(ficha.beneficiarioVerificado, false);
});

test('un descuento aceptado no se retira de un lado solo', () => {
  freshActivity('ARRENDADOR');
  const cid = SERVICE.myContracts()[0].id;
  assert.equal(SERVICE.proponerDescuentoGarantia(cid, 'Pintura', 60000, 'foto').ok, true);
  const id = SERVICE.fichaGarantia(cid).guarantee.descuentos[0].id;

  /* Mientras está propuesto, quien lo propuso lo retira. */
  assert.equal(SERVICE.retirarDescuentoGarantia(cid, id).ok, true);
  assert.equal(SERVICE.fichaGarantia(cid).cuentas.descuentoPropuestoClp, 0);

  assert.equal(SERVICE.proponerDescuentoGarantia(cid, 'Puerta', 30000, 'acta').ok, true);
  const id2 = SERVICE.fichaGarantia(cid).guarantee.descuentos.find((d) => d.estado === 'propuesto').id;
  SESSION.setRole('inquilino');
  assert.equal(SERVICE.responderDescuentoGarantia(cid, id2, 'aceptado').ok, true);

  SESSION.setRole('propietario');
  const deshacer = SERVICE.retirarDescuentoGarantia(cid, id2);
  assert.equal(deshacer.ok, false, 'lo pactado no se deshace unilateralmente');
  assert.match(deshacer.error, /pedir revisión/);
});

test('una incidencia de pago queda registrada y rechaza datos incompletos', () => {
  freshActivity('INQUILINO');

  assert.equal(SERVICE.registrarIncidenciaDePago({ obligacion: '  ', importeClp: 1000, fecha: '2026-03-05' }).ok, false);
  assert.equal(SERVICE.registrarIncidenciaDePago({ obligacion: 'Renta', importeClp: 0, fecha: '2026-03-05' }).ok, false);
  assert.equal(SERVICE.registrarIncidenciaDePago({ obligacion: 'Renta', importeClp: 1000.5, fecha: '2026-03-05' }).ok, false);
  assert.equal(SERVICE.registrarIncidenciaDePago({ obligacion: 'Renta', importeClp: 1000 }).ok, false);

  const r = SERVICE.registrarIncidenciaDePago({
    supuesto: 'rechazo', obligacion: 'Renta de marzo',
    importeClp: 520000, fecha: '2026-03-05', evidencia: 'transferencia rechazada'
  });
  assert.equal(r.ok, true);
  /* Queda registrada, no gestionada: nadie prometió revisarla. */
  assert.equal(r.incident.estado, 'registrado');
  assert.equal(SERVICE.incidenciasDePago().length, 1);

  /* El propietario no ve las incidencias que registró el inquilino. */
  SESSION.setRole('propietario');
  assert.equal(SERVICE.incidenciasDePago().length, 0);
});

/* ── Vínculo entre conversación y postulación ──────────────────────────
   Auditoría V12, hallazgo 01: con dos interesados en un mismo aviso, los dos
   hilos abrían el mismo caso. El vínculo tiene que ser inequívoco o no
   existir. Es privacidad, así que cada escenario va con prueba. */

function conv(id) {
  return SERVICE.myConversations().filter(function (c) { return c.id === id; })[0];
}

function parchar(fn) {
  return STORE.patch(SESSION.datasetId(), fn);
}

function vinculoDe(convId) {
  const c = conv(convId);
  const a = SERVICE.applicationForConversation(c);
  return a ? a.id : null;
}

test('dos postulantes en el mismo aviso abren cada uno su postulación', () => {
  freshActivity('ARRENDADOR');
  /* conv-5: Martín (u-tenant-1) y conv-3: la segunda inquilina, ambos en 21. */
  assert.equal(vinculoDe('conv-5'), 'app-2');
  assert.equal(vinculoDe('conv-3'), 'app-3');
});

test('con cinco postulantes cada hilo sigue abriendo el suyo', () => {
  freshActivity('ARRENDADOR');
  parchar(function (d) {
    for (var i = 4; i <= 7; i++) {
      d.users.push({ id: 'u-t' + i, name: 'Postulante ' + i, role: 'inquilino' });
      d.applications.push({ id: 'app-' + i, propertyId: 21, tenantId: 'u-t' + i,
        ownerId: 'u-owner-1', status: 'app_sent', createdAt: Date.now(), updatedAt: Date.now() });
      d.conversations.push({ id: 'conv-t' + i, propertyId: 21,
        participants: ['u-t' + i, 'u-owner-1'], topic: 'application',
        unread: {}, updatedAt: Date.now() });
    }
  });
  for (var i = 4; i <= 7; i++) {
    assert.equal(vinculoDe('conv-t' + i), 'app-' + i);
  }
  /* Los dos originales no se contaminan. */
  assert.equal(vinculoDe('conv-5'), 'app-2');
  assert.equal(vinculoDe('conv-3'), 'app-3');
});

test('dos avisos del mismo dueño no se cruzan', () => {
  freshActivity('ARRENDADOR');
  parchar(function (d) {
    d.applications.push({ id: 'app-otro', propertyId: 20, tenantId: 'u-tenant-2',
      ownerId: 'u-owner-1', status: 'app_sent', createdAt: Date.now(), updatedAt: Date.now() });
    d.conversations.push({ id: 'conv-otro', propertyId: 20,
      participants: ['u-tenant-2', 'u-owner-1'], topic: 'application',
      unread: {}, updatedAt: Date.now() });
  });
  assert.equal(vinculoDe('conv-otro'), 'app-otro');
  assert.equal(vinculoDe('conv-3'), 'app-3');
});

test('una persona con postulaciones en varios avisos abre la del hilo', () => {
  freshActivity('INQUILINO');
  /* Martín postuló al 1 (app-1, con otro dueño) y al 21 (app-2). */
  assert.equal(vinculoDe('conv-2'), 'app-1');
  assert.equal(vinculoDe('conv-5'), 'app-2');
});

test('quien solo consultó se queda sin enlace', () => {
  freshActivity('ARRENDADOR');
  /* conv-4: tercer interesado en el 21, sin postular. */
  assert.equal(vinculoDe('conv-4'), null);
  /* Y el hilo del contrato vigente tampoco tiene postulación. */
  assert.equal(vinculoDe('conv-1'), null);
});

test('una postulación rechazada y otra nueva dejan la vigente', () => {
  freshActivity('ARRENDADOR');
  parchar(function (d) {
    d.applications.forEach(function (a) { if (a.id === 'app-3') a.status = 'app_rejected'; });
    d.applications.push({ id: 'app-3b', propertyId: 21, tenantId: 'u-tenant-2',
      ownerId: 'u-owner-1', status: 'app_sent', createdAt: Date.now(), updatedAt: Date.now() });
  });
  assert.equal(vinculoDe('conv-3'), 'app-3b');
});

test('una postulación rechazada sin reemplazo sigue siendo la del hilo', () => {
  freshActivity('ARRENDADOR');
  parchar(function (d) {
    d.applications.forEach(function (a) { if (a.id === 'app-3') a.status = 'app_rejected'; });
  });
  assert.equal(vinculoDe('conv-3'), 'app-3');
});

test('una postulación aceptada mantiene el vínculo', () => {
  freshActivity('INQUILINO');
  /* app-2 ya está aceptada en el escenario. */
  assert.equal(SERVICE.myApplications().filter(function (a) { return a.id === 'app-2'; })[0].status,
    'app_accepted');
  assert.equal(vinculoDe('conv-5'), 'app-2');
});

test('un hilo en el que no participo no resuelve ninguna postulación', () => {
  freshActivity('INQUILINO');
  /* conv-3 es de otra inquilina con la dueña: Martín no está en participants.
     myConversations ya no lo devuelve, así que se pasa el crudo. */
  const ajeno = SERVICE.dataset().conversations.filter(function (c) { return c.id === 'conv-3'; })[0];
  assert.equal(SERVICE.applicationForConversation(ajeno), null);
  assert.equal(conv('conv-3'), undefined);
});

test('cambiar de rol muestra la misma postulación por el otro lado', () => {
  freshActivity('INQUILINO');
  assert.equal(vinculoDe('conv-5'), 'app-2');
  freshOwnerSameData();
  assert.equal(vinculoDe('conv-5'), 'app-2');
});

test('alterar el orden de las postulaciones no cambia el resultado', () => {
  freshActivity('ARRENDADOR');
  const antes = [vinculoDe('conv-3'), vinculoDe('conv-5')];
  parchar(function (d) { d.applications.reverse(); });
  assert.deepEqual([vinculoDe('conv-3'), vinculoDe('conv-5')], antes);
});

test('el applicationId del hilo manda, y se comprueba', () => {
  freshActivity('ARRENDADOR');
  parchar(function (d) {
    d.conversations.forEach(function (c) {
      /* app-1 es de otro aviso y de otro dueño: no debe abrir nada. */
      if (c.id === 'conv-3') c.applicationId = 'app-1';
      if (c.id === 'conv-5') c.applicationId = 'app-2';
      if (c.id === 'conv-4') c.applicationId = 'app-inexistente';
    });
  });
  assert.equal(vinculoDe('conv-3'), null);
  assert.equal(vinculoDe('conv-5'), 'app-2');
  assert.equal(vinculoDe('conv-4'), null);
});
