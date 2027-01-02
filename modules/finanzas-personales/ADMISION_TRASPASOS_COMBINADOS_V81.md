# Admisión transaccional de traspasos combinados — r160

2 de diciembre de 2026, Colombia. Exclusivamente Finanzas Personales. Padre real `daeec9f4d1b0785e4bbca5992283ff3796bdcec0`, árbol `30ad0d42c82008a884714fe10a2fa8b1021b3541`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR #389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto con cuatro comentarios. HEAD y base consultados antes de editar; no se usó649ccda como HEAD. Instrucciones, matriz e informe r159 revisados; no AGENTS.md versionado encontrado.

## Hallazgo y bloque seleccionado

Un bloque funcional candidato implementado y validado localmente: admisión compartida de transferencias directas y aprobaciones conversacionales antes del commit. Aceptación remota y operación real pendientes.

La guardia r157 de HOME/conciliación valida como máximo1000 traspasos combinados,500 recibos de aprobación y16MiB de evidencia de aprobación, además de límites propios de transferencia directa. Las escrituras solo verificaban su recibo individual/cadena directa. Era posible admitir el traspaso combinado1001 o la aprobación501 y dejar la lectura agregada bloqueada después de confirmar caja. El control r159 sigue siendo necesario para recuperabilidad de recibo directo, pero no cubría admisión conjunta.

Una lectura seguida de recuento sin escritura común tampoco basta: dos transacciones snapshot que afectan **cuentas distintas** y escriben en colecciones distintas pueden ver el mismo cupo libre. Por eso no se basa la admisión en un contador estimado ni en un bloqueo solo en memoria.

## Criterios implementados

1. Nuevo servicio `admisionTraspasosPersonal.service.js`: usa `serializarEscrituraFuente` ya existente para incrementar `revisionCompatibilidad` del cursor propio, en la misma sesión transaccional. El propietario se valida y canoniza a hex minúsculo antes de serializar/leer: JWT equivalentes o representación ObjectId no pueden separar filas de control por mayúsculas. Esa revisión mutable es control de concurrencia, separada de `secuencia`/`hashActual` financieros. No sustituye originales ni sirve para calcular capacidad.
2. Después de esa escritura común ejecuta la guardia real r157, leyendo las dos clases de fuentes protegidas y su transporte dentro del mismo snapshot. Cada ruta nueva comparte la misma fila por propietario, incluso con cuentas disjuntas. Un conflicto de escritura aborta/reintenta la transacción conforme al driver; creación simultánea del cursor o clave duplicada puede devolver409 conservando referencia. No se garantiza que una petición concurrente gane ni se generan claves nuevas para reintentar.
3. `transferenciaDirectaPersonal.registrar` conserva toda comprobación r159 del documento persistido y después exige admisión compartida. `reciboAprobacionPersonal.crearEnSesion` la exige después del INSERT de **toda aprobación**, aunque no tenga traspaso: la guardia cuenta todos esos recibos. Capacidad incluye el documento persistido y sus defaults, no solo el candidato.
4. Exceso de registros/bytes, fuente/transporte alterado, fallo de índices/lectura o revisión incompatible aborta la transacción completa: cuentas, borrador/operaciones del aplicador, outbox, recibos y revisión de cursor. No se poda, sube el límite, limpia ni reescribe historia para admitir el movimiento.
5. GET y replay verificados mantienen sus rutas de lectura anteriores y no invocan admisión ni consumen revisión/cupo adicional. Un historial válido lleno se sigue consultando. La nueva escritura que no cabe se rechaza sin volver inaccesibles sus originales. Las historias previamente excedidas requieren revisión/archivo verificable, sin recuperación automática ni truncado.
6. No cambia el contrato HTTP, fórmulas o unidades monetarias, esquema, índices, política28colecciones ni backupV34/47. Se reutiliza el cursor ya incluido en backup y rol mutable de control; eventos financieros continúan insert-only. El rol de aplicación necesita conservar acceso al cursor existente, separado de privilegios administrativos. Su estado real en producción sigue sin verificarse.

La revisión se toma después de operaciones del aplicador pero **antes del commit**, dentro de la misma transacción: sus escrituras previas también se revierten si falla la admisión. No se realiza un commit intermedio ni se confunde el bloqueo de metadatos con inmutabilidad del ledger. La fila común impide que ambas rutas nuevas confirmen snapshots simultáneos que consuman el mismo último cupo; esto necesita acreditar ejecución en réplica real, no solo inspección.

