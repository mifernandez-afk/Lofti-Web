/**
 * Confirmar algo que no se deshace.
 *
 * Usa `<dialog>` nativo: el navegador ya da el foco atrapado, el cierre con
 * Escape, el fondo inerte y el rol correcto para los lectores de pantalla. No
 * hace falta js/modal-trap.js aquí, que existe para los paneles que no son
 * <dialog>.
 *
 * Por qué no una pulsación sostenida. La referencia de la que viene esta idea
 * pide mantener el dedo apretado unos segundos. Eso deja fuera a quien tiene
 * temblor, artritis o usa un conmutador, y en Lofti la gente mayor es parte
 * del público: un propietario que no puede sostener la pulsación no podría
 * retirar su propia publicación. Aquí se confirma con un botón normal, que
 * funciona con teclado, lector de pantalla y un solo toque.
 *
 * El diálogo se construye una vez y se reutiliza. El botón de volver tiene el
 * foco al abrir, de modo que un Enter de más no confirma nada.
 */
(function () {
  'use strict';

  var dlg = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function crear() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'lf-confirm';
    dlg.id = 'lofti-confirm-dialog';
    dlg.setAttribute('aria-labelledby', 'lf-confirm-title');
    dlg.innerHTML =
      '<h2 id="lf-confirm-title" class="lf-confirm-title"></h2>' +
      '<p class="lf-confirm-text muted"></p>' +
      '<form method="dialog" class="lf-confirm-actions">' +
        '<button value="cancelar" class="btn btn-secondary" data-volver></button>' +
        '<button value="confirmar" class="btn btn-danger" data-confirmar></button>' +
      '</form>';
    document.body.appendChild(dlg);
    return dlg;
  }

  /**
   * @param {{titulo: string, texto?: string, confirmar?: string, volver?: string}} opciones
   * @returns {Promise<boolean>} true solo si la persona pulsó confirmar.
   */
  function confirmar(opciones) {
    var o = opciones || {};
    var d = crear();

    d.querySelector('.lf-confirm-title').textContent = o.titulo || '¿Seguro?';
    var p = d.querySelector('.lf-confirm-text');
    p.textContent = o.texto || '';
    p.hidden = !o.texto;
    d.querySelector('[data-volver]').textContent = o.volver || 'Volver';
    d.querySelector('[data-confirmar]').textContent = o.confirmar || 'Confirmar';

    /* Si el navegador no tiene <dialog>, no se cuela una acción destructiva
       sin preguntar: se cae al confirm del sistema, que siempre existe. */
    if (typeof d.showModal !== 'function') {
      return Promise.resolve(window.confirm(
        (o.titulo || '') + (o.texto ? '\n\n' + o.texto : '')));
    }

    return new Promise(function (resolve) {
      d.returnValue = '';
      d.addEventListener('close', function () {
        resolve(d.returnValue === 'confirmar');
      }, { once: true });
      d.showModal();
      /* El foco va a «Volver», no a confirmar: la tecla fácil es la segura. */
      d.querySelector('[data-volver]').focus();
    });
  }

  window.LOFTI_DIALOG = { confirmar: confirmar, esc: esc };
})();
