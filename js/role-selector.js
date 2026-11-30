(function() {
  var roles = Array.prototype.slice.call(document.querySelectorAll('.role-select [role="radio"]'));
  if (!roles.length) return;
  var setRole = function(v) { roles.forEach(function(b) { var on = b.dataset.value === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); };
  window._loftiSetRole = setRole;
  roles.forEach(function(b, i) {
    b.addEventListener('click', function() { setRole(b.dataset.value); });
    b.addEventListener('keydown', function(e) {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      var n = roles[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : roles.length - 1)) % roles.length];
      setRole(n.dataset.value); n.focus();
    });
  });
  document.querySelectorAll('a[data-role]').forEach(function(a) { a.addEventListener('click', function() { setRole(a.dataset.role); }); });
})();
