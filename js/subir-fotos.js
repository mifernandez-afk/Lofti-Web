(function() {
  var MAX_PHOTOS = 10;
  var MAX_SIZE = 5 * 1024 * 1024;
  var photos = [];

  var zone = document.getElementById('upload-zone');
  var input = document.getElementById('upload-input');
  var gallery = document.getElementById('upload-gallery');
  var countEl = document.getElementById('upload-count');

  if (!zone || !input || !gallery) return;

  zone.addEventListener('click', function() { input.click(); });
  zone.addEventListener('keydown', function(e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });

  zone.addEventListener('dragover', function(e) {
    e.preventDefault();
    zone.classList.add('upload-zone--drag');
  });
  zone.addEventListener('dragleave', function() {
    zone.classList.remove('upload-zone--drag');
  });
  zone.addEventListener('drop', function(e) {
    e.preventDefault();
    zone.classList.remove('upload-zone--drag');
    handleFiles(e.dataTransfer.files);
  });

  input.addEventListener('change', function() {
    handleFiles(input.files);
    input.value = '';
  });

  function handleFiles(files) {
    for (var i = 0; i < files.length; i++) {
      if (photos.length >= MAX_PHOTOS) {
        loftiToast('Máximo ' + MAX_PHOTOS + ' fotos permitidas.');
        break;
      }
      var file = files[i];
      if (!file.type.match(/^image\/(jpeg|png)$/)) {
        loftiToast(file.name + ': solo se permiten JPG o PNG.');
        continue;
      }
      if (file.size > MAX_SIZE) {
        loftiToast(file.name + ': excede el máximo de 5 MB.');
        continue;
      }
      addPhoto(file);
    }
  }

  function addPhoto(file) {
    var reader = new FileReader();
    reader.onload = function(e) {
      photos.push({ name: file.name, url: e.target.result, cover: photos.length === 0 });
      renderGallery();
    };
    reader.readAsDataURL(file);
  }

  function renderGallery() {
    if (countEl) countEl.textContent = photos.length + ' de ' + MAX_PHOTOS + ' fotos';

    if (photos.length === 0) {
      gallery.innerHTML = '';
      if (countEl) countEl.textContent = '';
      return;
    }

    var html = '';
    photos.forEach(function(p, idx) {
      var safeName = String(p.name).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      html += '<div class="upload-thumb' + (p.cover ? ' upload-thumb--cover' : '') + '" data-idx="' + idx + '">'
        + '<img src="' + p.url + '" alt="' + safeName + '">'
        + (p.cover ? '<span class="upload-cover-badge"><svg class="i" width="12" height="12" aria-hidden="true"><use href="#i-star"/></svg> Portada</span>' : '')
        + '<div class="upload-thumb-actions">'
        + (p.cover ? '' : '<button type="button" class="upload-set-cover" data-cover="' + idx + '" title="Usar como portada"><svg class="i" width="14" height="14" aria-hidden="true"><use href="#i-star"/></svg></button>')
        + '<button type="button" class="upload-delete" data-del="' + idx + '" title="Eliminar foto"><svg class="i" width="14" height="14" aria-hidden="true"><use href="#i-trash"/></svg></button>'
        + '</div></div>';
    });
    gallery.innerHTML = html;

    gallery.querySelectorAll('.upload-delete').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var idx = parseInt(this.dataset.del, 10);
        var wasCover = photos[idx].cover;
        photos.splice(idx, 1);
        if (wasCover && photos.length > 0) photos[0].cover = true;
        renderGallery();
      });
    });

    gallery.querySelectorAll('.upload-set-cover').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var idx = parseInt(this.dataset.cover, 10);
        photos.forEach(function(p) { p.cover = false; });
        photos[idx].cover = true;
        renderGallery();
      });
    });
  }
})();
