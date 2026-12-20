/* Prueba de extremo a extremo del término. Siembra, prueba, limpia. */
import prisma from '../lib/prisma.js';
const BASE = 'http://localhost:3010/api';

async function sesion(email, password) {
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  if (!r.ok) throw new Error(`login ${email}: ${r.status} ${await r.text()}`);
  /* El token CSRF viaja en una cookie legible y se devuelve en la cabecera:
     el navegador lo hace solo en js/api.js, aquí hay que copiarlo a mano. */
  const cookies = r.headers.getSetCookie().map(c => c.split(';')[0]);
  const cookie = cookies.join('; ');
  const csrf = cookies.find(c => c.startsWith('lofti-csrf='));
  if (!csrf) throw new Error('el login no entregó cookie CSRF');
  return { cookie, csrfToken: csrf.split('=')[1] };
}

function pedir(s, metodo, ruta, cuerpo) {
  return fetch(BASE + ruta, {
    method: metodo,
    headers: { 'content-type': 'application/json', cookie: s.cookie, 'x-csrf-token': s.csrfToken },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  }).then(async r => ({ s: r.status, b: await r.json().catch(() => null) }));
}

const casos = [];
function comprobar(nombre, condicion, detalle) {
  casos.push({ nombre, ok: !!condicion, detalle });
}

const users = await prisma.user.findMany({ take: 2, orderBy: { id: 'asc' } });
const prop = await prisma.property.findFirst();
const app = await prisma.application.create({
  data: { tenantId: users[0].id, propertyId: prop.id, status: 'accepted' }
});
const neg = await prisma.negotiation.create({
  data: { applicationId: app.id, propertyId: prop.id, tenantId: users[0].id, ownerId: users[1].id, status: 'accepted' }
});
const contrato = await prisma.contract.create({
  data: {
    negotiationId: neg.id, propertyId: prop.id,
    tenantId: users[0].id, ownerId: users[1].id,
    status: 'active', rentClp: 420000, durationMonths: 12,
    startDate: '2026-01-01', commonExpenses: 'tenant', pets: 'no'
  }
});
console.log(`sembrado: contrato ${contrato.id}, inquilino ${users[0].email}, propietario ${users[1].email}`);