## Evidencia reproducible

| Comprobación local | Resultado |
| --- | --- |
| `node --test test/finanzas-personales/admisionTraspasos.test.js` | 8/8 aprobados;3843ms |
| Regresión de recibos directo/conversacional | 36/36 aprobados |
| Suite `node --test test/finanzas-personales/*.test.js` | 1679 totales;1670 aprobados;9 omitidos;0 fallos/cancelaciones;23099ms |
| `npm run ci:personal` | 353 totales;349 aprobados;4 omitidos;0 fallos/cancelaciones;2462ms de suite |
| Sintaxis de servicios/helper y diff--check | Aprobados |

Casos nuevos: directa con998 fuentes más un traspaso conversacional admite el último cupo y rechaza el siguiente;999 más uno rechaza nuevo movimiento; aprobación real de recibo con999 directas admite1000; con1000 directas revierte completamente; aprobación501 sin traspaso no deja HOME fuera del máximo500; fallo de guardia tras INSERT revierte también cursor; misma fila/sesión para hex minúsculo/mayúsculo/ObjectId y orden de serialización antes de lectura; dueño/sesión/revisión insegura bloquean sin leer capacidad. Se prueban GET/replay, fuentes exactas y total1500 con BigInt. Los aplicadores financieros de la variante conversacional local son sintéticos; no se presentan como ruta HTTP/Mongo real.

Los dobles de transferencia se extrajeron a `helpers/transferenciaDirectaFake.js` para compartir estado/rollback con recibos de aprobación y cursor, sin cargar suites dos veces. En las pruebas anteriores de cada recibo aislado la nueva admisión se sustituye explícitamente; se conservan sus assertions. Los ocho casos nuevos usan servicio de admisión, guardia, registro y serializador reales, con modelos/sesión sustituidos. No demuestran concurrencia Mongo ni permisos reales.

Reproducción contra padre real: compilación en memoria de ambos servicios desde `git show daeec9f4:...` y ejecución de tres casos negativos de la suite nueva. Los tres fallan por **Missing expected rejection** (directa combinada llena, aprobación fuera de capacidad y aprobación501). En código actual pasan. Tras normalizar explícitamente el propietario se repitieron la suite dirigida8/8 y módulo1670/9omisiones,0fallos/cancelaciones (22029ms). El padre no se modifica; tampoco producción o datos reales. Un ensayo inicial del fixture501 retenía marca de traspaso después de convertirlo a ajuste; se corrigió el fixture y se volvió a ejecutar la suite dirigida/general, sin alterar validaciones productivas ni gates.

## Integración real preparada, pendiente

`helpers/admisionTraspasosAutorizada.js`, invocado por el helper autorizado existente, prepara una prueba adicional dentro del mismo caso Mongo: usuario y cuatro cuentas sintéticos;999 recibos directos y outboxes sintéticos válidos, con originales fotografiados; carrera entre `patrimonio.transferir` y `aprobacionConversacional.aprobar` en **dos pares de cuentas disjuntos** del mismo dueño. Exige un solo ganador, rechazo409 del otro, total combinado1000, total monetario3000,999 originales exactos, revisión compartida1/seq0/hashGENESIS, guardia legible, GET/replay del ganador y rechazo del perdedor sin consumir otra revisión. No se borran fixtures ni se restauran datos reales.

Marcador nuevo `FP_ADMISION_TRASPASOS_COMBINADOS_MONGO`. Mantiene cardinalidad del job Mongo110 y Chromium33; no suprime assertions, skips o timeouts. **No ejecutado/acreditado aquí**: requiere CI con réplica aislada, credencial de aplicación y rol restringido reales. El helper se añade al flujo de integración existente y sus aserciones deben propagarse como fallo si no se cumplen. La inserción de999 registros es generación de fixtures para el límite, no migración ni fabricación de historia de usuarios reales.

## CI y límites operativos

Actions REST del padre exacto, sin filtro de evento, devuelve total_count0. No hay CI verde propia y se verificará para cada SHA publicado. La consulta adicional del catálogo `/actions/workflows` fue rechazada por la lista de endpoints del conector (400 INVALID_ARGUMENT); no permite concluir que workflows estén activos/desactivados ni explicar la ausencia de runs. No se elude esa restricción. No hay capacidad autenticada disponible para dispatch de una ejecución ausente. No se toca base/estado del PR, gates, timeout o cuotas para simular aprobación.

