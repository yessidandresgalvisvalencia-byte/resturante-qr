# Solicitud de caja capturada antes de esperas — r170

3 de diciembre de 2026 (Colombia). Corte de reloj 06:47:37 UTC / 01:47:37 Bogotá. Solo Finanzas Personales. HEAD remoto y FETCH_HEAD verificados: `6d76ca6631cce6657cc8bdc9977df1faf0022d3f`, árbol `882ff8316b4d2a17d0786153c9e43efe2b8be7e1`. Base `feature/finanzas-personales`: `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree de base y padre devuelve el árbol del padre sin conflictos de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto, cuatro comentarios. Instrucciones, matriz y checkpoint r169 revisados; sin AGENTS.md en checkout ni ancestros consultados.

## Bloque y criterios de aceptación

Un bloque funcional de admisión coherente de caja. `registrarTransaccion` validaba monto antes de esperar índices y luego seguía leyendo el objeto externo. Un llamador podía cambiarlo durante esa espera: validar 100 y persistir/debitar otro valor, alterar medio de pago después de la clasificación, clave, fecha o identidad. `confirmarRegistroIntento` también podía buscar/contrastar datos diferentes después de abrir sesión. Es un defecto de referencias mutables en llamadas internas, no evidencia de explotación HTTP ni de pérdida real.

| Criterio | Implementación y evidencia local |
| --- | --- |
| La admisión, hash idempotente, auditoría, fuente, outbox y delta usan los mismos datos | Copia propia de solicitud/usuario/idMovimiento antes de la primera espera. Caso con mutaciones de monto, tipo, clave, cuenta, Date, ObjectId y metadatos mientras se esperan índices. Fuente, débito y sobre cifrado conservan originales. |
| Confirmar no cambia de dueño/clave ni compara un monto/fecha nuevo | Misma captura al entrar; prueba de ausencia con filtro exacto y de fuente anulada con comparación completa tras mutación durante apertura de sesión. Sigue sin afirmar pago activo para una anulada. |
| Reintento de transacción no altera la intención | Callback repetido con rollback simulado conserva una sola fuente/outbox y delta. No sustituye prueba de reintentos Mongo reales. |
| Fallos no dejan asientos parciales | Monto inválido/copia inválida rechazan 400 antes de índices/sesión; crédito conserva 422 aunque llamador cambie medio; insuficiencia 409 revierte fuente/outbox/saldo. |
| La copia no modifica ni comparte tipos mutables del llamador | Date, ObjectId y Buffer propios, arrays/objetos simples; `__proto__` se copia como propiedad de datos sin cambiar prototipos. Accesores se rechazan sin invocarlos en DTO ordinario. |
| Capacidad y errores seguros | Máximo 1MiB agregado de strings UTF8/keys/buffers, 10000 nodos, profundidad20; no es límite de BSON persistido. Ciclos, símbolos, funciones, BigInt, números no finitos, clases no soportadas, propiedades no enumerables y fechas inválidas rechazan 400 con mensaje fijo, sin detalles del objeto. |

Se permiten fracciones finitas en metadatos generales; `montoMinor` sigue exigiendo entero positivo seguro. No se convierte aritmética monetaria a flotante ni se declara terminada una migración global a BigInt. La copia admite DTO de datos ordinarios, no es sandbox de ejecución de objetos JavaScript hostiles (por ejemplo Proxy). No se serializan sesiones ni callbacks de contexto. La normalización de efectivo se aplica a la copia. `idMovimiento` de transacción externa conserva el ID capturado y exige las validaciones previas de sesión activa/ID.

## Integración y compatibilidad

No cambian rutas, esquema físico, huellas históricas, contrato3 de resumen, colecciones/índices/roles, política29 o backupV35/48 y compatibilidadV34/47. No necesita migraciones ni reescritura de datos. Los límites de copia son una nueva condición de admisión: revisar DTO internos y compatibilidad operativa antes de liberar; peticiones fuera de capacidad se rechazan, no se truncan. No hay UI nueva ni cambios de frontend. Este lote no implementa reservas financieras de metas, no serializa nuevos usos de dinero y no acredita escala/carga productiva.

`solicitudCajaInmutable.test.js` ejecuta los servicios reales de registro/confirmación, modelos Mongoose reales y cifrado real con clave sintética; sustituye driver/persistencia/sesiones y simula rollback/reintento. No equivale a Mongo transaccional distribuido. Incluye prueba de identidad externa de movimiento, conservación de tipos, límites UTF8/profundidad/nodos, fallo de representación redactado, ingreso normal y gasto, rechazo temprano y reversión.

## Resultados locales del lote

- `node --test test/finanzas-personales/solicitudCajaInmutable.test.js`:12/12, cero fallos/omisiones/cancelaciones,404.697578ms.
- `node --test test/finanzas-personales/*.test.js`:1817 casos,1808 aprobados,9 omitidos,0 fallos/cancelaciones,22475.558357ms, después del último cambio de código/pruebas.
- `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,2085.542096ms. Omisiones externas no equivalen a aprobaciones.
- Sintaxis de copia/helper Mongo y `git diff --check` correctos. No se acredita Mongo real, Safari/dispositivos, carga ni CI remota con estos resultados.

## Ensayo Mongo preparado

El helper `registroOriginalAutorizado.js` mantiene sus pruebas existentes y añade una cuenta sintética propia de un segundo usuario. Intercepta la espera de índices conservando la consulta real, muta solicitud/propietario externos y comprueba fuente, auditoría, fecha, cuenta900 desde1000 por gasto100, única fuente y confirmación HTTP por clave original. Restaura el método en finally. Marcador `FP_CAJA_SOLICITUD_INMUTABLE`. Solo entorno de ensayo autorizado; **preparado, no ejecutado aquí**. No se ejecutaron escrituras ni manipulaciones de producción.

## Bloqueos y plan recuperable

Actions REST del padre exacto, sin filtro de evento: `total_count:0,workflow_runs:[]`; causa desconocida, CI remota pendiente. No se cambian gates/base/estado del PR para inducir aprobación. Falta ejecución autorizada para SHA publicado con tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones, además de marcadores recientes. No hay dispatch autenticado disponible en esta ejecución.

1. Al retomar: leer este informe/matriz, instrucciones, HEAD real/base, PR389, issue407 y Actions del SHA exacto; evitar trabajo concurrente mediante lease. Revisar resultado del ensayo Mongo nuevo y DTO/compatibilidad de la admisión.
2. Completar reserva/aporte/liberación **financiera** con cuenta propia, consentimiento/importes exactos, eventos append-only/recibos GET e idempotencia, transacción y serialización coordinada con todos los escritores de caja. Descontar disponible una sola vez sin inventar fondos de acumulados declarados ni disminuir patrimonio por una mera reserva.
3. Obtener CI/Mongo/UI reales (380/1280, Safari/dispositivos, archivo/copia/recuperación), capacidad global de transporte/CPU/red y capacidad de históricos sin podas. Validar fechas/condiciones de compra contra implementación vigente, sin rehacer automáticamente el avance posterior a649cc.
4. Resolver #407 con evidencia independiente real de custodio/anclas/auditoría; backups durables independientes completos, retención/accesos/credenciales separados, restore aislado con métricas/RPO-RTO. Comprobar roles Mongo sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga/compatibilidad e informe final trazable.

La aceptación global sigue pendiente. Tarea activa con trabajo independiente. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue parcial Render, operaciones destructivas, datos reales o costos nuevos. No se afirman certificaciones, recuperación garantizada ni superioridad absoluta.

## Publicación y checkpoint r170

Código publicado `08e0398942d047c4ac3a10799d6e8fbac8e2a50c`; padre `6d76ca6631cce6657cc8bdc9977df1faf0022d3f`; árbol `20d729209f79f9e4ed5f0e8da4425788cd37f325`, idéntico al índice local probado. Seis archivos personales explícitos, fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 permanece abierto, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del 3 de diciembre de2026 a06:51:23UTC /01:51:23Bogotá: Actions REST por SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. Este checkpoint documental descendiente conserva resultados/plan; su SHA se obtiene del HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir también CI exacta del checkpoint. #407 y evidencia operativa independiente siguen pendientes; sin Render ni datos reales. Siguiente: ensayo real de admisión estable y reserva/aporte/liberación financiera coordinada con todos los escritores de caja; este lote corrige mutabilidad de solicitud, no reserva dinero.
