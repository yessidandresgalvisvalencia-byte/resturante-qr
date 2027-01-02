# Candidato aislado Axios1.23.0 — r341

25 de diciembre de2026, Colombia. Entrada5a241fe6a052982fbb19ccbde18551a71e0bb9c2, árbolfbfd6adf5f97f688ce610b9dffe2b5f5955459c4; PR389 abierto sin merge, #407 abierto/cuatro comentarios; base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones y documentación revisadas, sin AGENTS.md físico. CI51867060638 falla por Axios; no se repite para ocultarlo. Gasto inteligente estricto ya revisado, sin modificarlo.

## Plan y aceptación del bloque

Preparar propuesta reproducible para corregir dependencia compartida, sin aplicarla. Copiar archivos rastreados de la fuente a entorno aislado sin .git/node_modules; modificar únicamente candidato package.json a axios1.23.0 y regenerar lock con scripts desactivados. Exigir instalación limpia, auditoría prod sin avisos, HTTP loopback normal/fallos, ci:personal y suite ampliada. Publicar parche exacto/hashes/evidencia en Personal. Esto valida una propuesta local, no da por corregido el runtime ni completa aceptación Node20/consumidores empresariales.

## Resultados y alcance

npm view confirma1.23.0, integridad sha512-S/cGPf+AbgUwF3JU0/oGMEcYCKIcO7srHhHN+Y72g1cP/3pk/S0a7jF8plEXjc+d4QxmTshmK3m7tvSYnEYuCQ==. npm install --package-lock-only --ignore-scripts y npm ci --ignore-scripts completados. Diferencias de lock: entrada raíz, Axios1.20.0→1.23.0 y retirada de proxy-from-env2.1.0; ningún otro paquete cambiado. Auditoría candidata: cero avisos prod,218 dependencias prod; [JSON npm](evidencias/AXIOS_CANDIDATO_AUDIT_R341.json). No extrapolar a auditoría de la instalación real, que conserva una alta.

Cinco casos HTTP reales de loopback aprobados: GET JSON, POST JSON, redirección local, timeout y límite de contenido; servidor cerrado al finalizar. [Ensayo reproducible](evidencias/axios-r341.smoke.cjs), ejecutar con directorio absoluto del paquete candidato aislado como único argumento. No usa datos reales ni endpoints externos. ci:personal349 aprobadas/4 omitidas/0 fallos (4809.343051ms). Suite ampliada:4672 casos,4648 aprobados/15 fallos/9 omitidos (254066.335487ms), exit1. **Compatibilidad no acreditada**. Quince fallos literales y extractos en JSON: rechazos del perfil histórico por lock distinto y fallos de perfilador en copia sin .git, entre otros contratos de perfil candidato. No se atribuyen todos a un defecto Axios ni se convierten en aprobación. No se alteraron fixtures, goldens o controles para admitir el candidato.

Local Node24.24.0/npm11.21.3: npm advierte engine esperado20.x. No se oculta esa incompatibilidad contractual ni se modifica engines. Faltan Node20, CI candidato exacto y pruebas de consumidores empresariales/Factus/onboarding, aún fuera del alcance autorizado. El parche no fue aplicado al repositorio: [propuesta exacta](evidencias/AXIOS_123_CANDIDATO_R341.patch), git apply --check correcto sin mutar archivos. [Hashes/aceptación/checkpoint](evidencias/AXIOS_CANDIDATO_R341.json). La propuesta se recupera desde Git; no depende de conservar el directorio temporal.

## Límites y siguiente paso

Runtime, package.json/lock, gates/workflow/timeout/bcrypt/concurrencia, main/Empresarial/Blushéa intactos. No instalar candidato en producción ni confundir parche publicado con corrección aplicada. Preparación parcial de un candidato; cero bloques funcionales nuevos completos, cero funciones financieras nuevas. La aceptación completa de la propuesta sigue pendiente por la suite fallida. Fuente original y datos reales sin cambios; sin servicios/costos nuevos. #407, custodio independiente, roles/índices/copias/retención/restauración/RPO-RTO, dispositivos, conflictos compartidos y estabilidad CI pendientes. Sin merge ni Render.

Publicar sólo evidencias en integración, parent/expected_sha de entrada, force:false y árbol igual. Confirmar CI exacto; auditoría de HEAD conserva el fallo Axios hasta corregir dependencias compartidas. Siguiente: validar propuesta bajo Node20/consumidores reales con alcance coordinado y sólo entonces aplicar manifiesto+lock juntos y repetir CI. No bajar gate ni omitir dependencia para simular preparación. Tarea activa, sin promesa de ejecución ininterrumpida.
