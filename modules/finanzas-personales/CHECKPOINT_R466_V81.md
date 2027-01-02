# R466 — retención durante captura de respaldo

2026-12-31. Fuente/HEAD remoto verificado: 7031f3c642eced8c033ed799aa9938ca29b9204f; base feature/finanzas-personales 1bc33d8518ef7f3d319f98126cbc87540a47fba4. PR389 abierto, sin merge; #407 abierto, actualizado2026-10-21, sin evidencia externa nueva. Leídos instrucciones del alcance, checkpoint R464 y revisión R465 del PR. Sin AGENTS.md adicional en checkout. Cinco workflows fuente success:52962425899,52962425992,52962435216,52962435164,52962435077.

## Alcance y aceptación

Continuidad R465: verificar retención que caduca mientras se captura el respaldo. La implementación existente valida el manifiesto al cifrar: retenerHasta debe ser posterior a fin. No se encontró defecto que justifique cambiar producción. Se añade cobertura de regresión, no se contabiliza como nueva funcionalidad implementada.

Cuatro pruebas de aceptación con reloj Date controlado en Node20 y Mongo simulado, sin sleeps: retención vencida antes de abrir la base; retención exactamente igual al cierre; retención un milisegundo anterior al cierre; retención un milisegundo posterior al cierre. Los dos vencimientos durante lectura deben rechazar sin devolver archivo y cerrar sesión; el caso vigente debe descifrar/autenticar el respaldo. Se cotejan bytes de todas las fuentes y llave del llamador intactos. No se modifica catálogo/índices/documentos productivos ni se ejecuta borrado, restauración o limpieza real.

## Evidencia

Servicio respaldoFinancieroPersonal.service.js cotejado contra blob246a3db44f5d30ca531e418af2b81bcf9d9c323a de la fuente. Dirigidas nuevas:4/4,0 fallos/omisiones/cancelaciones,745.175654ms,Node20.20.2. Las nuevas pruebas pasan con el servicio existente. No hay afirmación de regresión corregida. Suite completa local iniciada; resultado aún pendiente al preparar este checkpoint. No heredar CI verde del padre: verificar el SHA publicado; resultados posteriores y enlaces se conservan en PR389. Publicación sólo con lease contra HEAD esperado y árbol limitado al test y este documento.

## Límites y siguiente paso

Retención declarada válida al cierre no demuestra almacenamiento duradero, retención inmutable, custodia independiente ni recuperación garantizada. La simulación no prueba privilegios MongoDB efectivos. Siguen pendientes evidencias reales de custodio independiente/recibos, separación administrativa y roles/índices/validadores productivos, copia independiente completa y retención/acceso, restauración aislada autorizada y RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. No merge a feature ni Render, main, Empresarial, Blushéa, datos reales, facturación o relajación de gates.

Siguiente: confirmar CI exacta y revisar cierre fallido/cancelación de captura y archivo usando pruebas de conservación de fuentes, sin inventar defectos ni certificaciones. Reanudar desde SHA del commit que contiene este documento, no de archivos temporales ni chat.
