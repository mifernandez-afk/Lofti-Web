/**
 * Ayuda y gestiones.
 *
 * Un menú de cuatro entradas y la lista de solicitudes. No diez tarjetas en la
 * portada: quien necesita ayuda llega con un problema concreto y busca una
 * frase que lo nombre, no un mosaico.
 *
 * Dos reglas que la pantalla respeta siempre:
 *
 * 1. Antes de enviar se dice quién va a ver el texto y cada fotografía. Un caso
 *    compartido lo lee la contraparte; una consulta privada, nadie más. Quien
 *    escribe tiene que saberlo antes, no después.
 *
 * 2. No hay mesa de ayuda contratada (server/lib/support-adapter.js). Así que
 *    no se ofrece abrir un caso privado real ni se muestra «Recibido por
 *    Lofti»: sería prometer una recepción que no ocurre. En demostración se
 *    registra una simulación rotulada como tal.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);

  /* Copia de server/lib/support-adapter.js. El sitio es estático y no puede
     importar el módulo del servidor; si se conecta un proveedor hay que
     cambiar las dos. */
  var SOPORTE = 'NOT_CONFIGURED';
  var haySoporte = SOPORTE === 'CONFIGURED';

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fecha(ms) {
    if (!ms) return '—';
    var d = new Date(ms);
    return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* Las cuatro entradas, con las situaciones que cubre cada una escritas como
     las diría quien tiene el problema. */
  var ENTRADAS = [
    {
      id: 'reparacion',
      titulo: 'Necesito una reparación',
      cubre: 'Filtraciones, electricidad, servicios, acceso, artefactos y daños.',
      destino: 'reportar',
      compartido: true
    },
    {
      id: 'pago',
      titulo: 'Tengo un problema con un pago',
      cubre: 'Doble cobro, pago rechazado, monto equivocado, pago que no aparece, depósito pendiente y comprobante.',
      destino: 'reportar?tipo=pago',
      compartido: true
    },
    {
      id: 'pago',
      titulo: 'Quise pagar y no pude',
      cubre: 'Te rechazaron la renta, no te dan recibo, cambió la cuenta o el banco no confirma.',
      destino: 'pago-rechazado',
      compartido: false,
      /* Ni «lo ve la otra parte» ni «solo Lofti»: queda en el expediente del
         arriendo, que es cosa tuya. Por eso esta entrada trae su propio texto. */
      ve: 'Queda en el expediente de tu arriendo. No se envía a nadie ni abre una gestión.'
    },
    {
      id: 'termino',
      titulo: 'Quiero cambiar o terminar el arriendo',
      cubre: 'Cambios, renovación, no renovación, salida anticipada, entrega y garantía.',
      destino: 'contratos',
      /* La garantía tiene su propio registro y conviene llegar directo. */
      extra: { href: 'garantia', texto: 'Ver el registro de la garantía' },
      compartido: true
    },
    {
      id: 'otra',
      titulo: 'Necesito ayuda con otra situación',
      /* «cancelar» aparece aquí a propósito: es la palabra que la gente busca
         aunque lo que necesite sea otra cosa. */
      cubre: 'Dificultades con la contraparte, aviso engañoso, privacidad, problemas con la cuenta, cancelar, y contacto con soporte.',
      destino: null,
      compartido: false
    }
  ];

  function quienLoVe(entrada) {
    if (entrada.ve) return entrada.ve;
    if (entrada.compartido) {
      return 'Lo que escribas y las fotografías que adjuntes los verá la otra parte del contrato.';
    }
    return haySoporte
      ? 'Solo el equipo de Lofti. La otra parte no lo ve.'
      : 'Todavía no hay mesa de ayuda contratada, así que Lofti no puede recibir una consulta privada.';
  }

  function tarjeta(e) {
    var cuerpo =
      '<h3 class="ayuda-op-t">' + esc(e.titulo) + '</h3>'
      + '<p class="ayuda-op-c muted">' + esc(e.cubre) + '</p>'
      + '<p class="ayuda-op-v small">' + esc(quienLoVe(e)) + '</p>';

    var extra = e.extra
      ? '<p class="ayuda-op-x small"><a href="' + esc(e.extra.href) + '">' + esc(e.extra.texto) + '</a></p>'
      : '';

    if (e.destino) {
      return '<li class="ayuda-op">'
        + '<a class="ayuda-op-link" href="' + esc(e.destino) + '">' + cuerpo + '</a>'
        + extra + '</li>';
    }
    /* Sin destino real no se finge un botón que lleve a ninguna parte. */
    return '<li class="ayuda-op ayuda-op--inerte">' + cuerpo
      + '<p class="small"><a href="preguntas">Ver preguntas frecuentes</a> · '
      + '<a href="mailto:soporte@loftichile.cl">soporte@loftichile.cl</a></p></li>';
  }

  function pintarMenu() {
    var ul = document.getElementById('ayuda-menu');
    if (!ul) return;
    ul.innerHTML = ENTRADAS.map(tarjeta).join('');
  }

  /* ── Mis solicitudes ────────────────────────────────────────────────
     Con lo que hace falta para saber si hay que hacer algo: número, asunto,
     vivienda, última actualización, quién debe actuar y cuál es el paso. */

  var A_QUIEN = {
    received: 'responsable', need_info: 'reportante', visit_proposed: 'reportante',
    in_review: 'responsable', coordinating: 'responsable', in_repair: 'responsable',
    solution_proposed: 'reportante', resolved: null, reopened: 'responsable'
  };

  var PASO = {
    received: 'Esperando una primera respuesta',
    need_info: 'Falta información para seguir',
    visit_proposed: 'Hay un horario propuesto por confirmar',
    in_review: 'En revisión',
    coordinating: 'Coordinando el arreglo',
    in_repair: 'En reparación',
    solution_proposed: 'Hay que confirmar si quedó resuelto',
    resolved: 'Cerrada. Se puede reabrir si vuelve a pasar',
    reopened: 'Reabierta: esperando respuesta'
  };

  function papelEnCaso(m) {
    var yo = SESSION && SESSION.userId();
    if (m.ownerId === yo) return 'responsable';
    if (m.tenantId === yo) return 'reportante';
    return null;
  }

  function quienActua(m) {
    var toca = A_QUIEN[m.status];
    if (!toca) return 'Nadie: está cerrada';
    return toca === papelEnCaso(m) ? 'Tú' : 'La otra parte';
  }

  function pintarSolicitudes() {
    var cont = document.getElementById('ayuda-solicitudes');
    if (!cont) return;

    if (!isDemo) {
      cont.innerHTML = '<p class="muted">Inicia sesión para ver tus solicitudes.</p>';
      return;
    }

    var items = SERVICE.myMaintenance() || [];
    if (!items.length) {
      cont.innerHTML = '<p class="muted">No tienes solicitudes abiertas. Las que abras aparecerán aquí.</p>';
      return;
    }

    cont.innerHTML =
      /* Sin caption: el h2 de la sección ya nombra la tabla, y repetirlo se
         lee dos veces con lector de pantalla. */
      '<table class="ayuda-tabla"><thead><tr>'
      + '<th scope="col">N.º</th><th scope="col">Asunto</th><th scope="col">Vivienda</th>'
      + '<th scope="col">Actualizada</th><th scope="col">Debe actuar</th><th scope="col">Próxima acción</th>'
      + '</tr></thead><tbody>'
      + items.map(function (m) {
        var p = SERVICE.property(m.propertyId) || {};
        return '<tr>'
          + '<td data-th="N.º">' + esc(String(m.id).slice(-6)) + '</td>'
          + '<td data-th="Asunto"><a href="reportar">' + esc(m.title) + '</a></td>'
          + '<td data-th="Vivienda">' + esc(p.comuna || '—') + '</td>'
          + '<td data-th="Actualizada">' + esc(fecha(m.updatedAt)) + '</td>'
          + '<td data-th="Debe actuar">' + esc(quienActua(m)) + '</td>'
          + '<td data-th="Próxima acción">' + esc(PASO[m.status] || m.status) + '</td>'
          + '</tr>';
      }).join('')
      + '</tbody></table>';
  }

  function pintarAvisoSoporte() {
    var el = document.getElementById('ayuda-soporte');
    if (!el) return;
    if (haySoporte) { el.hidden = true; return; }
    el.hidden = false;
    el.textContent = isDemo
      ? 'Esto es una demostración: lo que registres aquí es ficticio y no llega a nadie. Tampoco hay mesa de ayuda contratada, así que Lofti todavía no recibe consultas privadas.'
      : 'Todavía no hay mesa de ayuda contratada: Lofti no recibe consultas privadas. Los casos compartidos con la otra parte del contrato sí funcionan.';
  }

  pintarMenu();
  pintarSolicitudes();
  pintarAvisoSoporte();

  /* Para que el panel pueda pintar la misma fila sin repetir las reglas. */
  window.LOFTI_AYUDA = { entradas: ENTRADAS, haySoporte: haySoporte };
})();
