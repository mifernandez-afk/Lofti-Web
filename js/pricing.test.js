import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteMonthly, repartirMonto, saldoDeCuenta, disponibleParaImputar, conciliarGarantia, ESCENARIOS_TARIFA, ESCENARIO_TARIFA_ACTIVO, tarifas, tarifaTotalClp } from './pricing-core.mjs';

test('débito $600.000', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(q.ventiFeeClp, 9282);
  assert.equal(q.ownerNetClp, 580718);
  assert.equal(q.tenantTotalClp, 610000);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('crédito $600.000', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'credit' });
  assert.equal(q.ventiFeeClp, 11424);
  assert.equal(q.ownerNetClp, 578576);
  assert.equal(q.tenantTotalClp, 610000);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('renta mínima $50.000 débito', () => {
  const q = quoteMonthly({ rentClp: 50000, method: 'debit' });
  assert.equal(q.tenantTotalClp, 60000);
  assert.equal(q.ventiFeeClp, Math.round(50000 * 0.013 * 1.19));
});

test('renta negativa lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: -100, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('renta cero lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 0, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('método inválido lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 600000, method: 'cash' }),
    { message: 'Medio de pago inválido' });
});

test('renta decimal lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 600000.5, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('warnings present', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(q.warnings.length, 2);
});

test('débito $700.000', () => {
  const q = quoteMonthly({ rentClp: 700000, method: 'debit' });
  assert.equal(q.ventiFeeClp, Math.round(700000 * 0.013 * 1.19));
  assert.equal(q.tenantTotalClp, 710000);
  assert.equal(q.ownerNetClp, 700000 - 10000 - q.ventiFeeClp);
  assert.equal(q.loftiFeeTotalClp, 20000);
});

test('crédito $700.000', () => {
  const q = quoteMonthly({ rentClp: 700000, method: 'credit' });
  assert.equal(q.ventiFeeClp, Math.round(700000 * 0.016 * 1.19));
  assert.equal(q.tenantTotalClp, 710000);
  assert.equal(q.ownerNetClp, 700000 - 10000 - q.ventiFeeClp);
});

test('renta máxima razonable $5.000.000 débito', () => {
  const q = quoteMonthly({ rentClp: 5000000, method: 'debit' });
  assert.equal(q.tenantTotalClp, 5010000);
  assert.ok(q.ventiFeeClp > 0);
  assert.ok(q.ownerNetClp < 5000000);
});

test('custom fee overrides', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit', tenantFeeClp: 15000, landlordFeeClp: 12000 });
  assert.equal(q.tenantTotalClp, 615000);
  assert.equal(q.loftiFeeTotalClp, 27000);
});

test('Infinity lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: Infinity, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('NaN lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: NaN, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

// --- Additional edge-case tests ---

test('string rentClp lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 'abc', method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('null rentClp lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: null, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

test('undefined method lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: 600000 }),
    { message: 'Medio de pago inválido' });
});

test('venti fee rounds correctly — no fractional pesos', () => {
  const q = quoteMonthly({ rentClp: 333333, method: 'debit' });
  assert.equal(q.ventiFeeClp, Math.round(333333 * 0.013 * 1.19));
  assert.ok(Number.isInteger(q.ventiFeeClp));
});

test('ownerNet + landlordFee + ventiFee = rentClp', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(q.ownerNetClp + 10000 + q.ventiFeeClp, 600000);
});

test('tenantTotal - tenantFee = rentClp', () => {
  const q = quoteMonthly({ rentClp: 450000, method: 'credit' });
  assert.equal(q.tenantTotalClp - 10000, 450000);
});

test('zero tenantFee override', () => {
  const q = quoteMonthly({ rentClp: 600000, method: 'debit', tenantFeeClp: 0 });
  assert.equal(q.tenantTotalClp, 600000);
  assert.equal(q.loftiFeeTotalClp, 10000);
});

test('MAX_SAFE_INTEGER boundary lanza error', () => {
  assert.throws(() => quoteMonthly({ rentClp: Number.MAX_SAFE_INTEGER + 1, method: 'debit' }),
    { message: 'La renta debe ser un entero positivo en CLP' });
});

/* ── Reparto entre partes ─────────────────────────────────────────────── */

const tercios = (ids) => ids.map((id) => ({ partyId: id, numerator: 1, denominator: 3 }));
const suma = (r) => r.reduce((a, x) => a + x.amountClp, 0);

