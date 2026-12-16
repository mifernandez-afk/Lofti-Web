/**
 * Los selectores del buscador deben decir qué filtran, también cuando no
 * filtran nada.
 *
 * exp-price, exp-rooms y exp-bano llaman «cualquiera» a value="0", mientras
 * que exp-tipo usa la cadena vacía. reflejarEnControles() hacía
 * `state.maxPrice || ''` para los cinco: con el filtro en cero eso daba '',
 * que no es ninguna de las opciones de esos tres, así que el navegador
 * dejaba selectedIndex en -1 y el selector salía en blanco. En pantalla eran
 * tres cajas vacías: nadie sabe qué filtra una caja vacía.
 *
 * La prueba reproduce el cálculo del valor, que es donde estaba el fallo.
 */
import test from 'node:test';
import assert from 'node:assert';

/* Lo que hace reflejarEnControles() al preparar cada par, ya corregido. */
function valorDeFiltroNumerico(n) {
  return String(n || 0);
}

test('un filtro numérico en cero elige la opción «cualquiera», no el vacío', () => {
  /* Las opciones reales de exp-price, exp-rooms y exp-bano en vivienda.html. */
  const OPCIONES_CUALQUIERA = '0';

  assert.strictEqual(valorDeFiltroNumerico(0), OPCIONES_CUALQUIERA);
  assert.strictEqual(valorDeFiltroNumerico(undefined), OPCIONES_CUALQUIERA);
  assert.strictEqual(valorDeFiltroNumerico(null), OPCIONES_CUALQUIERA);
  assert.notStrictEqual(valorDeFiltroNumerico(0), '');
});

test('un filtro con valor elige su propia opción', () => {
  assert.strictEqual(valorDeFiltroNumerico(300000), '300000');
  assert.strictEqual(valorDeFiltroNumerico(2), '2');
});

test('el valor siempre es texto, que es lo que compara un <select>', () => {
  /* select.value compara cadenas: un número deja selectedIndex en -1. */
  assert.strictEqual(typeof valorDeFiltroNumerico(3), 'string');
  assert.strictEqual(typeof valorDeFiltroNumerico(0), 'string');
});
