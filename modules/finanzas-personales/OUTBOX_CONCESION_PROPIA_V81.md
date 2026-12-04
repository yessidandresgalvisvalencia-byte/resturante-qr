# Publicación personal con acuse de concesión propia — r203

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de concurrencia y fallos del publicador de avisos. Una respuesta tardía solo puede confirmar o marcar error en la concesión que obtuvo; no puede cambiar la publicación reclamada por otro trabajador. No acredita entrega exactamente una vez.

## Estado inicial y plan

HEAD real #389 `03ea09eeabef55bf303c00bbd402d5b59553acd9`, árbol `092d0bbebe5e50794d63b91ba1d3a4ce9b92dc8c`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se supone vigente649ccda. #407 es issue abierto, cuatro comentarios revisados, sin evidencia independiente nueva de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, r202 y pendientes del ciclo de tarjeta/Outbox. Sin AGENTS.md encontrado en checkout; siguen las instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes, sin repetir. Plan elegido: corregir carrera del publicador antes de admisión pública de nuevos ciclos, probar casos normales/fallos/carreras y preparar ensayo Mongo autorizado con preservación de fuentes.

Hallazgo: publicarEvento reclamaba por estado, pero confirmaba o marcaba ERROR únicamente por _id+PUBLICANDO. republicarPendientes convertía todas las concesiones vencidas a ERROR antes de reclamarlas de nuevo. Si A tardaba y B reclamaba después de vencer A, un acuse o catch de A podía modificar el estado de B. Tampoco correspondía guardar en ultimoError el texto privado de una excepción arbitraria.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Pertenencia explícita | publicadorOutboxPersonal genera UUID leaseId por reclamación atómica findOneAndUpdate, junto a PUBLICANDO/reclamadoEn e incremento de intentos. El campo es operativo y opcional; no modifica eventId/payload, fuentes ni historial financiero. |
| Acuse y error propios | updateOne exige _id+PUBLICANDO+leaseId generado por esa llamada. Cuenta éxito solo con modifiedCount1. Un acuse viejo no modifica al nuevo dueño. Catch no marca ERROR si nunca recibió una reclamación y usa el token local, sin confiar en un token distinto devuelto por una respuesta inconsistente. |
| Recuperación vencida atómica | El claim admite PENDIENTE/ERROR o PUBLICANDO con fecha Date vencida de5min. Se elimina updateMany de reset masivo. Una publicación activa no es elegible; legacy vencido sin token obtiene token nuevo. PUBLICANDO sin fecha verificable se conserva para revisión, no se inventa una fecha. |
| Respuesta de claim tardía | Si la respuesta llega después de la vigencia calculada no emite ni confirma. Conserva estado para recuperación por vencimiento. No hay espera activa ni renovación que aparente entrega. |
| Fallos sin datos privados | ERROR propio usa PUBLICACION_NO_CONFIRMADA, sin excepción/URI/payload. Error propagado usa código genérico OUTBOX_PERSONAL_NO_CONFIRMADO. Registro financiero ya confirmado conserva su resultado aunque falle aviso posterior; su log no imprime la excepción. |
| Integración y límites | FlujoCaja delega publicarEvento/republicarPendientes al nuevo servicio. Lotes de entero seguro1–500 (default100), selección de _id, orden createdAt/_id y maxTimeMS5000. Un error de evento no borra ese evento ni bloquea intentar otros del lote. No hay nueva colección, índice, TTL o aumento de costos. |

El leaseId UUID identifica pertenencia, no es un contador monotónico ni un token de fencing verificado por un consumidor externo. La garantía añadida es que trabajadores de esta versión no confirman/degradan concesiones distintas. No se presenta como exclusión atómica entre Mongo y un socket.

## Pruebas y evidencia

