/**
 * Vista de la garantía · modelo A.
 *
 * «La garantía se entrega directamente al receptor pactado. Lofti guarda el
 * registro, no el dinero.» Esta pantalla no tiene ningún botón que desplace
 * fondos, y no existe código que pueda activarlo: los modelos B, C y D del
 * capítulo 9 no están implementados ni desactivados, sencillamente no están.
 *
 * Lo que muestra son cuatro cubetas que nunca se mezclan —devuelto con
 * constancia, descuento definitivo, pendiente de devolver y en disputa— y el
 * control de que su suma cuadra con el saldo respaldado. Si no cuadra lo dice,
 * en vez de ajustar una cifra para que calce.
 *
 * Dos frases que la pantalla nunca dice: «Devuelta» por tener un comprobante
 * cargado, y una suma liberable presentada como deuda exigible.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var isDemo = !!(SESSION && SESSION.isDemo() && SERVICE);
  var cont = document.getElementById('gar-vista');
  if (!cont) return;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }

  var MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fecha(ms) {
    if (!ms) return 'Pendiente de verificar';
    var d = new Date(ms);
    return d.getDate() + ' ' + MESES[d.getMonth()] + ' ' + d.getFullYear();
  }

  var ESTADO_DESCUENTO = {
    propuesto: 'Propuesto, sin responder',
    aceptado: 'Aceptado',
    objetado: 'En disputa',
    retirado: 'Retirado'
  };

  function contratoActual() {
    if (!isDemo) return null;
    var url = new URLSearchParams(location.search).get('contrato');
    var cs = SERVICE.myContracts() || [];
    if (url) return cs.filter(function (c) { return String(c.id) === String(url); })[0] || null;
    return cs[0] || null;
  }

  function filaSaldo(etiqueta, monto, nota) {
    return '<tr><th scope="row">' + esc(etiqueta) + '</th>'
      + '<td class="gar-monto">' + esc(fmt(monto)) + '</td>'
      + '<td class="muted small">' + esc(nota || '') + '</td></tr>';
  }

  function pintar() {
    if (!isDemo) {
      cont.innerHTML = '<p class="muted">Inicia sesión para ver la garantía de tu arriendo.</p>';
      return;
    }
    var contrato = contratoActual();
    if (!contrato) {
      cont.innerHTML = '<p class="muted">No tienes un arriendo con garantía registrada.</p>';
      return;
    }

    var r = SERVICE.fichaGarantia(contrato.id);
    if (!r.ok) {
      cont.innerHTML = '<p class="muted">' + esc(r.error) + '</p>';
      return;
    }

    var g = r.guarantee;
    var c = r.cuentas;
    var prop = SERVICE.property(g.propertyId) || {};
    var benef = SERVICE.user(g.beneficiarioId) || {};
    var esBeneficiario = r.papel === 'beneficiario';

    var aportantes = (g.aportantes || []).map(function (a) {
      var u = SERVICE.user(a.userId) || {};
      return '<li>' + esc(u.name || 'Pendiente de verificar') + ' · ' + esc(fmt(a.montoClp)) + '</li>';
    }).join('');

    /* Resumen de cuatro datos. Antes había que recorrer una lista de
       definiciones de seis filas para saber cuánto, quién y cuándo. */
    var listaAp = g.aportantes || [];
    var nombreAportante = listaAp.length === 1
      ? ((SERVICE.user(listaAp[0].userId) || {}).name || 'Pendiente de verificar')
      : listaAp.length + ' personas';

    /* Tres cosas distintas que la tabla plana hacía pesar igual: lo que las
       dos partes confirmaron, lo que declaró una sola y lo que nadie ha
       verificado. La etiqueta lo dice con palabras, no con un color. */
    function estado(tono, titulo, detalle, sello) {
      return '<li class="gar-estado gar-estado--' + tono + '">'
        + '<div><p class="gar-estado-t">' + titulo + '</p>'
        + '<p class="gar-estado-d">' + detalle + '</p></div>'
        + '<span class="gar-estado-sello">' + esc(sello) + '</span></li>';
    }

    var entregaEl = fecha(g.entrega && g.entrega.declaradaEl);
    var recibidaEl = g.entrega && g.entrega.confirmadaEl ? fecha(g.entrega.confirmadaEl) : null;
    var constancia = (g.entrega && g.entrega.constancia) || null;

    var estados = '';
    estados += recibidaEl
      ? estado('confirmado', 'Entrega y recepción',
          esc(nombreAportante) + ' informó la entrega el ' + esc(entregaEl) + ' y '
            + esc(benef.name || 'la otra parte') + ' confirmó haberla recibido el '
            + esc(recibidaEl) + '. Las dos partes lo dicen.',
          'Confirmado por ambos')
      : estado('porverificar', 'Entrega y recepción',
          esc(nombreAportante) + ' informó la entrega el ' + esc(entregaEl)
            + ', y quien debía recibirla todavía no lo ha confirmado.',
          'Sin confirmar');
    estados += constancia
      ? estado('declarado', 'Medio y constancia',
          esc((g.entrega && g.entrega.medio) || 'Medio sin indicar')
            + ', con la constancia <code>' + esc(constancia) + '</code> adjunta por quien aportó.',
          'Declarado por una parte')
      : estado('porverificar', 'Medio y constancia',
          'Nadie ha adjuntado una constancia de la entrega.',
          'Pendiente de verificar');
    estados += r.beneficiarioVerificado
      ? estado('confirmado', 'Receptor pactado',
          'El contrato nombra a ' + esc(benef.name || 'la otra parte')
            + ', con la identidad verificada.',
          'Verificado')
      : estado('porverificar', 'Receptor pactado',
          'El contrato nombra a ' + esc(benef.name || 'la otra parte')
            + ', y nadie ha verificado todavía que la cuenta de destino sea suya.',
          'Pendiente de verificar');
    if (c.disputadoClp) {
      estados += estado('porverificar', 'En disputa',
        esc(fmt(c.disputadoClp)) + ' sin acuerdo entre las partes. Nadie lo decide por defecto.',
        'Sin acuerdo');
    } else if (c.pendienteDeDevolucionClp) {
      estados += estado('confirmado', 'Pendiente de devolver',
        esc(fmt(c.pendienteDeDevolucionClp)) + ' sin controversia y todavía no devueltos. '
          + 'Es un cálculo de registro, no una orden de pago ni una deuda exigible.',
        'Sin controversia');
    }

    var descuentos = (g.descuentos || []).length
      ? (g.descuentos || []).map(function (d) {
        var puedeResponder = r.papel === 'aportante' && d.estado === 'propuesto';
        /* Quien lo propuso puede retirarlo mientras la otra parte no lo haya
           aceptado. Una objeción que quedó sustituida por un acuerdo tiene
           que poder salir de la cubeta de disputa. */
        var puedeRetirar = esBeneficiario && (d.estado === 'propuesto' || d.estado === 'objetado');
        return '<li class="gar-dsc gar-dsc--' + esc(d.estado) + '">'
          + '<span class="gar-dsc-c">' + esc(d.concepto) + '</span> '
          + '<span class="gar-monto">' + esc(fmt(d.montoClp)) + '</span> '
          + '<span class="muted small">' + esc(ESTADO_DESCUENTO[d.estado] || d.estado) + '</span>'
          + '<span class="muted small"> · evidencia: ' + esc(d.evidencia || 'Pendiente de verificar') + '</span>'
          + (puedeResponder
            ? '<span class="gar-dsc-acc">'
              + '<button type="button" class="btn btn-ghost btn-sm" data-dsc="' + esc(d.id) + '" data-resp="aceptado">Aceptar</button>'
              + '<button type="button" class="btn btn-ghost btn-sm" data-dsc="' + esc(d.id) + '" data-resp="objetado">No estoy de acuerdo</button>'
              + '</span>'
            : '')
          + (puedeRetirar
            ? '<span class="gar-dsc-acc">'
              + '<button type="button" class="btn btn-ghost btn-sm" data-retirar="' + esc(d.id) + '">Retirar este descuento</button>'
              + '</span>'
            : '')
          + '</li>';
      }).join('')
      : '<li class="muted">Sin descuentos propuestos.</li>';

    var devoluciones = (g.devoluciones || []).length
      ? (g.devoluciones || []).map(function (v) {
        return '<li>' + esc(fmt(v.montoClp)) + ' · ' + esc(fecha(v.registradaEl))
          + ' · <span class="muted small">'
          /* Sin constancia no se dice «devuelta». */
          + esc(v.confirmada ? 'con constancia externa: ' + v.constancia : 'declarada, sin constancia')
          + '</span></li>';
      }).join('')
      : '<li class="muted">Sin devoluciones registradas.</li>';

    /* El registro imprimía la cadena de la base tal cual: «informar_entrega»,
       «confirmar_recepcion». Nadie fuera del código lee eso. */
    var ACCION = {
      informar_entrega: 'informó la entrega de la garantía',
      confirmar_recepcion: 'confirmó haberla recibido',
      proponer_descuento: 'propuso un descuento',
      aceptar_descuento: 'aceptó el descuento',
      objetar_descuento: 'objetó el descuento',
      retirar_descuento: 'retiró el descuento',
      registrar_devolucion: 'registró la devolución'
    };

    var eventos = (g.eventos || []).slice().reverse().map(function (e) {
      var u = SERVICE.user(e.actorId) || {};
      return '<li><strong>' + esc(u.name || e.actorId) + '</strong> · '
        + esc(ACCION[e.accion] || e.accion)
        + ' · <span class="muted small">' + esc(fecha(e.at)) + '</span>'
        + (e.detalle ? ' · <span class="muted small">' + esc(e.detalle) + '</span>' : '')
        + '</li>';
    }).join('');

    cont.innerHTML =
      /* Quién tiene el dinero es lo primero, no una nota al pie: es la
         pregunta que trae a nadie a esta pantalla. */
      '<div class="gar-quien-tiene" role="note">'
      + '<strong>Quién tiene este dinero</strong>'
      + 'Lo tiene ' + esc(benef.name || 'quien el contrato nombre como receptor') + '. '
      + esc(r.aviso) + ' Ningún botón de esta pantalla mueve dinero.'
      + '</div>'

      + '<div class="gar-resumen">'
      + '<div class="gar-dato"><span>Monto</span><b>' + esc(fmt(c.respaldadoClp)) + '</b></div>'
      + '<div class="gar-dato"><span>Aportó</span><b>' + esc(nombreAportante) + '</b></div>'
      + '<div class="gar-dato"><span>Recibió</span><b>' + esc(benef.name || 'Pendiente de verificar') + '</b></div>'
      + '<div class="gar-dato"><span>Fecha</span><b>' + esc(entregaEl) + '</b></div>'
      + '</div>'

      + '<section class="gar-bloque"><h2 class="h3">En qué estado está cada cosa</h2>'
      + '<ul class="gar-estados">' + estados + '</ul>'
      + '<p class="muted small">Contrato ' + esc(contrato.id) + ' · '
      + esc(prop.comuna || 'Comuna pendiente de verificar') + ' · ' + esc(g.moneda || 'CLP') + '</p>'
      + '</section>'

      + '<details class="gar-mas"><summary>Ver la conciliación al peso y quién aportó</summary>'
      + '<div class="gar-mas-cuerpo">'
      + '<table class="gar-tabla"><tbody>'
      + filaSaldo('Saldo respaldado', c.respaldadoClp, 'Lo que las partes reconocen entregado')
      + (c.reajusteClp ? filaSaldo('Reajuste', c.reajusteClp, 'En línea separada, no sumado al respaldado') : '')
      + filaSaldo('Devuelto con constancia', c.devueltoConfirmadoClp, 'Acreditado fuera de Lofti')
      + filaSaldo('Descuento definitivo', c.descuentoDefinitivoClp, 'Solo lo aceptado por quien aportó')
      + filaSaldo('Descuento propuesto', c.descuentoPropuestoClp, 'Todavía sin respuesta: no descuenta')
      + filaSaldo('En disputa', c.disputadoClp, 'Nadie decide esto por defecto')
      + filaSaldo('Pendiente de devolver', c.pendienteDeDevolucionClp, 'Sin controversia y aún no devuelto')
      + (c.pretensionAdicionalClp
        ? filaSaldo('Pretensión adicional', c.pretensionAdicionalClp, 'Excede la garantía: se reclama aparte, no se descuenta')
        : '')
      + '</tbody></table>'
      + '<p class="' + (c.cuadra ? 'gar-cuadra' : 'gar-no-cuadra') + '">'
      + (c.cuadra
        ? 'Devuelto, descontado, en disputa y pendiente suman ' + esc(fmt(c.baseClp)) + ': la conciliación cuadra al peso.'
        : 'La conciliación no cuadra: ' + esc(fmt(c.controlClp)) + ' frente a ' + esc(fmt(c.baseClp)) + '. Hay que revisarla antes de cerrar.')
      + '</p>'
      + (c.liberableClp
        ? '<p class="muted small">Hoy no hay controversia sobre ' + esc(fmt(c.liberableClp))
          + '. Es un cálculo de registro, no una orden de pago ni una deuda exigible.</p>'
        : '')
      + '<h3 class="h4">Quién aportó</h3><ul class="gar-lista">' + aportantes + '</ul>'
      + '</div></details>'

      + '<section class="gar-bloque"><h2 class="h3">Descuentos</h2>'
      + '<ul class="gar-lista">' + descuentos + '</ul>'
      + (esBeneficiario
        ? '<form class="gar-form" id="gar-dsc-form">'
          + '<label for="gar-dsc-concepto">Concepto</label>'
          + '<input type="text" id="gar-dsc-concepto" class="prf-input" maxlength="140" placeholder="Pintura del living">'
          + '<label for="gar-dsc-monto">Monto en pesos</label>'
          + '<input type="number" id="gar-dsc-monto" class="prf-input" min="1" step="1" inputmode="numeric">'
          + '<label for="gar-dsc-evidencia">Evidencia</label>'
          + '<input type="text" id="gar-dsc-evidencia" class="prf-input" maxlength="200" placeholder="Acta de salida, fotografía">'
          + '<button type="submit" class="btn btn-brand">Proponer descuento</button>'
          + '<p class="muted small">Proponer no descuenta nada: quien aportó tiene que responder.</p>'
          + '</form>'
        : '')
      + '</section>'

      + '<section class="gar-bloque"><h2 class="h3">Devoluciones</h2>'
      + '<ul class="gar-lista">' + devoluciones + '</ul>'
      + (esBeneficiario
        ? '<form class="gar-form" id="gar-dev-form">'
          + '<label for="gar-dev-monto">Monto devuelto</label>'
          + '<input type="number" id="gar-dev-monto" class="prf-input" min="1" step="1" inputmode="numeric">'
          + '<label for="gar-dev-constancia">Constancia externa</label>'
          + '<input type="text" id="gar-dev-constancia" class="prf-input" maxlength="200" placeholder="N.º de transferencia o acta">'
          + '<button type="submit" class="btn btn-brand">Registrar devolución</button>'
          + '<p class="muted small">Sin constancia queda declarada, no devuelta. Lofti registra; no transfiere.</p>'
          + '</form>'
        : '')
      + '</section>'

      + '<section class="gar-bloque"><h2 class="h3">Registro de eventos</h2>'
      + '<ul class="gar-lista gar-eventos">' + eventos + '</ul>'
      + '<p class="muted small">¿Falta un dato o hay algo mal registrado? '
      + '<a href="ayuda">Pide una revisión desde ayuda</a>. Nada de esto se edita encima: una rectificación queda como un registro nuevo.</p>'
      + '</section>';

    enlazar(contrato.id);
  }

  /* Un envío por acción: nada de registrar dos veces el mismo descuento por
     un doble clic. */
  var enviando = false;

  function conGuarda(fn) {
    if (enviando) return;
    enviando = true;
    try { fn(); } finally { enviando = false; }
  }

  function enlazar(contractId) {
    cont.querySelectorAll('[data-dsc]').forEach(function (b) {
      b.addEventListener('click', function () {
        conGuarda(function () {
          var r = SERVICE.responderDescuentoGarantia(contractId, b.dataset.dsc, b.dataset.resp);
          if (!r.ok) { toast(r.error); return; }
          toast(b.dataset.resp === 'aceptado' ? 'Descuento aceptado.' : 'Quedó registrado tu desacuerdo.');
          pintar();
        });
      });
    });

    cont.querySelectorAll('[data-retirar]').forEach(function (b) {
      b.addEventListener('click', function () {
        conGuarda(function () {
          var r = SERVICE.retirarDescuentoGarantia(contractId, b.dataset.retirar);
          if (!r.ok) { toast(r.error); return; }
          toast('Descuento retirado. Queda en el registro como retirado, no borrado.');
          pintar();
        });
      });
    });

    var fd = document.getElementById('gar-dsc-form');
    if (fd) {
      fd.addEventListener('submit', function (e) {
        e.preventDefault();
        conGuarda(function () {
          var concepto = document.getElementById('gar-dsc-concepto').value;
          var monto = parseInt(document.getElementById('gar-dsc-monto').value, 10);
          var ev = document.getElementById('gar-dsc-evidencia').value;
          var r = SERVICE.proponerDescuentoGarantia(contractId, concepto, monto, ev);
          if (!r.ok) { toast(r.error); return; }
          toast('Descuento propuesto. Falta la respuesta de quien aportó.');
          pintar();
        });
      });
    }

    var fv = document.getElementById('gar-dev-form');
    if (fv) {
      fv.addEventListener('submit', function (e) {
        e.preventDefault();
        conGuarda(function () {
          var monto = parseInt(document.getElementById('gar-dev-monto').value, 10);
          var constancia = document.getElementById('gar-dev-constancia').value;
          var r = SERVICE.registrarDevolucionGarantia(contractId, monto, constancia);
          if (!r.ok) { toast(r.error); return; }
          toast(String(constancia || '').trim()
            ? 'Devolución registrada con constancia.'
            : 'Registrada sin constancia: figura como declarada, no como devuelta.');
          pintar();
        });
      });
    }
  }

  pintar();
})();
