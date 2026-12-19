/* Pricing calculator UI — quoteMonthly loaded from pricing.js */
(function() {
  var fmt = function(n) { return '$' + Math.round(n).toLocaleString('es-CL'); };
  var input = document.getElementById('renta');
  var outTenant = document.getElementById('o1');
  var outOwner = document.getElementById('o2');
  var outVenti = document.getElementById('o-venti');
  var errEl = document.getElementById('renta-err');

  if (!input || !outTenant) return;

  /* Las cifras que cambian mientras se escribe la renta ruedan dígito a
     dígito (js/monto-animado.js). Sin el módulo cargado, texto a secas. */
  function pon(o, v) {
    if (!o) return;
    if (window.LOFTI_MONTO) window.LOFTI_MONTO.set(o, v);
    else o.textContent = typeof v === 'number' ? fmt(v) : v;
  }

  function readRent() {
    return Number(input.value.replace(/[^\d]/g, ''));
  }

  function update(commit) {
    var rent = readRent();
    var checked = document.querySelector('input[name="method"]:checked');
    var method = checked ? checked.value : 'debit';
    try {
      if (!Number.isSafeInteger(rent) || rent < 50000 || rent > 5000000) {
        throw new Error(!rent ? 'Ingresa la renta en pesos, por ejemplo 600.000.'
          : 'Usa una renta entre $50.000 y $5.000.000.');
      }
      var q = quoteMonthly({ rentClp: rent, method: method });
      pon(outTenant, q.tenantTotalClp);
      pon(outVenti, q.ventiFeeClp);
      pon(outOwner, q.ownerNetClp);
      errEl.textContent = '';
      input.removeAttribute('aria-invalid');
      return true;
    } catch (e) {
      [outTenant, outOwner, outVenti].forEach(function(o) { pon(o, '—'); });
      if (commit) {
        errEl.textContent = e.message;
        input.setAttribute('aria-invalid', 'true');
      } else if (input.getAttribute('aria-invalid') === 'true') {
        errEl.textContent = e.message;
      }
      return false;
    }
  }

  var commitFn = function() {
    if (update(true)) input.value = readRent().toLocaleString('es-CL');
  };
  input.addEventListener('input', function() { update(false); });
  input.addEventListener('blur', commitFn);
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') { e.preventDefault(); commitFn(); }
  });
  document.querySelectorAll('input[name="method"]').forEach(function(r) {
    r.addEventListener('change', function() { update(true); });
  });
  update(true);
})();
