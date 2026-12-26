/**
 * El perfil contra el backend de verdad, solo en la máquina de quien
 * desarrolla.
 *
 * Mismo reparto que en publicar: `js/perfil.js` es el perfil de la
 * demostración y no se toca; este se activa cuando la sesión está en modo
 * real —clave LOCAL, y solo si el host es local— y pinta los datos que
 * devuelve `/api/auth/me`.
 *
 * Existe por el RUT. El cotejo del Conservador compara el documento con lo
 * que la cuenta ya dice, así que el RUT tiene que poder escribirse antes de
 * que haya documento alguno, y este es el sitio donde se escribe. En la
 * demostración la fila sigue diciendo «No aplica», que es la verdad: allí no
 * hay cuenta donde guardarlo.
 *
 * Se escribe una vez. Después queda a la vista y bloqueado, porque un RUT
 * que se puede reescribir en cualquier momento no prueba nada contra un
 * documento que se sube después.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  if (!SESSION || typeof SESSION.isReal !== 'function' || !SESSION.isReal()) return;

  var destino = document.getElementById('prf-fields-personal');
  if (!destino) return;

  /* El botón «Editar» es del perfil de demostración y aquí no edita nada:
     el nombre y el correo no se cambian desde esta pantalla. */
  var editar = document.getElementById('prf-edit-personal');
  if (editar) editar.remove();

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 3500); }

  /* El servidor guarda «12345678-5». Los puntos son cosa de la pantalla. */
  function conPuntos(rut) {
    var m = /^(\d+)-([\dkK])$/.exec(String(rut || ''));
    if (!m) return rut || '';
    return m[1].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + m[2].toUpperCase();
  }

  function fila(etiqueta, valor, icono) {
    return '<div class="prf-field">'
      + (icono ? '<div class="prf-field-icon"><svg class="i" width="18" height="18" aria-hidden="true"><use href="#' + icono + '"/></svg></div>' : '')
      + '<div class="prf-field-body">'
      + '<span class="prf-field-label">' + esc(etiqueta) + '</span>'
      + '<span class="prf-field-value">' + esc(valor) + '</span>'
      + '</div></div>';
  }

  function fecha(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '—' : d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function pinta(cuenta) {
    var html = fila('Nombre completo', cuenta.name, 'i-user')
      + fila('Correo electrónico', cuenta.email, 'i-mail')
      + fila('Rol', cuenta.role === 'dueño' ? 'Propietario' : 'Inquilino');

    if (cuenta.rut) {
      html += fila('RUT', conPuntos(cuenta.rut), 'i-id')
        + '<p class="prf-nota muted">El RUT se registra una sola vez. Para corregirlo, escribe a soporte.</p>';
    } else {
      html += '<div class="prf-field"><div class="prf-field-icon">'
        + '<svg class="i" width="18" height="18" aria-hidden="true"><use href="#i-id"/></svg></div>'
        + '<div class="prf-field-body" style="width:100%">'
        + '<label class="prf-field-label" for="pr-rut">RUT</label>'
        + '<input type="text" id="pr-rut" class="prf-input" placeholder="12.345.678-9" autocomplete="off" maxlength="20">'
        + '<p class="prf-nota muted">Hace falta para acreditar que una propiedad es tuya. '
        + 'Se registra una sola vez: después solo soporte puede cambiarlo.</p>'
        + '<button type="button" class="btn btn-brand btn-sm" id="pr-guardar-rut">Registrar RUT</button>'
        + '<div id="pr-rut-aviso" class="rl-veredicto" role="status" aria-live="polite" hidden></div>'
        + '</div></div>';
    }

    html += fila('Miembro desde', fecha(cuenta.createdAt));
    destino.innerHTML = html;

    /* La cabecera la escribe `perfil.js`, que aquí no corre: sin esto se
       queda con «Mi perfil» y el círculo del avatar vacío. */
    var titulo = document.getElementById('prf-name');
    if (titulo) titulo.textContent = cuenta.name || 'Mi perfil';
    var rol = document.getElementById('prf-role');
    if (rol) rol.textContent = cuenta.role === 'dueño' ? 'Propietario' : 'Inquilino';
    var avatar = document.getElementById('prf-avatar');
    if (avatar) {
      avatar.textContent = String(cuenta.name || '?').trim().split(/\s+/)
        .slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join('');
    }

    var boton = document.getElementById('pr-guardar-rut');
    if (boton) boton.addEventListener('click', guardar);
  }

  function aviso(clase, texto) {
    var el = document.getElementById('pr-rut-aviso');
    if (!el) return;
    el.hidden = false;
    el.className = 'rl-veredicto rl-veredicto--' + clase;
    el.innerHTML = '<strong>' + esc(texto) + '</strong>';
  }

  function guardar() {
    var campo = document.getElementById('pr-rut');
    var valor = campo ? campo.value.trim() : '';
    if (!valor) return aviso('malo', 'Escribe tu RUT');

    aviso('espera', 'Guardando…');
    fetch('/api/auth/rut', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rut: valor })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        /* El dígito verificador lo comprueba el servidor, no esta pantalla:
           la validación que manda es la suya. */
        if (!res.ok) return aviso('malo', (res.j && res.j.error) || 'No se pudo guardar');
        toast('RUT registrado');
        cargar();
      })
      .catch(function (e) { aviso('malo', e.message || 'Fallo de red'); });
  }

  function cargar() {
    destino.innerHTML = '<p class="muted">Cargando tu cuenta…</p>';
    fetch('/api/auth/me')
      .then(function (r) {
        if (r.status === 401) throw new Error('Inicia sesión en el backend local para ver tu perfil');
        return r.json();
      })
      .then(pinta)
      .catch(function (e) {
        destino.innerHTML = '<p class="muted">' + esc(e.message || 'No se pudo cargar la cuenta') + '</p>';
      });
  }

  cargar();
})();
