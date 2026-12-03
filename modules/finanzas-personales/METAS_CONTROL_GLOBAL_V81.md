# Metas: orden de control global y cursor propio — V81, r185

## Corte y alcance

3 de diciembre de 2026, Colombia. HEAD real `27d3decc34672d58e7b75c9e18050c6746966ad6`, árbol `64ae40c5dc085996b19fb568375eff3d39f34526`, integración `integration/fp-hormiga-clasificacion-credito-v81`. Base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado; #407 es issue abierto/cuatro comentarios, no PR. Fetch confirma HEAD; merge-tree contra base sin conflictos. Revisados README, matriz, informe r184 e instrucciones del usuario; no AGENTS.md encontrado en módulo/checkout/ancestros consultados.

Un bloque funcional: creación, adopción, corrección, retiro y restauración declarativos de metas adquieren el control global del usuario antes de su cursor de metas. Capturan solicitudes estructuradas antes de await y auditoría antes de escritores. No son aportes/reservas financieras: conservan afectaCaja:false/autorizaGasto:false y acumulados declarados. No se declara cobertura universal de escritores ni aceptación de producción.

## Criterios de aceptación

1. Para operación nueva, orden único control global → cursorMeta → recibo/original o evento → cierre cursorMeta → relectura verificable. Ambos cursores en la misma transacción snapshot/majority/primary. Solo revisionCompatibilidad del control global cambia; secuencia/hash financieros conservados, sin nuevo evento financiero ni caja.
2. Creación y ciclo usan la misma entrada bloquear; captura identidad también antes de índices dentro de esa entrada. Guardia exige sesión exactamente activa e identidad/encabezado canónicos. No crear un cursor de metas si el control global falla o devuelve encabezado incompatible.
3. Capturar auditoría después de descartar replay pero antes de ambos controles. Error de contexto no llega a escritores. Resolver memoiza evidencia durante retry, no recaptura en replay. No se altera el formato de hashes/recibos/contexto persistido.
4. Copiar usuario/ID/clave/cuerpo/datos anidados antes de validar/esperar. No ejecutar getters/toJSON como parte de una copia JSON; rechazar tipos no permitidos/ciclos/capacidad excesiva. Cambios del llamador durante índices no cambian propietario, meta, importe declarado, motivo, versión o evidencia.
5. Replay y consultas verifican fuentes/cadena sin escribir controles ni repetir eventos. Clave con otro cuerpo, nombre repetido, usuario ajeno, versión vieja o error de persistencia no dejan revisión nueva ni fuente alterada. Restauración fallida conserva retiro recuperable y se confirma una vez con su clave.
6. Ensayos locales de normal/fallos/retry/aislamiento/rollback e integración de ambos servicios; helpers Mongo preparados con foto real del control global por _id string, carreras y comprobación de revisiones. Simulaciones no sustituyen MVCC/roles/concurrencia reales.

## Implementación

`cicloMetaPersonal.service.js`: bloquear copia usuario antes de índices, luego llama serializarEscrituraFuente r181 antes de leer/escribir cursorMeta. Aplicar copia usuario/ID/tipo/clave/cuerpo con copiarSolicitudCaja r172 antes de validar. Se elimina JSON.stringify/parse como mecanismo de copia de entrada; mantiene canon de evidencia. Para nuevos ciclos captura auditoría antes de bloquear. Adopción/corrección/retiro/restauración comparten este camino; eventos append-only y originales previos se conservan.

`creacionMetaRecuperablePersonal.service.js`: copia identidad/clave/cuerpo antes de validar/índices y usa el mismo bloquear. Captura auditoría antes de escritores; conserva validadores, nombre reservado, fecha, capacidad, recibo encadenado, original y relectura postINSERT. `finanzasPersonales.crearMeta` delega al servicio recuperable existente. Los replays retornan antes de bloquear y capturar contexto.