test('tres partes iguales reparten $10.000 como 3.334 / 3.333 / 3.333', () => {
  const r = repartirMonto(10000, tercios([1, 2, 3]));
  assert.deepEqual(r.map((x) => x.amountClp), [3334, 3333, 3333]);
  assert.equal(suma(r), 10000, 'la suma coincide al peso');
});

test('el desempate es por partyId menor, no por orden de llegada', () => {
  const alReves = repartirMonto(10000, tercios([3, 2, 1]));
  const porParte = Object.fromEntries(alReves.map((x) => [x.partyId, x.amountClp]));
  assert.equal(porParte[1], 3334, 'el peso sobrante va al id menor');
  assert.equal(porParte[2], 3333);
  assert.equal(porParte[3], 3333);
});

test('proporciones distintas y exactas', () => {
  const r = repartirMonto(450000, [
    { partyId: 1, numerator: 1, denominator: 2 },
    { partyId: 2, numerator: 1, denominator: 3 },
    { partyId: 3, numerator: 1, denominator: 6 }
  ]);
  assert.deepEqual(r.map((x) => x.amountClp), [225000, 150000, 75000]);
  assert.equal(suma(r), 450000);
});

test('la suma coincide al peso para cualquier total con tres tercios', () => {
  for (let total = 0; total <= 400; total++) {
    assert.equal(suma(repartirMonto(total, tercios([1, 2, 3]))), total, 'total ' + total);
  }
});

test('siete partes iguales sobre un primo', () => {
  const partes = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ partyId: id, numerator: 1, denominator: 7 }));
  const r = repartirMonto(100003, partes);
  assert.equal(suma(r), 100003);
  const maximo = Math.max(...r.map((x) => x.amountClp));
  const minimo = Math.min(...r.map((x) => x.amountClp));
  assert.ok(maximo - minimo <= 1, 'nadie se lleva mas de un peso de diferencia');
});

test('una sola parte se lleva todo', () => {
  const r = repartirMonto(460000, [{ partyId: 9, numerator: 1, denominator: 1 }]);
  assert.deepEqual(r, [{ partyId: 9, amountClp: 460000 }]);
});

test('un total de cero reparte ceros, no falla', () => {
  assert.equal(suma(repartirMonto(0, tercios([1, 2, 3]))), 0);
});

test('proporciones que no suman 1 se rechazan', () => {
  assert.throws(() => repartirMonto(10000, [
    { partyId: 1, numerator: 1, denominator: 3 },
    { partyId: 2, numerator: 1, denominator: 3 }
  ]), /deben sumar exactamente 1/);

  assert.throws(() => repartirMonto(10000, [
    { partyId: 1, numerator: 2, denominator: 3 },
    { partyId: 2, numerator: 2, denominator: 3 }
  ]), /deben sumar exactamente 1/);
});

test('entradas invalidas se rechazan en lugar de repartir mal', () => {
  assert.throws(() => repartirMonto(-1, tercios([1, 2, 3])), /entero no negativo/);
  assert.throws(() => repartirMonto(1000.5, tercios([1, 2, 3])), /entero no negativo/);
  assert.throws(() => repartirMonto(10000, []), /al menos una parte/);
  assert.throws(() => repartirMonto(10000, [{ partyId: 1, numerator: 1, denominator: 0 }]), /Denominador invalido/);
  assert.throws(() => repartirMonto(10000, [{ partyId: 1, numerator: -1, denominator: 1 }]), /Numerador invalido/);
});

test('una parte con proporcion cero recibe cero y no rompe la suma', () => {
  const r = repartirMonto(10000, [
    { partyId: 1, numerator: 1, denominator: 1 },
    { partyId: 2, numerator: 0, denominator: 1 }
  ]);
  assert.deepEqual(r.map((x) => x.amountClp), [10000, 0]);
});

/* ── Saldo de una cuenta mensual ──────────────────────────────────────── */

const cuenta = (extra) => Object.assign(
  { concept: 'rent', accruedClp: 450000, adjustments: [], contributions: [] }, extra);

test('sin aportes ni ajustes el saldo es lo devengado', () => {
  const s = saldoDeCuenta(cuenta());
  assert.equal(s.saldoClp, 450000);
  assert.equal(s.confirmadoClp, 0);
  assert.equal(s.reservadoClp, 0);
});

