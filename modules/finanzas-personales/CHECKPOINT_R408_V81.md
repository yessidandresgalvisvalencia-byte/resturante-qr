# Checkpoint r408 — guard de coordinación sobre contexto personal
Fecha: 28 de diciembre de 2026, Colombia. Padre remoto verificado: `416fb91e500291ad9a57c5652d65a08d1216df13`. PR #389 abierto, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. El SHA de este lote queda identificado por el commit que contiene este archivo y el pie r408 del PR. No se usa el HEAD local para publicar.

## Estado comprobado antes del cambio
Se leyeron #389, issue #407, checkpoint r407, coordinador, auditor de índices y gastoInteligentePersonal.service.js del padre remoto. Las dos dependencias locales del nuevo componente coinciden con los blobs remotos: coordinador 5a66e19932fee1bbd537dc2b9d66294d46246dcc; auditor 1d75d47873656e5cfb8b8a042d4a4d88804acbe2.
CI padre: Seguridad push 52420214696 y PR 52420224174, Gate 52420224163 y V81 PR 52420224165 success. V81 push 52420214631 failure: mongo-privileges job 162153965406, navegador 28 pass/0 fail/5 cancelled por presupuesto global 120000 ms. Mongo 117/117, 8/8 y preflight 15/15 pass, marcador FP_CIERRE_SESION_V39_MONGO presente. No se atribuye causa raíz corregida ni se afirma CI íntegramente verde; no se reintenta ni altera presupuesto, autenticación o casos.

## Implementación y aceptación de componente
Nuevo bloqueoSesionPersonal.service.js, interno y sin ruta ni persistencia predeterminada:
- Acepta exclusivamente colección fin_contexto_conversacional_personal y dependencias driver explícitas. Esta proyección ya pertenece al catálogo de respaldo V39; no se crea colección ni cambia formato.
- Dueño hex24 normalizado y sesión cs_UUIDv4 estrictos; transacción activa obligatoria antes de IO. Son argumentos internos del coordinador autenticado, nunca autorización basada en cuerpo HTTP.
- Verifica índice único completo usuarioId; rechaza sparse, parcial, TTL, collation ajena y clave compuesta. No repara índices.
- Lee sólo revisionSesiones en la misma sesión Mongo y limita la lectura a 5000 ms. Usa BSON ObjectId para dueño.
- CAS del contador no monetario entero seguro; sólo upsert si la proyección no existe. Contexto previo sin contador recibe uno sin reemplazar campos.
- Exige escritura reconocida con modificación real o inserción nueva. Contador inválido/agotado y escritura sin efecto fallan cerrados. Errores driver se propagan sin reintentos internos para conservar códigos/etiquetas transientes.
- Uso y cierre del coordinador pueden compartir este guard por propietario: serialización conservadora de todas sus sesiones. No escribe aperturas, cierres, turnos, recibos, fuentes financieras ni saldos.

Validación local: node --test sobre bloqueoSesionPersonal, coordinacionSesionPersonal, sesionConversacionalPersonal, cierreSesionConversacionalPersonal y compatibilidadRespaldoSesionesV39: **41 pass, 0 fail/cancelled/skipped**, 874.181982 ms. Incluye 10 pruebas nuevas: alta/incremento, contexto preservado, CAS, colección y argumentos inválidos, índice incompleto, contador corrupto/overflow, falta de mutación, errores sin retry e integración con coordinador.
Las pruebas nuevas usan driver simulado: acreditan contrato, filtros y delegación, **no prueban serialización, rollback ni durabilidad en Mongo real**. Las pruebas V39 existentes no equivalen a ensayo nuevo del contador. No contar el flujo completo de sesiones como bloque funcional end-to-end terminado.

## Plan recuperable y siguientes criterios
1. Adaptador de repositorio de sesiones con sesionMongo en cada find/INSERT; gestor transaccional snapshot/majority que confirme antes de retornar.
2. Ensayo Mongo autenticado sintético: ambas órdenes uso/cierre, procesos concurrentes, primera inserción de contexto concurrente, conflictos y reintentos acotados, rollback, respuesta perdida, propietario ajeno, contador preservado en backup/restauración aislada. Ante duplicado 11000 en primer upsert no hay éxito inventado; definir política probada, sin retry ciego.
3. Verificar actualización de contexto por otros caminos y sus permisos: ninguna sustitución/borrado puede eliminar el guard mientras se usa. No habilitar API ni cliente antes de esa evidencia.
4. Resolver causa del timeout del navegador conservando gates y casos. Revisar CI del SHA de este lote, no sólo el padre.
5. El pendiente antiguo de gasto inteligente no se rehace: el archivo actual ya valida input estricto antes de await, fecha/asesor verificables y horizonte futuro por día civil Bogotá. Esta lectura no sustituye evidencia de aceptación completa del asesor.

## Bloqueos de liberación y límites
Issue #407 permanece abierto. Continúan pendientes custodio independiente real, copias durables independientes con retención/acceso, restauración aislada y RPO/RTO medidos, privilegios e índices productivos, seguridad, exactitud, concurrencia, idempotencia, migración, recuperación y dispositivos/interfaz. Este guard no resuelve esos requisitos ni certifica recuperación de producción.
Publicar exclusivamente los dos archivos nuevos y este checkpoint mediante árbol/padre remoto y lease expected_sha, force:false. Sin merge a feature, sin Render, sin modificar main/Empresarial/Blushéa, sin datos reales, limpieza, migraciones, costos o servicios nuevos. Mantener plan aquí y evidencia CI exacta en el pie del PR para la próxima ejecución.
