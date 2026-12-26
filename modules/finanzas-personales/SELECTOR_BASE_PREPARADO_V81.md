# Resolución preparada del selector de base — r355

26-dic-2026 Colombia. Entrada6d7181d212ec929239b506f24dd4fb6fb743bbfe, árbolc3468ff6db06bad29ec2b0cd30d89a0e64330b98. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin cambios. Instrucciones, pendientes, informe r337/r354 y CI51957249183 verde revisados; sin AGENTS.md físico. Axios aplicado con CI fuente previo12/12.

## Alcance concreto

Se prepara, NO aplica, resolución de public/finanzas-personales.html. Diff de base respecto del ancestro652126a confirma sólo tres archivos: lock, HTML y contrato de versión. El parche versionado SELECTOR_BASE_R355.patch toma literalmente selector productChooser y style de base1bc33d8; conserva byte a byte desde auth hasta fin del HTML actual (flujos financieros y scripts). No mezcla estilos a mano ni pierde botones existentes. Fuente/candidato SHA256 en SELECTOR_BASE_R355.json. No se cambia HTML servido ni producto Empresarial. No se publica un merge ours ni se mueve feature/main.

Aceptar preparación si aplica sólo sobre fuente conocida, tiene hash candidato exacto, IDs únicos y contratos de autenticación/scripts intactos; fuente diferente falla. Tres pruebas aprobadas,0 fallos/omisiones,326.231901ms; git apply en fixture temporal propia y conservación del HTML real. Esta prueba no acredita navegador real ni igualdad visual en dispositivos. La futura aplicación deberá revalidar estos fixtures, sus hashes y contratos; no eliminar el control sólo para aprobar CI.

## Bloqueos restantes y siguiente paso

Cero bloques funcionales de producto completados: es una preparación de resolución verificable, no integración terminada. Restan resolver lock compartido por paquete/perfil y contrato de versión sobre resultado final, con CI completo y navegador/dispositivos antes de integrar a feature. No aplicar patch a producción ni a base. Importar literalmente el selector de base sólo en combinación revisada, sin inventar nuevos cambios Empresarial; preservar sus consumidores.

Siguiente ejecución: reconciliar lock comparando las nueve diferencias r337 con pins actuales (incluido Axios1.23 aprobado), decidir cada delta con evidencia y mantener perfiles históricos; no escoger lock completo por comodidad. Tras árbol combinado verificable, evaluar integración en rama autorizada y CI exacto. #407/custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. No afirmar mergeability ni certificación completa.

Parent/expected_sha y force:false, árbol remoto igual al preparado; SHA propio en Git/PR. CI de esta preparación pendiente al generar commit. Sin datos reales, migraciones, costos, merge ni Render. Tarea activa sujeta a límites.
