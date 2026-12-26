/**
 * «Necesita tu atención»: lo que espera por la persona, arriba del todo.
 *
 * El panel mostraba cifras —renta, próximo cobro, pagos recibidos— pero no
 * decía qué hay que hacer. Quien entra con una firma pendiente y una visita
 * mañana tenía que ir a buscarlas pestaña por pestaña.
 *
 * Qué entra aquí. Solo lo que espera una acción de esta persona y tiene un
 * sitio donde resolverse. Un dato que únicamente se mira no es una tarea:
 * «tu contrato vence en ocho meses» es información, no pendiente.
 *
 * Por qué se oculta entera cuando no hay nada. Una sección «Necesita tu
 * atención» con un «no hay nada» debajo ocupa el mejor sitio de la pantalla
 * para no decir nada. Si no hay pendientes, no se pinta.
 *
 * El orden es por urgencia real, no por tipo: primero lo vencido, luego lo que
 * vence pronto, después lo que espera respuesta.
 */
(function () {
  'use strict';

  var seccion = document.getElementById('dash-pendientes');
  var lista = document.getElementById('dash-pend-list');
  if (!seccion || !lista) return;

  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var SESSION = window.LOFTI_SESSION;
  if (!SERVICE || !SESSION) return;

  var DIA = 86400000;

  /* Estados tomados de la máquina de js/demo-state.js, no inventados. Una
     reparación está abierta mientras no llegue a «resuelta»; «solución
     propuesta» sigue esperando que alguien la acepte. */
  var REPARACION_CERRADA = { resolved: true, cancelled: true };

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : s;
    return d.innerHTML;
  }

  function dias(fechaIso) {
    if (!fechaIso) return null;
    var t = new Date(fechaIso).getTime();
    if (isNaN(t)) return null;
    var hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.round((t - hoy.getTime()) / DIA);
  }

  /* «el jueves 8 de enero», no «2027-01-08». La fecha se lee en voz alta,
     no se teclea. */
  function fechaLegible(fechaIso) {
    var t = new Date(fechaIso);
    if (isNaN(t.getTime())) return String(fechaIso || '');
    return t.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function cuando(d) {
    if (d === null) return '';
    if (d < 0) return d === -1 ? 'venció ayer' : 'venció hace ' + Math.abs(d) + ' días';
    if (d === 0) return 'vence hoy';
    if (d === 1) return 'vence mañana';
    return 'vence en ' + d + ' días';
  }

  /* urgencia: cuanto más bajo, más arriba. Lo vencido primero. */
  function reunir() {
    var rol = SESSION.role();
    var out = [];

    /* Pago del mes. Solo para quien paga. */
    if (rol !== 'propietario') {
      var prox = SERVICE.nextPayment && SERVICE.nextPayment();
      if (prox && prox.status !== 'completed') {
        var d = dias(prox.dueDate);
        if (d !== null && d <= 5) {
          out.push({
            urgencia: d < 0 ? 0 : 1,
            tono: d < 0 ? 'urgente' : 'atencion',
            texto: 'Tu pago del arriendo ' + cuando(d) + '.',
            accion: 'Ir a pagar', href: 'historial-pagos'
          });
        }
      }
    }

    /* Visitas agendadas que ocurren pronto. En esta máquina de estados
       «scheduled» ya es la visita acordada: sus únicas salidas son «done» y
       «cancelled». La fecha es `at` y la hora `time`. */
    /* Visitas pedidas y sin responder. Las ve el propietario, que es quien
       tiene que abrir la puerta: mientras no conteste, el inquilino no sabe
       si va o no va. Por eso van primero. */
    (SERVICE.myVisits ? SERVICE.myVisits() : []).forEach(function (v) {
      if (v.status !== 'requested') return;
      if (v.ownerId !== (SESSION && SESSION.userId && SESSION.userId())) return;
      var pr = v.propertyId && SERVICE.property ? SERVICE.property(v.propertyId) : null;
      var quien = v.tenantId && SERVICE.user ? SERVICE.user(v.tenantId) : null;
      out.push({
        urgencia: 1,
        tono: 'atencion',
        texto: (quien && quien.name ? quien.name : 'Alguien') + ' pide visitar '
          + (pr && pr.titulo ? pr.titulo : 'tu propiedad') + ' el ' + fechaLegible(v.at)
          + (v.time ? ' a las ' + v.time : '') + '.',
        botones: [
          { texto: 'Aceptar', visita: v.id, estado: 'scheduled' },
          { texto: 'Rechazar', visita: v.id, estado: 'declined' }
        ]
      });
    });

    (SERVICE.myVisits ? SERVICE.myVisits() : []).forEach(function (v) {
      if (v.status !== 'scheduled') return;
      var d = dias(v.at);
      if (d === null || d < 0 || d > 2) return;
      var p = v.propertyId && SERVICE.property ? SERVICE.property(v.propertyId) : null;
      out.push({
        urgencia: 2,
        /* Una visita acordada es información, no una incidencia: pintarla del
           mismo rojo que una reparación sin resolver iguala lo que no es
           igual y acaba por no avisar de nada. */
        tono: 'info',
        texto: 'Tienes una visita ' + (d === 0 ? 'hoy' : d === 1 ? 'mañana' : 'en dos días')
          + (v.time ? ' a las ' + v.time : '')
          + (p && p.titulo ? ': ' + p.titulo : '') + '.',
        accion: 'Ver la visita', href: 'mensajes'
      });
    });

    /* Contratos acordados que todavía nadie firmó. El modelo no guarda un
       booleano por parte: guarda `tenantAcceptedAt`, `ownerAcceptedAt` y
       `signedAt`. Falta la firma de esta persona si aceptó y aún no hay
       `signedAt`. */
    (SERVICE.myContracts ? SERVICE.myContracts() : []).forEach(function (c) {
      if (c.signedAt) return;
      var míoAceptado = c.ownerId === SESSION.userId() ? c.ownerAcceptedAt : c.tenantAcceptedAt;
      if (!míoAceptado) return;
      var p = c.propertyId && SERVICE.property ? SERVICE.property(c.propertyId) : null;
      out.push({
        urgencia: 3,
        tono: 'atencion',
        texto: 'Falta firmar el contrato' + (p && p.titulo ? ' de ' + p.titulo : '') + '.',
        accion: 'Revisar y firmar', href: 'contratos'
      });
    });

    /* Postulaciones esperando respuesta del propietario. */
    if (rol === 'propietario' && SERVICE.myProperties) {
      var esperando = 0;
      SERVICE.myProperties().forEach(function (p) {
        /* «app_sent» es la recién llegada y «app_reviewing» la que el
           propietario abrió sin decidir. Ninguna de las dos es «pending»:
           ese estado no existe en esta máquina. */
        (SERVICE.applicationsForProperty ? SERVICE.applicationsForProperty(p.id) : [])
          .forEach(function (a) {
            if (a.status === 'app_sent' || a.status === 'app_reviewing') esperando++;
          });
      });
      if (esperando) {
        out.push({
          urgencia: 4,
          tono: 'atencion',
          texto: esperando === 1
            ? 'Una persona postuló a tu propiedad y espera respuesta.'
            : esperando + ' personas postularon y esperan respuesta.',
          /* dashboard#interesados no existe: el panel no tiene esa ancla y el
             enlace no llevaba a ninguna parte. Los interesados se revisan en
             negociacion, que es a donde apunta el acceso rápido del panel. */
          accion: 'Revisar postulaciones', href: 'negociacion.html'
        });
      }
    }

    /* Reparaciones abiertas. */
    (SERVICE.myMaintenance ? SERVICE.myMaintenance() : []).forEach(function (m) {
      if (REPARACION_CERRADA[m.status]) return;
      out.push({
        urgencia: 5,
        tono: 'urgente',
        texto: 'Hay una reparación sin resolver: ' + (m.title || 'solicitud abierta') + '.',
        accion: 'Ver la solicitud', href: 'ayuda'
      });
    });

    return out.sort(function (a, b) { return a.urgencia - b.urgencia; }).slice(0, 5);
  }

  /* ── Dónde va la sección, y cuánto muestra ─────────────────────────────
     En un teléfono el bloque de resumen ocupa una pantalla entera, así que
     el título «Necesita tu atención» empezaba a 869 px del borde superior:
     detrás de la barra inferior o fuera de pantalla. Dos cambios, los dos
     solo en pantalla estrecha:

     - La sección se mueve en el DOM, justo debajo del resumen de pago. Se
       mueve el nodo y no se reordena con CSS a propósito: con `order` el
       orden visual y el del teclado dejan de coincidir.
     - Se ve la tarea más urgente y un botón para las demás. Cinco tarjetas
       abiertas empujan el resto de la página otra pantalla hacia abajo.

     En escritorio la sección vuelve a su sitio y se muestra entera: ahí las
     dos columnas caben al lado del resumen y no hay nada que plegar. */
  var estrecho = window.matchMedia('(max-width: 900px)');
  var anclaOriginal = seccion.nextSibling;
  var padreOriginal = seccion.parentNode;
  var boton = null;

  function colocar() {
    var colA = document.getElementById('dash-col-a');
    if (estrecho.matches) {
      if (colA && seccion.previousElementSibling !== colA) {
        colA.parentNode.insertBefore(seccion, colA.nextSibling);
      }
    } else if (seccion.parentNode !== padreOriginal) {
      padreOriginal.insertBefore(seccion, anclaOriginal);
    }
  }

  function resumir(total) {
    var plegado = estrecho.matches && total > 1;
    lista.classList.toggle('is-resumen', plegado);
    if (!plegado) {
      if (boton) { boton.remove(); boton = null; }
      return;
    }
    if (!boton) {
      boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'dash-pend-mas';
      boton.addEventListener('click', function () {
        lista.classList.remove('is-resumen');
        boton.remove();
        boton = null;
        /* Lo que estaba plegado recibe el foco: quien abrió con el teclado
           sigue en el sitio que acaba de abrir. */
        var siguiente = lista.children[1] && lista.children[1].querySelector('a');
        if (siguiente) siguiente.focus();
      });
      seccion.appendChild(boton);
    }
    boton.textContent = 'Ver los ' + total + ' pendientes';
  }

  function pintar() {
    var items;
    try { items = reunir(); } catch (e) { items = []; }

    if (!items.length) { seccion.hidden = true; return; }
    seccion.hidden = false;

    lista.innerHTML = items.map(function (it) {
      return '<li class="dash-pend-item dash-pend-item--' + (it.tono || 'atencion')
        + (it.urgencia === 0 ? ' is-late' : '') + '">'
        + '<span class="dash-pend-text">' + esc(it.texto) + '</span>'
        + (it.botones
            ? '<span class="dash-pend-botones">' + it.botones.map(function (b) {
                return '<button type="button" class="btn btn-sm '
                  + (b.estado === 'scheduled' ? 'btn-brand' : 'btn-ghost')
                  + '" data-visita="' + esc(b.visita) + '" data-estado="' + esc(b.estado) + '">'
                  + esc(b.texto) + '</button>';
              }).join('') + '</span>'
            : '<a class="dash-pend-go" href="' + esc(it.href) + '">' + esc(it.accion) + '</a>')
        + '</li>';
    }).join('');

    colocar();
    resumir(items.length);
  }

  /* Aceptar o rechazar sin salir del panel: la respuesta a «¿puede venir
     el jueves?» es una palabra, no una pantalla aparte. */
  lista.addEventListener('click', function (e) {
    var b = e.target.closest('[data-visita]');
    if (!b) return;
    var r = SERVICE.setVisitStatus(b.dataset.visita, b.dataset.estado);
    if (!r || !r.ok) {
      if (typeof loftiToast === 'function') loftiToast((r && r.error) || 'No se pudo responder la visita', 3000);
      return;
    }
    if (typeof loftiToast === 'function') {
      loftiToast(b.dataset.estado === 'scheduled'
        ? 'Visita aceptada. Queda en la agenda de los dos.'
        : 'Visita rechazada. Avisamos a quien la pidió.', 3000);
    }
    pintar();
  });

  pintar();
  /* El panel pinta sus columnas de forma asíncrona: si #dash-col-a aún no
     existía, se recoloca en cuanto aparezca. */
  if (!document.getElementById('dash-col-a')) {
    document.addEventListener('DOMContentLoaded', pintar);
    window.addEventListener('load', pintar);
  }
  estrecho.addEventListener('change', pintar);
})();
