/**
 * Estado del inmueble: fotografías de entrada y de salida.
 *
 * La cámara se abre con `capture` en el propio campo de archivo. Conviene
 * tener claro qué consigue eso y qué no: en el teléfono abre la cámara, que es
 * lo que queremos, pero en el escritorio el atributo se ignora y aparece el
 * selector de archivos, y hasta en el teléfono es una sugerencia y no una
 * restricción. Nada de lo que corra en el navegador de una persona impide que
 * suba la fotografía que quiera.
 *
 * Lo que sí sirve de respaldo lo hace el servidor: calcula el SHA-256 sobre
 * los bytes que recibió, les pone su propia hora y revisa el EXIF. Ver
 * `server/lib/photo-integrity.js`. En demostración no hay servidor, así que el
 * resguardo lo calcula este archivo y la pantalla lo dice.
 */
(function () {
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var SESSION = window.LOFTI_SESSION;
  var root = document.getElementById('estado-root');
  if (!root || !SERVICE || !SESSION) return;

  var FASES = [
    { k: 'entrada', t: 'Entrada', d: 'Cómo se entrega el inmueble al empezar el arriendo.' },
    { k: 'salida', t: 'Salida', d: 'Cómo se devuelve al terminar. Se compara con el de entrada.' }
  ];
  var MAX_BYTES = 5 * 1024 * 1024;
  var MAX_POR_ESPACIO = 10;

  var contrato = null;
  var faseActiva = 'entrada';

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }
  function fecha(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return d.toLocaleDateString('es-CL') + ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  }
  function pesoKb(b) { return Math.round((b || 0) / 1024) + ' KB'; }

  /** SHA-256 con la API del navegador. Necesita contexto seguro: en http sin
      localhost no existe, y entonces se dice en pantalla en vez de inventar. */
  function hashDe(buf) {
    if (!window.crypto || !window.crypto.subtle) return Promise.resolve(null);
    return window.crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    }).catch(function () { return null; });
  }

  function leerArchivo(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onerror = function () { reject(new Error('No se pudo leer ' + file.name)); };
      r.onload = function () { resolve(r.result); };
      r.readAsArrayBuffer(file);
    }).then(function (buf) {
      return hashDe(buf).then(function (sha) {
        var bin = '';
        var bytes = new Uint8Array(buf);
        for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return {
          name: file.name,
          bytes: file.size,
          sha256: sha,
          dataUrl: 'data:' + (file.type || 'image/jpeg') + ';base64,' + btoa(bin)
        };
      });
    });
  }

  /* El contrato guarda el id de la propiedad, no su nombre. */
  function nombreInmueble() {
    var p = SERVICE.property && SERVICE.property(contrato.propertyId);
    if (p) return p.titulo || [p.direccion, p.comuna].filter(Boolean).join(', ') || 'el inmueble';
    return contrato.address || contrato.property || 'el inmueble';
  }

  function cabecera() {
    var yo = SERVICE.me();
    var soyInquilino = contrato.tenantId === (yo && yo.id);
    return '<p class="muted">Contrato de <strong>' + esc(nombreInmueble()) + '</strong>. '
      + 'Participas como <strong>' + (soyInquilino ? 'inquilino' : 'propietario') + '</strong>.</p>';
  }

  function aviso() {
    return '<div class="estado-aviso">'
      + '<p><strong>Qué queda registrado.</strong> Cada fotografía se guarda con un resguardo '
      + '(un SHA-256 de sus bytes) y la hora en que se recibió. Eso permite demostrar más '
      + 'adelante que una fotografía es la misma que se subió hoy, o que no lo es.</p>'
      + '<p><strong>Qué no comprueba.</strong> El botón abre la cámara en el teléfono, pero no '
      + 'impide subir una fotografía antigua o editada: en el escritorio abre el selector de '
      + 'archivos y en el teléfono la cámara es una sugerencia del navegador. La revisión del '
      + 'origen de cada fotografía la hace el servidor, y en esta demostración no hay servidor: '
      + 'el resguardo lo calcula tu propio navegador y vale como ensayo, no como respaldo.</p>'
      + '<p>Cuando las dos partes confirmen una etapa, queda cerrada y no acepta más fotografías.</p>'
      + '</div>';
  }

  function pestanas() {
    var h = '<div class="estado-tabs" role="tablist">';
    FASES.forEach(function (f) {
      var on = f.k === faseActiva;
      h += '<button type="button" role="tab" class="estado-tab" data-fase="' + f.k + '"'
        + ' aria-selected="' + (on ? 'true' : 'false') + '">' + esc(f.t) + '</button>';
    });
    return h + '</div>';
  }

  function tarjetaFoto(p) {
    var senales = (p.signals || []).length
      ? '<span class="estado-senal">' + esc((p.signals || []).join(', ')) + '</span>'
      : '';
    return '<figure class="estado-foto">'
      + '<img src="' + esc(p.src || p.url) + '" alt="' + esc((p.room || '') + (p.caption ? ': ' + p.caption : '')) + '" loading="lazy">'
      + '<figcaption>'
      + '<strong>' + esc(p.room) + '</strong>'
      + (p.caption ? '<span>' + esc(p.caption) + '</span>' : '')
      + '<span class="estado-meta">' + esc(fecha(p.receivedAt)) + ' · ' + esc(pesoKb(p.bytes)) + '</span>'
      + (p.sha256
        ? '<span class="estado-hash" title="' + esc(p.sha256) + '">resguardo ' + esc(p.sha256.slice(0, 12)) + '…</span>'
        : '<span class="estado-meta">sin resguardo: el navegador no lo pudo calcular</span>')
      + senales
      + '</figcaption></figure>';
  }

  function panel(fase, datos) {
    var f = FASES.filter(function (x) { return x.k === fase; })[0];
    var h = '<section class="estado-panel" aria-label="Estado de ' + esc(f.t) + '">';
    h += '<p class="muted">' + esc(f.d) + '</p>';

    if (datos.closed) {
      h += '<p class="estado-cerrado">Registro cerrado: las dos partes lo confirmaron. '
        + 'No admite más fotografías.</p>';
    } else if (!datos.canAdd) {
      h += '<p class="estado-cerrado">' + (fase === 'entrada'
        ? 'El estado de entrada se registra cuando el contrato está firmado.'
        : 'El estado de salida se registra con el arriendo en curso.') + '</p>';
    } else {
      h += '<div class="estado-captura">'
        + '<label for="estado-espacio">Espacio</label>'
        + '<input type="text" id="estado-espacio" maxlength="80" placeholder="Living, cocina, dormitorio 1…" autocomplete="off">'
        + '<label for="estado-nota">Detalle (opcional)</label>'
        + '<input type="text" id="estado-nota" maxlength="300" placeholder="Marca en el muro junto a la ventana" autocomplete="off">'
        + '<input type="file" id="estado-camara" accept="image/*" capture="environment" hidden>'
        + '<button type="button" class="btn btn-brand" id="estado-tomar">'
        + '<svg class="i" width="18" height="18" aria-hidden="true"><use href="#i-camera"/></svg> Tomar fotografía</button>'
        + '<p class="muted text-xs">En el teléfono se abre la cámara. En el computador, el selector de archivos.</p>'
        + '</div>';
    }

    if (datos.photos.length) {
      h += '<div class="estado-grid">' + datos.photos.map(tarjetaFoto).join('') + '</div>';
    } else {
      h += '<p class="muted">Todavía no hay fotografías de esta etapa.</p>';
    }

    var yo = SERVICE.me();
    var soyInquilino = contrato.tenantId === (yo && yo.id);
    var yoConfirme = soyInquilino ? datos.tenantConfirmedAt : datos.ownerConfirmedAt;
    var otroConfirmo = soyInquilino ? datos.ownerConfirmedAt : datos.tenantConfirmedAt;

    if (datos.photos.length && !datos.closed) {
      h += '<div class="estado-confirmar">'
        + '<p>' + (yoConfirme ? 'Ya confirmaste este registro.' : 'Revisa las fotografías y confirma que reflejan el estado del inmueble.')
        + ' ' + (otroConfirmo ? 'La otra parte ya confirmó.' : 'La otra parte todavía no confirma.') + '</p>'
        + (yoConfirme ? '' : '<button type="button" class="btn btn-brand" id="estado-confirmar">Confirmar el estado de ' + esc(f.t.toLowerCase()) + '</button>')
        + '</div>';
    }

    return h + '</section>';
  }

  function pintar() {
    var r = SERVICE.conditionReport(contrato.id);
    if (!r.ok) { root.innerHTML = '<p class="muted">' + esc(r.error) + '</p>'; return; }
    root.innerHTML = cabecera() + aviso() + pestanas() + panel(faseActiva, r[faseActiva]);
    enlazar();
  }

  function enlazar() {
    Array.prototype.forEach.call(root.querySelectorAll('.estado-tab'), function (b) {
      b.addEventListener('click', function () { faseActiva = b.dataset.fase; pintar(); });
    });

    var tomar = document.getElementById('estado-tomar');
    var camara = document.getElementById('estado-camara');
    if (tomar && camara) {
      tomar.addEventListener('click', function () {
        var espacio = (document.getElementById('estado-espacio') || {}).value || '';
        if (!espacio.trim()) { toast('Escribe primero qué espacio vas a fotografiar.'); return; }
        camara.click();
      });

      camara.addEventListener('change', function () {
        var file = camara.files && camara.files[0];
        camara.value = '';
        if (!file) return;
        if (!/^image\//.test(file.type)) { toast('Solo fotografías.'); return; }
        if (file.size > MAX_BYTES) { toast('La fotografía supera los 5 MB.'); return; }

        var espacio = (document.getElementById('estado-espacio') || {}).value || '';
        var nota = (document.getElementById('estado-nota') || {}).value || '';
        var r = SERVICE.conditionReport(contrato.id);
        var yaHay = r.ok ? r[faseActiva].photos.filter(function (p) { return p.room === espacio.trim(); }).length : 0;
        if (yaHay >= MAX_POR_ESPACIO) { toast('Ya hay ' + MAX_POR_ESPACIO + ' fotografías de ese espacio.'); return; }

        tomar.disabled = true;
        leerArchivo(file).then(function (item) {
          var res = SERVICE.addConditionPhotos(contrato.id, faseActiva, espacio, nota, [item]);
          if (!res.ok) { toast(res.error); return; }
          toast('Fotografía registrada.');
          pintar();
        }).catch(function (e) {
          toast(e.message || 'No se pudo leer la fotografía.');
        }).then(function () {
          var t = document.getElementById('estado-tomar');
          if (t) t.disabled = false;
        });
      });
    }

    var conf = document.getElementById('estado-confirmar');
    if (conf) {
      conf.addEventListener('click', function () {
        var res = SERVICE.confirmConditionPhase(contrato.id, faseActiva);
        if (!res.ok) { toast(res.error); return; }
        toast(res.closed ? 'Registro cerrado: confirmaron las dos partes.' : 'Confirmado. Falta la otra parte.');
        pintar();
      });
    }
  }

  function arrancar() {
    var contratos = SERVICE.myContracts();
    var id = parseInt(new URLSearchParams(location.search).get('contrato'), 10);
    contrato = contratos.filter(function (c) { return c.id === id; })[0]
      || SERVICE.activeContract()
      || contratos.filter(function (c) { return c.status === 'contract_signed'; })[0]
      || null;

    if (!contrato) {
      root.innerHTML = '<p class="muted">No hay un contrato al que asociar el estado del inmueble. '
        + 'El registro de entrada se hace una vez firmado el contrato.</p>';
      return;
    }
    if (contrato.status === 'active') faseActiva = 'entrada';
    pintar();
  }

  arrancar();
})();
