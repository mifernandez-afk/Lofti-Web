/* Las dos piezas de lógica pura de V9-32: qué dígitos cambiaron entre dos
   cifras (alineadas por la derecha) y de dónde salen las iniciales de una
   cara. Lo demás de esos módulos es pintar DOM. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

globalThis.window = {};
globalThis.document = { addEventListener() {} };

for (const f of ['monto-animado.js', 'avatar-stack.js']) {
  runInThisContext(readFileSync(new URL('./' + f, import.meta.url), 'utf8'), { filename: f });
}
const MONTO = globalThis.window.LOFTI_MONTO;
const AV = globalThis.window.LOFTI_AVATARES;

test('solo rueda el dígito que cambió', () => {
  /* false = la celda se queda quieta; otra cosa = el carácter que sale. */
  assert.deepEqual(MONTO.cambios('$610.000', '$620.000'),
    [false, false, '1', false, false, false, false, false]);
});

test('al crecer de largo, las cifras se comparan por la derecha', () => {
  /* «$99.000» → «$100.000»: los tres ceros finales no se repintan. */
  const c = MONTO.cambios('$99.000', '$100.000');
  assert.equal(c.length, 8);
  assert.deepEqual(c.slice(5), [false, false, false], 'los ceros del final no cambian');
  assert.equal(c[1], '', 'el dígito nuevo de la izquierda entra sin que salga ninguno');
});

test('al acortarse, las celdas sobrantes de la izquierda salen', () => {
  const c = MONTO.cambios('$1.000.000', '$900.000');
  assert.equal(c.length, 8);
  assert.deepEqual(c.slice(5), [false, false, false]);
});

test('un monto igual no mueve nada', () => {
  assert.deepEqual(MONTO.cambios('$450.000', '$450.000'), new Array(8).fill(false));
});

test('las iniciales salen del nombre y del último apellido', () => {
  assert.equal(AV.iniciales('Martín Soto'), 'MS');
  assert.equal(AV.iniciales('Carolina  Muñoz  Pérez'), 'CP');
  assert.equal(AV.iniciales('Javiera'), 'J');
  assert.equal(AV.iniciales(''), '?');
  assert.equal(AV.iniciales(null), '?');
});

test('la pila escapa los nombres y resume el resto en un +N', () => {
  const html = AV.html([
    { name: 'Martín Soto' }, { name: 'Javiera Rojas' }, { name: 'Ignacio Flores' },
    { name: 'Carolina Muñoz' }, { name: '<script>Patricia' }
  ]);
  assert.match(html, /\+1/, 'la quinta cara se resume');
  assert.match(html, /1 más: &lt;script&gt;Patricia/, 'el resto va en el nombre accesible, escapado');
  assert.doesNotMatch(html, /<script>/, 'nada sin escapar');
  assert.equal((html.match(/tabindex="0"/g) || []).length, 1, 'una sola parada de tabulador');
});