test('un aporte en proceso reserva y no declara pagado', () => {
  const s = saldoDeCuenta(cuenta({
    contributions: [{ amountClp: 450000, status: 'processing' }]
  }));
  assert.equal(s.confirmadoClp, 0, 'nada confirmado');
  assert.equal(s.reservadoClp, 450000);
  assert.equal(s.saldoClp, 450000, 'sigue debiendo mientras no se confirme');
  assert.equal(s.saldoSiSeConfirmaClp, 0, 'pero no hay que volver a cobrarlo');
});

test('solo el aporte confirmado baja el saldo', () => {
  const s = saldoDeCuenta(cuenta({
    contributions: [
      { amountClp: 200000, status: 'confirmed' },
      { amountClp: 100000, status: 'pending' },
      { amountClp: 100000, status: 'failed' },
      { amountClp: 150000, status: 'reversed' }
    ]
  }));
  assert.equal(s.confirmadoClp, 200000);
  assert.equal(s.saldoClp, 250000, 'pendiente, fallido y revertido no pagan');
});

test('una reversa posterior devuelve la deuda', () => {
  const pagada = saldoDeCuenta(cuenta({
    contributions: [{ amountClp: 450000, status: 'confirmed' }]
  }));
  assert.equal(pagada.saldoClp, 0);
  const revertida = saldoDeCuenta(cuenta({
    contributions: [{ amountClp: 450000, status: 'reversed' }]
  }));
  assert.equal(revertida.saldoClp, 450000, 'el contracargo reabre el saldo');
});

test('un ajuste sin firmar no reduce la deuda', () => {
  const propuesto = saldoDeCuenta(cuenta({
    adjustments: [{ amountClp: -50000, signedAt: null }]
  }));
  assert.equal(propuesto.ajustadoClp, 0);
  assert.equal(propuesto.saldoClp, 450000);

  const firmado = saldoDeCuenta(cuenta({
    adjustments: [{ amountClp: -50000, signedAt: new Date() }]
  }));
  assert.equal(firmado.ajustadoClp, -50000);
  assert.equal(firmado.saldoClp, 400000);
});

test('la deuda de servicio no se mezcla con la renta', () => {
  const renta = saldoDeCuenta(cuenta({ concept: 'rent', accruedClp: 450000 }));
  const servicio = saldoDeCuenta(cuenta({ concept: 'lofti_fee', accruedClp: 10000 }));
  assert.equal(renta.concept, 'rent');
  assert.equal(servicio.concept, 'lofti_fee');
  assert.equal(renta.saldoClp, 450000, 'la renta no absorbe la tarifa');
  assert.equal(servicio.saldoClp, 10000);
});

test('estados de aporte desconocidos se rechazan en lugar de ignorarse', () => {
  assert.throws(() => saldoDeCuenta(cuenta({
    contributions: [{ amountClp: 1000, status: 'quien_sabe' }]
  })), /Estado de aporte desconocido/);
});

test('importes invalidos se rechazan', () => {
  assert.throws(() => saldoDeCuenta(cuenta({ accruedClp: 1.5 })), /entero/);
  assert.throws(() => saldoDeCuenta(cuenta({
    contributions: [{ amountClp: -1, status: 'confirmed' }]
  })), /Importe de aporte invalido/);
});

test('lo disponible para imputar nunca es negativo', () => {
  assert.equal(disponibleParaImputar(150000, 0), 150000);
  assert.equal(disponibleParaImputar(150000, 150000), 0);
  assert.equal(disponibleParaImputar(150000, 200000), 0, 'un sobrepago no deja hueco');
  assert.throws(() => disponibleParaImputar(-1, 0), /no negativo/);
});

/* ── Gastos comunes en el total del arrendatario ──────────────────────────
   Tres pantallas calculaban el total por su cuenta y decían tres cifras:
   el buscador omitía los gastos comunes, guardados y la ficha también. Ahora
   el monto sale de un solo sitio. */

test('los gastos comunes se suman al total del arrendatario', () => {
  const q = quoteMonthly({ rentClp: 420000, method: 'debit', gastosComunesClp: 55000 });
  assert.equal(q.tenantTotalClp, 430000);
  assert.equal(q.tenantTotalConGcClp, 485000);
  assert.equal(q.gastosComunesClp, 55000);
});

