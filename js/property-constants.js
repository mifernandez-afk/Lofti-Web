/**
 * Lofti — Canonical property types and communes.
 * Single source of truth for frontend.
 * Backend mirror: server/routes/properties.js VALID_TYPES / VALID_COMUNAS
 */
(function () {
  'use strict';

  window.LOFTI_PROPERTY_TYPES = {
    departamento: 'Departamento',
    casa: 'Casa',
    habitacion: 'Pieza o habitación',
    estudio: 'Estudio'
  };

  window.LOFTI_COMUNAS = [
    'Santiago', 'Providencia', 'Las Condes', 'Ñuñoa', 'La Florida',
    'Macul', 'San Miguel', 'Maipú', 'Puente Alto', 'La Reina',
    'Vitacura', 'Lo Barnechea', 'Peñalolén', 'Recoleta', 'Independencia',
    'Estación Central', 'San Joaquín', 'La Cisterna', 'San Bernardo',
    'Huechuraba', 'Quilicura', 'Cerrillos', 'Lo Prado', 'Quinta Normal'
  ];

  /* Las cinco comunas del mercado base: edificios formales y arrendatarios
     jóvenes. No es la lista de validación de más abajo, que sigue aceptando
     toda la Región Metropolitana; es lo que Lofti ofrece recorrer. */
  window.LOFTI_EXPLORER_COMUNAS = [
    'Santiago', 'Estación Central', 'Independencia', 'Ñuñoa', 'Providencia'
  ];
})();
