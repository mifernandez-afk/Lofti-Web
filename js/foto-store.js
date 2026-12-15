/**
 * Fotografías de la demostración, como Blob en IndexedDB.
 *
 * Antes se guardaban como data URL dentro del dataset de `localStorage`. Una
 * foto de teléfono pesa varios MB y en base64 crece un tercio más, de modo
 * que un informe de un departamento entero pasaba del límite del navegador.
 * Peor: `localStorage.setItem` lanzaba, el error quedaba atrapado y la
 * pantalla decía que había guardado. Medido entonces: de 40 intentos, 36
 * dados por buenos y 13 guardados.
 *
 * IndexedDB guarda el Blob tal cual, sin inflarlo, y avisa cuando no cabe.
 * El dataset forma parte de la clave, así que cambiar de escenario o de
 * cuenta no deja ver material de otra persona.
 *
 * Lo que aquí se guarda es de demostración. El camino real manda el archivo
 * al servidor y no guarda nada en el navegador.
 */
(function () {
  'use strict';

  var BD = 'lofti-fotos';
  var VERSION = 1;
  var ALMACEN = 'fotos';
  var urls = {};   // id → objectURL vigente, para revocarlos

  function abrir() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('SIN_INDEXEDDB')); return; }
      var req = indexedDB.open(BD, VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(ALMACEN)) {
          var st = db.createObjectStore(ALMACEN, { keyPath: 'id' });
          /* Por recurso, para listar las de un contrato y una fase sin
             recorrer todo lo guardado. */
          st.createIndex('porRecurso', ['datasetId', 'recurso'], { unique: false });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('SIN_INDEXEDDB')); };
      req.onblocked = function () { reject(new Error('BD_BLOQUEADA')); };
    });
  }

  function conAlmacen(modo, fn) {
    return abrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(ALMACEN, modo);
        var st = tx.objectStore(ALMACEN);
        var salida;
        try { salida = fn(st); } catch (e) { reject(e); return; }
        tx.oncomplete = function () { db.close(); resolve(salida && salida.result !== undefined ? salida.result : salida); };
        tx.onerror = function () {
          db.close();
          var err = tx.error || new Error('ERROR_DE_ESCRITURA');
          /* Cuota agotada o navegación privada: hay que decirlo, no tragárselo. */
          if (err.name === 'QuotaExceededError') reject(new Error('SIN_ESPACIO'));
          else reject(err);
        };
        tx.onabort = function () {
          db.close();
          var e = tx.error;
          reject(new Error(e && e.name === 'QuotaExceededError' ? 'SIN_ESPACIO' : 'ESCRITURA_CANCELADA'));
        };
      });
    });
  }

  /** Guarda un Blob y devuelve el registro, sin el Blob. */
  function guardar(datasetId, recurso, id, blob, meta) {
    var fila = Object.assign({}, meta || {}, {
      id: id, datasetId: datasetId, recurso: recurso,
      blob: blob, bytes: blob.size, tipo: blob.type || 'image/jpeg'
    });
    return conAlmacen('readwrite', function (st) { st.put(fila); })
      .then(function () {
        var copia = Object.assign({}, fila);
        delete copia.blob;
        return copia;
      });
  }

  function leerTodo(st, consulta) {
    return new Promise(function (resolve, reject) {
      var req = consulta(st);
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  /** Registros de un recurso, con una URL temporal por fotografía. */
  function listar(datasetId, recurso) {
    return abrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(ALMACEN, 'readonly');
        var idx = tx.objectStore(ALMACEN).index('porRecurso');
        var req = idx.getAll([datasetId, recurso]);
        req.onsuccess = function () {
          db.close();
          resolve(req.result.map(function (f) {
            if (urls[f.id]) URL.revokeObjectURL(urls[f.id]);
            var url = URL.createObjectURL(f.blob);
            urls[f.id] = url;
            var copia = Object.assign({}, f, { url: url });
            delete copia.blob;
            return copia;
          }));
        };
        req.onerror = function () { db.close(); reject(req.error); };
      });
    });
  }

  /* Cambia los datos de una fotografía sin volver a pasar el Blob: se lee la
     fila, se mezclan los cambios y se vuelve a guardar. Hace falta para elegir
     la portada, que es un dato de la foto y no un archivo nuevo. */
  function marcar(id, cambios) {
    return abrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(ALMACEN, 'readwrite');
        var st = tx.objectStore(ALMACEN);
        var req = st.get(id);
        req.onsuccess = function () {
          var fila = req.result;
          if (!fila) { db.close(); reject(new Error('FOTO_NO_ENCONTRADA')); return; }
          st.put(Object.assign(fila, cambios || {}));
        };
        req.onerror = function () { db.close(); reject(req.error); };
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function borrar(id) {
    if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    return conAlmacen('readwrite', function (st) { st.delete(id); });
  }

  /** Al cambiar de escenario o cerrar sesión: nada de otra cuenta a la vista. */
  function borrarDataset(datasetId) {
    return abrir().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(ALMACEN, 'readwrite');
        var st = tx.objectStore(ALMACEN);
        leerTodo(st, function (s) { return s.getAll(); }).then(function (filas) {
          filas.forEach(function (f) {
            if (f.datasetId === datasetId) {
              if (urls[f.id]) { URL.revokeObjectURL(urls[f.id]); delete urls[f.id]; }
              st.delete(f.id);
            }
          });
        }).catch(reject);
        tx.oncomplete = function () { db.close(); resolve(true); };
        tx.onerror = function () { db.close(); reject(tx.error); };
      });
    });
  }

  function revocarTodo() {
    Object.keys(urls).forEach(function (k) { URL.revokeObjectURL(urls[k]); });
    urls = {};
  }
  window.addEventListener('pagehide', revocarTodo);

  window.LOFTI_FOTOS = {
    disponible: function () { return !!window.indexedDB; },
    guardar: guardar,
    listar: listar,
    borrar: borrar,
    marcar: marcar,
    borrarDataset: borrarDataset,
    revocarTodo: revocarTodo
  };
})();
