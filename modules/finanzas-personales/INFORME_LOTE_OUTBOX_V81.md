# Informe acotado del lote Outbox — r209

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de operación: distinguir el resultado de cada intento del lote y registrar contadores sin identidades/contenido financiero. Terminar el callback del trabajo no significa entregar todos los avisos.

## Estado real, instrucciones y plan

HEAD #389 `08bf0bcaffee1f37db5ed01911bcd91ec37b2002`, árbol `87b20d7af1b87c56965c6e9a171045066a972a99`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto; cuerpo y cuatro comentarios revisados sin evidencia nueva de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz/r208, servidor, wrappers auxiliares, flujoCaja y publicador/tests. Sin AGENTS.md encontrado en checkout; aplican instrucciones del usuario. Fechas/evaluación de gastoInteligentePersonal constan resueltas en antecedentes. Plan: hacer visible éxito parcial/acuse incierto, conservar contrato numérico, integrar logs de metadatos y probar fallos/reintentos/arranque sin alterar gates ni fuentes.

Hallazgo: republicar atrapaba errores de cada evento y devolvía solamente el número confirmado. El wrapper auxiliar marcaba callback COMPLETADO incluso con todos los intentos fallidos. No había señal operacional por lote para distinguirlo de una selección vacía.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Informe cerrado | republicarConInforme devuelve FP_LOTE_OUTBOX_V1, límite, seleccionados, hayMasAlSeleccionar y contadores publicados/sinConfirmacion/fallidos. Ningún ID, usuario, importe, payload, mensaje o excepción se incluye. |
| Partición de intentos | publicar:true cuenta como publicado confirmado bajo lease/acuse; false como sinConfirmacion; excepción como fallido. seleccionados = publicados + sinConfirmacion + fallidos. Continúa los intentos posteriores tras fallo. |
| Incertidumbre explícita | false puede ocurrir después de emitir si el acuse no se aplicó o cambió el lease; no se llama noReclamado ni se afirma que no hubo efecto. El informe no transforma un acuse incierto en éxito ni escribe sobre lease ajeno. |
| Cota con indicador | Lee solo _id, orden createdAt/_id, maxTimeMS5000 y límite+1, nunca publica la fila adicional. hayMasAlSeleccionar describe esa lectura; no es recuento posterior/global. Máximo501 IDs leídos/500 intentados; entradas inválidas se rechazan antes de consulta. |
| Resultado distinguible | CON_FALLOS si hay excepción individual; SIN_CONFIRMACION si hay intentos sin acuse y sin excepciones; FINALIZADO si todos seleccionados confirmaron; SIN_CANDIDATOS si la selección estuvo vacía. Fallo de consulta/respuesta inválida rechaza genérico, sin informe exitoso ficticio. |
| Compatibilidad | republicar y flujoCaja.republicarPendientes conservan retorno numérico. Nuevo flujoCaja.republicarPendientesConInforme es usado por el servidor; no se cambia la publicación postcommit individual. |
| Integración operativa | Trabajo periódico registra FIN_PERSONAL_OUTBOX_LOTE con JSON agregado; si hay fallidos/sinConfirmacion registra etiqueta fija LOTE_SIN_CONFIRMACION_COMPLETA. Error externo antes del informe conserva TRABAJO_NO_CONFIRMADO, sin imprimir URI ni inventar contadores cero. Mantiene límite100, intervalo/unref, independencia, exclusión local y HTTP no bloqueante. |
| Conservación | Se mantienen claim/acuse/error con lease propio y preservación de eventId/payload. Sin reset, limpieza, migración, reparación, endpoint, credencial, índice, colección o cambio al ledger/caja. |

## Pruebas y evidencia

- node --test test/finanzas-personales/publicadorOutboxPersonal.test.js test/finanzas-personales/baseOperativaPersonal.test.js test/finanzas-personales/trabajoAuxiliarPersonal.test.js test/gruk/arranque-personal-no-bloqueante.test.js:38 aprobadas,0 omisiones/fallos/cancelaciones;540.045121ms.
- Suite módulo: 2280 casos,2271 aprobados,9 omitidos,0 fallos/cancelaciones;26963.825462ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3188.669337ms.
- node --check de server/flujo/publicador y git diff --check aprobados; árbol local/remoto y alcance se comparan al publicar.

