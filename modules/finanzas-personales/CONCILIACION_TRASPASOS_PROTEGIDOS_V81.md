# Conciliación y caja frente a traspasos protegidos — r157

2 de diciembre de2026, Colombia. Padre real `913fc651f9fa9e7ff82574d398177ea38d2dd3df`, árbol `0c3f31baf80402facfde3120e13ac255ad4cd456`; base `feature/finanzas-personales`: `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue, abierto con4comentarios. Se revisaron instrucciones disponibles, matriz e informe r156; no hay AGENTS.md versionado encontrado. No se presupuso HEAD649ccda.

## Bloque y criterios de aceptación

La conciliación anterior consultaba outbox mutable para detectar traspasos posteriores al saldo declarado. La evidencia protegida r156 aún no participaba en esa decisión ni en el snapshot patrimonial que alimenta HOME/Disponible Hoy. Un bloque candidato implementado y validado localmente; Mongo/Chromium/CI propios siguen pendientes.

1. Leer recibos propios completos por snapshot, comprobar hash/contrato de cada uno y verificar todos los eventos r156 contra outbox propio en una lectura agrupada. Transporte ausente/duplicado/ajeno/adulterado y recibos corruptos se rechazan sin omitir, reparar ni escribir fuentes.
2. Usar la fecha de registro protegida de cada cuenta, además de la comprobación previa existente de outbox/movimientos. Una nueva ancla debe ser estrictamente posterior; no basta modificar createdAt del transporte ni usar la fecha antigua del movimiento declarado.
3. Antes de aplicar una conciliación se comprueba evidencia en la misma transacción. Replay verifica evidencia, pero no vuelve a aplicar saldo ni exige que la fecha histórica sea posterior a movimientos nuevos. Fallo de evidencia no llega al aplicador ni inserta evento.
4. `conciliacionCuentaPersonal.verificarCuentas`, utilizado por `patrimonioPersonal.snapshotEnSesion` y HOME, exige esa evidencia y rechaza cuentas originales ausentes/ajenas o anclas anteriores al traspaso que se presenten como conciliadas. Pendientes de conciliación conservan sus cifras registradas como pendientes; una ancla posterior legítima no vuelve a sumar el traspaso. No se recalcula saldo desde fotografías históricas ni se inventa un disponible alternativo.
5. Lectura limitada a500 recibos propios,1000 eventos y16MiB de evidencia; cursores batch1/50, máximo5000ms por consulta, índices existentes por usuario/solicitud y eventId. Al exceder capacidad falla cerrado, sin poda automática ni subtotales. Cursores se cierran también al fallar; errores internos de lectura se redactan como503. Estos límites son finitos, no acreditan escala ilimitada.
6. Legados sin marca permanecen contados aparte, sin evento/corte inventado ni backfill. La revisión no certifica su historia ni un outbox legado perdido. La conciliación explícita sigue siendo una declaración del usuario, no confirmación bancaria externa.

Código: `services/verificacionTraspasosCuentaPersonal.service.js` y cuatro líneas de integración en `services/conciliacionCuentaPersonal.service.js`. Sin endpoint nuevo, cambios UI/HTML/cache, dependencia, esquema, colección, rol, índice ni migración de aplicación. Los tres fixtures Mongo independientes de `test/gruk/` ahora esperan `ReciboAprobacionPersonal.init()` al preparar su base aislada; necesitan los índices existentes que se verifican, no se desactiva el control cuando falta la colección. Eso no ejecuta provisión productiva.

## Reproducción y pruebas

Se compiló el archivo de conciliación del padre real en un proceso aislado, con el mismo doble de cuenta/aplicador y una guardia que reporta evidencia ausente. Padre: status200,1 aplicación,saldo800; actual: status409,0 aplicaciones,saldo1000. Se ejecutó sobre objetos sintéticos, no una base productiva; no afirma que el padre hubiera leído la nueva guardia. Demuestra el punto de integración que faltaba. El código del padre no se reescribió.

| Verificación definitiva | Resultado |
| --- | --- |
| Nueva guardia + conciliación + evento/recibo de traspaso | 37/37 aprobados;18 casos nuevos |
| Módulo `node --test test/finanzas-personales/*.test.js` | 1649 total;1640 aprobados;9 omitidos por integración local no configurada;0 fallos/cancelaciones |
| `npm run ci:personal` | 353 total;349 aprobados;4 omitidos;0 fallos/cancelaciones |
| HTML/cache/aislamiento/reintento de lectura | 11/11 aprobados |
| Sintaxis archivos cambiados y diff--check | Aprobados |

`test/finanzas-personales/verificacionTraspasosCuenta.test.js` prueba caso sano, fallos de recibo/transporte, propietario, duplicados, capacidad por recibos/bytes/eventos, fechas, anclas, sesión/índices/cierre de cursores, redacción, integración real de conciliación antes del aplicador, replay sin reponer caja y propagación del fallo por la lectura patrimonial. Modelo/cursores se sustituyen en pruebas unitarias; no acreditan Mongo real ni navegador físico.

El helper autorizado existente de transferencias agrega: snapshot/HOME y nueva conciliación bloqueados ante transporte sintético ausente/adulterado; fecha protegida frente a createdAt sintético anterior; conciliación posterior de ambas cuentas conserva total12000; carrera de aprobación/conciliación conserva7000/5000 con una aprobación y un traspaso. Recibos y snapshots originales permanecen intactos; solo se modifica/restaura transporte del fixture aislado. Marcador `FP_TRASPASO_CUENTAS_EXPLICITAS_MONGO` ampliado. **Preparado, no ejecutado/acreditado localmente:** no se usa como prueba de concurrencia Mongo aprobada hasta obtener CI propia. Se mantiene el número de casos autorizados110 y Chromium33, límites y gates existentes.

## Bloqueos y límites

Actions REST sin filtro de evento para el padre devuelve total_count0. No se encontró resultado de CI de ese SHA ni capacidad autenticada para dispatch de una ejecución ausente. No se convierten checks inexistentes en verde ni se alteran eventos, base/estado de PR o gates. Git merge-tree con base devuelve árbol del padre, sin conflictos de contenido; GitHub sigue mergeable=false. No se reescribe historia por esa discrepancia.

La protección comprende traspasos conversacionales versionados r156 y lecturas/conciliaciones del ámbito descrito. No sustituye un ledger global, custodia independiente, prueba de permisos efectivos o anclas externas. No descubre una eliminación integral de recibos por un administrador capaz de reescribir todos los soportes. Transferencia directa aún usa evidencia de transporte y requiere su contrato durable propio. Reserva/aportes/retiros financieros de metas siguen pendientes: una meta o traspaso no prueban efectivo segregado.

Liberación continúa pendiente por CI exacta, #407/custodio/anclas/revisión independientes reales, backup durable independiente/retención/accesos/credenciales separadas y restauración operacional aislada/RPO-RTO reales, roles/índices/migración/configuración efectivos, dispositivos/Safari/carga/seguridad/compatibilidad e informe final. No se promete recuperación garantizada ni certificación externa.

## Siguiente paso recuperable

1. Reabrir instrucciones, este informe/matriz, HEAD/base/389/407 y CI de ambos SHA publicados. Exigir3workflows/13jobs, Mongo110/110 incluyendo marcador ampliado, Chromium33/33 sin fallos/omisiones/cancelaciones. No heredar CI de ancestros.
2. Revisar transferencia directa en `patrimonioPersonal.transferir`: implementar evidencia financiera durable/idempotente y recuperable que pueda participar en la misma protección de conciliación/caja, preservando replay y originales legados sin backfill ni doble conteo. Probar fallos, carrera, rollback y dueño antes de contar el bloque completo.
3. Diseñar después fondos reservados/aportes/retiros de metas con cuenta propia, evidencia y recuperación, sin duplicar Disponible Hoy. Continuar criterios operacionales independientes con evidencia real autorizada, sin contratar ni aumentar costos.

Sin merge/Render/main/Empresarial/Blushéa, datos reales o reparaciones automáticas. Tarea activa; hay trabajo independiente aunque CI y operación estén pendientes.

## Checkpoint publicado r157

Código `9a7fa54d8631974d06e72f06da95ea1aae19d68e`; árbol local/remoto idéntico `f33d3805ec28a8c5bf137e37a9ea208a60a882bc`; padre `913fc651f9fa9e7ff82574d398177ea38d2dd3df`. Publicado con expected_sha exacto y force=false; lectura posterior confirma HEAD/base652126a/PR abierto sin integrar. Actions REST sin filtro para este SHA devuelve total_count0 tras publicar: **CI propia pendiente**. No se atribuye ejecución Mongo/Chromium nueva ni cierre remoto del bloque. El checkpoint documental descendiente requiere CI propia también. Siguiente: transferencia directa durable/idempotente y protección equivalente de conciliación/caja, según plan anterior. Sin merge ni Render; tarea activa.
