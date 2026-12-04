# Reintentos programados de Outbox — r210

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: después de un fallo confirmado por el publicador, conserva el evento en ERROR y programa su siguiente intento con espera creciente y acotada. Reduce la repetición inmediata del prefijo fallido sin borrar avisos ni afirmar equidad global.

## Estado e instrucciones revisados

HEAD #389 `851cd9c7236d4115faba9b18aaf28e538229d2a3`, árbol `a5e9d48f18eae0a0b25a0cd5d11543969e1ce216`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz/r209, publicador, esquema Outbox, ensayos y pruebas de bus/servidor. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal constan resueltas en antecedentes. Plan: separar fallo de disponibilidad inmediata, respetar concesión propia y compatibilidad legacy, probar fronteras/reintentos/avisos nuevos, publicar con lease y conservar siguiente paso.

Hallazgo: todos los ERROR eran elegibles inmediatamente y el lote ordenaba por fecha original. Avisos fallidos antiguos podían ocupar repetidamente el prefijo y retrasar los nuevos. El informe r209 lo hace visible, pero no evita la repetición inmediata.

## Criterios de aceptación

| Criterio | Implementación y evidencia |
| --- | --- |
| Programación durable | Fallo de publicación intenta guardar ERROR, reintentoVersion FP_REINTENTO_OUTBOX_V1 y reintentarEn, junto con limpieza de lease/reclamadoEn y error fijo, bajo el mismo filtro _id+PUBLICANDO+leaseId. No modifica identidad/payload/fecha original. |
| Espera acotada | Usa el número de intento reclamado:1→60s,2→120s,3→240s,4→480s,5→960s,6→1920s,7 o más→3600s. No hay máximo de intentos que abandone o elimine el evento. Contador inválido/no seguro usa demora conservadora de3600s, sin repararlo ni certificar su exactitud. |
| Mismo criterio de selección/claim | ERROR versionado solo es elegible con Date válida y vencida (incluye igualdad exacta). Lo comprueban la consulta de lote y la reclamación atómica. Un POST/llamada interna individual tampoco adelanta el reintento. PENDIENTE y recuperación de PUBLICANDO vencido conservan sus reglas. |
| Compatibilidad explícita | ERROR legacy sin ninguno de los dos campos sigue elegible. Metadatos parciales, nulos, fecha inválida o versión desconocida no se reinterpretan como vencidos. Permanecen intactos para revisión; una selección vacía no acredita que no existan. |
| Propiedad frente a carreras | Un trabajador viejo que falla después de cambiar el lease no reprograma fecha/versión del propietario nuevo. Acuse válido limpia reintentarEn y conserva versión del protocolo; lease propio/acuse r203–r206 siguen siendo necesarios. |
| Avance durante la espera | Prueba de lote con fallo antiguo y aviso nuevo: el antiguo queda ERROR/no elegible, el nuevo confirma en el siguiente lote; al cumplirse la fecha vuelve a intentar el mismo evento. No se mueve createdAt ni se convierte el pendiente en publicado para aparentar progreso. |
| Conservación operativa | Campos opcionales, sin defaults que reinterpreten documentos anteriores, colección/índice/TTL/rol nuevos ni migración. No limpieza masiva, reset ni cambio en ledger/caja/pagos. API numérica/informe r209 y logs mantienen contrato. |

## Pruebas y evidencia

- node --test test/finanzas-personales/publicadorOutboxPersonal.test.js test/finanzas-personales/acuseBusPersonal.test.js test/finanzas-personales/baseOperativaPersonal.test.js:39 aprobadas,0 omisiones/fallos/cancelaciones;557.032702ms.
- Suite módulo: 2284 casos,2275 aprobados,9 omitidos,0 fallos/cancelaciones;25425.229603ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3518.638272ms.
- node --check del publicador/modelo/fixture y git diff --check aprobados; árbol/alcance remoto se comprueban al publicar.

