# Tarjeta: confirmación, idempotencia y recibo recuperable — V81, r187

## Corte y alcance

3 de diciembre de 2026, Colombia. HEAD real `c1798ae0f90ac0a7a884ec46c8ac7fe85b857252`, árbol `57f071a601ef156137f8739899ae52da23c48c86`, integración `integration/fp-hormiga-clasificacion-credito-v81`. Base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado; #407 es issue abierto/cuatro comentarios, no PR. Fetch confirma HEAD; merge-tree contra base sin conflictos. Revisados README/matriz/informe r186/instrucciones; no AGENTS.md encontrado en módulo/checkout/ancestros consultados.

Un bloque backend: compras/pagos HTTP de tarjeta requieren confirmación/fecha explícita/clave estable y conservan recibo append-only en la misma transacción del original, deuda, caja y Outbox. Replay y GET verifican recibo/fuentes sin reejecutar efectos. No completa todavía interfaz/diario recuperable ni compensaciones específicas del saldo/cupo de tarjeta; no habilita liberación, reservas de metas o despliegue.

## Criterios de aceptación

1. POST con propietario JWT, Idempotency-Key tarjeta_… estable, confirmacion:true, deudaId canónico y fecha ISO literal real no futura. Captura cuerpo/identidad antes de índices/sesión; sin coerción ni getters/toJSON ejecutables. Fecha obligatoria evita inventar un instante distinto al repetir una solicitud.
2. Verificar índices únicos por usuario/solicitud y usuario/transacción antes de operar. Leer replay con raw/snapshot/propietario/hint/límite; misma clave con tipo/importe/cuerpo distinto da conflicto. Replay no recaptura contexto ni cambia deuda/caja/control/Outbox/recibo.
3. Nuevo recibo liga tipo/ruta/huella/solicitud, antes/después de deuda y cuenta, original de transacción, evento, fecha y auditoría minimizada por SHA256. Deuda/caja/Tx/Outbox y recibo se confirman o abortan juntos; control global r186 se adquiere una vez en el escritor financiero.
4. Verificar semánticamente deltas BigInt, identidad/tipo/importe/fecha/concepto/categoría/cuenta del original, cupo y campos ajenos conservados. Compra sin caja; pago con cuentaId propia. Releer fuentes raw y recibo después de INSERT y comparar hash esperado antes de devolver confirmado.
5. GET por dueño/clave/tipo devuelve resumen histórico, certificaEstadoActual:false, sin contextos privados/saldos inventados. Verificar original íntegro y existencia de deuda/cuenta; no exigir que sus saldos actuales sean los de aquella operación. Cambios de entrega de Outbox no invalidan su contenido de negocio original.
6. Falla de índice/contexto/control/escritor/recibo/lectura/cierre/capacidad aborta sin confirmar prefijos ni reparar fuentes. Unique conflict exige consultar y conservar la clave; no generar una clave nueva automáticamente. Pruebas normales/fallos/retry/aislamiento/HTTP/modelo y ensayo Mongo integrado al fixture autorizado.

## Contrato HTTP e integración

- POST `/tarjetas/compras` o `/tarjetas/pagos`: header `Idempotency-Key: tarjeta_<identificador estable de 8–80 caracteres permitidos>`; cuerpo como `{confirmacion:true,deudaId:"<24hex minúsculas>",montoMinor:100,concepto:"Mercado",fecha:"2026-12-03T15:00:00.000Z"}`. Pago puede indicar cuenta por nombre; se exige candidata propia activa COP única conforme r186. No inventar saldo/cupo, cuenta, clave o fecha para resolver incertidumbre.
- Respuesta nueva201, replay200: `{ok:true,transaccion,recibo,duplicado}`. Transacción es DTO explícito de campos públicos; no se entrega el documento raw ni contexto privado. Recibo incluye ruta/método/tipo/huella/ID/hash y resumen de contexto.
- GET `/tarjetas/compras/confirmacion/:solicitudId` o `/tarjetas/pagos/confirmacion/:solicitudId`: solo dueño JWT, devuelve `{ok:true,recibo}` tras verificar evidencia. Sin recibo verificable404, clave con otro cuerpo409, faltan índices/lectura503. Falta de respuesta no equivale a fracaso ni autoriza repetir con otra clave.