La nueva admisión agrega otra lectura acotada completa y una escritura común por usuario; necesita medir latencia/contención/carga antes de liberar. Reduce paralelismo dentro de un dueño a cambio de consistencia. No acredita escala a un millón de usuarios, custodia independiente ni recuperación garantizada. Tampoco controla escrituras directas de un administrador ni versiones viejas operando simultáneamente: antes de desplegar debe confirmarse que todas las instancias personales usan el mismo protocolo. El outbox mutable puede cambiar/crecer después; archivo/paginación verificable de capacidad sigue pendiente sin purga.

Siguen pendientes #407/custodio/anclas/auditoría independientes reales, backup independiente durable/retención/accesos/credenciales separadas/restauración aislada/RPO-RTO, roles/índices Mongo/migración/configuración efectivos, seguridad/dispositivos/Safari/carga/compatibilidad e informe final. Sin todos los criterios y CI verde del SHA exacto no se integra a feature ni se despliega. No hay Render parcial/main/Empresarial/Blushéa, cambios de datos reales, migraciones productivas, costos o servicios nuevos.

## Plan versionado y siguiente paso

1. Retomar desde este informe/matriz; revisar instrucciones, HEAD/base/389/407, CI exacta. Exigir3workflows/13jobs, Mongo110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones y marcador combinado nuevo. Documentar ausencia de runs sin atribuir verde de ancestros; continuar trabajo independiente si el bloqueo persiste.
2. Implementar ciclo explícito de anulación/restauración de transferencias: confirmación/motivo del propietario, versión y clave estables, compensaciones append-only y recibo en transacción. Preservar original, evitar doble reverso/restauración duplicada y exigir conciliación posterior; **reservar capacidad para restauración antes de admitir una anulación**, incluyendo límites combinados y bytes. No basta con liberar cupo borrando un recibo.
3. Seguir reservas/aportes/retiros de metas sin duplicar Disponible Hoy y archivo verificable sin perder fuentes; obtener evidencia independiente/operacional pendiente antes de liberación final.

Un bloque publicado no equivale a aceptación global. Tarea activa con pendientes independientes; SHA/árbol/lease/resultados remotos se conservan en checkpoint descendiente.

## Publicación inicial r160

Código `292b269cc47cfa35d551e5068438bf6facd9c2d9`; árbol local/remoto idéntico `fa20fa84f66da572bdc08019c648aa4fd6ea9bf6`; padre `daeec9f4d1b0785e4bbca5992283ff3796bdcec0`. Publicación fast-forward con expected_sha exacto/force=false; lectura posterior confirma HEAD del código/base652126a/PR abierto sin integrar. Actions REST exacta devuelve total_count0: **CI propia pendiente**, sin causa atribuida. Este checkpoint documental descendiente también requiere verificación de HEAD/CI propia. El helper de carrera disjunta, roles Mongo, Chromium, carga y recuperación operacional independiente no se presentan como ejecutados. Siguiente: compensaciones de transferencias con reserva verificable de capacidad para restaurar, preservando originales según el plan anterior. Sin merge ni Render; tarea activa.

## Checkpoint recuperable final r160

Código definitivo del lote `09466befa7a9d0ca9790c45a7009e2671813346f`; árbol local/remoto idéntico `af4c10812a650165c2cdb801ccf76cbea9db8aed`; padre inmediato `292b269cc47cfa35d551e5068438bf6facd9c2d9`. Incluye canonización de propietario hex minúsculo/mayúsculo/ObjectId sobre la publicación inicial. Revalidación completa: dirigida8/8, módulo1670aprobados/9omisiones/0fallos/cancelaciones (22029ms), ci:personal349/4/0fallos/cancelaciones (23238ms). Publicado con expected_sha exacto/force=false; lectura posterior confirma HEAD definitivo/base652126a/389 abierto y sin integrar. Actions REST sin filtro para este SHA devuelve total_count0: **CI propia pendiente**. La ausencia de ejecuciones no acredita éxito ni identifica su causa. Este checkpoint documental descendiente requiere CI propia también. No hay prueba Mongo/Chromium/carga nueva ejecutada ni custodia/recuperación operacional independiente. Siguiente: compensaciones explícitas de transferencias con reserva de capacidad para restauración, siguiendo el plan anterior. Sin merge ni Render; tarea activa.