El control global es metadata mutable de coordinación; cursorMeta continúa comprobando su propia cadena de creaciones/ciclos. Tomar el control no autoriza gasto/aporte ni convierte una declaración en ahorro disponible. Si falla una validación posterior al lock se abortan ambas revisiones, no se reescribe ni limpia un histórico para hacerlo pasar. El helper interno bloquear conserva responsabilidad transaccional del llamador; no certifica que un llamador atrape un error y confirme una transacción incompleta.

## Evidencias locales y preparación real

Catorce pruebas nuevas en `metasControlGlobal.test.js`: orden de controles, creación sin caja, ciclo completo y replay solo lectura, adopción con encabezado financiero existente, fallo/corrupción de control antes de cursorMeta, fallos de recibo/original/cursor, restauración fallida y replay, contexto fallido antes de escritores, retry con captura única/revisión única, copia de ObjectId y datos anidados durante índices, rechazo de getters/toJSON sin ejecutar, propietario/versión/nombre/clave y sesión estricta/identidad capturada por bloquear.

Fake compartido `helpers/metasPersistidasFake.js` incorpora control global separado por dueño, rollback conjunto y retry sintético, manteniendo fotos previas de originales/recibos/eventos/cursorMeta. Los servicios y guardia son reales; persistencia, MVCC y retries son simulados. Pruebas previas de corrupción postINSERT siguen ejecutándose.

Grupo dirigido de dos archivos:28/28 aprobadas,0 fallos/omisiones/cancelaciones,484.784973ms. Suite `node --test test/finanzas-personales/*.test.js`:2010 casos,2001 aprobados,9 omitidos,0 fallos/cancelaciones,23447.442849ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3700.46441ms. Sintaxis de cuatro helpers y git diff --check correctos. Omisiones siguen pendientes, tiempos locales no acreditan escala/rendimiento operativo.

Helpers Mongo preparados, **no ejecutados aquí**:

- creacionMetaAutorizada: FP_META_CONTROL_GLOBAL_CREACION exige revisión1/secuencia0/genesis; carreras de misma clave/nombre conservan un control confirmado, fallos de INSERT/postINSERT/bytes no dejan control. Fotos consultan _id string correcto, separado de caja.
- cicloMetaAutorizado: FP_META_CONTROL_GLOBAL_CICLO exige +3 en corrección/retiro/restauración, fuentes/caja idénticas; carreras +1 por ciclo confirmado, fallos/corrupción postINSERT conservan control.
- adopcionMetaAutorizada: FP_META_CONTROL_GLOBAL_ADOPCION exige +4 por adopción/corrección/retiro/restauración, conservando original/caja; carreras/adopción y fallos validan control único/ausente.
- contextoAuditoriaMetaAutorizado: fotos incluyen control global, por lo que fallo de claves/contexto, replay y aislamiento HTTP existentes también lo comprueban.

Las fotos antiguas que buscaban el cursor global por usuarioId no verificaban su _id string. Se corrige la consulta y se distingue avance mutable de control de efectos financieros; no se simula que todo el documento global sea inmutable. Operaciones administrativas de corrupción/índices/borrados sintéticos de estos fixtures son exclusivamente para ensayo aislado autorizado, no se ejecutaron contra producción ni usuarios reales.

## Inventario, límites y siguiente paso

| Camino | Estado observado |
| --- | --- |
| Caja, préstamo/cobro, conciliación/ciclo de cuentas, apertura | Control incorporado r181–184; evidencia Mongo real pendiente. |
| Creación/adopción/corrección/retiro/restauración de metas | Control global antes de cursorMeta incorporado r185; solo declaraciones, ensayo real pendiente. |
| Consultas/recibos de metas | Solo lectura; inventario de captura de identidades en todos los lectores/consumidores sigue pendiente. |
| tarjetaCreditoPersonal.comprar/pagar | Inspección r185: transacciones propias, cambios de deuda/caja y originales sin llamada al control global observada dentro del servicio. Revisar alcance/callers/idempotencia antes de reservas reales. |
| aprobacionConversacional y otros escritores | Inspección r185 encuentra altas de cuenta y cambios de saldo dentro de helpers de aprobación; revisar coordinación del llamador completo/orden, no inferir cobertura por búsqueda de texto. |
| Otros modelos, versiones antiguas y sesiones externas | No cubiertos automáticamente; inventario total y compatibilidad de credenciales/capacidad/aliases pendientes. |

