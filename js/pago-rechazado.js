/**
 * «Quise pagar y no pude» · art. 23 de la Ley 18.101.
 *
 * Cinco supuestos distintos que la gente cuenta con la misma frase. Cada uno
 * va a un sitio distinto, porque confundirlos hace daño: quien no tiene recibo
 * ya pagó, y mandarlo a pagar otra vez le cuesta dinero.
 *
 * Lo que esta pantalla nunca hace:
 * - Recibir el dinero. Lofti no es depositario de la renta. El depósito del
 *   art. 23 se hace en la unidad de Tesorerías del lugar del inmueble.
 * - Decir que un reclamo suspende un plazo legal. No lo suspende.
 * - Dar por acreditada una negativa del arrendador. Un fallecimiento, un
 *   fraude, una caída bancaria o un desacuerdo entre herederos no son una
 *   negativa a recibir: son otra cosa y se tratan aparte.
 * - Confundir esta vía con la consignación de los arts. 1598 y siguientes del
 *   Código Civil, que es un procedimiento civil distinto.
 *
 * Esto es información general sobre una norma publicada, no asesoría legal.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var cont = document.getElementById('pago-vista');
  if (!cont) return;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 4000); }

  /* Cada supuesto con su destino real. El primero es el único del art. 23. */
  var SUPUESTOS = [
    {
      id: 'rechazo',
      titulo: 'Me rechazaron la renta',
      detalle: 'El arrendador no quiso recibir el pago, o devolvió la transferencia.',
      via: 'art23'
    },
    {
      id: 'sin-recibo',
      titulo: 'Pagué, pero no me dan recibo',
      detalle: 'El pago salió de tu cuenta y falta la constancia.',
      via: 'recibo'
    },
    {
      id: 'cuenta-cambio',
      titulo: 'La cuenta cambió',
      detalle: 'Te pidieron pagar a datos distintos de los del contrato.',
      via: 'beneficiario'
    },
    {
      id: 'quien-cobra',
      titulo: 'No sé quién está autorizado a cobrar',
      detalle: 'Hay más de una persona pidiendo el pago, o el arrendador falleció.',
      via: 'beneficiario'
    },
    {
      id: 'banco',
      titulo: 'Mi banco aún no confirma',
      detalle: 'Hiciste la transferencia y todavía no aparece acreditada.',
      via: 'conciliacion'
    }
  ];

  /* La orientación que corresponde a cada vía. Ninguna termina en «paga otra
     vez» ni en «deposita en Lofti». */
  var VIAS = {
    art23: {
      titulo: 'Negativa a recibir la renta',
      cuerpo: [
        'El art. 23 de la Ley 18.101 contempla, para quien no quiera recurrir al procedimiento civil de consignación, depositar la renta en la unidad de Tesorerías que corresponda a la ubicación del inmueble. La norma pide datos del arrendador, y la suficiencia del pago se califica después en el juicio que corresponda.',
        'Esta vía no es la consignación de los arts. 1598 y siguientes del Código Civil: son caminos distintos.',
        'Antes de usarla, confírmala con la Tesorería y con un abogado. Lofti no recibe este dinero ni puede recibirlo.'
      ],
      enlace: { href: 'https://www.bcn.cl/leychile/navegar?idNorma=29526', texto: 'Ley 18.101 en la Biblioteca del Congreso Nacional' }
    },
    recibo: {
      titulo: 'Falta la constancia de un pago hecho',
      cuerpo: [
        'Ya pagaste. No vuelvas a pagar para conseguir un recibo.',
        'Registra aquí la obligación, el importe, la fecha y la evidencia que tengas (comprobante del banco, cartola). Queda en el expediente del arriendo y se le pide la constancia a la otra parte.'
      ],
      enlace: null
    },
    beneficiario: {
      titulo: 'Hay dudas sobre quién debe cobrar',
      cuerpo: [
        'No pagues a datos nuevos hasta que se verifique quién está autorizado. Un cambio de cuenta pedido por mensaje es la forma más común de estafa en los arriendos.',
        'Registra el caso y Lofti pide la verificación del beneficiario antes de que corresponda pagar a datos distintos de los del contrato.',
        'Un fallecimiento o un desacuerdo entre herederos no es una negativa a recibir la renta. Es otra situación y se trata por separado, con asesoría.'
      ],
      enlace: null
    },
    conciliacion: {
      titulo: 'El pago está en camino y no aparece',
      cuerpo: [
        'Una transferencia puede tardar en acreditarse. Antes de repetirla, revisa la cartola: pagar dos veces el mismo mes es más difícil de deshacer que esperar.',
        'Registra la fecha y el comprobante. Queda constancia de cuándo intentaste pagar, que es lo que suele discutirse después.'
      ],
      enlace: null
    }
  };

  var AVISO_PLAZOS = 'Registrar un caso aquí no suspende por sí mismo ningún plazo legal ni contractual. Si hay una fecha que corre, consúltalo con un abogado.';

  function pintarMenu() {
    cont.innerHTML =
      '<h2 class="h3">¿Ya pagaste o intentaste pagar?</h2>'
      + '<p class="muted">Cada situación tiene una salida distinta. Elige la que te pasó.</p>'
      + '<ul class="ayuda-ops">'
      + SUPUESTOS.map(function (s) {
        return '<li class="ayuda-op">'
          + '<button type="button" class="ayuda-op-link" data-supuesto="' + esc(s.id) + '">'
          + '<span class="ayuda-op-t">' + esc(s.titulo) + '</span>'
          + '<span class="ayuda-op-c muted">' + esc(s.detalle) + '</span>'
          + '</button></li>';
      }).join('')
      + '</ul>'
      + '<p class="muted small">' + esc(AVISO_PLAZOS) + '</p>';

    cont.querySelectorAll('[data-supuesto]').forEach(function (b) {
      b.addEventListener('click', function () { pintarVia(b.dataset.supuesto); });
    });
  }

  function pintarVia(id) {
    var sup = SUPUESTOS.filter(function (s) { return s.id === id; })[0];
    if (!sup) return;
    var via = VIAS[sup.via];

    cont.innerHTML =
      '<button type="button" class="btn btn-ghost btn-sm" id="pago-volver">&larr; Otra situación</button>'
      + '<h2 class="h3">' + esc(sup.titulo) + '</h2>'
      + '<div class="pago-via">'
      + '<h3 class="h4">' + esc(via.titulo) + '</h3>'
      + via.cuerpo.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('')
      + (via.enlace
        ? '<p><a href="' + esc(via.enlace.href) + '" target="_blank" rel="noopener noreferrer">'
          + esc(via.enlace.texto) + '</a></p>'
        : '')
      + '<p class="muted small">Esto es información general sobre una norma publicada, no asesoría legal.</p>'
      + '</div>'

      + '<form class="gar-form" id="pago-form">'
      + '<h3 class="h4">Deja constancia de lo que pasó</h3>'
      + '<label for="pago-obligacion">Qué debías pagar</label>'
      + '<input type="text" id="pago-obligacion" class="prf-input" maxlength="140" required placeholder="Renta de marzo">'
      + '<label for="pago-importe">Importe en pesos</label>'
      + '<input type="number" id="pago-importe" class="prf-input" min="1" step="1" inputmode="numeric" required>'
      + '<label for="pago-fecha">Fecha en que intentaste pagar</label>'
      + '<input type="date" id="pago-fecha" class="prf-input" required>'
      + '<label for="pago-evidencia">Evidencia que tienes</label>'
      + '<input type="text" id="pago-evidencia" class="prf-input" maxlength="200" placeholder="Comprobante del banco, cartola, mensaje">'
      + '<button type="submit" class="btn btn-brand">Registrar el caso</button>'
      + '<p class="muted small">' + esc(AVISO_PLAZOS) + '</p>'
      + '</form>';

    document.getElementById('pago-volver').addEventListener('click', pintarMenu);
    enlazarForm(sup);
  }

  var enviando = false;

  function enlazarForm(sup) {
    document.getElementById('pago-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (enviando) return;
      enviando = true;
      try {
        var datos = {
          supuesto: sup.id,
          obligacion: document.getElementById('pago-obligacion').value,
          importeClp: parseInt(document.getElementById('pago-importe').value, 10),
          fecha: document.getElementById('pago-fecha').value,
          evidencia: document.getElementById('pago-evidencia').value
        };

        if (!SESSION || !SESSION.isDemo() || !SERVICE) {
          toast('Inicia sesión para dejar constancia del caso.');
          return;
        }
        var r = SERVICE.registrarIncidenciaDePago(datos);
        if (!r.ok) { toast(r.error); return; }
        toast('Caso registrado en el expediente del arriendo.');
        pintarVia(sup.id);
      } finally {
        enviando = false;
      }
    });
  }

  pintarMenu();
})();
