# Respaldo de fuentes y referencias de recuperación — r197

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: ampliar el respaldo financiero a fuentes/cabeceras omitidas y bloquear capturas cuyo manifiesto no cubra el historial protegido. Captura/cifrado/restauración y compatibilidad histórica probados localmente. No se ejecutó un backup ni una restauración de datos reales.

## Estado inicial y prioridad

PR #389 abierto/no fusionado: HEAD real `5c13a955c66b9210fa9870a7af28df394a7f446f`, árbol `3d2607e0930e7bfdf176eff06131151c884bf4e2`; rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. Índice inicial coincide con el árbol remoto. GitHub informa mergeable:false; revalidar antes de integrar. No se presupone vigente649ccda.

Instrucciones raíz/módulo, matriz y checkpoint r196 revisados; no se encontraron AGENTS.md en checkout/ancestros. #407 es issue abierto con cuatro comentarios consultados, sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve cero ejecuciones; causa no demostrada. Fechas/condiciones estrictas de gastoInteligentePersonal ya constan resueltas en antecedentes, sin repetir trabajo.

Hallazgo prioritario: el manifiesto V35 tenía48 colecciones y omitía fin_recibos_tarjetas_personales_v1, aunque la política de historial ya la protegía. La revisión de modelos también identificó fuera del respaldo fuentes legacy, cabeceras V81/decisión y reporte de migración. Eso es una brecha de cobertura; no demuestra que haya ocurrido pérdida de datos. Se priorizó corregirla antes de crear más fuentes para el cierre de solicitudes. El cierre seguro de intenciones sigue pendiente, sin deducir ausencia de aplicación desde404.

## Criterios de aceptación del bloque

| Criterio | Resultado implementado |
| --- | --- |
| Conservar recibos y referencias esenciales | Manifiesto V36 de53 colecciones: añade fin_recibos_tarjetas_personales_v1, fin_movimientos, fin_cabezas_v81, decisionchainheadpersonals y fin_migraciones_personales. Captura original BSON, auditoría y metadatos sin recalcular, migrar ni corregir las fuentes. |
| Evitar nuevas omisiones de historial protegido | verificarCoberturaProtegida compara manifiesto con las30 colecciones de la política append-only y cuatro referencias de recuperación. crearRespaldo ejecuta la comprobación antes de usar cliente/sesión. Si falta una, rechaza la captura; no la excluye silenciosamente. No afirma cobertura completa de la aplicación. |
| Mantener archivos anteriores | Formatos V1–V35 conservan sus manifiestos. V35 lee48 colecciones, V36 exige53. No se inventan recibos/cabeceras al abrir un paquete antiguo ni se renombra un archivo viejo como V36. AAD/formato de cifrado AES-GCM existente se conservan. |
| Captura consistente y sin escritura | Snapshot/primary y catálogo/índices antes/después; rechazo de colección ausente, lectura no BSON, cambio de catálogo/índice o fallos de cierre. Pruebas comparan originales, recibos, cadena, deuda/cupo/caja y Outbox antes/después. Sin aprovisionamiento o limpieza. |
| Restauración aislada verificable | Prueba positiva de restaurador existente con driver simulado: destino nuevo/vacío, BSON e índices exactos, recibo/ejecución semánticamente verificables y fuente intacta. Reintentar en destino ocupado no sobrescribe. Fallo de INSERT/índice/relectura mantiene cuarentena INCOMPLETO; URI/archivo inválidos no conectan. |
| Evidencia y límites recuperables | Inventario versionado identifica todas las colecciones protegidas cubiertas y15 modelos aún fuera del alcance. Fixture autorizado añade comprobación explícita de recibos originales antes/después de captura/restauración. Ejecución física pendiente. |

No añade colecciones al servidor, no cambia roles/índices existentes, no ejecuta migraciones ni altera registros. Se amplía el alcance del formato y de capturas futuras. Provisión, capacidad y permisos reales de las53 colecciones deben verificarse antes de usarlas operacionalmente.

## Evidencia local

Desde raíz del repositorio:

