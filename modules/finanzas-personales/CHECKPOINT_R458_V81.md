# R458 — adopción selectiva de ws 8.23.4

Fecha de ejecución: 2026-12-31 (America/Bogota). Fuente verificada: `8a31a7dff44a6b002c4b5701bc70a64f34685d1e`; PR #389 abierto hacia `feature/finanzas-personales`, base `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. #407 sigue abierto. No se integra ni se despliega este lote.

## Bloque y criterios de aceptación

Adoptar el parche transitivo ws 8.23.4 frente a GHSA-8862-65x6-997w y GHSA-25qv-j4h4-x525. El lock debe cambiar exclusivamente version/resolved/integrity de node_modules/ws; preservar el resto del grafo y los perfiles históricos; instalar desde cero; verificar protocolos con/sin compresión, suite personal y auditoría de producción. El CI remoto del SHA publicado queda pendiente hasta observarlo; consultar el pie R458 del PR para el SHA y sus ejecuciones. Un resultado local no equivale a CI verde ni autorización de producción.

## Implementación

Root package-lock.json cambia sólo esos tres campos, sin editar package.json ni código Empresarial/Blushéa. Ocho pruebas personales reconstruyen primero la capa ws mediante el inverso estricto publicado en R457 y mantienen las aserciones literales Mongoose/Joi/Axios. La prueba negativa del smoke usa un directorio sin lock candidato, porque la raíz ahora contiene el candidato válido. No se modifican gates, presupuestos, goldens ni manifiestos históricos.

Lock fuente SHA256: `07a48e21d456077da4995f6951c5fb970443d58bf455eb3de7733fa9677c091d`.
Lock candidato SHA256: `eb2ba5c434269d481e41a34949b9ccf04f75d69ddaeed5dda9e78c61c9dbafa5`.

## Evidencia local reproducible

Checkout limpio de la fuente, npm ci --ignore-scripts --no-audit --no-fund (242 paquetes), Node 20.20.2. No conexiones a datos reales.

- Primera suite completa: 5.150 aprobadas, 11 fallos, 9 omitidas; 127716.356159 ms. Diez fallos de selección de matriz y uno de lectura literal del runtime identificaron dos lecturas que aún no reconstruían ws. Se corrigieron ambas sin reducir aserciones.
- Dirigidas de matriz/runtime tras corregir: 30 aprobadas, 0 fallos/omisiones; 942.728114 ms.
- Suite final `GITHUB_WORKSPACE=$PWD npm exec --yes --package=node@20 -- node --test test/finanzas-personales/*.test.js`: 5.181 pruebas, 5.172 aprobadas, 0 fallos, 9 omitidas; 122240.365074 ms.
- `npm audit --omit=dev --json`: 0 avisos conocidos de producción. Resultado resumido versionado en EVIDENCIA_R458_WS_V81.json. No certifica ausencia de vulnerabilidades.
- `NODE_ENV=test npm exec --yes --package=node@20 -- node` invocando `wsSmokeAisladoV81.cjs.probar(process.cwd())`: Socket.IO/Engine.io/ws 8.23.4, handshake y eco de 2304 bytes, compresión negociada ausente/presente según caso; ambos pasan, red 127.0.0.1 y datos sintéticos. No es explotación de los avisos ni prueba de carga de producción.

## Límites y siguiente paso

Publicar por actualización con lease sólo sobre el HEAD fuente y observar todos los workflows del SHA exacto. Si fallan, conservar evidencia y corregir la causa; no reintentar avisos de seguridad para ocultarlos. Revisar los resultados de esta publicación antes de elegir el siguiente bloque.

