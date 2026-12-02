(function() {
  var form = document.getElementById('pub-form');
  var preview = document.getElementById('pub-preview');
  if (!form || !preview) return;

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

  var requiredFields = [
    { id: 'pub-title', msg: 'Título es obligatorio' },
    { id: 'pub-type', msg: 'Selecciona tipo de propiedad' },
    { id: 'pub-comuna', msg: 'Selecciona una comuna' },
    { id: 'pub-address', msg: 'Dirección es obligatoria' },
    { id: 'pub-price', msg: 'Precio es obligatorio' }
  ];

  requiredFields.forEach(function(f) {
    var el = document.getElementById(f.id);
    if (el) {
      el.addEventListener('blur', function() {
        var val = el.value.trim();
        if (!val) showFieldError(el, f.msg);
        else clearFieldError(el);
      });
    }
  });

  form.addEventListener('submit', function(e) {
    e.preventDefault();
    var title = document.getElementById('pub-title').value.trim();
    var type = document.getElementById('pub-type').value;
    var comuna = document.getElementById('pub-comuna').value;
    var address = document.getElementById('pub-address').value.trim();
    var rooms = document.getElementById('pub-rooms').value;
    var baths = document.getElementById('pub-baths').value;
    var size = document.getElementById('pub-size').value;
    var price = document.getElementById('pub-price').value;
    var desc = document.getElementById('pub-desc').value.trim();

    requiredFields.forEach(function(f) { var el = document.getElementById(f.id); if (el) clearFieldError(el); });
    var first = null;
    var valid = true;
    requiredFields.forEach(function(f) {
      var el = document.getElementById(f.id);
      if (el && !el.value.trim()) {
        showFieldError(el, f.msg);
        first = first || el;
        valid = false;
      }
    });
    if (!valid) {
      first.focus();
      return;
    }

    var fmt = parseInt(price, 10).toLocaleString('es-CL');
    document.getElementById('pub-preview-price').textContent = '$' + fmt + '/mes';
    document.getElementById('pub-preview-addr').textContent = type + ' en ' + comuna + ' — ' + address;

    var features = [];
    features.push(rooms + ' dorm.');
    features.push(baths + ' bano' + (baths !== '1' ? 's' : ''));
    if (size) features.push(size + ' m²');
    document.getElementById('pub-preview-features').textContent = features.join('  ·  ');
    document.getElementById('pub-preview-desc').textContent = desc || title;

    var actionsId = 'pub-preview-actions';
    if (!document.getElementById(actionsId)) {
      var actions = document.createElement('div');
      actions.id = actionsId;
      actions.className = 'pub-preview-actions';
      actions.innerHTML = '<button type="button" class="btn btn-brand btn-sm" id="pub-submit-demo">Publicar aviso (demo)</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" id="pub-edit-back">Editar datos</button>'
        + '<a href="subir-fotos.html" class="btn btn-ghost btn-sm">Subir fotos</a>';
      preview.querySelector('.pub-preview-body').appendChild(actions);

      document.getElementById('pub-submit-demo').addEventListener('click', function() {
        preview.innerHTML = '<div class="pub-success">'
          + '<svg width="48" height="48" viewBox="0 0 256 256"><use href="#i-ok"/></svg>'
          + '<h2 class="h3">Aviso enviado a revision</h2>'
          + '<p class="muted">El equipo Lofti revisara tu propiedad antes de publicarla. Te notificaremos cuando este lista.</p>'
          + '<a href="dashboard.html" class="btn btn-brand">Ir al panel</a>'
          + '</div>';
      });

      document.getElementById('pub-edit-back').addEventListener('click', function() {
        preview.hidden = true;
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    preview.hidden = false;
    preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
