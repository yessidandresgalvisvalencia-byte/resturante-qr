# Procedencia y delta PRE/POST del candidato — r345

25 de diciembre de2026, Colombia. Entrada b8941dcc56c98e41bcd1d5d85fc767f3065be08d, árbol e67c8946b9ae3ead0afdd4c842e30f82053e9356; PR389 abierto/sin merge y #407 abierto. Base real1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin cambios. Instrucciones/pendientes/CI/documentación revisados; sin AGENTS.md físico. Gasto inteligente ya conserva validaciones estrictas, no se repite modificación. CI previo51893161712 rojo por Axios real.

## Plan y criterios

Cerrar trazabilidad entre parche revisado y backend candidato. Verificador sólo lectura compara: raíz física de checkout; GitHEAD con SHA40hex de GitHub del evento; package.json/lock originales leídos con git show HEAD contra huellas conocidas; archivos candidatos exactos; git diff HEAD limitado a esos dos archivos y versión instalada Axios1.23.0. PRE antes de pruebas completas y POST después del backend y preflight, antes de retirar contenedor propio. POST también puede ejecutarse tras un fallo para observar estado, pero nunca afirma tests aprobados. Falla con código seguro y exit1 ante discrepancia. No corrige ni restaura archivos.

Pruebas positivas PRE/POST con mismo SHA/delta e inmutabilidad; negativas SHA errado, manifiesto o lock alterados, otra fuente rastreada cambiada, runtime incorrecto, fase inválida y CLI seguro. Fixture Git propia sintética, con datos conocidos del parche, sin usar identidad histórica del checkout local como identidad del candidato. También funciona cuando la suite está dentro del candidato: reconstruye la fixture base mediante reversión estricta del parche antes del commit sintético, nunca cambia el checkout real.

## Verificación inicial e integración

15/15 dirigidas (926.907463ms), cero fallos. Artefacto real r34417890595413 descargado y leído: manifest sha2562b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743 y lock42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff, iguales al parche revisado. No se versionan URLs temporales. Nuevas comprobaciones se añaden sólo al job candidato existente; ocho jobs,12min y job autorizado original8min sin cambios. No se toca benchmark120000ms/concurrencia2/48 registros/bcrypt12 ni goldens. Gates de auditoría real conservados.

Manifiesto/lock/runtime compartidos intactos; no main/Empresarial/Blushéa ni datos reales modificados, sin nuevas contrataciones o planes. No aplicar parche en producción. [Plan/resultados/hashes/siguiente paso](evidencias/ENTORNO_AXIOS_R345.json). CI exacto y witness reales pendientes al preparar este informe.

## Límites y checkpoint

Witness de dos momentos, no monitor continuo: no detecta cambios transitorios revertidos entre cortes. git diff observa archivos rastreados, no todo archivo no rastreado o contenido binario de node_modules. Se comprueba versión instalada declarada, no se certifica su binario. No firma ni custodia independiente; certificaBinario/certificaPruebas/certificaCustodiaIndependiente/autorizaProduccion/aplicaParche permanecen false. No es prueba de salud productiva, recuperación garantizada, capacidad ni SLO. Sólo CI/TAP determina tests aprobados.

Publicar en integración con parent/expected_sha de entrada, force:false, árbol igual y refs frescas. Confirmar CI por SHA; separar candidato y auditoría de instalación real. Tras resultados, checkpoint documental hijo con witness/versiones/hashes/límites, identidad propia en Git/PR y CI propio posterior. Siguiente: consumidores compartidos y alcance coordinado antes de aplicar manifiesto/lock juntos y exigir CI real verde; #407/custodio/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos/base/estabilidad pendientes. Sin merge ni Render. Tarea activa sin promesa de ejecución ininterrumpida.
