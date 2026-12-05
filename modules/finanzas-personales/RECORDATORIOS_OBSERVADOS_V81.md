# Recordatorios observados, sin presentar importes antiguos como vigentes — r213

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de API/interfaz: contrastar recordatorios con la proyección de préstamo propia en una lectura snapshot y retirar importes desactualizados de la respuesta. Conserva notificación, Outbox y fuentes originales.

## Estado e instrucciones revisados

HEAD #389 `4b9405b6bd0822b22259bb71490f9ba9c1784b2d`, árbol `876d61c8cbc0e067e698f031ffb7cc2a7fc671a6`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada.

Revisados README raíz/módulo, matriz/r212, rutas/notificaciones, interfaz/canal privado y fixture de recordatorios. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal constan resueltas en antecedentes. Plan: evitar saldo antiguo afirmado como actual, lectura/DTO por propietario y límites, aviso socket sin cifras antes de consulta, regresiones y evidencia versionada.

Hallazgo: GET /notificaciones retornaba documentos originales con mensaje «te debe» y la interfaz mostraba el primero sin comprobar cambios posteriores. Socket.IO también imprimía payload.mensaje de un evento potencialmente retrasado. Un préstamo ya pagado/corregido/cancelado podía seguir presentándose con importe antiguo, aunque la notificación conservada fuera históricamente válida.

## Criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| Observación consistente | consultaNotificacionesPersonal.listar lee avisos sin leer y proyecciones de préstamos en la misma sesión snapshot/primary. Captura Date antes de await, reinicia resultado en callback y solo retorna después de cerrar sesión. Fallos no entregan cifras parciales. |
| Propiedad y cota | Ambas consultas filtran usuarioId del JWT, nunca body/query. Avisos:orden createdAt/_id descendente, máximo51, salida50/hayMas explícito. Préstamos:_id en conjunto deduplicado de hasta50 y propietario, maxTimeMS5000, promoteLongs:false. Rechaza respuesta excesiva/duplicada/ajena. |
| Importe contrastado | Solo muestra importe si tipo RECORDATORIO_COBRO, préstamo POR_COBRAR ACTIVO/VENCIDO con saldo entero seguro positivo, contraparte/vencimiento válidos y mismo saldo/contraparte/vencimiento del aviso. DTO dice COINCIDE_CON_PROYECCION y explica que es observación del registro, no saldo bancario. |
| Obsolescencia/no fuente | Pago/saldo/calendario/contraparte/dirección/estado cambiados o datos inválidos producen OBSERVACION_ANTERIOR, sin importe viejo. Vínculo/fuente ausente produce FUENTE_NO_DISPONIBLE. Mensaje fijo: no confirma deuda vigente y debe consultarse préstamo/movimientos. No borra ni marca leído automáticamente. |
| DTO mínimo | Respuesta conserva notificaciones con _id/tipo/titulo/mensaje para cliente existente; agrega versión/consultadoEn/hayMas/certificaSaldoBancario:false. No devuelve payload, mensaje original, usuarioId o proyección completa. observadoEn inválido/futuro queda null; naturaleza OBSERVACION_NO_RECIBO_FINANCIERO. |
| Manejo HTTP | Handler exige sesión, Cache-Control private/no-store, 503 NOTIFICACIONES_NO_VERIFICABLES con mensaje fijo ante fallo. No propaga URI/error interno ni lista parcial. POST marcar leído conserva ruta y control de propietario existentes. |
| Canal/interfaz | Socket RECORDATORIO_COBRO muestra texto fijo «Verificando el préstamo…» y recarga API, sin imprimir cifras/mensaje del evento. Mantiene descarte de conexión/token/pantalla antiguos. La carga de panel existente invalida mensaje anterior mientras consulta; usa título/mensaje DTO con textContent. Recurso versionado20261204-recordatorios-observados-v81. |
| Fuentes intactas | Todas las operaciones nuevas de producto son de lectura. Sin modificación de mensaje/payload original, Outbox, préstamo, caja, pagos o ledger; sin índice/colección/permiso/migración nuevos. |

## Pruebas y evidencia

- node --test test/finanzas-personales/notificacionesObservadasPersonal.test.js test/finanzas-personales/canalPrivadoFrontend.test.js:11 aprobadas,0 omisiones/fallos/cancelaciones;461.281827ms.
- Suite módulo: 2305 casos,2296 aprobados,9 omitidos,0 fallos/cancelaciones;23164.936766ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2680.156ms.
- node --check de servicio/handler/rutas/JS/fixture y git diff --check aprobados; alcance/árbol local/remoto se verifican al publicar.

Ocho pruebas nuevas: coincidencia y DTO sin contenido original; pago/corrección/calendario/estado/importe inválido retiran cifra; fuente ausente/legacy sin vínculo; fecha capturada/callback repetido; prefijo50 y lecturas inseguras/fallos; vacío no certifica ausencia de deuda; handler JWT/cache/error; evento socket retrasado no muestra payload ni cruza sesión. Servicio/handler/código de canal reales con persistencia/sesión/DOM simulados. No es validación en dispositivo o Mongo físico.

Fixture autenticado de recordatorios prepara lectura coincidente y retiro de importe tras cambiar solo la proyección sintética a PAGADO/saldo0, con aviso original intacto; marcador FP_RECORDATORIO_OBSERVADO_V1 preparado, NO ejecutado físicamente aquí. Ese cambio simulado no constituye un pago financiero ni prueba el flujo de pago. No abre conexiones, añade DDL/limpieza ni actúa en datos reales.

## Límites y compatibilidad

COINCIDE_CON_PROYECCION significa igualdad con la proyección leída en ese snapshot; no verifica cadena/recibo original/conciliación bancaria ni custodia independiente. El estado puede cambiar después de la consulta; consultadoEn es reloj de aplicación capturado al iniciar, no timestamp de commit de Mongo. No presenta historial antiguo como estado actual ni convierte aviso en evidencia de cobro. Confirmación/pago y consulta de préstamo siguen sus flujos protegidos.

El prefijo de avisos no es un inventario completo de deudas y hayMas no habilita todavía navegación adicional. La interfaz usa el primer aviso del prefijo, que puede ser anterior/no verificable; no certifica que no existan otros avisos vigentes. Préstamos cuyo vínculo legacy no sea válido requieren revisión sin inferir identidad por nombre/importe. La lectura se acota en filas/tiempo de servidor, no en bytes ni latencia total de red; verificar carga e índices reales antes de producción.

El payload original del evento sigue conservado para auditoría/reintento y puede ser recibido por clientes antiguos; el cliente nuevo lo trata como aviso de recarga. Coordinar despliegue completo de backend/recursos y versiones; no hay despliegue parcial. No elimina observaciones antiguas ni reescribe mensajes para aparentar vigencia. Estado leído/leidaEn no equivale a liquidación de una deuda.

Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir/eludir). #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render pendientes. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `c5aded08f96507d65b4f29ccf668dfbcda88ed49`, árbol `4a57cf621ca5ac79905ab17f6ade3cfde123222e`, padre `4b9405b6bd0822b22259bb71490f9ba9c1784b2d`. Diez rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 20:50:11 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva plan/evidencia/siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Ejecutar ensayo Mongo de avisos y validar interfaz/dispositivos con pago/corrección/respuesta perdida/otra sesión; evaluar navegación de avisos y vigencia por cadenas/recibos sin inventar estados. Completar cierre explícito de solicitudes de ciclo no aplicadas y plan de recuperación posterior a cuarentena. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
