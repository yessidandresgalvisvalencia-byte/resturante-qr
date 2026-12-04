# Recuperación del historial de ciclos de tarjeta — r194

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de consulta del propietario: servicio, GET, navegación integrada y validación de fallos. Desarrollo personal publicado separadamente de producción. No habilita anular/restaurar desde la interfaz.

## Estado revisado y plan

HEAD real del PR #389: `cf75ea5ab00311f714f60c83f80cfc7aa50d5aec`, árbol `2f6a88c0bd79eb16006cba387b68c12fe9649f34`; rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado, GitHub informa mergeable:false; revalidar antes de integrar. Índice local coincide con el árbol inicial. Instrucciones de raíz/módulo y checkpoint r193 revisados; no se encontraron AGENTS.md en checkout/ancestros. #407 es issue abierto, cuatro comentarios consultados, sin evidencia nueva que permita cerrarlo. Actions REST del HEAD, sin filtro de evento: cero ejecuciones; no equivale a verde y no se conoce la causa. No se presupone vigente 649ccda.

Pendiente priorizado: r193 solo exponía ultimaSolicitudId y consultar por clave conocida. Perder las claves anteriores impedía descubrir sus recibos. Se completa historial paginado desde el original propio, sin recrear solicitudes ni repetir pagos. La revisión estricta de fechas/ingresos de gastoInteligentePersonal ya consta resuelta en antecedentes; no se repite.

## Criterios de aceptación del bloque

| Criterio | Implementación y evidencia |
| --- | --- |
| Recuperar claves anteriores por propietario/original | GET /tarjetas/{pagos,compras}/ciclo/:originalSolicitudId/historial; identidad del JWT, original/tipo/recibo/fuentes y cadena completa verificados en una transacción snapshot. Sin usuario elegible en query. |
| Páginas reproducibles ante nuevos ciclos | Cinco recibos por secuencia ascendente; se verifica también el sexto de anticipación. Cursor base64url canónico y acotado a1024 caracteres, liga usuario, original, tipo, hash original, límite inicial de cadena y posición/hash anterior. Prefijo y posición se contrastan con cadena íntegra; nuevos eventos quedan fuera hasta reiniciar. |
| No duplicar ni cambiar efectos | Solo lecturas: no POST, nuevo pago, clave nueva, CAS, escritura de saldo o storage. Pruebas comparan originales, recibos, deuda/cupo/caja, eventos, cursor y Outbox antes/después. |
| No ocultar fallos con páginas parciales | Usuario/tipo ajeno404, cursor malformado400, prefijo/posición/hash contradictorios409; índices/TTL/lecturas/cierre fallan cerrados. Recibo ausente/alterado en una fila verificada invalida toda esa página. Fallos internos HTTP se redactan. |
| Recuperación accesible en la aplicación | Botón Consultar anulaciones y restauraciones en cada recibo original del historial servidor; página siguiente, referencias, motivo/fecha/deltas históricos y hash. Validación de identidad/original, orden, límite estable, importes BigInt, tamaños y formas antes de pintar. textContent para datos del usuario. |
| Aislamiento asíncrono y conservación | Cambiar sesión, página de originales o selección descarta respuesta anterior. Un doble avance no abre dos consultas; fallo retira cifras de esa página y deshabilita continuación. No borra ni altera diario/copia local. HTML enlaza controles únicos y recurso versionado. |

Servicio en cicloTarjetaPersonal.service.js, rutas personales, public/finanzas-personales-tarjetas.js y HTML personal. No modifica esquema, índices, roles ni colecciones. Conserva aplicación financiera interna r193 y su recuperación idempotente sin habilitar ruta pública de aplicación.

## Validación reproducible

Desde raíz del repositorio:

