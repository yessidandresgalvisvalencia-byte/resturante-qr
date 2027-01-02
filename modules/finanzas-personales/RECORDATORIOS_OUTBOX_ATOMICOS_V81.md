# Recordatorios con Outbox atómico — r208

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: cada recordatorio nuevo y su aviso durable se insertan en una misma transacción Mongo; reintentar la clave diaria verifica el vínculo existente, sin emitir directamente ni duplicar notificaciones. No prueba entrega al navegador ni saldo bancario.

## Estado, instrucciones y plan revisados

HEAD real #389 `6eee581405e181e59b7f1a2fcf083f1f8ed13621`, árbol local `a8c81b7a750888560d150caf277bc115bafbe915`. Rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo y cuatro comentarios revisados sin nueva evidencia independiente. Actions REST del HEAD, sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada.

Revisados README raíz/módulo, matriz, r206/r207, modelos, publicador, servidor, recordatorios, política de privilegios/provisión/índices y respaldo V37. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/evaluación estricta de gastoInteligentePersonal constan resueltas en antecedentes. Plan: cerrar ventana Notificacion.create→emitFinancial, comprobar índices antes de escribir/arrancar, conservar legado, probar normal/fallos/reintentos e integrar ensayo autenticado pendiente.

Hallazgo: si la emisión directa fallaba después de crear la notificación, el siguiente intento encontraba clave diaria duplicada y omitía el aviso. Un 11000 se interpretaba sin verificar qué se había persistido. No había registro Outbox para recuperar esa emisión.

## Criterios de aceptación

| Criterio | Implementación y evidencia |
| --- | --- |
| Unidad atómica nueva | registrarRecordatorio lee notificación/préstamo en snapshot primary y crea notificación + Outbox con misma sesión y majority. No modifica préstamo, cuenta, pagos ni ledger. Fallo de cualquiera de los INSERT revierte ambos. |
| Identidad estable | eventId SHA256 del dominio FP_RECORDATORIO_OUTBOX_V1, propietario y clave COBRO:prestamo:diaBogota. No es firma ni autenticación. Metadatos opcionales entregaVersion/entregaEventId vinculan la nueva notificación a Outbox. |
| Replay comprobado | Comprueba propietario, versión, eventId, tipo, préstamo, aggregateId y payload/mensaje contra aviso leído en la misma sesión. Solo entonces YA_ENCOLADO. Ausencia/incoherencia/11000 falla genérico, sin convertirlo automáticamente en éxito. No exige PUBLICADO para confirmar que fue encolado. |
| Respuesta perdida | Resultado sale después de commit y cierre de sesión; cierre incierto falla. Reintento conserva misma identidad y verifica ambas fuentes. Callback reiniciado no reutiliza resultado del intento abortado. |
| Protección previa | Índices físicos únicos completos (usuarioId,clave) y eventId requeridos al arrancar y por operación. Rechaza sparse/parcial/TTL/collation no simple e indisponibilidad de catálogo, sin DDL ni reparación. |
| Observación exacta | Captura Date antes de await, día civil Bogotá con formatToParts y límite final de mañana; relee préstamo propio elegible en transacción. Rechaza saldo no entero seguro/positivo, contraparte inválida o fecha no Date/finita/en rango. Payload conserva observadoEn, vencimiento e importe observados. |
| Entrega recuperable | RECORDATORIO_COBRO admitido por esquema Outbox y catálogo del bus ya existente. Publicador periódico r203–r206 reclama/reintenta/espera consumidores. No se emite desde callback transaccional ni se mezcla I/O externo con reintentos de Mongo. |
| Legado conservado | Notificaciones previas sin ambos metadatos devuelven LEGADO_REQUIERE_REVISION. No crean Outbox, no se reemiten, borran, certifican o actualizan. Un metadato parcial/incompatible falla cerrado. leidaEn y API de lectura conservan su contrato. |
| Lote acotado | Lista solo IDs/propietarios, orden _id, máximo5001 y maxTimeMS5000; fila5001 rechaza antes de insertar, sin truncar silenciosamente. Resultado distingue encolados/duplicados/legados/no elegibles; retira emitidos para no afirmar entrega. |

## Pruebas y evidencias

- node --test test/finanzas-personales/recordatoriosOutboxPersonal.test.js test/finanzas-personales/baseOperativaPersonal.test.js test/gruk/arranque-personal-no-bloqueante.test.js:23 aprobadas,0 omisiones/fallos/cancelaciones;494.688166ms.
- Suite módulo: 2273 casos,2264 aprobados,9 omitidos,0 fallos/cancelaciones;24873.847677ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2835.904534ms.
- node --check de servicio/modelos/server/fixtures y git diff --check aprobados; árbol local/remoto y alcance se comparan al publicar.

