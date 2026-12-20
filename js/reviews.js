(function() {
  /* El comentario lo escribe una persona y se pinta con innerHTML: sin esto,
     «<img src=x onerror=…>» se ejecuta, porque la CSP permite 'unsafe-inline'. */
  function esc(str) {
    var d = document.createElement('div');
    d.appendChild(document.createTextNode(str == null ? '' : String(str)));
    return d.innerHTML;
  }

  var REVIEWS = [
    { name: 'Camila R.', initials: 'CR', rating: 5, date: '2025-11-10', text: 'Excelente experiencia. El departamento estaba impecable y el dueño siempre respondió rápido. El proceso de contrato fue transparente y sin sorpresas.' },
    { name: 'Diego M.', initials: 'DM', rating: 4, date: '2025-10-22', text: 'Muy buena ubicación y el depa estaba bien mantenido. Le quito una estrella porque los gastos comunes subieron sin aviso previo.' },
    { name: 'Valentina S.', initials: 'VS', rating: 5, date: '2025-09-15', text: 'Buscar arriendo con Lofti fue mucho más fácil que hacerlo por cuenta propia. Los documentos quedan todos en un lugar.' },
    { name: 'Nicolas P.', initials: 'NP', rating: 3, date: '2025-08-03', text: 'El departamento estaba bien pero hubo demora en resolver una filtración. Comunicación con el dueño podría mejorar.' },
    { name: 'Francisca L.', initials: 'FL', rating: 4, date: '2025-07-18', text: 'Linda propiedad, buena atención. Me hubiera gustado tener más fotos antes de visitar.' }
  ];

  var formStarsEl = document.getElementById('rev-form-stars');
  var form = document.getElementById('rev-form');
  var listEl = document.getElementById('rev-list');
  var summaryEl = document.getElementById('rev-summary');
  var selectedRating = 0;

  function starSVG(filled) {
    return '<svg class="rev-star' + (filled ? ' filled' : '') + '" viewBox="0 0 256 256" aria-hidden="true">'
      + (filled
        ? '<path d="M234.5,114.38l-45.1,39.36,13.51,58.6a16,16,0,0,1-23.84,17.34l-51.11-31-51,31a16,16,0,0,1-23.84-17.34L66.61,153.8,21.5,114.38a16,16,0,0,1,9.11-28.06l59.46-5.15,23.21-55.36a15.95,15.95,0,0,1,29.44,0h0L166,81.17l59.44,5.15a16,16,0,0,1,9.11,28.06Z"/>'
        : '<path d="M243,96.05l-59.46-5.15L160.36,35.54a24,24,0,0,0-44.72,0L92.46,90.9,33,96.05a24,24,0,0,0-13.68,42.08l45.1,39.36L50.88,236.09a24,24,0,0,0,35.75,26L128,231.07l41.37,25.11a24,24,0,0,0,35.75-26.01L191.59,171.5l45.1-39.36A24,24,0,0,0,243,96.05Zm-12.54,25.39-48.42,42.28a8,8,0,0,0-2.56,7.91l14.51,62.83a8,8,0,0,1-11.92,8.67l-54.83-33.26a8,8,0,0,0-8.24,0L64.17,243.13a8,8,0,0,1-11.92-8.67l14.51-62.83a8,8,0,0,0-2.56-7.91L15.78,121.44a8,8,0,0,1,4.56-14l63.78-5.52a8,8,0,0,0,6.72-4.88l24.88-59.42a8,8,0,0,1,14.56,0l24.88,59.42a8,8,0,0,0,6.72,4.88l63.78,5.52a8,8,0,0,1,4.56,14Z"/>')
      + '</svg>';
  }

  function renderFormStars() {
    if (!formStarsEl) return;
    formStarsEl.setAttribute('role', 'radiogroup');
    formStarsEl.setAttribute('aria-label', 'Puntuación de 1 a 5 estrellas');
    var html = '';
    for (var i = 1; i <= 5; i++) {
      var checked = i === selectedRating;
      html += '<span data-star="' + i + '" role="radio" aria-checked="' + checked + '" aria-label="' + i + ' estrella' + (i > 1 ? 's' : '') + '" tabindex="' + (checked || (selectedRating === 0 && i === 1) ? '0' : '-1') + '" style="cursor:pointer">' + starSVG(i <= selectedRating) + '</span>';
    }
    formStarsEl.innerHTML = html;

    formStarsEl.querySelectorAll('[data-star]').forEach(function(el) {
      el.addEventListener('click', function() {
        selectedRating = parseInt(this.dataset.star, 10);
        renderFormStars();
      });
      el.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectedRating = parseInt(this.dataset.star, 10);
          renderFormStars();
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
          e.preventDefault();
          var next = Math.min(5, parseInt(this.dataset.star, 10) + 1);
          selectedRating = next;
          renderFormStars();
          var el = formStarsEl.querySelector('[data-star="' + next + '"]');
          if (el) el.focus();
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
          e.preventDefault();
          var prev = Math.max(1, parseInt(this.dataset.star, 10) - 1);
          selectedRating = prev;
          renderFormStars();
          var el = formStarsEl.querySelector('[data-star="' + prev + '"]');
          if (el) el.focus();
        }
      });
    });
  }

  function renderSummary() {
    if (!summaryEl || REVIEWS.length === 0) return;
    var total = 0;
    var dist = [0, 0, 0, 0, 0];
    REVIEWS.forEach(function(r) {
      total += r.rating;
      dist[r.rating - 1]++;
    });
    var avg = (total / REVIEWS.length).toFixed(1);

    var barsHTML = '';
    for (var i = 5; i >= 1; i--) {
      var pct = Math.round((dist[i - 1] / REVIEWS.length) * 100);
      barsHTML += '<div class="rev-bar-row">'
        + '<span>' + i + '</span>'
        + '<div class="rev-bar"><div class="rev-bar-fill" style="width:' + pct + '%"></div></div>'
        + '<span>' + dist[i - 1] + '</span>'
        + '</div>';
    }

    var starsHTML = '';
    for (var j = 1; j <= 5; j++) starsHTML += starSVG(j <= Math.round(parseFloat(avg)));

    summaryEl.innerHTML = '<div class="rev-big-score">'
      + '<strong>' + avg + '</strong>'
      + '<div class="rev-stars" style="margin:4px 0">' + starsHTML + '</div>'
      + '<span>' + REVIEWS.length + ' valoraciones</span>'
      + '</div>'
      + '<div class="rev-bars">' + barsHTML + '</div>';
  }

  function renderList() {
    if (!listEl) return;
    if (REVIEWS.length === 0) {
      listEl.innerHTML = '<div class="empty-state">'
        + '<h2 class="h3">Sin evaluaciones</h2>'
        + '<p>Las evaluaciones apareceran cuando completes un arriendo.</p>'
        + '</div>';
      return;
    }
    listEl.innerHTML = REVIEWS.map(function(r) {
      var stars = '';
      for (var i = 1; i <= 5; i++) stars += starSVG(i <= r.rating);
      return '<div class="rev-card">'
        + '<div class="rev-card-header">'
        + '<div class="av">' + esc(r.initials) + '</div>'
        + '<div class="rev-card-info">'
        + '<strong>' + esc(r.name) + '</strong>'
        + '<span>' + esc(r.date) + '</span>'
        + '</div>'
        + '<div class="rev-stars">' + stars + '</div>'
        + '</div>'
        + '<p>' + esc(r.text) + '</p>'
        + '</div>';
    }).join('');
  }

  /* Mismo patrón que publicar y reportar: el error vive junto al campo, con
     role="alert" y aria-describedby, y el foco va ahí. Antes solo salía un
     toast, que es aria-live="polite" y no dice de qué campo habla: las
     estrellas quedaban sin aria-invalid y sin mensaje. */
  function marcarError(el, msg) {
    if (!el) return;
    var id = el.id + '-error';
    var span = document.getElementById(id);
    if (!span) {
      span = document.createElement('span');
      span.id = id;
      span.className = 'field-error';
      span.setAttribute('role', 'alert');
      el.parentNode.insertBefore(span, el.nextSibling);
    }
    span.textContent = msg;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', id);
  }

  function limpiarError(el) {
    if (!el) return;
    var span = document.getElementById(el.id + '-error');
    if (span) span.remove();
    el.removeAttribute('aria-invalid');
    el.removeAttribute('aria-describedby');
  }

  if (form) {
    form.addEventListener('submit', function(e) {
      e.preventDefault();
      var starsEl = document.getElementById('rev-form-stars');
      var textEl = document.getElementById('rev-text');
      var text = textEl.value.trim();
      limpiarError(starsEl); limpiarError(textEl);
      if (!selectedRating) {
        marcarError(starsEl, 'Elige una puntuación de 1 a 5 estrellas');
        var primera = starsEl ? starsEl.querySelector('[tabindex="0"]') : null;
        (primera || starsEl).focus();
        return;
      }
      if (!text) {
        marcarError(textEl, 'Escribe un comentario antes de enviar');
        textEl.focus();
        return;
      }

      var role; try { role = localStorage.getItem('lofti-role'); } catch(e) {} role = role || 'inquilino';
      var isOwner = role === 'propietario' || role === 'dueño';
      var name = isOwner ? 'María Ignacia F.' : 'Martin S.';
      var initials = isOwner ? 'CM' : 'MS';

      REVIEWS.unshift({
        name: name,
        initials: initials,
        rating: selectedRating,
        date: new Date().toISOString().split('T')[0],
        text: text
      });

      selectedRating = 0;
      limpiarError(document.getElementById('rev-form-stars'));
      limpiarError(textEl);
      form.reset();
      renderFormStars();
      renderSummary();
      renderList();

      loftiToast('Valoración publicada.');
    });
  }

  renderFormStars();
  renderSummary();
  renderList();
})();
