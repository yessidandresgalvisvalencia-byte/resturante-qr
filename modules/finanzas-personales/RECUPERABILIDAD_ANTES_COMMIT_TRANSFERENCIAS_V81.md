# Recuperabilidad de transferencias antes del commit — r159

2 de diciembre de 2026, Colombia. Revisión exclusivamente personal. Padre real `d256c7eae687779fb0ad71d258b7d900f1b628fc`, árbol `1d0f1470284f8b561927afac9d72e85858150c6f`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR #389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar. [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto con cuatro comentarios. Se revisaron instrucciones, matriz e informe r158; no AGENTS.md versionado encontrado. No se supuso que649ccda fuera HEAD. `git merge-tree --write-tree` con la base produce el árbol del padre sin conflictos; API mergeable=false persiste, sin reescribir historia.

## Hallazgo y selección

Un bloque de protección de recuperación implementado y validado localmente; aceptación remota pendiente. Antes de iniciar compensaciones, la inspección halló que `registrar` verificaba capacidad del historial **antes** del movimiento y tamaño individual del recibo candidato, pero no comprobaba que el historial persistido completo siguiera siendo legible después del INSERT. Un recibo podía caber individualmente y superar16MiB acumulados en recibos o transporte. La transferencia quedaba confirmada aunque el siguiente GET/replay fallara por capacidad. También podía responder sin comprobar que la persistencia hubiera conservado el recibo verificable.

Se priorizó ese fallo sobre el ciclo de anulación/restauración; este último sigue pendiente, no se cuenta como implementado. Los recibos extensos se simulan con soportes Mixed originales y transporte legado de fixtures, no con información real. El caso no demuestra frecuencia en producción ni que las cuentas normales alcancen ese volumen.

## Criterios de aceptación del bloque

1. Después del INSERT, dentro de la **misma transacción snapshot/majority**, ejecutar la misma lectura/verificación nativa que GET y replay, incluyendo documento persistido, transporte, índices, cadena propia, propietario, hashes, deltas exactos, máximo1000 registros y16MiB por conjunto. Se cuentan bytes UTF-8 serializados con el mismo canon; no caracteres ni una estimación del candidato. También entran _id y defaults añadidos al persistir.
2. Exigir exactamente un recibo adicional, con la referencia y hash esperados al final. Un registro ausente o cambiado, aun recalculando un hash válido, no confirma la operación.
3. Cualquier exceso, fallo de cursor o lectura posterior aborta conjuntamente débito, crédito, outbox e INSERT. Los originales permanecen; no hay poda, limpieza, incremento de límites, nueva credencial, migración, cambio de esquema ni reparación automática.
4. Un historial grande que cabe sigue confirmando una sola vez; GET/replay recuperan el mismo hash sin sumar efectos. Al rechazar una nueva transferencia por capacidad, los recibos previos siguen consultables y sus replays conservan el estado.
5. Fallos internos de lectura se redactan como503; persistencia/capacidad no verificable409. No se exponen URI/credenciales. Legado, unidades monetarias, fórmula Disponible Hoy y contrato HTTP no cambian.

Implementación: `services/transferenciaDirectaPersonal.service.js`, `registrar`, retorna el recibo leído de persistencia en lugar del candidato. No se reescribe hash ni fuente antigua. No modifica HTML/cache, permisos28colecciones o backupV34/47.

## Evidencia reproducible

`node --test test/finanzas-personales/transferenciaDirectaRecuperable.test.js`:22/22 aprobados (cinco casos nuevos). Ejercita servicio transaccional real con dobles de modelos/sesión y rollback de estado. Dieciocho documentos históricos por conjunto, cada uno menor a1MiB, permiten probar tamaños próximos al límite sin elevar gates. Se usa texto multibyte para detectar contabilidad por caracteres. Los casos cubren exceso de recibos, exceso de transporte, margen suficiente/GET/replay, lectura después del INSERT y persistencia ausente o válida con hash distinto del candidato. La última variante se reforzó para recalcular un hash válido y pasó también dirigida1/1.

Reproducción contra **código del padre real**, compilado en memoria con `Module._compile` desde `git show d256c7e:modules/finanzas-personales/services/transferenciaDirectaPersonal.service.js`, sustituido solo en el proceso de pruebas: los cuatro casos negativos nuevos seleccionados fallan por **Missing expected rejection**. En el código actual pasan. No se modificó el padre, producción ni originales reales.

Regresión dirigida de core/HOME/guardia de conciliación:109/109. Suite completa `node --test test/finanzas-personales/*.test.js`:1671 totales,1662 aprobados,9 omitidos por integración local no configurada,0 fallos/cancelaciones;25396ms. No se atribuyen las omisiones como aprobaciones.

