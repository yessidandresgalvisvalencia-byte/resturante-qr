# GRUK V2000 - Integracion visual de Costos

## P0-01R

Primera integracion de solo lectura.

Se conserva el administrador existente.
No se eliminan calculadoras ni formularios.

El panel consulta centros, gastos elegibles
y distribuciones mediante grukFetch.

No almacena respuestas financieras en el
dispositivo ni realiza escrituras.

Los indicadores son conteos de la pagina
consultada, no totales globales.

La extension utiliza nodos DOM y textContent.

## Pendientes

Pruebas de navegador real.
Cambio de empresa y sede durante consultas.
Paginacion completa.
Operaciones de escritura desde la interfaz.
Integracion visual del historial.
Correccion del HTML y XSS de herramientas antiguas.
Migracion y sincronizacion Offline First.

No activar en produccion hasta acreditar
las pruebas de seguridad y contexto.
