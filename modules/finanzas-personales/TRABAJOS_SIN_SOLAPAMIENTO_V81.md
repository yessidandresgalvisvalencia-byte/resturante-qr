# Trabajos auxiliares sin solapamiento local — r207

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: los disparos periódicos de Outbox y recordatorios comparten el trabajo todavía activo dentro de cada instancia del servidor, sin formar una cola de ejecuciones adicionales. No es exclusión entre procesos ni una garantía de entrega.

## Estado revisado y plan

HEAD real #389 `26dd045e64ecb9a8c8c260c091c4954d02eba254`, árbol `65afba63799353ed0523259f53594132f4f81177`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #389 abierto/no fusionado/mergeable:false; #407 es issue abierto con cuatro comentarios, cuerpo y comentarios revisados sin evidencia nueva de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]. Causa no demostrada.

Revisados README raíz/módulo, matriz, r206, bus, publicador, server, recordatorios, modelos y pruebas de arranque. Sin AGENTS.md en checkout; aplican instrucciones del usuario. gastoInteligentePersonal ya exige fechas verificables/ingreso futuro y evaluación estricta según antecedentes; no se repite ese bloque. Plan de esta ejecución: corregir solapamiento de intervalos, validar éxito/fallo/reintento e independencia, mantener HTTP y gates, publicar con lease y dejar siguiente paso.

Hallazgo: runOutbox se dispara cada minuto sin esperar la ejecución anterior; un lote de cien avisos con espera de consumidores puede superar ese minuto. Los leases por evento siguen siendo necesarios, pero no evitan múltiples consultas/lotes activos desde los intervalos del mismo servidor. runCobros tenía el mismo patrón por hora. Sus errores podían además registrar mensajes internos del driver/proveedor.

## Criterios de aceptación y alcance implementado

| Criterio | Evidencia |
| --- | --- |
| Un trabajo activo por wrapper | crearTrabajoAuxiliar reserva la promesa antes de invocar el trabajo en microtarea. Disparos concurrentes devuelven la misma promesa, sin repetir ni encolar el callback. Mil disparos de prueba producen una ejecución. |
| Reintento tras terminar | Éxito, excepción síncrona o rechazo async liberan el estado solo al terminar la cadena. El siguiente disparo inicia una ejecución nueva; ninguno se dispara automáticamente para recuperar ticks pasados. |
| Fallos contenidos | Captura fallo del trabajo y del informador, sin rechazo sin observar. El informador no recibe el error original; el servidor registra etiqueta fija y TRABAJO_NO_CONFIRMADO. Resultado ERROR no incluye URI, credencial ni detalle interno. |
| Integración real del servidor | server.js usa wrappers separados para cobros y Outbox. Mantiene ejecución inicial, intervalos hora/minuto, límite100 de Outbox y unref. HTTP escucha antes de trabajos; cuarentena, privilegios e índices siguen bloqueando antes de escuchar. |
| Independencia | Un Outbox retenido no bloquea cobros ni salud HTTP. Callbacks de intervalos capturados del servidor real se ejercitan con reloj/timers, DB, red y servicios de trabajo simulados. No es un ensayo con Mongo físico o tiempo real de un minuto. |
| Conservación | No hay cambio de colecciones, índices, permisos, migración, backup, datos, TTL ni estados financieros. No se cancela trabajo ni se libera artificialmente por timeout; los leases propios y acuses de r203–r206 conservan su contrato. |

COMPLETADO significa que el callback auxiliar terminó, no que todos los avisos hayan sido publicados. republicar captura errores por evento y conserva ERROR; un lote puede retornar un número parcial o cero. El wrapper no transforma esos resultados en recibos financieros ni expone su contenido. Salud HTTP no acredita avance de cola.

## Pruebas

- node --test test/finanzas-personales/trabajoAuxiliarPersonal.test.js test/finanzas-personales/baseOperativaPersonal.test.js test/gruk/arranque-personal-no-bloqueante.test.js:18 aprobadas,0 omisiones/fallos/cancelaciones;660.061231ms.
- Suite completa del módulo: 2263 casos,2254 aprobados,9 omitidos,0 fallos/cancelaciones;25671.937458ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3184.876351ms.
- node --check del helper/server y git diff --check aprobados; comprobación final del árbol al publicar.

Siete pruebas nuevas: promesa compartida y ausencia de cola posterior; excepción/rechazo y reintento; informador fallido; independencia/microtarea; configuración inválida; intervalos del servidor con lote pendiente y cobros independientes; logs fijos y reintento tras fallo de ambos trabajos. Se mantienen controles de arranque no bloqueante y rechazo de base restaurada/índices/privilegios sin provisión. Persistencias/red/timers de integración simulados, no se cuentan como Mongo/Render/dispositivo real.

## Límites y bloqueos

Estado efímero por wrapper/instancia: varias réplicas, llamadas directas a servicios, otras instancias de start o reinicios no comparten esta exclusión. No sustituye idempotencia, transacciones ni leases por documento. Un trabajo que nunca se resuelva mantiene su wrapper ocupado; no se fuerza liberación porque podría continuar escribiendo. Requiere observabilidad y plazos efectivos en operaciones externas antes de producción. Un informador que nunca termine también retiene el wrapper; el informador integrado es console.error síncrono. Los callbacks no deben esperar recursivamente su propio wrapper.

No se cambia la entrega directa de recordatorios: aún existe ventana entre Notificacion.create y emitFinancial; una notificación creada con emisión fallida no se recupera automáticamente por su clave diaria. Falta resolver persistencia atómica de notificación/Outbox con índices/roles auditados, recibo estable, concurrencia y política explícita para históricos, sin reescribirlos ni fabricar publicación. No se amplía Outbox ni se reemite legado en este bloque.

CI exacta sin ejecuciones; Mongo autorizado bloqueado por Operation not permitted documentado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json, sin repetir/eludir; #407/custodio/anclas/auditoría reales pendientes. También pendientes backup durable independiente/retención/acceso/llaves y restauración aislada con RPO-RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/carga/dispositivos y compatibilidad Node20/Render. No se desactiva ningún gate ni se afirma certificación externa.

## Publicación y CI del SHA

Código publicado `1b45bb4e5d0c4e2f16cecb434d1affa0e0e2dfc2`, árbol `e62607b1390d164ba30d76de085f8f802c0658a7`, padre `26dd045e64ecb9a8c8c260c091c4954d02eba254`. Seis rutas personales, árbol remoto igual a git write-tree local, diff/sintaxis sin errores. Actualización con expected_sha del HEAD comprobado y force:false, sin cambio de base.

Actions REST sin filtro de evento del SHA de código consultado el 4 de diciembre de 2026 a las 14:45:18 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo se identifica mediante el HEAD de #389 y conserva el plan/evidencia; no inserta su propio hash. Consultar CI exacta de ese HEAD al retomar. Publicado en GitHub, sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Revisar recordatorios durables y observabilidad de cola/estancamiento sin considerar salud HTTP como entrega. Verificar índices únicos de notificaciones/Outbox y privilegios antes de un nuevo flujo transaccional; diseñar ensayo Mongo autorizado de respuesta perdida/concurrencia/rollback y conservar legado ambiguo para revisión. Continuar cierre explícito de solicitudes de ciclo no aplicadas y procedimiento posterior a cuarentena. CI exacta y evidencia independiente #407 son requisitos previos a aceptación, integración y despliegue.

Solo GitHub personal; sin merge feature, cambios main/Empresarial/Blushéa, Render, datos reales ni costos nuevos. Tarea activa con trabajo independiente pendiente, sujeta a disponibilidad de próximas ejecuciones y servicios.