`npm run ci:personal`:353 totales,349 aprobados,4 omitidos,0 fallos/cancelaciones;2808ms de la suite. Sintaxis del servicio/helper y `git diff --check` aprobados. Son resultados locales, no GitHub Actions.

El helper Mongo autorizado existente se amplió sin eliminar casos ni variar cardinalidad: inyecta fallo en la segunda lectura nativa de recibos, después del INSERT, y exige503 más igualdad completa de ambas cuentas/recibos/outbox del fixture antes/después. Marcador `FP_TRANSFERENCIA_DIRECTA_RECIBO_MONGO` añade `recuperableAntesCommit` y `rollbackLecturaPostInsert`. La misma suite real conserva concurrencia de UUID iguales/distintos y permisos insert-only. **Preparado, no ejecutado/acreditado aquí**. No hay evidencia nueva de réplica Mongo, Chromium o recuperación operacional independiente.

## Límites y liberación

La nueva comprobación añade una lectura acotada completa de recibos y otra de transporte antes del commit; eleva costo/latencia por escritura y necesita verificación de carga antes de liberar. No se vende como escalabilidad a un millón de usuarios. Prueba recuperabilidad de ese snapshot, no disponibilidad futura ni ausencia de un administrador capaz de alterar todas las fuentes. El outbox mutable puede crecer/cambiar después; la cadena sigue requiriendo custodia/anclas independientes. Historias que ya exceden capacidad quedan bloqueadas de forma conservadora; no se recortan. Hace falta diseñar archivo/paginación verificable sin perder fuentes si se amplía esa capacidad. Este bloque verifica recuperabilidad de GET/replay directo; no comprueba todos los límites agregados de HOME. Queda revisar admisión de nuevas escrituras frente al límite combinado conversacional/directo de1000 traspasos de la guardia r157, en ambas rutas, antes de compensaciones. No se declara resuelto ese límite por comprobar solo la cadena directa.

Actions REST del padre exacto, sin filtro de evento, devuelve total_count0. Causa desconocida; no se encontró dispatch autenticado para ejecución ausente. No se cambian gates, timeout, base/estado del PR o cuotas para provocar CI. Se comprobará de nuevo para cada SHA publicado; no se hereda verde de ancestros.

Siguen pendientes #407/custodio/anclas/auditoría independientes reales, backup independiente durable/retención/accesos/credenciales separadas/restauración aislada/RPO-RTO, provisión y verificación de roles/índices Mongo de aplicación y administración, migración/configuración, seguridad/dispositivos/Safari/carga/compatibilidad e informe final. Sin todos los criterios, CI exacta y evidencia operacional, no hay merge a feature ni despliegue final autorizado. Sin Render parcial/main/Empresarial/Blushéa ni datos reales/costos/servicios nuevos.

## Plan de recuperación y siguiente paso

1. Reabrir este informe/matriz y revisar HEAD/base/389/407 y CI exacta antes de editar. Exigir3workflows/13jobs, Mongo110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones, más marcador extendido. Si Actions sigue sin ejecutar, documentar requisito externo sin inventar resultados y continuar bloques independientes.
2. Verificar primero admisión frente a capacidad combinada r157 en escritura directa y conversacional, conservando consultas anteriores y fuentes originales. Implementar ciclo explícito de anulación/restauración de transferencias: confirmación y motivo del propietario, versión esperada y clave estable, compensaciones append-only en transacción con recibo recuperable, evitar doble reverso y restauración duplicada; conservar transferencia original y conciliar después de cada efecto. Reservar capacidad de restauración antes de admitir anulación, sin purgar.
3. Seguir con reservas/aportes/retiros de metas sin duplicar Disponible Hoy y capacidad/archivo verificable de cadenas. Verificar auditoría/backup/operación independientes antes de cualquier liberación.

Tarea activa; el bloqueo de CI no agota los bloques funcionales independientes. Publicación y SHA se consignan en checkpoint descendiente; no se afirma ejecución ininterrumpida.

## Checkpoint publicado r159

Código `f0ddae4abbc0d3b0f6e19ca466ac690bad05db81`; árbol local/remoto idéntico `2957c0356dce1e8068b366307a93d6d45be7c679`; padre `d256c7eae687779fb0ad71d258b7d900f1b628fc`. Publicación fast-forward con expected_sha exacto/force=false. Lectura posterior confirma HEAD del código, base652126a, PR abierto/sin integrar. Actions REST del SHA publicado devuelve total_count0: **CI propia pendiente**, causa desconocida. Este checkpoint documental descendiente requiere verificación de HEAD y CI propia también. No se atribuyen Mongo/Chromium nuevos ni recuperación operacional independiente. Fuentes, aceptación, reproducción y pruebas quedan versionadas en el módulo. Siguiente: admisión frente al límite combinado de traspasos antes de compensaciones explícitas preservando original y capacidad de restauración. Sin merge ni Render; tarea activa.
