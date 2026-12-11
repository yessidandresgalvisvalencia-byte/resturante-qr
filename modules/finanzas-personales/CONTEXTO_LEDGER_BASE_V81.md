# Contexto mínimo de ingresos, gastos y compensaciones base V81 — r253

Fecha: 11 de diciembre de 2026 (Colombia). Solo Finanzas Personales, rama `integration/fp-hormiga-clasificacion-credito-v81`, PR389 abierto/no fusionado a `feature/finanzas-personales`. Entrada `9ff2d6991d98b1efa22e3b19a5d2c8734a935301`, árbol `469dcb7913e67035fb5718eacbf101c92d8942d5`, CI48789237821 success. Base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. Revisados instrucciones, README, continuidad, matriz, #407/cuerpo/cuatro comentarios y CI: sin evidencia independiente nueva. gastoInteligentePersonal.service.js conserva horizonte futuro y compra estricta ya resueltos; archivo r252 no se repite.

## Hallazgo y bloque seleccionado

Restituciones y cierres V81 ya enlazaban contexto privado con su hash, pero los nuevos INGRESO/GASTO/CORRECCION/ANULACION del escritor base carecían de esa captura. El handler de movimientos tampoco transmitía una observación HTTP protegida. Se completa un bloque de cobertura contextual base, sin modificar C2, caja, modelos, índices ni roles. No convierte el ledger histórico de caja en inmutable ni cierra #407.

## Plan y criterios de aceptación

1. Dominio separado `FP_LEDGER_BASE_V81_CTX_MIN_V1`, mismo control de clave de32 bytes independiente de autenticación/datos. HTTP observa únicamente peer de socket y categorías no verificadas de User-Agent; HMAC separado por dueño/día/dominio. Sin IP, User-Agent crudos ni cabeceras forwarded conservadas.
2. Nuevos eventos de los cuatro tipos base capturan contexto antes del INSERT, memoizado entre retries de transacción y guardado atómicamente con evento/cabeza en snapshot/majority. Invocación interna declara INTERNO_SIN_RED; no inventa IP ni dispositivo. No acepta contexto/compromiso dentro de datos financieros del llamador.
3. Hash canónico agrega `['FP_LEDGER_BASE_V81_CTX_V1',compromisoSHA256]` únicamente cuando hay contexto/compromiso. Eventos históricos sin contexto mantienen exactamente sus hashes. Adaptador de DB valida dueño/dominio y exige evidencia privada, no su sustitución por compromiso público. Cadena mixta y C2 permanecen exactas.
4. Replay audita cadena y recupera contexto original, sin nueva captura/clave ni cambios de fechas/huella. Rotación no reescribe evidencia. Cuerpo modificado da409; datos forjados400; dependencia contextual no verificable503 sin detalles ni escrituras. Conflicto/resultado incierto conserva el contrato de mismo ID.
5. Handler fija identidad, datos y primitivas de red antes del primer await. Respuesta201 conserva campos previos y añade solo compromiso/resumen si existe contexto; nunca expone contexto privado, token, rastro, claveId o propietario. Sin contexto legado, el contrato previo se conserva.
6. Validar normales/fallos, cuatro tipos, cadena mixta/legados, minimización, aislamiento, concurrencia, rollback, adulteración y recuperación de copia en CI Mongo autorizado. No afirmar resultados hasta CI exacto publicado. Gates/cuotas/timeouts permanecen vigentes.

## Implementación e integración

La fábrica de contexto admite el dominio nuevo; cadenaEventosV81 selecciona el validador por tipo. persistenciaLedgerV81 conserva auditoría completa previa, replay, CAS/INSERT y transacción; ahora todos sus nuevos eventos conservan contexto de su dominio. Restitución/cierre mantienen sus etiquetas y contratos. No se generan eventos para reparar historias existentes. No hay migración ni cambio de esquema: `auditoriaContexto` ya era Mixed opcional/inmutable.

