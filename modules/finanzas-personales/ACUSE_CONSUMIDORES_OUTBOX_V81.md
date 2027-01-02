# Acuse de consumidores antes de confirmar Outbox — r206

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: publicación de Outbox espera finalización de los oyentes del bus y conserva el evento para reintento ante fallo, ausencia de receptor, consumo pendiente o plazo vencido. El acuse no acredita recepción del navegador ni entrega exactamente una vez.

## Estado inicial y plan

HEAD real #389 `37248b561ecccbc3e5d1b01739d4eb7d8fbca58b`, árbol `9967afd1b4dafeb0b730336b6bf51f671da70738`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se supone vigente649ccda. #407 es issue abierto, cuatro comentarios revisados sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, r205, publicador, bus, consumidor y realtime. Sin AGENTS.md encontrado en checkout; rigen instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes. Plan: corregir PUBLICADO antes de finalizar un consumidor async, vincular acuse a evento/usuario, integrar pending/error/retry de r204, verificar regresiones y preparar ensayo Mongo autorizado.

Hallazgo: publicador esperaba el update de Outbox pero emitFinancial usaba EventEmitter.emit, que no esperaba el trabajo async de realtime. El consumidor podía fallar después de que Outbox figurara PUBLICADO y dejara de ser elegible para reintento. El forward también ocultaba ese rechazo al publicador.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Acuse explícito del bus | emitFinancialConAcuse captura los oyentes registrados y espera sus valores/promesas. Valida nombre cerrado, evento/usuario y copia defensiva del contenido antes de await y por oyente. Conserva semántica once/contexto de EventEmitter sin invocar cada oyente dos veces. |
| Ausencia/fallo/plazo | Sin oyentes o con excepción/rechazo, falla con código genérico ACUSE_BUS_PERSONAL_NO_CONFIRMADO. Plazo fijo10s para la espera; se limpia el timer al terminar. El plazo no cancela handlers ni certifica que un trabajo tardío no produzca efecto. |
| Realtime comunica resultado | Forward devuelve su promesa y solo acepta procesado:true o duplicado:true de r204. enProceso, error o marcador legacy ambiguo rechazan el acuse. Conserva log genérico para llamadas legacy que no esperan promesas, sin ocultar rechazo a quien sí espera. JWT/suscripción/aislamiento y desconexión siguen vigentes. |
| Publicación con pertenencia | Publicador espera el acuse y comprueba FP_ACUSE_BUS_V1, eventId/usuario propios y contador entero positivo de oyentes terminados. Solo entonces usa _id+PUBLICANDO+leaseId para marcar PUBLICADO con acuseVersion/consumidoresConfirmados. Fallo queda ERROR propio; evento/payload se conservan para el lote de reintento existente. |
| Reintento recuperable | Si el consumidor quedó activo o su acuse fue incierto, Outbox no inventa confirmación. Reemisión con el mismo eventId puede recuperar la concesión vencida, terminar el handler o confirmar el marcador completado de r204. No se cambia la clave ni se purga un marcador para forzar éxito. |
| Compatibilidad de datos | Nuevos campos opcionales en Outbox, sin colección/índice/TTL nuevo, permisos ampliados ni migración. PUBLICADO anterior sin acuseVersion no se transforma ni certifica automáticamente. Backup V37 conserva BSON; restauración sigue en cuarentena. |

La garantía es finalización de los callbacks/promesas devueltos por los oyentes capturados. Un listener que inicia trabajo sin devolver su promesa no puede ser esperado por este método y debe corregirse antes de producción. En el código personal revisado el receptor de producción encontrado es realtime, ahora devuelve la promesa. El contador representa oyentes terminados, no navegadores, destinatarios ni identidades de custodios independientes.

## Pruebas y evidencia

