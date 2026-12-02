(function() {
  var track = window._loftiTrack || function() {};
  var API_AUTH = ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? (window.location.port === '3000' ? '' : 'http://localhost:3000')
    : '') + '/api/auth';
  var authBox = document.getElementById('auth-buttons'), done = document.getElementById('done');
  if (!authBox) return;
  Array.prototype.slice.call(authBox.querySelectorAll('.auth-btn')).forEach(function(btn) {
    if (btn.dataset.provider && btn.dataset.provider !== 'email') {
      btn.style.opacity = '0.55';
      btn.style.cursor = 'default';
      var soon = document.createElement('span');
      soon.className = 'soon';
      soon.style.cssText = 'margin-left:8px;font-size:11px';
      soon.textContent = 'Próximamente';
      btn.appendChild(soon);
    }
  });

  function safeReturnUrl() {
    var params = new URLSearchParams(window.location.search);
    var url = params.get('return') || '';
    if (!url) { try { url = sessionStorage.getItem('lofti-return') || ''; } catch(e) {} }
    if (!url) return 'dashboard.html';
    if (url.indexOf('//') !== -1 || url.indexOf(':') !== -1) return 'dashboard.html';
    if (url.charAt(0) === '/') url = url.substring(1);
    if (!url || url === 'registro.html' || url === 'puerta.html' || url === 'puerta') return 'dashboard.html';
    return url;
  }
  var roles = Array.prototype.slice.call(document.querySelectorAll('.role-select [role="radio"]'));
  var roleLabel = { arrendatario: 'alguien que busca dónde vivir', 'dueño': 'alguien que quiere arrendar su propiedad' };
  var providerLabel = { google: 'Google', apple: 'Apple', email: 'correo electrónico' };

  var emailForm = document.createElement('div');
  emailForm.className = 'auth-email-form';
  emailForm.hidden = true;
  emailForm.innerHTML = '<label class="vh" for="auth-name">Nombre</label>'
    + '<input type="text" id="auth-name" placeholder="Tu nombre" autocomplete="name">'
    + '<label class="vh" for="auth-email">Correo electrónico</label>'
    + '<input type="email" id="auth-email" placeholder="tu@correo.cl" autocomplete="email">'
    + '<label class="vh" for="auth-pass">Contraseña</label>'
    + '<input type="password" id="auth-pass" placeholder="Contraseña (mín. 8 caracteres)" autocomplete="new-password" minlength="8">'
    + '<button type="button" class="btn btn-brand" id="auth-submit">Crear cuenta</button>'
    + '<button type="button" class="auth-toggle" id="auth-toggle">¿Ya tienes cuenta? Ingresar</button>'
    + '<p class="auth-err" id="auth-err" role="alert" hidden></p>';
  authBox.parentNode.insertBefore(emailForm, done);

  var isLogin = window.location.hash === '#ingresar';
  var toggleBtn = emailForm.querySelector('#auth-toggle');
  var submitBtn = emailForm.querySelector('#auth-submit');
  var nameInput = emailForm.querySelector('#auth-name');

  function syncLoginUI() {
    submitBtn.textContent = isLogin ? 'Ingresar' : 'Crear cuenta';
    toggleBtn.textContent = isLogin ? '¿No tienes cuenta? Crear una' : '¿Ya tienes cuenta? Ingresar';
    nameInput.hidden = isLogin;
    nameInput.previousElementSibling.hidden = isLogin;
    emailForm.querySelector('#auth-err').hidden = true;
  }

  if (isLogin) { authBox.hidden = true; emailForm.hidden = false; syncLoginUI(); }

  toggleBtn.addEventListener('click', function() {
    isLogin = !isLogin;
    syncLoginUI();
  });

  submitBtn.addEventListener('click', async function() {
    var email = emailForm.querySelector('#auth-email').value.trim();
    var pass = emailForm.querySelector('#auth-pass').value;
    var name = nameInput.value.trim();
    var errEl = emailForm.querySelector('#auth-err');
    var role = (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0] || {}).dataset && (roles.find(function(b) { return b.getAttribute('aria-checked') === 'true'; }) || roles[0]).dataset.value || 'arrendatario';

    if (!email || !pass || (!isLogin && !name)) {
      errEl.textContent = 'Completa todos los campos'; errEl.hidden = false; return;
    }

    submitBtn.disabled = true; submitBtn.textContent = isLogin ? 'Ingresando...' : 'Creando cuenta...';
    try {
      var endpoint = isLogin ? '/login' : '/register';
      var body = isLogin ? { email: email, password: pass } : { email: email, password: pass, name: name, role: role };
      var r = await fetch(API_AUTH + endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(body)
      });
      var data = await r.json();
      if (!r.ok) { errEl.textContent = data.error || 'Error'; errEl.hidden = false; return; }
      track('signup', { role: data.role, provider: 'email' });
      var frontRole = data.role === 'arrendatario' ? 'inquilino' : (data.role === 'dueño' ? 'propietario' : data.role);
      try { localStorage.setItem('lofti-role', frontRole); } catch(e) {}
      try { sessionStorage.removeItem('lofti-return'); } catch(e) {}
      if (typeof loftiToast === 'function') loftiToast('¡Bienvenido, ' + data.name + '!', 3000);
      window.location.href = safeReturnUrl();
    } catch (e) {
      errEl.textContent = 'No se pudo conectar al servidor. ¿Está corriendo en localhost:3000?'; errEl.hidden = false;
    } finally {
      submitBtn.disabled = false; submitBtn.textContent = isLogin ? 'Ingresar' : 'Crear cuenta';
    }
  });

  authBox.addEventListener('click', function(e) {
    var btn = e.target.closest('.auth-btn');
    if (!btn) return;
    var provider = btn.dataset.provider;
    if (provider === 'email') {
      authBox.hidden = true; emailForm.hidden = false;
      emailForm.querySelector('#auth-email').focus();
      return;
    }
    if (typeof loftiToast === 'function') {
      loftiToast('Inicio con ' + (providerLabel[provider] || provider) + ' disponible próximamente.', 4000);
    }
  });
})();
