# Préstamos y cobros en el control compartido — V81, r182

## Corte y alcance

3 de diciembre de 2026, Colombia. Padre remoto `925b1f35c4dc13b73db5d3fb92583849693c2715`, árbol `6a58e8107f63a240cedff16c93890cf48028b0d0`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones/matriz/checkpoint r181 revisados; no AGENTS.md encontrado en módulo/checkout/ancestros. Fetch confirma padre y merge-tree contra base sin conflictos. SHA publicado en checkpoint descendiente.

Un bloque funcional: crearPrestamo y cobrarCuentaPorCobrar participan en el control compartido de propietario antes de sus efectos, con datos capturados antes de await. Mantiene las transacciones de préstamo/cuenta/original/Outbox/recibo, replay y auditoría existentes. **No habilita reservas/aportes/liberaciones de metas ni certifica cobertura universal de escritores.** Continúa el inventario concreto r181.

## Criterios de aceptación

1. Crear préstamo adquiere control antes de INSERT del préstamo/cuenta/transacción/Outbox, incluso sin cuenta de caja: la obligación declarada puede cambiar la capacidad del asesor. Preservar secuencia/hash financieros; solo revisión mutable avanza por intento confirmado.
2. Copiar identidad/datos/Date/ObjectId antes de abrir sesión o esperar; no conservar referencias del llamador que cambien importe, cuenta, fecha, destinatario o clave. No ejecutar getters/toJSON arbitrarios. Propietario autenticado no puede ser sustituido por data.usuarioId; rechazo antes de I/O y propietario del servidor colocado después del spread.
3. Principal positivo y sesión externa exactamente activa antes de escritores. Sesión propia usa snapshot/majority/primary; una externa permanece bajo su propietario, sin abrir/cerrar/confirmar otra. Fallo posterior del recibo externo debe revertir préstamo, caja, original, Outbox y control juntos.
4. Cobro consulta/verifica replay sin recapturar contexto ni escribir control. Para nuevo cobro conserva lectura/clasificación/saldo/auditoría antes del primer escritor y toma control antes del ajuste de obligación/caja/original/Outbox. Captura de auditoría fallida no deja control ni efectos.
5. Duplicados/clave cambiada, cuenta ajena, saldo insuficiente, rechazo del control, falla de Outbox o retry no duplican efectos ni dejan revisión extra de intentos abortados. Campos originales/idempotencia y reglas monetarias existentes se preservan.
6. Validar normales/fallos/integración/sesión externa y preparar helpers Mongo con fotografía de control además de fuentes. Publicar solo personal con lease/árbol exacto; CI remota/roles/compatibilidad reales siguen exigidos.

## Implementación

`patrimonioPersonal.service.js` reutiliza copiarSolicitudCaja r172 para ambos flujos: conserva tipos permitidos con copia de Date/ObjectId/Buffer, acota bytes/profundidad/nodos y rechaza accesores/ciclos/tipos ejecutables. En crearPrestamo rechaza data.usuarioId y coloca usuarioId autenticado después del spread; conserva principal/saldo inicial calculados por servidor. Añade validación positiva y sesión externa estricta antes de abrir su sesión; el callback de cada intento toma serializarEscrituraFuente antes del préstamo.

En cobrarCuentaPorCobrar captura solicitud e identidad antes de resolver contexto/HMAC/sesión. Replay existente sigue sin escritor, verificando evidencia y referencia. En nuevo cobro toma el control después de validar fuente/clasificación/saldo y capturar auditoría, antes de actualizar obligación. Por ello un contexto inválido falla antes de toda escritura, y retry conserva la evidencia memoizada. No cambia clasificación de trabajo/préstamo, saldo principal, importe recibido, HMAC/UUID, fecha de fuente o contrato público. El control compartido es metadata mutable, no un evento financiero nuevo.

