# Compatibilidad Wompi aislada — r353

26-dic-2026 Colombia. Entrada691526657124b8d03c349c673ebb63f1f5ab0fbb, árbolc189d25bd0e90fe24183ad64a4d16d2e63716ec1; PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones/pendientes/CI51944465858 revisados; Axios real bloqueado, sin AGENTS.md físico.

Bloque: compatibilidad de siete expresiones Axios originales (seis routes/API.js y una routes/onboarding.js), extraídas sin ejecutar rutas/DB. VM sólo con valores sintéticos. Fachada valida origen HTTPS production.wompi.co y paths v1 esperados sin query/hash; redirige a HTTP127.0.0.1 efímero con Axios real proxy:false. No usa credenciales reales ni permite cobros externos; no ejecuta registros ni confirmaciones de pagos.

Aceptación: contratos GET/POST, JSON/bearer y respuesta sintética conservados, rechazo503 para las siete expresiones; fachada rechaza otro origen/protocolo/path/query antes del transporte. Tres pruebas nuevas más cuatro Factus:7/7,0 fallos/omisiones,322.041536ms con Axios original. CI debe confirmar versión candidata1.23.0 y SHA exacto antes de declarar ese resultado.

Límites: no prueba control de flujo completo de rutas, DB, firma/validación webhook ni pasarela real. Respuesta APPROVED sólo fixture, nunca pago real. Extracción exige exactamente siete llamadas; cambios de fuente requieren revisión. No certifica seguridad Empresarial ni compatibilidad de todos los módulos o API remota. No modifica consumidores compartidos/manifiesto/lock; prueba ubicada en Personal para evaluar actualización requerida por su auditoría.

Publicación con parent/expected_sha y force:false, árbol idéntico al preparado; identidad propia en Git/PR. CI fuente pendiente al preparar commit. Siguiente: cerrar evidencia original/candidato de cuatro consumidores y revisar alcance coordinado antes de aplicar manifiesto/lock juntos; conflictos base y #407 custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. Observabilidad M009 conservada, causa no resuelta. Sin main/Empresarial/Blushéa modificados, datos reales, migraciones, costos, merge ni Render. Tarea activa sujeta a límites.

## Cierre por SHA

Fuente46958b63a9b37ce74621cdc4cdcabf00b25f79c8, árbold4102222c896623a452148175e0c81fe1472dc02. [V81 51949202196](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51949202196):7/8. Original y candidato aprueban las tres pruebas Wompi; suite4704 aprobadas/9 omitidas/0 fallos, core85/85, contratos61/61 original. Candidato job160617065493 aprobado; Mongo/backend/preflight y browser aprobados. [Seguridad51949202184](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51949202184) fallida por Axios real. Global10/12, no verde; sin reintentos ni relajación.

Consumidores originales intactos: blobs d94d77311500a39174b897b29c6505b547aefa2f (API.js) y8584bdd3e0eddbf4448190d3bd584f4c1b7dafbe (onboarding.js). Junto con r352 queda evidencia HTTP local acotada de cuatro consumidores; NO prueba rutas completas ni transacciones/pasarela reales. Manifiesto/lock sin aplicar.

Siguiente: revisar y concretar actualización conjunta manifiesto/lock en rama personal con compatibilidad y perfiles/gates íntegros, sin tocar ramas/despliegues excluidos; no eludir alcance compartido. Base/#407 y evidencia operativa independiente siguen pendientes. Conservar observabilidad M009 y timeouts anteriores sin declarar causa resuelta. Checkpoint documental hijo, SHA propio en Git/PR y CI propio posterior. Sin merge/Render.
