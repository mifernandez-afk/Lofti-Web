(function() {
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var renta = document.getElementById('renta'), err = document.getElementById('renta-err');
  var outs = ['o1', 'o2'].map(function(id) { return document.getElementById(id); });
  if (!renta || !outs[0]) return;
  var outBox = outs[0].closest('.out');
  /* Las salidas ruedan dígito a dígito (js/monto-animado.js). */
  var pon = function(o, v) {
    if (!o) return;
    if (window.LOFTI_MONTO) window.LOFTI_MONTO.set(o, v);
    else o.textContent = typeof v === 'number' ? fmt(v) : v;
  };
  var check = function(n) { return !n ? 'Ingresa la renta en pesos, por ejemplo 600.000.' : (n < 50000 || n > 5000000) ? 'Usa una renta entre $50.000 y $5.000.000.' : ''; };
  var read = function() { return Number(renta.value.replace(/\D/g, '')); };
  var showErr = function(msg) {
    if (msg) { if (err.textContent !== msg) err.textContent = msg; renta.setAttribute('aria-invalid', 'true'); }
    else { err.textContent = ''; renta.removeAttribute('aria-invalid'); }
  };
  var upd = function(commit) {
    var n = read(), msg = check(n);
    if (!msg) { outs.forEach(function(o) { pon(o, window.LOFTI_TARIFAS.vigente().tenantFeeClp); }); outBox.dataset.stale = 'false'; showErr(''); return true; }
    outBox.dataset.stale = 'true';
    if (commit) { outs.forEach(function(o) { pon(o, '—'); }); showErr(msg); }
    else if (renta.getAttribute('aria-invalid') === 'true') showErr(msg);
    return false;
  };
  var commit = function() { if (upd(true)) renta.value = read().toLocaleString('es-CL'); };
  renta.addEventListener('input', function() { upd(false); });
  renta.addEventListener('blur', commit);
  renta.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
  upd(true);
})();
