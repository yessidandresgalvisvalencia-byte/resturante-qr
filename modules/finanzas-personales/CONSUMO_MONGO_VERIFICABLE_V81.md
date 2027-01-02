# Consumo Mongo con marcador y efecto en la misma transacción — r205

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de exactitud del acuse/idempotencia transaccional: un error11000 del handler no se interpreta como evento procesado; solo un marcador propio completado y vinculante prueba un replay. No se publica una nueva ruta financiera ni se habilita producción.

## Estado inicial y plan

HEAD real #389 `3c847d6e5900e8323584b3c7a1fa6f9ff088836f`, árbol `a736cd56030713d2e62bbf2b11792feb9895e750`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se supone vigente649ccda. #407 es issue abierto, cuatro comentarios revisados sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, r204, consumidor no transaccional, modelo y modo Mongo. Sin AGENTS.md encontrado en checkout; rigen instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes. Plan: corregir falso duplicado del modo transaccional, vincular propietario/contenido/completado, conservar atomicidad/reintentos y probar rollback sin datos reales.

Hallazgo: procesarUnaVezMongo capturaba cualquier11000 de toda la transacción y devolvía duplicado:true. Si el handler chocaba con una clave única de otra colección, Mongo revertía el marcador y su efecto, pero la función respondía como si el evento ya estuviera procesado. Tampoco vinculaba el marcador previo a contenido/propietario ni distinguía un modo de consumo.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Confirmación con prueba propia | consumidorMongoPersonal lee marcador de consumidor/eventId/usuario dentro del snapshot. Solo acepta como duplicado un FP_CONSUMO_MONGO_V1 propio, con nombre/huella iguales, COMPLETADO, fecha válida y metadatos de concesión nulos. Otro contenido, modo, legacy o estado incompleto requiere revisión sin modificarlo. |
| Marker y efecto atómicos | Inserta PROCESANDO, ejecuta handler con la misma sesión activa y cambia a COMPLETADO en esa transacción. Snapshot/primary/writeConcern majority; acuse exige _id+identidad/huella/versión/estado/metadatos iniciales y modifiedCount1. Fallo aborta todo; no elimina ni reescribe un marcador previo. |
| 11000 no es recibo | Ningún error de clave duplicada se convierte automáticamente en éxito. Colisión al insertar o fallo del handler se informa CONSUMO_MONGO_NO_CONFIRMADO; conservar evento y reintentar. Un replay posterior puede leer el marcador completado del ganador y confirmar duplicado, si coincide. |
| Reintentos/resultado incierto | Reinicia salida en cada callback de withTransaction. Resultado solo se devuelve después de commit y cierre de sesión. Error de cierre tras commit no afirma éxito: replay verificable resuelve sin repetir efecto. Respuesta perdida del commit conserva la incertidumbre hasta consultar/reintentar el mismo evento. |
| Identidad y copia | Comparte preparación/huella tipada de r204: copia antes de await y otra copia al handler, sin getters y con límites; incluye todos los campos salvo occurredAt variable del bus. Lecturas/escrituras filtran propietario. No devuelve marcador ajeno ni usa su existencia como acuse. |
| Compatibilidad explícita | API existente procesarUnaVezMongo delega al nuevo servicio. Campos/índice/colección de r204 se conservan, solo añade versión FP_CONSUMO_MONGO_V1 al enum. No hay nueva colección, índice, TTL o migración automática. El modo no transaccional conserva su versión/huella y comportamiento. |

No se ha conectado esta primitiva a un nuevo movimiento/pago real. Es una interfaz interna que exige que los efectos Mongo del handler usen la sesión recibida. Las APIs financieras existentes conservan sus servicios/autorización/recibos originales; este bloque no los reemplaza ni añade sumas de IA.

## Pruebas y evidencia