- node --test test/finanzas-personales/acuseBusPersonal.test.js test/finanzas-personales/publicadorOutboxPersonal.test.js test/finanzas-personales/consumidorRecuperablePersonal.test.js test/finanzas-personales/realtimeAutorizacion.test.js —36/36 aprobadas,0 omisiones/fallos/cancelaciones;378.417054ms.
- node --test test/finanzas-personales/*.test.js —2256 casos:2247 aprobados,9 omitidos,0 fallos/cancelaciones;22092.725128ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3085.488999ms.
- node --check de bus/publicador/realtime/fixtures y git diff --check aprobados.

Ocho pruebas nuevas: espera real de promesa; cero oyentes/excepción/rechazo; copia previa/aislamiento por oyente; once/contexto; vencimiento con reloj/timer simulado sin esperar10s; entradas/getter/capacidad; publicador retenido en PUBLICANDO hasta resolver/fallar y rechazo de acuse ajeno; publicador+bus reales sin receptor→ERROR y receptor async→reintento confirmado. Las persistencias de esas pruebas son simuladas; bus/código de publicador son reales.

La integración anterior de realtime ahora usa el bus real con acuse y consumidor real sobre modelo/socket simulados: INSERT con respuesta perdida rechaza acuse; marcador todavía activo vuelve a rechazarlo sin emitir; tras vencer permite reemisión/completado y luego deduplica. Regresiones de revocación/JWT/aislamiento y de lease propio r203 se mantienen.

Fixture Mongo de Outbox prepara receptor async fallido→ERROR→reintento/PUBLICADO con versión de acuse, mismo evento/payload y fuentes financieras intactas. Prepara FP_ACUSE_BUS_OUTBOX_V1, NO ejecutado físicamente aquí. Fixtures de caja/crédito/trabajo/cuotas instalan receptores explícitos de ensayo durante su prueba de republicación, en lugar de asumir confirmación sin oyentes; no acreditan UI ni recepción del navegador. El fixture de carrera de lease mantiene receptor simulado para aislar esa carrera. No se alteran gates/umbrales/workflows ni se presentan omisiones como aprobación.

## Límites operativos y de alcance

Acuse de consumidor terminado no es acuse del navegador. Realtime puede terminar sin usuarios conectados/elegibles, o desconectar un destinatario por autorización/error de envío; los datos financieros siguen requiriendo lectura/recibo de API. No se promete reproducción histórica de avisos a clientes offline. No hay atomicidad distribuida entre socket, marcador y Outbox; si una emisión ocurrió y se perdió su acuse, puede repetirse. R204 conserva controles para reintentos, no exactamente una vez externo.

Un timeout/rechazo no revierte efectos ya realizados por otro oyente ni detiene la promesa tardía. Todos los trabajos quedan con handlers de rechazo; deben ser idempotentes por eventId y respetar su contrato transaccional cuando corresponda. Varios listeners pueden haber completado antes de fallar otro; reintento necesita deduplicación por consumidor. La reclamación de Outbox sigue usando reloj de aplicación/lease5min, sin fencing externo.

La publicación postcommit de registrarTransaccion ahora puede esperar hasta10s adicionales antes de devolver su resultado financiero. Un aviso fallido no revierte la transacción ya confirmada; su error se conserva y se reintenta por lote. Validar tiempos de cliente, respuesta perdida, carga y coordinación antes del despliegue final. El lote sigue secuencial y acotado en cantidad; no se certifica throughput ni latencia de producción.

emitFinancial legacy permanece para emisores directos como recordatoriosCobro y no adquiere una cola durable por este cambio. Su manejo de fallos/reintentos debe revisarse aparte. Eventos históricos PUBLICADO sin versión y marcadores legacy ambiguos requieren plan con evidencia; no se reemiten, reinterpretan o borran automáticamente. Coordinar todos los publicadores/consumidores antes de producción: una versión antigua todavía puede marcar PUBLICADO sin esperar el acuse.

No se ha conectado Mongo/Render ni usado datos reales. La nueva versión es de protocolo operativo, no certificación externa. Persisten CI exacta sin ejecuciones, Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir), #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración con RPO-RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. No se aumentan costos ni se reduce ningún gate.

## Publicación y comprobación del SHA

Código publicado `5487e6663f3485a595eb980c0c90b3a7cea04ef9`, árbol `92ed40c2ede7cb8df9306f5dfbfb0ce969fd20c5`, padre `37248b561ecccbc3e5d1b01739d4eb7d8fbca58b`. Árbol remoto igual a git write-tree local; 16 rutas exclusivamente personales, diff/sintaxis aprobados. Actualización de rama con expected_sha y force:false; base sin modificar.

Consulta Actions REST sin filtro de evento del SHA de código a las 13:59:04 Colombia del 4 de diciembre de 2026: total_count:0/workflow_runs:[]. No hay CI verde verificable para ese SHA; causa no demostrada. Este checkpoint documental hijo conserva las pruebas y límites del lote; su SHA se obtiene del HEAD de #389 y no se inserta a sí mismo. Volver a consultar CI del HEAD al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Ejecutar ensayos de acuse/consumidor/publicador con Mongo autorizado y validar tiempos de cliente, carga y versiones coordinadas. Revisar recordatorios/emisiones directas y observabilidad de pendientes sin inventar entrega ni limpiar información. Continuar cierre explícito de solicitudes de ciclo no aplicadas con exclusión atómica/recibo y procedimiento posterior a cuarentena para sesiones/derechos/Outbox. Obtener CI exacta y evidencia real #407 antes de aceptación/merge/despliegue.

Sin merge a feature ni cambios main/Empresarial/Blushéa, despliegue Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a disponibilidad de próximas ejecuciones/servicios.
