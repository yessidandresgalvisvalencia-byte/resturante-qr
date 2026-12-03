# Cierre verificable de solicitud de transferencia — r163

2 de diciembre de2026, Colombia. Corte de reloj verificado:3 de diciembre00:01:16UTC, equivalente al2 de diciembre19:01:16 en Bogotá. Solo Finanzas Personales. Padre real `e2fd931a80fb5b1e8115c4d0bb7cb0ac773f6c00`, árbol `2a2de32115721b640aad70959a0f141c08686869`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR #389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto con cuatro comentarios. Instrucciones/matriz/informe r162 revisados; no AGENTS.md versionado encontrado. HEAD verificado en GitHub, no se usó649ccda como actual.

## Bloque y aceptación

Un bloque candidato de API/persistencia/interfaz/recuperación implementado y validado localmente: cerrar explícitamente un intento de anulación/restauración que no se aplicó, preservando su solicitud y produciendo recibo append-only sin caja. Resuelve el bloqueo r162 que no podía inferirse de404/409 o estado general. La aceptación remota/operativa y liberación global siguen pendientes.

El cierre se refiere a **una clave y un cuerpo de intento**, no elimina la transferencia original ni prohíbe que el dueño decida después otra acción nueva confirmada. Si ya estaba aplicada esa misma solicitud, devuelve el recibo financiero original y no la revierte ni inventa prueba de no aplicación.

## Contratos

| Ruta | Contrato y efecto |
| --- | --- |
| `POST /transferencias/:externalId/cerrar-solicitud` | Dueño JWT, header UUIDv4 estable del intento. Body exacto `{confirmacionCierre:true,motivoCierre,solicitud:{tipo,body}}`; body interior es la solicitud original completa de ANULACION o RESTAURACION. Motivo8..240 sin controles/espacios extremos. No acepta filtros ni dueño del body. |
| `GET /transferencias/recibos/:externalId` | Conserva la ruta propia existente. Ahora devuelve recibo financiero aplicado **o** recibo de cierre `noAplicada:true,afectaCaja:false`, siempre tras verificar ambas fuentes y su consistencia. No libera por404. |
| `GET /transferencias/:externalId/cierres?antes=secuencia` | Consulta propia compacta de20 cierres, cursor canónico1..1000, no-store antes de autenticación. El dueño puede encontrar y abrir el recibo aunque pierda sus acuses locales. |

201 al crear cierre;200 para replay/caso ya aplicado. Clave/cuerpo/decisión distintos409; dueño/original inexistente404; índices/lectura no verificables503; campos/coerciones inválidos400. Fallos internos se redactan. El motivo de cierre no sustituye el motivo ni la versión de aplicación guardados.

## Persistencia y concurrencia

1. Nueva colección `fin_cierres_transferencias_personales_v1`, modelo `reciboCierreTransferenciaPersonal.model.js`: dueño, UUID del intento, original referenciado (dueño/UUID/hash/contrato), tipo/body originales, decisión/motivo explícitos, secuencia/hash anterior/actual, fecha y auditoría minimizada. Hash SHA256 canónico con dominio de formato `FP_CIERRE_TRANSFERENCIA_V1` y enlace de contexto de transferencia. Índices únicos `(usuarioId,externalId)` y `(usuarioId,secuencia)`; hooks rechazan UPDATE/DELETE/bulk/save existente incluso si se omite validación.
2. No se usa una fila financiera con delta falso/cero ni se muta el original para representar rechazo. Cierre sin aplicación no escribe cuenta, outbox, pago, reserva ni transferencia; solo recibo de cierre y revisión mutable de control. Secuencia/hash financieros no se cambian. Pruebas comparan literalmente cuentas, originales y outbox antes/después.
3. En snapshot/majority/primary se verifican T y cierres. Si hay aplicación con mismo tipo/body/target se devuelve su recibo; si hay cierre coincidente se devuelve ese cierre; si no existe ninguno se exige original propio protegido y capacidad, se serializa con el cursor canónico por usuario y se inserta cierre append-only. Se vuelve a leer el documento persistido antes del commit, sin estimar que el INSERT bastó.
4. Aplicación de ciclo consulta cierres antes de actuar; un cierre coincidente devuelve el recibo no aplicado sin tocar caja. Otra solicitud con esa clave se rechaza. Transferencia directa original tampoco puede reutilizar una clave cerrada. La admisión r160 y la creación de cierre escriben la misma revisión de control en la misma transacción; la guardia verifica que ningún cierre coexista con aplicación T de su clave. Conflicto de escritura/clave única aborta o se reintenta por driver; no se usa un mutex en memoria como prueba de concurrencia.
5. El verificador propio recorre todos los cierres con índices, orden/secuencia/previo/UUID únicos, dueño y referencia/hash del original financiero. Detecta ausencia del original y contradicción aplicada/cerrada. Lectura acotada1000 filas/16MiB, batch1/maxTimeMS5000, cierre de cursor y errores redactados; recibo nuevo máximo64KiB con _id ya asignado. Capacidad no se libera borrando evidencia. Una cadena llena o alterada falla cerrado.
6. Guardias de HOME/conciliación/admisión verifican también la cadena de cierres; sus fechas no se agregan como movimiento de caja ni exigen nueva ancla. GET y replay coincidentes no escriben otra revisión de control ni producen otro recibo. No se inventa migración para claves/transferencias legadas sin original protegido.

