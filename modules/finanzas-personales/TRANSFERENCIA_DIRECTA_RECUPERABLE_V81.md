# Transferencia directa con recibo protegido — r158

2 de diciembre de2026, Colombia. Padre real `3115133f0093de2fd8e4df80e26650c0553e0e56`, árbol `ee3ccf740ec877a7d887d37b97d8a5d4c7956c79`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue, abierto con4comentarios. Instrucciones, matriz e informe r157 revisados; no AGENTS.md versionado encontrado. No se usó649ccda como HEAD.

## Reproducción y bloque seleccionado

La transferencia directa solo reconocía reintentos por eventId HMAC en outbox mutable. Se compiló el archivo del padre real con el mismo doble transaccional sintético de cuentas/transporte. Después del primer envío se simuló pérdida de outbox y se repitió el mismo UUID: padre200/origen800/destino700/sin recibos; código actual409/origen900/destino600/un recibo. El padre aplicaba dos veces; el nuevo conserva el primer movimiento. No se borró información real ni se reescribió el archivo del padre.

Un bloque candidato de API/persistencia/recuperación/conciliación/backup implementado; aceptación remota pendiente. No se cuenta cada archivo o commit como bloque separado ni se declara cierre global del proyecto.

## Criterios implementados

1. Nueva colección `fin_transferencias_directas_personales_v1` con fuentes antes/después de ambas cuentas, solicitud exacta, UUID estable, secuencia/hash anterior/actual por usuario, referencia/payload outbox, fecha y auditoría minimizada. Modelo impide UPDATE/DELETE, incluso save existente con validación omitida. Índices únicos existentes en el modelo: `(usuarioId,externalId)`, `(usuarioId,secuencia)`, `(usuarioId,outboxEventId)`; se exige comprobarlos antes de operar. No se introduce cursor mutable nuevo.
2. `patrimonioPersonal.transferir` valida/copía solicitud estricta antes de esperar; dueño/cuentas distintas/importe entero positivo seguro/UUIDv4, sin coerciones ni campos extra. Lee fuentes propias, comprueba sus ciclos, actualiza débito/crédito, escribe outbox y recibo en la misma transacción snapshot/majority. El recibo verifica delta con BigInt, identidad, saldo seguro, reconciliación pendiente, payload y hash. Se conserva la unidad monetaria entera del módulo y no se inventan impuestos, exenciones o saldo bancario.
3. Misma referencia con mismo contrato devuelve recibo sin repetir efectos; contrato distinto409. GET privado `/transferencias/recibos/:externalId` usa exclusivamente propietario JWT, sin filtros, con no-store también antes del middleware de sesión. Consulta/replay de recibo nuevo no dependen de la clave HMAC actual. Falta de configuración solo bloquea solicitudes nuevas o replays legados que requieren esa referencia antigua; no se inventan claves anteriores.
4. Cadena propia acotada a1000 recibos/16MiB y transporte a1000/16MiB, cursores batch1/50 y5000ms; falla cerrado al exceder capacidad, sin poda. Comprueba también el sentido inverso: busca transporte versionado propio y detecta recibos ausentes, no solo outbox ausente. Estado/intentos de publicación pueden cambiar; payload/evento/dueño no se sustituyen. Reescritura conjunta de todos los soportes por administrador exige anclas/custodia independientes y no queda certificada aquí.
5. Guardia r157 incorpora fecha protegida de transferencia directa a conciliación y snapshot patrimonial/HOME; exige ancla posterior y bloquea evidencia ausente/adulterada. Límite combinado de1000 traspasos conversacionales/directos. No vuelve a sumar importes del recibo a los saldos. No constituye reserva para metas.
6. Legado: outbox antiguo coincidente conserva replay anterior sin crear recibo/evento retrospectivo. Outbox marcado nuevo sin recibo protegido se rechaza; no cae al contrato legado. Un GET sin recibo verificable no autoriza reenvío. No hay migración/backfill, limpieza ni reparación automática.
7. Dominio de auditoría `FP_TRANSFERENCIA_DIRECTA_CTX_MIN_V1` separado de cuentas/metas, sin aceptar contextos cruzados ni divulgar IP/UA/token/clave en el recibo público. Nuevas llamadas HTTP capturan contexto del servidor; no del body. Auditoría interna/legada conserva sus límites.

Código principal: `transferenciaDirectaPersonal.service.js`, `models/transferenciaDirectaPersonal.model.js`, integración en `patrimonioPersonal.service.js`, `verificacionTraspasosCuentaPersonal.service.js` y rutas personales. Sin cambios de interfaz/HTML/cache ni dependencias.

## Respaldo y permisos: alcance ampliado, operación pendiente

La política insert-only pasa de27 a28 colecciones e incluye transferencia directa. Manifiesto BSON V34 pasa de46 a47, anexando la colección sin cambiar el orden histórico; conserva V33/46, V32/45 y versiones anteriores. Cifrado AES-GCM/AAD y prohibición de restaurar sobre destino ocupado conservados. Prueba nueva V34 verifica compatibilidad V33 sin inventar documentos ausentes. Se mantienen controles de mutación y aislamiento; los assertions de cardinalidad se actualizan para exigir la colección adicional, no para omitir protección.

Los fixtures Mongo independientes esperan init del nuevo modelo en base aislada. Provisionador administrativo descubre el modelo por manifiesto; no se ejecutó en producción. **Requisito operativo exacto pendiente:** crear colección/índices con credencial administrativa separada y verificar con credencial de aplicación find/insert/listIndexes permitidos y UPDATE/DELETE denegados, incluirla en backup independiente/retención y restauración aislada real. Sin esa evidencia no hay compatibilidad operativa confirmada ni autorización final de despliegue.

