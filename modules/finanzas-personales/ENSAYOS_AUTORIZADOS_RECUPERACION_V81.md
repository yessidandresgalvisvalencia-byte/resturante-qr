# Ensayos autorizados de avisos, caja y respaldo — r229

Corte: 10 de diciembre de 2026 (Colombia). Alcance exclusivo Finanzas Personales. Sin merge, Render ni datos reales. Remediación de lockfile limitada a esta rama personal, descrita al final.

## Resultado vigente y límites — 10 de diciembre de 2026

Fuente final: `3b10c5acdad94e6ec953372f3fec6412fd2aee7f`, árbol `b384c1c73129f1abd7a51eaf856031e78e8c1a26`. Los cuatro bloques del lote están publicados y verificados en su alcance. [Seguridad y Pruebas](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48542240086) y [Precisión e Integridad, intento 2](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48542239831) completados con éxito: 12 jobs personales aprobados. No equivale a gate independiente de liberación aprobado.

| Alcance verificado | Resultado | Límite |
| --- | --- | --- |
| Módulo en Node 20.20.2 | 2422 aprobadas, 9 omitidas; núcleo 85 y contratos 61 aprobados | Las omisiones se informan; no prueban por sí mismas las integraciones |
| Mongo autorizado | 111 aprobadas, 0 omisiones/fallos | Contenedor de CI; no configura ni acredita permisos de producción |
| Chromium contra backend/rutas/Mongo | 33 aprobadas, 0 omisiones/fallos | Intento 2; duración 118320 ms, cerca del límite de 120000 ms |
| Copia cifrada y restauración aislada | 68 colecciones, 6 documentos, 47054 bytes; captura 147 ms, restauración 1211 ms, edad 1289 ms | Datos sintéticos pequeños; cuarentena vigente; sin custodia ni RPO/RTO productivos |
| Dependencias de producción | Auditoría conocida sin alertas; instalación fijada verificada en CI | No certifica ausencia de riesgos desconocidos |
| Auditoría ampliada | 0 altas/críticas; quedan 2 moderadas de nodemon/minimatch | Requiere solución revisada del entorno de desarrollo; no se usó force |

El primer intento del SHA final no queda oculto: job149137045306 aprobó Mongo 111/111, pero el padre de navegador excedió 120 segundos, canceló escenarios y el job agotó 8 minutos. No registró aserciones financieras fallidas. Se pidió una vez reintentar ese job en el MISMO SHA; GitHub informó el intento 2 del workflow, con nuevos IDs para sus ocho jobs V81. Todos aprobaron; Mongo/navegador constan en job149142876441. No se cambiaron código, aserciones, workflows, presupuestos de tiempo o gates para conseguir el resultado. La variabilidad y el cierre tras timeout siguen pendientes; no se declara estabilidad del presupuesto por un reintento aprobado.

`node scripts/gruk-personal-ledger-mutability-audit.js --enforce` conserva salida 1: no detecta sus patrones revisados, pero informa falta de evidencias de permisos MongoDB de producción, anclajes independientes y cobertura completa. #407 sigue abierto y sin nueva custodia independiente real. Ningún resultado anterior es una certificación externa.

Checkpoint: hijo documental de la fuente final; su SHA se consulta en HEAD de #389. Evidencia estructurada en `evidencias/ENSAYOS_AUTORIZADOS_R229.json`, sin credenciales ni datos reales. Sin merge a feature/main, despliegue Render, cambios a ramas de otros productos ni costos/servicios nuevos. El lockfile solo se actualizó en esta rama de integración personal; manifiesto y código de aplicación intactos.

Siguiente paso recuperable: revisar HEAD/CI/instrucciones; resolver la variabilidad y el cierre del ensayo de navegador sin omitir escenarios ni ampliar límites para simular aprobación; revisar las dos moderadas dev; ampliar la semilla de respaldo a ingresos, gastos, compensaciones, préstamos, metas e identidad sin podar el origen voluminoso ni levantar cuarentena. Después verificar custodia, retención, acceso y llaves independientes, recuperación/RPO-RTO con evidencia real, roles/índices de producción, históricos, carga/dispositivos y compatibilidad operativa antes de integrar o desplegar. Aceptación global incompleta; tarea activa.

Las secciones siguientes conservan el plan y los resultados intermedios por SHA; los pendientes de CI y alertas de esos cortes históricos se sustituyen por este resultado vigente.

## Entrada y plan recuperable

