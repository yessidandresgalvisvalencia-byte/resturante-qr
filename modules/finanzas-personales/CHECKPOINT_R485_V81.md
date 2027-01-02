# R485 — timeout físico con trabajo sintético finito

2027-01-01, Colombia. Fuente 633dc81b0712749e4bf0d3914a4ebd339f3a2871; base 1bc33d8518ef7f3d319f98126cbc87540a47fba4; PR389 abierto/sin merge, #407 abierto actualizado2026-10-21. Cinco workflows fuente success. Checkpoint R482 releído; sin AGENTS.md adicional.

## Alcance y aceptación

Extiende sólo el ensayo aislado de persistenciaLedgerV81.integration.test.js, conservando guardas de host/base/confirmación, oráculo,64 fuentes y consulta extraída de la ruta. No cambiar aplicación, índices, workflow, dependencias ni límites de CI. Consulta lenta agrega exclusivamente al ensayo un predicado constante $where con sleep100ms por documento. Control del mismo trabajo finito debe devolver41 IDs exactos con maxTimeMS30000; éste es sólo control de ensayo, no configuración productiva. La consulta limitada conserva maxTimeMS5000 original y debe rechazar con código50 del servidor y mensaje temporal. No se inyecta código de error ni se usa failpoint/killOp/configuración de servidor. Foto antes/después debe preservar64 fuentes y consulta normal posterior devolver oráculo exacto.

Registra tiempo de pared hasta rechazo sin exigir <=5000ms. Es una consulta modificada con trabajo sintético, no demostración de latencia o timeout del historial bajo carga productiva. Prueba interrupción temporal del servidor en ese escenario, no deadline HTTP ni cancelación global entre fuentes. La ruta ante rechazo ya tiene pruebas controladas sin página parcial; este ensayo no ejecuta HTTP.

Referencia técnica MongoDB7: https://www.mongodb.com/docs/v7.0/reference/operator/query/where/ documenta predicado por documento y sleep, scripting habilitado por defecto. https://www.mongodb.com/docs/v7.0/reference/method/cursor.maxtimems/ separa procesamiento e interrupciones de latencia de red. No habilitar scripting ni comandos de prueba en producción. Si el ensayo no puede ejecutarse con la configuración aislada existente, registrar fallo y corregir contrato sin relajar gates ni fingir evidencia.

## Validación y continuidad

Sintaxis y diff verificados antes de publicar; local sin MongoDB no acredita ejecución. Publicar por lease dos archivos sobre fuente verificada, cotejar blobs y observar CI exacta. Resultados posteriores y posibles fallos en PR389. No contar bloque completo hasta ejecución real y CI verde. Próximo leer FP_HISTORIAL_TIMEOUT_FISICO y códigos reales; luego decidir si se necesita contrato HTTP separado. No inferir necesidad de índice del conjunto pequeño.

R482 conserva aceptación de prefijos/explain. Requisitos operativos #407 siguen pendientes: custodio independiente real/recibos; roles/índices/validadores y credenciales productivos; respaldo independiente/retención/acceso/restauración aislada con RPO/RTO; dispositivos, compatibilidad y Render/workspace confirmado. Sin merge a feature ni Render, datos reales, servicios nuevos/costos o gates relajados.
