# R459 — remediación de dependencias de desarrollo

Fecha: 2026-12-31, America/Bogota. Fuente y HEAD remoto comprobado: `5d8941199bd4814b430d89db641f9073707c8515`. PR #389 abierto, sin merge, integración `integration/fp-hormiga-clasificacion-credito-v81` hacia `feature/finanzas-personales`, base `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. #407 abierto, sin nueva evidencia externa. No hay AGENTS.md adicional en el checkout ni sus directorios padres; se aplican las instrucciones del proyecto suministradas por el usuario.

## Estado de entrada verificado

Los cinco workflows del SHA fuente están aprobados: V81 push 52912275767 (HTTP pasó en único reintento), V81 PR 52912281508, Seguridad push 52912275727, Seguridad PR 52912281530 y GRUK Gate 52912281520. R458 dejó 5.180 pruebas aprobadas, 9 omitidas, núcleo 85/85 y contratos 70/70. El timeout de Chromium de 120000 ms se conserva como variabilidad pendiente de seguimiento; un reintento aprobado no identifica ni elimina su causa.

## Bloque seleccionado y aceptación

Remediar los avisos moderados de desarrollo minimatch/nodemon, GHSA-g3hv-75wg-m249 y GHSA-c859-jr93-m5j4. Exigir cambio exclusivamente en paquetes dev, producción y manifest idénticos, inversión literal del lock al origen, compatibilidad con perfiles históricos, instalación reproducible, prueba de minimatch y reinicio real de nodemon con archivos/proceso sintéticos, auditoría completa sin avisos conocidos y suite Personal más CI del SHA exacto. No cuenta como aprobación hasta observar el CI publicado.

## Implementación y alcance

`npm update nodemon --package-lock-only --ignore-scripts --no-audit --no-fund` resolvió nodemon 3.1.15, minimatch 11.0.31, brace-expansion 5.1.6 y el nuevo @isaacs/nonrecursive-glob-match 1.1.14. Los cuatro paquetes son dev; ningún otro paquete ni package.json cambia. Se consultaron metadatos de nodemon 3.1.15 y minimatch 11.0.8 (primera referencia del parche); npm seleccionó la versión compatible más reciente 11.0.31, que es la realmente instalada y probada. Las integridades exactas y entradas originales/candidatas están en compatibilidad/perfilDesarrolloNodemonV81.json.

Lock origen SHA256 `eb2ba5c434269d481e41a34949b9ccf04f75d69ddaeed5dda9e78c61c9dbafa5`; candidato `586cd5fd0c55010b481af7d60734bfda11dc4eccae62d346e4bb02965a10997d`.

El nuevo inverso estricto reconstruye literalmente el lock R458, conserva el árbol de producción y rechaza variaciones ajenas. La composición WS/Mongoose/Joi/Axios conserva hashes y manifiestos históricos. PRE/POST exige además las cuatro versiones de desarrollo instaladas cuando identifica este candidato; fuente anterior y candidato ya aplicado son verificables. El smoke WS conserva su validación literal después de reconstruir la capa dev. No se modifican servicios financieros, gates, tiempos, bcrypt, concurrencia, goldens ni escenarios protegidos.

## Evidencia y método

Instalación limpia con npm ci --ignore-scripts --no-audit --no-fund: 243 paquetes. El instalador del host usa Node 24.24.0 y advierte engine del proyecto 20.x; todas las pruebas funcionales se ejecutan expresamente con Node 20.20.2, igual al runtime de CI fijado. No se usa esta instalación como certificación de otras versiones de Node.

Primeras dirigidas: 22/22, 0 omisiones, 489.268447 ms. Tras extender PRE/POST: 9/9 del nuevo archivo, 0 omisiones, 1201.900361 ms. Casos normales y fallos: inversión exacta, cuatro rutas dev, producción idéntica, integridad/version/dev/paquete productivo/espacios alterados rechazados, runtime antiguo/ausente y delta ajeno rechazados, globstar/llaves/escapes literales correctos. Nodemon se arranca desde su binario instalado en un directorio temporal exclusivamente sintético, observa un archivo y demuestra un solo inicio y un solo reinicio; después se cierra su grupo de procesos y se retira sólo ese fixture.

Smoke Socket.IO/Engine.io/ws 8.23.4 en Node 20.20.2: handshake/eco con compresión false y true, ambos aprobados, red 127.0.0.1 y datos sintéticos. npm audit completo: info/low/moderate/high/critical/total = 0 al consultar en esta ejecución; no acredita ausencia de riesgos desconocidos ni sustituye auditoría independiente. La suite completa y el CI deben registrarse a continuación.

## Límites y continuidad

Publicar por lease exclusivamente sobre la fuente verificada. Comprobar blobs completos, especialmente package-lock.json, para impedir repetir el truncamiento de transferencia de R458. Observar cinco workflows del SHA exacto y registrar enlaces/resultados en el PR; si fallan, investigar sin eludir gates. Los enlaces remotos del PR son la evidencia CI posterior a la creación de este checkpoint.

No integrar a feature ni desplegar Render: faltan custodio independiente real y recibos verificables, roles efectivos de producción que impidan UPDATE/DELETE del historial y separación administrativa, índices/validadores reales, respaldo independiente con retención/acceso y restauración aislada autorizada con RPO/RTO medidos, aceptación operativa/dispositivos y compatibilidad global de #407. Los ensayos sintéticos no satisfacen estos requisitos reales. No hay cambios en main, GRUK Empresarial, Blushéa ni información financiera real, ni nuevos servicios/costos contratados. Tras validar este bloque, priorizar la variabilidad de Chromium y los requisitos verificables de recuperación pendientes, sin inventar custodia o certificaciones.

## Suite completa antes de publicación

`GITHUB_WORKSPACE=$PWD npm exec --yes --package=node@20 -- node --test test/finanzas-personales/*.test.js`: 5.198 pruebas, 5.189 aprobadas, 0 fallos, 9 omitidas; 132413.693561 ms. Smoke WS y auditoría completa aprobados por separado. git diff --check sin errores. CI remoto del nuevo SHA pendiente de observar; no se hereda el verde del SHA fuente.