test('sin gastos comunes declarados no se inventa un total', () => {
  const q = quoteMonthly({ rentClp: 420000, method: 'debit' });
  assert.equal(q.gastosComunesClp, null);
  assert.equal(q.tenantTotalConGcClp, null, 'null es «no declarado», no cero');
});

test('cero gastos comunes no es lo mismo que no declarados', () => {
  const q = quoteMonthly({ rentClp: 590000, method: 'debit', gastosComunesClp: 0 });
  assert.equal(q.gastosComunesClp, 0);
  assert.equal(q.tenantTotalConGcClp, 600000, 'declarado en cero sí da total');
});

test('los gastos comunes no cambian lo que recibe el propietario ni la comision Venti', () => {
  const sin = quoteMonthly({ rentClp: 420000, method: 'debit' });
  const con = quoteMonthly({ rentClp: 420000, method: 'debit', gastosComunesClp: 55000 });
  assert.equal(con.ownerNetClp, sin.ownerNetClp, 'la comunidad cobra los gastos, no Lofti');
  assert.equal(con.ventiFeeClp, sin.ventiFeeClp, 'Venti cobra sobre la renta, no sobre los gastos');
  assert.equal(con.loftiFeeTotalClp, 20000, 'el modelo de negocio no cambia');
});

test('unos gastos comunes negativos o fraccionados se rechazan', () => {
  assert.throws(() => quoteMonthly({ rentClp: 420000, method: 'debit', gastosComunesClp: -1 }));
  assert.throws(() => quoteMonthly({ rentClp: 420000, method: 'debit', gastosComunesClp: 55000.5 }));
});

/* ── Conciliación de la garantía · capítulo 9.8 ───────────────────────────
   Modelo A: Lofti guarda el registro, no el dinero. Estas pruebas fijan el
   ejemplo del manual al peso, porque es el único control de que las cuatro
   cubetas no se pisan entre sí. */

test('9.8 antes de resolver: 450.000 sin controversia, 60.000 aceptados, 90.000 disputados', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [
      { concepto: 'Pintura', montoClp: 60000, estado: 'aceptado' },
      { concepto: 'Puerta', montoClp: 90000, estado: 'objetado' }
    ],
    devoluciones: []
  });
  assert.equal(r.sinControversiaClp, 450000);
  assert.equal(r.descuentoDefinitivoClp, 60000);
  assert.equal(r.disputadoClp, 90000);
  assert.equal(r.cuadra, true, 'las cubetas suman el saldo respaldado');
  assert.equal(r.resuelta, false);
});

test('9.8 con la devolución de 450.000 confirmada, el resto sigue sin resolver', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [
      { montoClp: 60000, estado: 'aceptado' },
      { montoClp: 90000, estado: 'objetado' }
    ],
    devoluciones: [{ montoClp: 450000, confirmada: true }]
  });
  assert.equal(r.devueltoConfirmadoClp, 450000);
  assert.equal(r.pendienteDeDevolucionClp, 0);
  assert.equal(r.disputadoClp, 90000);
  assert.equal(r.resuelta, false, 'devolver lo no discutido no cierra la controversia');
  assert.equal(r.cuadra, true);
});

test('9.8 cierre: 510.000 restituidos y 90.000 descontados', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [
      { montoClp: 60000, estado: 'aceptado' },
      { montoClp: 30000, estado: 'aceptado' }
    ],
    devoluciones: [
      { montoClp: 450000, confirmada: true },
      { montoClp: 60000, confirmada: true }
    ]
  });
  assert.equal(r.devueltoConfirmadoClp, 510000, 'restituido');
  assert.equal(r.descuentoDefinitivoClp, 90000, 'descontado');
  assert.equal(r.devueltoConfirmadoClp + r.descuentoDefinitivoClp, 600000);
  assert.equal(r.disputadoClp, 0);
  assert.equal(r.pendienteDeDevolucionClp, 0);
  assert.equal(r.cuadra, true);
  assert.equal(r.resuelta, true);
});

test('un descuento propuesto no se cuenta dentro de los confirmados', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [{ montoClp: 150000, estado: 'propuesto' }],
    devoluciones: []
  });
  assert.equal(r.descuentoDefinitivoClp, 0, 'proponer no descuenta');
  assert.equal(r.descuentoPropuestoClp, 150000);
  assert.equal(r.sinControversiaClp, 450000, 'lo propuesto no es «sin controversia» todavía');
  assert.equal(r.cuadra, true);
});

