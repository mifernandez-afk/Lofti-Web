(function(){
  window.openProp = function(d) {
    try { localStorage.setItem('lofti-prop-detail', JSON.stringify(d)); } catch(e) {}
    window.location.href = '/propiedad';
  };
})();
