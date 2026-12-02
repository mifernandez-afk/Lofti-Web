(function(){
  window.openProp = function(d) {
    if (d && d.id) {
      try { localStorage.setItem('lofti-prop-detail', JSON.stringify(d)); } catch(e) {}
      window.location.href = 'propiedad.html?id=' + encodeURIComponent(d.id);
    }
  };
})();
