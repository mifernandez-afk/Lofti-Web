/* Browser copy of pricing-core.mjs — keep in sync. */

/* ── Escenarios de tarifa ────────────────────────────────────────────────
   Dos modelos de cobro conviven en el código y solo uno está activo.

   - «ambas-partes» es el vigente: $10.000 al inquilino, sumados a la renta, y
     $10.000 al propietario, descontados de la renta.
   - «suscripcion-propietario» es la hipótesis del modelo v4: $14.000 al
     propietario y nada al inquilino. Es una hipótesis, no una decisión: la
     toman las fundadoras.

   Cambiar ESCENARIO_TARIFA_ACTIVO es lo único que hace falta para ver el otro
   escenario en la demostración. Ninguna pantalla escribe las cifras a mano:
   todas las leen de aquí, para que calculadora, ficha, guardados, cobros,
   historial, preguntas y metadatos no puedan discrepar.

   La comisión de la pasarela no vive en este mapa: la cobra Venti al
   propietario y no es ingreso de Lofti. */
var ESCENARIOS_TARIFA = {
  'ambas-partes': {
    id: 'ambas-partes',
    etiqueta: 'Tarifa por parte',
    tenantFeeClp: 10000,
    landlordFeeClp: 10000
  },
  'suscripcion-propietario': {
    id: 'suscripcion-propietario',
    etiqueta: 'Suscripción del propietario',
    tenantFeeClp: 0,
    landlordFeeClp: 14000
  }
};

var ESCENARIO_TARIFA_ACTIVO = 'ambas-partes';

function tarifas() {
  var e = ESCENARIOS_TARIFA[ESCENARIO_TARIFA_ACTIVO];
  if (!e) throw new Error('Escenario de tarifa desconocido: ' + ESCENARIO_TARIFA_ACTIVO);
  return e;
}

/* Un texto fijo en el HTML no puede contradecir al escenario activo: los
   montos se escriben desde aquí. `data-tarifa="inquilino|propietario|total"`
   marca el sitio y el número que trae el HTML es el respaldo si no hay
   JavaScript. */
function pintarTarifas(raiz) {
  var t = tarifas();
  var cifras = {
    inquilino: t.tenantFeeClp,
    propietario: t.landlordFeeClp,
    total: tarifaTotalClp()
  };
  var nodos = (raiz || document).querySelectorAll('[data-tarifa]');
  for (var i = 0; i < nodos.length; i++) {
    var clave = nodos[i].getAttribute('data-tarifa');
    if (cifras[clave] == null) continue;
    nodos[i].textContent = '$' + cifras[clave].toLocaleString('es-CL');
  }
}

/* Total mensual que recibe Lofti por un contrato activo, sea cual sea el
   reparto entre las partes. */
function tarifaTotalClp() {
  var t = tarifas();
  return t.tenantFeeClp + t.landlordFeeClp;
}

