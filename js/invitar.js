(function() {
  var esc = window._esc || function(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  var form = document.getElementById('inv-form');
  var step1 = document.getElementById('inv-step1');
  var step2 = document.getElementById('inv-step2');
  var step3 = document.getElementById('inv-step3');
  var linkInput = document.getElementById('inv-link');
  var copyBtn = document.getElementById('inv-copy');
  var copiedMsg = document.getElementById('inv-copied');
  var membersEl = document.getElementById('inv-members');

  var groupData = null;

  function generateCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    var arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    var code = '';
    for (var i = 0; i < 8; i++) code += chars.charAt(arr[i] % chars.length);
    return code;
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
  }

  function clearFieldError(input) {
    var id = input.id + '-error';
    var span = document.getElementById(id);
    if (span) span.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }

  var groupNameInput = document.getElementById('inv-group-name');
  if (groupNameInput) {
    groupNameInput.addEventListener('blur', function() {
      if (!groupNameInput.value.trim()) showFieldError(groupNameInput, 'Nombre del grupo es obligatorio');
      else clearFieldError(groupNameInput);
    });
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var nameEl = document.getElementById('inv-group-name');
      var name = nameEl.value.trim();
      var budget = document.getElementById('inv-budget').value;
      var comuna = document.getElementById('inv-comuna').value;
      clearFieldError(nameEl);
      if (!name) { showFieldError(nameEl, 'Nombre del grupo es obligatorio'); nameEl.focus(); return; }

      var code = generateCode();
      groupData = { name: name, budget: budget, comuna: comuna, code: code };

      var link = location.origin + '/companeros?grupo=' + code;
      if (linkInput) linkInput.value = link;

      step1.hidden = true;
      step2.hidden = false;
      step3.hidden = false;

      renderMembers();
    });
  }

  if (copyBtn && linkInput) {
    copyBtn.addEventListener('click', function() {
      linkInput.select();
      try {
        navigator.clipboard.writeText(linkInput.value);
      } catch(e) {
        document.execCommand('copy');
      }
      if (copiedMsg) {
        copiedMsg.hidden = false;
        setTimeout(function() { copiedMsg.hidden = true; }, 2000);
      }
    });
  }

  var shareWa = document.getElementById('inv-share-whatsapp');
  if (shareWa) {
    shareWa.addEventListener('click', function() {
      if (!groupData) return;
      var text = 'Unete a mi grupo "' + groupData.name + '" en Lofti para buscar depa juntos: ' + linkInput.value;
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    });
  }

  var shareEmail = document.getElementById('inv-share-email');
  if (shareEmail) {
    shareEmail.addEventListener('click', function() {
      if (!groupData) return;
      var subject = 'Te invite a buscar depa en Lofti';
      var body = 'Hola! Estoy buscando departamento en Lofti y quiero que busquemos juntos.\n\nUnete a mi grupo "' + groupData.name + '":\n' + linkInput.value;
      window.open('mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body));
    });
  }

  function renderMembers() {
    if (!membersEl || !groupData) return;
    /* Quién eres sale del elenco de js/demo-fixtures.js vía el servicio demo,
       no de dos nombres copiados aquí. */
    var yo = null;
    try { yo = window.LOFTI_DEMO_SERVICE ? window.LOFTI_DEMO_SERVICE.me() : null; } catch(e) {}
    var myName = (yo && yo.name) || 'Tú';
    var myInitials = (yo && yo.initials) || 'TU';

    /* La pila de caras del grupo que se está creando: tú y el lugar que
       todavía está libre. Nadie más se ha unido, así que no se muestra nadie
       más. */
    var pila = window.LOFTI_AVATARES
      ? window.LOFTI_AVATARES.html([
          { name: myName, initials: myInitials, nota: 'tú, creaste el grupo' },
          { name: 'Lugar libre', initials: '?', hueco: true,
            lectura: 'Lugar libre, esperando que alguien se una' }
        ], { label: 'Integrantes del grupo' })
      : '';

    membersEl.innerHTML = pila
      + '<div class="inv-member">'
      + '<div class="av">' + esc(myInitials) + '</div>'
      + '<div class="inv-member-info">'
      + '<strong>' + esc(myName) + '</strong>'
      + '<span class="muted">Creador del grupo</span>'
      + '</div>'
      + '<span class="state ok"><svg class="i" width="14" height="14" aria-hidden="true"><use href="#i-ok"/></svg> Unido</span>'
      + '</div>'
      + '<div class="inv-member inv-member--pending">'
      + '<div class="av" style="opacity:.4">?</div>'
      + '<div class="inv-member-info">'
      + '<span class="muted">Esperando que alguien se una...</span>'
      + '</div>'
      + '</div>';
  }
})();