Persisten los requisitos externos de #407: custodio independiente real y recibos verificables; permisos efectivos MongoDB de aplicación sin UPDATE/DELETE sobre historial, separación administrativa, índices/validadores; respaldo independiente con retención/acceso y restauración aislada autorizada con RPO/RTO medidos; aceptación operativa y de dispositivos/interfaz; compatibilidad global y verificación final del servicio personal en Render. No se declara cumplido ninguno sin evidencia. No se han alterado datos reales, contratado servicios, modificado main ni desplegado Render. La auditoría de dependencias no sustituye estas pruebas.

## Corrección de transferencia de publicación

El commit inicial `e0e4fc47ffd6ec69aa5edf534c25c6e5c807b059` recibió un package-lock.json truncado por el canal de salida local; npm ci lo rechazó con EUSAGE antes de ejecutar las pruebas. La validación inicial comparó el mismo texto transferido y no detectó el truncamiento: esa comprobación fue insuficiente. Se repone el archivo local probado mediante base64 fragmentado y se exige el blob Git completo `2d3300fa6353384b6c894ec88f8790bd6590c9a7` (108189 bytes) antes de mover la rama. Las pruebas locales documentadas corresponden a estos bytes completos. Se exige nuevo CI del commit correctivo, sin rebajar gates. Ejecuciones iniciales fallidas: 52911037645, 52911042084, 52911042050; las ejecuciones V81 iniciales tampoco certifican el lock completo.

## Corrección de integración del preparador

Sobre `61bce114b9300eecb93ffb9453209937248f4f77`, ambas ejecuciones de Seguridad (52911221611, 52911226638) y GRUK Gate (52911226615) pasaron. V81 detectó en el job HTTP que prepararLockBaseV81 aún clasificaba el lock sólo por el hash previo de Mongoose: LOCK_BASE_NO_VERIFICADO; MongoDB no llegó a iniciarse y el ECONNREFUSED posterior fue una consecuencia. No es un fallo de privilegios de producción ni justifica saltar la prueba.

El preparador ahora reconstruye estrictamente la capa ws antes de identificar Mongoose y conserva el lock ws completo como YA_APLICADO_LITERAL, sin escrituras. Se mantienen hashes históricos, validación del manifest/parche y rechazo de cualquier cambio ajeno. Cuatro regresiones nuevas: repetición idempotente y rechazo de versión, integridad u otro paquete alterado. Dirigidas 14/14, sin omisiones, 420.80755 ms. Suite completa final tras el ajuste: 5.185 pruebas, 5.176 aprobadas, 0 fallos, 9 omitidas; 129464.509187 ms. El CI de esta nueva corrección debe observarse antes de dar el bloque por validado remotamente.

## Frontera mensual del ensayo de cuotas

En `d1cec54234027854e48c2c41528fe667e3e7b326` pasó test-v81 y el parche proxy; el ensayo Mongo autorizado detectó que el caso de resumen HTTP esperaba 80 centavos de cuotas del mes pero fechaba ambas deudas mañana. El 31 de diciembre mañana ya pertenece al siguiente mes/año: el resultado 0 corresponde a ese periodo, no acredita un defecto de aritmética. El fallo es reproducido por ambas ejecuciones de privilegios (jobs 163810484608 y 163810502794), no se reintenta para ocultarlo.

El fixture ahora vence al final del día civil de Bogotá actual, conservando la expectativa exacta de 80 y todos los saldos/aislamiento/snapshot, sin convertir la cuota en atrasada antes de leerla. No cambia servicios productivos ni el contrato mensual. Cuatro casos explícitos cubren 31 de diciembre, UTC de enero aún en diciembre colombiano, comienzo de enero colombiano y 29 de febrero. Dirigidas de resumen/fronteras: 23/23, 0 fallos/omisiones; 438.123962 ms. Sintaxis del helper verificada. La validación real Mongo queda exigida al CI del nuevo SHA; suite completa previa al ajuste del fixture: 5.176 aprobadas, 0 fallos, 9 omitidas. Siguiente paso: observar las cinco ejecuciones del nuevo SHA, corregir fallos reales y registrar resultados en el PR sin atribuir certificación de producción.
