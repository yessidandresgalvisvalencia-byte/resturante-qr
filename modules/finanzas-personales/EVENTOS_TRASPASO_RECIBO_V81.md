# Eventos financieros de traspaso en recibo protegido — r156

2 de diciembre de2026, Colombia. Padre real `c8a5bb8e70e224192fbafe5451fb18a8ce6f1f82`, árbol `86b157123e2e2523142b7da9a8eccf2b06709c81`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue y sigue abierto con4comentarios. Instrucciones disponibles, matriz y checkpoint r155 revisados; sin AGENTS.md versionado encontrado. No se usó 649ccda como HEAD.

## Hallazgo, alcance y aceptación

El recibo anterior de traspaso capturaba cuentas posteriores y referencias, sin registrar explícitamente el importe/débito/crédito y saldos anteriores como evento financiero. El outbox sigue siendo transporte mutable. Se seleccionó un bloque de nuevas escrituras/recibo/recuperación, validado localmente; CI exacta y Mongo autorizado aún pendientes. No es cierre completo de ahorro ni de #407.

- `eventoTraspasoConversacionalPersonal.service.js` define `FP_TRASPASOS_RECIBO_V1`: propietario, item original, tipo, importe exacto, ambas cuentas/nombres/saldos antes y después, fecha de movimiento/registro y referencia/hash de payload outbox. Rechaza coerción, overflow, cuenta/propietario distintos, fechas inválidas/futuras y deltas que no conservan el traspaso. Mantiene la unidad monetaria entera usada por el módulo, sin conversiones de escala.
- Cada aprobación encadena sus traspasos por hash anterior/actual desde génesis; no encadena otras aprobaciones. Verificación liga todos los traspasos seleccionados al original, resultado, fuentes, dueño, item y orden, y detecta omisión, repetición y reordenamiento. No confundir esta cadena local con un ledger global o un ancla externa.
- Aprobación conversacional crea el evento desde las fotografías leídas y resultados reales de ambas actualizaciones. Conserva transacción snapshot/majority, clave/índices/recibo existentes y validación r155 de dirección/cuentas explícitas. Evento queda embebido en `resultado.operaciones` del recibo original, colección `fin_recibos_aprobacion_personales_v1`, ya incluida en política insert-only/backup; no se crea otra colección ni se altera esquema/rol/índice. No equivale a verificar permisos efectivos productivos.
- Antes de insertar el recibo y al consultar/repetir, verifica outbox por propietario/eventId en la misma sesión y comprueba agregado/payload contra el evento. Ausencia/adulteración bloquea sin reparar ni repetir caja. Cambios legítimos de estado/intentos/publicación no invalidan evidencia financiera.
- GET de recibo entrega eventos al dueño con alcance `ESTA_APROBACION` y `certificaSaldoActual:false`, como copia sin alias. Conserva redacción/contexto privado existentes. Los nuevos eventos no se convierten en ingreso/gasto ni reserva de meta.
- Recibos antiguos sin marca conservan exactamente su hash/contrato, sin backfill ni eventos inventados. Nueva escritura de traspaso sin evento se rechaza aunque el legado siga legible. No se afirma que un recibo legado pruebe saldos anteriores u outbox íntegro: esa información puede no haberse capturado.

Archivos funcionales: `services/eventoTraspasoConversacionalPersonal.service.js`, `aprobacionConversacional.service.js`, `reciboAprobacionPersonal.service.js`. Sin UI/HTML/cache/dependencias nuevas. La ruta de recibo existente recupera los eventos del nuevo contrato; no exige almacenamiento local nuevo.

## Verificación trazable

| Verificación | Resultado definitivo |
| --- | --- |
| `eventoTraspasoRecibo.test.js` + cuentas explícitas + recibo | 33/33 aprobados;14 casos nuevos |
| Módulo `node --test test/finanzas-personales/*.test.js` | 1631 total;1622 aprobados;9 omitidos por integración local no configurada;0 fallos/cancelaciones |
| `npm run ci:personal` | 353 total;349 aprobados;4 omitidos;0 fallos/cancelaciones |
| HTML/cache/aislamiento/reintento de lectura | 11/11 aprobados |
| Sintaxis servicios/pruebas cambiadas y diff--check | Aprobados |

Las pruebas cubren fronteras monetarias BigInt, fotos/deltas, hashes recalculados con semántica inválida, cadena local, omisión/duplicado, fuentes/identidad, escritura sin outbox verificable, recuperación sin reparar, compatibilidad histórica y copia del resumen. Un primer ensayo dirigido detectó que el doble de la función de aprobación solo admitía una dependencia; se amplió con el servicio real de eventos y fotografías completas. Se conservaron las aserciones de dirección, cuentas, débito/crédito y único outbox. No fue una aprobación de Mongo.