## Evidencia reproducible

| Comprobación | Resultado |
| --- | --- |
| Transferencia/contrato/GET/auditoría + core/regresión/privilegios/backup | 172/172 aprobados;18 casos nuevos totales (17 módulo,1 backup) |
| Suite completa del módulo | 1666 total;1657 aprobados;9 omitidos por integración local no configurada;0 fallos/cancelaciones |
| `npm run ci:personal` | 353 total;349 aprobados;4 omitidos;0 fallos/cancelaciones en reintento confirmado |
| HTML/cache/aislamiento/reintento de lectura | 11/11 aprobados |
| Sintaxis servicios/modelo/rutas/helpers y diff--check | Aprobados |

`transferenciaDirectaRecuperable.test.js` ejercita función transaccional real con modelos/sesión sustituidos: una aplicación, GET/replay sin clave actual, UUID conflictivo, otro dueño, rollback outbox/recibo, transporte ausente/adulterado, registro nuevo sin recibo, legado intacto, índice ausente, cadena, frontera/overflow, HTTP estricto/redacción/no-store, dominio privado y fecha integrada a conciliación. No acredita réplica Mongo, permisos o concurrencia reales.

Un ensayo general tuvo status null en el subproceso de auditoría de instalación; el dirigido pasó3/3 y `ci:personal` completo pasó después sin modificar código, aserciones ni timeout de instalación. Se conserva el fallo de ensayo como límite de repetibilidad local; no se presenta ese intento como aprobado. La suite completa del módulo finalizó en173808ms, sin cancelaciones; sus resultados son locales, no CI GitHub.

Se corrigieron fallos iniciales de integración: dominio nuevo no incluido aún en whitelist, assertions de cardinalidad antiguos y assertion de replay ligada al antiguo lookup de outbox. Se preservaron rechazo de dominio desconocido/contextos cruzados, cardinalidad completa, delta/rango/propietario y pruebas de replay; se adaptó el assertion al lookup protegido y comparación de contrato. También se conservó el mensaje400 de cuentas diferentes exigido por regresión. No se desactivaron gates ni se acortaron casos.

`helpers/transferenciaDirectaAutorizada.js`, invocado desde el caso autorizado existente, prepara prueba con rol restringido: misma UUID concurrente aplica una vez; UUID distintos con fondos insuficientes no sobregiran; GET sin clave actual; ajeno404; UPDATE real de recibo denegado; transporte sintético ausente/adulterado bloquea GET/replay/HOME/conciliación; ancla posterior conserva total1500; rollback de ambas fuentes ante fallo de outbox/recibo. Solo se modifica/restaura transporte de fixtures propios aislados. Marcador `FP_TRANSFERENCIA_DIRECTA_RECIBO_MONGO`. **No ejecutado/acreditado localmente**; queda pendiente CI propia. Backup V34 preparado para ensayo aislado en helper existente, sin nuevas métricas RPO/RTO operativas inventadas.

## CI, liberación y siguiente paso

REST Actions sin filtro del padre devuelve total_count0; causa desconocida. CI verde debe pertenecer al SHA publicado, no a ancestros. No se encontró capacidad autenticada de dispatch para una ejecución ausente. No se cambia base/estado del PR, gates, cuotas ni timeout para provocar apariencia de aprobación. Merge-tree del padre con base produce su mismo árbol; API mergeable=false no se resuelve reescribiendo historia.

1. Reabrir instrucciones, este informe/matriz, HEAD/base/389/407 y CI exacta del lote. Exigir3workflows/13jobs, Mongo110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones, incluyendo nuevo marcador de transferencia directa, política28 y backupV34/47. No atribuir evidencia nueva si Actions no corre.
2. Próximo bloque: ciclo explícito de anulación/restauración de transferencias mediante eventos compensatorios append-only, consentimiento/propietario, clave estable, transacción/recibo y protección de conciliación; preservar transferencia original y prohibir doble reverso. No usar UPDATE del recibo ni eliminar transporte para corregir.
3. Continuar después reservas/aportes/retiros de metas con evidencia propia y sin duplicar Disponible Hoy; la meta declarada no segrega fondos. Capacidad/archivo recuperable de estas nuevas cadenas deberá revisarse sin purga.

Siguen pendientes reales #407/custodio/anclas/auditoría independientes, backup durable independiente/retención/accesos/credenciales/restauración/RPO-RTO operativos, permisos/índices/migración/configuración efectivos, dispositivos/Safari/carga/seguridad/compatibilidad/informe final. El hash no demuestra por sí solo ausencia de un administrador capaz de reescribir todo. No certifica operación bancaria ni un millón de usuarios.

Sin merge/Render/main/Empresarial/Blushéa, datos reales, migraciones productivas, costos o servicios nuevos. Tarea activa con bloques independientes pendientes.

## Checkpoint publicado r158

Código `164a0e4de2bf6e89e1d1d8c3803471cf4a50e3e9`; árbol local/remoto idéntico `d533b8edbbc8aef3899b36bf5d03f50a6971c5bb`; padre `3115133f0093de2fd8e4df80e26650c0553e0e56`. Publicado con expected_sha exacto/force=false; lectura posterior confirma HEAD/base652126a/PR abierto sin integrar. Actions REST sin filtro de evento para este SHA devuelve total_count0 tras publicar: **CI propia pendiente**. El checkpoint documental descendiente requiere CI propia también. No se atribuyen Mongo/Chromium nuevos ni recuperación operativa independiente como aprobados. Colección/3índices/rol de aplicación28/backupV34-47 necesitan evidencia operacional antes de liberar. Siguiente: compensaciones explícitas de transferencia preservando original, según plan anterior. Sin merge ni Render; tarea activa.