HEAD inicial real de #389: b00c49363e3ef1f9a7242e53e2241b2a0fe563ef, árbol 2f51ae223486899c1bc4f2e1251c9f17f4c66e9b; base feature/finanzas-personales en 652126a03f19fbec3c529cad1e84bff11cd3699e. PR abierto/no fusionado; #407 issue abierto, cuerpo y cuatro comentarios revisados, sin evidencia independiente nueva. Índice local coincide con árbol remoto; no se usa el HEAD antiguo del checkout para publicar. Releídos README raíz/módulo, matriz y checkpoint r228; sin AGENTS.md en checkout, aplican instrucciones del usuario.

CI de entrada: run48530047330 del HEAD exacto,3/4 jobs aprobados; auditoría de dependencias falla. Fuente funcional anterior db80ba3:9/12 jobs aprobados; pendientes concretos de Mongo autorizado y dependencias. No repetir el cambio de disparadores ni la revisión de fechas/compra ya documentada. Plan: corregir causas de ensayos autorizados, separar captura positiva del origen voluminoso sin poda, conservar prueba negativa de capacidad, verificar contratos locales/CI por SHA y dejar checkpoint.

## Bloques seleccionados y aceptación

### 1. Avisos y registro con rol restringido

El fixture de caja había registrado ingreso/gasto sin receptor. El publicador conserva ERROR con reintentarEn futuro; republicar inmediatamente no debe saltarse ese backoff. Se instala un receptor explícito únicamente alrededor de cada registro del ensayo, retirándolo incluso en error; las compensaciones siguen pasando por republicación. No se toca publicador, elegibilidad, demoras, leases ni acuses del producto. Se mantienen cuatro avisos publicados, originales/caja/cursor exactos, concurrencia, rollback y permisos DB, incluido ensayo separado de rechazo/reintento.

El fallo HTTP de registro no era tipo EFECTIVO: r228 identificó de forma imprecisa ese valor en su lista de pendientes. La línea22 de registroOriginalAutorizado usaba OTRA para BANCO MUTABLE; el alta recuperable acepta EFECTIVO/AHORROS/CORRIENTE/BILLETERA. Se cambia solo el fixture a AHORROS, conservando la validación estricta de producto y los casos de copia inmutable de solicitud/usuario, auditoría privada, concurrencia y rollback.

Aceptación: job Mongo autorizado alcanza ambos escenarios sin omitir; caja no duplica efectos; todos los receptores de ensayo se retiran tras error. Las pruebas no acreditan entrega a UI real ni acuse independiente.

### 2. Recuperación integral en una base de ensayo separada

Los escenarios previos de capacidad conservan documentos grandes deliberadamente; capturar todo ese origen excede16MiB de paquete verificable. No se borran, filtran, recortan ni alteran para hacer pasar la copia. Primero se exige que crearRespaldo rechace ese origen completo por capacidad y conserve los conteos. Se mantiene el límite real y el rechazo cerrado.

Para el camino positivo, un helper limitado al contenedor local de CI (URI exacta127.0.0.1:27018/gruk_v81_test_privilegios, sin credenciales/query en URI y no producción) provisiona una base nueva gruk_v81_test_backup_<aleatorio>. Usa el mismo catálogo completo y política de31 colecciones protegidas, con escritor restringido y lector distinto; semillas pequeñas mediante servicios reales de tarjeta, con recibo, deuda, caja y Outbox. No copia una selección engañosa de producción. No reutiliza ni sobrescribe una base.

El contrato existente captura TODO el catálogo de esta base, cifra, archiva con creación exclusiva/permisos0600, restaura BSON e índices a otra base vacía, verifica cuarentena, lector separado, idempotencia por rechazo de destino no vacío y fallo parcial sin sobrescribir ni borrar. La conexión Mongoose del ensayo principal se restablece en finally; el origen voluminoso y las bases del ensayo permanecen hasta terminar el contenedor efímero.

Aceptación: escenario positivo y negativo reales en CI, sin omisiones; métricas captura/restauración/edad/bytes registradas; catálogo/recibos completos, origen preservado y cuarentena vigente. No equivale a backup de usuarios reales ni custodia/retención independiente, RPO/RTO productivos o recuperación garantizada. No se cambia código de producción ni gates.

## Verificación y publicación