Cuatro pruebas nuevas: fallo antiguo deja avanzar nuevo y frontera exacta de60s/reintento120s/mismo evento; tope3600s en intentos altos/contador no seguro; legacy elegible frente a programación parcial/desconocida/inválida; trabajador viejo no altera programación ajena. Conserva pruebas de lease/acuse, informe parcial, errores/aislamiento y arranque. Modelo de consulta simulado evalúa $or/$exists/$type/$lte/$in y proyecciones; no equivale a evaluación física del query planner MongoDB.

Pruebas anteriores que asumían reintento inmediato ahora verifican rechazo previo y hacen vencer explícitamente la fecha del documento sintético antes de recuperar. Fixture Mongo autenticado de Outbox prepara el mismo caso con UPDATE del aviso sintético propio en ERROR: comprueba false antes del vencimiento y luego continuidad de eventId/payload/acuse. No modifica eventos financieros, no abre conexiones ni hace DDL/limpieza. El fixture físico permanece NO ejecutado aquí; no se presenta como prueba de espera real o de carrera Mongo aprobada.

## Límites operativos y compatibilidad

Programar ERROR no significa que la emisión previa no ocurrió: pudo fallar después de un efecto o perderse el acuse. Se necesita idempotencia del consumidor por eventId; no entrega exactamente una vez. Si la escritura de ERROR falla, queda PUBLICANDO y se recupera por lease vencido; no se certifica que la espera nueva haya quedado guardada. No hay transacción distribuida entre bus/consumidor/Outbox.

Fecha calculada al fallar con reloj de aplicación, sin reloj de DB ni jitter. Saltos/desfase de reloj entre procesos pueden adelantar o retrasar elegibilidad. El intervalo, carga y duración del lote pueden retrasar mucho más el reintento:3600s es el tope de demora programada, no un SLA de entrega. No se promete equidad entre usuarios, latencia máxima, capacidad para un millón de usuarios ni eliminación del bloqueo de prefijo; errores masivos o ingreso sostenido aún requieren planificación/carga/observabilidad. No se añaden índices: medir filtros/plan físico y capacidad antes de producción, conservando maxTimeMS y fallos cerrados.

Los contadores publicados/fallidos/sinConfirmacion de r209 describen candidatos elegibles seleccionados. ERROR en espera o metadatos ambiguos no aparecen; SIN_CANDIDATOS no prueba cola vacía/sana. Falta diagnóstico independiente y acotado de antigüedad, aplazados y legacy inválido. No se ajustan fechas arbitrariamente ni se purgan para obtener números favorables.

Workers antiguos ignoran la espera y pueden dejar combinaciones incompatibles; coordinar todas las versiones antes del despliegue final. No se despliega parcialmente ni se migra/repara automáticamente el legado. Backup V37 conserva los campos BSON de Outbox ya incluido, que sigue en cuarentena al restaurar; no habilita republicación tras restauración.

Persisten CI exacta sin ejecuciones y Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir). #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render pendientes. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `d5c4daf4f65d920610c37628786eb2f1ef95c54c`, árbol `6e27fcfa677d25199de19e9b072f5f04428e1138`, padre `851cd9c7236d4115faba9b18aaf28e538229d2a3`. Seis rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST sin filtro de evento del SHA de código, 4 de diciembre de 2026 a las 17:46:42 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable para el SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva evidencia/siguiente paso; su SHA se obtiene del HEAD de #389 sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Diagnóstico read-only y acotado de pendientes/aplazados/antigüedad/legacy, distinguiendo selección de salud global. Ejecutar ensayo Mongo autorizado de fecha/claim/lease con índices y probar carga/equidad y reloj/versiones. Completar cierre explícito de solicitudes de ciclo no aplicadas y procedimiento posterior a cuarentena. Obtener CI exacta y evidencia real #407 antes de aceptación/integración/despliegue.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios y próximas ejecuciones.
