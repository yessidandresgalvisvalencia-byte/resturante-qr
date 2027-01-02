# R476 — página global de historial mixto

2026-12-31. Fuentee716ee8f083b0f9c0080167405774d03e18f9b73, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4 verificadas. PR389 abierto/sin merge, #407 abierto actualizado2026-10-21 sin nueva evidencia externa. Instrucciones y checkpoint R475 revisados; sin AGENTS.md adicional. Cinco CI fuente success:53051063822,53051063838,53051071357,53051071364,53051071419; PR requirió único reintento por timeout Chromium120s, no causa corregida demostrada.

## Bloque y contrato

R475 dejó explícito que cada fuente paginaba por separado. Las regresiones demuestran página de40 y orden global incorrecto: préstamos antiguos aparecen antes de movimientos recientes relegados a página2. Ahora historial/buscar devuelve hasta20 ítems de la unión ordenada por fecha económica descendente, ID descendente y clase ascendente para desempatar IDs iguales entre fuentes. hayMas se calcula con un ítem centinela global. Contrato público items/pagina/hayMas/soloLectura permanece; frontend recorre items y avanza sólo con hayMas, sin asumir40.

Cada fuente obtiene prefijo hasta skip+21; el topK global está contenido en los topK de cada fuente bajo el mismo orden. Préstamos sin skip por fuente, limit hasta20001 (página máxima1000). Historial compensado usa opción interna prefijo booleana estricta y mantiene paginación predeterminada para otros consumidores. Su cota de consulta compensada existente no se amplía: rechaza lectura incompleta como antes. Se conserva captura de filtros R474, selección por tipo/estado, propietario JWT y campos visibles/recuperación. Sin resultados parciales si falla una fuente.

## Aceptación y evidencia

Tres pruebas nuevas de ruta real con Joi real y modelos controlados:25 movimientos nuevos+25 préstamos antiguos en tres páginas20/20/10 sin saltos; fuentes intercaladas y empates con IDs coincidentes en tres páginas estables; propietario y fallo de fuente sin página parcial. Fuente1/3 aprobada,2 fallos esperados,145.296505ms. Cuarta prueba verifica prefijo interno de41 para página2, coincidencia con paginación normal y rechazo de opción no booleana sin consultar.

Dirigidas finales20/20,0 fallos/cancelaciones/omisiones,341.009489ms,Node20.20.2:incluye historial previo, orden de préstamos y UI de solicitudes. Deltas de routes/servicio cotejados con contenido remoto; archivo de pruebas previo sólo ampliado. git diff --check aprobado. Suite completa iniciada; resultados posteriores/CI exacta en PR389, sin heredar verde del padre. Publicar cinco archivos por lease y cotejo de blobs.

## Límites y continuidad

Orden/paginación garantizados para conjunto estable, no snapshot global de ambas fuentes ni de múltiples solicitudes HTTP. Nuevas escrituras pueden desplazar offsets; no se afirma cursor estable entre cambios concurrentes. Prefijos tardíos aumentan lectura hasta cotas documentadas, sin índices/migraciones automáticos. R475 resolvió orden económico de préstamos; R476 resuelve unión global. No cambia saldos, fuentes originales, autorización ni fechas almacenadas.

Siguiente: confirmar CI exacta y evaluar desempeño/indexación del orden económico en entorno aislado con datos sintéticos y cotas sin alterar producción; si se requiere navegación bajo escrituras concurrentes, diseñar cursor anclado con contrato explícito antes de afirmar estabilidad temporal. Seis bloqueos globales #407 siguen pendientes de evidencia real de custodio/recibos, roles/índices/credenciales productivos, respaldo independiente/retención/restauración autorizada RPO/RTO, dispositivos, compatibilidad y operación Render. Workspace confirmado sigue requerido; no eludir. Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales, restauraciones destructivas, gastos ni gates relajados. Reanudar desde este checkpoint.
