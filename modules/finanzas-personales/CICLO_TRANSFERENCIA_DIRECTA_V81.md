# Anulación y restauración de transferencia directa — r161

2 de diciembre de 2026, Colombia. Exclusivamente Finanzas Personales. Padre real `9e3993bc27ae031f050d656051127609a4a25f4a`, árbol `d5f57873962bc81f054d972af9bb3e4f90cb82eb`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR #389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto con cuatro comentarios. Instrucciones, matriz e informe r160 revisados; no AGENTS.md versionado encontrado. HEAD se obtuvo de GitHub, no del649ccda indicado como antecedente.

## Bloque y alcance de aceptación

Un bloque candidato de API/persistencia/recuperación implementado y validado localmente: ciclo explícito de transferencia directa con compensaciones insert-only, consentimiento, aislamiento, versión, idempotencia, transacción y reserva verificable de capacidad para restaurar. **No incluye todavía controles de anular/restaurar en la interfaz** y no se presenta como entrega final ni aceptación remota. Ese trabajo queda prioritario con criterios abajo.

Solo aplica a transferencias con recibo protegido r158. Una transferencia legada sin ese original no recibe recibo retrospectivo ni se infiere desde outbox; estado/cambio devuelven404 si no hay original propio verificable. No hay migración, backfill, eliminación, actualización de recibos ni reparación automática.

## Contrato por propietario JWT

| Ruta | Contrato |
| --- | --- |
| `GET /transferencias/:externalId/estado` | Sin filtros. Estado lógico reconstruido: anulada, revisión, versión actual, hash de última anulación, original y último recibo. No certifica saldo actual. `no-store` también antes de autenticación. |
| `POST /transferencias/:externalId/anular` | Header `Idempotency-Key`: UUIDv4 estable; body exacto `{confirmacion:true,motivo,versionTransferencia}`. |
| `POST /transferencias/:externalId/restaurar` | Mismo header; body exacto anterior más `anulacionHash`, que debe identificar la anulación vigente. |
| `GET /transferencias/recibos/:externalId` | Ruta r158 existente; para recuperar una compensación se usa como externalId el UUID estable de esa solicitud. Devuelve recibo histórico, no estado actual. |

Motivo entre8 y240 caracteres, sin espacios extremos ni controles; confirmación booleana real, versión/hash hex64 y UUIDv4, sin coerción ni campos extras. Propietario y referencias se validan/canonizan antes de esperar; la solicitud se copia antes de abrir sesión. El contexto de auditoría proviene del servidor y conserva dominio privado de transferencia; no se acepta desde el body. Respuestas201 en aplicación nueva y200 en replay; errores internos se redactan. GET y replay no consumen revisión de admisión.

## Criterios implementados

1. Campo opcional inmutable `ciclo` en la **misma** colección `fin_transferencias_directas_personales_v1`. Contiene versión `FP_CICLO_TRANSFERENCIA_V1`, tipo, UUID/hash del original, hash de referencia y consentimiento/motivo/versión. Cada efecto es un INSERT adicional con la estructura r158 de solicitud, fotografías de ambas cuentas, delta exacto, outbox, fecha, secuencia/hash y auditoría. Anular debita la cuenta destino original y acredita la origen; restaurar hace el movimiento original. Nunca se cambia el original ni se vuelve a sumar un recibo a caja.
2. El hash y payload incluyen ciclo **solo cuando existe**. Originales anteriores sin campo mantienen hash/contrato; modelo defaultundefined evita inventar marca. La reconstrucción vincula cada compensación con un original anterior propio, importe/cuentas exactos, versión/hash anteriores, fecha no anterior y alternancia anular/restaurar. No permite usar otro ciclo como original, doble reverso, doble restauración o versión obsoleta aunque se recalculen hashes locales.
3. Escritura de ambos saldos con filtros de entero seguro/rango y reconciliación pendiente, outbox y nuevo recibo en una misma transacción snapshot/majority/primary. Verifica ciclos de cuentas y fuentes propias activas COP. La lectura r159 del documento persistido y el transporte sigue dentro de esa transacción. La admisión r160 comparte revisión canónica por dueño con escrituras directas/conversacionales: conflictos o fallos revierten todo, incluido cursor. Mongo real/concurrencia necesita acreditación propia.
4. Misma clave/target/tipo/body devuelve el recibo histórico sin repetir efectos, aun después de una restauración posterior; no se confunde con estado vigente. Clave con otro contrato409. Versiones/estado cambiados exigen consultar otra vez; nuevas claves no eluden doble reverso. UUID de original/ciclo no se puede reutilizar con otros datos. Outbox nuevo usa SHA256 con namespace/propietario/UUID para identidad estable; **no es autenticación ni firma de custodia**. La autoridad proviene de JWT, transacción, permisos y fuentes verificadas. El HMAC de transferencias originales r158 no se altera.
5. Reserva derivada de fuentes: cada original actualmente anulado exige **un cupo adicional** en límite directo y combinado1000, y **1MiB adicional** para su recibo futuro y1MiB para su transporte, dentro de16MiB por conjunto. El documento/transportes nuevos tienen límite individual1MiB, incluido el ObjectId/defaults del documento persistido; si lo exceden se revierte. La metadata de bytes surge de la misma lectura nativa; no sustituye los originales. La admisión de toda transferencia/aprobación impide consumir reservas ajenas. Restaurar añade una fila y libera su reserva; en frontera998/anular999/restaurar1000 cabe sin podar. Si no cabe la reserva, la anulación completa se revierte y el original sigue activo.
6. Guardia HOME/conciliación incorpora automáticamente la fecha protegida de cada compensación por ser otra fila directa. Ambas cuentas quedan pendientes; un ancla posterior debe acreditarse, sin inventar saldo actual. El estado lógico se reconstruye leyendo originales y efectos; no es una bandera mutable sobre el original.
7. Misma política28colecciones/backupV34con47 e índices existentes, sin nuevas colecciones, dependencias o provisión productiva. El manifiesto BSON conserva el campo opcional; no se cambian AES-GCM/AAD, retención o prohibición de restaurar sobre destino ocupado. Se deben verificar validadores Mongo/roles/compatibilidad de instancias antes de desplegar el campo nuevo.