`operacionTarjetaRecuperablePersonal.service.js` coordina el contrato y `reciboOperacionTarjetaPersonal.model.js` almacena `fin_recibos_tarjetas_personales_v1`. Dos índices únicos; hooks Mongoose contra save de existente/update/delete/bulkWrite. No se altera una fuente o un recibo previo. Es un recibo histórico hasheado, no una cadena anclada externamente ni una certificación independiente.

`tarjetaCreditoPersonal.service.js` acepta sesión externa estrictamente activa y deja commit/abort/endSession al padre. Bajo sesión externa devuelve transacción/outboxId al coordinador; con sesión propia mantiene la respuesta anterior para consumidores internos existentes. El coordinador lee antes en el mismo snapshot, el escritor toma control global antes de efectos; conflictos y retries reales necesitan Mongo. No se presume que un llamador interno que atrape un error y confirme quede protegido. Inventariar consumidores/versiones antiguas: las funciones internas directas todavía no representan intenciones idempotentes por sí solas.

Las rutas antiguas se reemplazan por el contrato recuperable. Clientes sin confirmación/clave/fecha literal fallan antes de I/O; necesitan adaptación explícita. No se crea un recibo a partir de históricos ni se migra/borran datos para simular recuperación de operaciones antiguas.

## Protección de evidencia y configuración

Lector de recibo/fuentes con cursor driver raw, snapshot compartido, filtro de propietario, índice explícito, limit2, batch1, maxTimeMS5000, máximo1MiB por documento antes de BSON.deserialize y cierre obligatorio. Duplicado/bytes/error/cierre fallan. Búsqueda por clave usa índice usuario/solicitud; fuentes por _id. Outbox se referencia por su ID devuelto por el escritor, sin escaneo por agregado. El recibo completo exige JSON/BSON<=1MiB y relectura postINSERT.

Dominio nuevo FP_TARJETA_CTX_MIN_V1 separado de cuenta/metas/registro; misma infraestructura de clave contextual separada y peer observado/no dispositivo verificado. Contexto privado ligado al hash del recibo; resumen no expone tokens/IP/clave/UA. Captura antes de escritores y memoizada en retries; replay no requiere nueva clave contextual para confirmar evidencia conservada.

Colección añadida a ledgerPersonalDbPrivileges y al inventario del auditor de mutabilidad. La provisión administrativa existente descubre modelos automáticamente y crea índices nuevos de forma aditiva; **no se ejecutó provisión ni se concedieron permisos en producción**. Servidor exige índices de recibos de tarjeta antes de arrancar; sin provisión/roles adecuados falla cerrado. Aplicación necesita find/insert/listIndexes y no UPDATE/DELETE de recibos; deuda/caja/cursor siguen siendo proyecciones mutables bajo sus permisos específicos. Ensayar primero en entorno aislado, revisar privilegios reales y plan de compatibilidad antes de cualquier operación/despliegue.

## Evidencia local y ensayo autorizado

Dieciséis pruebas nuevas en tarjetaRecuperable.test.js: compra/pago+GET/replay, cuerpo/tipo cambiado/otro dueño, confirmación/clave/deuda/fecha/importe/getters, recibo fallido/ausente/distinto postINSERT con rollback, fuente ausente, retry con captura única, saldos posteriores y estado de entrega Outbox, recibo/Tx/evento manipulados, índices/contexto fallidos, lectura duplicada/excesiva/cierre fallido, copia de dueño/cuerpo, dominio HMAC/privacidad, modelo append-only, rehash no admite semántica distinta, GET HTTP/JWT/error redactado y sesión externa estricta. Fixture de r186 extraído a helpers/tarjetaPersistenciaFake; conserva las 14 pruebas de exactitud, actualiza su prueba de ruta al contrato nuevo. Persistencia/rollback/retry son simulados; no acreditan MVCC ni concurrencia real.

Dirigidas:30/30 aprobadas,0 fallos/omisiones/cancelaciones,757.072762ms. Suite `node --test test/finanzas-personales/*.test.js`:2040 casos,2031 aprobados,9 omitidos,0 fallos/cancelaciones,21273.038233ms. `npm run ci:personal` final:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,2738.703921ms. Sintaxis de servicio/servidor/auditor/fixture correctas y diff --check sin errores. Omisiones no equivalen a aceptación; tiempos locales no acreditan escala/rendimiento operativo.

CI local detectó que test/gruk/contrato-transaccion-recurrente-v81 extraía el esquema de transacciones usando como delimitador el esquema de tarjeta eliminado. Ahora localiza el final de la declaración de transacciones; conserva todas sus pruebas de vínculo recurrente/idempotencia/propietario/malformados. No se elimina/omite el test ni se desactiva gate.