Dirigidas iniciales:31 casos,30 aprobados,1 omitido (Mongo local no configurado),0 fallos. Incluyen rechazo de URI/base/producción antes de acceso a cliente y retiro de receptor después de fallo. Integración física se verifica en CI existente, no se reintenta el arranque local previamente denegado. No se modifican workflows ni paquetes compartidos.

Suite local completa:2428 casos,2419 aprobados,9 omitidos,0 fallos (28219.483605ms). ci:personal:349 aprobados,4 omitidos,0 fallos (1731.711899ms). Sintaxis de helpers y git diff --check aprobados. Pendiente CI del SHA publicado en checkpoint/evidencias. Publicación con expected_sha y force:false; si HEAD cambió se relee antes de cualquier actualización, sin sobreescribir trabajo concurrente.

## Bloqueos y siguiente paso

Persisten auditorías de dependencias compartidas (r228:3 altas/2 críticas), #407/custodio independiente real, histórico/migración, verificación de roles/índices reales de producción, respaldo durable/retención/llaves/restore aislado con métricas de producción, carga y dispositivos/compatibilidad operativa. Parches ensayados temporalmente en CI no acreditan dependencia remediada instalada. No reducir gates ni modificar otros productos.

Siguiente: examinar resultados del SHA exacto y corregir causas verificadas de los ensayos autorizados; documentar límites y métricas reales, luego abordar remediación aislada de dependencias y criterios independientes pendientes. Solo integrar feature y desplegar servicio personal si TODOS los criterios quedan aprobados. Tarea activa; continuidad sujeta al entorno y próximas ejecuciones.

## Evidencia de fuente aa863cc y tercer bloque de regresión

Código aa863ccb0ca606ab71c4a678611b2f3ce4f9817a, árbol bc4e4893c09b22c8bd1718dfcc003c7d81312794. Runs reales48539343065/48539343071:9/12 jobs aprobados. En job149127048580, paso de Mongo autorizado:111/111 aprobadas,0 omitidas/fallos. Los dos bloques anteriores quedan verificados en Mongo real con autorización; el job completo falló después en navegador/backend. Métricas del ensayo sintético:68 colecciones,6 documentos,47054 bytes,captura145ms,restauración1299ms,edad del respaldo1377ms. Conserva cuarentena; custodia independiente/RPO productivo=false. No son objetivos garantizados de recuperación ni medición de producción.

La CI ahora alcanza Chromium contra rutas reales/Mongo autorizado. Ese recorrido reportó28/33 casos aprobados y5 fallidos (padre +4 subtests de metas): auditoría, adopción de antigua, ciclo y alta recuperable. Todos esperaban foto financiera con cursor inmutable. Los servicios de metas ya coordinan escrituras mediante revisionCompatibilidad del cursor mutable. No se toca ese comportamiento.

Tercer bloque: corregir siete comparaciones del fixture de navegador para exigir incremento EXACTO1 por alta/corrección/adopción/retiro/restauración y cero incremento adicional al recuperar respuestas por GET. Se comprueban _id, secuencia, hash y forma completa del cursor; todas las cuentas, préstamos, transacciones, imputaciones, compensaciones y Outbox se siguen comparando íntegros. También permanecen las comprobaciones de original/recibo/hash de meta, privacidad, aislamiento, respuesta perdida, una sola solicitud y estado de UI. No se elimina el cursor de la comparación sin validarlo.

Helper de aserción con3 pruebas que aceptan control nuevo/existente y rechazan revisión duplicada, dueño/hash/secuencia/campos distintos, control ausente o efectos en cualquier fuente/caja/Outbox.6 dirigidas aprobadas junto al bloque de respaldo; sintaxis navegador y diff-check aprobados. La suite general anterior pasa2419/9; no se presume el resultado de la nueva fuente ni del navegador hasta nueva CI exacta.

Pendiente observar la fuente hija con la corrección del navegador; conservar evidencia JSON y checkpoint. Las dos auditorías de dependencias siguen fallando por3 altas/2 críticas. No se declaran pruebas completas ni se habilita producción.

## Fuente d730bd4 y cuarto bloque: remediación instalada para la rama personal

En d730bd4cf12c2d9d8a2f201cfeb2c73e0d86c65b (árbol405c949f55e9c799db8f76c035d45122120f8a9e), runs48540406859/48540406899:10/12 jobs aprobados. Mongo autorizado111/111 y Chromium contra backend/rutas/Mongo reales33/33,0 omisiones/fallos. Tercer bloque verificado. Módulo remoto Node20:2422 aprobadas/9 omitidas; núcleo85 y contratos61 aprobados. Solo fallan las dos auditorías de dependencias. Segundo ensayo sintético:68 colecciones/6 documentos/47054 bytes,captura98ms,restore1015ms,edad1074ms. Ambos ensayos conservan cuarentena y no acreditan producción/custodia.