Código principal: `cicloTransferenciaDirectaPersonal.service.js`, integración en servicio/modelo de transferencia, admisión/guardia y rutas personales. No cambia HTML/cache ni el asesor C1/C2/C3 o la fórmula Disponible Hoy.

## Evidencia local

| Comprobación | Resultado |
| --- | --- |
| Suite nueva `cicloTransferenciaDirecta.test.js` | 19/19 aprobados;6658ms |
| Regresión dirigida directa/admisión/conciliación | 48/48 aprobados |
| Suite completa del módulo, final | 1698 totales;1689 aprobados;9 omitidos;0 fallos/cancelaciones;33433ms |
| `npm run ci:personal` | 353 totales;349 aprobados;4 omitidos;0 fallos/cancelaciones;3201ms de suite |
| Backup y política de privilegios | 46/46 aprobados |
| Sintaxis servicios/modelo/rutas/helpers y diff--check | Aprobados |

Diecinueve casos nuevos cubren: flujo normal anular/restaurar y nuevo ciclo, originales literales, GET/estado, replay antiguo tras restauración, cuerpo/versiones/clave conflictivos, doble reverso, propietario ajeno, ciclo como original, saldo insuficiente/overflow, fondos gastados antes de restaurar, rollback outbox/recibo, reserva de cupo y bloqueo de consumidor directo/conversacional, reserva de bytes en ambos conjuntos, referencia adulterada con hashes/payload recalculados, hash legado intacto/propiedad immutable, copia de solicitud antes de await y HTTP JWT/no-store/redacción, además del límite individual al añadir ObjectId en persistencia. La guardia y servicio de admisión/ciclo/registro se ejecutan reales contra modelos/sesión sustituidos. No equivale a prueba de réplica Mongo.

Caso BSON/cifrado: tres recibos (original, anulación, restauración) y sus tres transportes atraviesan el paqueteV34 y AES-GCM; se verifica cada hash/payload y estado lógico recuperado. Se reforzó incluyendo también BSON del transporte y pasó dirigido1/1. Es recorrido en memoria del formato, **no backup independiente durable, prueba de retención/acceso ni restauración operacional**. Otros conjuntos del manifiesto están vacíos en ese fixture; no se atribuye recuperación integral de usuarios reales.

Primer ensayo HTTP falló porque la prueba buscaba middleware por nombre `auth` cuando el export real es `personalAuth`; se cambió a comparar identidad de función, conservando la exigencia de no-store antes de JWT. Pruebas nuevas y suite general se repitieron sin desactivar gate, assertion, límite o timeout. Los resultados locales con omisiones se registran como tales.

## Mongo real preparado, aún pendiente

Helper autorizado existente añade marcador `FP_CICLO_TRANSFERENCIA_DIRECTA_MONGO`: usuario propio sintético, misma clave concurrente de anulación aplica una vez; dos claves de restauración sobre misma versión tienen un solo ganador; fuentes originales iguales, total1500, replay viejo después de restauración sin efectos y dueño ajeno404. Otro caso del helper combinado con999 originales exige rechazo de anulación por falta de cupo de restauración, sin saldos/filas/cursor nuevos; después conserva su carrera entre rutas/cuentas disjuntas.

