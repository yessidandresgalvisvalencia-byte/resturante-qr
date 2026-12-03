# Búsqueda e historial de recibos por BSON raw — V81, r179

## Corte y bloque funcional

3 de diciembre de 2026, Colombia. Padre remoto `5723a020a092f9a9c108b3baa580b22c981c0337`, árbol `5de51f89d7d14478be5615a8601341662c4a47c4`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones/matriz/checkpoint r178 revisados; no AGENTS.md encontrado en checkout/ancestros. Fetch confirma padre y merge-tree contra base sin conflictos. SHA de publicación en checkpoint descendiente.

Un bloque completo de recibos de revisión: buscar/replay/GET e historial leen documentos por cursor BSON raw; creación admite presupuesto BSON y relee el documento persistido en el mismo snapshot antes de confirmar. No cambia hash/contrato/esquema financiero ni reescribe historia. Cierra la lectura del propio recibo que quedaba pendiente tras r177–178; no acota todos los lectores del módulo ni completa reservas financieras de ahorro.

## Criterios de aceptación

1. Identidad y snapshot activos, clave estable o cursor de página válido/capturado antes de await. Filtros de propietario y clave/_id; cursor raw/batch1/maxTimeMS5000 con índices nombrados existentes. Sin fallback materializado para cuerpos de recibo.
2. Máximo1MiB raw por recibo comprobado antes de deserializar. Búsqueda hasta2 documentos para detectar duplicidad; página hasta21 (20+centinela), máximo21MiB sumados. El presupuesto de página admite21 documentos que individualmente caben, evitando crear recibos válidos imposibles de listar por un límite agregado menor. No publicar prefijos.
3. Comprobar _id/usuarioId ObjectId, propietario/clave, orden _id estricto y pertenencia bajo cursor; ausencia es null/404 conocido, duplicidad409, exceso422, errores externos/configuración/iteración/cierre503 redactado. Cerrar todo cursor obtenido y finalizar sesión propia; cierre fallido no confirma.
4. Historial valida hash/contexto/estructura de todas las filas recibidas, incluido centinela21. Devuelve solo resumen permitido con verificacionFuentesPendiente:true/soloLectura:true/certificaEstadoActual:false y cursor propio. Selección/auditoría completas solo internas; no inferir verificación financiera de un listado.
5. Conservar presupuesto JSON previo1MiB y añadir presupuesto BSON del documento modelado con _id. Después de INSERT releer raw en la misma sesión y comprobar estructura/hash esperado capturado antes de persistir. Ausencia/cambio/exceso/cierre fallido impiden confirmación; la transacción exterior debe revertir recibo y efectos juntos. No borrar históricos fuera de capacidad.
6. Pruebas normales/fronteras/fallos/integración, helpers Mongo preparados con fotografías de invariantes y resultados/limitaciones explícitos. Publicar solo personal con lease/árbol exacto, CI remota exacta exigida sin desactivar gates.

## Implementación y pruebas

Nuevo `services/lecturaRecibosRevisionTrabajoPersonal.service.js`: lector de búsqueda/página y admisión BSON. Guarda cursor antes de configurarlo para poder cerrarlo si falla el builder. Deserializa documento completo interno para mantener objetos vacíos/Mixed/fechas/IDs y hash histórico; error externo no aporta su mensaje/status al cliente.

`reciboRevisionTrabajoPersonal.service.js`: buscar usa el lector; listar también y valida las21 filas, mantiene20 resúmenes. El control de pertenencia del cursor de página sigue usando consulta mínima select _id bajo sesión, sin materializar el cuerpo privado. Crear conserva JSON1MiB, mide BSON mediante el modelo sin minimizar objetos, inserta y relee/valida. El hash/clave esperados quedan capturados para impedir que mutar DTO durante persistencia sustituya la expectativa. La fixture de huellas r177 se adapta explícitamente a persistencia/lectura raw simuladas.

Catorce pruebas nuevas en `test/finanzas-personales/recibosRevisionCursorRaw.test.js`: hash/objetos vacíos, ausencia/entrada/snapshot, frontera1MiB/byte adicional, dueño/clave/tipos/BSON/orden inválidos, duplicidad/fila22, paginación20+3 sin repetidos/exposición, centinela corrupto, cursor propio estricto, errores externos422 y cierre/configuración redactados503,404/finalización fallida, admisión sin INSERT excesivo, relectura válida y rechazo de ausencia/adulteración/exceso/cierre tras INSERT, captura de hash esperado ante mutación. Los mocks prohíben R.find/toArray y operaciones de modificación/borrado. Ensayos con persistencia simulada no acreditan rollback Mongo real.

Grupo dirigido de tres archivos:30/30 aprobadas,0 fallos/omisiones/cancelaciones,1278.602561ms. Suite `node --test test/finanzas-personales/*.test.js`:1924 casos,1915 aprobados,9 omitidos,0 fallos/cancelaciones,24464.340028ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3430.483873ms. Sintaxis de servicios/helpers y git diff --check correctos. Omisiones no son aceptación; tiempos locales no garantizan rendimiento/escala.

