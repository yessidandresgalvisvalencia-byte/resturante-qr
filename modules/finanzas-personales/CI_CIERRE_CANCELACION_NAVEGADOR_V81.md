# Cancelación y cierre del ensayo de navegador personal — r230

Corte: 10 de diciembre de 2026 (Colombia). Un bloque seleccionado: cerrar recursos del ensayo incluso cuando su callback no alcanza finally. Solo infraestructura de pruebas de Finanzas Personales; sin código financiero, dependencias, workflows, ramas de otros productos, datos reales, merge o Render.

## Resultado vigente

Fuente `33356a413e87dd148c35367ff2617498a41c6df8`, árbol `15dcc6ec5813bbc36ddc560b7127b3bbe4c70854`. [Seguridad y Pruebas](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48573014498) y [Precisión e Integridad](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48573014429) aprobaron sus 12 jobs en primer intento. Bloque completo dentro del alcance de pruebas; no es una autorización de producción.

| Evidencia real | Resultado |
| --- | --- |
| Node 20.20.2, módulo | 2427 aprobadas, 9 omitidas, 0 fallos; núcleo 85 y contratos 61 aprobados |
| Timeout inducido, runner hijo | Verificado también en CI: salida 1, HTTP cerrado, vigilante no disparado; el fallo original se conserva |
| Mongo autorizado | 111 aprobadas, 0 omisiones/fallos |
| Chromium/backend/rutas/Mongo | 33 aprobadas, 0 omisiones/fallos; 112669 ms, primer intento |
| Respaldo sintético existente | 68 colecciones, 6 documentos, 47054 bytes; captura153ms/restauración1346ms/edad1424ms; cuarentena vigente, sin custodia/RPO productivos |

No se atribuye la diferencia de duración frente a otros runs a una mejora causal ni se garantiza el presupuesto de120s por un resultado. La prueba de error inducido verifica la ruta antes retenida por HTTP; un proceso externo que ignore su API sigue fuera de esa garantía. No se aumentaron límites, omitieron escenarios o alteraron gates.

`node scripts/gruk-personal-ledger-mutability-audit.js --enforce` conserva salida1 y falta de evidencias independientes de #407; no detecta sus patrones revisados, lo que no certifica inmutabilidad. Sin merge ni despliegue Render. Checkpoint documental hijo: consultar HEAD de #389; evidencia estructurada en `evidencias/CI_CIERRE_CANCELACION_R230.json`. Próximo paso: ampliar recuperación representativa, resolver las dos moderadas dev y completar custodia/evidencias operativas, manteniendo seguimiento de variabilidad del navegador.

Los pendientes de CI de las secciones siguientes corresponden al plan antes de publicar y quedan sustituidos por este resultado vigente.

## Entrada verificada y plan

HEAD de #389:4c9f28370fd2a78cdb2f3eff5d1a4dec25384810; árbol1825b8364ceb44bf34446b9f89847977cd6c6b1c, coincidente con índice local. Base feature/finanzas-personales en652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado. #407 es issue abierto, cuerpo/cuatro comentarios revisados, sin evidencia independiente nueva. CI de entrada del checkpoint:run48560747338 success. Releídos README raíz/módulo, matriz/r229; sin AGENTS.md en checkout, aplican instrucciones del usuario. No se usa el HEAD antiguo del checkout para construir commits.

R229 dejó evidencia de navegador cancelado tras120 segundos, proceso retenido hasta el límite8 minutos del job y reintento aprobado cerca del límite. No se ha demostrado una causa única de variabilidad. Se observa un riesgo concreto: cierre secuencial solo en finally; un callback todavía pendiente o un recurso que no responde puede impedir cerrar los demás.

Plan: gestor local de recursos, señal de cancelación del test, cierre concurrente/idempotente/acotado, adquisición tardía cerrada, cancelación de fetch y cierre de conexiones HTTP activas. Probar éxito/fallos y timeout real con proceso hijo. Conservar todos los escenarios/asserts y los límites existentes; ejecutar suite local y CI del SHA exacto; registrar evidencia/limitaciones y siguiente paso.

## Comportamiento y criterios de aceptación

