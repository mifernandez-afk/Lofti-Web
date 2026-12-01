(function(){
  window.openProceso = function() {
    window.location.href = '/negociacion';
  };
  var de = document.getElementById('demo-proceso');
  if (de) de.addEventListener('click', function() { window.location.href = '/negociacion'; });

  var ov = document.getElementById('proc-ov');
  if (ov) ov.style.display = 'none';
})();