Estas aserciones se invocan dentro del caso Mongo autorizado ya existente, sin variar cardinalidad110 ni Chromium33 y sin omitir permisos insert-only, transacciones o carreras previas. **No se ejecutaron/acreditaron aquí**. También queda acreditar ensayo Mongo de reservas de bytes y restauración de formato con roles reales. Ningún fixture toca datos de usuarios reales; la generación de historia sintética no es una migración.

## Límites y liberación

La reserva comprueba cupos y bytes dentro del protocolo y snapshot verificados. Una restauración puede rechazarse si falta saldo, una cuenta estar retirada, existir corrupción, indisponibilidad o privilegios incorrectos. El outbox mutable puede crecer/cambiar después; su capacidad futura y archivo verificable requieren operación/carga independientes. Tampoco certifica un administrador incapaz de reescribir conjuntamente todas las fuentes: custodia/anclas independientes siguen imprescindibles. No se certifica seguridad absoluta, pérdida imposible ni capacidad de un millón de usuarios.

Campo nuevo requiere confirmar validadores Mongo e instancias compatibles; una versión antigua no debe operar simultáneamente ignorando el ciclo/reservas. Historias previamente fuera de capacidad o legados sin recibo se bloquean/conservan; no se recortan ni se inventa migración para continuar. Interfaz y recuperación de solicitudes de ciclo frente a respuesta perdida siguen pendientes. No se despliega API parcial.

Actions REST exacta del padre, sin filtro de evento, devuelve total_count0, sin causa determinada. La restricción del conector al catálogo de workflows/ausencia de dispatch autenticado sigue sin permitir recuperar esa CI. Se verificará cada SHA publicado; no se hereda verde de ancestros, cambia base/estado del PR, incrementa costo o desactiva gate para simular aprobación.

Siguen bloqueos #407/custodio/anclas/auditoría independientes reales; backup durable independiente/retención/accesos/credenciales separadas/restauración aislada/RPO-RTO; roles/índices/validadores/migración/configuración efectivos; CI exacta, seguridad/dispositivos/Safari/carga/compatibilidad e informe final. Sin todo ello no se integra a feature ni despliega. Sin Render parcial/main/Empresarial/Blushéa, datos reales, borrados/restauraciones/migraciones productivas o servicios/costos nuevos.

## Plan versionado y siguiente paso

1. Reabrir este informe/matriz; comprobar instrucciones, HEAD/base/389/407 y CI exacta. Exigir3workflows/13jobs, Mongo110/110, Chromium33/33 sin fallos/omisiones/cancelaciones y marcadores nuevos; documentar falta de runs sin inventar resultados, continuar pendientes independientes.
2. Interfaz del ciclo: mostrar estado/original/historial y confirmación explícita; capturar motivo/versión/hash de anulación antes de enviar. Persistir propietario/target/tipo/body/UUID antes del POST, conservar ante timeout y consultar **GET del recibo de ese UUID** antes de decidir reintento; GET de estado no prueba qué solicitud propia ocurrió. Prohibir duplicar reenvío con nueva clave, mezclar sesiones o borrar pendientes; restauración idempotente accesible al dueño con conflicto/insuficiencia comprensibles. Escapar motivos/textos y aclarar saldo histórico/reconciliación pendiente. Pruebas DOM, fallo de almacenamiento/red, aislamiento y dispositivos antes de liberar.
3. Metas: reservas/aportes/retiros sin duplicar Disponible Hoy; archivo/paginación verificable de cadenas sin perder fuentes. Obtener evidencia operativa/independiente real antes de cierre de #407, merge y despliegue final.

Un bloque de API candidato no cierra la aceptación global. Tarea activa con trabajo independiente; SHA, árbol, lease y CI remota se consignan en checkpoint descendiente.

## Checkpoint publicado r161

Código `eab53619f1d29921f3009291a2c73d873094e8f4`; árbol local/remoto idéntico `92290bd9163c5c7c8f09b16ca6322f223bf790c2`; padre `9e3993bc27ae031f050d656051127609a4a25f4a`. Publicación fast-forward con expected_sha exacto/force=false; lectura posterior confirma HEAD/base652126a/PR389 abierto y sin integrar. Actions REST exacta sin filtro devuelve total_count0: **CI propia pendiente**, sin causa atribuida. Este checkpoint documental descendiente requiere CI propia también. No se atribuyen ejecuciones Mongo/Chromium nuevas, interfaz terminada, backup independiente o recuperación operacional. Siguiente: interfaz de ciclo con diario persistido antes de POST y consulta del recibo propio del UUID ante respuesta perdida, según plan anterior. #407/criterios independientes y operativos siguen abiertos. Sin merge ni Render; tarea activa.