- Dirigidas: node --test test/finanzas-personales/tarjetaHistorialCiclo.test.js test/finanzas-personales/cicloTarjetaPersonal.test.js test/finanzas-personales/tarjetaPrevisualizacionAnulacion.test.js test/finanzas-personales/tarjetaHistorialServidor.test.js —56/56 aprobadas, sin omisiones/fallos/cancelaciones;2576.684226ms. Incluye16 pruebas nuevas del bloque.
- node --test test/finanzas-personales/*.test.js —2130 aprobadas,9 omitidas,0 fallos/cancelaciones;22028.050355ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;2983.331581ms. Las omisiones no acreditan servicios externos.
- node --check del servicio/frontend/helper y git diff --check aprobados.

Casos: compra/pago vacíos y con eventos; más de cinco ciclos; secuencias intercaladas; anexos entre páginas; cursores malformados/ajenos/alterados; original/cadena/Outbox corruptos y fallo de cierre; índices/TTL; consulta HTTP JWT y error privado; UI integrada sin storage/POST, deltas/identidad/límite inválidos, página excesiva, respuestas tardías, doble avance y markup real. Simulador de Mongo/DOM no acredita concurrencia física ni experiencia en dispositivo real.

Helper tarjetaControlAutorizado prepara marcador FP_HISTORIAL_CICLO_TARJETA: consulta snapshot real de recibos V8/V9, aislamiento y ausencia de cambios financieros en el fixture sintético autorizado. NO ejecutado aquí. No cambia conteos, workflows ni gates para aparentar validación.

## Alcance y límites

Cada página lee una instantánea nueva. El cursor conserva pertenencia a un prefijo, no congela las fuentes entre páginas, no certifica saldo/estado actual y no demuestra historia completa. Cadena completa acotada por lector existente a10000 eventos/16MiB; fuentes y ejecución raw acotadas a1MiB; respuesta cliente a16KiB. Una ausencia/alteración de ejecución fuera de las seis filas leídas se detecta al consultar su página, no mediante un supuesto escaneo de todo Outbox. El cursor no es firma de custodio ni autorización financiera.

Requiere original protegido y fuentes presentes. Históricos sin recibo completo siguen pendientes de revisión, sin inventar eventos ni reparar/borrar fuentes. No reconstruye documentos físicamente perdidos; recuperar referencias no sustituye backups. Outbox continúa con entrega mutable y contenido financiero ligado a hash, sin custodia independiente demostrada.

Persisten bloqueos: CI exacta sin ejecuciones; Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json: Operation not permitted, sin repetir/eludir la restricción), concurrencia/roles que nieguen UPDATE/DELETE del historial, índices/validadores efectivos y credenciales separadas; #407/custodio/anclas/auditoría independientes; respaldo independiente/retención/accesos y restauración aislada con RPO/RTO; históricos/migración/seguridad/carga/dispositivos y compatibilidad operativa Node20/Render. No hay evidencia nueva para cerrar esos criterios.

## Siguiente paso

Completar UI de intención confirmada y diario recuperable de ciclos (clave/cuerpo/recibo, respuesta perdida, doble clic/cambio de sesión); junto con sus controles/pruebas, admitir aplicación pública. Después cierre/adopción de solicitudes no aplicadas u obsoletas y archivo/copia portable de ciclos sin pérdida. Este historial permite recuperar claves previas por original aunque no exista diario local. Ejecutar controles reales y obtener CI del SHA exacto antes de cualquier aceptación final.

Sin merge a feature, main, Empresarial, Blushéa, despliegue Render, modificación de datos reales ni costos nuevos. Tarea activa; continuidad condicionada por disponibilidad de las próximas ejecuciones y servicios.

## Publicación recuperable

Código `d3b58f552bba713c97f148b238b8f3646dbc816b`, árbol `b69063b455ee7bfe466060b2c9d3e075ec423297`, hijo del HEAD revisado `cf75ea5ab00311f714f60c83f80cfc7aa50d5aec`. Ocho archivos personales; árbol remoto idéntico al índice validado. Publicado con expected_sha y force:false, sin reescritura de historia. A las01:53:32 Colombia del4 de diciembre de2026, Actions REST del SHA de código (sin filtro de evento) respondió total_count=0 y workflow_runs=[]. No se declara CI verde. No se inicia Render ni se fusiona a feature.

Este checkpoint documental se publica como commit hijo del código anterior; consultar HEAD/historial del PR #389 para su SHA definitivo, sin autorreferencia. Reanudar verificando ese HEAD, base, #407 y CI, y continuar intención/diario de ciclos. No se pierden referencias ni se liberan pendientes por iniciativa automática.