- node --test test/finanzas-personales/publicadorOutboxPersonal.test.js test/gruk/guardia-conciliacion-cuenta-v81.test.js —19/19 aprobadas,0 omisiones/fallos/cancelaciones;456.114702ms.
- node --test test/finanzas-personales/*.test.js —2225 casos:2216 aprobados,9 omitidos,0 fallos/cancelaciones;26959.336578ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3320.887806ms.
- node --check del publicador/flujo/fixture y git diff --check aprobados.

Diez pruebas nuevas con persistencia simulada del publicador real: éxito normal y replay de PUBLICADO; dos reclamadores; acuse A tardío tras B; error A tardío tras B; fallo de emisor y reintento con mismo eventId; recuperación legacy sin token/lote delegado desde FlujoCaja; fecha inválida/límites; respuesta de claim vencida o token cambiado; error antes de claim o al guardar acuse; campo opcional sin índice. Se conserva identidad, aggregate/payload y fecha de creación; se verifica que no se llame reset masivo. Las carreras avanzan de forma controlada la fecha de concesión, sin esperar cinco minutos.

El fixture autenticado de caja llama publicadorOutboxAutorizado: crea un aviso sintético con usuario distinto, posterga el acuse A, vence su concesión con el rol de ensayo, publica B y comprueba que A no confirme/degrade B. Conserva mismo eventId/payload, dos intentos, dos tokens distintos y snapshot de transacciones/cuentas/eventos/cursor antes/después. Bus sustituido por receptor de ensayo para evitar efectos externos. Prepara FP_OUTBOX_LEASE_PROPIO_V1. NO ejecutado con Mongo real aquí; no se altera el gate ni su umbral para aparentar éxito.

## Compatibilidad y límites operativos

Solo se añade leaseId opcional a fin_outbox_personal; registros anteriores no se reescriben en lote. Las concesiones vencidas con fecha válida se reclaman al procesarlas. Backup V37 ya incluye Outbox y sus campos BSON sin transformarlos; restauración sigue en cuarentena. No cambia la cadena financiera ni sus hashes, no recalcula caja, no elimina originales y no ejecuta migración.

Antes de cualquier despliegue final deberán retirarse/coordinase todos los publicadores antiguos: código anterior aún puede hacer reset/acuse sin token y el campo nuevo no lo vuelve seguro. No hacer rollout mixto sin estrategia verificada; no se ha detenido/reiniciado ningún proceso real. El rol/índices existentes necesitan su ensayo real; no se conceden permisos nuevos.

Si una emisión ocurrió y se perdió el acuse, el evento puede emitirse de nuevo con el mismo eventId. EventEmitter es síncrono al invocar listeners, pero los trabajos async/realtime pueden continuar después: PUBLICADO indica acuse del publicador al bus, no recepción del navegador ni commit de todos los consumidores. Un listener puede producir efectos parciales y luego fallar. La deduplicación por eventId y las transacciones propias de consumidores continúan siendo necesarias y requieren revisión independiente de este bloque. No se afirma entrega exactamente una vez ni aplicación financiera automática sin duplicados por este cambio.

La vigencia depende de relojes de aplicación coordinados; no hay renovación/latido ni arrendamiento calculado por reloj Mongo. Un trabajador pausado puede emitir tarde si la pausa ocurre después del control y antes del emisor; el token evita que altere el estado de otro dueño, no impide por sí solo esa emisión. Datos PUBLICANDO corruptos/sin fecha requieren revisión, sin purga automática. Outbox es proyección operativa mutable, no historial append-only ni custodio independiente.

CI exacta sigue sin ejecuciones, Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir), #407/custodio/anclas/auditoría independientes y backup durable/retención/acceso/llaves/recuperación con RPO-RTO reales pendientes. También roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. No se llama a Render, usa datos reales ni aumenta costos.

## Siguiente paso recuperable

Ejecutar carreras del publicador con Mongo autorizado y validar coordinación de todos los workers/consumidores. Revisar deduplicación/recuperación de consumidores, especialmente interrupción entre marcador y handler, sin considerar un marcador previo como comprobante de efecto completo. Continuar cierre explícito de solicitudes de ciclo no aplicadas con exclusión atómica/recibo, y procedimiento posterior a cuarentena para sesiones/derechos/Outbox. Obtener CI exacta y evidencia real de #407 antes de aceptación/merge/despliegue.

Sin merge a feature, main/Empresarial/Blushéa, despliegue Render ni datos reales. Tarea activa con trabajo independiente pendiente; no se promete ejecución ininterrumpida.

## Publicación verificable

Código `f89f00976121ded8d70663bdbd68bf478201d40a`, árbol `a3e142e563ee5edfcf1f4eb0f57cd39279da7d99`, hijo directo de `03ea09eeabef55bf303c00bbd402d5b59553acd9`. Ocho archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; #389 permanece abierto/no fusionado sobre rama/base personales verificadas.

A las10:49:14 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde exacta; causa no demostrada. Este informe se publica como checkpoint documental hijo del código probado; su SHA se obtiene de HEAD de #389 y su padre identifica el código. Antes de continuar verificar HEAD/árbol/CI y pendientes de nuevo. Sin aceptación final ni despliegue Render.
