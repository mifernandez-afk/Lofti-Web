(function() {
  var motionOK = matchMedia('(prefers-reduced-motion: no-preference)');
  document.querySelectorAll('.faq details').forEach(function(d) {
    var sum = d.querySelector('summary'), ans = d.querySelector('.ans');
    if (!sum || !ans) return;
    var timer = 0;
    var finishClose = function() { clearTimeout(timer); if (d.dataset.state === 'closing') { d.removeAttribute('data-state'); d.open = false; } };
    ans.addEventListener('transitionend', function(e) { if (e.target === ans && e.propertyName === 'opacity') finishClose(); });
    sum.addEventListener('click', function(e) {
      if (d.dataset.state === 'closing') { e.preventDefault(); clearTimeout(timer); d.removeAttribute('data-state'); return; }
      if (!d.open) {
        d.dataset.state = 'opening';
        requestAnimationFrame(function() { void ans.offsetWidth; d.removeAttribute('data-state'); });
        return;
      }
      e.preventDefault();
      d.dataset.state = 'closing';
      timer = setTimeout(finishClose, motionOK.matches ? 320 : 240);
    });
  });
})();
