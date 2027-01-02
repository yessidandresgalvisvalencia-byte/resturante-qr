# Intención estable de corrección y restauración — r172

3 de diciembre de 2026 (Colombia), corte de reloj08:50:39UTC /03:50:39Bogotá. Solo Finanzas Personales. HEAD remoto/FETCH_HEAD `c6a1d14dc036d9b83c539f3472263f531a977940`, árbol `a3c5c63fa7692ec35b200d42525584e77a5e0e59`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree de base/padre devuelve el mismo árbol sin conflicto de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r171 revisados. Sin AGENTS.md en checkout ni ancestros consultados.

## Bloque funcional y criterios

Un bloque de preservación de intención durante correcciones/restauraciones. El aplicador conservaba `cambios` y ObjectId externos durante esperas de sesión/lecturas/índices; el registrador conservaba `original`, cambios y contexto durante espera de índices. El despachador de restauración releía `datos` después de consultar la fuente. Además, opciones permitía sustituir el proveedor de contexto mientras se esperaba. Un llamador interno podía producir un delta/recibo distinto a su solicitud inicial o transformar un replay con datos distintos en uno coincidente. No se constató explotación HTTP ni pérdida de datos reales.

Se reutiliza la captura de datos ordinarios de r170, antes de la primera espera. No se serializan sesiones ni funciones. El proveedor capturarContexto se selecciona al entrar; su resultado se valida al resolverlo y se copia inmediatamente, antes de cualquier espera de reserva vinculada. El registrador vuelve a capturar su propia entrada para proteger también llamadas directas. Las transacciones, índices, CAS y comprobaciones de cadena/fuente siguen siendo obligatorias.

| Criterio de aceptación | Comportamiento y evidencia local |
| --- | --- |
| Corrección estable | Monto/categoría, propietario y movimiento ObjectId capturados antes de startSession. Mutaciones externas durante espera no cambian evento, delta ni outbox. Original financiero permanece igual. |
| Registro estable | Original/cambios/contexto capturados antes de revisar índices. El hash encadena exactamente la información capturada. |
| Recuperación estable | Despacho de caja, cuota y préstamo conserva dueño/movimiento/clave/anulación después de la consulta inicial. Identidad de compromiso/préstamo sigue derivándose de la fuente, y el servicio específico la revalida dentro del snapshot. |
| Auditoría | El proveedor seleccionado no se reemplaza mediante mutación de opciones. Copia propia del contexto resuelto; no se inventa IP ni identidad del dispositivo. |
| Idempotencia y ciclos | Corrección, anulación, restauración y replay conservan un solo efecto por evento. Replay inicialmente distinto falla409 aunque el llamador cambie su importe mientras se abre sesión para hacerlo coincidir. |
| Fallos atómicos | Saldo insuficiente conserva cadena/cursor/outbox anteriores; fallo posterior de outbox revierte también saldo/evento/coordinación. Ciclos/tipos no copiables rechazan400 antes de abrir sesión o consultar índices. |
| Capacidad | Mismos límites de r170:1MiB agregado de strings UTF8/keys/buffers,10000 nodos, profundidad20. Date/ObjectId/Buffer independientes. No se trunca información ni se elimina histórico para aceptar una solicitud. |

Las primitivas que ya estaban capturadas por destructuración no constituyen por sí solas el hallazgo; lo relevante son referencias mutables anidadas/identidades/solicitud de despacho y proveedor. Capturar la función no convierte sus cierres internos en datos inmutables ni certifica su origen: el contexto retornado conserva validación de dominio/propietario y se copia cuando se resuelve. No es sandbox para objetos JavaScript hostiles.

## Integración y compatibilidad

Aplicado a `crearAplicador`, `crearRegistrador` y `crearRestauradorMovimiento`, sin cambiar sus respuestas ni rutas. No cambia esquema, algoritmo/hash histórico, política29, contrato3 de resumen, backupV35/48 ni lecturaV34/47. No requiere migrar/reparar originales ni escribirlos. Los DTO que exceden capacidad o contienen clases/accesores no admitidos ahora fallan400; confirmar compatibilidad de llamados internos antes de producción. No implementa reservas/aportes/liberaciones financieras de metas ni extiende este snapshot a todos los escritores del módulo.

## Pruebas y límites

Doce pruebas nuevas en `solicitudCompensacionInmutable.test.js`: corrección con mutación de cambios/ObjectId; registrador con original/cambios/contexto mutados durante índices; proveedor sustituido durante espera; reintento transaccional; ciclo completo con replay; restauración sin saldo; outbox fallido; solicitud cíclica antes de DB; tres despachos (caja/cuota/préstamo) mutados durante consulta; replay inicialmente distinto que no se convierte en recibo coincidente.

Se ejecutan aplicador/registrador/constructor/verificador de cadena reales y modelos Mongoose reales, con driver/persistencia/sesión/rollback simulados. No se atribuye concurrencia de Mongo distribuido a ese ensayo. La suite existente mantiene pruebas de índices, cadena, restauración y servicios específicos.

