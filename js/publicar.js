(function() {
  var form = document.getElementById('pub-form');
  var preview = document.getElementById('pub-preview');
  if (!form || !preview) return;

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

    var missing = [];
    if (!title) missing.push(document.getElementById('pub-title'));
    if (!type) missing.push(document.getElementById('pub-type'));
    if (!comuna) missing.push(document.getElementById('pub-comuna'));
    if (!address) missing.push(document.getElementById('pub-address'));
    if (!price) missing.push(document.getElementById('pub-price'));
    form.querySelectorAll('.prf-input--error').forEach(function(el) { el.classList.remove('prf-input--error'); });
    if (missing.length) {
      missing.forEach(function(el) { if (el) el.classList.add('prf-input--error'); });
      loftiToast('Completa los campos obligatorios.');
      if (missing[0]) missing[0].focus();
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
      actions.style.cssText = 'margin-top:16px;display:flex;gap:8px;flex-wrap:wrap';
      actions.innerHTML = '<button type="button" class="btn btn-brand btn-sm" id="pub-submit-demo">Publicar aviso (demo)</button>'
        + '<button type="button" class="btn btn-ghost btn-sm" id="pub-edit-back">Editar datos</button>'
        + '<a href="subir-fotos.html" class="btn btn-ghost btn-sm">Subir fotos</a>';
      preview.querySelector('.pub-preview-body').appendChild(actions);

      document.getElementById('pub-submit-demo').addEventListener('click', function() {
        preview.innerHTML = '<div style="text-align:center;padding:40px 0">'
          + '<svg width="48" height="48" viewBox="0 0 256 256" style="color:var(--success)"><use href="#i-ok"/></svg>'
          + '<h2 class="h3" style="margin:12px 0 8px">Aviso enviado a revision</h2>'
          + '<p class="muted">El equipo Lofti revisara tu propiedad antes de publicarla. Te notificaremos cuando este lista.</p>'
          + '<a href="dashboard.html" class="btn btn-brand" style="margin-top:16px">Ir al panel</a>'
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
