/**
 * Publicar contra el backend de verdad, solo en la máquina de quien
 * desarrolla.
 *
 * `js/publicar.js` es el asistente de cinco pasos de la demostración y sigue
 * siendo el de siempre: este fichero no lo toca. Cuando la sesión está en modo
 * real —clave LOCAL en la puerta, y solo si el host es local— aquel se aparta y
 * este dibuja un formulario directo contra `/api/properties`.
 *
 * Por qué un formulario aparte y no el mismo asistente: el asistente guarda
 * borradores en el almacén de demostración, calcula montos con
 * LOFTI_DEMO_SERVICE y no pide la calle. La API sí exige `address`, que es
 * justo lo que el certificado del Conservador coteja. Enhebrar dos modos por
 * trescientas líneas de asistente, para una pantalla que solo se usa en local,
 * arriesga la demostración a cambio de nada.
 *
 * El orden es el del trámite real: primero se acredita que el inmueble es
 * tuyo, después se publica. Sin un «aprobado» del Conservador el botón de
 * publicar no se habilita, y quien decide eso es el servidor.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  /* El cartel que faltaba. Aquí puede correr el servidor, pero quien entró
     con la clave DEMO está en el asistente de la demostración, que nunca
     pide el certificado del Conservador: es esta otra pantalla. Sin esto, la
     única pista de que hay que salir y volver a entrar con otra clave estaba
     en la cabeza de quien lo programó.

     Solo donde el modo real es posible. En loftichile.cl no aparece, porque
     allí no hay servidor y mandar a nadie a una clave que no abre nada sería
     peor que callar. */
  function cartelDeModoDemo() {
    if (!SESSION || typeof SESSION.hostPermitido !== 'function' || !SESSION.hostPermitido()) return;
    var form = document.getElementById('pub-form');
    if (!form || document.getElementById('pub-pista-real')) return;
    var p = document.createElement('p');
    p.id = 'pub-pista-real';
    p.className = 'pub-aviso';
    p.innerHTML = 'Estás en la demostración y aquí no se sube ningún documento. '
      + 'Para acreditar que el inmueble es tuyo con el certificado del Conservador, '
      + '<a href="puerta.html">vuelve a la puerta</a> y entra con la clave <strong>LOCAL</strong>.';
    form.parentNode.insertBefore(p, form);
  }

  if (!SESSION || typeof SESSION.isReal !== 'function' || !SESSION.isReal()) {
    cartelDeModoDemo();
    return;
  }

  var form = document.getElementById('pub-form');
  if (!form) return;

  var stepsEl = document.getElementById('pub-steps');
  if (stepsEl) stepsEl.remove();

  /* El resto de la página sigue siendo la de la demostración y aquí miente:
     no son cinco pasos, no hay borrador y el aviso sí sale de esta cuenta,
     porque se guarda en la base local. La barra de progreso la mueve el
     asistente, que en modo real no corre, así que se quedaría clavada en 1
     de 5. Se quitan las tres cosas y el sello dice lo que de verdad pasa. */
  var subtitulo = document.querySelector('.pub-head p, .shell > header p');
  if (subtitulo && /cinco pasos/i.test(subtitulo.textContent)) {
    subtitulo.textContent = 'Modo local: acredita la titularidad y publica contra el backend de tu máquina.';
  }
  var barra = document.querySelector('.pub-progress');
  if (barra) barra.remove();
  var sello = document.querySelector('.demo-watermark-inline');
  if (sello) sello.textContent = 'MODO LOCAL. SE ESCRIBE EN LA BASE DE DESARROLLO, NO EN LOFTICHILE.CL';

  /* Los mismos que acepta server/routes/properties.js. Si allá cambian, aquí
     también: el servidor rechaza lo que no esté en su lista, que es el orden
     correcto —la validación que manda es la suya, esta solo evita un viaje. */
  var COMUNAS = [
    'Santiago', 'Providencia', 'Las Condes', 'Ñuñoa', 'La Florida',
    'Macul', 'San Miguel', 'Maipú', 'Puente Alto', 'La Reina',
    'Vitacura', 'Lo Barnechea', 'Peñalolén', 'Recoleta', 'Independencia',
    'Estación Central', 'San Joaquín', 'La Cisterna', 'San Bernardo',
    'Huechuraba', 'Quilicura', 'Cerrillos', 'Lo Prado', 'Quinta Normal'
  ];
  var TIPOS = [
    ['departamento', 'Departamento'], ['casa', 'Casa'],
    ['habitacion', 'Pieza o habitación'], ['estudio', 'Estudio']
  ];

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }
  function $(id) { return document.getElementById(id); }

  function opciones(lista) {
    return lista.map(function (o) {
      var v = Array.isArray(o) ? o[0] : o, t = Array.isArray(o) ? o[1] : o;
      return '<option value="' + esc(v) + '">' + esc(t) + '</option>';
    }).join('');
  }

  form.innerHTML =
    '<div class="pub-aviso" role="note">' +
      '<strong>Modo local.</strong> Esta pantalla habla con el backend de ' +
      'verdad en tu máquina. Lo que publiques aquí se guarda en la base de ' +
      'desarrollo, no en loftichile.cl.' +
    '</div>' +

    '<fieldset class="pub-bloque">' +
      '<legend class="h3">1. Acredita que el inmueble es tuyo</legend>' +
      '<p class="muted">Sube tu copia de inscripción con vigencia del ' +
        'Conservador. El servidor comprueba el sello de firma avanzada y que ' +
        'el RUT, el nombre y la dirección del documento sean los tuyos. El ' +
        'archivo no se guarda.</p>' +

      '<p class="muted" id="rl-rut-cuenta">Comprobando el RUT de tu cuenta…</p>' +

      '<label class="field"><span>Dirección del inmueble</span>' +
        '<input id="rl-direccion" type="text" maxlength="300" placeholder="Calle y número, departamento si lo hay" required>' +
      '</label>' +

      '<label class="field"><span>Comuna</span>' +
        '<select id="rl-comuna" required>' + opciones(COMUNAS) + '</select>' +
      '</label>' +

      '<label class="field"><span>Certificado de dominio vigente (PDF)</span>' +
        '<input id="rl-certificado" type="file" accept="application/pdf" required>' +
      '</label>' +

      '<button type="button" id="rl-cotejar" class="btn btn-brand">Comprobar el certificado</button>' +
      '<div id="rl-veredicto" class="rl-veredicto" role="status" aria-live="polite" hidden></div>' +
    '</fieldset>' +

    '<fieldset class="pub-bloque" id="rl-bloque-aviso" disabled>' +
      '<legend class="h3">2. Datos del aviso</legend>' +
      '<label class="field"><span>Título</span>' +
        '<input id="rl-titulo" type="text" maxlength="200" required></label>' +
      '<label class="field"><span>Tipo</span>' +
        '<select id="rl-tipo">' + opciones(TIPOS) + '</select></label>' +
      '<label class="field"><span>Arriendo mensual</span>' +
        '<input id="rl-precio" type="number" min="1" step="1000" required></label>' +
      '<label class="field"><span>Dormitorios</span>' +
        '<input id="rl-piezas" type="number" min="1" max="20" value="1" required></label>' +
      '<label class="field"><span>Baños</span>' +
        '<input id="rl-banos" type="number" min="0" max="20" value="1" required></label>' +
      '<label class="field"><span>Superficie en m² (opcional)</span>' +
        '<input id="rl-m2" type="number" min="1"></label>' +
      '<label class="field"><span>Descripción (opcional)</span>' +
        '<textarea id="rl-descripcion" maxlength="2000" rows="4"></textarea></label>' +
      '<button type="button" id="rl-publicar" class="btn btn-brand">Publicar la propiedad</button>' +
      '<div id="rl-resultado" class="rl-veredicto" role="status" aria-live="polite" hidden></div>' +
    '</fieldset>';

  var acreditado = false;

  /* El cotejo necesita que la cuenta tenga RUT. Se dice al abrir y no al
     fallar el envío: enterarse después de elegir el archivo es peor. */
  function conPuntos(rut) {
    var m = /^(\d+)-([\dkK])$/.exec(String(rut || ''));
    return m ? m[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + m[2].toUpperCase() : (rut || '');
  }
  fetch('/api/auth/me')
    .then(function (r) { return r.json(); })
    .then(function (me) {
      var el = $('rl-rut-cuenta');
      if (!el) return;
      if (me && me.rut) {
        el.textContent = 'Se cotejará contra el RUT de tu cuenta: ' + conPuntos(me.rut);
      } else {
        el.innerHTML = 'Tu cuenta todavía no tiene RUT y el cotejo lo necesita. ' +
          '<a href="perfil.html">Regístralo en tu perfil</a>.';
      }
    })
    .catch(function () {
      var el = $('rl-rut-cuenta');
      if (el) el.textContent = 'No se pudo leer el RUT de tu cuenta.';
    });

  function pinta(el, clase, titulo, cuerpo) {
    el.hidden = false;
    el.className = 'rl-veredicto rl-veredicto--' + clase;
    el.innerHTML = '<strong>' + esc(titulo) + '</strong>' + (cuerpo || '');
  }

  function lista(items) {
    if (!items || !items.length) return '';
    return '<ul>' + items.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
  }

  /* ── 1. Cotejo del certificado ───────────────────────────────────────── */
  $('rl-cotejar').addEventListener('click', function () {
    var salida = $('rl-veredicto');
    var archivo = $('rl-certificado').files && $('rl-certificado').files[0];
    var direccion = $('rl-direccion').value.trim();
    var comuna = $('rl-comuna').value;

    if (!archivo) return pinta(salida, 'malo', 'Falta el certificado', '');
    if (!direccion) return pinta(salida, 'malo', 'Falta la dirección', '');

    /* El RUT no se manda: lo pone el servidor desde la cuenta. Si se
       declarara aquí, quien sube podría teclear el del propio documento y la
       comparación no diría nada. Se registra una vez en el perfil. */
    var datos = new FormData();
    datos.append('certificado', archivo);
    datos.append('direccion', direccion);
    datos.append('comuna', comuna);

    pinta(salida, 'espera', 'Comprobando el documento…', '');

    /* Sin Content-Type a mano: el navegador tiene que poner el boundary del
       multipart. El token CSRF lo añade js/api.js. */
    fetch('/api/titularidad', { method: 'POST', body: datos })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        var j = res.j || {};
        if (!res.ok && !j.veredicto) {
          return pinta(salida, 'malo', 'No se pudo comprobar', '<p>' + esc(j.error || 'Error del servidor') + '</p>');
        }
        var campos = ['rut', 'nombre', 'direccion'].map(function (k) {
          var c = j[k];
          if (!c) return esc(k) + ': no se comparó';
          return esc(k) + ': ' + (c.coincide ? 'coincide' : 'no coincide') + ' — ' + esc(c.razon || '');
        });

        if (j.veredicto === 'aprobado') {
          acreditado = true;
          $('rl-bloque-aviso').disabled = false;
          pinta(salida, 'bueno', 'Aprobado',
            '<p>' + esc(j.razon || '') + '</p>' + lista(campos) +
            '<p class="muted">Lo que esto no prueba:</p>' + lista(j.pendiente));
          toast('Titularidad acreditada');
        } else {
          acreditado = false;
          $('rl-bloque-aviso').disabled = true;
          pinta(salida, j.veredicto === 'rechazado' ? 'malo' : 'duda',
            j.veredicto === 'rechazado' ? 'Rechazado' : 'Indeterminado',
            '<p>' + esc(j.razon || '') + '</p>' + lista(campos));
        }
      })
      .catch(function (e) {
        pinta(salida, 'malo', 'No se pudo comprobar', '<p>' + esc(e.message || 'Fallo de red') + '</p>');
      });
  });

  /* ── 2. Publicar ─────────────────────────────────────────────────────── */
  $('rl-publicar').addEventListener('click', function () {
    var salida = $('rl-resultado');
    if (!acreditado) return pinta(salida, 'malo', 'Falta acreditar la titularidad', '');

    var cuerpo = {
      title: $('rl-titulo').value.trim(),
      address: $('rl-direccion').value.trim(),
      comuna: $('rl-comuna').value,
      type: $('rl-tipo').value,
      price: Number($('rl-precio').value),
      rooms: Number($('rl-piezas').value),
      bathrooms: Number($('rl-banos').value),
      area: $('rl-m2').value ? Number($('rl-m2').value) : null,
      description: $('rl-descripcion').value.trim() || null
    };
    if (!cuerpo.title || !cuerpo.price) {
      return pinta(salida, 'malo', 'Faltan el título o el arriendo', '');
    }

    pinta(salida, 'espera', 'Publicando…', '');
    fetch('/api/properties', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) {
          return pinta(salida, 'malo', 'No se publicó', '<p>' + esc(res.j && res.j.error || 'Error del servidor') + '</p>');
        }
        pinta(salida, 'bueno', 'Propiedad creada',
          '<p>Id ' + esc(String(res.j.id)) + '. Queda en borrador hasta que tenga fotografías.</p>');
        toast('Propiedad creada en la base local');
      })
      .catch(function (e) {
        pinta(salida, 'malo', 'No se publicó', '<p>' + esc(e.message || 'Fallo de red') + '</p>');
      });
  });
})();