Diez pruebas nuevas: sesión común/replay/aislamiento de filtros; rollback de cada INSERT y respuesta de commit perdida; legado/vínculo alterado; índices inseguros y fallos de sesión/lectura/cierre; medianoche/cambio de año/copia de fecha; entradas/documentos inválidos y no elegible; reinicio de callback; cota5001/contadores; enum/modelos compatibles; arranque bloqueado sin índices de recordatorios. El fallo inicial de comparación de objeto de otro contexto VM se corrigió comprobando su propiedad promoteLongs; no se modificó la implementación para evadirlo. Persistencia/transacción/timers/red de estas pruebas están simulados.

Fixture helpers/recordatoriosOutboxAutorizados.js conectado al ensayo autenticado existente de Outbox: prepara carrera/replay con una notificación/evento, rollback de notificación al fallar Outbox, legacy intacto y ausencia de cuenta/transacción financiera para usuario sintético. Marcador FP_RECORDATORIO_OUTBOX_ATOMICO_V1 preparado, NO ejecutado físicamente aquí. No abre conexiones, hace DDL o limpieza propia. Provisión del fixture incluye índices de todos los modelos y rol separado para proyecciones; no acredita privilegios reales de producción.

## Compatibilidad, límites y bloqueos

Mismas colecciones, índices y acciones de DB ya declarados; nuevos campos opcionales y enum Outbox. No se migran documentos ni se crea índice/rol desde aplicación. Producción debe comprobar listIndexes/find/insert necesarios para notificaciones/Outbox con su credencial y transacciones soportadas; la política de privilegios del ledger no certifica estas proyecciones como INSERT-only. Backup V37 ya incluye ambas colecciones y conserva campos BSON; Outbox restaurado sigue en cuarentena. No se cambia formato/catálogo de backup ni se habilita entrega posterior a restauración.

Aviso describe la observación de la proyección de préstamo al capturar; no certifica historia completa ni estado vigente después de correcciones, pagos o retiros posteriores. Mantiene un aviso por préstamo/día y no reemplaza importe de un aviso anterior por el saldo actualizado. Se requiere UX/política para retirar advertencias obsoletas sin borrar su evidencia. No añade dinero a caja ni autoriza Disponible Hoy. Las colecciones de notificaciones/Outbox son operativas mutables; el vínculo no equivale a una ancla independiente.

Cada préstamo usa su propia transacción: un lote fallido puede haber confirmado filas previas, que el reintento verifica sin duplicar. Un documento inválido puede detener el lote y requiere diagnóstico; no se limpia/descarta automáticamente. Límite5000 global no es un plan de escalado; superar capacidad bloquea y exige paginación/revisión antes de producción. maxTimeMS limita consulta de servidor, no todo el tiempo de red o lote. Mantiene r207 para no solapar intervalos locales, no lock entre réplicas; índices y transacciones resuelven las carreras por clave. Falta medir carga, latencia y equidad entre usuarios.

Encolado no es publicación ni entrega al navegador. Si no hay consumidor/acuse o falla publicación, Outbox conserva pendiente/error; solo su publicador registra PUBLICADO bajo r206. No se promete exactamente una vez en socket. Workers antiguos podrían seguir creando avisos sin Outbox/marcando publicado sin acuse: coordinar versiones antes del despliegue final. Contrato interno de ejecutar cambia a encolados; servidor ignora retorno y no se encontró otro consumidor de emitidos.

Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir); #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración-RPO-RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. No se reduce gate ni se afirma certificación externa.

## Publicación y CI del SHA

Código publicado `97e419159c912f0558469e87a2b748f7290a1c90`, árbol `8498944049e3096280f25560428b3757894650e0`, padre `6eee581405e181e59b7f1a2fcf083f1f8ed13621`. Diez rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 15:49:40 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva evidencia y siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Volver a consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Ejecutar ensayo autenticado preparado y revisar observabilidad de cola/estancamiento/legado, avisos obsoletos y paginación equitativa sin inventar recibos ni limpiar fuentes. Completar cierre explícito de solicitudes de ciclo no aplicadas y procedimiento operativo posterior a cuarentena. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue.

Solo GitHub personal. Sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente y continuidad sujeta a servicios/próximas ejecuciones.
