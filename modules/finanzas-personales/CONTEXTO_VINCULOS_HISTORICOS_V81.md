# Contexto e integridad de vínculos históricos V81 — r255

11 de diciembre de 2026 (Colombia). Solo Finanzas Personales, PR389 abierto/no fusionado, `integration/fp-hormiga-clasificacion-credito-v81` hacia `feature/finanzas-personales`. Entrada `b52053f329d6cdc14247f5b6799308cd2e1c2d3f`, árbol `5f9238ad7eedb2428f0f173e28da285ffb3a994c`, CI48828924615 success; base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. Instrucciones, README, continuidad, matriz y #407/cuerpo/cuatro comentarios revisados; sin AGENTS.md local ni evidencia independiente nueva. gastoInteligentePersonal.service.js conserva horizonte futuro/compra estricta ya resueltos; no repetir r254.

## Hallazgo y bloque

Los vínculos guardaban evidencia, fecha y HMAC idempotente, pero no contexto mínimo ni hash de integridad que ligara esos campos. Diagnóstico leía solo IDs y el JOIN de conciliación descartaba el vínculo antes de comprobarlo. Un bloque completa protección de nuevos vínculos, validación antes de usarlos y consulta propia por recibo; no mueve caja ni modifica fuentes históricas.

## Plan y aceptación

1. Capturar contexto HTTP desde primitivas de socket/UA fijadas antes de await, dominio `FP_VINCULO_HISTORICO_V81_CTX_MIN_V1` separado de otros usos. HMAC por dueño/día/dominio, sin IP/UA crudos. Clave contextual separada de JWT/datos/idempotencia. Llamada interna declara ausencia de red/dispositivo.
2. Nuevo vínculo INSERT con `versionAuditoria=1`, contexto privado y `hashActual` SHA256 de dominio, dueño, movimiento, cuenta, evidencia, fecha de confirmación, HMAC idempotente y compromiso contextual. Misma transacción snapshot/majority/primary. Captura memoizada entre retries; contexto no aceptado en datos financieros.
3. Replay valida prueba almacenada, conserva fecha/contexto/hash y no requiere nueva clave contextual. Clave distinta/destino/evidencia diferentes no duplican ni modifican la confirmación. Comprobar índices únicos completos sin partial/sparse/collation. Fallo de inserción revierte sin cambiar fuente/cuenta.
4. Diagnóstico y conciliación deben validar prueba completa antes de utilizar un vínculo. Tras el JOIN, leer y cotejar evidencia de cada movimiento en el mismo snapshot, sin que la proyección elimine el contexto antes de validarlo. Nuevas consultas mantienen límites y15s por consulta; no usar resultados parciales ni duplicados.
5. GET propio por movimiento recupera confirmación histórica sin POST ni claves de contexto/idempotencia. JWT/entitlement, limitador seleccionado V81 y no-store incluso antes de auth. Rechazar filtros/cuerpo/duplicados y dueño ajeno. Cuenta retirada no oculta el recibo histórico, pero no certifica disponibilidad/saldo actual.
6. Mantener legados sin reescritura ni contexto retrospectivo. Copia/recuperación conserva BSON completo y distingue protegidos/legados. Normales/fallos, concurrencia, aislamiento, privacidad, rollback, manipulación, lectura sin claves y CI del SHA exacto antes de declarar verificado.

## Contrato

POST existente `/v81/vinculos-historicos/confirmar` mantiene `confirmado`, `yaExistia`, `modificaSaldo=false`. Para vínculo nuevo protegido añade recibo público con referencias propias/evidencia/fecha, hash de referencia y resumen contextual. No expone contexto privado, token de red, rastroId, claveId ni HMAC idempotente. El hash público sirve como referencia estable; el cliente no reconstruye su cálculo sin los campos privados. No es certificación externa.

GET nuevo `/v81/vinculos-historicos/recibos/:movimientoId`: consulta snapshot del vínculo propio, máximo2 registros y5s por consulta. Cero =>404 sin afirmar rechazo de una solicitud incierta; más de uno o prueba inválida =>409. Consulta histórica independiente de elegibilidad actual del movimiento/cuenta. No crea vínculo ni actualiza fuentes. La recuperación por pantalla de este recibo específico aún requiere integración y aceptación de interfaz; no se afirma completada en este bloque de backend/API.

