# Apertura de cuenta y saldo inicial coordinados — V81, r184

## Corte y plan

3 de diciembre de 2026, Colombia. HEAD remoto `dd0a18a8736d2b8bb9dfcb6be68390b177291f65`, árbol `31c7909f11ee8296a3aa97042ea5a509acac8d27`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`; #407 es issue abierto/cuatro comentarios, no PR. Fetch confirma HEAD, merge-tree contra base sin conflictos. Revisados README/matriz/informe r183 e instrucciones del usuario; no AGENTS.md encontrado en módulo/checkout/ancestros consultados.

Un bloque funcional: apertura recuperable de cuenta/saldo inicial participa en el control compartido; POST y consulta de recibo capturan identidad/solicitud antes de await. La entrada heredada sin consentimiento/clave deja de escribir y exige flujo recuperable. Se corrige el borde de capacidad: con 500 cuentas existentes no se crea la 501. No habilita reservas de metas ni certifica coordinación universal.

## Criterios de aceptación

1. Nueva cuenta verificada, no verificada o saldo cero toma el control de propietario antes de cuenta/Outbox/recibo. Solo revisionCompatibilidad mutable avanza; secuencia/hash financieros se conservan. Cuenta/recibo/evento/control comparten transacción snapshot/majority/primary.
2. Copiar usuario/clave/cuerpo antes de validar/índices/sesión. Importes, bandera de verificación, nombre y fecha almacenados corresponden a la misma solicitud/huella revisada. Cambiar Date/ObjectId/objeto del llamador durante await no cambia su propietario o evidencia. Rechazar accesores sin invocarlos y no aceptar propietario del payload.
3. Replay verifica recibo/fuentes sin repetir control, cuenta, auditoría o saldo inicial, aunque el saldo actual haya cambiado. GET captura identidad antes de índices y no escribe. Cuenta/evento ausentes o manipulados no confirman.
4. Auditoría, índices, nombre duplicado, clave cambiada, saldo inválido, movimiento sin cuenta y capacidad fallan antes del control. Falla de control/encabezado/INSERT/fuente postINSERT revierte todo. Retry conserva un efecto y una captura de contexto.
5. Entrada patrimonio.crearCuenta sin clave/consentimiento no ofrece un bypass: rechaza409 sin leer payload ni escribir. No redirigirla con datos inventados, ni generar una clave nueva que duplique una operación desconocida.
6. Preparar ensayo Mongo con foto del control/fuentes, carrera de misma clave, rechazo/rollback/replay/capacidad y evidencia explícita; no confundir mocks con transacciones/concurrencia/roles reales.

## Implementación

`creacionCuentaRecuperablePersonal.service.js` reutiliza copiarSolicitudCaja r172 al inicio de crear y consultar. Crear conserva validación estricta del cuerpo, cálculo de ancla declarada, HMAC/contexto, índices/nombres/movimientos huérfanos y consultas con propietario. Tras capturar auditoría toma serializarEscrituraFuente r181 antes de todo INSERT. La cuenta sigue siendo una declaración de saldo; no fabrica ingresos ni fuente de transacción. Una cuenta no verificada conserva ancla null/requiereReconciliacion; saldo cero verificado conserva ancla0.

La lectura de nombres limitada a501 ahora bloquea si ya hay >=500 cuentas, coherente con capacidad500 de conciliación/ciclo. No elimina ni oculta cuentas históricas excedidas: bloquea nueva apertura y conserva originales para revisión. Replay previo a capacidad sigue consultable; no se fuerza una cuenta nueva para recuperar un recibo.

`patrimonioPersonal.service.js` mantiene el símbolo crearCuenta por compatibilidad de importación, pero rechaza409 con instrucción al flujo recuperable. Inspección rg de modules encuentra solo definición/exportación, sin llamadas internas observadas. No acredita ausencia de consumidores externos/versiones antiguas: inventariarlos y adaptar con confirmación/clave estable antes de operar esta versión. No alterar usuarios/cuentas existentes como reparación.

`test/gruk/homeCajaMasterRegression.test.js` es regresión de Home personal. La primera ejecución ci:personal falló porque exigía la cadena de código del antiguo saldo por defecto. Se reemplaza esa aserción estática por validación funcional del saldo explícito0, rechazo de undefined/null/bool/texto/fracciones/negativos y rechazo de entrada heredada; conserva las pruebas monetarias de safeMontoPatrimonial. No se omite/elimina el test ni se modifica el gate/workflows.

## Evidencia

Catorce pruebas nuevas en aperturaControlCompartido.test.js: orden de escritores, verificado/no verificado/cero, replay/GET con saldo actual distinto y auditoría no repetida, rollback por control/encabezado/INSERT/cuenta o evento ausente, retry y captura memoizada, copia de identidad/cuerpo durante índices y sesión, GET con identidad estable/ajena, clave cambiada/nombre duplicado/huérfano, índices/contexto fallidos, encabezado financiero no vacío preservado, recibo/evento manipulado, rechazo de propietario/importes/accesores, entrada heredada cerrada y borde500 sin efectos. Servicios/guardia reales con modelos/sesión/rollback/retry simulados: no es prueba de MVCC/replica set/permisos/concurrencia real.

Grupo dirigido de tres archivos:21/21 aprobadas,0 fallos/omisiones/cancelaciones,583.488947ms. `node --test test/finanzas-personales/*.test.js`:1996 casos,1987 aprobados,9 omitidos,0 fallos/cancelaciones,21075.131755ms. `npm run ci:personal` final:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1705.139378ms. Sintaxis del helper y diff --check correctos. Omisiones no son aceptación; tiempos locales no acreditan escala ni rendimiento operativo.

`helpers/cuentaRecuperableAutorizada.js` preparado, no ejecutado contra Mongo: todas las fotos incluyen control; FP_APERTURA_CONTROL_COMPARTIDO exige revisión1/secuencia0/genesis después de carrera/replay de primera apertura. Verificado/no verificado también exigen una revisión. Fallos/aislamiento/replays previos conservan ahora control además de fuentes, y el borde pasa a500 cuentas existentes. Las operaciones administrativas de corrupción/índices que contiene el fixture son exclusivas del ensayo aislado autorizado; no se ejecutaron aquí ni contra producción.

## Inventario y siguiente paso recuperable

| Camino | Estado observado |
| --- | --- |
| Caja ordinaria, préstamo/cobro, conciliación/ciclo cuenta | Control incorporado r181–183; evidencia Mongo real pendiente. |
| Apertura recuperable/saldo inicial y GET | Control/copia incorporados r184; replay/GET sin escritor; ensayo real pendiente. |
| Apertura heredada patrimonio.crearCuenta | Rechazo explícito409 sin escritura; consumidores antiguos/externos pendientes de inventario. |
| Creación/ciclo de metas | Cursor propio separado; coordinar con control global y fijar orden antes de reservas financieras. |
| Cuotas/compensaciones/compromisos/traspasos/otros modelos y versiones | Llamadas previas observadas no equivalen a cobertura global; completar inventario y ensayos de todos los caminos. |

1. Retomar este informe/matriz/instrucciones y HEAD/base/389/407/CI exacta; lease sin concurrencia. Coordinar creación/ciclo de metas con control global y orden único, completar inventario de escritores/lecturas/capacidad/compatibilidad de consumidores.
2. Ejecutar helpers autorizados r170–184, carreras de apertura/caja/compensación/conciliación/ciclo/préstamos, retry/rollback/aislamiento, roles/índices/aliases y compatibilidad reales. Upsert concurrente de control puede dar duplicate key; no se presume retry automático de ese error, conservar clave/consultar recibo.
3. Aporte/reserva/liberación financieros con cuenta propia/consentimiento/importes exactos/eventos/recibos/idempotencia/transacción; descontar reserva una vez de Disponible Hoy sin reducir patrimonio. Simulación r180 y acumulados declarados no son reserva.

## Bloqueos y límites de liberación

Actions REST del padre exacto sin filtro de evento: total_count0,workflow_runs[]. Causa de ausencia de ejecuciones sin acreditar; workflows activos según r182–183 no sustituyen CI. Sin dispatch nuevo expuesto ni run fallido exacto que reintentar. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones según gates vigentes, sin desactivarlos.

Mongo mantiene bloqueo evidenciado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no certifican Node20/Render ni roles/índices/restore.

#407 abierto: custodia/anclas/auditoría independientes reales, prohibición DB UPDATE/DELETE del historial/fuentes, separación de credenciales, índices/validadores, migración auditable sin alterar históricos, copias independientes/retención/protección de acceso/restore aislado con RPO-RTO, seguridad/concurrencia/carga, interfaz/dispositivos, compatibilidad operativa e informe final pendientes. Control mutable no es ledger, saldo, autorización ni protección frente a escritores antiguos. Copia acotada1MiB/10000nodos/profundidad20 puede rechazar llamadores no canónicos; no migrar/borrar automáticamente para adaptarlos.

Aceptación global pendiente; tarea activa con trabajo independiente. Solo GitHub personal; sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, operaciones destructivas ni costos nuevos. Sin certificaciones/garantías inventadas. SHA/árbol/evidencia de publicación quedan en checkpoint descendiente.

## Publicación verificable r184

3 de diciembre de 2026, 15:45:42 America/Bogota: código/pruebas/documentación publicados en `682461416a6cb3f03e03e748f4e344cc2eda3879`, padre `dd0a18a8736d2b8bb9dfcb6be68390b177291f65`, árbol `d42f42e0b0b0449656e9195ad8bffafcb857dc4b` idéntico a git write-tree local. Ref de integración fast-forward con expected_sha/force:false confirmada. Siete archivos exclusivamente de lógica/pruebas/documentación personal, incluido test/gruk/homeCajaMasterRegression.test.js dedicado a Home personal; base sin cambios. Actions REST exacto del SHA de código, sin filtro de evento: `{"total_count":0,"workflow_runs":[]}`; CI remota no aprobada.

Checkpoint descendiente conserva esta evidencia; obtener su SHA en HEAD del PR #389/footer r184 al retomar. Continuidad desde informe/matriz Git, no desde scratch/chat. Próximo bloque independiente: control global/orden de creación y ciclo de metas, inventario de escritores/capacidad/compatibilidad; Mongo/CI/#407/custodia/roles/backup-restore/interfaz siguen pendientes. No merge final ni Render.
