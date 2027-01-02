# Compra ligada al precio y a la consulta vigente — r216

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: impedir que la interfaz presente como actual una evaluación de otro precio, sesión o consulta financiera. Publicación de desarrollo, sin integración ni despliegue.

## Estado, plan y alcance

HEAD real de #389: `df2cb7b10df8324cb414a8b027d39a9ce8249d68`, árbol `99e45885a382d862f531d0d2217a984486733a7a`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto: cuerpo y cuatro comentarios revisados, sin evidencia independiente nueva. Actions REST del HEAD, sin filtro de evento: total_count:0/workflow_runs:[]. Ausencia de ejecuciones no acredita CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz y r215, gastoInteligentePersonal.service.js, validación conversacional/fechas/compromisos, ruta y formulario de evaluación, cancelación de sesión, invalidación y carga del panel. No hay AGENTS.md en checkout; aplican instrucciones del usuario. La validación estricta de fecha futura/importe del ingreso, conciliación, obligaciones y cálculo determinístico ya existe: se conserva, no se cuenta otra vez como bloque nuevo.

Hallazgo: el formulario capturaba monto y token al enviar, pero no invalidaba el análisis al editar el monto ni distinguía dos lecturas de compra fuera de orden. invalidarAutorizacionDisponible retiraba el texto visible, pero una respuesta en vuelo podía reponerlo al actualizar el panel sin cambiar la revisión financiera. El finally anterior liberaba incondicionalmente el botón.

Plan completado: ligar cada análisis a revisión local, texto del precio, token/revisión de sesión y control financiero; retirar el análisis ante edición/invalidación/cancelación; serializar clics de la misma consulta y aislar respuestas reemplazadas; comprobar comportamiento normal y fallos con formulario/control/panel reales y red/DOM simulados.

## Criterios y evidencia

| Criterio | Resultado verificable |
| --- | --- |
| Precio vigente | input invalida y retira respuesta inmediatamente. Un cambio A→B→A incrementa revisión: A anterior no vuelve a aparecer aunque el texto final coincida. |
| Consulta única en vuelo | Clic repetido sin cambios no envía otra lectura. Editar precio permite una consulta nueva; la anterior no pinta, informa error ni libera su botón. |
| Panel y sesión | invalidarAutorizacionDisponible y cancelarSolicitudes llaman invalidación del evaluador. load real invalida antes de esperar sus fuentes. Captura revisión de sesión además de token: cerrar/reabrir con el mismo token descarta la respuesta anterior. |
| Defensa adicional | Al volver de await se compara también texto actual del input, visibilidad y control financiero vigente; un cambio programático de valor sin evento no acepta la respuesta pendiente. |
| Fallo seguro y recuperación | Error vigente muestra mensaje fijo sin detalles del servidor, conserva respuesta vacía y permite reintentar. Error antiguo no reemplaza resultado nuevo. FALTAN_DATOS sigue sin autorización; texto del servicio se representa con textContent. |
| Integración y conservación | Solo POST /gastos/evaluar, sin alta financiera ni reenvío de escrituras. No cambia API, cálculos, fuentes, diarios de solicitudes, ledger, Mongo, roles/índices ni gates. HTML actualiza versión del JS principal a 20261204-compra-precio-v81. |

## Pruebas realizadas

- Dirigidas: node --test test/finanzas-personales/compraGmfPreventiva.test.js test/finanzas-personales/compraEntradaEstable.test.js test/finanzas-personales/panelMutacionesFinancierasFrontend.test.js test/finanzas-personales/panelIndicadoresDesactualizadosV81.test.js: 67 aprobadas,0 omitidas/fallos/cancelaciones;426.857317ms. Incluyen última ampliación de integración con load real.
- Suite del módulo:2321 casos,2312 aprobados,9 omitidos,0 fallos/cancelaciones;24252.645826ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3032.285103ms.
- node --check JS y git diff --check aprobados. Seis pruebas nuevas cubren edición/reversión de precio, lecturas fuera de orden/doble clic, errores antiguos, fallo vigente/reintento/entrada inválida, cambio programático/reapertura de sesión y composición con invalidación/cancelación/load reales. La suite general se ejecutó antes de ampliar este último test con load; luego se repitieron y aprobaron las67 dirigidas. El código de producto no cambió entre ambas verificaciones.

## Límites y bloqueos reales

Pruebas con código real y DOM/red simulados; no equivalen a navegador/dispositivo físico, Mongo autenticado ni Render. Invalidar retira observación visible y referencia de lectura; no borra ni modifica datos guardados. No es actualización continua: cambios remotos no observados pueden requerir nueva consulta. Un cambio programático A→B→A sin emitir input ni invalidar no puede distinguirse; el flujo de usuario emite input. No se certifica vigencia de un consejo después de su corte ni llegada del ingreso.

Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir ni eludir); #407/custodio/anclas/auditoría independientes; backup durable/retención/acceso/llaves y restauración aislada con RPO/RTO reales; roles e índices físicos, históricos/migración, seguridad/concurrencia/carga, dispositivos y compatibilidad Node20/Render. Sin evidencia independiente nueva ni certificación externa. No se desactivan gates.

## Publicación

Código publicado `ac805607da7c11eafda14f7838b51f3e50c04384`, árbol `ca71aa09b67b98728335ded7d0ef319cef15539d`, padre `df2cb7b10df8324cb414a8b027d39a9ce8249d68`. Seis rutas personales; árbol remoto igual a git write-tree local. Publicación con expected_sha y force:false. Actions REST de ese SHA sin filtro de evento, 4 de diciembre de 2026 a las23:47:32 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint hijo conserva esta evidencia sin insertar su propio hash; su SHA debe consultarse en #389. Sin merge a feature, main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Verificar HEAD/base/CI y pendientes antes de retomar. Ensayar en navegador/dispositivos precio editado/respuestas fuera de orden, actualización y cambio de sesión; ejecutar pruebas preparadas en Mongo autorizado. Continuar cierre explícito de intenciones de ciclo no aplicadas y recuperación posterior a cuarentena. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue. Tarea activa; continuidad sujeta a servicios y próximas ejecuciones.