| Criterio | Implementación/verificación |
| --- | --- |
| Cancelación real | TestContext.signal inicia cierre aunque el callback no llegue a finally. Fetch HTTP del fixture recibe la misma señal. La cancelación de node:test sigue siendo un fallo. |
| Sin bloqueo entre recursos | Se cierran en paralelo Chromium, Socket.IO, HTTP, Mongoose y administrador. HTTP deja de aceptar y cierra conexiones activas/ociosas; Socket.IO desconecta sockets. Mongo se cierra solo en la base sintética del ensayo. |
| Cierre idempotente | Todos los llamadores reciben la misma promesa; cada recurso registrado se cierra una vez. Un cierre fallido no evita intentar los otros. |
| Plazo explícito | Cada cierre tiene máximo5 segundos de espera; rechaza con AggregateError si no completa. Los errores de recursos se reducen a sus etiquetas, sin copiar errores internos ni URI/credenciales. |
| Apertura tardía | Si la señal ya está cancelada no abre. Si termina una apertura después de la cancelación, cierra ese recurso antes de rechazar y no lo usa para nuevos escenarios. |
| Resultado de fallo preservado | Proceso hijo con HTTP real/petición sin respuesta, timeout100ms deliberado: debe salir código1, señal nula y marca de cierre confirmado. Un vigilante de5s solo mata al hijo si queda retenido y hace fallar la prueba; nunca convierte un fallo en éxito. |
| Controles intactos | Padre del navegador120000ms, concurrencia2 y job8 minutos sin cambios. Los26 nombres literales (otros generados dinámicamente) y conteo1222 aserciones del archivo original se conservan. Los33 casos siguen exigidos por CI. No se omiten escenarios ni se aumenta un timeout para obtener verde. |

El gestor vive en test/finanzas-personales/helpers; no es un mecanismo de cierre del servidor de producción. No termina procesos por su cuenta. El plazo limita la espera de cierre, pero no garantiza que un proceso externo que ignore su API haya terminado. Las aperturas dependen también de sus propios límites; los recursos que aparezcan tarde se cierran cuando su apertura se resuelva. No acredita que la suite siempre termine dentro de120s ni corrige por sí solo la variabilidad de sus escenarios.

## Pruebas y publicación

- Cinco pruebas del gestor y adaptadores: éxito/concurrencia/idempotencia; rechazo/ausencia de respuesta con cierre de otros recursos; cancelación antes/durante apertura; proceso hijo con timeout real y HTTP activo.
-21 dirigidas (gestor y contratos CI):21 aprobadas,0 omisiones/fallos. El hijo falló deliberadamente como exige la prueba; no se cambia el resultado del runner real. Se excluye NODE_TEST_CONTEXT heredado solo para iniciar un runner hijo independiente, igual que otros fixtures del repositorio. Sin ese aislamiento inicial el hijo heredaba protocolo del padre; se corrigió y repitió la prueba.
- Sintaxis de helper/navegador y git diff --check aprobados. Comparación de fixture respecto al índice inicial confirma nombres, conteo de assertions y timeout/concurrencia intactos; no es una prueba de equivalencia semántica completa.
- Suite completa final:2436 casos,2427 aprobados/9 omitidos/0 fallos (29121.264513ms). ci:personal:349 aprobados/4 omitidos/0 fallos (1866.535216ms). Queda pendiente CI real por SHA, que se registrará en el checkpoint. Publicar mediante expected_sha/force:false después de releer HEAD/base; no sobrescribir trabajo concurrente.

## Límites y siguiente paso

No se ejecuta Mongo/Chromium local ni se repite el arranque Mongo previamente denegado. El hijo local abre únicamente HTTP de loopback efímero y no accede a datos financieros. La ruta normal con Chromium/Mongo/roles reales se verifica en CI; el fallo inducido prueba HTTP/cancelación y recursos simulados, no un Chromium hostil que ignore cierre.

Persisten #407/gate independiente, custodio y anclajes reales, copias/retención/llaves/acceso independientes, expansión de la semilla sintética de respaldo y RPO/RTO, roles/índices de producción, históricos, dispositivos/carga/compatibilidad y dos moderadas de desarrollo minimatch/nodemon. CI verde no acredita esos requisitos. No se desactiva --enforce.

Siguiente: revisar resultado exacto y presupuesto del navegador sin omitir casos; si reaparece timeout, conservar fallo e investigar duración/cierre, sin simular aprobación. Ampliar recuperación sintética representativa y resolver las moderadas dev mediante cambio revisado; reunir evidencia independiente/operativa pendiente antes de integrar feature o desplegar. Tarea activa, continuidad sujeta a servicios y próximas ejecuciones.
