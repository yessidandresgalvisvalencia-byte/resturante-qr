# Ciclo atómico interno de tarjeta — r193

Corte: 4 de diciembre de 2026, Colombia. Alcance exclusivamente personal; un bloque backend integrado, todavía sin aplicación pública ni interfaz de confirmación. No acredita el flujo final de usuario ni autorización de producción.

## Estado inicial y plan

PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales`. HEAD real revisado `f668550363ddc62c7ce052904c54a3438c184349`, árbol `f28455fa1eb9f9f1f102d1807166bb1de1e4c116`; base `652126a03f19fbec3c529cad1e84bff11cd3699e`. Comparación local de integración sin conflictos. #407 es issue abierto, cuatro comentarios revisados: no aportan cierre de los requisitos reales de persistencia/custodia. Actions del padre devuelve cero ejecuciones sin filtro de evento; causa no demostrada. No se presupone vigente el antiguo 649ccda.

Plan ejecutado: coordinador interno ANULACION/RESTAURACION para COMPRA/PAGO, enlace criptográfico de intención/ejecución, recibo recuperable y GET de estado/confirmación; pruebas de éxito/fallo, helper para control Mongo autorizado y documentación. La revisión de fechas/condiciones estrictas de compra ya figura en antecedentes; no se repite.

## Criterios y resultado implementado

- Propietario, referencia original, tipo, clave estable, confirmación explícita, motivo y versión de contexto estrictos. Restaurar exige hash de la anulación vigente. Contexto liga recibo original, deuda/cuenta y cursor completos; versión obsoleta y estados incompatibles se rechazan.
- Una transacción propia snapshot/majority aplica CAS de deuda/cupo/caja, cursor, evento y Outbox. Compra no crea caja; pago respeta cupo efectivo y marca cuenta para reconciliación. Originales de transacción y recibo permanecen intactos; no se crea otro pago. Deltas monetarios determinísticos enteros y límites comprobados.
- Eventos V8/V9 incorporan conjuntamente solicitudTarjetaHuella y ejecucionTarjetaHuella. Estado, registrador, esquema y reserva de capacidad reconstruyen/verifican el mismo hash. Ausencia de ambos conserva vectores anteriores; una pareja incompleta se rechaza. Eventos antiguos sin prueba completa no se adoptan ni reparan automáticamente.
- Recibo histórico verifica cadena, solicitud y ejecución enlazada al Outbox, incluidos snapshots antes/después y deltas. Reintento idéntico recupera el mismo recibo sin reaplicar efectos, incluso después de restaurar o de otros cambios de saldo. Clave reutilizada con otro contenido se rechaza. Respuesta perdida o fallo al cerrar sesión se recupera por consulta/reintento.
- GET propio de ciclo y confirmación usa JWT, sin filtros arbitrarios, con errores privados redactados. Estado devuelve ultimaSolicitudId para recuperar el último ciclo. Plan no aplicable conserva estado/referencia y omite cifras parciales; no afirma saldo bancario. No hay POST público de aplicación ni UI de confirmación en este lote.
- Se exigen índices únicos existentes de recibo/evento/cursor/Outbox; cualquier TTL de Outbox bloquea el coordinador. Sin aprovisionamiento, migración, poda ni eliminación. Lecturas raw acotadas y verificación posterior a INSERT detectan inconsistencias antes de confirmar.

## Evidencia local reproducible

Comandos desde raíz del repositorio, sin credenciales ni datos reales:

| Validación | Resultado |
| --- | --- |
| node --test test/finanzas-personales/cicloTarjetaPersonal.test.js test/finanzas-personales/contratoCompensacionTarjeta.test.js test/finanzas-personales/tarjetaPrevisualizacionAnulacion.test.js test/finanzas-personales/tarjetaRecuperable.test.js | 58/58, 0 omisiones; 2176.42181 ms |
| node --test test/finanzas-personales/*.test.js | 2114 aprobadas, 9 omitidas, 0 fallos/cancelaciones; 24289.922703 ms |
| npm run ci:personal | 349 aprobadas, 4 omitidas, 0 fallos/cancelaciones; 3243.710999 ms |
| node --check y git diff --check | aprobados |

Trece casos nuevos de coordinador y uno de contrato: compra/pago, restauración, cupo recortado, conservación de fuentes, replay tras ciclos posteriores, contexto/owner/hash/clave inválidos, rollback de ocho etapas, callback transaccional repetido, corrupción tras INSERT, respuesta perdida, auditoría alterada, índices/TTL, fondos insuficientes, ancla futura y GET/no POST. Simulador transaccional no sustituye Mongo real.

Helper tarjetaControlAutorizado añade marcador FP_CICLO_TARJETA_ATOMICO: carrera de dos actores con misma clave, replay/consulta, restauración y fallo Outbox con rollback. Preparado para fixture sintético autorizado, NO ejecutado aquí. No se modifican workflows, gates ni conteos exigidos.

## Límites y bloqueos de entrega

Outbox tiene metadatos mutables de entrega; su contenido financiero se vincula por hash al evento, con detección de ausencia/alteración. Esto no constituye almacenamiento independiente ni impide a un administrador reescribir toda la base. Debe conservarse en respaldos; no se afirma imposibilidad de pérdida. No se provisionaron índices/roles ni se leyó producción.

Mongo autorizado sigue pendiente: evidencia r172 en evidencias/MONGO_ARRANQUE_LOCAL_R172.json registra arranque local rechazado con Operation not permitted; no se repite ni elude. Faltan concurrencia/rollback reales, permisos insert-only sin UPDATE/DELETE del historial, índices/validadores y separación de credenciales comprobados. #407/custodio/anclas y auditoría independientes, copias independientes/retención/accesos/restauración aislada con RPO/RTO, migración histórica, seguridad/carga/UI/dispositivos y compatibilidad operativa Node20/Render requieren evidencia real. Cero ejecuciones Actions no equivale a CI verde.

## Siguiente paso recuperable

Construir intención confirmada en UI con diario estable, clave/cuerpo y recibo recuperables, doble clic y cambio de sesión; admitir POST público solo junto con ese flujo y sus controles/pruebas. Completar cierre/adopción de solicitudes no aplicadas u obsoletas sin borrar originales. Añadir historial completo de claves de ciclo y archivo portable sin pérdida (ultimaSolicitudId recupera únicamente la última). Ejecutar fixture Mongo en entorno autorizado y obtener CI del SHA exacto. Mantener gates; no fusionar a feature ni desplegar hasta cerrar todos los criterios.

GitHub y producción son estados distintos: este lote no modifica main, Empresarial, Blushéa, Render, datos reales ni costos. La tarea permanece activa; la continuidad depende de próximas ejecuciones y disponibilidad externa.

## Publicación y checkpoint

Código publicado `1b9bf37742bfbc97e0646c44c34b3597cd1465db`, árbol `f5150a6ea74dad36639ec4ebf29efea71e4c2e7c`, hijo del HEAD revisado; 15 archivos exclusivamente personales, árbol remoto idéntico al índice validado. Actualización con expected_sha y force:false, sin reescribir historia. Consulta Actions REST sin filtro de evento a las 01:08:59 Colombia del 4 de diciembre: total_count=0, workflow_runs=[] para ese SHA; no se declara CI verde ni se altera un gate. GitHub informa mergeable:false aunque la comparación local inicial no encontró conflictos: no autoriza integración; revalidar ambas ramas antes de ella.

Este documento actualizado se publica como commit documental hijo del código anterior; su SHA definitivo se obtiene del HEAD del PR #389 y del historial Git (evita una autorreferencia imposible). Siguiente ejecución: verificar ese HEAD, CI y #407, continuar UI/diario de ciclo e integración segura. Producción sigue sin cambios.