1. Retomar informe/matriz/instrucciones, HEAD/base/389/407/CI exacta y lease sin concurrencia. Revisar tarjetaCreditoPersonal comprar/pagar y callers de aprobacionConversacional; completar inventario concreto de escritores y orden global, sin contar pequeños commits como bloques.
2. Ejecutar helpers autorizados r170–185 con roles/índices, carreras de caja/deuda/apertura/metas/compensación, retries/rollback/aislamiento reales y compatibilidad de versiones. Upsert global concurrente puede dar duplicate key: no presumir retry automático; conservar clave/consultar recibo. Garantizar privilegios de cursor mutable separados de INSERT-only de fuentes.
3. Solo después de revisar cobertura, completar aporte/reserva/liberación de meta con cuenta propia/consentimiento/importes exactos/eventos/recibos/idempotencia/transacción; descontar reserva una vez de Disponible Hoy sin reducir patrimonio. Simulación r180 y acumulados declarados siguen sin ser reservas.

Copia acotada1MiB/10000nodos/profundidad20 y guardia de identidad canónica pueden rechazar llamadores anteriores. Inventariar compatibilidad, no borrar/migrar automáticamente para adaptar datos. La auditoría se captura antes de validar estado/versiones bajo lock; para solicitudes que luego abortan no persiste contexto y no hay efecto financiero. No cambia esquema/índices/formato de hashes/unidades monetarias. Control global no protege de versiones antiguas que no lo usan ni sustituye autorización/roles/anclas externas.

## Bloqueos de liberación

Actions REST del padre exacto sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; workflows activos observados r182–183 no equivalen a CI del SHA. Sin dispatch nuevo expuesto ni run fallido exacto que reintentar; no cambiar gates/base/estado para simular preparación. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones según gate vigente.

Mongo sigue bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no certifican Node20/Render.

#407 sigue abierto: custodia/anclas/auditoría independientes reales, permisos DB sin UPDATE/DELETE de historial/fuentes, índices/validadores/separación de credenciales, migración histórica auditable, backups independientes/retención/protección de acceso/restore aislado con RPO-RTO, seguridad/concurrencia/carga, UI/dispositivos, compatibilidad operativa e informe final pendientes. Sin certificaciones/garantías externas inventadas.

Aceptación global pendiente; tarea activa con trabajo independiente. Solo GitHub personal; sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, operaciones destructivas ni costos nuevos. SHA/árbol/CI de publicación quedan en checkpoint descendiente. GitHub publicado no equivale a producción desplegada/verificada.

## Publicación verificable r185

3 de diciembre de 2026, 16:47:19 America/Bogota: código/pruebas/documentación publicados en `690e9dad1fd99bd690c08f90d60980809c98bf33`, padre `27d3decc34672d58e7b75c9e18050c6746966ad6`, árbol `cfca3361e33300596a8cceed1c8988b48fc658e1` idéntico a git write-tree local. Ref de integración fast-forward actualizada con expected_sha/force:false, éxito confirmado. Diez archivos exclusivamente personales; base sin cambios. Actions REST sin filtro de evento del SHA de código devuelve `{"total_count":0,"workflow_runs":[]}`; no CI remota aprobada.

Checkpoint descendiente conserva evidencia/plan/criterios/límites; recuperar su SHA desde HEAD del PR #389/footer r185, sin depender de scratch/chat. Próximo bloque independiente: tarjetaCreditoPersonal comprar/pagar, coordinación del llamador de aprobacionConversacional e inventario completo antes de reservas. CI/Mongo/#407/custodia/roles/backup-restore/compatibilidad/UI pendientes. Sin merge final ni Render.
