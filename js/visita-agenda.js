/* Agenda de visitas: un calendario del mes y una columna de horas al lado.
   Antes eran dos campos sueltos de fecha y hora del navegador, que en cada
   sistema se dibujan distinto y no dicen qué días ni a qué horas se puede.
   Aquí se ve el mes entero, los días que no sirven están apagados y las
   horas son las que el propietario puede recibir, no cualquiera.

   No es React ni usa ninguna librería: es el mismo dibujo del componente
   que pidió la dueña, hecho con los tokens del sitio. */
(function () {
  'use strict';

  var DIAS = ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do'];

  /* Horario en que se muestran las visitas: de 10 a 19, cada media hora.
     Nadie visita un departamento a las siete de la mañana. */
  function horas() {
    var lista = [];
    for (var h = 10; h <= 19; h++) {
      lista.push(dosCifras(h) + ':00');
      if (h !== 19) lista.push(dosCifras(h) + ':30');
    }
    return lista;
  }

  function dosCifras(n) { return String(n).padStart(2, '0'); }

  function iso(d) {
    return d.getFullYear() + '-' + dosCifras(d.getMonth() + 1) + '-' + dosCifras(d.getDate());
  }

  function hoyCero() {
    var h = new Date();
    h.setHours(0, 0, 0, 0);
    return h;
  }

  /* Lunes a sábado. El domingo queda fuera: es el día en que menos
     propietarios abren la puerta y prometerlo sería prometer de más. */
  function diaHabil(d) { return d.getDay() !== 0; }

  function mesLargo(d) {
    return d.toLocaleDateString('es-CL', { month: 'long', year: 'numeric' });
  }

  function fechaLarga(d) {
    return d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* opciones: { ancla, ocupadas, alPedir(isoDia, hora), alCerrar }
     «ocupadas» son las horas ya pedidas para ese inmueble, por día:
     { '2027-01-05': ['10:00', '16:30'] }. Se ven tachadas y no se pueden
     elegir dos veces. */
  function abrir(opciones) {
    var ancla = opciones.ancla;
    var ocupadas = opciones.ocupadas || {};
    if (document.getElementById('visita-agenda')) return;

    var hoy = hoyCero();
    var mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    var elegido = null;
    var horaElegida = null;

    var caja = document.createElement('div');
    caja.id = 'visita-agenda';
    caja.className = 'vag';
    caja.setAttribute('role', 'group');
    caja.setAttribute('aria-label', 'Elegir día y hora de la visita');
    caja.innerHTML =
        '<div class="vag-cuerpo">'
      +   '<div class="vag-mes">'
      +     '<div class="vag-mes-cab">'
      +       '<button type="button" class="vag-nav" data-mes="-1" aria-label="Mes anterior">'
      +         '<svg viewBox="0 0 256 256" width="16" height="16" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M160 208L80 128l80-80"/></svg>'
      +       '</button>'
      +       '<p class="vag-mes-nombre" id="vag-mes-nombre" aria-live="polite"></p>'
      +       '<button type="button" class="vag-nav" data-mes="1" aria-label="Mes siguiente">'
      +         '<svg viewBox="0 0 256 256" width="16" height="16" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M96 48l80 80-80 80"/></svg>'
      +       '</button>'
      +     '</div>'
      +     '<div class="vag-semana">' + DIAS.map(function (d) {
                return '<span>' + d + '</span>';
              }).join('') + '</div>'
      +     '<div class="vag-dias" id="vag-dias"></div>'
      +   '</div>'
      +   '<div class="vag-horas" id="vag-horas" aria-label="Horas disponibles"></div>'
      + '</div>'
      + '<div class="vag-pie">'
      +   '<p class="vag-resumen" id="vag-resumen" aria-live="polite">Elige un día y una hora para la visita</p>'
      +   '<div class="vag-pie-acciones">'
      +     '<button type="button" class="btn btn-ghost btn-sm" data-cancelar>Cancelar</button>'
      +     '<button type="button" class="btn btn-brand btn-sm" id="vag-pedir" disabled>Pedir la visita</button>'
      +   '</div>'
      + '</div>';

    ancla.parentNode.insertAdjacentElement('afterend', caja);
    ancla.setAttribute('aria-expanded', 'true');

    var elDias = caja.querySelector('#vag-dias');
    var elHoras = caja.querySelector('#vag-horas');
    var elResumen = caja.querySelector('#vag-resumen');
    var elPedir = caja.querySelector('#vag-pedir');
    var elMes = caja.querySelector('#vag-mes-nombre');

    function cerrar() {
      ancla.setAttribute('aria-expanded', 'false');
      caja.remove();
      ancla.focus();
      if (opciones.alCerrar) opciones.alCerrar();
    }

    function pintarMes() {
      elMes.textContent = mesLargo(mes);
      /* La rejilla empieza en lunes: getDay() da 0 al domingo, así que el
         domingo va al final y el resto se corre uno. */
      var primero = new Date(mes.getFullYear(), mes.getMonth(), 1);
      var hueco = (primero.getDay() + 6) % 7;
      var ultimo = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
      var html = '';
      for (var i = 0; i < hueco; i++) html += '<span class="vag-dia vag-dia--vacio" aria-hidden="true"></span>';
      for (var n = 1; n <= ultimo; n++) {
        var d = new Date(mes.getFullYear(), mes.getMonth(), n);
        var libre = d >= hoy && diaHabil(d);
        var sel = elegido && iso(d) === iso(elegido);
        html += '<button type="button" class="vag-dia' + (sel ? ' is-sel' : '') + '"'
          + ' data-dia="' + iso(d) + '"' + (libre ? '' : ' disabled')
          + ' aria-pressed="' + (sel ? 'true' : 'false') + '">' + n + '</button>';
      }
      elDias.innerHTML = html;

      var anterior = caja.querySelector('[data-mes="-1"]');
      anterior.disabled = mes.getFullYear() === hoy.getFullYear() && mes.getMonth() === hoy.getMonth();
    }

    function pintarHoras() {
      if (!elegido) {
        elHoras.innerHTML = '<p class="vag-horas-vacio">Elige un día</p>';
        return;
      }
      var tomadas = ocupadas[iso(elegido)] || [];
      elHoras.innerHTML = horas().map(function (h) {
        var ocupada = tomadas.indexOf(h) !== -1;
        return '<button type="button" class="vag-hora' + (h === horaElegida ? ' is-sel' : '')
          + (ocupada ? ' is-ocupada' : '') + '" data-hora="' + h + '"'
          + (ocupada ? ' disabled aria-label="' + h + ', ya pedida"' : '')
          + ' aria-pressed="' + (h === horaElegida ? 'true' : 'false') + '">' + h + '</button>';
      }).join('');
    }

    function pintarPie() {
      if (elegido && horaElegida) {
        elResumen.innerHTML = 'Pides visitar el <strong>' + esc(fechaLarga(elegido))
          + '</strong> a las <strong>' + esc(horaElegida) + '</strong>';
        elPedir.disabled = false;
      } else {
        elResumen.textContent = elegido
          ? 'Elige una hora'
          : 'Elige un día y una hora para la visita';
        elPedir.disabled = true;
      }
    }

    caja.addEventListener('click', function (e) {
      var nav = e.target.closest('[data-mes]');
      if (nav) {
        mes = new Date(mes.getFullYear(), mes.getMonth() + Number(nav.dataset.mes), 1);
        pintarMes();
        return;
      }
      var dia = e.target.closest('[data-dia]');
      if (dia && !dia.disabled) {
        var partes = dia.dataset.dia.split('-');
        elegido = new Date(Number(partes[0]), Number(partes[1]) - 1, Number(partes[2]));
        horaElegida = null;
        pintarMes(); pintarHoras(); pintarPie();
        return;
      }
      var hora = e.target.closest('[data-hora]');
      if (hora && !hora.disabled) {
        horaElegida = hora.dataset.hora;
        pintarHoras(); pintarPie();
        return;
      }
      if (e.target.closest('[data-cancelar]')) cerrar();
    });

    elPedir.addEventListener('click', function () {
      if (!elegido || !horaElegida) return;
      opciones.alPedir(iso(elegido), horaElegida, fechaLarga(elegido));
      if (document.body.contains(caja)) cerrar();
    });

    caja.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    });

    pintarMes(); pintarHoras(); pintarPie();
    var primerLibre = caja.querySelector('.vag-dia:not([disabled])');
    if (primerLibre) primerLibre.focus();

    return { cerrar: cerrar };
  }

  window.LOFTI_VISITA = { abrir: abrir, horas: horas };
})();