Compatibilidad comprobada compilando el archivo de recibo del padre real y comparando su hash/verificación con el código actual para el fixture legado sin marca: `22de0b1e50c54530a1e5d5b458a04395e2a431d3fdefe44fb21885c87e550144`, idéntico. No se reescribió el archivo de origen para el ensayo.

El helper autorizado `test/finanzas-personales/helpers/transferenciasConversacionalesAutorizadas.js` ahora verifica evento persistido/fotos en recibo, GET/replay tras respuesta perdida, outbox sintético sin referencia o con payload alterado rechazado sin modificar recibo/caja, rollback por fallo de recibo además de outbox y carrera conservando total. Solo altera y restaura outbox de su fixture en replica set aislado, nunca producción; conserva snapshots de recibos también. Marcador ampliado `FP_TRASPASO_CUENTAS_EXPLICITAS_MONGO`. Integrado al caso existente, **no ejecutado/acreditado en esta sesión local**. Se mantienen Mongo110/Chromium33, timeout/cuotas y gates; no se atribuyen resultados de ancestros.

## Límites y bloqueos reales

REST Actions del padre sin filtro de evento devuelve total_count0. Herramientas disponibles permiten lectura/reintento de jobs existentes, no dispatch autenticado de una ejecución ausente. Causa desconocida; no hay CI verde propia. No se cambian eventos/base/estado de PR ni gates para forzar apariencia de preparación.

Este bloque protege el registro de nuevos traspasos conversacionales en el recibo ya append-only según política de aplicación. No demuestra permisos productivos, custodia independiente, imposibilidad de reescritura por administradores, recuperación física garantizada, cadena global, cobertura de todas las transferencias ni reservas de metas. `patrimonioPersonal.transferir` sigue requiriendo revisión de evidencia durable propia. HOME/conciliación todavía necesitan integrar estas fuentes protegidas al diagnóstico por cuenta; verificar un recibo no verifica automáticamente toda la caja.

Siguen pendientes #407/custodio/anclas/revisión independientes reales, backup durable independiente/retención/accesos/credenciales separadas y restauración operacional aislada con RPO/RTO reales, roles/índices/migración/configuración efectivos, dispositivos/Safari/carga/seguridad/compatibilidad e informe final. Sin esos criterios y CI exacta no se integra ni despliega.

## Siguiente paso recuperable

1. Releer instrucciones, este informe/matriz, HEAD/base/389/407 y CI exacta de los SHA del lote. Publicar con expected_sha fresco/force=false y árbol local/remoto coincidente. CI requerida:3workflows/13jobs, Mongo autorizado110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones, con marcador nuevo de traspasos.
2. Priorizar diagnóstico y conciliación por cuenta: cotejar traspasos nuevos contra recibos protegidos y detectar transporte ausente/adulterado antes de aceptar anclas que pudieran liberar Disponible Hoy. Conservar legados, devolver incertidumbre verificable sin inferir fondos ni reparar automáticamente. Probar saldos posteriores legítimos sin duplicación y carrera con conciliación.
3. Extender después evidencia durable a transferencia directa y diseñar reservas/aportes/retiros de metas recuperables, sin duplicar liquidez/caja ni inventar historia. La mera meta declarada no reserva dinero.
4. Avanzar en bloques independientes mientras CI/operación sigan pendientes. No declarar certificaciones ni superioridad absoluta.

Sin merge/Render/main/Empresarial/Blushéa, datos reales, migración, costos o servicios nuevos. Tarea activa.

## Checkpoint de publicación r156

Código publicado `278916f711ba796eed231dd24495df0836305852`, árbol local/remoto idéntico `315590b2d76b1403d419b4766c65f0108f11f98b`, padre `c8a5bb8e70e224192fbafe5451fb18a8ce6f1f82`. Actualización de integration con expected_sha exacto/force=false; lectura posterior confirma HEAD y base652126a, PR abierto/sin integrar. Actions REST sin filtro para este SHA devuelve total_count0 tras publicar: CI propia pendiente. No se cuenta Mongo/Chromium nuevo como aprobado ni bloque remoto completo. El descendiente documental exige CI propia también. Próximo paso: diagnóstico/conciliación por cuenta con estas fuentes protegidas, según plan anterior. Sin merge ni Render; tarea activa.