- node --test test/finanzas-personales/consumidorMongoPersonal.test.js test/finanzas-personales/consumidorRecuperablePersonal.test.js —23/23 aprobadas,0 omisiones/fallos/cancelaciones;392.192164ms.
- node --test test/finanzas-personales/*.test.js —2248 casos:2239 aprobados,9 omitidos,0 fallos/cancelaciones;28872.494659ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3591.212496ms.
- node --check de consumidores/fixture y git diff --check aprobados.

Once pruebas nuevas con transacción/modelo simulados y el consumidor real: sesión única/commit/replay;11000 del handler con rollback; colisión sin marcador propio; fallo posterior al efecto y acuse sin modificación; retry del callback con resultado final; commit aplicado/respuesta perdida; cierre fallido después de commit; contenido/modo/estado/fecha inválidos; legado/otro propietario; índice/TTL/getter/capacidad antes de sesión; copia del evento antes de await y al handler. El simulador revierte marcador/efecto en aborto, y conserva ambos al inyectar una respuesta de commit perdida. Regresión completa de r204 vuelve a pasar.

Fixture autenticado existente prepara probarConsumidorMongoAutorizado: cuenta de ensayo nueva con saldo0, incremento sintético10 y colisión de nombre de cuenta en el handler, verificando rollback a0/marcador ausente; éxito/replay deja10; carrera con incremento5 termina15, un solo marcador y reintento sin otro incremento. Es un efecto Mongo sintético para probar atomicidad, no un flujo contable de producción ni una validación de todos los servicios financieros. Prepara FP_CONSUMO_MONGO_ATOMICO_V1. NO ejecutado físicamente aquí; no se alteran gates/umbrales/workflows.

## Contrato operativo y límites

El handler puede ejecutarse más de una vez por retry de Mongo. Debe limitarse a operaciones Mongo con la sesión recibida; no enviar sockets, cobrar a un proveedor, escribir archivos ni realizar efectos externos dentro del callback. La primitiva no puede demostrar que un handler arbitrario respetó ese contrato. Una operación fuera de sesión no se revierte por este mecanismo. Los cálculos/recibos/autoridad del flujo financiero concreto requieren sus propias pruebas antes de integrar un consumidor nuevo.

COMPLETADO solo prueba terminación del handler en el contrato versionado, no recepción de navegador ni custodia independiente. No se conserva su resultado como recibo financiero recuperable: el replay devuelve duplicado sin inventar resultado; el efecto requiere su consulta/recibo propio. No se garantiza exactamente una vez extremo a extremo. Un error o colisión concurrente puede requerir reintento del mismo evento; no cambiar eventId para eludirlo.

Marcadores legacy y de otro modo no se convierten automáticamente. Mantener nombres/contratos de consumidor separados y coordinar todas las versiones antes del despliegue final: workers antiguos aún pueden emitir acuse falso o crear marcas sin versión. No hubo reinicio/despliegue ni modificación de datos reales. Las comprobaciones de índices no impiden un cambio administrativo concurrente; roles/índices físicos y transacciones requieren evidencia real. El marcador es control operativo, no ledger financiero append-only ni ancla externa.

Backup V37 ya incluye la colección; conserva campos BSON/versiones sin transformar. La restauración sigue aislada y su arranque en cuarentena. No se borra fuente/copia ni se habilita identidad/derechos/Outbox. Roles existentes no se amplían; configuración real/compatibilidad pendientes.

Persisten CI exacta sin ejecuciones, Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir), #407/custodio/anclas/auditoría independientes, almacenamiento/retención/acceso/llaves y restauración con RPO-RTO reales, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Pruebas simuladas no cierran esos gates. No se afirma pérdida imposible ni recuperación garantizada.

## Siguiente paso recuperable

Ejecutar fixtures del modo Mongo y avisos/publicador con Mongo autorizado; confirmar rollback/concurrencia/roles/índices reales. Diseñar acuse y reemisión verificable de avisos pendientes, sin confundir publicación al bus con entrega. Continuar cierre explícito de solicitudes de ciclo no aplicadas con exclusión atómica/recibo, y procedimiento posterior a cuarentena para sesiones/derechos/Outbox. Obtener CI exacta y evidencia real #407 antes de aceptación/merge/despliegue.

Sin merge a feature ni cambios main/Empresarial/Blushéa, despliegue Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a disponibilidad de próximas ejecuciones/servicios.

## Publicación verificable

Código `91e4473bdcaead64ec7e5acb126538341fefb22d`, árbol `b676ac7393c062296589cd4d950d717e28ce53f2`, hijo directo de `3c847d6e5900e8323584b3c7a1fa6f9ff088836f`. Ocho archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; #389 permanece abierto/no fusionado sobre rama/base personales verificadas.

A las12:48:00 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde exacta; causa no demostrada. Este informe se publica como checkpoint documental hijo del código probado; su SHA se obtiene del HEAD de #389 y su padre identifica el código. Antes de continuar verificar HEAD/árbol/CI y pendientes de nuevo. Sin aceptación final ni despliegue Render.