test('un descuento retirado no suma en ninguna cubeta', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [{ montoClp: 150000, estado: 'retirado' }],
    devoluciones: []
  });
  assert.equal(r.descuentoDefinitivoClp, 0);
  assert.equal(r.descuentoPropuestoClp, 0);
  assert.equal(r.disputadoClp, 0);
  assert.equal(r.sinControversiaClp, 600000);
  assert.equal(r.cuadra, true);
});

test('un comprobante sin constancia no cuenta como devuelto', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [],
    devoluciones: [{ montoClp: 600000, confirmada: false }]
  });
  assert.equal(r.devueltoConfirmadoClp, 0, 'un comprobante individual no es confirmación bancaria');
  assert.equal(r.devueltoDeclaradoClp, 600000);
  assert.equal(r.pendienteDeDevolucionClp, 600000);
  assert.equal(r.resuelta, false);
});

test('un daño mayor que la garantía no genera garantía negativa', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [{ montoClp: 800000, estado: 'objetado' }],
    devoluciones: []
  });
  assert.equal(r.pretensionAdicionalClp, 200000, 'el exceso se reclama aparte');
  assert.equal(r.sinControversiaClp, 0);
  assert.ok(r.disputadoClp <= 800000);
  assert.equal(r.cuadra, true, 'el control cuadra sin inventar un saldo negativo');
});

test('el reajuste va en línea separada, no mezclado con el respaldado', () => {
  const r = conciliarGarantia({ respaldadoClp: 600000, reajusteClp: 12000, descuentos: [], devoluciones: [] });
  assert.equal(r.respaldadoClp, 600000);
  assert.equal(r.reajusteClp, 12000);
  assert.equal(r.baseClp, 612000);
  assert.equal(r.sinControversiaClp, 612000);
  assert.equal(r.cuadra, true);
});

test('un estado de descuento desconocido se rechaza', () => {
  assert.throws(() => conciliarGarantia({
    respaldadoClp: 600000, descuentos: [{ montoClp: 1000, estado: 'resuelto' }], devoluciones: []
  }));
  assert.throws(() => conciliarGarantia({
    respaldadoClp: -1, descuentos: [], devoluciones: []
  }));
});

/* La prueba que faltaba. La que habia solo pedia `disputadoClp <= 800000`, que
   se cumple con 0, con 600.000 y con 800.000 por igual: no sujetaba nada. Por
   eso la suite seguia en verde mientras la pantalla afirmaba que la
   conciliacion cuadraba encima de una tabla que sumaba otra cosa. */
test('las cubetas publicadas suman la base aunque el reclamo la exceda', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [{ concepto: 'Piso', montoClp: 800000, estado: 'aceptado' }],
    devoluciones: []
  });

  /* Lo que cabe en la garantia se descuenta; lo que sobra se reclama aparte y
     en ningun otro sitio. */
  assert.equal(r.descuentoDefinitivoClp, 600000);
  assert.equal(r.pretensionAdicionalClp, 200000);
  assert.equal(r.pretendidoClp, 800000);

  const cubetas = r.devueltoConfirmadoClp + r.descuentoDefinitivoClp
    + r.descuentoPropuestoClp + r.disputadoClp + r.pendienteDeDevolucionClp;
  assert.equal(cubetas, r.baseClp, 'la tabla tiene que sumar lo que dice el texto');
  assert.equal(r.cuadra, true);

  /* Con 200.000 todavia reclamados, esto no esta cerrado. */
  assert.equal(r.resuelta, false);
});

test('el recorte respeta el orden: lo pactado antes que lo que sostiene una sola parte', () => {
  const r = conciliarGarantia({
    respaldadoClp: 100000,
    descuentos: [
      { montoClp: 80000, estado: 'aceptado' },
      { montoClp: 50000, estado: 'propuesto' },
      { montoClp: 40000, estado: 'objetado' }
    ],
    devoluciones: []
  });
  assert.equal(r.descuentoDefinitivoClp, 80000, 'lo aceptado entra entero');
  assert.equal(r.descuentoPropuestoClp, 20000, 'lo propuesto entra solo hasta llenar');
  assert.equal(r.disputadoClp, 0, 'ya no queda saldo para lo disputado');
  assert.equal(r.pretensionAdicionalClp, 70000);
  assert.equal(r.descuentoDefinitivoClp + r.descuentoPropuestoClp + r.disputadoClp
    + r.pendienteDeDevolucionClp + r.devueltoConfirmadoClp, r.baseClp);
});

