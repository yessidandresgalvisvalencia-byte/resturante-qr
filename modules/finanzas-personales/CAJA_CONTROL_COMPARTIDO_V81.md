# Registro ordinario de caja en el control compartido — V81, r181

## Corte y alcance

3 de diciembre de 2026, Colombia. Padre remoto `d7ece94f5d38c39b9fa52c35217377ac4580288d`, árbol `5f681c8c0298ff60b700db0907fe58ffb76e2704`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones/matriz/checkpoint r180 revisados; no AGENTS.md encontrado en módulo/checkout/ancestros. Fetch confirma padre y merge-tree contra base sin conflictos. SHA publicado en checkpoint descendiente.

Un bloque funcional de concurrencia: registrarTransaccion, camino ordinario de ingresos/gastos y sus llamadores, participa ahora en el control compartido con compensaciones/traspasos antes de leer o modificar cuenta, original, cuota o Outbox. Se fortalece el guardia de control/compatibilidad de originales. **No introduce reservas/aportes/liberaciones reales de metas ni declara que todos los escritores ya estén coordinados.** Cierra un prerrequisito concreto antes de habilitar ese flujo.

## Criterios de aceptación

1. Cada intento transaccional de registrarTransaccion adquiere el mismo control de su propietario antes de las lecturas/efectos financieros, también con sesión externa. Un retry debe rehacerlo dentro de la nueva transacción, sin persistir revisiones de intentos abortados.
2. La revisión mutable revisionCompatibilidad aumenta una vez por registro confirmado; no avanza ni reinicia secuencia/hash de eventos financieros existentes. Crear control vacío usa secuencia0/genesis, sin inventar un evento financiero. Índice _id intrínseco conserva una fila por identidad canónica admitida.
3. Guardar solo con ObjectId válido o string hex canónico y session.inTransaction() exactamente true. Rechazar string con mayúsculas antes de crear control; no normalizar silenciosamente una identidad financiera histórica ni migrar alias. Movimiento heredado también exige referencia canónica capturada antes de await.
4. Cursor retornado debe pertenecer al dueño y tener revisión/secuencia enteras seguras, hash hex64 y relación coherente secuencia0/genesis o secuencia positiva/hash no genesis. Cursor inválido impide continuar; no reparar o sobrescribir encabezado histórico.
5. Duplicado11000, saldo insuficiente o rechazo del control no dejan revisión financiera, originales, cuenta u Outbox adicionales en la transacción propia. Conservan los contratos de recuperación/consulta y publicación posterior al commit ya existentes. Guardia heredada consulta compensaciones del dueño/movimiento capturados; si existen, bloquea mutación.
6. Pruebas normales/fallos/reintento/integración y helper Mongo de dos cuentas distintas; distinguir simulación de transacción de evidencia Mongo real. Publicar solo personal con lease/árbol exacto; no quitar gates para liberar reservas o desplegar.

## Implementación y resultados

`flujoCajaPersonal.service.js`: el callback ejecutar llama al serializador compartido al comenzar cada intento, después de las validaciones/índices sin efectos y antes de consultar fuentes/cuenta, reservar cuota, INSERT u Outbox. Con sesión externa no abre ni confirma otra transacción; el propietario de esa sesión debe propagar errores/abortar. No cambia payload de registro, HMAC/idempotencia, hash de original, importe, fecha, regla de saldo o publicación posterior al commit. Un duplicate key sigue siendo conflicto recuperable por la clave original, no un nuevo registro confirmado.

`proteccionOriginalCompensadoPersonal.service.js`: sesión activa estricta, identidad canónica admitida, validación del dueño/encabezado/revisión devueltos. La guardia heredada valida/captura strings de dueño y movimiento antes del await, evitando que cambiar un ObjectId mutable durante la espera dirija la consulta a otro original. Solo $inc de revisión y $setOnInsert de encabezado vacío; nunca $set de un encabezado financiero existente.

Doce pruebas nuevas:5 integradas al fixture de solicitud de caja y7 del guardia. Incluyen orden control/lectura/INSERT/Outbox, control rechazado sin avanzar fuentes, duplicate y saldo insuficiente con rollback de revisión/efectos, retry con una sola revisión/débito, preservación de secuencia/hash, identidad/sesión falsas sin I/O, ObjectId/string en una fila, cursor ajeno/inconsistente/fraccionario/fuera de rango, última revisión segura, original compensado bloqueado y captura antes de await. Fixtures existentes de admisión/cuota devuelven ahora _id y encabezado reales completos; no se debilitan las validaciones para aceptar mocks incompletos.

Grupo dirigido de cuatro archivos:37/37 aprobadas,0 fallos/omisiones/cancelaciones,3995.462653ms. Suite `node --test test/finanzas-personales/*.test.js`:1952 casos,1943 aprobados,9 omitidos,0 fallos/cancelaciones,23793.198006ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3486.866799ms. Sintaxis/diff --check correctos. Los mocks simulan rollback/retry y NO prueban conflictos de escritura Mongo ni roles reales. Omisiones no son aprobación; tiempos locales no garantizan rendimiento/escala.

Helper `test/finanzas-personales/helpers/operacionesLedgerAutorizadas.js`, marcador FP_CAJA_CONTROL_COMPARTIDO, **preparado/no ejecutado en Mongo aquí**: ingreso crea revisión1/secuencia0/genesis; duplicado conserva cursor/original; dos registros del mismo dueño sobre cuentas distintas deben terminar con dos originales/Outbox/saldos y revisión2 sin avanzar cadena. Si la carrera de upsert inicial devuelve11000, consulta la misma solicitud y solo reintenta la clave original si no quedó confirmada. No presupone retry automático de todo duplicate key. Mantiene ensayos anteriores de caja/compensación/rollback/aislamiento. Datos exclusivamente sintéticos en entorno autenticado aislado.

