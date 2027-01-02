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


## Cierre CI corregido — r363

Fuente `2b1daa9566837ad72a316912910615d547aaf18f`, árbol `37ddfa14894d27f0639c869a33b553525e3efd19`, padre6f13b53; árbol preparado/remoto iguales y publicación con lease/force:false. Cinco workflows/25 jobs aprobados, intento1: V81 push52023837264/PR52023844045; Seguridad push52023837283/PR52023844035; Gate52023843957/job160854159700. Log del Gate contiene `FP_GATE_PERSONAL_SOURCE 2b1daa9566837ad72a316912910615d547aaf18f`: checkout real comprobado. npmtest822 totales/819 aprobadas/0 fallos/3 omitidas y ledger Mongo adicional2/2,0 omisiones. Preparación observada antes de transacciones:69 modelos,0 colecciones creadas después de init,209 índices solicitados, DB aislada. Cobros conserva snapshot y pruebas financieras/concurrentes. findAndModify112/abortTransaction251 de escenarios de competencia no demuestran la causa exacta del fallo original, que permanece no observada.

V81 corregido:4782 totales/4773 aprobadas/9 omitidas/0 fallos, core85, contratos70. Original y candidato HTTP, por evento: Mongo117, transporte+selector8, backend33 y preflight15, sin fallos/omisiones. Selector1280/390 con teclado, reduce y0 escrituras/contactos externos; revisión visual de capturas sintéticas realizada. No certifica dispositivos físicos ni carga productiva. Evidencia por runs/jobs en [CI_RECONCILIACION_R363.json](evidencias/CI_RECONCILIACION_R363.json); no sumar duplicados.

La consulta posterior y exclusivamente contextual `get_selected_workspace` de Render devolvió «no workspace selected». No se seleccionó workspace, no se consultaron servicios/variables/credenciales ni se solicitó despliegue. Se requiere workspaceId confirmado para lectura de recursos; #407/custodio/roles/índices/copias/retención/restauración/RPO-RTO/interfaz reales siguen pendientes. La aprobación del fixture y del Gate no acredita esos requisitos. Checkpoint documental hijo requiere CI propio; su SHA y resultados posteriores se consultan en Git/PR389 sin inventar autorreferencia. Tarea activa, sin merge hacia feature/main o nuevos costos.
