# Consumidor de avisos con estado recuperable — r204

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de recuperación/deduplicación del consumidor no transaccional de avisos personales. Conserva el marcador tras un fallo y distingue ejecución en curso de ejecución completada. No autoriza usar un handler no transaccional para efectos financieros ni garantiza entrega exactamente una vez.

## Estado inicial e instrucciones

HEAD real #389 `5fe0be0465896614a634fce5ed279360ee55182d`, árbol `77de4bfa569fb00763fad75e602627b78fa2f0f3`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se supone vigente649ccda. #407 es issue abierto, cuatro comentarios revisados sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, r203, consumidor, modelo y realtime. Sin AGENTS.md encontrado en checkout; siguen instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes, sin repetir. Plan: cerrar el falso duplicado tras interrupción entre marcador y handler, preservar datos en errores, vincular contenido/usuario, probar concurrencia e integración y preparar ensayo Mongo autorizado.

Hallazgo: procesarUnaVez creaba EventoProcesado antes de ejecutar el handler y trataba cualquier clave duplicada como procesada; una respuesta perdida/interrupción podía dejar una marca que bloqueaba ejecutar un aviso nunca completado. Al fallar el handler borraba el marcador para reintentar. Esa marca no demostraba finalización y el borrado ocultaba su existencia previa.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Estado explícito | consumidorRecuperablePersonal crea versión FP_CONSUMO_RECUPERABLE_V1 con PROCESANDO y concesión UUID; solo después del handler y acuse propio cambia a COMPLETADO con completadoEn. procesadoEn original se conserva como fecha de creación del marcador, no como comprobante de finalización. |
| No borrar para reintentar | Fallo propio conserva el documento y pasa a ERROR con CONSUMO_NO_CONFIRMADO, sin excepción privada. Reintento del mismo evento reclama ERROR o PROCESANDO vencido de5min; no crea otro marcador ni borra el original. Respuesta perdida del INSERT queda recuperable por vencimiento. |
| Duplicado vs pendiente | Solo COMPLETADO propio con huella/versión/fecha válida devuelve duplicado:true. Concesión activa devuelve procesado:false, duplicado:false, enProceso:true. Una concesión perdida o acuse fallido no devuelve éxito ni modifica al nuevo dueño. |
| Contenido/usuario vinculantes | Copia defensiva antes de await (1MiB/10000nodos/profundidad20), sin getters, y otra copia para el handler. Huella SHA256 tipada/canónica vincula todos los campos salvo occurredAt, que cambia al republicar al bus. Usuario se normaliza; lectura de marcador y escrituras filtran propietario/clave/contenido. Replay ajeno o cambiado requiere revisión, sin aceptar recibo ajeno. |
| Legacy ambiguo no se certifica | Marca antigua sin versión/huella/estado confirmado produce CONSUMO_PERSONAL_REQUIERE_REVISION. Se conserva sin actualizar, borrar ni convertir automáticamente en COMPLETADO. Datos inválidos o de otro modo de consumo no son prueba de efecto. |
| Índices/retención | Exige índice único exacto consumidor/eventId y ausencia de TTL antes de crear/reintentar. No crea índices en caliente. Misma colección/índices/roles; campos nuevos opcionales sin defaults que reinterpreten históricos. Sin nueva colección ni migración destructiva. |
| Integración | La función pública existente procesarUnaVez delega al nuevo consumidor; personalRealtime ya la usa. Interfaz de resultados anterior se mantiene para éxito/duplicado y añade enProceso. No cambia payload financiero, caja, ledger ni hashes originales. |

La huella vincula contenido, no es firma de custodio ni evita alteración completa por un administrador. UUID identifica pertenencia de concesión, no es contador monotónico ni fencing externo. La entrada procede del bus interno; el envío realtime sigue revisando JWT/suscripción por destinatario y no permite elegir otro usuario desde una petición pública nueva.

## Pruebas

