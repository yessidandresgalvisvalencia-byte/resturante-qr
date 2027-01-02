# Avisos invalidados durante actualización del panel — r215

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de consistencia visual: al iniciar una consulta financiera, retirar los avisos/importes de la página anterior y su cursor hasta recibir una respuesta nueva válida. Fallo de actualización no restaura cifras anteriores.

## Estado e instrucciones revisados

HEAD #389 `5a1b102a5e265e32b44621e3f91075eae2f09d87`, árbol `c03c388dfefe03a34aed1b38f74a3ec3f6563877`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada. Herramientas disponibles revisadas: consulta de runs/logs/rerun, sin herramienta de dispatch/configuración Actions; no se presenta ausencia de runs como CI verde.

Revisados README raíz/módulo, matriz/r214, visor/carga/canal privado y servicio de ciclo tarjeta/pendientes. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/evaluación estricta de gastoInteligentePersonal constan resueltas en antecedentes. Plan: corregir retención de avisos obsoletos durante carga, invalidar paginación anterior y error, probar con load real/DOM simulado y publicar lote recuperable.

Hallazgo: r214 limpiaba la página al solicitar siguiente y al cambiar sesión, pero load del panel solo actualizaba el visor cuando obtenía DTO nuevo. Mientras consultaba, o si fallaba antes de ese DTO, la lista podía conservar el importe de la página anterior aunque Disponible Hoy ya figurara no actualizado. El canal live tenía advertencia, pero el nuevo visor no participaba de esa transición.

## Criterios de aceptación

| Criterio | Implementación y evidencia |
| --- | --- |
| Antes del primer await | load actual invalida visor al iniciar consulta con token/pantalla activos. Retira nodos con importes y cursor, bloquea siguientes y presenta estado Verificando recordatorios. No espera una nueva respuesta para dejar de mostrar la anterior. |
| Error sin cifras antiguas | Catch vigente del panel llama fallar, limpia visor/cursor y muestra Recordatorios no actualizados. No reconstruye avisos desde caché, DOM anterior, evento socket o un cero ficticio. |
| Descarte de página tardía | pendiente/fallar incrementan revisión y retiran contexto de paginación. Una página solicitada antes de nueva carga no puede restaurar contenido ni desbloquear su botón al terminar. Conserva descarte por token/revisión/visibilidad r214. |
| Sesión nueva protegida | Catch de una carga antigua retorna por los controles existentes antes de invalidar avisos de otro token. Se prueba que no llama fallar de la vista nueva. |
| Recuperación normal | Solo recibir con DTO válido del servidor dibuja de nuevo y habilita cursor según hayMas. Fallar no marca leído ni elimina notificación guardada, solicitud financiera o recibo. |
| Compatibilidad | Visor expone pendiente/fallar; principal usa limpiar como fallback con visor anterior y guarda typeof en contextos donde no está inicializado. Ambos recursos versionados20261204-avisos-verificacion-v81. Sin cambios en API, fuentes, dinero, colecciones/índices/permisos ni gates. |

## Pruebas y evidencia

- node --test test/finanzas-personales/visorAvisosPersonal.test.js test/finanzas-personales/panelIndicadoresDesactualizadosV81.test.js test/finanzas-personales/canalPrivadoFrontend.test.js:24 aprobadas,0 omisiones/fallos/cancelaciones;151.324269ms.
- Suite módulo: 2315 casos,2306 aprobados,9 omitidos,0 fallos/cancelaciones;26087.381803ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3430.843157ms.
- node --check de visor/JS y git diff --check aprobados; alcance/árbol local/remoto se verifican al publicar.

Cuatro pruebas nuevas: pendiente/fallo retiran lista y cursor hasta DTO nuevo; paginación anterior resuelta después de fallo no repone datos; load real del principal usa visor real para invalidar antes de esperar red y conservar estado fallido; error de panel de otro token no invalida visor actual. Código real con DOM/red simulados; no es navegador/dispositivo físico ni validación de Mongo/Render. Se conservan regresiones del canal privado/asesoría y limpieza de sesión.

## Límites y bloqueos

Limpiar nodos del visor solo retira una observación visible, no borra datos de MongoDB, notificaciones, Outbox, ledger, almacenamiento de solicitudes ni evidencia financiera. Requiere volver a consultar para dibujar de nuevo; no hay reenvío financiero automático. El error del panel puede retirar avisos aunque su lectura individual hubiera terminado bien: se prefiere esperar una carga completa vigente antes de combinar observaciones.

La corrección actúa al comenzar carga o recibir error; no es actualización continua ni prueba de que un importe permanezca vigente después de pintar. No detecta todos los cambios hechos por otros dispositivos ni confirma cadenas/recibos: se mantienen límites de r213/r214. La navegación sigue usando snapshots por página y orden por referencia. Coordinar backend/HTML/JS en despliegue final; fallback anterior evita fallo pero no certifica mezcla de versiones.

No hubo conexión a Mongo real/Render, cambios de datos reales ni restauración. Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir/eludir), #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `c4193e15479416b6fe02da99efea1cac092bba79`, árbol `5d460ddef2076303c99d6f68feb1316b04c24f3a`, padre `5a1b102a5e265e32b44621e3f91075eae2f09d87`. Siete rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 22:51:58 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva plan/evidencia/siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Validar navegador/dispositivo y Mongo autorizado con actualización pendiente, fallo, pago/corrección y cambio de sesión; completar cierre explícito de solicitudes de ciclo no aplicadas y plan de recuperación posterior a cuarentena. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue. Verificar HEAD/base/pendientes antes de retomar.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
