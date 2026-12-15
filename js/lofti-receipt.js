/**
 * El comprobante del arriendo, como un papel que sale de la impresora.
 *
 * El comprobante vivía dentro del paso 5 de la pasarela: una lista de campos
 * igual que las otras pantallas. Un pago del arriendo es la cosa que la gente
 * guarda, reenvía y busca meses después, y merece verse como lo que es.
 *
 * Qué comprueba antes de pintar nada.
 *
 * 1. Solo pagos aprobados. Un comprobante de algo que no se pagó es un papel
 *    falso. Si el estado no es «completed», no hay comprobante.
 * 2. Los montos salen de `quoteMonthly`, la misma función que cobra. No se
 *    recalculan aquí ni se escriben a mano: un comprobante que dice otra cifra
 *    que el cobro es peor que no tenerlo.
 * 3. La marca de demostración va impresa en el propio papel, no en un aviso
 *    al lado que se pierde al imprimir o al mandar la captura.
 *
 * La animación es de entrada y nada más: no espera, no simula un proceso y no
 * confirma nada. Cuando esto se pinta, el pago ya estaba aprobado.
 */
(function () {
  'use strict';

  function esc(s) {
    var d = document.createElement('div');
    d.textContent = s == null ? '' : s;
    return d.innerHTML;
  }

  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
               'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  /* Los mismos nombres que usa historial-pagos.js: el comprobante y la tabla
     no pueden llamar distinto al mismo medio de pago. */
  var MEDIOS = {
    debit: 'Pagado con tarjeta de débito',
    credit: 'Pagado con tarjeta de crédito',
    transfer: 'Pagado por transferencia'
  };

  function enLetra(iso) {
    if (!iso) return '';
    var p = String(iso).slice(0, 10).split('-');
    if (p.length !== 3) return esc(iso);
    return Number(p[2]) + ' de ' + MESES[Number(p[1]) - 1] + ' de ' + p[0];
  }

  function linea(etiqueta, monto, clase) {
    return '<div class="lf-rc-line' + (clase ? ' ' + clase : '') + '">'
      + '<span>' + esc(etiqueta) + '</span>'
      + '<span class="lf-rc-amt">' + esc(fmt(monto)) + '</span>'
      + '</div>';
  }

  /**
   * @param {object} pago  registro de pago del servicio
   * @param {object} opciones  {titulo, cuota, esDemo}
   * @returns {string} HTML del comprobante, o '' si el pago no está aprobado.
   */
  function render(pago, opciones) {
    var o = opciones || {};
    /* El estado del pago cerrado es 'approved'; lo escribe demo-service.js:764
       al cerrar el período. 'payment_approved' es el estado de la máquina, no
       el que queda guardado en el registro. Nada más que un pago aprobado
       tiene comprobante. */
    if (!pago || pago.status !== 'approved') return '';

    var SERVICE = window.LOFTI_DEMO_SERVICE;
    /* Los montos vienen de quien cobra, nunca de este módulo. */
    var q = SERVICE && SERVICE.quote ? SERVICE.quote(pago.rentClp, pago.method) : null;
    if (!q) return '';

    var html = '<section class="lf-receipt" aria-labelledby="lf-rc-title">'
      + '<header class="lf-rc-head">'
        + '<span class="lf-rc-brand">Lofti</span>'
        + '<h2 class="lf-rc-title" id="lf-rc-title">Pago recibido</h2>'
        + '<p class="lf-rc-date">' + esc(enLetra(pago.paidAt || pago.dueDate)) + '</p>'
      + '</header>'

      + '<div class="lf-rc-tear" aria-hidden="true"></div>'

      + '<div class="lf-rc-body">'
        + (o.titulo ? '<p class="lf-rc-prop">' + esc(o.titulo) + '</p>' : '')
        + linea('Arriendo del mes', q.rentClp)
        + linea('Servicio Lofti', q.tenantFeeClp);

    /* Solo si existe: una línea de $0 hace pensar que falta algo. */
    if (pago.commonExpensesClp) {
      html += linea('Gastos comunes', pago.commonExpensesClp);
    }
    /* Reparto entre quienes comparten: la comisión es una por contrato, no
       una por persona, y por eso se muestra ya prorrateada. */
    if (o.cuota && o.cuota.amountClp != null) {
      html += linea('Tu parte (' + esc(o.cuota.de || 'reparto acordado') + ')', o.cuota.amountClp, 'lf-rc-share');
    }

    html += '</div>'

      + '<div class="lf-rc-total">'
        + '<span>Total pagado</span>'
        + '<strong class="lf-rc-amt">' + esc(fmt(q.tenantTotalClp)) + '</strong>'
      + '</div>'

      + '<footer class="lf-rc-foot">'
        + '<p class="lf-rc-ref">Operación <span class="lf-rc-code">'
          + esc(pago.receiptId || pago.id) + '</span></p>'
        /* El medio se escribe como lo lee una persona, no con el código que
           guarda el registro: decía «Medio: debit». */
        + (pago.method
            ? '<p class="lf-rc-ref">' + esc(MEDIOS[pago.method] || pago.method) + '</p>'
            : '')
        /* Impreso en el papel, no al lado: así viaja con la captura. */
        + (o.esDemo === false ? ''
            : '<p class="lf-rc-demo">COMPROBANTE DE DEMOSTRACIÓN — NO ACREDITA UN PAGO</p>')
      + '</footer>'
      + '</section>';

    return html;
  }

  window.LOFTI_RECEIPT = { render: render, fmt: fmt, enLetra: enLetra };
})();
