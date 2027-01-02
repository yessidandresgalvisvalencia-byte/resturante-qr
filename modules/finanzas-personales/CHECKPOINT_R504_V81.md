# R504 — historial por días civiles de Bogotá

2027-01-01, Colombia. Fuente c3a40ef5fb9997486abdb3a398fda1b0bc7f781f, base 1bc33d8518ef7f3d319f98126cbc87540a47fba4; PR389 abierto/sin merge, #407 abierto actualizado2026-10-21; cuatro CI fuente success. R488 y diagnóstico R503 del PR releídos; sin AGENTS.md adicional.

## Bloque y aceptación

R503 reprodujo que seleccionar1ene enviaba [00Z,00Z siguiente), incluyendo31dic23:59 Bogotá y excluyendo1ene23:59. Corregir únicamente filtros de consulta, sin cambiar fuentes/saldos/eventos. Joi.raw conserva entrada civil para distinguirla de instantes ISO. Nuevo periodoHistorial compartido convierte YYYY-MM-DD válido a05Z y hasta al siguiente05Z exclusivo. Préstamos usa gte/lt; historial compensado recibe mismo intervalo semiabierto. Sin doble expansión. Fechas civiles imposibles/rangos invertidos rechazan400 antes de consultar. Instantes ISO y Date conservan inicio exacto y expansión histórica de fin UTC; cadenas de instante sin zona conservan interpretación histórica Date, no se certifica independencia de zona para éstas. La independencia de TZ se prueba para fechas civiles.

Se mantienen identidadJWT, orden/paginación/prefijos, maxTimeMS5000, fuentes originales y recuperación. No migración ni escrituras. La implementación de período es determinística para selector civil colombiano; no se aplica a datos contables existentes.

## Pruebas

Nueva suite5/5: inicio/tarde incluidos, anterior/siguiente excluidos en ambas fuentes usando ruta real/Joi y servicio compensado real con repositorios controlados; fecha imposible/invertida sin consultas; bisiesto/fin de año/puntas abiertas; Date sin mutar e ISO con offset; tres zonas del host para civiles. Historial dirigido63/63 sin fallos/omisiones en primera ejecución; tras ajuste compatible de parseo legado,5/5 y segunda ejecución de63 pruebas. Sintaxis cargada por tests y diff check aprobados. Prueba de ruta controlada, no evidencia productiva nueva ni prueba física de dispositivos.

Delta routes cotejado contra remoto sólo en historial; servicio sólo en creación del período/consulta. Publicar cinco archivos por lease/force:false; nunca subir dirty tree acumulado del workspace. Cotejar blobs y confirmar CI del SHA nuevo, sin heredar verde.

## Continuidad y límites

Siguiente leer CI exacta, corregir regresiones sin relajar gates y verificar resultado del SHA publicado. Consolidar cierre en PR389 sin bucle de commits. No contar bloque terminado antes de CI verde. Contrato de instantes explícitos conservado; revisar por separado cualquier cambio de semántica de éstos, no imponerlo en este lote. #407 mantiene pendientes custodia independiente/recibos, roles/credenciales/índices productivos, respaldo independiente/restauración aislada con RPO/RTO, dispositivos, compatibilidad y Render/workspace confirmado. Sin merge a feature ni Render, main/Empresarial/Blushéa, datos reales, gastos nuevos o gates relajados.
