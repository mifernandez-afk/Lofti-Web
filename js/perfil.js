(function() {
  /* En modo real manda js/perfil-real.js, que pinta la cuenta de verdad
     contra /api/auth/me. Este es el perfil de la demostración y se aparta
     antes de dibujar nada, o sobrescribiría lo que el otro acaba de poner. */
  var S = window.LOFTI_SESSION;
  if (S && typeof S.isReal === 'function' && S.isReal()) return;

  var role; try { role = localStorage.getItem('lofti-role'); } catch(e) {} role = role || 'inquilino';
  var isOwner = role === 'propietario' || role === 'dueño';

  var DEMO_USER = isOwner
    /* Nombre y RUT reales de la dueña del proyecto, por decisión suya: quería
       verse a sí misma en la demostración y no a una propietaria inventada.
       Es la excepción a que los datos demo sean ficticios, y alcanza solo a
       esos dos campos: el correo y el teléfono siguen siendo de mentira. */
    ? { name: 'María Ignacia Fernández', initials: 'MI', email: 'maria.ignacia@email.cl', phone: '+56 9 8765 4321', rut: '20.283.993-2', role: 'Propietaria', joined: '2026-06-15' }
    : { name: 'Martín Soto', initials: 'MS', email: 'martin.soto@email.cl', phone: '+56 9 1234 5678', rut: 'No aplica (demostración)', role: 'Inquilino', joined: '2026-08-25' };

  function icon(id, size) {
    return '<svg class="i" width="' + (size || 18) + '" height="' + (size || 18) + '" aria-hidden="true"><use href="#' + id + '"/></svg>';
  }

  function fieldRow(label, value, iconId) {
    return '<div class="prf-field">'
      + (iconId ? '<div class="prf-field-icon">' + icon(iconId) + '</div>' : '')
      + '<div class="prf-field-body">'
      + '<span class="prf-field-label">' + label + '</span>'
      + '<span class="prf-field-value">' + value + '</span>'
      + '</div></div>';
  }

  function toggleRow(label, desc, checked, id) {
    return '<div class="prf-toggle-row">'
      + '<div class="prf-toggle-info">'
      + '<strong>' + label + '</strong>'
      + '<span class="muted">' + desc + '</span>'
      + '</div>'
      + '<label class="prf-switch">'
      + '<input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '>'
      + '<span class="prf-slider"></span>'
      + '</label></div>';
  }

  function formatDate(str) {
    if (!str) return '—';
    var parts = str.split('-');
    var months = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
    return parseInt(parts[2], 10) + ' ' + months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
  }

  function showFieldError(input, msg) {
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (!span) {
      span = document.createElement('span');
      span.id = id;
      span.className = 'field-error';
      span.setAttribute('role', 'alert');
      input.parentNode.insertBefore(span, input.nextSibling);
    }
    span.textContent = msg;
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', id);
    input.classList.add('prf-input--error');
  }

  function clearFieldError(input) {
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (span) span.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    input.classList.remove('prf-input--error');
  }

  function validateOnBlur(input, check) {
    input.addEventListener('blur', function() {
      var msg = check(input.value.trim());
      if (msg) showFieldError(input, msg);
      else clearFieldError(input);
    });
  }

  function renderHeader() {
    var av = document.getElementById('prf-avatar');
    var nameEl = document.getElementById('prf-name');
    var roleEl = document.getElementById('prf-role-label');
    if (av) av.textContent = DEMO_USER.initials;
    if (nameEl) nameEl.textContent = DEMO_USER.name;
    if (roleEl) {
      roleEl.textContent = DEMO_USER.role;
    }
  }

  function renderPersonal() {
    var el = document.getElementById('prf-fields-personal');
    if (!el) return;
    el.innerHTML = fieldRow('Nombre completo', DEMO_USER.name, 'i-user')
      + fieldRow('RUT', DEMO_USER.rut, 'i-id')
      + fieldRow('Rol', DEMO_USER.role)
      + fieldRow('Miembro desde', formatDate(DEMO_USER.joined));
  }

  function renderContact() {
    var el = document.getElementById('prf-fields-contact');
    if (!el) return;
    el.innerHTML = fieldRow('Correo electrónico', DEMO_USER.email, 'i-mail')
      + fieldRow('Teléfono', DEMO_USER.phone, 'i-phone');
  }

  function renderPrefs() {
    var el = document.getElementById('prf-fields-prefs');
    if (!el) return;
    el.innerHTML = toggleRow('Notificaciones por correo', 'Recibir avisos de pagos y contrato', true, 'prf-notif-email')
      + toggleRow('Notificaciones push', 'Alertas en tu dispositivo', false, 'prf-notif-push')
      + toggleRow('Resumen mensual', 'Recibir resumen de actividad cada mes', true, 'prf-summary');
  }

  function renderSecurity() {
    var el = document.getElementById('prf-fields-security');
    if (!el) return;
    el.innerHTML = '<div class="prf-field">'
      + '<div class="prf-field-body">'
      + '<span class="prf-field-label">Contraseña</span>'
      + '<span class="prf-field-value">••••••••</span>'
      + '</div>'
      + '<button type="button" class="btn btn-ghost btn-sm" id="prf-change-pw">Cambiar</button>'
      + '</div>'
      + '<div class="prf-field">'
      + '<div class="prf-field-body">'
      + '<span class="prf-field-label">Verificación en dos pasos</span>'
      + '<span class="prf-field-value muted">No configurado</span>'
      + '</div>'
      + '<button type="button" class="btn btn-ghost btn-sm" id="prf-2fa">Activar</button>'
      + '</div>';

    document.getElementById('prf-change-pw').addEventListener('click', function() {
      loftiToast('Cambio de contraseña pendiente de integración.');
    });
    document.getElementById('prf-2fa').addEventListener('click', function() {
      loftiToast('Verificación en dos pasos pendiente de integración.');
    });
  }

  function renderDanger() {
    var el = document.getElementById('prf-fields-danger');
    if (!el) return;
    /* La advertencia cubría los dos botones, y descargar los datos no es
       destructivo: una frase así disuade de ejercer un derecho ARCO. */
    el.innerHTML = '<p class="muted" style="margin:0 0 12px">Descargar tus datos no cambia nada en tu cuenta. Eliminarla es permanente y no se puede deshacer.</p>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap">'
      + '<button type="button" class="btn btn-ghost btn-sm" id="prf-download-data">Descargar mis datos</button>'
      + '<button type="button" class="btn btn-sm" id="prf-delete-account" style="color:var(--danger);border-color:var(--danger)">Eliminar cuenta</button>'
      + '</div>';

    document.getElementById('prf-download-data').addEventListener('click', function() {
      loftiToast('Descarga de datos pendiente de integración.');
    });
    document.getElementById('prf-delete-account').addEventListener('click', function() {
      /* Era el confirm() del sistema: sin estilo, sin poder decir qué pasa con
         un contrato vigente, y con el botón de aceptar enfocado. */
      window.LOFTI_DIALOG.confirmar({
        titulo: '¿Eliminar tu cuenta?',
        texto: 'Se pierde el acceso a tus contratos, pagos y mensajes. '
          + 'Un contrato de arriendo vigente no se termina por cerrar la cuenta. '
          + 'Esta acción no se puede deshacer.',
        confirmar: 'Eliminar cuenta',
        volver: 'Conservar mi cuenta'
      }).then(function (sí) {
        if (sí) loftiToast('Eliminación de cuenta pendiente de integración.');
      });
    });
  }

  function setupEditing() {
    var editPersonal = document.getElementById('prf-edit-personal');
    var editContact = document.getElementById('prf-edit-contact');

    if (editPersonal) {
      editPersonal.addEventListener('click', function() {
        var el = document.getElementById('prf-fields-personal');
        if (!el) return;
        el.innerHTML = '<form class="prf-edit-form" id="form-personal">'
          + '<div class="prf-input-group"><label for="inp-name">Nombre completo</label><input type="text" id="inp-name" value="' + DEMO_USER.name + '" class="prf-input" required></div>'
          + '<div class="prf-input-group"><label for="inp-rut">RUT</label><input type="text" id="inp-rut" value="' + DEMO_USER.rut + '" class="prf-input" disabled></div>'
          + '<div style="display:flex;gap:8px;margin-top:8px">'
          + '<button type="submit" class="btn btn-brand btn-sm">Guardar</button>'
          + '<button type="button" class="btn btn-ghost btn-sm" id="cancel-personal">Cancelar</button>'
          + '</div></form>';
        document.getElementById('cancel-personal').addEventListener('click', function() { renderPersonal(); });
        validateOnBlur(document.getElementById('inp-name'), function(v) { return !v ? 'Nombre es obligatorio' : ''; });
        document.getElementById('form-personal').addEventListener('submit', function(e) {
          e.preventDefault();
          var nameInput = document.getElementById('inp-name');
          var name = nameInput.value.trim();
          clearFieldError(nameInput);
          if (!name) {
            showFieldError(nameInput, 'Nombre es obligatorio');
            nameInput.focus();
            return;
          }
          DEMO_USER.name = name;
          DEMO_USER.initials = DEMO_USER.name.split(' ').map(function(w){return w[0];}).join('').slice(0,2).toUpperCase();
          renderHeader();
          renderPersonal();
          loftiToast('Datos personales guardados.');
        });
      });
    }

    if (editContact) {
      editContact.addEventListener('click', function() {
        var el = document.getElementById('prf-fields-contact');
        if (!el) return;
        el.innerHTML = '<form class="prf-edit-form" id="form-contact">'
          + '<div class="prf-input-group"><label for="inp-email">Correo electrónico</label><input type="email" id="inp-email" value="' + DEMO_USER.email + '" class="prf-input" required></div>'
          + '<div class="prf-input-group"><label for="inp-phone">Teléfono</label><input type="tel" id="inp-phone" value="' + DEMO_USER.phone + '" class="prf-input" required></div>'
          + '<div style="display:flex;gap:8px;margin-top:8px">'
          + '<button type="submit" class="btn btn-brand btn-sm">Guardar</button>'
          + '<button type="button" class="btn btn-ghost btn-sm" id="cancel-contact">Cancelar</button>'
          + '</div></form>';
        document.getElementById('cancel-contact').addEventListener('click', function() { renderContact(); });
        var eInp = document.getElementById('inp-email');
        var pInp = document.getElementById('inp-phone');
        validateOnBlur(eInp, function(v) { return !v ? 'Correo es obligatorio' : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'Correo inválido' : ''; });
        validateOnBlur(pInp, function(v) { return !v ? 'Teléfono es obligatorio' : v.replace(/\D/g,'').length < 9 ? 'Mínimo 9 dígitos' : ''; });
        document.getElementById('form-contact').addEventListener('submit', function(e) {
          e.preventDefault();
          var emailInput = document.getElementById('inp-email');
          var phoneInput = document.getElementById('inp-phone');
          var email = emailInput.value.trim();
          var phone = phoneInput.value.trim();
          clearFieldError(emailInput);
          clearFieldError(phoneInput);
          var valid = true;
          var first = null;
          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            showFieldError(emailInput, !email ? 'Correo es obligatorio' : 'Correo inválido');
            first = first || emailInput;
            valid = false;
          }
          if (!phone || phone.replace(/\D/g,'').length < 9) {
            showFieldError(phoneInput, !phone ? 'Teléfono es obligatorio' : 'Mínimo 9 dígitos');
            first = first || phoneInput;
            valid = false;
          }
          if (!valid) {
            first.focus();
            return;
          }
          DEMO_USER.email = email;
          DEMO_USER.phone = phone;
          renderContact();
          loftiToast('Datos de contacto guardados.');
        });
      });
    }

    var avatarBtn = document.getElementById('prf-avatar-btn');
    if (avatarBtn) {
      avatarBtn.addEventListener('click', function() {
        loftiToast('Subir foto pendiente de integración.');
      });
    }
  }

  renderHeader();
  renderPersonal();
  renderContact();
  renderPrefs();
  renderSecurity();
  renderDanger();
  setupEditing();
})();
