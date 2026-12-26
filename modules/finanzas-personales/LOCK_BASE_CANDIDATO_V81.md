# Candidato de conciliación del lock — r356

26-dic-2026 Colombia. Entrada57ea4b2129a05428b9ba6e761917b34ca7433bf4, árbolce14ae91a91a3eacd10363048c28964e64c70036; PR389/#407 abiertos, base1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin cambios. Instrucciones/pendientes/informe r355/CI51964349813 revisados; sin AGENTS.md físico.

Bloque de evaluación aislada: patch de sólo dos entradas de lock copiadas literalmente de base (joi18.3.2 y follow-redirects1.16.3), conserva todo lo demás incluido Axios1.23.0. Dos pruebas preparatorias aprobadas,0 fallos/omisiones,217.391626ms; hashes origen/candidato en evidencias/LOCK_BASE_CANDIDATO_R356.json. No aplicar al lock servido.

CI añade etapa al job existente evaluar-remediacion-restante-v81, mismo límite15min y número de jobs. Copia git archive HEAD bajo RUNNER_TEMP; aplica parche, npm ci, verifica hash y versiones instaladas, contratos compra estricta/Factus/Wompi, cinco casos HTTP de Axios (incluye redirects), auditoría producción y raíz intacta. Conserva TAP/lock/JSON7 días; no es backup de usuarios. Gates/ensayos completos originales permanecen activos.

Aceptación: dos entradas y ninguna otra; instalación reproducible con ambos runtimes nuevos, contratos normales/errores y auditoría reportados por SHA. Este candidato NO ejecuta suite completa con nuevos perfiles históricos ni Mongo/browser propios; no afirmar compatibilidad completa ni adopción autorizada por estos resultados. Es evaluación dirigida antes de normalizar perfiles para la combinación. No se cambia benchmark ni se incrementa límite para pasar.

Siguiente: confirmar CI y artefactos; si dirige positivo, definir normalización exacta a baseline preservando goldens, y ejecutar conjunto completo antes de adoptar dos entradas en integración. Selector preparado r355 no aplicado; merge/base/#407/custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. Sin main/Empresarial/Blushéa, datos reales, migraciones, nuevos servicios/costos, merge ni Render. Parent/expected_sha y force:false; árbol remoto igual al preparado, identidad propia Git/PR. Tarea activa sujeta a límites.
