# JavaScript de donativos

`adminDonativos.view.js` carga y renderiza la lista pendiente; `adminDonativos.js` consulta
`GET /api/donativos/admin/pendientes` y adapta sus datos para la tabla. El endpoint requiere
una sesión administrativa (Administrador o Root).

`resumenDonativos.view.js` usa `GET /api/donativos/pendientes/resumen` con una sesión administrativa.
La respuesta contiene solo el total agregado de donativos pendientes.
