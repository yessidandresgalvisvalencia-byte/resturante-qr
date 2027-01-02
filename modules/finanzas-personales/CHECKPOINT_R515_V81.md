# R515 — Vigencia verificable de un pago de tarjeta

Fecha de trabajo: 2027-01-02, America/Bogota. Alcance exclusivo de Finanzas Personales.

## Fuente y coordinación

- PR #389 abierto y sin integrar; rama `integration/fp-hormiga-clasificacion-credito-v81`.
- HEAD fuente comprobado: `249ec4178db9086789dff64ef19049f4f35f23b6`.
- Base `feature/finanzas-personales`: `1bc33d8518ef7f3d319f98126cbc87540a47fba4`.
- #407 sigue abierto, actualizado por última vez el 2026-10-21T00:54:19Z. No se recibió nueva evidencia externa.
- CI del HEAD fuente: Seguridad push 53299722906, Seguridad PR 53299725427, Gate 53299725485 y V81 PR 53299725473, todos correctos. No se atribuye al HEAD fuente un V81 push no observado.
- Publicar exclusivamente los cinco archivos de este lote, mediante árbol del HEAD remoto y actualización con `expected_sha`; detener ante un HEAD distinto. No publicar el árbol local acumulado.

## Bloque acotado y criterios de aceptación

Se implementa una consulta de solo lectura: `GET /tarjetas/:deudaId/pagos/:solicitudId/vigencia`. Es un bloque de consulta de evidencia; NO completa el flujo de confirmación del extracto descrito en `CONFIRMACION_CICLO_EXIGIBLE_TARJETA_V81.md`.

1. Propietario obtenido de la autenticación personal; tarjeta y referencia originales exactas. Compra, ausencia, otro dueño u otra tarjeta no entregan el pago.
2. Dentro de una sola transacción de lectura `snapshot`/`primary`: verificar recibo y fuentes originales, cadena compensatoria completa y cursor, vínculo de tarjeta y todos los recibos de ejecución/outbox del movimiento. No basta comprobar el último retorno si la anulación anterior carece de evidencia.
3. Mostrar `estadoEnInstantanea` ACTIVA/ANULADA y monto COP entero: original si activo, cero si anulado. Una restauración válida recupera la misma contribución, sin registrar otro pago.
4. La versión de contexto conserva recibo y cursor de fuentes/compensaciones. Una escritura posterior exige nueva consulta; este resultado no es una autorización para una escritura futura ni una certificación bancaria.
5. No crear registros, tocar saldos, insertar eventos ni modificar originales. Las lecturas repetidas y reintentos conservan el estado. Fallos, índices ausentes, TTL o evidencia corrupta impiden confirmar el resultado.
6. HTTP rechaza filtros, usa `Cache-Control: private, no-store, max-age=0` y responde con error genérico, incluso si el error interno trae `statusCode`. No expone contexto privado de auditoría.

## Implementación e integración

- Se reutiliza la carga y verificación de ciclos de `cicloTarjetaPersonal.service.js`; no se crea una segunda lógica de compensación ni nuevas colecciones.
- `consultarVigenciaPago` verifica cada recibo de anulación/restauración, además de la cadena y el original. Devuelve explícitamente `afectaCaja:false`, `autorizaCompra:false`, `certificaCiclo:false` y `certificaVerificacionBancaria:false`.
- Ruta personal integrada con autenticación existente; no hay acción de aplicación financiera ni desbloqueo de Disponible Hoy.
- El ensayo existente `tarjetaControlAutorizado.js` incluye consultas originales/anuladas/restauradas y el handler HTTP sobre Mongo con rol restringido; contrasta fotos completas antes/después y aislamiento. Solo usa documentos sintéticos de la base aislada que ya autoriza el fixture. No provisiona ni cambia roles por su cuenta.

## Evidencia local y CI pendiente de publicación

- Node 20.20.2 mediante `npm exec --yes --package=node@20 -- node --test ...`.
- Grupo dirigido: `vigenciaPagoTarjeta.test.js`, `cicloTarjetaPersonal.test.js`, `tarjetaHistorialCiclo.test.js`, `tarjetaHistorialCierres.test.js`, `tarjetaRetencionRecibos.test.js`: **55/55, 0 fallos, 0 omitidas; 2335.47415 ms**.
- Los ocho casos nuevos incluyen pago original/anulación/restauración, dueño/tarjeta/tipo, entrada/copia antes de await, índices/TTL/cierre de sesión, corrupción de originales/cadena/cursor, recibo histórico ausente aun tras restauración, reintento y operación posterior, y contrato HTTP/redacción.
- Comprobación de sintaxis sin errores para servicio, rutas y helper Mongo.
- No hay `mongod` ni Docker locales; no se afirma ejecución Mongo local. El ensayo real corresponde a `mongo-privileges-v81` del CI existente y debe confirmarse para el SHA publicado. Resultados posteriores y SHA definitivo se registran en el PR #389, enlazando este checkpoint, sin heredar el CI del padre.

## Límites, bloqueos y siguiente paso recuperable

La consulta conserva una instantánea por petición, no garantiza que un pago permanezca activo después de responder. No asigna pagos a extractos, no impide reutilizarlos entre extractos y no comprueba montos mínimos/totales contra un banco. Ninguna de estas limitaciones se convierte en permiso para gastar. No cambia el guard conservador de vencimiento de hoy ni certifica ciclos anteriores por el mero paso del calendario.

Siguiente paso: comprobar HEAD y CI exactos de este lote; revisar el contrato R513 y construir la declaración de ciclo con mínimo/total y selección de originales, reserva de referencias sin reutilización, revisiones/CAS, idempotencia y recibo append-only. La confirmación debe releer esta evidencia dentro de SU transacción de escritura; nunca confiar en el GET anterior. Antes de añadir colecciones, extender índices, roles, respaldo, cuarentena y restauración aislada; después completar API/interfaz y pruebas normales, fallos, carreras y compensaciones. No contar componentes aislados como el flujo completo.

Siguen pendientes las evidencias reales de #407: roles productivos y separación administrativa, custodio independiente, backup independiente/retención/restauración con RPO/RTO medidos, aceptación operativa de dispositivos, compatibilidad compartida y verificación final de Render. No se ha integrado a `feature/finanzas-personales`, modificado `main`, desplegado Render ni alterado datos reales. No se cambian gates, presupuestos, timeouts, servicios ni costos. No se afirma seguridad absoluta ni recuperación garantizada.