Se reconsidera el pendiente de dependencias a partir de evidencia concreta: artifact16401294776 (remedicion-v81-lockfile-candidato) de ese run contiene manifiesto byte a byte idéntico y lockfile con12 entradas actualizadas dentro de rangos ya permitidos. No requiere cambio de API, manifiesto, scripts, engines, overrides, workflow o configuración de otro producto. La remediación se aplica exclusivamente al lockfile de esta rama personal; main, ramas y despliegues Empresarial/Blushéa no se actualizan.

Cambios principales:mongoose9.11.4→9.13.4,mongodb7.7.0→7.9.1,engine.io6.6.11→6.6.13,socket.io-adapter2.5.8→2.5.9,ws8.21.3→8.23.2; además bson,saslprep,mongodb-connection-string-url,sift,whatwg-url,tr46,webidl-conversions como transitivas resueltas. No se describe a todas como parches semánticos: hay versiones mayores transitivas. La base anterior ya exigía Node>=20.19.0 por Mongo/BSON; se mantiene package.json20.x y se exige CI Node20 antes de aceptar compatibilidad. Render todavía requiere comprobación operativa independiente antes de desplegar.

Proveniencia: lockfile SHA256967f9e2909b4efaf5380fbd180eacb6d8659897cb3aaf73f1ab8ccdbef748dd6. npm ci aislado instala243 paquetes con integridades fijadas; scripts de instalación omitidos solo en esa instalación local de ensayo, sin cambiar gates de CI (que ejecutan npm ci y postinstall reales). npm audit --omit=dev local con la instalación candidata devuelve0 vulnerabilidades en todas las severidades; no certifica ausencia de riesgos desconocidos. No se reemplaza manifiesto ni se confía en archivos temporales para recuperación: el lockfile queda versionado y CI reinstala desde él.

Aceptación del cuarto bloque: instalación reproducible, suites y Mongo/browser reales con nuevas dependencias, audit de producción sin alertas y CI completo del SHA exacto, sin omisiones adicionales ni gates reducidos. Pendiente fuente hija con lockfile y verificación exacta. El intento auxiliar require(engine.io/package.json) está prohibido por exports del paquete; no es fallo de la aplicación, versiones e integridades se cotejan en lockfile y archivos instalados.

Con la instalación candidata local: módulo2431 casos,2422 aprobados/9 omitidos/0 fallos (27167.556975ms); ci:personal349 aprobados/4 omitidos/0 fallos (1795.452824ms). Git diff --check aprobado. Node24 local produce advertencia por engines20.x; la compatibilidad declarada se decide por los jobs Node20 reales, no por esta ejecución local.

### Desarrollo: altas corregidas, moderadas pendientes

Fuente e99f0bf1243212e933331820ac0d4c55ecf45974 (árbol3b004f034955d2f190b626183ce14b9c8152015b) instala el candidato de producción. CI verifica cero altas/críticas de producción; su auditoría ampliada reveló además brace-expansion y picomatch altos en desarrollo. No se ocultan porque el job de desarrollo permita informar sin bloquear.

En instalación aislada, npm audit fix --package-lock-only --ignore-scripts sin --force cambia solo3 entradas dev:brace-expansion5.0.4→5.1.4,picomatch2.3.1→2.3.2,minimatch10.2.4→10.2.6. Manifiesto byte a byte idéntico y paquetes productivos iguales a e99f0b. Se reinstala desde lockfile; prueba funcional básica de expansión/globs aprobada y ci:personal se vuelve a verificar. SHA256 final de lockfile:de477b3bbfb2c41e80bf9c455c968396187c01139fbea9fe9adcb5655f5386e5.

npm audit completo conserva2 moderadas:minimatch y su dependiente nodemon (GHSA-g3hv-75wg-m249/GHSA-c859-jr93-m5j4); recomienda nodemon3.1.11 fuera del rango declarado, etiquetado breaking change. No se ejecuta --force, no se cambia el manifiesto ni se ignoran esas alertas. Queda pendiente una solución compatible o cambio revisado y probado del entorno de desarrollo. Producción sigue auditada por separado; cero alertas conocidas no acredita ausencia de riesgos desconocidos.
