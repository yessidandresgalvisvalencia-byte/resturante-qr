# Checkpoint r409 — repositorio de sesiones ligado a transacción
28 de diciembre de 2026, Colombia. Padre remoto verificado: `5bf0383752df9c90fa0d5fa3437eb4b7f118a2b0`. PR #389 abierto hacia `feature/finanzas-personales` en `1bc33d8518ef7f3d319f98126cbc87540a47fba4`; sólo integración `integration/fp-hormiga-clasificacion-credito-v81`. El commit que contiene este archivo y el pie r409 del PR identifican el SHA publicado. No publicar desde el índice/HEAD local heredado.

## Revisión y evidencia de entrada
Releídos #389, issue #407 y CHECKPOINT_R408_V81.md antes de actuar. #407 sigue abierto, sin actualización externa desde 2026-10-21T00:54:19Z.
CI exacta del padre ahora **verde**: V81 push 52427523721 y PR 52427531777 (8 jobs cada uno), Seguridad push 52427523739 y PR 52427531815 (4 cada uno), Gate 52427531767 (1). Los 25 jobs success. Esto no borra el timeout del padre anterior 416fb91 ni demuestra que su causa esté corregida.
Revisados contextoPersonal.service y conversacionPersonal.service remotos: el primero actualiza campos de contexto mediante $set sin reemplazar el documento; el segundo lee ultimaCompraPlanificada. No se habilita aún el guard en esos consumidores. Falta inventario completo y política de permisos productivos para impedir eliminación/sustitución de la proyección durante coordinación.
El pendiente antiguo de gasto inteligente fue revisado en r408; 148 regresiones de compra/fechas pasaron entonces. No repetir cambios ya implementados para aparentar avance.

## Cambios del lote
1. Nuevo repositorioSesionTransaccionalPersonal.service.js: colección de sesiones explícita, transacción activa obligatoria, conversión de propietario a BSON ObjectId y sesionMongo en CADA findOne/insertOne. Expone sólo autorizar/cerrar; no habilita rutas, emisión, cliente ni persistencia global. Rechaza escritura no reconocida.
2. El servicio base acepta modo interno transaccional para conservar identidad/código/etiquetas de errores driver. No busca un supuesto ganador dentro de una transacción abortada por duplicate/write conflict. El gestor exterior debe abortar o retentar según evidencia. Modo predeterminado conserva recuperación y errores controlados existentes; un índice incompleto sigue siendo 503.
3. Nuevo ensayo coordinacionSesionMongoAutorizado.js invocado obligatoriamente desde preflight existente, sin cambiar workflow, gates, budgets, autenticación o casos protegidos. Usa únicamente base sintética exacta ya validada vacía, replica set local autenticado y credencial de aplicación separada. Rol con find/insert/listIndexes para sesiones; contexto permite find/insert/update/listIndexes. Prueba denegación real UPDATE/DELETE de sesiones, BSON de aperturas intacto y contexto conservado.
4. Preflight archivado incluye un contexto sintético con revisionSesiones=8; captura V39 mantiene 69 colecciones, pasa de 6 a 7 documentos (4 activos + apertura/cierre + contexto). Compara BSON de contexto en fuente y destino aislado, conservando sesiones sólo en cuarentena. No añade colección ni cambia compatibilidad/formato de respaldo.

## Criterios de aceptación y pruebas
Local: 47/47 pass, 0 fail/cancelled/skipped, 712.796479 ms. Comando node --test para repositorioSesionTransaccionalPersonal, sesionConversacionalPersonal, cierreSesionConversacionalPersonal, coordinacionSesionPersonal, bloqueoSesionPersonal y compatibilidadRespaldoSesionesV39. Seis casos nuevos cubren sesión en todas las lecturas/INSERT, original intacto, transacción/colección inválidas, errores driver sin releer ni retry interno, escritura no reconocida, autenticación/confirmación y fallo controlado de índice. Sintaxis del helper y preflight y diff-check correctos.
**No hay mongod ni docker local:** no se presenta el ensayo nuevo como aprobado antes de CI. Registrar resultados del SHA exacto, jobs y marcadores reales en el pie r409; si falla, corregir antes de afirmar el bloque verificado.

