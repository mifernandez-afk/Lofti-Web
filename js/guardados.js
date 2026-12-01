(function() {
  var DEMO_PROPERTIES = [
    { id: 1, titulo: 'Depto 2D 1B, Santiago Centro', tipo: 'departamento', comuna: 'Santiago', precio: 420000, piezas: 2, m2: 45, bano: '1 baño' },
    { id: 2, titulo: 'Casa 3D 2B, Providencia', tipo: 'casa', comuna: 'Providencia', precio: 680000, piezas: 3, m2: 85, bano: '2 baños' },
    { id: 3, titulo: 'Estudio amoblado, Ñuñoa', tipo: 'estudio', comuna: 'Ñuñoa', precio: 350000, piezas: 1, m2: 28, bano: '1 baño' },
    { id: 4, titulo: 'Depto 1D 1B, Las Condes', tipo: 'departamento', comuna: 'Las Condes', precio: 520000, piezas: 1, m2: 38, bano: '1 baño' },
    { id: 5, titulo: 'Pieza amoblada, Macul', tipo: 'pieza', comuna: 'Macul', precio: 220000, piezas: 1, m2: 14, bano: 'compartido' },
    { id: 6, titulo: 'Depto 3D 2B, La Florida', tipo: 'departamento', comuna: 'La Florida', precio: 480000, piezas: 3, m2: 68, bano: '2 baños' }
  ];

  var IMGS = [
    'img/lofti-editorial/property-1.jpg',
    'img/lofti-editorial/property-2.jpg',
    'img/lofti-editorial/property-3.jpg',
    'img/lofti-editorial/property-4.jpg',
    'img/lofti-editorial/property-5.jpg',
    'img/lofti-editorial/property-6.jpg'
  ];

  function getFavs() {
    try { return JSON.parse(localStorage.getItem('lofti-favs') || '[]'); } catch(e) { return []; }
  }

  function removeFav(id) {
    var favs = getFavs();
    var idx = favs.indexOf(id);
    if (idx !== -1) favs.splice(idx, 1);
    try { localStorage.setItem('lofti-favs', JSON.stringify(favs)); } catch(e) {}
  }

  function fmt(n) { return '$' + n.toLocaleString('es-CL'); }

  function render() {
    var container = document.getElementById('fav-list');
    var countEl = document.getElementById('fav-count');
    if (!container) return;

    var favIds = getFavs();

    if (favIds.length === 0) {
      if (countEl) countEl.textContent = '';
      container.innerHTML = '<div class="fav-empty">'
        + '<div class="fav-empty-icon"><svg width="48" height="48" viewBox="0 0 256 256" style="opacity:.3"><use href="#i-heart"/></svg></div>'
        + '<h2 class="h3">Sin guardados todavia</h2>'
        + '<p class="muted">Cuando veas una propiedad que te guste, toca el corazon para guardarla aqui.</p>'
        + '<a href="vivienda.html" class="btn btn-brand" style="margin-top:16px">Explorar propiedades</a>'
        + '</div>';
      return;
    }

    if (countEl) countEl.textContent = favIds.length + (favIds.length === 1 ? ' propiedad guardada' : ' propiedades guardadas');

    var html = '<div class="fav-grid">';
    favIds.forEach(function(id) {
      var prop = DEMO_PROPERTIES.find(function(p) { return p.id === id; });
      if (!prop) return;
      var imgSrc = IMGS[(prop.id - 1) % IMGS.length];
      html += '<div class="fav-card" data-id="' + prop.id + '">'
        + '<div class="exp-photo" style="height:160px;position:relative">'
        + '<img class="exp-img" src="' + imgSrc + '" alt="' + prop.titulo + '" loading="lazy" style="width:100%;height:100%;object-fit:cover">'
        + '</div>'
        + '<div class="fav-card-body">'
        + '<h3>' + prop.titulo + '</h3>'
        + '<p class="muted">' + prop.comuna + ' · ' + prop.m2 + ' m² · ' + prop.bano + '</p>'
        + '<div class="fav-card-price">' + fmt(prop.precio) + ' /mes</div>'
        + '<div class="fav-card-actions">'
        + '<button type="button" class="btn btn-brand btn-sm fav-detail" data-detail="' + prop.id + '">Ver detalle</button>'
        + '<button type="button" class="fav-remove" data-remove="' + prop.id + '">Quitar de guardados</button>'
        + '</div></div></div>';
    });
    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('.fav-remove').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = parseInt(this.dataset.remove, 10);
        removeFav(id);
        render();
      });
    });

    container.querySelectorAll('.fav-detail').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var id = parseInt(this.dataset.detail, 10);
        var prop = DEMO_PROPERTIES.find(function(p) { return p.id === id; });
        if (prop && window.openProp) window.openProp(prop);
      });
    });
  }

  render();
})();
