# Navegación de avisos propios — r214

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: acceder a los avisos sin leer posteriores al primer prefijo de50, con cursor por referencia, reintento seguro de lectura y visor que descarta respuestas de otra sesión. No modifica avisos ni operaciones financieras.

## Estado real e instrucciones

HEAD #389 `5e176a1cd5d903207a1b9ff7206185bbf2c36b6b`, árbol `979fa44337b637c8f1d4fa28f4d6bad4e82d91b3`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada.

Revisados README raíz/módulo, matriz/r213, consulta/handler de avisos, panel/carga/canal/limpieza de sesión y pendientes de ciclos. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/evaluación estricta de gastoInteligentePersonal constan resueltas en antecedentes. Plan: cerrar acceso incompleto a avisos, validar cursor/propietario, visor con reintentos y aislamiento, pruebas de integración y evidencia.

Hallazgo: r213 informaba hayMas después de50 avisos, pero no permitía solicitar el siguiente prefijo. La interfaz solo presentaba el primero en el canal. Avisos guardados fuera del primer prefijo quedaban inaccesibles desde esta consulta.

## Criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| Cursor de lectura | GET /notificaciones?antes=<ObjectId> conserva filtro de propietario y leidaEn:null, agrega _id menor que antes y orden _id descendente. Máximo51 filas leídas/50 visibles; cursorSiguiente es última referencia visible solo cuando hayMas. No es autorización ni clave de escritura. |
| Validación | Handler rechaza cursor ambiguo/array/objeto/número/formato inválido con400 antes de servicio. Servicio captura string/fecha, verifica propietario/orden estricto/referencia menor que frontera y sesión snapshot. Cursor ajeno nunca amplía usuarioId autenticado. |
| Semántica de orden | Respuesta orden REFERENCIA_DESCENDENTE. No llama a ese orden cronología contable ni fecha de creación: ObjectIds custom/legacy pueden no reflejar el tiempo real. Se sustituye orden createdAt por referencia estable para evitar empates sin un cursor de fecha inventada. |
| Visor integrado | Panel Recordatorios guardados con lista, estado accesible y Ver siguientes avisos. Usa primera respuesta de load; la siguiente página usa exclusivamente GET. Representa título/mensaje con textContent, sin HTML recibido ni importes del payload Socket. Conserva contraste r213 por página. |
| Lectura pendiente/fallo | Durante paginación borra la página anterior visible y bloquea doble clic. Fallo permite reintentar exactamente el mismo cursor, sin presentar contenido anterior como vigente. DTO incorrecto/cursor sin avance no duplica página ni inventa finalización. |
| Aislamiento | Captura token/revisión/visibilidad y revisión propia de visor. Cancelar solicitudes/cambiar sesión limpia lista y descarta éxito/error tardío; nueva primera página invalida paginación previa sin que su finally desbloquee otra consulta. Sin almacenar avisos en localStorage/sessionStorage. |
| Integración compatible | Script del visor cargado antes del principal; recursos versionados20261204-avisos-navegacion-v81. Inicialización exige nodos presentes para evitar bloquear panel con HTML anterior. Backend mantiene _id/titulo/mensaje y contrato inicial sin antes; clientes previos siguen pudiendo leer primera página. |
| Conservación | Sin POST financiero, marcado leído automático, DELETE, actualización de mensaje, DDL, índice/colección/permiso o migración nuevos. No borra para facilitar paginación ni altera solicitudes pendientes. |

## Pruebas y evidencia

- node --test test/finanzas-personales/notificacionesObservadasPersonal.test.js test/finanzas-personales/visorAvisosPersonal.test.js test/finanzas-personales/canalPrivadoFrontend.test.js:17 aprobadas,0 omisiones/fallos/cancelaciones;343.382827ms.
- Suite módulo: 2311 casos,2302 aprobados,9 omitidos,0 fallos/cancelaciones;24593.152137ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3021.315808ms.
- node --check de servicio/handler/visor/JS/fixture y git diff --check aprobados; árbol local/remoto y alcance se comparan al publicar.

Seis pruebas nuevas: cursor recorre51 avisos sin repetir y referencia no amplía propietario; handler valida cursor antes de leer; visor texto seguro/página/doble clic; fallo y reintento con misma referencia; cambio de sesión/revisión/visibilidad/primera página descarta respuesta anterior; DTO/cursor inválido no inyecta ni duplica. Persistencia/DOM/red simulados; no validación de dispositivos reales. Pruebas de r213 ajustan el adaptador simulado a orden/límite/filtro de la nueva consulta, conservando errores/propiedad/fechas.

Fixture autenticado de recordatorios prepara51 avisos sintéticos adicionales y dos páginas con IDs propios sin duplicación ni ocultar filas por el límite; marcador FP_AVISOS_CURSOR_PROPIO_V1 preparado, NO ejecutado físicamente aquí. Es inserción exclusiva de fixture aislado para validar lectura, no una nueva escritura de producto ni conexión/limpieza real. Ensayos físicos siguen pendientes por bloqueo Mongo documentado.

## Límites y compatibilidad operativa

Cada página es su propio snapshot; no existe una vista congelada de todas las páginas. Avisos marcados leídos entre consultas pueden desaparecer y nuevas inserciones con referencia menor que cursor pueden aparecer después. La navegación no certifica historial completo, cantidad total de deudas, inexistencia de pendientes ni saldo bancario. Nuevos avisos con referencia mayor que la frontera se ven al actualizar primera página. No hay cursor firmado/expirable porque no autoriza lecturas ajenas; el filtro de propietario sigue siendo obligatorio.

El visor sustituye una página por la siguiente, sin acumular historial de páginas ni botón anterior; actualizar el panel vuelve a la primera. Se mantienen solo avisos sin leer: la recuperación/listado de avisos leídos exige otro alcance explícito. La consulta todavía contrasta proyección, no cadenas/recibos de deuda; r213 conserva sus límites. No se añade consejo monetario ni se consideran avisos fuentes de caja.

No se añaden índices: comprobar plan físico de _id con filtro usuario/leidaEn y carga real; maxTimeMS no acota todo el tiempo de red. La cota es de filas, no bytes. Versiones de HTML/JS/backend deben coordinarse en despliegue final; no se despliega parcialmente. El fallback para HTML anterior evita fallo de inicialización, pero no añade navegación a una página sin sus nodos.

Persisten CI exacta sin ejecuciones y Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir/eludir). #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render pendientes. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `712e5d4c948143b702988d0f6e46cf05a62a7f75`, árbol `6ad90c3932515ad7ef71bb9d4f0471180f477738`, padre `5e176a1cd5d903207a1b9ff7206185bbf2c36b6b`. Diez rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 21:53:05 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva plan/evidencia/siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Validar navegador/dispositivo y Mongo con páginas/avisos concurrentes, lectura tras pago/corrección y cambio de sesión; revisar vigencia contra fuentes protegidas cuando corresponda. Completar cierre explícito de solicitudes de ciclo no aplicadas y plan de recuperación posterior a cuarentena. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue; verificar HEAD/base/pendientes al retomar.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
