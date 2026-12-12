# Recibos y selección de restitución V81 con lectura completa y acotada

## Plan r263 y alcance

Entrada real `7f55a10a3c53c63b6a04c403a0e5339153b33729`, árbol `4b97eddf3fee0e80c83bfce8fa15d0fcf64d81bc`, CI48944346462 success verificados. PR389 abierto/no fusionado hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. #407/cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones/README/continuidad/matriz revisados; fechas de próximo ingreso futuro y compra estricta ya implementadas, sin repetirlas.

Un bloque: cerrar la lectura sin cota previa en el servicio de recibos de restitución/cierre y selección de anulaciones. Aunque saldo y escritor ya estaban acotados, estas consultas todavía descargaban toda la cadena. Ahora usan el lector común dentro de la misma transacción snapshot/primary. Se mantienen la auditoría completa de hashes, formato y proyección determinística antes de entregar evidencia histórica o selección. No se incrementan cotas ni se crean checkpoints de confianza implícita.

## Criterios de aceptación

| Ruta GET personal | Resultado dentro de capacidad |
| --- | --- |
| /v81/restituciones/recibos/:id | Mismo recibo histórico propio; no certifica estado actual |
| /v81/restituciones/cierres/:id | Mismo cierre propio, no aplicación de esa intención y sin efecto en caja |
| /v81/restituciones/elegibles | Selección completa propia, sin autorizar automáticamente restitución |

Antes de materializar: medición de hasta2001 eventos y2 cabezas, BSON combinado hasta8MiB y cantidad hasta2000 inclusive, maxTimeMS5000 por consulta y misma sesión. Duplicidad de cabeza/discordancia rechazan; la descarga conserva limit2001/orden de versión y tiempo acotado. La cota de selección de200 anulaciones se conserva: no entregar un prefijo como selección completa.

Capacidad422 con CAPACIDAD_LEDGER_V81_NO_VERIFICADA/no-store, error de lectura503, integridad/proyección409; ningún fallo entrega recibo, lista, cabeza ni saldo parcial. Un404 o422 no prueba que una solicitud anterior no se hubiera confirmado. Conservar solicitud/clave y consultar cuando exista capacidad verificable. No borrar/compactar fuentes para recuperar acceso. Las cadenas mayores requieren ampliar el lector de manera verificable; esa ampliación sigue pendiente antes de producción.

JWT y sesión vigente siguen siendo obligatorios; filtros y cuerpo no escogen otro propietario. Identidad/clave inválidas rechazan antes de abrir sesión. Un propietario vacío conserva SIN_INICIALIZAR y no recibe cabeza nueva. Las consultas no requieren clave contextual ni capturan/redactan auditoría original. La API de interfaz real conserva control y cuerpo de restitución pendiente tras los tres GET422, sin POST ni liberación de asesoría, también al recargar.

## Validación

19 pruebas nuevas y37 dirigidas: rutas normales, errores422/503/409 con cierre de sesión, privacidad y snapshot, hash válido con proyección huérfana, alteraciones/formato futuro, parámetros inválidos antes de DB, respuestas HTTP sin parciales y API real/control persistente/cuerpo literal/recarga. Los dos fixtures previos se adaptan para simular las nuevas respuestas Mongo y pasan por el lector común; se conservan sus aserciones de200/201 elegibles, hashes, vacío y autenticación.

El helper nuevo se ejecuta solo en el fixture CI autorizado existente con DB/URI exactas, fuentes sintéticas y separación de credenciales ya establecida. Semilla canónica de2000 eventos con restitución/cierre y anulación todavía elegible; tres GET normales sin clave contextual. Aislamiento404, filtros400, sinJWT401 y vacío sin cabeza. Inserta un evento2001 sintético por administrador entre la medición y materialización: el recibo del snapshot anterior debe mantenerse exacto y la siguiente consulta debe rechazar. Prueba nueve HTTP422 en tres rutas por cantidad/evento grande/cabeza grande. Conserva2000 originales literalmente y huellas BSON del ledger de los usuarios del ensayo, además de caja/compensaciones/outbox/cursor globales. El campo grande de cabeza es una anomalía sintética explícita; no se atribuye formato válido. No inicia Mongo local ni borra/restaura producción.

Pendiente al publicar fuente: CI del SHA exacto, marcador FP_RECIBOS_RESTITUCION_ACOTADOS_V81_MONGO, regresiones y métricas reales. Registrar evidencias/RECIBOS_RESTITUCION_ACOTADOS_R263.json y actualizar continuidad/matriz.

## Límites y siguiente paso

La cota ahora puede impedir consultar recibos de cadenas grandes; no acredita rechazo de la intención ni autoriza borrar pendientes. No se implementa ampliación de capacidad ni recuperación del cuerpo base V81 en este lote. No equivale a auditoría externa o aceptación manual/dispositivos físicos.

#407/custodio/anclas independientes reales, copias independientes completas/retención/accesos/llaves/RPO-RTO productivos, roles e índices productivos, cobertura completa de escritores/lectores, migración/compatibilidad global, carga/rendimiento causal y aceptación manual/dispositivos/Safari siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos; gates intactos.

Siguiente: verificar CI/checkpoint; ampliar capacidad con verificación íntegra y originales conservados, completar recuperación de cuerpo base V81 y cobertura restante; obtener evidencias externas reales. GitHub publicado no equivale a Render desplegado/verificado.