Ensayo Mongo exige:
- Uso antes de cierre y cierre antes de uso; uso posterior 409 sin dejar incremento del guard.
- Rollback real de acción y de evento de cierre ya insertado; BSON de contexto vuelve al anterior.
- Carrera real uso/cierre con un solo cierre; acción sólo puede precederlo o fallar 409. Reintento de cierre conserva recibo.
- Otro dueño 404 y sin proyección residual tras abortar.
- Primera coordinación concurrente sin contexto: una sola proyección; cada éxito contado. Duplicado 11000 puede propagarse como fallo seguro, nunca éxito inventado.
- Monitoreo de comandos de datos exige lsid y autocommit:false en todos; rol niega update/delete de sesiones; originales literales.
- Marcadores esperados FP_COORDINACION_SESION_MONGO_R409 y FP_GUARD_CONTEXTO_RESPALDO_V39. Las propiedades del JSON son resultados de assertions; no certifican producción/custodia.
El gestor withTransaction snapshot/majority del ensayo es del driver instalado y sólo prueba el montaje interno. No se introduce aún gestor productivo ni política nueva de reintentos; callbacks deben limitarse a efectos Mongo en la misma sesión, sin HTTP/emails externos.

## Siguiente paso recuperable y bloqueos
Primero confirmar CI de este SHA y los dos marcadores; conservar cualquier fallo sin reintentos ciegos. Si pasa: gestor productivo con presupuesto y propagación segura de errores, inventario/roles del contexto, integración de operaciones reales de captura/turnos/recibos en la misma transacción, ensayo multiproceso y recuperación explícita de sesión. El ensayo concurrente actual usa dos sesiones y un cliente, no acredita procesos separados, ruta HTTP, móviles ni interfaz. No declarar el flujo completo end-to-end terminado.
#407 sigue bloqueando liberación: custodio independiente real, backup durable/retención/acceso, restauración aislada con RPO/RTO medidos, permisos/índices productivos, seguridad/aislamiento, migración y aceptación de dispositivos. Sin evidencia externa no se cierra.
Sólo seis archivos personales del lote, árbol/padre remoto y expected_sha con force:false. Sin merge a feature, sin Render ni inspección productiva, sin main/Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas, costos o servicios nuevos.

## Verificación posterior del código publicado
Código exacto `c19d2cd4150cdd7a9c135a3cf60c9de129098f2e`: **cinco workflows y 25 jobs success**, consultados el 28-dic-2026 Colombia tras su terminación, sin reintentos solicitados ni cambios de gates.
- [V81 push 52435482090](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52435482090), 8 jobs.
- [V81 PR 52435489744](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52435489744), 8 jobs.
- [Seguridad push 52435482268](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52435482268), 4 jobs.
- [Seguridad PR 52435489694](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52435489694), 4 jobs.
- [Gate 52435489615](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52435489615), 1 job.

Jobs nativos revisados: 162205380960 original push, 162205403620 original PR, 162205381156 candidato push y 162205403475 candidato PR. Cada uno terminó 117/117 Mongo, 8/8 transporte/selector, 33/33 backend y 16/16 preflight, cero fallos/cancelados en esos grupos. Los cuatro contienen ambos marcadores nuevos. FP_COORDINACION_SESION_MONGO_R409 registró 60 comandos de datos con sesión explícita y dos primeras coordinaciones confirmadas. Assertions comprobaron rollback de acción y cierre, orden uso/cierre, replay sin duplicados, otro dueño 404, una proyección única, apertura BSON literal y rol real que niega UPDATE/DELETE de sesiones. FP_GUARD_CONTEXTO_RESPALDO_V39 confirmó BSON exacto de contador/contexto en fuente y destino aislado.

Resultado: componente interno de persistencia transaccional y ensayo sintético verificados; **no equivale a flujo HTTP/cliente terminado, coordinación multiproceso ni aceptación productiva**. No hubo correcciones de código tras esta publicación. El siguiente commit sólo incorpora este cierre documental y debe revisar su CI propia por separado; no se le atribuye automáticamente el CI del código anterior. #407 y todos los bloqueos de liberación señalados permanecen abiertos; no merge feature ni Render.