## Inventario previo a reservas reales

| Camino | Control compartido observado | Alcance pendiente |
| --- | --- | --- |
| flujoCaja.registrarTransaccion | Incorporado en este lote | Ejecutar carrera/rollback reales y auditar llamadores con sesión externa. |
| Compensaciones, cuotas de crédito, compromisosCuotas, admisión de traspasos | Ya llaman serializarEscrituraFuente o su admisión compartida | Evidencia Mongo/roles/compatibilidad sigue requerida; este lote no vuelve a certificarlos. |
| Migraciones, imputaciones, reclasificaciones, activos/inversiones declarados | Hay llamadas existentes al control en caminos específicos | No equivale a inventario exhaustivo ni autorización de migración. |
| patrimonio.crearPrestamo/cobrarCuentaPorCobrar/reconciliarCuentaBase | No se encontró guardia global en esos caminos; hay escrituras de cuenta/obligación | Coordinar explícitamente antes de introducir reservas globales. |
| Conciliación y ciclo de cuentas | Controles/actualizaciones por cuenta; no se encontró llamada directa global en servicios inspeccionados | Verificar todos los caminos y orden de bloqueos, retiro/restauración y conciliación. |
| Creación/ciclo de metas | Cursor de metas separado, declaraciones sin caja | Vincular futura reserva financiera y retiros/restauraciones sin carrera; no inferir fondos. |
| Escrituras directas de modelos o aplicaciones antiguas | No quedan cubiertas por añadir una llamada a registrarTransaccion | Inventario completo de escritores/versiones y compatibilidad operativa antes de producción. |

Esta tabla es un inventario parcial trazable de lo inspeccionado, no prueba de cobertura universal. No habilitar reservas por tener un lock nuevo en un único camino. El control mutable no es autorización, ledger append-only, verificación de cadena completa ni cálculo de saldo. La fila propia de control introduce contención entre cuentas del usuario; hay que medirla con carga real.

## Compatibilidad y límites

Registro ordinario ahora necesita permisos de aplicación para leer/insertar/actualizar el cursor mutable, ya usado por compensaciones. No concede permisos, crea roles o cambia la política del historial. Verificar en entorno autorizado que UPDATE/DELETE sigan prohibidos sobre fuentes/eventos y separados de credenciales administrativas; no usar credenciales administrativas para eludir un fallo del flujo.

Una identidad uppercase se rechaza, no se convierte en otra clave ni repara un cursor. Debe inventariarse toda representación histórica de propietarios/cursores antes de producción: rechazar entradas ambiguas no detecta automáticamente todos los alias ya existentes. No borrar, fusionar, resetear o reescribir cursores/eventos como reparación automática. La última revisión segura se admite; agotamiento posterior exige revisión explícita, no reinicio del contador.

Los errores después del UPDATE del control requieren que la transacción exterior aborte. El flujo propio usa withTransaction; un consumidor externo que capture errores y confirme por su cuenta no queda certificado por estos tests. No se promete ausencia de fallos, recuperación garantizada, serialización de escritores omitidos o protección frente a un administrador con permisos de reescritura coherente de cadena/cursor. Siguen pendientes presupuesto global, históricos y auditoría independiente.

## Bloqueos y plan recuperable

Actions REST exacto del padre sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; sin dispatch nuevo disponible ni run exacto fallido que reintentar. No cambiar base/estado/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos. Hace falta entorno autorizado o diagnóstico del operador. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan Node20/Render, roles, índices, backup/restore ni compatibilidad operativa.

1. Retomar instrucciones/informe/matriz, HEAD/base/389/407/CI exacta y lease sin concurrencia. Ejecutar helpers r170–181 autorizados, carreras en cuentas distintas, revisión/cadena, rollback, aliases históricos/permisos/índices y compatibilidad reales.
2. Completar inventario y coordinación global de préstamos/cobros/conciliación/ciclo de cuentas y metas, incluidas sesiones externas/versiones antiguas, antes de aporte/reserva/liberación financieros. Definir orden único de bloqueos, cuenta propia/consentimiento/importes exactos, ledger append-only/recibos GET/idempotencia/transacción y reserva descontada una sola vez de Disponible Hoy sin reducir patrimonio. La simulación r180 no autoriza escrituras.
3. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, migración/configuración, UI380/1280/Safari/dispositivos, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Sin certificaciones/superioridad absoluta/garantías inventadas. GitHub publicado no equivale a producción desplegada/verificada.

## Publicación y checkpoint r181

Código `6e3fc956e49bd98410253ea4aae77547d88eef65`; padre `d7ece94f5d38c39b9fa52c35217377ac4580288d`; árbol `c9decf701b4153276a4504b49ca0d4d3815d8851`, idéntico al índice local probado. Nueve archivos personales explícitos; fast-forward con lease en integración. PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a17:59:49UTC /12:59:49Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. CI remota pendiente, no verde acreditada. Checkpoint documental descendiente conserva criterios/evidencias/inventario/límites/plan; su SHA se obtiene de HEAD remoto/mensaje de commit y exige CI propia. Mongo/#407/custodia/operación pendientes, sin Render. Siguiente: préstamos/cobros/conciliación/ciclos de cuentas y metas, permisos/aliases/compatibilidad y orden de control global antes de reservas financieras reales.
