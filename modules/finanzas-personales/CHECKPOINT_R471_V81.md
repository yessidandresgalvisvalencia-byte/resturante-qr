# R471 — cuarentena de sesiones V39 y arranque seguro

2026-12-31. Fuente9726995b7562a836dee7b10315fc86071ccf6500, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4; PR389 abierto/sin merge, #407 abierto actualizado2026-10-21 sin evidencia externa nueva. Instrucciones, estado vigente y checkpoint R470 revisados; sin AGENTS.md adicional. CI fuente cuatro workflows success:53011471290,53011477941,53011477966,53011477960 (V81 PR8/8, push no aplicable por filtros documentales existentes).

## Bloque y aceptación

El inventario independiente de controles encontró dos discrepancias V39: baseOperativaPersonal sólo bloqueaba guard y cuatro namespaces legacy; faltaba __gruk_cuarentena_fin_sesiones_conversacionales_personales. Un catálogo con únicamente esa marca pasaba como SIN_MARCAS_DE_RESTAURACION. El informe de clasificacion asignaba además a sesiones el destino V37 normal en vez del destino real V39. No se demuestra arranque inseguro observado en producción; un guard presente ya bloquea, pero ninguna marca aislada debe permitirlo.

Se exporta CUARENTENA_ACTUAL con las cinco fuentes actuales, manteniendo CUARENTENA legacy y nombreDestino por versión sin cambios. Arranque reserva guard y cinco destinos V39. Clasificación informa destinos V39 y comprueba unicidad para el alcance actual. No cambia el algoritmo de restauración ni activa sesiones; V38 conserva su nombre histórico. La aserción de cinco namespaces reservados se amplía a seis, sin eliminar casos.

Aceptación: marca de sesiones aislada bloquea incluso sin guard, sin leer documentos ni alterar catálogo; informe concuerda con nombreDestino39 y todos sus destinos están reservados; base sin marcas conserva comportamiento normal. Integración de arranque: rechaza antes de listen/trabajos, sin timers y cerrando conexión.

## Evidencia

Dos regresiones nuevas contra fuente:0 aprobadas,2 fallos esperados,476.011672ms. Dirigidas finales30/30,0 fallos/cancelaciones/omisiones,2539.000642ms,Node20.20.2; incluye tercera prueba de integración de servidor añadida después. Suite completa iniciada antes de añadir esa última prueba; no atribuirle cobertura final sin CI exacta. Deltas de tres archivos existentes cotejados contra fuente remota; sólo cambios descritos y prueba de arranque añadida. git diff --check aprobado. Publicar cinco archivos por lease y cotejo; resultados completos/CI posteriores en PR389 sin heredar verde.

## Continuidad y límites

Siguiente: confirmar CI exacta, comprobar consistencia de inventario de cuarentena al incorporar futuras versiones y continuar vías autorizadas de evidencia real. Evitar añadir fixtures de falsa custodia o atribuir aceptación externa a CI. Estado vigente R470 sigue pendiente para criterios globales; este bloque no los resuelve.

#407: custodio independiente real/recibos, roles/índices/validadores y credenciales productivos, copia independiente completa con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global pendientes. Acceso Render requiere workspace confirmado según checkpoint R470; no se elude ni consulta otra superficie. Sin merge, Render, main/Empresarial/Blushéa, datos reales, limpieza/restauración destructiva, gastos o gates relajados. Reanudar desde este checkpoint versionado.
