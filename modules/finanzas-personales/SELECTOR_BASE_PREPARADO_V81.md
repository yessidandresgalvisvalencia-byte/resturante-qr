# Resolución preparada del selector de base — r355

26-dic-2026 Colombia. Entrada6d7181d212ec929239b506f24dd4fb6fb743bbfe, árbolc3468ff6db06bad29ec2b0cd30d89a0e64330b98. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin cambios. Instrucciones, pendientes, informe r337/r354 y CI51957249183 verde revisados; sin AGENTS.md físico. Axios aplicado con CI fuente previo12/12.

## Alcance concreto

Se prepara, NO aplica, resolución de public/finanzas-personales.html. Diff de base respecto del ancestro652126a confirma sólo tres archivos: lock, HTML y contrato de versión. El parche versionado SELECTOR_BASE_R355.patch toma literalmente selector productChooser y style de base1bc33d8; conserva byte a byte desde auth hasta fin del HTML actual (flujos financieros y scripts). No mezcla estilos a mano ni pierde botones existentes. Fuente/candidato SHA256 en SELECTOR_BASE_R355.json. No se cambia HTML servido ni producto Empresarial. No se publica un merge ours ni se mueve feature/main.

Aceptar preparación si aplica sólo sobre fuente conocida, tiene hash candidato exacto, IDs únicos y contratos de autenticación/scripts intactos; fuente diferente falla. Tres pruebas aprobadas,0 fallos/omisiones,326.231901ms; git apply en fixture temporal propia y conservación del HTML real. Esta prueba no acredita navegador real ni igualdad visual en dispositivos. La futura aplicación deberá revalidar estos fixtures, sus hashes y contratos; no eliminar el control sólo para aprobar CI.

## Bloqueos restantes y siguiente paso

Cero bloques funcionales de producto completados: es una preparación de resolución verificable, no integración terminada. Restan resolver lock compartido por paquete/perfil y contrato de versión sobre resultado final, con CI completo y navegador/dispositivos antes de integrar a feature. No aplicar patch a producción ni a base. Importar literalmente el selector de base sólo en combinación revisada, sin inventar nuevos cambios Empresarial; preservar sus consumidores.

Siguiente ejecución: reconciliar lock comparando las nueve diferencias r337 con pins actuales (incluido Axios1.23 aprobado), decidir cada delta con evidencia y mantener perfiles históricos; no escoger lock completo por comodidad. Tras árbol combinado verificable, evaluar integración en rama autorizada y CI exacto. #407/custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. No afirmar mergeability ni certificación completa.

Parent/expected_sha y force:false, árbol remoto igual al preparado; SHA propio en Git/PR. CI de esta preparación pendiente al generar commit. Sin datos reales, migraciones, costos, merge ni Render. Tarea activa sujeta a límites.

## Cierre verificable y conciliación pendiente del lock

Fuente4c7b18e11fa310d0fe1830a9d106ae78cad50816, árbol65aed3baf644a3e4deb162e909523f5d872530ba. [V81 51963320131](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51963320131):8/8; [Seguridad51963320044](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51963320044):4/4. Código12/12 verde, sin reintentos ni gates retirados; suite4708 aprobadas/9 omitidas/0 fallos, core85/85, contratos61/61 y auditoría producción0 reportadas. Navegador/original autorizado/candidato aprobados. Esto valida preparación, no aplicación ni resolución del merge.

Cotejo actual base→integración: saslprep1.6.3→1.6.5; Axios1.20.0→1.23.0; brace-expansion5.1.0→5.1.4; engine.io6.6.11→6.6.13; follow-redirects1.16.3→1.16.2; joi18.3.2→18.3.1; mongoose9.13.1→9.13.4; semver7.7.4→7.8.6; socket.io-adapter2.5.8→2.5.9; ws8.21.3→8.23.2; proxy-from-env2.1.0 ausente por parche Axios. Prioridad concreta: evaluar1.16.3/18.3.2 en candidato manteniendo las demás versiones ya verificadas, sin asumir seguridad/compatibilidad sólo por ser mayores; reconciliar hashes/perfiles sin rebajarlos.

Checkpoint documental hijo identificado en Git/PR; confirmar su CI. No merge, HTML servido intacto, feature/main inmóviles, sin Render. No se cuenta integración completada ni bloque funcional nuevo.
