/**
 * Estado del inmueble: fotografías de entrada y de salida.
 *
 * La fotografía se captura en vivo con `getUserMedia`, nunca desde un
 * archivo. Antes se usaba `<input type="file" capture="environment">`, que en
 * el teléfono abre la cámara pero en el escritorio muestra el selector, y aun
 * en el teléfono deja elegir de la galería: era una sugerencia, no una
 * restricción. Ahora no hay campo de archivo en esta pantalla.
 *
 * Eso reduce el uso de imágenes antiguas o editadas; no lo impide. Ningún
 * navegador puede garantizar la procedencia de los píxeles.
 *
 * Lo que sí sirve de respaldo lo hace el servidor: calcula el SHA-256 sobre
 * los bytes que recibió, les pone su propia hora y revisa el EXIF, y devuelve
 * señales cuando algo no calza. Ver `server/lib/photo-integrity.js`.
 *
 * Dos caminos, nunca mezclados. En modo demostración todo pasa por
 * `LOFTI_DEMO_SERVICE` y el resguardo lo calcula este archivo, lo que la
 * pantalla declara: `js/api.js` bloquea cualquier llamada a `/api/` y esta
 * página no usa el backend como respaldo de nada. Fuera de demostración no se
 * calcula nada aquí: se envía el archivo y manda lo que diga el servidor.
 */