function quoteMonthly(opts) {
  var rentClp = opts.rentClp;
  var method = opts.method;
  var tenantFeeClp = opts.tenantFeeClp != null ? opts.tenantFeeClp : tarifas().tenantFeeClp;
  var landlordFeeClp = opts.landlordFeeClp != null ? opts.landlordFeeClp : tarifas().landlordFeeClp;
  var vat = opts.vat != null ? opts.vat : 0.19;
  var debitRate = opts.debitRate != null ? opts.debitRate : 0.013;
  var creditRate = opts.creditRate != null ? opts.creditRate : 0.016;
  /* Los gastos comunes no son ingreso de Lofti ni base de la comision Venti:
     los cobra la comunidad. Entran aqui solo para que el total que ve el
     arrendatario sea el mismo en el buscador, en guardados y en la ficha, que
     antes no coincidian. null es «no declarado» y 0 es «no tiene». */
  var gastosComunesClp = opts.gastosComunesClp != null ? opts.gastosComunesClp : null;
  if (gastosComunesClp !== null &&
      (!Number.isSafeInteger(gastosComunesClp) || gastosComunesClp < 0)) {
    throw new Error('Los gastos comunes deben ser un entero no negativo en CLP');
  }

  if (!Number.isSafeInteger(rentClp) || rentClp <= 0)
    throw new Error('La renta debe ser un entero positivo en CLP');
  if (method !== 'debit' && method !== 'credit')
    throw new Error('Medio de pago inválido');

  /* Las tarifas y las tasas tampoco se daban por buenas: no se comprobaba
     ninguna. Una tarifa en texto («5000») concatenaba en vez de sumar y
     devolvia "6000005000"; una negativa rompia el modelo de negocio sin
     avisar; un NaN se propagaba a todos los totales. Hoy todos los llamadores
     usan los valores por omision, asi que nada de esto se ve en pantalla: es
     una trampa puesta para el proximo que pase un parametro. */
  if (!Number.isSafeInteger(tenantFeeClp) || tenantFeeClp < 0)
    throw new Error('La tarifa del arrendatario debe ser un entero no negativo en CLP');
  if (!Number.isSafeInteger(landlordFeeClp) || landlordFeeClp < 0)
    throw new Error('La tarifa del propietario debe ser un entero no negativo en CLP');
  if (!Number.isFinite(vat) || vat < 0 || vat > 1)
    throw new Error('El IVA debe ser una fraccion entre 0 y 1');
  var rateBruta = method === 'debit' ? debitRate : creditRate;
  if (!Number.isFinite(rateBruta) || rateBruta < 0 || rateBruta > 1)
    throw new Error('La tasa de la comision debe ser una fraccion entre 0 y 1');

  var rate = rateBruta;
  var ventiFeeClp = Math.round(rentClp * rate * (1 + vat));

  /* La renta pasa la validacion y aun asi el propietario puede quedar en
     negativo: con una renta de 1 peso, la tarifa fija de 10.000 mas la
     comision dejan -9.999. No se inventa un minimo; se dice que el cobro no
     cabe en la renta y se deja la cifra a la vista. */
  var ownerNetClp = rentClp - landlordFeeClp - ventiFeeClp;
  var tenantTotalClp = rentClp + tenantFeeClp;
  if (!Number.isSafeInteger(tenantTotalClp))
    throw new Error('El total del arrendatario se sale del rango entero seguro');
  return {
    /* La renta y el cargo del arrendatario, por separado: quien muestre un
       total tiene que poder imprimir el desglose sin recalcularlo. */
    rentClp: rentClp,
    tenantFeeClp: tenantFeeClp,
    landlordFeeClp: landlordFeeClp,
    tenantTotalClp: tenantTotalClp,
    gastosComunesClp: gastosComunesClp,
    tenantTotalConGcClp: gastosComunesClp === null ? null : tenantTotalClp + gastosComunesClp,
    ownerNetClp: ownerNetClp,
    /* Cierto cuando el cobro no cabe en la renta: quien lo muestre no debe
       presentar un neto negativo como si fuera un abono. */
    cobroNoCabeEnLaRenta: ownerNetClp < 0,
    ventiFeeClp: ventiFeeClp,
    loftiFeeTotalClp: tenantFeeClp + landlordFeeClp,
    warnings: ['Ejemplo: comisión Venti calculada sobre renta; confirmar base y condiciones reales',
               'Revisar si los cargos de Lofti incluyen IVA antes de usar como ingresos contables']
  };
}

/* ── Reparto de un monto entre varias partes ─────────────────────────────
   Una cuenta mensual se reparte entre las partes segun proporciones exactas.
   Dos exigencias que no admiten atajos: la suma de las proporciones debe ser
   exactamente 1, y la suma de las cuotas repartidas debe coincidir al peso
   con el total. Con tres partes iguales y $10.000 eso obliga a 3.334 / 3.333
   / 3.333: alguien recibe el peso sobrante y hay que decir quien.

   Metodo: mayor resto. Cada parte recibe el entero inferior de su proporcion
   y los pesos que faltan van a los restos mayores. Desempate documentado:
   a igual resto, primero el partyId menor, para que dos ejecuciones con los
   mismos datos repartan igual.

   Aritmetica entera en todo el camino. Las proporciones se llevan a un
   denominador comun y nunca se convierte a coma flotante, que para 1/3
   introduce un error que despues no cuadra al peso. */

function mcd(a, b) { while (b) { var t = a % b; a = b; b = t; } return a; }
function mcm(a, b) { return a / mcd(a, b) * b; }