El handler de registro recibe la observación HTTP desde socket, nunca del cuerpo. La captura es diferida hasta una escritura nueva: una dependencia ausente no impide recuperar un idempotente confirmado.503 ahora se reconoce como dependencia no verificada; otros códigos desconocidos siguen500. La regresión HTTP conserva ambos casos y la no filtración de detalles.

Pruebas locales:13 nuevas unitarias,51 dirigidas aprobadas; módulo2612:2603 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. Syntax/diff-check aprobados; gate de mutabilidad `--enforce` conserva exit1. Nuevo ensayo CI HTTP/Mongo con JWT, legado explícito sin modificar, carrera un evento, ausencia/rotación de clave, aislamiento, gasto/corrección/anulación, saldo50 centavos, rollback y adulteración sintética detectada. La muestra de recuperación valida contexto privado de sus6 eventos base además de BSON/cadena/propietarios/saldos. Mongo no se ejecutó localmente; pruebas reales pendientes de CI del SHA publicado al redactar este plan.

## Límites y compatibilidad

No hay autenticación del dispositivo físico ni del cliente detrás del proxy: se observa el peer del socket. El token HMAC correlaciona dentro de un dueño/día/dominio; sigue siendo dato protegido, no anonimato garantizado. Lecturas históricas verifican compromiso sin necesitar la clave retirada, pero eso no demuestra autenticidad externa frente a quien puede reescribir toda la DB/cadena/cabeza. Requiere custodio/ancla independiente real.

Lectores previos no entienden la nueva extensión de hash de eventos base: verificar compatibilidad y procedimiento de reversión sin quitar contexto ni recalcular historia antes de habilitar producción. Los eventos antiguos no reciben auditoría retrospectiva inventada. Nuevas llamadas internas quedan explícitamente sin observación de red; la evidencia no identifica al humano ni certifica cobertura contextual de todos los demás libros de la aplicación.

Mantienen bloqueo de liberación #407, custodia/anclas reales, backup independiente completo/retención/accesos/llaves/RPO-RTO reales, roles/índices productivos, migración/compatibilidad/carga, aceptación manual/dispositivos y auditoría independiente. Dos moderadas dev y gate de mutabilidad pendientes; no se desactivan. No garantías absolutas, merge, Render, main, Empresarial, Blushéa, datos reales ni nuevos servicios/cambios de plan.

Siguiente paso: confirmar SHA/CI fuente, conservar informe trazable y checkpoint; después matriz explícita de compatibilidad/migración e inventario contextual de rutas internas restantes, aceptación visual/dispositivos y rendimiento con evidencia causal. Tarea activa; publicado GitHub no significa desplegado/verificado Render.

Revisión de compatibilidad del ensayo de concurrencia real: su mapeo manual anterior omitía auditoriaContexto y por eso no podía reconstruir hashes nuevos. Se conserva el mapeo independiente y TODAS las aserciones de cadena/tamper/concurrencia; únicamente se transporta el campo privado validado y se exige dominio/origen interno. No se excluye contexto para simular integridad ni se cambian gates/timeouts. Resultado de CI del SHA final se registra en el checkpoint.

CI inicial de fuente97680ff520ea480e9b026c0467d8342781761c32: concurrencia150020126871 falló al reconstruir hash con mapeo que omitía contexto; integración150020127465 recibió503 donde el fixture esperaba201 porque no preparaba clave contextual ni socket. Se corrigen ambos fixtures para el contrato nuevo, se añade rechazo503/sin INSERT con clave ausente, se mantienen aserciones financieras, manipulación, concurrencia y límites. No se añade fallback en producción ni se aprueban estos fallos como verdes.

El mismo CI inicial detectó en el nuevo ensayo HTTP autenticado que el rechazo401 previo al handler no conservaba no-store (job150020127453:110 aprobadas/2 fallos contando padre, sin canceladas). Es una brecha de ruta: se añade protección no-store antes de auth exclusivamente para /v81/movimientos y regresión real HTTP sin token/token malformado; se mantiene la aserción original, sin eludir autenticación ni tocar otras rutas.
