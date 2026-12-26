/**
 * Entrar al backend de verdad, solo en la máquina de quien desarrolla.
 *
 * Tercer módulo del mismo reparto que `publicar-real.js` y `perfil-real.js`:
 * la página de la demostración no se toca, y esto la sustituye cuando la
 * sesión está en modo real —clave LOCAL, y solo si el host es local—.
 *
 * Existe porque faltaba el primer paso. El cotejo del Conservador, el RUT de
 * la cuenta y la publicación real cuelgan todos de `/api/auth/me`, y hasta
 * ahora no había forma de iniciar sesión desde el navegador: la única puerta
 * al backend era un script. Quien quiera comprobar a mano que el cotejo
 * funciona tiene que poder entrar como entra cualquiera.
 *
 * No es la puerta de la demostración ni la sustituye. `js/gate.js` elige qué
 * experiencia se ve; esto autentica contra el servidor, que es lo único que
 * de verdad da acceso.
 */
(function () {
  'use strict';

  var SESSION = window.LOFTI_SESSION;
  if (!SESSION || typeof SESSION.isReal !== 'function' || !SESSION.isReal()) return;

  var main = document.getElementById('main');
  if (!main) return;

  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; }
  function toast(m) { if (typeof loftiToast === 'function') loftiToast(m, 4000); }
  function $(id) { return document.getElementById(id); }

  /* El asistente de la demostración entero: aquí no se simula ningún
     registro, se habla con el servidor. */
  main.innerHTML =
    '<div class="shell" style="max-width:520px">'
    + '<p class="pub-aviso">Modo real. Esto entra al backend de tu máquina, no a la demostración.</p>'
    + '<div class="card" style="padding:24px">'
    + '<h1 style="margin-top:0">Entrar</h1>'
    + '<p class="muted" id="er-modo-texto">Con la cuenta que ya tienes en este servidor.</p>'
    + '<form id="er-form" novalidate>'
    + '<div class="prf-input-group"><label for="er-nombre" id="er-nombre-label">Nombre completo</label>'
    + '<input id="er-nombre" type="text" autocomplete="name" hidden></div>'
    + '<div class="prf-input-group"><label for="er-email">Correo electrónico</label>'
    + '<input id="er-email" type="email" autocomplete="email" required></div>'
    + '<div class="prf-input-group"><label for="er-clave">Contraseña</label>'
    + '<input id="er-clave" type="password" autocomplete="current-password" required></div>'
    + '<div class="prf-input-group" id="er-invitacion-campo" hidden>'
    + '<label for="er-invitacion">Código de invitación</label>'
    + '<input id="er-invitacion" type="text" autocomplete="off" maxlength="80">'
    + '<p class="muted" style="margin:4px 0 0">Solo si el sitio lo pide. En tu máquina se deja vacío.</p></div>'
    + '<div class="prf-input-group" id="er-rol-campo" hidden><label for="er-rol">Entras como</label>'
    + '<select id="er-rol"><option value="propietario">Propietario</option>'
    + '<option value="inquilino">Inquilino</option></select></div>'
    + '<button class="btn btn-brand" type="submit" id="er-enviar" style="width:100%;min-height:44px">Entrar</button>'
    + '</form>'
    + '<p id="er-aviso" class="rl-veredicto" hidden></p>'
    + '<p class="muted" style="margin-bottom:0">'
    + '<a href="#" id="er-cambiar">¿No tienes cuenta aquí? Crear una</a></p>'
    + '</div></div>';

  var creando = false;

  function pintarModo() {
    $('er-nombre').hidden = !creando;
    $('er-nombre-label').hidden = !creando;
    $('er-nombre').required = creando;
    $('er-rol-campo').hidden = !creando;
    $('er-invitacion-campo').hidden = !creando;
    $('er-clave').autocomplete = creando ? 'new-password' : 'current-password';
    $('er-enviar').textContent = creando ? 'Crear cuenta' : 'Entrar';
    $('er-modo-texto').textContent = creando
      ? 'Se crea en la base de datos de tu máquina. La contraseña la eliges tú y no sale de aquí.'
      : 'Con la cuenta que ya tienes en este servidor.';
    $('er-cambiar').textContent = creando
      ? '¿Ya tienes cuenta? Entrar'
      : '¿No tienes cuenta aquí? Crear una';
  }
  pintarModo();

  $('er-cambiar').addEventListener('click', function (e) {
    e.preventDefault();
    creando = !creando;
    $('er-aviso').hidden = true;
    pintarModo();
  });

  function decir(texto, clase) {
    var el = $('er-aviso');
    el.className = 'rl-veredicto ' + clase;
    el.textContent = texto;
    el.hidden = false;
  }

  $('er-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var email = $('er-email').value.trim();
    var clave = $('er-clave').value;
    if (!email || !clave) { decir('Falta el correo o la contraseña.', 'rl-veredicto--malo'); return; }

    var ruta = creando ? '/api/auth/register' : '/api/auth/login';
    var cuerpo = creando
      ? { name: $('er-nombre').value.trim(), email: email, password: clave, role: $('er-rol').value,
          invitacion: $('er-invitacion').value.trim() }
      : { email: email, password: clave };

    $('er-enviar').disabled = true;
    decir(creando ? 'Creando la cuenta…' : 'Entrando…', 'rl-veredicto--espera');

    fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      credentials: 'same-origin'
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        $('er-enviar').disabled = false;
        if (!res.ok) {
          decir((res.d && res.d.error) || 'No se pudo entrar.', 'rl-veredicto--malo');
          return;
        }
        decir('Dentro. Llevándote al perfil…', 'rl-veredicto--bueno');
        toast('Sesión iniciada en el backend real');
        /* Al perfil y no a publicar: el cotejo necesita el RUT de la cuenta,
           y ahí es donde se escribe. */
        setTimeout(function () { window.location.href = 'perfil.html'; }, 600);
      })
      .catch(function () {
        $('er-enviar').disabled = false;
        decir('No hubo respuesta del servidor. ¿Está corriendo en este puerto?', 'rl-veredicto--malo');
      });
  });
})();
