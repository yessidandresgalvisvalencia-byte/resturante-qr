# Ensayos autorizados de avisos, caja y respaldo — r229

Corte: 10 de diciembre de 2026 (Colombia). Alcance exclusivo Finanzas Personales. Sin merge, Render, datos reales ni cambios de dependencias compartidas.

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
