# Comparación completa M009 — r351

26-dic-2026 Colombia. Entrada26fe1e2f6a7e20afe1d21600d6b08a1c39095bcd, árbol617ac4ff37be6c15b047489d44cb38b704c01185; PR389/#407 abiertos sin merge, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, informe r350 y CI51931430120 revisados; no AGENTS.md físico encontrado. Axios real bloquea auditoría; retrasos anteriores no resueltos.

Bloque diagnóstico: comparador offline de dos series completas de14 marcas, secuencias/etiquetas fijas, tiempos finitos monotónicos y tramos coherentes; rechaza parcialidad, reordenamiento, jobs duplicados y flags de certificación. Conserva fuentes, no toca Mongo ni reloj. SHA declarado40hex común; NO verifica autenticidad/procedencia de logs, eso exige consultar GitHub por SHA/job. No inferir causalidad ni cambiar gates a partir de una comparación.

Aceptación: resultado reproducible sobre evidencia real r350; fallos seguros sin entrada en stderr; inmutabilidad de fuente, totales193.790329/290.487737ms y14 diferencias. Diez pruebas dirigidas aprobadas,0 fallos/omisiones,391.655274ms (tres nuevas más siete anteriores). CLI produce evidencias/COMPARACION_M009_R351.json desde FASES_M009_R350.json. EstabilidadResuelta/certificaPruebas/autorizaProduccion false, causa NO_DETERMINADA.

Integración: módulo y CLI con evidencia real/tests; no nueva funcionalidad financiera ni medición productiva. No se considera corregido timeout porque r350 no lo reprodujo. Mantener instrumentación para próximos lotes justificados, sin repetir sólo para buscar verde. CI del SHA fuente pendiente al preparar commit; registrar cierre exacto.

Parent/expected_sha, force:false y árbol remoto igual al preparado; identidad propia en Git/PR. No workflow/dependencias/gates/benchmark, main/Empresarial/Blushéa ni datos reales; sin merge/Render/costos nuevos. Siguiente: si reaparece65s, localizar tramo dominante antes de corregir; Axios compartido/compatibilidad/base/#407/custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. Tarea activa sujeta a límites.