Fixture de contextoCobroPersonal declara transacción activa y devuelve cursor real completo; no relaja el guardia para aceptar cursores incompletos. La copia introduce el mismo límite de capacidad de solicitud que r172; validar compatibilidad de cualquier llamador interno antiguo que enviara objetos no admitidos. Rutas canónicas ya producen datos pequeños y tipos estructurados, pero eso no sustituye inventario operativo.

## Evidencia local

Trece pruebas nuevas en `test/finanzas-personales/prestamosCobrosControl.test.js`: préstamo otorgado/recibido y sin cuenta, orden de control antes de escritores, rechazo del control/saldo insuficiente con rollback, Outbox/retry sin duplicar, captura de dueño/importe/cuenta/fecha durante apertura de sesión y rechazo de override, sesión externa falsa sin efectos, cobro y replay sin control extra, fallos/control/importe excesivo, retry de cobro, captura de HMAC/UUID/identidades/cuenta, clave cambiada/cuenta ajena, encabezado financiero conservado y creación/rollback dentro de sesión externa sin apropiarse de ella. Persistencia y rollback son simulados; no acreditan transacciones/roles/conflictos Mongo reales.

Grupo dirigido de dos archivos (control de préstamos/cobros y auditoría de cobro):18/18 aprobadas,0 fallos/omisiones/cancelaciones,414.746884ms. Suite `node --test test/finanzas-personales/*.test.js`:1965 casos,1956 aprobados,9 omitidos,0 fallos/cancelaciones,24259.691819ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3478.236599ms. Sintaxis de servicio/helpers y git diff --check correctos. Omisiones no son aceptación; tiempos locales no garantizan rendimiento/escala.

Helpers Mongo **preparados, no ejecutados aquí**:

- `helpers/creacionPrestamoAutorizado.js`: foto incluye cursor propio; marcador FP_PRESTAMO_CONTROL_COMPARTIDO exige revisión1/secuencia0/genesis tras una creación confirmada en carrera de misma clave; replays y fallos posteriores conservan fotografía completa. Sigue probando cuenta propia/ajena, crédito, obligación sin caja, rollback y recibo histórico.
- `helpers/contextoCobroAutorizado.js`: foto incluye cursor propio; marcador FP_COBRO_CONTROL_COMPARTIDO exige una revisión adicional por nuevo cobro y encabezado vacío conservado. Fallos de clave/captura/Outbox y replay de ruta HTTP real no cambian la fotografía. Conserva clasificación/auditoría privada/aislamiento y alteraciones sintéticas previas del fixture aislado.

No se ejecutaron ensayos contra usuarios reales, no se concedieron permisos ni se realizaron migraciones/restauraciones destructivas.

## Inventario de coordinación actualizado

| Camino | Estado del control compartido observado |
| --- | --- |
| Registro ordinario de caja | Incorporado r181; ejecución Mongo pendiente. |
| Creación de préstamo/obligación con o sin caja | Incorporado r182, también dentro de sesión externa; replay del recibo de creación no repite escritor. |
| Nuevo cobro de cuenta por cobrar | Incorporado r182; replay conserva su camino sin escrituras. |
| Compensaciones, cuota de crédito, compromisosCuotas, admisión de traspasos | Llamadas existentes observadas en r181; pendientes evidencias reales de sus caminos/roles. |
| Conciliación/reconciliarCuentaBase y ciclo de cuentas | Pendiente coordinar control global/orden de bloqueos, incluyendo retiro/restauración y cambios de ancla. |
| Creación/ciclo de metas | Cursor propio separado y declaraciones sin caja; pendiente coordinación con reservas futuras. |
| Modelos directos, otros servicios/versiones antiguas y sesiones externas | No cubiertos automáticamente; inventario completo y compatibilidad pendientes. |

Este inventario parcial no equivale a todos los escritores ni a protección frente a versiones desplegadas antiguas. En cobros se realizan lecturas antes del UPDATE del control dentro del mismo snapshot; requiere comprobar conflictos/reintentos reales en Mongo. No se presume que cualquier error de duplicate key se reintente automáticamente. Las reservas financieras seguirán inhabilitadas hasta verificar todos los caminos y nuevo ledger/recibos/cuenta/consentimiento.

