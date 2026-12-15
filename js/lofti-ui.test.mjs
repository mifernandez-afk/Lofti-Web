import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInThisContext } from 'node:vm';

/* Un <button> de mentira, con lo justo que el módulo toca. */
function boton(texto) {
  return {
    tagName: 'BUTTON',
    textContent: texto,
    disabled: false,
    isConnected: true,
    dataset: {},
    atributos: {},
    setAttribute(k, v) { this.atributos[k] = v; }
  };
}

const temporizadores = [];
globalThis.window = {
  setTimeout: (fn, ms) => { temporizadores.push({ fn, ms }); return temporizadores.length; }
};
globalThis.HTMLButtonElement = class {};

runInThisContext(readFileSync(new URL('./lofti-ui.js', import.meta.url), 'utf8'),
  { filename: 'lofti-ui.js' });
const UI = globalThis.window.LOFTI_UI;

test('mientras trabaja, el botón lo dice y lo anuncia', async () => {
  const b = boton('Publicar');
  let resolver;
  const p = UI.conEstados(b, { trabajando: 'Publicando…', hecho: 'Publicada' },
    () => new Promise((r) => { resolver = r; }));

  /* El botón pasa a «trabajando» de forma síncrona, antes de que el trabajo
     empiece: así el segundo clic ya encuentra el botón deshabilitado. */
  assert.equal(b.textContent, 'Publicando…');
  assert.equal(b.disabled, true, 'no se puede pulsar dos veces');
  assert.equal(b.atributos['aria-busy'], 'true', 'el lector de pantalla tiene que saberlo');
  assert.equal(b.dataset.estado, 'trabajando');

  await null;            // el trabajo corre en un microtask
  resolver({ ok: true });
  await p;

  assert.equal(b.textContent, 'Publicada');
  assert.equal(b.atributos['aria-busy'], 'false');
  assert.equal(b.dataset.estado, 'hecho');
});

test('un servicio que contesta ok:false no es un éxito', async () => {
  const b = boton('Pagar arriendo');
  const r = await UI.conEstados(b, { trabajando: 'Verificando pago…', hecho: 'Pago confirmado' },
    () => ({ ok: false, error: 'Fondos insuficientes' }));

  assert.equal(r.ok, false);
  assert.equal(b.textContent, 'Pagar arriendo', 'vuelve a su texto, no dice «Pago confirmado»');
  assert.equal(b.disabled, false, 'se puede reintentar');
  assert.equal(b.dataset.estado, 'reposo');
});

test('un error deja el botón utilizable y el error sube', async () => {
  const b = boton('Enviar mensaje');
  await assert.rejects(
    () => UI.conEstados(b, { trabajando: 'Enviando…', hecho: 'Enviado' },
      () => Promise.reject(new Error('sin conexión'))),
    /sin conexión/);

  assert.equal(b.textContent, 'Enviar mensaje', 'no se queda en «Enviando…» para siempre');
  assert.equal(b.disabled, false);
  assert.equal(b.atributos['aria-busy'], 'false');
});

test('pulsar mientras trabaja no lanza el trabajo dos veces', async () => {
  const b = boton('Guardar');
  let veces = 0;
  let resolver;
  const p = UI.conEstados(b, { trabajando: 'Guardando…', hecho: 'Guardada' },
    () => { veces++; return new Promise((r) => { resolver = r; }); });

  await null;            // deja que el primer trabajo arranque
  await UI.conEstados(b, { trabajando: 'Guardando…', hecho: 'Guardada' }, () => { veces++; });

  resolver({ ok: true });
  await p;
  assert.equal(veces, 1, 'el segundo clic no cobra ni publica de nuevo');
});

test('no hay forma de pedir «hecho» sin que algo se resuelva', () => {
  /* La API no expone un setEstado suelto: eso es lo que impide escribir
     «Pago confirmado» con un setTimeout y sin haber cobrado. */
  assert.deepEqual(Object.keys(UI).sort(), ['VISTA_HECHO', 'conEstados']);
});

test('el estado «hecho» se retira con un temporizador, que no confirma nada', async () => {
  const b = boton('Publicar');
  temporizadores.length = 0;
  await UI.conEstados(b, { trabajando: 'Publicando…', hecho: 'Publicada' }, () => ({ ok: true }));

  assert.equal(temporizadores.length, 1, 'un solo temporizador');
  assert.equal(b.textContent, 'Publicada', 'el éxito ya se mostró antes del temporizador');

  temporizadores[0].fn();
  assert.equal(b.textContent, 'Publicar', 'el temporizador solo devuelve el botón al reposo');
  assert.equal(b.disabled, false);
});