try {
  const inq = await sesion(users[0].email, 'demo1234');
  const prop2 = await sesion(users[1].email, 'demo1234');

  // 1. el atajo viejo tiene que estar muerto
  const atajo = await pedir(inq, 'PATCH', `/contracts/${contrato.id}/status`, { status: 'terminated' });
  comprobar('PATCH active→terminated ya no termina nada', atajo.s === 409, `${atajo.s} ${atajo.b?.error}`);
  const trasAtajo = await prisma.contract.findUnique({ where: { id: contrato.id } });
  comprobar('el contrato sigue activo tras el atajo', trasAtajo.status === 'active', trasAtajo.status);

  // 2. proponer no termina
  const abrir = await pedir(inq, 'POST', `/contracts/${contrato.id}/termination`, {
    via: 'mutuo_acuerdo', reason: 'Me traslado de ciudad', proposedEndDate: '2027-02-28'
  });
  comprobar('se puede abrir una solicitud', abrir.s === 201, `${abrir.s} ${abrir.b?.error || ''}`);
  const solId = abrir.b?.request?.id;
  const trasAbrir = await prisma.contract.findUnique({ where: { id: contrato.id } });
  comprobar('abrir una solicitud no cambia el estado del contrato', trasAbrir.status === 'active', trasAbrir.status);

  // 3. no se puede aceptar la propuesta propia
  const autoAceptar = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'acuerdo_pendiente_formalizacion'
  });
  comprobar('el iniciador no acepta su propia propuesta', autoAceptar.s === 403, `${autoAceptar.s} ${autoAceptar.b?.error}`);

  // 4. mutuo acuerdo no se formaliza saltándose a la otra parte
  const saltar = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'acta', evidenceRef: 'acta-1', effectiveEndDate: '2027-02-28'
  });
  comprobar('un mutuo acuerdo no se formaliza sin aceptación', saltar.s === 409, `${saltar.s} ${saltar.b?.error}`);

  // 4b. el rodeo: contrapropuesta de la otra parte, contrapropuesta encima y
  //      autoaceptacion. El camino directo ya estaba cerrado; este no lo
  //      estaba, y terminaba el arriendo por una sola voluntad.
  const contraOtro = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, {
    to: 'contrapropuesta', proposedEndDate: '2027-03-31'
  });
  comprobar('la otra parte puede contraproponer', contraOtro.s === 200, `${contraOtro.s} ${contraOtro.b?.error || ''}`);

  const contraPropio = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'contrapropuesta', proposedEndDate: '2027-04-30'
  });
  comprobar('el iniciador puede contraproponer encima', contraPropio.s === 200, `${contraPropio.s} ${contraPropio.b?.error || ''}`);

  const autoAceptarRodeo = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'acuerdo_pendiente_formalizacion'
  });
  comprobar('el rodeo tampoco deja aceptarse a si mismo', autoAceptarRodeo.s === 403,
    `${autoAceptarRodeo.s} ${autoAceptarRodeo.b?.error || ''}`);

  // 4c. el respaldo tiene que ser el de la via, no cualquiera
  const aceptarReal = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, {
    to: 'acuerdo_pendiente_formalizacion'
  });
  comprobar('la otra parte acepta la contrapropuesta', aceptarReal.s === 200, `${aceptarReal.s} ${aceptarReal.b?.error || ''}`);

  const respaldoAjeno = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'constancia_de_aviso', evidenceRef: 'carta', effectiveEndDate: '2027-04-30'
  });
  comprobar('un mutuo acuerdo no se acredita con una constancia de aviso', respaldoAjeno.s === 422,
    `${respaldoAjeno.s} ${respaldoAjeno.b?.error || ''}`);

  const fechaInventada = await pedir(inq, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'acuerdo', evidenceRef: 'acta', effectiveEndDate: 'cualquier cosa'
  });
  comprobar('la fecha de termino tiene que ser una fecha real', fechaInventada.s === 422,
    `${fechaInventada.s} ${fechaInventada.b?.error || ''}`);

  // 5. aceptar no termina nada por si solo (la aceptacion ocurrio en 4c)
  const trasAceptar = await prisma.contract.findUnique({ where: { id: contrato.id } });
  comprobar('aceptar tampoco termina el contrato', trasAceptar.status === 'active', trasAceptar.status);

  // 6. formalizar sin respaldo
  const sinRespaldo = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, { to: 'formalizada' });
  comprobar('formalizar sin respaldo se rechaza', sinRespaldo.s === 422, `${sinRespaldo.s} ${sinRespaldo.b?.error}`);

  // 7. formalizar sin fecha efectiva
  const sinFecha = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'acuerdo', evidenceRef: 'acta-42'
  });
  comprobar('formalizar sin fecha acreditada se rechaza', sinFecha.s === 422, `${sinFecha.s} ${sinFecha.b?.error}`);

  // 7b. la fecha acreditada es la aceptada, no la que quiera quien formaliza
  const fechaAjena = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'acuerdo', evidenceRef: 'acta-42',
    effectiveEndDate: '2027-02-28'
  });
  comprobar('no se formaliza en una fecha que nadie aceptó', fechaAjena.s === 422,
    `${fechaAjena.s} ${fechaAjena.b?.error || ''}`);

  // 8. con respaldo y la fecha aceptada, termina
  const formalizar = await pedir(prop2, 'POST', `/terminations/${solId}/transition`, {
    to: 'formalizada', evidenceKind: 'acuerdo', evidenceRef: 'acta-42',
    effectiveEndDate: '2027-04-30', restitutionDate: '2027-05-02'
  });
  comprobar('con respaldo y fecha, el término se registra', formalizar.s === 200, `${formalizar.s} ${formalizar.b?.error || ''}`);
  const final = await prisma.contract.findUnique({ where: { id: contrato.id } });
  comprobar('ahora sí el contrato queda terminado', final.status === 'terminated', final.status);
  const sol = await prisma.terminationRequest.findUnique({ where: { id: solId }, include: { events: true } });
  comprobar('restitución distinta del término', sol.restitutionDate === '2027-05-02' && sol.effectiveEndDate === '2027-04-30',
    `${sol.effectiveEndDate} / ${sol.restitutionDate}`);
  /* abrir, contrapropuesta, contrapropuesta, aceptar, formalizar: cinco pasos,
     cada uno con su actor. Lo que importa no es el numero sino que ninguno se
     pierda y que cada uno diga quien lo hizo. */
  comprobar('la bitácora guarda cada paso', sol.events.length === 5, `${sol.events.length} eventos`);
  comprobar('cada paso dice quien lo hizo', sol.events.every((e) => e.actorId != null),
    sol.events.map((e) => `${e.toStatus}:${e.actorId}`).join(' '));

  // 9. un tercero no ve nada
  const users3 = await prisma.user.findMany({ skip: 2, take: 1, orderBy: { id: 'asc' } });
  if (users3[0]) {
    const otro = await sesion(users3[0].email, 'demo1234');
    const fisgon = await pedir(otro, 'POST', `/terminations/${solId}/transition`, { to: 'retirada' });
    comprobar('un tercero no toca la solicitud', fisgon.s === 403, `${fisgon.s} ${fisgon.b?.error}`);
  }
} finally {
  await prisma.terminationEvent.deleteMany({ where: { request: { contractId: contrato.id } } });
  await prisma.terminationRequest.deleteMany({ where: { contractId: contrato.id } });
  await prisma.contract.delete({ where: { id: contrato.id } });
  await prisma.negotiation.delete({ where: { id: neg.id } });
  await prisma.application.delete({ where: { id: app.id } });
  console.log('\nlimpiado: contrato y negociación sembrados, borrados');
  const quedan = await prisma.contract.count();
  console.log(`contratos en la base: ${quedan}`);
  await prisma.$disconnect();
}

console.log('');
for (const c of casos) console.log(`${c.ok ? 'ok  ' : 'FALLA'} ${c.nombre}${c.ok ? '' : '  → ' + c.detalle}`);
const fallos = casos.filter(c => !c.ok).length;
console.log(`\n${casos.length - fallos}/${casos.length} correctas`);
process.exit(fallos ? 1 : 0);