function repartirMonto(totalClp, shares) {
  if (!Number.isSafeInteger(totalClp) || totalClp < 0) {
    throw new Error('El total debe ser un entero no negativo en CLP');
  }
  if (!Array.isArray(shares) || shares.length === 0) {
    throw new Error('Hace falta al menos una parte para repartir');
  }

  var i, s;
  for (i = 0; i < shares.length; i++) {
    s = shares[i];
    if (!Number.isSafeInteger(s.numerator) || s.numerator < 0) {
      throw new Error('Numerador invalido en la parte ' + s.partyId);
    }
    if (!Number.isSafeInteger(s.denominator) || s.denominator <= 0) {
      throw new Error('Denominador invalido en la parte ' + s.partyId);
    }
  }

  /* Denominador comun, para sumar las proporciones sin perder exactitud. */
  var D = 1;
  for (i = 0; i < shares.length; i++) D = mcm(D, shares[i].denominator);
  if (!Number.isSafeInteger(D) || !Number.isSafeInteger(D * totalClp)) {
    throw new Error('Las proporciones son demasiado finas para calcularlas sin perder exactitud');
  }

  var escaladas = shares.map(function (x) {
    return { partyId: x.partyId, n: x.numerator * (D / x.denominator) };
  });
  var suma = escaladas.reduce(function (a, x) { return a + x.n; }, 0);
  if (suma !== D) {
    throw new Error('Las proporciones deben sumar exactamente 1');
  }

  var partes = escaladas.map(function (x) {
    var producto = totalClp * x.n;
    return { partyId: x.partyId, amountClp: Math.floor(producto / D), resto: producto % D };
  });

  var repartido = partes.reduce(function (a, x) { return a + x.amountClp; }, 0);
  var sobrante = totalClp - repartido;

  /* Mayor resto primero; a igual resto, el partyId menor. */
  var orden = partes.slice().sort(function (a, b) {
    if (b.resto !== a.resto) return b.resto - a.resto;
    return a.partyId < b.partyId ? -1 : a.partyId > b.partyId ? 1 : 0;
  });
  for (i = 0; i < sobrante; i++) orden[i].amountClp += 1;

  return partes.map(function (x) { return { partyId: x.partyId, amountClp: x.amountClp }; });
}


/* ── Saldo de una cuenta mensual ─────────────────────────────────────────
   Saldo = devengado + ajustes firmados - aportes confirmados netos de reversas.

   Tres distinciones que la version anterior no hacia y que cambian lo que ve
   la persona:

   - Un ajuste solo cuenta si esta firmado. Un descuento propuesto no reduce
     una deuda.
   - Un aporte en proceso reserva el importe y no lo declara pagado. Sin esa
     separacion la pantalla dice «al dia» por una operacion que el proveedor
     todavia no resolvio.
   - Un aporte revertido deja de contar, pero su registro se conserva.

   El concepto no se mezcla: cada cuenta es de un concepto (rent, lofti_fee,
   common_expenses), de modo que la deuda del servicio nunca aparece sumada a
   la renta adeudada. Quien quiera el total lo suma explicitamente. */

const ESTADOS_APORTE = ['pending', 'processing', 'confirmed', 'failed', 'reversed'];

function saldoDeCuenta(cuenta) {
  var devengado = cuenta.accruedClp;
  if (!Number.isSafeInteger(devengado)) {
    throw new Error('El devengado debe ser un entero en CLP');
  }

  var ajustes = cuenta.adjustments || [];
  var aportes = cuenta.contributions || [];

  var ajustadoClp = 0;
  for (var i = 0; i < ajustes.length; i++) {
    var a = ajustes[i];
    if (!Number.isSafeInteger(a.amountClp)) {
      throw new Error('Importe de ajuste invalido');
    }
    /* Sin firma no mueve el saldo. */
    if (a.signedAt) ajustadoClp += a.amountClp;
  }

  var confirmadoClp = 0;
  var reservadoClp = 0;
  for (var j = 0; j < aportes.length; j++) {
    var p = aportes[j];
    if (!Number.isSafeInteger(p.amountClp) || p.amountClp < 0) {
      throw new Error('Importe de aporte invalido');
    }
    if (ESTADOS_APORTE.indexOf(p.status) < 0) {
      throw new Error('Estado de aporte desconocido: ' + p.status);
    }
    if (p.status === 'confirmed') confirmadoClp += p.amountClp;
    else if (p.status === 'processing') reservadoClp += p.amountClp;
    /* pending, failed y reversed no mueven nada. pending todavia no salio;
       failed y reversed dejan rastro pero no dinero. */
  }

  var exigibleClp = devengado + ajustadoClp;
  return {
    concept: cuenta.concept,
    devengadoClp: devengado,
    ajustadoClp: ajustadoClp,
    exigibleClp: exigibleClp,
    confirmadoClp: confirmadoClp,
    reservadoClp: reservadoClp,
    saldoClp: exigibleClp - confirmadoClp,
    /* Lo que faltaria si lo reservado se confirma. Nunca se presenta como
       pagado, solo sirve para no pedir dos veces el mismo dinero. */
    saldoSiSeConfirmaClp: exigibleClp - confirmadoClp - reservadoClp
  };
}

