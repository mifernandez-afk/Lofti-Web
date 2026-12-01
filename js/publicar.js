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

    if (!title || !type || !comuna || !address || !price) return;

    var fmt = parseInt(price, 10).toLocaleString('es-CL');
    document.getElementById('pub-preview-price').textContent = '$' + fmt + '/mes';
    document.getElementById('pub-preview-addr').textContent = type + ' en ' + comuna + ' — ' + address;

    var features = [];
    features.push(rooms + ' dorm.');
    features.push(baths + ' bano' + (baths !== '1' ? 's' : ''));
    if (size) features.push(size + ' m²');
    document.getElementById('pub-preview-features').textContent = features.join('  ·  ');
    document.getElementById('pub-preview-desc').textContent = desc || title;

    preview.hidden = false;
    preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