Helpers Mongo preparados, **no ejecutados en Mongo aquí**:

- `helpers/reciboRevisionTrabajoAutorizado.js`, marcador FP_REVISION_RECIBO_RAW_POSTINSERT: segundo cursor raw de recibos del POST (tras INSERT) cierra y falla; exige503 redactado y fotografía financiera completa igual a la anterior, incluyendo compensación/cursor/outbox/recibo. Restaura método en finally y conserva ensayos previos.
- `helpers/historialRevisionTrabajoAutorizado.js`, marcador FP_REVISION_HISTORIAL_CURSOR_RAW: cursor real de página cierra y falla; exige503, fotografía intacta y página posterior idéntica, conserva pruebas de paginación/aislamiento/índices/corrupción sintética.

No operaciones con usuarios reales, migraciones o restauraciones destructivas. Los ensayos administrativos originales pertenecen solo a fixtures sintéticos aislados; no son un procedimiento de reparación de producción.

## Compatibilidad, admisión y límites

No esquema/hash/índice nuevo. Los nombres requeridos son fp_revision_trabajo_solicitud_v1 y fp_revision_trabajo_historial_v1, ya definidos en el modelo; verificar presencia/configuración/permisos reales antes de producción. Falta de índice causa fallo visible, sin crear automáticamente uno. El gate de integridad del recibo y la cadena completa r178 permanecen; listado no verifica todas sus fuentes.

La admisión BSON1MiB es más estricta que solo JSON1MiB. Históricos con BSON mayor se conservan pero no se confirman/listan con este lector: requieren inventario y ampliación auditada, nunca poda/rehash ni aceptación de prefijo. No desplegar antes de demostrar compatibilidad con históricos y validadores/índices/permisos reales. Mongoose puede dar tamaño modelado distinto del BSON persistido; por eso la relectura raw verifica después del INSERT y antes del commit. Un fallo requiere que el llamador conserve/aborte la transacción, como hace reconciliarIngresosTrabajo; no certifica que todos los llamadores externos desconocidos cumplan eso.

Máximo21MiB es presupuesto raw de página, no memoria constante: se retienen hasta21 recibos y BSON/JSON/hash pueden ampliar memoria/CPU. maxTimeMS no es deadline global de CPU/red ni cancelación HTTP. Raw no mide disco/índices/transporte comprimido. No existe todavía presupuesto global entre fuentes/recibos/cadena ni carga real acreditada.

Fuentes hash r177 y cadena/referencias r178 usan sus propios presupuestos; fuentes generales de consultaCompensada siguen materializando hasta5001 con select:false. Debe conservarse la proyección privada al revisar esos lectores. No se inventan saldos o dinero reservado por cumplir un cupo de almacenamiento. Reservas/aportes/liberaciones financieras de metas siguen pendientes.

## Bloqueos y siguiente paso recuperable

Actions REST exacto del padre sin filtro de evento devuelve total_count0,workflow_runs[]. Causa no acreditada, sin dispatch nuevo disponible ni run exacto fallido que reintentar. No alterar base/estado/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos; requiere entorno autorizado o diagnóstico del operador. No acredita roles/índices/backup/restore. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan Node20/Render ni compatibilidad operativa.

1. Retomar instrucciones/informe/matriz, HEAD/base/389/407/CI exacta y lease sin concurrencia. Ejecutar helpers Mongo r170–179 autorizados con marcadores; verificar rollback postINSERT, páginas, históricos BSON/JSON, índices/roles y compatibilidad reales.
2. Inventariar fuentes/restantes lectores y todos sus escritores con proyección privada y presupuesto global, sin crear datos no verificables ni modificar originales; definir ampliación auditable de históricos fuera de capacidad.
3. Priorizar reservas/aportes/liberaciones financieras de metas coordinadas con todos los escritores de caja, consentimiento/importes exactos, eventos append-only/recibos/idempotencia/transacción. No inferir fondos de acumulado declarado ni duplicar descuentos del Disponible Hoy.
4. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, UI380/1280/Safari/dispositivos, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Sin certificaciones/superioridad absoluta/garantías inventadas. GitHub publicado no equivale a producción desplegada/verificada.

## Publicación y checkpoint r179

Código `12d0487e5c465771d6c7e0449c1f7332eab346df`; padre `5723a020a092f9a9c108b3baa580b22c981c0337`; árbol `8d325d6f337dce7e763cd7e6f5b75fb14c64a160`, idéntico al índice local probado. Ocho archivos personales explícitos; fast-forward con lease en integración. PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a15:51:23UTC /10:51:23Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. CI remota pendiente, no verde acreditada. Checkpoint documental descendiente conserva criterios/evidencias/límites/plan; su SHA se obtiene de HEAD remoto/mensaje de commit y exige CI propia. Mongo/#407/custodia/operación pendientes, sin Render. Siguiente: históricos/compatibilidad/índices/roles y presupuesto global de fuentes; priorizar reservas/aportes/liberaciones financieras de metas coordinadas con caja.
