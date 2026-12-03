# Conciliación y ciclo de cuentas en control compartido — V81, r183

## Corte, plan y alcance

3 de diciembre de 2026, Colombia. HEAD remoto verificado `3779d497e9eca0d023e4cbc358aa6757b7d26135`, árbol `894f1f7ec02e8be1e93db6e350e91f95f2e3adad`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado, rama `integration/fp-hormiga-clasificacion-credito-v81`. #407 es issue abierto con cuatro comentarios históricos revisados, no PR; no acreditan aceptación del SHA actual. Fetch confirma HEAD; merge-tree contra base retorna el árbol de HEAD sin conflictos. Se revisaron README, matriz e informe r182. No AGENTS.md encontrado en checkout/módulo/ancestros consultados; rigen las instrucciones del usuario.

Un bloque funcional: conciliación y retiro/restauración lógica de cuenta participan en el control compartido del propietario antes de sus efectos. Sus solicitudes/identidades se copian antes de índices o apertura de sesión. No cambia rutas, consentimiento, formato de eventos/recibos, reglas del saldo o historial. No habilita reservas de metas ni certifica que todos los escritores estén coordinados.

## Criterios de aceptación del bloque

1. Conciliación nueva toma el control antes de llamar al aplicador de saldo/ancla/Outbox y antes de INSERT de evento/cursor de cuenta. El camino público de patrimonio usa este coordinador; reconciliarCuentaBase es privado, no una API exportada independiente.
2. Retiro/restauración toma el mismo control antes del primer UPDATE de cuenta y del evento append-only. Mantener saldo cero, propiedad, consentimiento/versionado, referencia del retiro, revisión/hash de ciclo y restauración pendiente de conciliación. No borrar originales ni duplicar caja.
3. Replays de ambas operaciones verifican evidencia y devuelven recibo sin escribir control ni repetir auditoría. Clave reutilizada con otros datos, cuenta ajena, versión vieja o saldo incompatible no adquieren control.
4. Capturar propietario/IDs/Date/solicitud antes de await: un llamador no puede cambiar saldo/fecha/versión/motivo/identidades durante índices/sesión. Copia estructurada acotada rechaza accesores sin ejecutarlos en las admisiones del coordinador conciliación y aplicar ciclo.
5. Sesión externa de conciliación exige inTransaction función que devuelve exactamente true; no abre/cierra otra ni confirma por su cuenta. Error del padre debe revertir todos sus efectos. Captura de auditoría fallida precede a todos los escritores.
6. Fallo de control/aplicador/evento/cursor, reintento y restauración fallida conservan cuenta/fuentes/encabezado financiero; solo una revisión mutable por operación nueva confirmada. Preparar fotos/assertions para ensayo Mongo real y documentar límites sin convertir simulaciones en evidencia operativa.

## Implementación e integración

`conciliacionCuentaPersonal.service.js` copia usuario/data/solicitud mediante copiarSolicitudCaja r172 antes de normalizar/índices/await, y endurece la sesión externa. Después de verificar cuenta, ciclo, cadena/recibo, versión, traspasos, fecha y capturar auditoría, llama serializarEscrituraFuente antes del aplicador. La ruta HTTP conserva validación previa existente y delega a patrimonio; el camino interno usa la misma coordinación. El aplicador privado de patrimonio recibe datos copiados y la misma sesión.

`cicloCuentaPersonal.service.js` copia usuario/cuenta/tipo/clave/cuerpo antes de validar/índices. Conserva lecturas/verificación de conciliación, replay y saldo cero; después de capturar auditoría toma el control antes de actualizar activa/requiereReconciliacion. INSERT de evidencia y cursor local permanecen en la misma transacción snapshot/majority/primary. Replay no incrementa control. No se añade otro escritor de ledger ni se reescribe fuente original.

Ambos reutilizan el guardia estricto r181: identidad canónica y transacción activa, propietario/encabezado financiero coherentes; incrementa únicamente revisionCompatibilidad del cursor mutable. Conserva secuencia/hash financieros. Es metadata de coordinación, no autorización ni saldo ni ancla independiente. El orden de estos caminos es control compartido antes de escritores de cuenta; hay lecturas previas en el snapshot. Comprobar conflictos y retries reales en Mongo sigue siendo obligatorio.

Fixture anterior de verificacionTraspasosCuenta ahora devuelve un cursor completo del control compartido; no se relajó el guardia. Los helpers autorizados de conciliación y ciclo de cuenta incluyen cursor en todas las fotos, por lo que fallos/replays/aislamiento existentes ahora también exigen conservarlo. Assertions FP_CONCILIACION_CONTROL_COMPARTIDO y FP_CICLO_CUENTA_CONTROL_COMPARTIDO verifican incremento único y encabezado conservado. Helpers preparados, **no ejecutados aquí contra Mongo**.

## Evidencia local

Diecisiete pruebas nuevas en `cuentasControlCompartido.test.js` ejecutan los servicios/guardia reales con modelos/sesiones simulados: orden de escritores y encabezado no vacío, replays, clave cambiada, rollback por control/aplicador/evento/cursor, retry y auditoría memoizada, captura de Date/ObjectId/cuerpo durante índices, sesión externa inválida, abort del padre sin abrir/cerrar sesión ajena, auditoría fallida, retiro/restauración y replay, restauración fallida recuperable, propietario ajeno/versión vieja/saldo no cero, rechazo de accesores sin ejecutarlos y uso del mismo control entre conciliación y ciclo. Snapshot/rollback/retry son simulaciones de persistencia; no prueban MVCC, privilegios, replica set ni concurrencia real.