/* Cuanto se puede imputar todavia a una cuota, para rechazar un sobrepago
   antes de escribirlo. Devuelve 0 cuando ya esta cubierta; nunca negativo. */
function disponibleParaImputar(cuotaClp, yaImputadoClp) {
  if (!Number.isSafeInteger(cuotaClp) || cuotaClp < 0) {
    throw new Error('La cuota debe ser un entero no negativo en CLP');
  }
  if (!Number.isSafeInteger(yaImputadoClp) || yaImputadoClp < 0) {
    throw new Error('Lo ya imputado debe ser un entero no negativo en CLP');
  }
  return Math.max(0, cuotaClp - yaImputadoClp);
}

if (typeof window !== 'undefined') {
  window.quoteMonthly = quoteMonthly;
  window.LOFTI_TARIFAS = { escenarios: ESCENARIOS_TARIFA, activo: ESCENARIO_TARIFA_ACTIVO,
                          vigente: tarifas, totalClp: tarifaTotalClp,
                          pintar: pintarTarifas };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { pintarTarifas(); });
    } else {
      pintarTarifas();
    }
  }

  window.repartirMonto = repartirMonto;
  window.saldoDeCuenta = saldoDeCuenta;
  
/* ── Conciliacion de la garantia (modelo A) ──────────────────────────────
   «La garantia se entrega directamente al receptor pactado. Lofti guarda el
   registro, no el dinero.» Esta funcion no mueve fondos ni puede moverlos:
   solo cuadra lo que las partes declararon. La suma liberable que calcula NO
   es una orden de pago.

   Cuatro cubetas que nunca se mezclan: devuelto con constancia, descuento
   definitivo, pendiente de devolver y en disputa. Su suma mas los reajustes
   tiene que dar el saldo respaldado; si no da, se dice que no cuadra en lugar
   de ajustar un numero para que calce.

   Reglas que vienen del capitulo 9.8 y que aqui se cumplen al peso:
   - Un descuento propuesto no se suma dentro de los confirmados.
   - Mientras una propuesta sigue abierta, su monto no es «sin controversia».
   - Nunca hay garantia negativa: lo que un dano reclamado exceda del saldo
     sale como pretension adicional separada, no como cargo.
   - Un comprobante individual no es confirmacion: solo cuenta como devuelto
     lo que tiene constancia. */

var ESTADOS_DESCUENTO = ['propuesto', 'aceptado', 'objetado', 'retirado'];

function entero(valor, nombre) {
  if (!Number.isSafeInteger(valor) || valor < 0) {
    throw new Error(nombre + ' debe ser un entero no negativo en CLP');
  }
  return valor;
}