Siete pruebas nuevas: lote mixto con fila adicional no intentada, conservación de fuentes y posterior recuperación; emisión con acuse no aplicado por lease cambiado; selección vacía; fallo de consulta/respuesta inválida; límites ambiguos/compatibilidad numérica; servidor registra resultado parcial y advertencia sin invalidar salud; error previo no registra informe vacío y lote vacío válido no alerta. Publicador/bus/flujo reales, persistencia simulada; servidor real en VM con timers/red/DB/servicios de trabajo simulados. No es ensayo de Mongo físico, minuto real o Render. Regresiones de concurrencia de leases, consumidor, cuarentena y arranque se mantienen.

## Cómo interpretar el resultado y sus límites

publicados confirma el update PUBLICADO de este intento después del acuse de callbacks r206; no acredita recepción de navegador, lectura humana, estado financiero vigente, entrega exactamente una vez ni custodia independiente. sinConfirmacion puede reflejar competencia normal entre workers o emisión con acuse perdido. fallidos cuenta intentos que rechazaron; incluso ese rechazo puede tener efectos parciales previos. No sumar estos contadores como operaciones financieras ni deducir dinero faltante.

El informe es una observación del lote, no snapshot global de cola. Mientras se selecciona/procesa, otros workers o nuevas escrituras pueden cambiarla. SIN_CANDIDATOS/hayMasAlSeleccionar:false no certifican cola vacía, ausencia de estancamiento ni salud global: registros PUBLICANDO con fecha legacy inválida u otros estados no elegibles no aparecen. FINALIZADO no elimina posibles candidatos posteriores. Un fallo de selección no aporta un prefijo confiable; no hay informe en ese caso.

Los logs son operativos y efímeros; no son auditoría append-only, respaldo, sistema de métricas durable o alerta entregada a un operador. Si falla salida de logs después de publicar, el trabajo puede informar error aunque DB haya confirmado; no revierte ni repite automáticamente ese evento. No se promete monitoreo externo, retención, SLO, edad máxima o tasa de procesamiento. Se necesita observación independiente de backlog/antigüedad, señales por versión y plan para registros legacy ambiguos, además de acceso/retención de logs reales.

Lote secuencial; los avisos fallidos antiguos pueden ocupar reiteradamente el prefijo y retrasar los nuevos. No se retiran/purgan para mostrar progreso. Falta política equitativa de reintento/paginación con pruebas de carga, sin perder pendientes. r207 evita solapamiento por wrapper local, no entre réplicas ni llamadas directas. Versiones antiguas no producirán el nuevo informe; coordinar todos los workers antes del despliegue final.

CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir/eludir). Persisten #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Sin cambios de gates ni certificación externa.

## Publicación y CI del SHA

Código publicado `bd2a386334bf07c88da42ae69b81c9f941c25b14`, árbol `755c04607dc6b2460f7a60071ca259cccb9e336f`, padre `08bf0bcaffee1f37db5ed01911bcd91ec37b2002`. Siete rutas personales; árbol remoto igual a git write-tree local y diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST sin filtro de evento del SHA de código, 4 de diciembre de 2026 a las 16:49:42 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable para el SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva evidencia y siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta de ese HEAD al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Revisar antigüedad/backlog/legacy y equidad de selección con reintentos acotados, sin borrar avisos. Ejecutar ensayos Mongo autorizados de r203–r208 y verificar captura operativa de señales sin datos privados. Completar cierre explícito de solicitudes de ciclo no aplicadas y procedimiento posterior a cuarentena. CI exacta y evidencia real #407 siguen siendo requisitos antes de aceptación, integración y despliegue.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a disponibilidad de próximas ejecuciones/servicios.
