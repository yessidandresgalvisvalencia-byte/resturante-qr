# R474 — criterios estables de historial durante lectura

2026-12-31. Fuente2e0b49096675659b23a9deea166afc606ab8eccb verificada, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4. PR389 abierto/sin merge, #407 abierto actualizado2026-10-21 sin nueva evidencia externa. Instrucciones, checkpoint R471 y pendientes revisados; sin AGENTS.md adicional. Cinco CI fuente success:53019940861,53019940862,53019947215,53019947217,53019947290.

## Bloque y aceptación

Revisión de aislamiento/historial identifica carrera interna: buscar valida página y consulta periodo, pero filtrar relee el objeto f del llamador después del await. Si se reutiliza/muta, la consulta devuelve otra selección/página. No se afirma filtración entre usuarios ni explotación remota; usuarioId sigue transmitido a la consulta compensada, no se modifica su autorización.

Se captura un objeto propio de criterios antes de await y el texto como primitiva. Página validada previamente; fechas se convierten a los límites de periodo antes de la espera como antes. La API HTTP existente aporta criterios primitivos validados por Joi. No cambia reglas de filtros, orden, paginación, campos visibles, elegibilidad de recuperación ni fuentes financieras. No muta el objeto del llamador ni duplica consulta.

Aceptación y pruebas: mutación de texto/tipo/importe/estado/página durante lectura no cambia la selección original; dos llamadas con objeto compartido resueltas fuera de orden conservan selección e identidad propias; página inválida no consulta y error de lectura conserva identidad sin reconsulta. Casos normales/recuperación/paginación anteriores siguen pasando. La prueba de identidad verifica transmisión de usuarioId; no reemplaza la evidencia MongoDB de aislamiento.

## Evidencia

Node20.20.2. Tres pruebas nuevas contra fuente:1 aprobada,2 fallos esperados,322.784488ms. Corregidas y suite historial existente8/8,0 fallos/cancelaciones/omisiones,349.907823ms. Delta de servicio cotejado contra contenido del SHA remoto, sólo captura descrita. git diff --check aprobado. Suite completa iniciada, resultados posteriores/CI exacta en PR389; no heredar verde del padre. Publicar sólo servicio/test/checkpoint con lease y cotejo de blobs.

## Continuidad y límites

Siguiente: confirmar CI exacta y revisar búsquedas combinadas de cuentas por cobrar/recuperación con evidencia de orden, página y propietario; no ampliar cambios sin regresión. El bloque no añade autorización de restauración ni modifica balances/historial original. Estado global R470 sigue pendiente.

#407 requiere aún custodio independiente real/recibos, roles/índices/validadores y credenciales productivos separados, respaldo independiente completo con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. Acceso Render pendiente de workspace confirmado, sin eludirlo. Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales, restauraciones destructivas, gastos ni gates relajados. Reanudar desde este checkpoint versionado, no chat o temporales.