## Límites de integridad y compatibilidad

No cambia esquema/índices/formato hash ni unidades monetarias vigentes. Control mutable no es autorización, cálculo de saldo ni cadena append-only; encabezado coherente no prueba cadena completa o ancla externa. La cuenta por cobrar es una proyección mutable de obligación existente; fuentes originales de transacciones y recibos no se reescriben por esta integración.

Mantener permiso de aplicación sobre cursor mutable, prohibición real UPDATE/DELETE sobre historial/fuentes y separación administrativa. No se elevan permisos como parte de este lote. Requiere inventario de identidades históricas/alias conforme r181: entradas ambiguas se rechazan, no migran/borran automáticamente. Un llamador externo que atrape un error y confirme por su cuenta no queda certificado por los tests: debe abortar para revertir control y efectos.

La simulación r180 sigue siendo solo lectura y nunca autoriza aportes. Ningún acumulado declarado se convierte en ahorro disponible, nueva deuda pagada o fondos reservados. No hay garantía de recuperación, ausencia de fallos, hack imposible o escala acreditada por estas pruebas.

## Bloqueos y siguiente paso recuperable

Actions REST exacto del padre sin filtro de evento: total_count0,workflow_runs[]. Lectura individual REST de finanzas-personales-ci.yml (388695132), finanzas-personales-v81.yml (387933482) y security-audit.yml (374121900): los tres están active. El listado general de workflows fue rechazado por el conector (INVALID_ARGUMENT/endpoint no admitido); la consulta individual sí respondió. Estar activos no acredita ejecución del SHA ni explica su ausencia. Causa no acreditada; sin dispatch nuevo disponible ni run exacto fallido que reintentar. No cambiar base/estado/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos; requiere entorno autorizado o diagnóstico del operador. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan Node20/Render, roles/índices/backup/restore ni compatibilidad operativa.

1. Retomar instrucciones/informe/matriz, HEAD/base/389/407/CI exacta y lease sin concurrencia. Ejecutar helpers r170–182 autorizados con fotografías de control/fuentes, carrera/retry/rollback y aliases/roles/índices/compatibilidad reales.
2. Coordinar conciliación y ciclo de cuentas, luego vínculo con ciclo de metas, con orden único de bloqueos y todas las sesiones/escritores. Completar aporte/reserva/liberación financieros con cuenta propia/consentimiento/importes exactos, eventos append-only/recibos GET/idempotencia/transacción; descontar reserva una vez de Disponible Hoy sin reducir patrimonio.
3. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, presupuesto global/históricos/migración/configuración, UI380/1280/Safari/dispositivos, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con trabajo independiente. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Sin certificaciones/superioridad absoluta/garantías inventadas. GitHub publicado no equivale a producción desplegada/verificada.

## Publicación verificable r182

3 de diciembre de 2026, 13:59:38 America/Bogota: código/pruebas/documentación publicados en `66c628ffde3dd2fb56c04d0dd7cd2dba701fa44c`, padre `925b1f35c4dc13b73db5d3fb92583849693c2715`, árbol `59455ce6c2858d55fba2edf32e97e32342505820` idéntico a git write-tree local. Ref de integración actualizada fast-forward con expected_sha y force:false, éxito confirmado. Siete archivos exclusivamente personales; base sin cambios. Actions REST sin filtro de evento para ese SHA: `{"total_count":0,"workflow_runs":[]}`; CI remota no aprobada. Tres workflows individuales activos no sustituyen checks.

Este checkpoint descendiente conserva plan, aceptación, pruebas, límites y siguiente paso en Git. Su SHA queda en HEAD del PR #389 y footer r182; obtenerlo desde GitHub al retomar, sin depender de scratch o chat. No integración final ni despliegue Render; #407/roles/Mongo/custodia/backup-restore/compatibilidad/interfaz y CI siguen pendientes.