- Grupo dirigido `node --test test/finanzas-personales/solicitudCompensacionInmutable.test.js test/gruk/registrador-compensacion-personal.test.js test/gruk/restauracion-movimiento-despacho.test.js`:31/31,0 fallos/omisiones/cancelaciones,428.457303ms.
- `node --test test/finanzas-personales/*.test.js`:1841 casos,1832 aprobados,9 omitidos,0 fallos/cancelaciones,17231.574862ms después del último cambio de pruebas.
- `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1933.835209ms. Omisiones externas no equivalen a aprobaciones.
- Sintaxis de los tres servicios/helper y diff --check correctos.

El helper Mongo `restauracionCajaAutorizada.js` prepara mutación de monto y ObjectId durante apertura de sesión real, exige corrección2500/delta/saldo7500 y originales intactos antes de continuar los ensayos existentes de anulación/restauración. Restaura el método en finally. Marcador `FP_COMPENSACION_SOLICITUD_INMUTABLE`. **Preparado, no ejecutado en Mongo aquí**.

## Intento real de habilitar Mongo local

A diferencia del corte anterior, se comprobó acceso al paquete oficial y se intentó arrancar MongoDB nativo sin Docker. [Evidencia versionada](evidencias/MONGO_ARRANQUE_LOCAL_R172.json) conserva versión, checksum, opciones de aislamiento, error, salida y límites, sin depender del log temporal.

Paquete oficial [MongoDB7.0.16 Ubuntu2204 x86_64](https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-ubuntu2204-7.0.16.tgz), cotejado contra su [SHA-256 publicado](https://fastdl.mongodb.org/linux/mongodb-linux-x86_64-ubuntu2204-7.0.16.tgz.sha256): `376c258ae9b104b88814214bc3214a2e0d1300d8192d24d8c46259f364866422`. `mongod --version` funcionó, build18b949444cfdaa88e30b0e10243bc18268251c1f. Se eligió una versión7.0 fijada para ensayo; no se afirma que sea la más reciente ni se recomienda para producción.

Arranque intentado con `--port 27018 --bind_ip 127.0.0.1 --replSet rs0 --auth --keyFile <clave sintética nueva0400> --dbpath <directorio nuevo0700>`, con stdout/stderr conservados, sin reutilizar una instancia o base existente. El proceso terminó a03:45:56.675Bogotá con exitCode100; registro20558: `std::exception in initAndListen, terminating`, detalle `open: Operation not permitted`. No abrió conexión, no se inicializó replica set ni se ejecutaron pruebas Mongo. No se alteraron permisos, aislamiento, flags de seguridad ni gates para sortearlo. El mensaje no identifica qué archivo/operación concreta provocó EPERM; se requiere diagnóstico del operador o un entorno autorizado que permita el arranque. No es un rechazo de revisión automática de aprobación, sino salida observada del proceso.

Esto reemplaza la hipótesis de mero binario ausente por un bloqueo de arranque observado en este entorno. No hay certificación de roles/índices, backups/restore ni recuperación Mongo real a partir del intento. No se enviaron conexiones o datos a producción ni se contrataron servicios. No se conserva un nuevo lanzador operativo sin validación de su camino exitoso.

## Bloqueos y siguiente paso

Actions REST del padre exacto sin filtro de evento devuelve `total_count:0,workflow_runs:[]`, causa desconocida. Herramientas actuales permiten leer/reintentar runs existentes, no crear un dispatch nuevo; no hay run exacto fallido para reintentar. CI remota sigue pendiente. Se requiere ejecución autorizada del SHA publicado con tres workflows/13jobs y Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes. No cambiar base/estado/gates para aparentar aprobación.

1. Retomar con este informe/matriz, instrucciones, HEAD/base,389/407 y CI exacta; comprobar lease y alcance personal. Obtener entorno Mongo autorizado capaz de arrancar y ejecutar los marcadores r170–172 y suite real; no repetir descargas/arranques idénticos si el bloqueo no cambió.
2. Completar reservas/aportes/liberaciones financieras con cuenta propia, consentimiento/importes exactos, eventos append-only/recibos GET/idempotencia/transacción. Coordinar todos los escritores de caja, descontar disponible una vez sin reducir patrimonio por una reserva ni derivar fondos de acumulados declarados. Revisar otras fronteras de solicitud mutable con evidencia, sin afirmar cobertura global por este bloque.
3. Obtener ensayos reales de UI380/1280/Safari/dispositivos, copia/archivo/recuperación; verificar capacidad global de bytes/transporte/CPU/red e históricos sin podas; compatibilidad de DTO y operación.
4. Resolver #407 con custodio/anclas/auditoría independientes reales, backups completos durables/retención/accesos/credenciales separadas, restore aislado con métricas/RPO-RTO. Comprobar roles Mongo sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas ni costos nuevos. No se inventan certificaciones ni garantías absolutas de seguridad/recuperación.

## Publicación y checkpoint r172

Código `2035619ddfd1f1a5ad456f07b1f4e71dc5229c88`; padre `c6a1d14dc036d9b83c539f3472263f531a977940`; árbol `2bbb4cbffb4951f89728963d5f10281bcc722150`, idéntico al índice local probado. Ocho archivos personales explícitos; fast-forward con lease en integration/fp-hormiga-clasificacion-credito-v81. PR389 permanece abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre de2026 a08:54:53UTC /03:54:53Bogotá: Actions REST del SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva evidencia/criterios/plan; su SHA se obtiene de HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir CI propia del checkpoint. Mongo local bloqueado antes de conexión por EPERM; #407/custodia/operación siguen pendientes. Sin Render ni datos reales. Siguiente: ejecución Mongo en entorno autorizado y reservas/aportes/liberaciones financieras coordinadas con todos los escritores de caja.
