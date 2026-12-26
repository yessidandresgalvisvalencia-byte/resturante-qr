# Gate general del PR personal — r363

26-dic-2026 Colombia. Merge de base publicado6f13b538b477d976a76d7aec42e21f6c1d27564f, árbol82c683015ebb11c6d2cc045477d2e70efb4ede8b. Padres verificados [1c91e75cb960709df33c98a76357758d3f49a2a5,1bc33d8518ef7f3d319f98126cbc87540a47fba4]. GitHub compare confirmó antes behind_by4/ancestro652126a… y después behind_by0/ancestro1bc33d8…. Feature/main no se actualizan; PR389 continúa abierto.

## Fallo nuevo conservado

Al quedar la base como antecesora se activaron checks de pull_request además de push, incluido GRUK Gate. Run52022558007/job160850046762 falló:822 pruebas,817 aprobadas,2 fallidas,3 omitidas. No considerar ese SHA globalmente aprobado. Fallos personales:
- cobro-cuentas-por-cobrar.integration.test.js: snapshot rechazó lectura verificada de traspasos con503; mensaje conserva originales. Fixture inicializaba un subconjunto de modelos. El detalle interno Mongo no se expuso en ese intento, por lo que no atribuir un código de servidor o causa exacta no observada.
- hormiga-version-javascript-personal.test.js: esperaba cache20261202 y HTML real usa20261218-aviso-c3-r303. Sólo cambia referencia estricta a la actual; se conservan pruebas de tarjeta/promedio/conciliación defensiva.

## Corrección y aceptación

No cambiar servicios de verificación, hints, transacciones, saldo o auditoría para hacer pasar fixture. Cobros conserva sus aserciones de atomía/idempotencia/concurrencia/aislamiento/saldo250000 y añade preparación administrativa canónica de TODOS los modelos/colecciones/índices antes de transacciones, esperando init y provisionarMongoPersonal. Se exige además índices de recibos. Provisionamiento es idempotente, sin syncIndexes/dropIndexes ni borrado. Sólo entorno test confirmado, URI Mongo local27017 sin credenciales y DB fija gruk_cobros_ci; rechazar remoto, otra DB/puerto o falta de confirmación antes de conectar. La limpieza existente permanece restringida al usuario/contraparte aleatorios de ese fixture. Diagnóstico de comandos fallidos sólo emite nombre/código, nunca consultas/cuerpos/credenciales.

GRUK Gate selecciona HEAD real también para integration/fp-hormiga-clasificacion-credito-v81, además de feature. Para las demás ramas conserva fallback anterior; un paso scoped compara rev-parse HEAD con SHA fuente de evento personal. Se actualiza contrato con tabla de casos feature/integración/otras y comprobación real de SHA. No cambiar triggers, budgets o gates. Contrato hormiga se incluye también en comando V81; no retirar prueba existente.

Ocho pruebas nuevas de guardia/preparación: locales permitidos/rechazos, espera de todos los init y propagación de fallo sin fingir éxito.23/23 con resolución/hormiga/frontend;32/32 con contratos de Mongo/CI,0 fallos/omisiones,150.609754ms. Contrato antiguo de checkout falló localmente después de ampliar ramas; actualizado a selección exacta y casos, no eliminado. Docker local no disponible: ejecución real de cobros queda exigida en Gate CI con Mongo7 local.

Aceptar sólo si Gate general verifica fuente y pasa cobros/concurrencia más ledger Mongo, y todos los workflows V81/seguridad push/PR pasan para SHA corregido. Conservar resultados por evento y cualquier omisión; no sumar duplicados como evidencia independiente. CI fuente pendiente al preparar commit; sin reensayo ciego o exclusión de pruebas fallidas.

## Recuperación y siguiente paso

Publicar hijo de6f13b53 con expected_sha/force:false y árbol remoto igual al preparado. Ascendencia de base debe mantenerse detrás del hijo. Cerrar con SHA/árbol, runs y resultados completos. Si persiste lectura fallida, usar diagnóstico acotado y reproducir; no silenciar503 ni retirar validación o índices. Este ajuste de fixture no acredita estado de una base productiva.

Después: aceptación operativa #407 (custodio independiente real, roles/índices efectivos, copias independientes/retención/restauración aislada/RPO-RTO, dispositivos/auditoría). Revisión Render sólo de lectura cuando proceda; ninguna operación/credencial de Render consultada en este lote. Sin merge a feature/main, despliegue solicitado, datos reales o nuevos servicios/costos. Tarea activa sujeta a límites.