`versionAuditoria`, `auditoriaContexto`, `hashActual` son opcionales/inmutables y sin defaults en el modelo. Ausencia de los tres conserva legado y se presenta LEGADO_SIN_CONTEXTO; prueba parcial/versión desconocida/dominio o dueño ajeno/hash incorrecto bloquean. Se añade dominio a la infraestructura existente; no hay nuevas colecciones/índices/roles/servicios ni migraciones. GET no necesita PERSONAL_IDEMPOTENCY_SECRET; POST conserva su contrato previo de HMAC y compatibilidad de UUID mayúsculas/minúsculas.

## Validación y conservación

15 pruebas unitarias nuevas/48 dirigidas aprobadas. Vector independiente Python JSON/SHA256: compromiso contextual `6b10dff7d70f16af878db66842c6731d8052c271b9cd404e57227485c76b8c16`, hash de vínculo `5d4618b955f4df7aacb07d112bdfdfe292516dfd0ed56c004132e0c456d3544c`, datos sintéticos del test. Validan campos ligados, privacidad, legado, formato parcial/futuro, inmutabilidad opcional, handler/snapshot/GET y dueño. Módulo2642:2633 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. Syntax/diff-check aprobados; --enforce exit1 conservado. Sin Mongo local.

Ensayo autorizado CI sobre la muestra de4 vínculos:1 HTTP con carrera,2 internos protegidos y1 legado sin reescribir;3 cuentas/4 fuentes intactas. Verificar ausencia de clave503, campos forjados400, rollback500 sin registro, replay sin recaptura/rotación, GET sin ambas claves, aislamiento404 y manipulación bloqueando GET/replay/diagnóstico/conciliación. Retiro temporal de cuenta y alteración/restauración de BSON solo en fixture sintético administrado; nunca producción. Recuperación contrasta los4 BSON de vínculos,3 pruebas protegidas/1 legado, fuentes/cuentas originales y tres conciliaciones exactas sin modificar saldo. CI real pendiente del SHA publicado al redactar este plan.

Los contratos estáticos de consultas se actualizan para contar la nueva consulta acotada de evidencia:4 límites auxiliares y5 presupuestos temporales, manteniendo25000 filas/15000ms, el JOIN filtrado y todos los casos previos. Fixtures pasan DTO sin usuarioId a la mutación estricta, manteniendo sus negativos de dueño/cuenta/evidencia. No se debilitan gates.

## Límites y siguiente paso

SHA no cifra datos. La evidencia del usuario y el contexto privado mantienen la protección de acceso/retención del almacenamiento existente; no se certifica cifrado en reposo con este cambio. No se identifica físicamente al dispositivo ni al cliente detrás del proxy. La huella del vínculo no es una cadena global ni un ancla externa: un adversario con control de DB puede recalcular o retirar todos los campos nuevos y aparentar legado. Sin catálogo/ancla independiente no se detecta esa reescritura completa; no afirmar inmutabilidad absoluta ni recuperación garantizada.

Verificar compatibilidad de lectores/despliegue/rollback antes de producción; versiones antiguas pueden omitir contexto nuevo. No quitar campos ni regrabar historias para regresar de versión. #407/custodio/anclas/backup independiente completo/retención/accesos/llaves/RPO-RTO reales/roles e índices productivos/migración/compatibilidad/carga/auditoría independiente y dispositivos/manual siguen pendientes. Dos moderadas dev y gate de mutabilidad no resueltos. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos servicios/cambios de plan.

Siguiente: confirmar CI exacto y checkpoint; recuperación accesible por pantalla del recibo histórico propio con estado de sesión/diario/copia/GET sin reenvío, y matriz operativa de artefactos/binarios/diarios. Continuar inventario contextual restante y aceptación manual/dispositivos/rendimiento con evidencia causal. Tarea activa; GitHub publicado no equivale a Render desplegado/verificado.