- node --test test/finanzas-personales/respaldoTarjetaPersonal.test.js test/gruk/respaldo-financiero-personal.test.js test/finanzas-personales/cierreTransferencia.test.js —61/61 aprobadas,0 omisiones/fallos/cancelaciones;1550.185694ms. Siete pruebas nuevas de integración/cobertura con casos normales y de fallo; mantiene vectores de lectura V1–V35.
- node --test test/finanzas-personales/*.test.js —2167 aprobadas,9 omitidas,0 fallos/cancelaciones;26443.175456ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3419.413596ms.
- node --check del servicio/helper y git diff --check aprobados.

Pruebas usan servicios reales con persistencia/driver simulados, sin conexión de MongoDB. Incluyen COMPRA/PAGO y ejecución compensatoria ligada a recibo, conservación de BSON/campos/cabeceras/legacy y de índices únicos del recibo, comparación por bytes en restauración, destinos ocupados, fallo antes de conectar, cuarentena y autenticación del archivo. El error inicial del test al validar un evento BSON con _id se corrigió usando el mismo contrato del lector de cadena que separa _id del payload firmado; no se relajó el validador de producción.

Helper respaldoFinancieroAutorizado prepara FP_RESPALDO_TARJETA_V36: exige recibos sintéticos previos, valida semánticamente los BSON de la captura y compara bytes en el destino de ensayo. NO ejecutado aquí. No se cambian workflows, umbrales ni omisiones para aparentar CI verde.

## Inventario y límites de recuperación

[evidencias/ALCANCE_RESPALDO_R197.json](evidencias/ALCANCE_RESPALDO_R197.json) es inventario estático del código, no de documentos reales:53 colecciones incluidas,30 historiales protegidos cubiertos, cero historiales protegidos omitidos. Quedan15 modelos personales fuera del alcance, incluidos identidad/autenticación, sincronización de derechos, progreso, preferencias, feedback, recomendaciones, reportes y notificaciones. Antes de declarar recuperación completa se debe clasificar cada uno, incluir datos persistentes necesarios y definir revocación/reconstrucción segura de material efímero. No se reconstruyen identidades ni credenciales por presunción.

Las capturas V35 anteriores no contienen las cinco colecciones añadidas y no pueden recuperarlas de la nada. Las nuevas capturas requieren que existan las53 colecciones ordinarias y conservarán los límites existentes:5000 documentos por colección,16MiB verificables, retención explícita, lectura BSON e índices sin TTL. Exceder capacidad falla; no descarta registros ni desactiva gates. No se ha verificado capacidad para el volumen de producción.

El cifrado y el ensayo local no acreditan custodia independiente, retención durable, control de acceso de archivos/llaves ni RPO/RTO de producción. RestaurarEnEnsayo sigue limitado a loopback:27018, base nueva con prefijo de pruebas y fuera de NODE_ENV=production; no sobrescribe producción, no borra un destino parcial ni pone una aplicación a atender desde la copia.

No se ejecutaron nuevas operaciones Mongo por la restricción ya documentada en evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted), ni se eludió. Persisten CI exacta sin ejecuciones, Mongo autorizado/roles sin UPDATE/DELETE del historial/índices/credenciales separadas, #407/custodio/anclas/auditoría independientes, backup independiente completo y restauración aislada con métricas reales, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad operativa Node20/Render. Nada de esto se considera resuelto por pruebas simuladas.

## Siguiente paso recuperable

Clasificar y completar el alcance de los15 modelos restantes antes de afirmar respaldo completo de la aplicación; verificar permisos/retención/llaves y restauración en Mongo autorizado. Continuar resolución explícita de solicitudes de ciclo no aplicadas/obsoletas con fuentes originales protegidas, exclusión atómica frente a aplicación y recibo recuperable; revisar consumidores Outbox antes de admisión pública. Mantener separado GitHub de producción y obtener CI del SHA exacto/evidencia de #407 antes de aceptar liberación.

Sin merge a feature, cambios en main/Empresarial/Blushéa, despliegue Render, datos reales ni costos nuevos. Tarea activa; continuidad condicionada por disponibilidad de próximas ejecuciones y servicios.

## Publicación y checkpoint

Código `7fae7a09e07231ac59bf0a8684049bf7db66aad5`, árbol `843a84313c47ac6609b6852840d27990b8f86d9d`, hijo del HEAD revisado `5c13a955c66b9210fa9870a7af28df394a7f446f`. Ocho archivos personales; árbol remoto idéntico al índice validado. Publicación con expected_sha y force:false, sin reescritura de historia. A las04:54:48 Colombia del4 de diciembre de2026, Actions REST del SHA de código, sin filtro de evento, devolvió total_count=0, workflow_runs=[]. No se declara CI verde ni se cambia ningún gate. Sin merge ni Render.

Este checkpoint documental se publica como hijo del código anterior; su SHA definitivo se obtiene del HEAD/historial del PR #389, sin autorreferencia. Reanudar desde ese HEAD comprobando base, #407 y CI, y continuar alcance pendiente de recuperación y cierre seguro de solicitudes. Mantener originales y distinguir respaldo probado con driver simulado de restauración física pendiente.