function conciliarGarantia(ficha) {
  var f = ficha || {};
  var respaldadoClp = entero(f.respaldadoClp, 'El saldo respaldado');
  /* El reajuste va en linea separada, no sumado al respaldado. */
  var reajusteClp = f.reajusteClp == null ? 0 : entero(f.reajusteClp, 'El reajuste');
  var baseClp = respaldadoClp + reajusteClp;

  var descuentos = f.descuentos || [];
  var devoluciones = f.devoluciones || [];
  if (!Array.isArray(descuentos) || !Array.isArray(devoluciones)) {
    throw new Error('Los descuentos y las devoluciones deben ser listas');
  }

  var aceptadoClp = 0, propuestoClp = 0, disputadoClp = 0;
  var i, d;
  for (i = 0; i < descuentos.length; i++) {
    d = descuentos[i];
    if (ESTADOS_DESCUENTO.indexOf(d.estado) === -1) {
      throw new Error('Estado de descuento desconocido: ' + d.estado);
    }
    entero(d.montoClp, 'El monto del descuento');
    if (d.estado === 'aceptado') aceptadoClp += d.montoClp;
    else if (d.estado === 'propuesto') propuestoClp += d.montoClp;
    else if (d.estado === 'objetado') disputadoClp += d.montoClp;
    /* «retirado» no suma en ninguna cubeta, a proposito. */
  }

  var devueltoConfirmadoClp = 0, devueltoDeclaradoClp = 0;
  for (i = 0; i < devoluciones.length; i++) {
    entero(devoluciones[i].montoClp, 'El monto de la devolucion');
    /* Sin constancia externa queda declarado, no devuelto. */
    if (devoluciones[i].confirmada === true) devueltoConfirmadoClp += devoluciones[i].montoClp;
    else devueltoDeclaradoClp += devoluciones[i].montoClp;
  }

  var pretendidoClp = aceptadoClp + propuestoClp + disputadoClp;

  /* Lo que el reclamo excede del saldo no se descuenta: se reclama aparte.

     Antes las cubetas se publicaban sin recortar y el exceso se restaba del
     control. El resultado era una pantalla que afirmaba «la conciliacion
     cuadra al peso» encima de una tabla cuyas filas sumaban otra cosa: con
     600.000 respaldados y un dano aceptado de 800.000, la fila del descuento
     decia 800.000, la pretension adicional repetia los 200.000 y el control
     daba 600.000 de todas formas. El exceso se contaba dos veces.

     Ahora cada cubeta se recorta contra lo que queda del saldo, en el orden
     en que las partes lo acordaron: primero lo aceptado, despues lo
     propuesto, al final lo disputado. El orden importa y es deliberado: lo
     que las dos partes ya pactaron tiene preferencia sobre lo que solo una
     sostiene. El sobrante sale una sola vez, como pretension adicional. */
  var pretensionAdicionalClp = Math.max(0, pretendidoClp - baseClp);

  var resto = baseClp;
  var aceptadoEnGarantiaClp = Math.min(aceptadoClp, resto); resto -= aceptadoEnGarantiaClp;
  var propuestoEnGarantiaClp = Math.min(propuestoClp, resto); resto -= propuestoEnGarantiaClp;
  var disputadoEnGarantiaClp = Math.min(disputadoClp, resto); resto -= disputadoEnGarantiaClp;

  var sinControversiaClp = resto;
  var pendienteDeDevolucionClp = Math.max(0, sinControversiaClp - devueltoConfirmadoClp);

  /* Sin resta: las cinco cubetas publicadas tienen que dar el saldo por si
     solas, o no cuadra y se dice. */
  var controlClp = devueltoConfirmadoClp + aceptadoEnGarantiaClp + propuestoEnGarantiaClp
    + disputadoEnGarantiaClp + pendienteDeDevolucionClp;
  var cuadra = controlClp === baseClp;

  return {
    respaldadoClp: respaldadoClp,
    reajusteClp: reajusteClp,
    baseClp: baseClp,
    /* Definitivo es solo lo aceptado: lo propuesto va aparte. Las tres se
       publican ya recortadas contra el saldo; lo que sobra esta en
       pretensionAdicionalClp y en ningun otro sitio. */
    descuentoDefinitivoClp: aceptadoEnGarantiaClp,
    descuentoPropuestoClp: propuestoEnGarantiaClp,
    disputadoClp: disputadoEnGarantiaClp,
    /* Lo reclamado sin recortar, para quien necesite la cifra original. */
    pretendidoClp: pretendidoClp,
    sinControversiaClp: sinControversiaClp,
    devueltoConfirmadoClp: devueltoConfirmadoClp,
    devueltoDeclaradoClp: devueltoDeclaradoClp,
    pendienteDeDevolucionClp: pendienteDeDevolucionClp,
    pretensionAdicionalClp: pretensionAdicionalClp,
    controlClp: controlClp,
    cuadra: cuadra,
    /* Lo que hoy no tiene controversia y aun no se ha devuelto. No es una
       orden de pago ni una deuda exigible. */
    liberableClp: pendienteDeDevolucionClp,
    /* Resuelta exige que ademas cuadre y que no quede nada reclamado por
       fuera: una conciliacion que no cuadra no puede darse por cerrada. */
    resuelta: cuadra && disputadoEnGarantiaClp === 0 && propuestoEnGarantiaClp === 0
      && pendienteDeDevolucionClp === 0 && pretensionAdicionalClp === 0
  };
}

window.disponibleParaImputar = disponibleParaImputar;
window.conciliarGarantia = conciliarGarantia;
}