La fila común de control está en una colección mutable separada de los eventos; sirve para forzar conflicto entre transacciones, no como evidencia financiera o contador de saldo. La prueba local no acredita comportamiento real del motor distribuido; el ensayo de réplica se mantiene pendiente abajo.

## Interfaz y control local

El panel muestra Consultar o completar cierre de esta solicitud y un motivo específico. Primero consulta el recibo propio del UUID; si existe, conserva el resultado verdadero. Si recibe404, exige decisión explícita antes de POST de cierre. Nunca trata404,409 o estado general como prueba de no aplicación.

Antes de enviar conserva literalmente usuario, UUID, solicitud original, ruta/body de cierre en `gruk.fp.transferencias.cierre.v1:<usuario>:<uuid>`, con lectura/escritura verificada y control original consistente. No reemplaza decisiones contradictorias ni borra esas evidencias al resolver. Decisión ya guardada bloquea otro reenvío de aplicación; permite consultar/terminar el mismo cierre. El indicador privado de confirmación se consume en el control y no viaja al fetch.

El transporte real valida recibo aplicado/no aplicado ligado al pendiente y conserva INCIERTA hasta guardar acuse y confirmar el control. Una respuesta perdida de cierre se recupera por GET; replay no duplica recibo. Si ya se había aplicado, la UI lo dice explícitamente y no presenta el cierre como reverso. El acuse de no aplicación entra en el historial local como Solicitud cerrada sin aplicar, sin afirmar saldo vigente. Estado financiero/asesoría permanecen bloqueados si falta evidencia o falla almacenamiento.

El historial de cierres del servidor permite consultar el motivo y el recibo sin los acuses de la pestaña. Textos por nodos/textContent, dueño y sesión capturados; no se borra vista/almacenamiento ajeno ante respuestas tardías. Se conserva el diario y su límite r162; copia/archivo/importación específica sigue pendiente. Bundle personal `20261202-cierre-transferencia-v81` uniforme en HTML y regresiones de caché.

## Permisos y respaldo ampliados: operación pendiente

Política insert-only pasa28→29 colecciones e incluye cierres. Respaldo BSON creaV35 con48 colecciones, anexando la nueva sin reordenar históricos; lectorV34 conserva sus47, V33/46 y versiones anteriores. AES-GCM/AAD, retención y prohibición de restauración sobre destino ocupado siguen vigentes. Nuevo caso comprueba compatibilidadV34 sin inventar cierres ausentes. Los fixtures independientes esperan init del modelo nuevo antes de operar.

**Requisito operativo exacto antes de liberar:** con credencial administrativa separada, provisionar colección/dos índices y validadores compatibles; con credencial de aplicación comprobar find/insert/listIndexes y UPDATE/DELETE denegados, incluir cierres en copia independiente/retención/acceso y restauración aislada real. No se ejecutó en producción ni se verificó configuración Mongo efectiva aquí. Cambiar la lista de política y hooks no certifica privilegios del servidor.

## Evidencia local

| Comprobación | Resultado |
| --- | --- |
| `cierreTransferencia.test.js` | 17/17 aprobados;1492ms |
| Dirigidos cierre/backup/roles/versiones | 73/73 aprobados;1452ms |
| Suite completa del módulo | 1733 totales;1724 aprobados;9 omitidos;0 fallos/cancelaciones;22264ms |
| `npm run ci:personal` | 353 totales;349 aprobados;4 omitidos;0 fallos/cancelaciones;2210ms de suite |
| Sintaxis y diff--check | Aprobados |

18 casos nuevos totales:17 del módulo y1 de compatibilidad de respaldo. Los17 ejercitan servicios reales con modelos/sesión sustituidos, DOM/control local y extracción del api real de la página en VM: cierre ausente/replay/GET y clave bloqueada; ya aplicado sin reverso; solicitud obsoleta; cuerpo/decisión/target distintos; confirmación/propietario/original; rollback; índice/cadena alterada y bloqueo HOME; modelo append-only/privacidad; capacidad1000 sin poda; cifrado/BSON del cierre; UI sin commit/aplicada/pérdida de respuesta; fallo al guardar decisión/cancelación; indicador privado fuera de fetch; historial propio sin acuses; HTTP dueño/no-store/redacción/filtros. Se conservan los assertions existentes; helpers de vista se comparten sin cargar suites dos veces. Pruebas antiguas de guardia aislada sustituyen la nueva lectura; casos nuevos cubren su integración real contra dobles.

El recorrido BSON/AES es en memoria y valida referencia contra original del fixture, no backup independiente durable ni restauración operacional.9/4 omisiones de integración local se registran como tales, no aprobaciones de Mongo/Chromium o permisos.

## Integración real preparada, sin atribuir ejecución

