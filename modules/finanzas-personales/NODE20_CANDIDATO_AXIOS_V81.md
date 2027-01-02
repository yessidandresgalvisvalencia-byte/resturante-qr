# Verificación parcial Node20 del candidato Axios — r342

25 de diciembre de2026, Colombia. Entrada47653f98f486c62b97fdadbb7fa2dcd89b1ac118, árbol e7b52b81f2fd1609bbcecc560b292555254a7b56. PR389 abierto/sin merge; #407 abierto; base real1bc33d8518ef7f3d319f98126cbc87540a47fba4 estable. Instrucciones proporcionadas, plan y CI revisados; sin AGENTS.md físico. CI51873081636 sigue failure por Axios instalado1.20.0; no se repite para ocultarlo. Fecha civil colombiana aunque logs del host usen UTC del26.

## Plan y resultados

Retomar [propuesta aislada r341](CANDIDATO_AXIOS_123_V81.md), resolver discrepancia de entorno y discriminar fallos de lock. Copia nueva exclusivamente de archivos rastreados; aplicar el parche versionado allí, instalar con npm ci --ignore-scripts y ejecutar Node20, sin cambios en origen. No depende del directorio temporal anterior. Candidato Axios1.23.0 intacto; no se aplica al manifiesto/lock compartidos.

Node observado v20.20.2 (npm exec --yes --package=node@20 -- node --version). Para reproducir fijar node@20.20.2. GITHUB_WORKSPACE se establece explícitamente al checkout fuente al ejecutar los ensayos en la copia. Perfilador31/31 (1832.288174ms), núcleo financiero85/85 (615.917364ms). Contratos matrizBackendArtefactosV81.test.js + semverParcheAisladoV81.test.js:50 totales/39 aprobados/11 fallos, sin omisiones (384.426395ms). Rechazan el lock candidato todavía no registrado, no se debilitan ni reescriben sus hashes/goldens. No se repitió toda la suite para simular otro total aprobado: resultado anterior4648 aprobados/15 fallos/9 omitidos queda conservado.

Pruebas ejecutadas mediante npm exec con Node20 y --test --test-reporter=tap: test/finanzas-personales/perfilMuestreoBrowserPersonal.test.js, test/gruk/finanzas-personales-core.test.js, test/finanzas-personales/matrizBackendArtefactosV81.test.js y test/finanzas-personales/semverParcheAisladoV81.test.js. [Resultados, fallos literales y huellas](evidencias/NODE20_AXIOS_R342.json). Las31 pruebas del perfilador aprueban sin cambiar código al proporcionar procedencia; los11 fallos del lock persisten bajo el runtime contractual.

## Procedencia y límites

GitHEAD local sigue649ccda3f234bf0ab540113db8f01380819a77b2; índice/worktree corresponden al snapshot remoto47653f9, árbol verificado. La resolución del perfilador observa aquel GitHEAD local, no se presenta como certificación de identidad del snapshot remoto ni del binario candidato. Faltan CI candidato desde checkout real, consumidores empresariales/Factus/onboarding y compatibilidad integral. La comprobación funcional de resolver GITHUB_WORKSPACE no convierte el metadata antiguo en evidencia del HEAD remoto.

Cero bloques funcionales nuevos completos; avance de validación local de la propuesta. Sin cambios de runtime, tests/goldens, workflow/gates, límites, concurrencia o dependencias compartidas; no modificación de main/Empresarial/Blushéa ni datos reales. El gate conserva una alta Axios en instalación real. Sin merge ni Render ni servicios/costos nuevos. #407/custodio/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos, conflictos compartidos y estabilidad temporal pendientes.

## Checkpoint y siguiente paso

Publicar sólo informe/evidencia/README con parent/expected_sha de entrada, force:false y árbol idéntico; comprobar refs antes. Confirmar CI exacto aunque siga rojo por dependencia real; identidad del commit y CI en PR/Git. Siguiente: perfil explícito Axios que reconstruya base histórica literal y verifique runtime sin reescribir artefactos anteriores, validación de consumidores compartidos y checkout real Node20. No aplicar candidato antes de alcance coordinado y aceptación; no relajar gate para evitar los11 fallos. Tarea activa, sin promesa de ejecución ininterrumpida.
