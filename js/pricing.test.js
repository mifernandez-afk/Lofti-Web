import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteMonthly, repartirMonto } from './pricing-core.mjs';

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