- node --test test/finanzas-personales/consumidorRecuperablePersonal.test.js test/finanzas-personales/realtimeAutorizacion.test.js test/finanzas-personales/publicadorOutboxPersonal.test.js —28/28 aprobadas,0 omisiones/fallos/cancelaciones;315.835783ms.
- node --test test/finanzas-personales/*.test.js —2237 casos:2228 aprobados,9 omitidos,0 fallos/cancelaciones;27563.617872ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3296.326695ms.
- node --check del consumidor/delegación/fixture y git diff --check aprobados.

Doce pruebas nuevas con modelo simulado y consumidor real: completado/replay con occurredAt diferente; fallo sin borrar/reintento; INSERT aplicado con respuesta perdida/lease activo/vencido; dos trabajadores; acuse/error tardíos frente a nuevo dueño; cambio de usuario/nombre/payload/campos extra; legacy intacto; índices/TTL/getter/capacidad; copia antes de await y mutación del handler; acuse fallido/fecha de completado ausente. Integración ejecuta el código real de realtime con consumidor real y Mongo/socket simulados: una primera emisión con respuesta del marcador perdida no llega al socket, reemisión posterior al vencimiento ejecuta el aviso y otra repetición lo deduplica. Continúan regresiones de autorización y del publicador r203.

Fixture consumidorRecuperableAutorizado, llamado desde el fixture autenticado de caja/Outbox, prepara fallo→ERROR→reintento→COMPLETADO→replay propio y rechazo ajeno, con mismo documento/huella/procesadoEn y snapshot de fuentes/caja intacto. Prepara FP_CONSUMIDOR_RECUPERABLE_V1. NO ejecutado físicamente con Mongo aquí; no se alteran gates/umbrales para aparentar evidencia.

## Compatibilidad y límites

Los campos opcionales se añaden a fin_eventos_procesados_personal. Documentos anteriores no se recorren/reparan ni eliminan; el índice único existente permanece. Backup V37 ya incluye la colección y conserva BSON de campos nuevos. El arranque de una base restaurada sigue bloqueado por cuarentena. Las credenciales/índices reales requieren ensayo autorizado, sin concesión de permisos nuevos.

Coordinar todas las versiones de consumidores antes del despliegue final: una versión anterior puede seguir interpretando un marcador pendiente como duplicado o borrarlo al fallar. Este cambio no vuelve seguro un rollout mixto. No se ha detenido ni reiniciado ningún proceso real. Para marcas legacy hará falta un procedimiento autorizado apoyado en evidencia del efecto; no basta borrarlas o cambiarles el estado. Un mismo consumidor/eventId no debe compartirse arbitrariamente con el modo transaccional anterior.

COMPLETADO significa que el handler terminó y su acuse se guardó; no acredita recepción del navegador. Realtime puede terminar su handler sin destinatarios elegibles, o desconectar uno ante fallo de autorización/envío. La fuente financiera permanece consultable por API; el aviso no sustituye lectura de saldo/recibo. No hay acuse distribuido atómico entre socket, consumidor y Outbox. El publicador r203 marca PUBLICADO al emitir al bus y no espera estos handlers async; la recuperación de este bloque requiere reemisión del mismo evento. No se instala un despachador/escaneo automático de consumidores pendientes ni se resuelve aquí el acuse de extremo a extremo.

Si el handler produjo un efecto y se perdió su acuse o venció la concesión, un reintento puede repetirlo. La vigencia depende de relojes de aplicación; no hay heartbeat/fencing de efectos externos. No usar procesarUnaVez no transaccional para mover dinero o pagos. procesarUnaVezMongo queda separado y sin cambios en este bloque; su contrato y tratamiento de claves duplicadas requieren revisión propia antes de nuevos usos financieros. Las funciones de esta revisión no realizan efectos contables.

El marcador es control operativo mutable, no auditoría append-only ni prueba de custodia independiente. No se conserva resultado del handler como recibo financiero; solo metadatos de consumo. Una limpieza de memoria/TTL o restauración de controles sin evidencias no garantiza recuperación. No se afirma pérdida imposible ni invulnerabilidad.

CI exacta continúa sin ejecuciones; Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir); #407/custodio/anclas/auditoría independientes y backup durable/retención/acceso/llaves/ensayo con RPO-RTO reales pendientes. También roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. No se usan datos reales, llama Render ni aumentan costos.

## Siguiente paso recuperable

Ejecutar consumidores/publicador con Mongo autorizado y verificar coordinación de workers/índices/roles. Diseñar acuse y reemisión verificable de consumidores pendientes, sin duplicar efectos financieros ni inventar entrega; revisar modo Mongo transaccional. Continuar cierre explícito de solicitudes de ciclo no aplicadas con exclusión atómica/recibo y procedimiento posterior a cuarentena para sesiones/derechos/Outbox. Obtener CI exacta y evidencia real #407 antes de aceptación/merge/despliegue.

Sin merge a feature ni cambios main/Empresarial/Blushéa, despliegue Render o datos reales. Tarea activa con trabajo independiente pendiente; no se promete ejecución ininterrumpida.

## Publicación verificable

Código `a197872cbcd9082b3f7e9a284b59c6d4b67dd3bc`, árbol `2f1efc1cf4570ca93cde0b4bba98ff88cdbf9317`, hijo directo de `5fe0be0465896614a634fce5ed279360ee55182d`. Ocho archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; #389 permanece abierto/no fusionado sobre rama/base personales verificadas.

A las11:49:57 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde exacta; causa no demostrada. Este informe se publica como checkpoint documental hijo del código probado; su SHA se obtiene del HEAD de #389 y su padre identifica el código. Antes de continuar verificar HEAD/árbol/CI y pendientes de nuevo. Sin aceptación final ni despliegue Render.
