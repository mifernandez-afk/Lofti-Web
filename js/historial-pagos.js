(function() {
  'use strict';

  // ── Demo data ──
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  var DEMO_PAYMENTS = [
    { date: '2025-12-01', concept: 'Arriendo diciembre', method: '', amount: 420000, status: 'pending', loftiFee: 10000 },
    { date: '2025-11-01', concept: 'Arriendo noviembre', method: 'Tarjeta debito', amount: 420000, status: 'completed', loftiFee: 10000 },
    { date: '2025-10-01', concept: 'Arriendo octubre', method: 'Tarjeta debito', amount: 420000, status: 'completed', loftiFee: 10000 },
    { date: '2025-09-01', concept: 'Arriendo septiembre', method: 'Tarjeta debito', amount: 420000, status: 'completed', loftiFee: 10000 },
    { date: '2025-08-01', concept: 'Arriendo agosto', method: 'Tarjeta debito', amount: 420000, status: 'completed', loftiFee: 10000 },
    { date: '2025-07-01', concept: 'Arriendo julio', method: 'Tarjeta debito', amount: 420000, status: 'completed', loftiFee: 10000 },
    { date: '2025-06-01', concept: 'Arriendo junio', method: 'Tarjeta debito', amount: 410000, status: 'completed', loftiFee: 10000 },
    { date: '2025-05-01', concept: 'Gastos comunes mayo', method: 'Transferencia', amount: 45000, status: 'completed', loftiFee: 0 },
    { date: '2025-05-01', concept: 'Arriendo mayo', method: 'Tarjeta debito', amount: 410000, status: 'completed', loftiFee: 10000 }
  ];

  // §88: Payment status labels
  var STATUS_LABELS = {
    pending: 'Pendiente', processing: 'Procesando', completed: 'Pagado',
    failed: 'Fallido', refunded: 'Reembolsado'
  };
  var STATUS_CLASS = {
    pending: 'pay-status--pendiente', processing: 'pay-status--procesando',
    completed: 'pay-status--pagado', failed: 'pay-status--fallido',
    refunded: 'pay-status--reembolsado'
  };

  var body = document.getElementById('pay-body');
  var summaryEl = document.getElementById('pay-summary');
  var filterYear = document.getElementById('pay-filter-year');
  var filterStatus = document.getElementById('pay-filter-status');
  var exportBtn = document.getElementById('pay-export');
  var paginationEl = document.getElementById('pay-pagination');
  var isDemo = true;
  var payments = DEMO_PAYMENTS;
  var currentPage = 1;
  var pageSize = 10;

  function fmt(n) { return '$' + Math.round(n).toLocaleString('es-CL'); }

  function formatDate(d) {
    var parts = d.split('-');
    var months = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
    return parts[2] + ' ' + months[parseInt(parts[1], 10) - 1] + ' ' + parts[0];
  }

  function fetchPayments(cb) {
    fetch('/api/payments?pageSize=100', { credentials: 'same-origin' })
      .then(function(r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function(data) {
        var items = (data.items || []).map(function(p) {
          return {
            date: p.periodYear + '-' + String(p.periodMonth).padStart(2, '0') + '-01',
            concept: 'Arriendo ' + (['','enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][p.periodMonth] || ''),
            method: p.paymentMethod === 'debit' ? 'Tarjeta debito' : p.paymentMethod === 'credit' ? 'Tarjeta credito' : '',
            amount: p.rentClp,
            status: p.status,
            loftiFee: p.tenantFeeClp || 10000,
            totalClp: p.totalClp,
            idempotencyKey: p.idempotencyKey
          };
        });
        cb(items, false);
      })
      .catch(function(err) {
        console.error('Payments API error:', err);
        if (typeof loftiToast === 'function') loftiToast('Error al cargar pagos. Verifica tu conexión.', 4000);
        cb([], true);
      });
  }

  function getFiltered() {
    var year = filterYear ? filterYear.value : '2025';
    var status = filterStatus ? filterStatus.value : '';
    return payments.filter(function(p) {
      if (!p.date.startsWith(year)) return false;
      if (status && p.status !== status) return false;
      return true;
    }).sort(function(a, b) { return b.date.localeCompare(a.date); });
  }

  function render() {
    var filtered = getFiltered();

    // Summary
    var totalPagado = 0;
    var totalPendiente = 0;
    var count = 0;
    filtered.forEach(function(p) {
      if (p.status === 'completed') { totalPagado += p.amount; count++; }
      else if (p.status === 'pending') { totalPendiente += p.amount; }
    });

    if (summaryEl) {
      summaryEl.innerHTML = '<div class="pay-summary-card"><strong>' + fmt(totalPagado) + '</strong><span>Total pagado</span></div>'
        + '<div class="pay-summary-card"><strong>' + count + '</strong><span>Pagos realizados</span></div>'
        + '<div class="pay-summary-card"><strong>' + fmt(totalPendiente) + '</strong><span>Pendiente</span></div>';
    }

    if (!body) return;

    // §91: Pagination
    var totalPages = Math.ceil(filtered.length / pageSize);
    if (currentPage > totalPages) currentPage = totalPages || 1;
    var start = (currentPage - 1) * pageSize;
    var paged = filtered.slice(start, start + pageSize);

    if (paged.length === 0) {
      body.innerHTML = '<tr><td colspan="6" style="padding:40px 16px">'
        + '<div class="empty-state">'
        + '<h2 class="h3">Sin historial de pagos</h2>'
        + '<p>Cuando realices pagos, apareceran aqui.</p>'
        + '</div></td></tr>';
      if (paginationEl) paginationEl.innerHTML = '';
      return;
    }

    var demoLabel = isDemo ? ' <span class="pay-demo-tag">(demo)</span>' : '';

    body.innerHTML = paged.map(function(p) {
      var statusLabel = STATUS_LABELS[p.status] || p.status;
      var statusCls = STATUS_CLASS[p.status] || '';
      var total = p.totalClp || (p.amount + (p.loftiFee || 0));
      return '<tr>'
        + '<td>' + formatDate(p.date) + '</td>'
        + '<td>' + esc(p.concept) + demoLabel + '</td>'
        + '<td>' + (p.method ? esc(p.method) : '—') + '</td>'
        + '<td class="pay-amount">' + fmt(total) + '</td>'
        + '<td><span class="pay-status ' + statusCls + '">' + statusLabel + '</span></td>'
        + '<td>' + (p.status === 'completed' ? '<button type="button" class="pay-receipt-btn" data-date="' + p.date + '">Recibo</button>' : '') + '</td>'
        + '</tr>';
    }).join('');

    body.querySelectorAll('.pay-receipt-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var docs = window.loftiDocs;
        var date = this.dataset.date;
        if (docs) {
          var p = payments.find(function(x) { return x.date === date && x.status === 'completed'; });
          if (p) {
            var receiptData = {
              folio: p.idempotencyKey || (date.replace(/-/g, '') + '-PAG'),
              period: p.concept,
              property: p.property || '',
              tenantName: p.tenantName || '',
              rent: p.amount,
              loftiFee: p.loftiFee || 10000,
              paidDate: date,
              ownerName: p.ownerName || '',
              status: 'Pagado',
              transactionRef: p.transactionRef || ''
            };
            docs.openViewer('Comprobante de Pago', 1, docs.paymentReceiptHTML(receiptData, isDemo));
            return;
          }
        }
        if (typeof loftiToast === 'function') {
          loftiToast('Recibo de ' + date + (isDemo ? ' (demo)' : '') + '.', 3000);
        }
      });
    });

    // Pagination controls
    if (paginationEl && totalPages > 1) {
      paginationEl.innerHTML = '<button type="button" class="exp-page-btn" id="pay-prev"' + (currentPage <= 1 ? ' disabled' : '') + '>&larr; Anterior</button>'
        + '<span class="exp-page-info">Pagina ' + currentPage + ' de ' + totalPages + '</span>'
        + '<button type="button" class="exp-page-btn" id="pay-next"' + (currentPage >= totalPages ? ' disabled' : '') + '>Siguiente &rarr;</button>';
      var prev = document.getElementById('pay-prev');
      var next = document.getElementById('pay-next');
      if (prev) prev.addEventListener('click', function() { if (currentPage > 1) { currentPage--; render(); } });
      if (next) next.addEventListener('click', function() { if (currentPage < totalPages) { currentPage++; render(); } });
    } else if (paginationEl) {
      paginationEl.innerHTML = '';
    }
  }

  if (filterYear) filterYear.addEventListener('change', function() { currentPage = 1; render(); });
  if (filterStatus) filterStatus.addEventListener('change', function() { currentPage = 1; render(); });

  if (exportBtn) {
    exportBtn.addEventListener('click', function() {
      var filtered = getFiltered();
      var csv = 'Fecha,Concepto,Metodo,Monto,Estado\n';
      filtered.forEach(function(p) {
        csv += p.date + ',' + p.concept + ',' + p.method + ',' + p.amount + ',' + p.status + '\n';
      });
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'pagos-lofti-' + (filterYear ? filterYear.value : 'all') + '.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  if (body) {
    body.innerHTML = '<tr><td colspan="6"><div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:70%"></div><div class="skeleton skeleton-line-short"></div></div></div>'
      + '<div class="skeleton-row" aria-hidden="true"><div class="skeleton skeleton-circle"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="skeleton skeleton-line" style="width:50%"></div><div class="skeleton skeleton-line-short"></div></div></div></td></tr>';
  }

  fetchPayments(function(data, demo) {
    payments = data;
    isDemo = demo;
    render();
  });
})();