Grupo dirigido de cuatro archivos:45/45 aprobadas,0 fallos/omisiones/cancelaciones,759.608233ms. Suite `node --test test/finanzas-personales/*.test.js`:1982 casos,1973 aprobados,9 omitidos,0 fallos/cancelaciones,23043.36421ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3858.353988ms. Sintaxis de helpers y git diff --check correctos. Omisiones no equivalen a aceptación. Tiempos locales no acreditan rendimiento ni escala.

Helpers autorizados conservan ensayos previos de carreras/replays/aislamiento/Outbox/corrupción/índices y fallo de padre. Ninguno se ejecutó contra datos reales. No se ejecutaron migraciones, eliminación de usuarios, restauraciones destructivas ni concesión de permisos.

## Inventario y trabajo independiente siguiente

| Camino | Evidencia y pendiente |
| --- | --- |
| Registro ordinario de caja | Control incorporado r181; Mongo real pendiente. |
| Préstamo nuevo y nuevo cobro | Control incorporado r182; Mongo real pendiente. |
| Conciliación pública/interna por patrimonio | Control incorporado r183 antes del aplicador privado; ensayo real pendiente. |
| Retiro/restauración de cuenta | Control incorporado r183; replay sin escritor, saldo cero conservado; carrera real pendiente. |
| Apertura recuperable de cuenta/saldo inicial | Inspección r183 de creacionCuentaRecuperablePersonal: crea cuenta/Outbox/recibo sin llamada observada al control compartido; incorporar y validar antes de declarar cobertura global. |
| Creación/ciclo de metas | Cursor propio separado; falta coordinación y orden con control global para reservas futuras. |
| Compensaciones, cuotas, compromisos y traspasos | Llamadas observadas en inventarios previos; completar revisión de todos los caminos y evidencia real. |
| Modelos directos, versiones antiguas, otros servicios y sesiones externas | No cubiertos automáticamente; compatibilidad e inventario de escritores pendientes. |

1. Al retomar leer este informe/matriz/instrucciones, HEAD/base/389/407/CI exacta y comprobar lease; nunca asumir 649cc ni el SHA de un chat. Incorporar apertura de cuenta/saldo inicial al control; después coordinar cursor de metas y completar inventario de escritores/orden de bloqueos.
2. Ejecutar helpers autorizados r170–183 con roles/índices/aliases, carreras de caja/compensación/conciliación/ciclo/préstamos/apertura, retries y rollback reales. Un llamador de sesión externa debe abortar si falla el hijo; no se certifica que atrape el error y confirme después.
3. Diseñar/implementar aporte/reserva/liberación financieros de meta con cuenta propia/consentimiento/importes exactos/eventos/recibos/idempotencia/transacción, descontar una vez de Disponible Hoy y conservar patrimonio. La simulación r180 y acumulados declarados no son reservas reales.

## Bloqueos de liberación y límites

Actions REST exacto del padre sin filtro de evento: total_count0,workflow_runs[]. Workflow individual finanzas-personales-v81.yml consultado en r183: active; tres workflows activos comprobados r182. Estar activo no equivale a CI del SHA. Causa de ausencia de runs sin acreditar; no hay dispatch nuevo expuesto ni run fallido exacto que reintentar. No cambiar gates/base/estado para simular preparación. Exigir tres workflows/13jobs y evidencias Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones conforme al gate vigente.

Mongo mantiene bloqueo documentado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json: auth/loopback termina exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no certifican Node20/Render.

#407 permanece abierto: custodia/anclas/auditoría independientes reales, roles DB que impidan UPDATE/DELETE de historial/fuentes, índices/validadores y credenciales administrativas separadas, migración histórica auditable, backup independiente/retención/protección de acceso/restore aislado con RPO-RTO, compatibilidad operativa, seguridad/concurrencia/carga, interfaz/dispositivos reales e informe final siguen pendientes. No se inventa evidencia externa ni garantías de recuperación/seguridad/escala.

La copia acotada (1MiB/10000 nodos/profundidad20/tipos admitidos) puede rechazar llamadores históricos no canónicos; inventariar compatibilidad, sin migrar/borrar automáticamente. No cambian esquema/índices/hash/unidades monetarias. El control por usuario no sustituye permisos DB ni protege frente a escritores antiguos que no lo usan.

Aceptación global pendiente. Tarea activa con trabajo independiente. Solo GitHub personal; sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Publicado en GitHub no equivale a producción desplegada/verificada. SHA/árbol de publicación quedan en checkpoint descendiente.

## Publicación verificable r183

3 de diciembre de 2026, 14:49:54 America/Bogota: código/pruebas/documentación publicados en `f5ffcc333946b394e5117bcd88d7394562c5be70`, padre `3779d497e9eca0d023e4cbc358aa6757b7d26135`, árbol `860e4e31ffa05ec14f8ebca03de4c378c6f41183` idéntico a git write-tree local. Actualización fast-forward de integración con expected_sha/force:false confirmada; ocho archivos exclusivamente personales, base sin cambios. Actions REST sin filtro de evento del SHA de código devolvió `{"total_count":0,"workflow_runs":[]}`: CI remota no aprobada. Workflow activo no acredita ejecución.

El checkpoint descendiente conserva esta evidencia; obtener su SHA desde HEAD del PR #389/footer r183 al retomar. Fuente de continuidad: este informe y matriz versionados. Quedan apertura/saldo inicial y cursor de metas/inventario de escritores como trabajo independiente; CI/Mongo autorizado y #407/custodia/roles/backup-restore/compatibilidad/interfaz/seguridad siguen pendientes. No merge final ni Render.
