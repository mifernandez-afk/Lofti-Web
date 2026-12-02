(function() {
  var PAYMENTS = [
    { date: '2025-11-01', concept: 'Arriendo noviembre', method: 'Transferencia', amount: 420000, status: 'pagado' },
    { date: '2025-10-01', concept: 'Arriendo octubre', method: 'Transferencia', amount: 420000, status: 'pagado' },
    { date: '2025-09-01', concept: 'Arriendo septiembre', method: 'Transferencia', amount: 420000, status: 'pagado' },
    { date: '2025-08-01', concept: 'Arriendo agosto', method: 'Tarjeta debito', amount: 420000, status: 'pagado' },
    { date: '2025-07-01', concept: 'Arriendo julio', method: 'Transferencia', amount: 420000, status: 'pagado' },
    { date: '2025-06-01', concept: 'Arriendo junio', method: 'Transferencia', amount: 410000, status: 'pagado' },
    { date: '2025-05-01', concept: 'Gastos comunes mayo', method: 'Transferencia', amount: 45000, status: 'pagado' },
    { date: '2025-05-01', concept: 'Arriendo mayo', method: 'Transferencia', amount: 410000, status: 'pagado' },
    { date: '2025-12-01', concept: 'Arriendo diciembre', method: '', amount: 420000, status: 'pendiente' }
  ];

  var body = document.getElementById('pay-body');
  var summaryEl = document.getElementById('pay-summary');
  var filterYear = document.getElementById('pay-filter-year');
  var exportBtn = document.getElementById('pay-export');

  function formatCLP(n) { return '$' + n.toLocaleString('es-CL'); }

  function formatDate(d) {
    var parts = d.split('-');
    var months = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    return parts[2] + ' ' + months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
  }

  function render() {
    var year = filterYear ? filterYear.value : '2025';
    var filtered = PAYMENTS.filter(function(p) { return p.date.startsWith(year); });
    filtered.sort(function(a, b) { return b.date.localeCompare(a.date); });

    var totalPagado = 0;
    var totalPendiente = 0;
    var count = 0;
    filtered.forEach(function(p) {
      if (p.status === 'pagado') { totalPagado += p.amount; count++; }
      else { totalPendiente += p.amount; }
    });

    if (summaryEl) {
      summaryEl.innerHTML = '<div class="pay-summary-card"><strong>' + formatCLP(totalPagado) + '</strong><span>Total pagado</span></div>'
        + '<div class="pay-summary-card"><strong>' + count + '</strong><span>Pagos realizados</span></div>'
        + '<div class="pay-summary-card"><strong>' + formatCLP(totalPendiente) + '</strong><span>Pendiente</span></div>';
    }

    if (!body) return;
    if (filtered.length === 0) {
      body.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:32px;color:var(--muted)">Sin pagos registrados este ano.</td></tr>';
      return;
    }

    body.innerHTML = filtered.map(function(p) {
      var statusClass = p.status === 'pagado' ? 'pay-status--pagado' : 'pay-status--pendiente';
      var statusText = p.status === 'pagado' ? 'Pagado' : 'Pendiente';
      return '<tr>'
        + '<td>' + formatDate(p.date) + '</td>'
        + '<td>' + p.concept + '</td>'
        + '<td>' + (p.method || '—') + '</td>'
        + '<td class="pay-amount">' + formatCLP(p.amount) + '</td>'
        + '<td><span class="pay-status ' + statusClass + '">' + statusText + '</span></td>'
        + '<td>' + (p.status === 'pagado' ? '<button type="button" class="pay-receipt-btn" data-date="' + p.date + '">Recibo</button>' : '') + '</td>'
        + '</tr>';
    }).join('');

    body.querySelectorAll('.pay-receipt-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        loftiToast('Recibo de ' + this.dataset.date + ' descargado (demo).');
      });
    });
  }

  if (filterYear) filterYear.addEventListener('change', render);

  if (exportBtn) {
    exportBtn.addEventListener('click', function() {
      var year = filterYear ? filterYear.value : '2025';
      var filtered = PAYMENTS.filter(function(p) { return p.date.startsWith(year); });
      var csv = 'Fecha,Concepto,Metodo,Monto,Estado\n';
      filtered.forEach(function(p) {
        csv += p.date + ',' + p.concept + ',' + p.method + ',' + p.amount + ',' + p.status + '\n';
      });
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'pagos-lofti-' + year + '.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  render();
})();