test('una conciliacion que no cuadra nunca se da por resuelta', () => {
  const r = conciliarGarantia({
    respaldadoClp: 600000,
    descuentos: [],
    /* Mas devuelto de lo que se entrego: algo esta mal registrado. */
    devoluciones: [{ montoClp: 700000, confirmada: true }]
  });
  assert.equal(r.cuadra, false);
  assert.equal(r.resuelta, false, 'no se cierra lo que no cuadra');
});

test('las tarifas y las tasas no se dan por buenas', () => {
  const base = { rentClp: 600000, method: 'debit' };

  /* Una tarifa en texto concatenaba en vez de sumar: "6000005000". */
  assert.throws(() => quoteMonthly({ ...base, tenantFeeClp: '5000' }), /tarifa del arrendatario/);
  assert.throws(() => quoteMonthly({ ...base, tenantFeeClp: 10000.5 }), /tarifa del arrendatario/);
  /* Una tarifa negativa rompía el modelo de negocio sin avisar. */
  assert.throws(() => quoteMonthly({ ...base, tenantFeeClp: -50000 }), /tarifa del arrendatario/);
  assert.throws(() => quoteMonthly({ ...base, landlordFeeClp: -1 }), /tarifa del propietario/);

  assert.throws(() => quoteMonthly({ ...base, vat: NaN }), /IVA/);
  assert.throws(() => quoteMonthly({ ...base, vat: 2 }), /IVA/);
  assert.throws(() => quoteMonthly({ ...base, debitRate: Infinity }), /tasa de la comision/);
  assert.throws(() => quoteMonthly({ ...base, creditRate: -0.1, method: 'credit' }), /tasa de la comision/);
});

test('un total fuera del rango entero seguro se rechaza, no se redondea solo', () => {
  assert.throws(() => quoteMonthly({ rentClp: Number.MAX_SAFE_INTEGER, method: 'debit' }),
    /rango entero seguro/);
});

test('cuando el cobro no cabe en la renta, se dice', () => {
  const r = quoteMonthly({ rentClp: 1, method: 'debit' });
  assert.equal(r.ownerNetClp, -9999);
  assert.equal(r.cobroNoCabeEnLaRenta, true, 'no se presenta un neto negativo como si fuera normal');

  const normal = quoteMonthly({ rentClp: 600000, method: 'debit' });
  assert.equal(normal.cobroNoCabeEnLaRenta, false);
  assert.equal(normal.loftiFeeTotalClp, 20000, 'el modelo de negocio no cambia');
});

/* ── Escenarios de tarifa ──────────────────────────────────────────────
   El escenario por omisión es una decisión de negocio, no un detalle: si
   alguien lo cambia sin querer, todas las pantallas cambian de precio. */
test('el escenario activo es el vigente, $10.000 a cada parte', () => {
  assert.equal(ESCENARIO_TARIFA_ACTIVO, 'ambas-partes');
  assert.deepEqual(tarifas(), {
    id: 'ambas-partes', etiqueta: 'Tarifa por parte',
    tenantFeeClp: 10000, landlordFeeClp: 10000
  });
  assert.equal(tarifaTotalClp(), 20000);
});

test('la hipótesis de suscripción existe y no cobra al inquilino', () => {
  const sub = ESCENARIOS_TARIFA['suscripcion-propietario'];
  assert.equal(sub.tenantFeeClp, 0);
  assert.equal(sub.landlordFeeClp, 14000);
});

test('cambiar de escenario mueve los montos, sin tocar la pasarela', () => {
  const sub = ESCENARIOS_TARIFA['suscripcion-propietario'];
  const q = quoteMonthly({
    rentClp: 600000, method: 'debit',
    tenantFeeClp: sub.tenantFeeClp, landlordFeeClp: sub.landlordFeeClp
  });
  assert.equal(q.tenantTotalClp, 600000, 'el inquilino paga solo la renta');
  assert.equal(q.loftiFeeTotalClp, 14000);
  /* La comisión Venti se calcula sobre la renta: no la mueve la tarifa. */
  assert.equal(q.ventiFeeClp, 9282);
  assert.equal(q.ownerNetClp, 600000 - 14000 - 9282);
});