(function () {
  var SERVICE = window.LOFTI_DEMO_SERVICE;
  var SESSION = window.LOFTI_SESSION;
  var root = document.getElementById('estado-root');
  if (!root || !SESSION) return;

  var FASES = [
    { k: 'entrada', t: 'Entrada', d: 'Cómo se entrega el inmueble al empezar el arriendo.' },
    { k: 'salida', t: 'Salida', d: 'Cómo se devuelve al terminar. Se compara con el de entrada.' }
  ];
  var MAX_BYTES = 5 * 1024 * 1024;
  var MAX_POR_ESPACIO = 10;
  var LADO_MAX = 1600;   // pixeles del lado mayor al reducir en demostracion

  var demo = !!SESSION.isDemo();
  var contrato = null;      // { id, titulo, soyInquilino }
  var estado = null;        // informe por fase, con la forma que devuelve el servidor
  var faseActiva = 'entrada';

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }

  /* Demostración guarda milisegundos; el servidor devuelve ISO 8601. */
  function fecha(v) {
    if (!v) return '';
    var d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-CL') + ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  }
  function pesoKb(b) { return Math.round((b || 0) / 1024) + ' KB'; }

  function fallo(res) {
    return res.json().catch(function () { return {}; }).then(function (b) {
      throw new Error(b.error || 'No se pudo completar la operación.');
    });
  }

  /* ── Datos ─────────────────────────────────────────────────────────── */

  function cargarContrato() {
    var id = parseInt(new URLSearchParams(location.search).get('contrato'), 10);

    if (demo) {
      var mios = SERVICE.myContracts();
      var c = mios.filter(function (x) { return x.id === id; })[0]
        || SERVICE.activeContract()
        || mios.filter(function (x) { return x.status === 'contract_signed'; })[0];
      if (!c) return Promise.resolve(null);
      var yo = SERVICE.me();
      var p = SERVICE.property && SERVICE.property(c.propertyId);
      return Promise.resolve({
        id: c.id,
        titulo: (p && (p.titulo || [p.direccion, p.comuna].filter(Boolean).join(', '))) || c.address || 'el inmueble',
        soyInquilino: c.tenantId === (yo && yo.id)
      });
    }

    return fetch('/api/contracts').then(function (r) {
      return r.ok ? r.json() : fallo(r);
    }).then(function (lista) {
      var c = (lista || []).filter(function (x) { return x.id === id; })[0]
        || (lista || []).filter(function (x) { return x.status === 'active'; })[0]
        || (lista || []).filter(function (x) { return x.status === 'signed'; })[0];
      if (!c) return null;
      /* soyInquilino lo confirma el informe con `youAre`: aquí es provisional. */
      return { id: c.id, titulo: c.address || c.propertyTitle || 'el inmueble', soyInquilino: true };
    });
  }

  function cargarInforme() {
    if (demo) {
      var r = SERVICE.conditionReport(contrato.id);
      if (!r.ok) return Promise.reject(new Error(r.error));
      /* Las imagenes viven en IndexedDB; el dataset solo guarda su id. Se
         resuelven a una URL temporal al pintar, y se revocan al salir. */
      return LOFTI_FOTOS.listar(SESSION.datasetId(), recursoDemo()).then(function (guardadas) {
        var porId = {};
        guardadas.forEach(function (g) { porId[g.id] = g.url; });
        FASES.forEach(function (f) {
          (r[f.k].photos || []).forEach(function (p) {
            if (p.fotoId && porId[p.fotoId]) p.url = porId[p.fotoId];
          });
        });
        return r;
      }).catch(function () { return r; });
    }
    return fetch('/api/contracts/' + encodeURIComponent(contrato.id) + '/condition-photos')
      .then(function (r) { return r.ok ? r.json() : fallo(r); })
      .then(function (rep) {
        if (rep.youAre) contrato.soyInquilino = rep.youAre === 'tenant';
        return rep;
      });
  }

  /* Solo en demostración: sin servidor que lo haga, el resguardo lo calcula
     el navegador. Vale como ensayo, y la pantalla lo dice. */
  function hashDe(buf) {
    if (!window.crypto || !window.crypto.subtle) return Promise.resolve(null);
    return window.crypto.subtle.digest('SHA-256', buf).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    }).catch(function () { return null; });
  }

  /* Reduce el fotograma antes de guardarlo. En demostración, para que quepa
     sin esfuerzo; en el camino real, solo si supera el límite del servidor,
     porque ahí conviene mandar lo que salió de la cámara. No recorta, no
     retoca y no aumenta resolución. */
  function reducir(file, ladoMax) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('No se pudo abrir la fotografía.')); };
      img.onload = function () {
        URL.revokeObjectURL(url);
        var escala = Math.min(1, (ladoMax || LADO_MAX) / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * escala));
        c.height = Math.max(1, Math.round(img.height * escala));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) {
          if (b) resolve(b); else reject(new Error('No se pudo reducir la fotografía.'));
        }, 'image/jpeg', 0.75);
      };
      img.src = url;
    });
  }

  /* En demostración el Blob va a IndexedDB y el dataset guarda solo la
     referencia. Antes iba como data URL dentro de localStorage, que es chico
     y, al llenarse, tragaba el error y daba por guardado lo que se perdia. */
  function guardarEnDemo(blob, espacio) {
    return reducir(blob, LADO_MAX).then(function (chica) {
      return chica.arrayBuffer().then(function (buf) {
        return hashDe(buf).then(function (sha) {
          var id = 'f-' + Date.now() + '-' + Math.round(Math.random() * 1e6);
          return LOFTI_FOTOS.guardar(
            SESSION.datasetId(), recursoDemo(), id, chica,
            { room: espacio, sha256: sha }
          ).then(function () {
            /* El resguardo es de los bytes que se guardan, que son los
               reducidos. La pantalla dice que en demostración es un ensayo. */
            return { name: 'captura.jpg', bytes: chica.size, sha256: sha, fotoId: id };
          });
        });
      });
    });
  }

  function recursoDemo() { return 'contrato-' + contrato.id; }

  function enviarFoto(file, espacio, nota) {
    if (demo) {
      return guardarEnDemo(file, espacio).then(function (item) {
        var res = SERVICE.addConditionPhotos(contrato.id, faseActiva, espacio, nota, [item]);
        if (!res.ok) throw new Error(res.error);
        return res;
      });
    }
    /* Se manda el archivo tal cual: el hash, la hora y el EXIF los saca el
       servidor de los bytes que recibe, no de lo que diga esta página. */
    var fd = new FormData();
    fd.append('photos', file, file.name || 'foto.jpg');
    fd.append('phase', faseActiva);
    fd.append('room', espacio);
    if (nota) fd.append('caption', nota);
    return fetch('/api/contracts/' + encodeURIComponent(contrato.id) + '/condition-photos', {
      method: 'POST', body: fd
    }).then(function (r) { return r.ok ? r.json() : fallo(r); });
  }

  function confirmarFase() {
    if (demo) {
      var res = SERVICE.confirmConditionPhase(contrato.id, faseActiva);
      if (!res.ok) throw new Error(res.error);
      return Promise.resolve(res);
    }
    return fetch('/api/contracts/' + encodeURIComponent(contrato.id)
      + '/condition-photos/' + encodeURIComponent(faseActiva) + '/confirm', { method: 'POST' })
      .then(function (r) { return r.ok ? r.json() : fallo(r); });
  }

  /* ── Pintado ───────────────────────────────────────────────────────── */

  function cabecera() {
    return '<p class="muted">Contrato de <strong>' + esc(contrato.titulo) + '</strong>. '
      + 'Participas como <strong>' + (contrato.soyInquilino ? 'inquilino' : 'propietario') + '</strong>.</p>';
  }

  function aviso() {
    var resguardo = demo
      ? '<p><strong>Qué no comprueba.</strong> El botón abre la cámara en el teléfono, pero no '
        + 'impide subir una fotografía antigua o editada: en el escritorio abre el selector de '
        + 'archivos y en el teléfono la cámara es una sugerencia del navegador. La revisión del '
        + 'origen de cada fotografía la hace el servidor, y en esta demostración no hay servidor: '
        + 'el resguardo lo calcula tu propio navegador y vale como ensayo, no como respaldo. '
        + 'La fotografía también se reduce para que quepa en el navegador.</p>'
      : '<p><strong>Qué no comprueba.</strong> El botón abre la cámara en el teléfono, pero no '
        + 'impide subir una fotografía antigua o editada: en el escritorio abre el selector de '
        + 'archivos y en el teléfono la cámara es una sugerencia del navegador. Por eso el '
        + 'servidor revisa además el origen de cada una y avisa cuando algo no calza, por '
        + 'ejemplo si viene sin datos de cámara o con marcas de un programa de edición. Son '
        + 'señales, no un veredicto: esos datos los escribe la cámara y se pueden editar.</p>';

    return '<div class="estado-aviso">'
      + '<p><strong>Qué queda registrado.</strong> Cada fotografía se guarda con un resguardo '
      + '(un SHA-256 de sus bytes) y la hora en que se recibió. Eso permite demostrar más '
      + 'adelante que una fotografía es la misma que se subió hoy, o que no lo es.</p>'
      + resguardo
      + '<p>Cuando las dos partes confirmen una etapa, queda cerrada y no acepta más fotografías.</p>'
      + '</div>';
  }

  function pestanas() {
    var h = '<div class="estado-tabs" role="tablist">';
    FASES.forEach(function (f) {
      h += '<button type="button" role="tab" class="estado-tab" data-fase="' + f.k + '"'
        + ' aria-selected="' + (f.k === faseActiva ? 'true' : 'false') + '">' + esc(f.t) + '</button>';
    });
    return h + '</div>';
  }

  function tarjetaFoto(p) {
    var extra = '';
    if (p.camera) extra += '<span class="estado-meta">' + esc(p.camera) + '</span>';
    if (p.capturedAt) extra += '<span class="estado-meta">capturada ' + esc(p.capturedAt) + '</span>';
    var senales = (p.signals && p.signals.length)
      ? '<span class="estado-senal">' + esc(p.signals.join(', ')) + '</span>' : '';

    return '<figure class="estado-foto">'
      + '<img src="' + esc(p.src || p.url) + '" alt="' + esc((p.room || '') + (p.caption ? ': ' + p.caption : '')) + '" loading="lazy">'
      + '<figcaption>'
      + '<strong>' + esc(p.room) + '</strong>'
      + (p.caption ? '<span>' + esc(p.caption) + '</span>' : '')
      + '<span class="estado-meta">' + esc(fecha(p.receivedAt)) + ' · ' + esc(pesoKb(p.bytes)) + '</span>'
      + extra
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
        + '<button type="button" class="btn btn-brand" id="estado-tomar">'
        + '<svg class="i" width="18" height="18" aria-hidden="true"><use href="#i-camera"/></svg> Tomar fotografía</button>'
        + '<p class="muted text-xs">Se abre la cámara del aparato. No se puede subir una fotografía guardada.</p>'
        + '</div>';
    }

    h += datos.photos.length
      ? '<div class="estado-grid">' + datos.photos.map(tarjetaFoto).join('') + '</div>'
      : '<p class="muted">Todavía no hay fotografías de esta etapa.</p>';

    var yoConfirme = contrato.soyInquilino ? datos.tenantConfirmedAt : datos.ownerConfirmedAt;
    var otroConfirmo = contrato.soyInquilino ? datos.ownerConfirmedAt : datos.tenantConfirmedAt;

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
    root.innerHTML = cabecera() + aviso() + pestanas() + panel(faseActiva, estado[faseActiva]);
    enlazar();
  }

  function refrescar() {
    return cargarInforme().then(function (rep) { estado = rep; pintar(); });
  }

  function enlazar() {
    Array.prototype.forEach.call(root.querySelectorAll('.estado-tab'), function (b) {
      b.addEventListener('click', function () { faseActiva = b.dataset.fase; pintar(); });
    });

    var tomar = document.getElementById('estado-tomar');
    if (tomar) {
      tomar.addEventListener('click', function () {
        var espacio = ((document.getElementById('estado-espacio') || {}).value || '').trim();
        if (!espacio) { toast('Escribe primero qué espacio vas a fotografiar.'); return; }
        var yaHay = estado[faseActiva].photos.filter(function (p) { return p.room === espacio; }).length;
        if (yaHay >= MAX_POR_ESPACIO) { toast('Ya hay ' + MAX_POR_ESPACIO + ' fotografías de ese espacio.'); return; }
        var nota = (document.getElementById('estado-nota') || {}).value || '';
        abrirCamara(espacio, nota);
      });
    }

    var conf = document.getElementById('estado-confirmar');
    if (conf) {
      conf.addEventListener('click', function () {
        conf.disabled = true;
        Promise.resolve().then(confirmarFase).then(function (res) {
          toast(res.closed ? 'Registro cerrado: confirmaron las dos partes.' : 'Confirmado. Falta la otra parte.');
          return refrescar();
        }).catch(function (e) {
          toast(e.message || 'No se pudo confirmar.');
          var c = document.getElementById('estado-confirmar');
          if (c) c.disabled = false;
        });
      });
    }
  }

  /* ── Diálogo de cámara ──────────────────────────────────────────────
     Estados: explicación, esperando permiso, lista, revisión, guardando y
     error. No se guarda nada en el servidor ni en el navegador hasta que la
     persona confirma, y si descarta no queda copia. */
  function abrirCamara(espacio, nota) {
    var ov = document.createElement('div');
    ov.className = 'modal-ov estado-cam-ov';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', 'Tomar fotografía de ' + espacio);
    ov.innerHTML =
      '<div class="modal estado-cam">'
      + '<h2 class="estado-cam-tit">' + esc(espacio) + '</h2>'
      + '<p class="estado-cam-estado" id="cam-estado" role="status">Preparando la cámara…</p>'
      + '<div class="estado-cam-vista">'
      + '<video id="cam-video" playsinline muted aria-label="Vista de la cámara"></video>'
      + '<img id="cam-previa" alt="Fotografía recién tomada" hidden>'
      + '</div>'
      + '<div class="estado-cam-botones">'
      + '<button type="button" class="btn btn-brand" id="cam-disparar" disabled>Tomar</button>'
      + '<button type="button" class="btn btn-brand" id="cam-usar" hidden>Usar foto</button>'
      + '<button type="button" class="btn btn-ghost" id="cam-repetir" hidden>Repetir</button>'
      + '<button type="button" class="btn btn-ghost" id="cam-cerrar">Cancelar</button>'
      + '</div></div>';
    document.body.appendChild(ov);

    var vid = ov.querySelector('#cam-video');
    var previa = ov.querySelector('#cam-previa');
    var txt = ov.querySelector('#cam-estado');
    var bDisparar = ov.querySelector('#cam-disparar');
    var bUsar = ov.querySelector('#cam-usar');
    var bRepetir = ov.querySelector('#cam-repetir');
    var bCerrar = ov.querySelector('#cam-cerrar');

    var tomada = null;   // { blob, width, height }
    var urlPrevia = null;
    var guardando = false;

    function decir(m) { txt.textContent = m; }

    var cam = window.LOFTI_CAMARA.crear(vid, {
      onEstado: function (e) {
        if (e === 'esperando-permiso') decir('Esperando tu permiso para usar la cámara…');
        else if (e === 'lista') { decir('Encuadra el espacio y toma la fotografía.'); bDisparar.disabled = false; }
        else if (e === 'interrumpida') { decir('La cámara se interrumpió.'); bDisparar.disabled = true; }
      }
    });

    function limpiarPrevia() {
      if (urlPrevia) { URL.revokeObjectURL(urlPrevia); urlPrevia = null; }
      previa.removeAttribute('src');
      previa.hidden = true;
    }

    function cerrar() {
      cam.destruir();
      limpiarPrevia();
      tomada = null;
      if (window._modalTrap) window._modalTrap.close(ov);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      var t = document.getElementById('estado-tomar');
      if (t) t.focus();
    }

    function aRevision(foto) {
      tomada = foto;
      limpiarPrevia();
      urlPrevia = URL.createObjectURL(foto.blob);
      previa.src = urlPrevia;
      previa.hidden = false;
      vid.hidden = true;
      bDisparar.hidden = true;
      bUsar.hidden = false;
      bRepetir.hidden = false;
      decir('Revisa la fotografía. Si no se ve bien, repítela.');
      bUsar.focus();
    }

    function aEncuadre() {
      limpiarPrevia();
      tomada = null;
      vid.hidden = false;
      bDisparar.hidden = false;
      bUsar.hidden = true;
      bRepetir.hidden = true;
      bDisparar.disabled = !cam.estaLista();
      decir(cam.estaLista() ? 'Encuadra el espacio y toma la fotografía.' : 'Preparando la cámara…');
      bDisparar.focus();
    }

    bDisparar.addEventListener('click', function () {
      bDisparar.disabled = true;
      cam.capturar().then(aRevision).catch(function (e) {
        decir(window.LOFTI_CAMARA.motivo(e));
        bDisparar.disabled = !cam.estaLista();
      });
    });

    bRepetir.addEventListener('click', aEncuadre);
    bCerrar.addEventListener('click', function () { if (!guardando) cerrar(); });

    bUsar.addEventListener('click', function () {
      /* Dos toques seguidos no deben guardar dos veces. */
      if (guardando || !tomada) return;
      guardando = true;
      bUsar.disabled = true;
      bRepetir.disabled = true;
      decir('Guardando…');
      /* La cámara se apaga al pasar a guardar: no hace falta seguir
         encendida y gasta batería. */
      cam.cerrar();

      enviarFoto(tomada.blob, espacio, nota)
        .then(function () { cerrar(); toast('Fotografía registrada.'); return refrescar(); })
        .catch(function (e) {
          guardando = false;
          bUsar.disabled = false;
          bRepetir.disabled = false;
          decir(e.message || 'No pudimos guardar la fotografía.');
        });
    });

    if (window._modalTrap) window._modalTrap.open(ov, bCerrar);

    cam.abrir().catch(function (e) {
      decir(window.LOFTI_CAMARA.motivo(e));
      bDisparar.hidden = true;
    });
  }

  function arrancar() {
    if (demo && !SERVICE) return;
    cargarContrato().then(function (c) {
      if (!c) {
        root.innerHTML = '<p class="muted">No hay un contrato al que asociar el estado del inmueble. '
          + 'El registro de entrada se hace una vez firmado el contrato.</p>';
        return;
      }
      contrato = c;
      return refrescar();
    }).catch(function (e) {
      root.innerHTML = '<p class="muted">' + esc(e.message || 'No se pudo cargar el estado del inmueble.') + '</p>';
    });
  }

  arrancar();
})();