Helper autorizado añade `FP_CIERRE_TRANSFERENCIA_MONGO`: carrera entre aplicar y cerrar misma clave/body, un solo resultado persistido (aplicación o cierre), original intacto, total1500, GET/replay sin nuevo efecto. Además un fixture determinístico de cierre sin aplicación exige cuentas/outbox intactos, UPDATE nativo denegado con código13 y dueño ajeno404. Se mantiene el resto de carreras previas y cardinalidad Mongo110/Chromium33. **No ejecutado/acreditado aquí**. La colección nueva necesita provisión/rol real; no se omite esa prueba para liberar.

## CI, límites y liberación

Actions REST exacta del padre sin filtro de evento devuelve total_count0; causa desconocida. Cada SHA publicado requiere su CI propia3workflows/13jobs, Mongo110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones, más marcador nuevo y manifiesto29/V35-48. No se hereda verde de ancestros ni de tests locales. Sin dispatch autenticado disponible para runs ausentes; no se cambian base/estado del PR, gates, timeout, cuotas o costos para simular ejecución.

Cierres tienen capacidad finita independiente; al agotarse conservan pendientes y no se podan. Original ausente, cadena corrupta, cuenta de aplicación desconocida o privilegios incorrectos no producen certificación de no aplicación. Hash encadenado y rol insert-only de aplicación no prueban que un administrador no pueda truncar/recrear todas las fuentes. Se requieren custodia/anclas/auditoría independientes reales; restaurar una copia anterior al cierre no prueba que aquel cierre nunca existió. Antes de reabrir escrituras tras recuperación hay que contrastar evidencia independiente y línea de tiempo; no se sobrescribe producción desde una copia en este trabajo.

Los nuevos diarios/decisiones/acuse siguen siendo de sesión, con almacenamiento limitado y sin copia/archivo/importación específica verificada. Cerrar pestaña o borrar datos puede perder intentos no llegados al servidor; no se recomienda como salida. Esa protección es el siguiente bloque, antes de liberar. Tampoco se acreditaron Safari/dispositivos reales, carga, nueva operación Mongo/roles/migración/configuración o recuperación/RPO-RTO independiente.

Siguen #407/custodio/anclas/auditoría reales; backups independientes/retención/accesos/credenciales/restore aislado; CI exacta, seguridad/dispositivos/carga/compatibilidad e informe final. Sin todo ello no se integra a feature ni se despliega. Sin Render parcial/main/Empresarial/Blushéa, datos reales, borrados/restauraciones/migraciones productivas, servicios o gastos nuevos. No se promete pérdida imposible, seguridad absoluta o escala no medida.

## Plan de continuidad versionado

1. Reabrir este informe/matriz; comprobar instrucciones, HEAD/base/389/407 y CI exacta. Registrar resultados/ausencia, exigir nueva colección/rol/backup y marcador; continuar bloques independientes sin ocultar bloqueos externos.
2. Copia cifrada y archivo/importación de solicitudes, decisiones de cierre y acuses de transferencia: preservar literalmente control/decisión/recibo, separar dueño y frase, no reemplazar diarios existentes, importar en pestaña aislada con consentimiento. Todo pendiente/cerrado exige GET propio aplicado/no aplicado antes de liberar asesoría; fallo/red/storage/sesión/duplicado/capacidad conserva originales. Archivo solo explícito de cerrados con fuentes accesibles, nunca purga automática.
3. Acreditar integración real del cierre/listados/recuperación en Mongo con rol restringido y navegador380/1280/Safari/dispositivos, carreras aplicación-cierre y restauración del formato con métricas explícitas. No declarar evidencia mientras no corra.
4. Seguir metas/reservas/aportes/retiros y archivo verificable sin duplicar Disponible Hoy; obtener evidencias independientes/operativas antes de cerrar #407, merge y despliegue final.

Un bloque candidato local no equivale a aceptación global. Tarea activa con trabajo independiente; SHA/árbol/lease/CI remota se registran en checkpoint descendiente.


## Publicación y checkpoint r163

Código publicado: `ff03cf246e672ca93136b4754a1c059c2d450ddf`; padre `e2fd931a80fb5b1e8115c4d0bb7cb0ac773f6c00`; árbol `46e128552d44114a40b40548e3d61141b93bd16a`, idéntico al índice local probado. Publicación fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81; 30 archivos personales explícitos. PR389 abierto con base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge. #407 sigue abierto.

Consulta Actions REST por SHA de código, sin filtro de evento: `total_count:0`, `workflow_runs:[]`. CI remota pendiente; no se atribuye éxito de otros commits. El commit documental descendiente conserva esta evidencia y este plan; su SHA se obtiene del HEAD remoto y su mensaje, sin autorreferencia circular. Verificar también su CI exacta al retomar. No se hizo despliegue Render ni cambio de configuración/datos reales. Siguiente bloque: copia cifrada, archivo/importación conservadora de solicitudes/decisiones/acuse, con comprobación GET propia antes de asesoría; obtener en paralelo evidencia externa real de CI, custodia y recuperación.
