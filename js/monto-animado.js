/**
 * Lofti — montos que cambian a la vista.
 *
 * Cada dígito vive en su celda de 1ch con cifras tabulares, así que la cifra
 * no cambia de ancho al cambiar de valor. Cuando el monto cambia, solo los
 * dígitos distintos ruedan: el nuevo baja desde arriba con un desenfoque
 * corto y el viejo cae por debajo. Se escalonan 30 ms de izquierda a derecha,
 * de modo que la cifra se lee como si se estuviera escribiendo. Al aterrizar,
 * una luz tenue la recorre una vez.
 *
 * Solo para montos que la persona ve cambiar. Un precio fijo se pinta y se
 * queda quieto: la primera llamada nunca anima.
 *
 * Aquí no se calcula dinero. El monto llega ya formateado por fmt() de quien
 * llama, y toda cifra económica sigue saliendo de quoteMonthly.
 */
(function () {
  'use strict';

  var PASO = 30; /* el escalonado; las duraciones viven en styles.css */

  var esc = window._esc || function (s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  function texto(v) { return typeof v === 'number' ? fmt(v) : String(v == null ? '' : v); }

  /* El presupuesto grupal y la pasarela de pago vuelven a pintar su innerHTML
     entero en cada paso: el elemento que mostraba el monto anterior ya no
     existe cuando llega el nuevo. La memoria por clave es lo que permite que
     la cifra ruede igualmente. */
  var previo = {};

  function reducido() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function digito(ch) { return ch >= '0' && ch <= '9'; }

  /* Qué cambió entre dos cifras, comparadas alineadas por la derecha: el
     dinero crece hacia la izquierda, y «$99.000» → «$100.000» no debe
     repintar todos los dígitos. El signo peso abre siempre la cifra, así que
     se ancla a la izquierda y no entra en la comparación: si no, al cambiar
     de largo el «$» rodaba también. Por cada posición del monto nuevo
     devuelve false si no cambió, o el carácter que sale ('' si no había
     ninguno). */
  function cambios(antes, ahora) {
    var corrimiento = ahora.length - antes.length;
    var cabeza = 0;
    while (cabeza < antes.length && cabeza < ahora.length
        && antes.charAt(cabeza) === ahora.charAt(cabeza)
        && !digito(ahora.charAt(cabeza))) cabeza++;
    var out = [];
    for (var i = 0; i < ahora.length; i++) {
      if (i < cabeza) { out.push(false); continue; }
      var j = i - corrimiento;
      var viejo = j >= cabeza ? antes.charAt(j) : '';
      out.push(viejo === ahora.charAt(i) ? false : viejo);
    }
    return out;
  }

  function celda(ch) {
    var s = document.createElement('span');
    s.className = 'monto-cell' + (digito(ch) ? ' monto-cell--dig' : '');
    return s;
  }

  function plano(el, txt) {
    el.textContent = '';
    for (var i = 0; i < txt.length; i++) {
      var c = celda(txt.charAt(i));
      c.textContent = txt.charAt(i);
      el.appendChild(c);
    }
  }

  function rueda(el, antes, txt) {
    var sale = cambios(antes, txt);
    var ultima = null;
    el.textContent = '';
    for (var i = 0; i < txt.length; i++) {
      var ch = txt.charAt(i);
      var c = celda(ch);
      if (sale[i] === false) {
        c.textContent = ch;
      } else {
        if (sale[i]) {
          var fuera = document.createElement('span');
          fuera.className = 'monto-out';
          /* El dígito que se va sigue en el DOM mientras cae. Fuera del árbol
             de accesibilidad: si no, la región aria-live de la calculadora
             anuncia «$6710.000», los dos dígitos pegados. */
          fuera.setAttribute('aria-hidden', 'true');
          fuera.textContent = sale[i];
          fuera.style.animationDelay = (i * PASO) + 'ms';
          c.appendChild(fuera);
        }
        var dentro = document.createElement('span');
        dentro.className = 'monto-in';
        dentro.textContent = ch;
        dentro.style.animationDelay = (i * PASO) + 'ms';
        c.appendChild(dentro);
        ultima = dentro;
      }
      el.appendChild(c);
    }
    /* El barrido empieza cuando aterriza el último dígito, no con un
       temporizador que adivine cuándo fue eso. */
    if (ultima) ultima.addEventListener('animationend', function () { barrido(el); }, { once: true });
  }

  function barrido(el) {
    el.classList.remove('monto-sweep');
    void el.offsetWidth; /* reinicia la animación si el monto volvió a cambiar */
    el.classList.add('monto-sweep');
    el.addEventListener('animationend', function quitar(e) {
      if (e.animationName !== 'monto-barrido') return; /* los dígitos también burbujean */
      el.classList.remove('monto-sweep');
      el.removeEventListener('animationend', quitar);
    });
  }

  function set(el, valor) {
    if (!el) return;
    el.classList.add('monto-roll');
    var txt = texto(valor);
    var clave = el.dataset.montoKey;
    var antes = el.dataset.montoTxt;
    if (antes === undefined && clave) antes = previo[clave];
    if (clave) previo[clave] = txt;
    if (antes === txt) {
      if (!el.firstChild) plano(el, txt); /* celda recién creada por html() */
      return;
    }
    el.dataset.montoTxt = txt;
    if (antes === undefined || reducido()) { plano(el, txt); return; }
    rueda(el, antes, txt);
  }

  /* Para pantallas que se arman con innerHTML: se emite la celda vacía con el
     valor en un data-, y scan() la rellena justo después de insertarla. */
  function html(clave, valor) {
    return '<span class="monto-roll" data-monto-key="' + esc(clave)
      + '" data-monto-to="' + esc(texto(valor)) + '"></span>';
  }

  function scan(root) {
    var nodos = (root || document).querySelectorAll('[data-monto-to]');
    for (var i = 0; i < nodos.length; i++) set(nodos[i], nodos[i].dataset.montoTo);
  }

  window.LOFTI_MONTO = { set: set, html: html, scan: scan, cambios: cambios };
})();