`helpers/tarjetaControlAutorizado.js` ampliado e incorporado dentro de la subprueba existente de caja/rollback/rol restringido en privilegiosLedgerMongoV81.integration.test.js. No añade ni reduce subpruebas esperadas del gate: refuerza esa ejecución. Fixture administrativo descubre modelo/índices; rol usa la lista INSERT-only ampliada. Marcadores FP_TARJETA_CONTROL_EXACTITUD y FP_TARJETA_RECIBO_RECUPERABLE comprueban en entorno aislado compra sin caja/pago vinculado, nuevo recibo/replay/GET, clave cambiada/propietario ajeno, rollback de recibo, carrera de dos solicitudes con la misma clave y prohibición real de update/delete. **Integrado/preparado, no ejecutado aquí en Mongo**; no contar esos marcadores como evidencia real hasta obtener logs del SHA exacto.

## Límites y siguiente paso recuperable

1. Retomar informe/matriz/instrucciones y HEAD/base/389/407/CI exacta, lease sin concurrencia. Adaptar interfaz/diario de tarjetas a confirmar clave/cuerpo estable, GET tras respuesta incierta, resumen verificable y aislamiento de sesiones; no repetir operaciones con claves nuevas para recuperar respuesta perdida.
2. Completar anulación/corrección/restauración de tarjeta con eventos que coordinen deuda/cupo y caja, auditoría y recibos; compensación genérica de caja no se presume suficiente. Revisar callers de aprobacionConversacional e inventario total de escritores/versiones antiguas antes de reservas reales.
3. Ejecutar fixture Mongo autenticado con carreras/rollback/roles/índices/raw/compatibilidad de estos recibos, y dispositivos/seguridad/UI reales. Históricos previos sin recibo siguen explícitos: diseñar adopción/migración auditable sin inventar eventos ni alterar originales. No cerrar #407 con mocks o claves de custodia autogeneradas.

La respuesta confirma una operación histórica conservada; no certifica saldos actuales, cadena completa, ausencia de escrituras administrativas o recuperación garantizada. Nueva clave es nueva intención: interfaz debe conservar la misma ante incertidumbre. Cambios de timestamps/__v de proyecciones y entrega del Outbox no equivalen a cambio de negocio; se conservan fotos originales y se verifica su contenido. Las reservas de metas siguen pendientes.

Actions REST del padre exacto sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; workflows activos r182–183 no sustituyen CI. Sin dispatch nuevo expuesto ni run fallido exacto que reintentar; gates intactos. Exigir tres workflows/13jobs y Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones.

Mongo mantiene bloqueo evidenciado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no acreditan Node20/Render. #407/custodia/anclas/auditoría independientes, roles/índices/validadores/credenciales separados, backups independientes/retención/accesos/restore aislado/RPO-RTO, migración histórica, seguridad/concurrencia/carga, UI/dispositivos/compatibilidad/informe final siguen pendientes.

Aceptación global pendiente; tarea activa con trabajo independiente. Solo GitHub personal, sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, operaciones destructivas ni costos nuevos. Sin certificaciones/garantías inventadas. SHA/árbol/evidencia de publicación quedan en checkpoint descendiente.

## Publicación verificable r187

3 de diciembre de 2026, 18:59:29 America/Bogota: código/pruebas/documentación publicados en `18541d09373248a137d0f4b2626c33419bf38a95`, padre `c1798ae0f90ac0a7a884ec46c8ac7fe85b857252`, árbol `9303882b7f7cc8087653f8d395daef02743369d6` idéntico a git write-tree local. Ref de integración fast-forward con expected_sha/force:false confirmada. Diecisiete archivos exclusivamente de módulo, pruebas y auditoría personal; base sin cambios. Actions REST exacto del SHA de código sin filtro de evento: `{"total_count":0,"workflow_runs":[]}`; CI remota no aprobada.

Checkpoint descendiente conserva evidencia/plan/criterios/límites. Obtener su SHA desde HEAD del PR #389/footer r187 al retomar, sin depender de scratch/chat. Próximo bloque independiente: interfaz/diario/confirmador de recibo de tarjeta y compensaciones de deuda/cupo, revisión de callers de aprobación. Mongo/CI/#407/custodia/roles/backup-restore/compatibilidad/dispositivos pendientes. Sin provisión en producción, merge final ni Render.
