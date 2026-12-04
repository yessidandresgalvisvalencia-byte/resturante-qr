# Contrato encadenado y proyecciones de tarjeta — V81, r192

## Corte y alcance

3 de diciembre de 2026, Colombia. HEAD real de PR #389 `a8fa7be4fb67d816ffa7e33ffa577869bf4ea15a`, árbol `d781cf808fe4136b49f94677923c401ff0ac208c`, abierto/no fusionado. Integración `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios, no PR. Actions REST del HEAD sin filtro de evento: total_count0/workflow_runs[]. Fetch HTTPS de ambas ramas y merge-tree contra base sin conflictos. Revisados README proyecto/módulo, matriz/informe r191, instrucciones, contrato/modelo/registrador/capacidad/proyecciones y consumidores directos; no AGENTS.md encontrado en checkout/ancestros consultados.

Un bloque funcional de contrato/proyección: eventos V8/V9 encadenados para anulación/restauración de tarjeta con vínculo estable al recibo y deltas exactos de deuda, cupo efectivo y caja. Integrados en validación del modelo, estado compensado, registro de eventos, reserva de retorno, proyección de caja e historial. No implementa aún el coordinador financiero deuda/cupo/caja, ruta/intención/recibo de ciclo ni interfaz de aplicación. Las rutas genéricas siguen bloqueando tarjetas; la previsualización r191 mantiene anulacionHabilitada:false. No se cuenta una anulación financiera completa como terminada.

## Criterios implementados

1. Contrato FP_COMPENSACION_TARJETA_V1 con tipo COMPRA/PAGO, deudaId, solicitudId, reciboHash, cuentaId, cupoTotalMinor y deltas originales de deuda/cupo. Copia entradas sin invocar getters; objeto plano estricto, IDs/hashes/clave tipados, enteros seguros y cadenas monetarias canónicas. Compra exige original GASTO, cuenta null y cupo consumido exacto; pago exige PAGO_DEUDA/impactoCaja:true, cuenta identificada y cupo liberado entre0 y mínimo de importe/cupo total. No admite préstamo/cuota/pago-real dentro del contrato de tarjeta.
2. V8 anula con deltas inversos; V9 restaura los originales. Metadatos, deltaDeudaMinor y deltaCupoMinor quedan dentro del hash financiero junto a deltaCajaMinor. Compra siempre caja0; pago100 que liberó10 de cupo anula deuda+100/cupo−10/caja+100 y restaura deuda−100/cupo+10/caja−100. No restaura fotos absolutas de saldos ni usa IA para sumar.
3. Modelo admite versiones8/9 y exige contrato/deltas; validación semántica recompone payload y detecta deltas, versión o campos extra inconsistentes incluso con hash rehecho. Middleware append-only permanece; no sustituye permisos Mongo ni anclaje independiente.
4. Estado verifica identidad financiera, hash, versión y anulación exacta; todos los eventos de un movimiento conservan el mismo contrato de tarjeta. No mezcla V8/V9 con eventos legacy ni permite restaurar usando otro recibo/cuenta/cupo. Versiones1–7 conservan su payload/hash sin agregar campos.
5. Registrador conserva metadatos explícitos, verifica cadena/cursor e idempotencia y relee persistencia/capacidad. Anular reserva su retorno V9 completo con contrato y presupuesto de bytes; restaurar consume una reserva. El registrador es interno: **no aplicar tarjeta llamándolo solo**, pues no ajusta deuda/cupo/caja; falta su coordinador atómico.
6. Proyección valida que la fuente corresponda al tipo/identidad/efecto/cuenta de tarjeta. Compra anulada se excluye de estado vigente sin crear entrada ficticia de caja; restaurada se reincorpora. Pago conserva fuente original y añade deltas de caja en fecha de evento, sin reubicar el pago. Marca compensacionTarjeta:true para impedir ofrecer recuperación genérica como caja/cuota; el ciclo de tarjeta requiere su flujo propio.
7. Conversión desde recibo r187 verifica contenido/hash/semántica y conserva cupo efectivamente liberado, incluido tope. No consulta por sí sola Mongo ni acredita que las fuentes actuales sigan intactas: el futuro escritor debe verificar recibo/fuentes/cadena dentro de su snapshot y coordinar la unidad financiera.

## Integración y compatibilidad

contratoCompensacionTarjetaPersonal.service implementa normalizar/deltas/desdeRecibo/verificarFuente. eventoCompensatorio usa contrato opcional y validación documental V8/V9. EventoCompensatorioPersonal añade subesquema y validación; estadoCompensado, capacidadRetorno, registradorCompensacion, consultaCompensada e historialCompensado incorporan el nuevo contrato. No se modifican rutas, frontend, autenticación, índices, roles, dependencias ni gates.

Consumidores directos revisados: compensarMovimiento, compromisosCuotas, reversionCuotaCredito y reclasificarTrabajo. Construyen solicitudes explícitas sin pasar metadatos de tarjeta desde clientes; mantienen contratos anteriores. Prueba de servicio ejecuta intento de anulación genérica de COMPRA/PAGO aun con campo tarjeta y confirma rechazo/rollback completo del fixture. No habilitar una ruta parcial ni asignar tarjeta a una cuota por descripción.

Vectores históricos V1–V7 se obtuvieron ejecutando el constructor del objeto Git del padre a8fa7be con entradas fijas, sin modificarlo. Siete hashes esperados están congelados en contratoCompensacionTarjeta.test.js y el constructor actual produce los mismos bytes de hash, sin propiedades nuevas en eventos legacy. Esto acredita esos vectores y regresiones locales, no todos los históricos ni auditoría externa.

Compatibilidad operativa pendiente: ningún escritor debe emitir V8/V9 hasta desplegar conjuntamente consumidores compatibles y comprobar backups/restore/validadores/permisos en destino. Un binario anterior no entiende este contrato y puede fallar cerrado al leerlo. No se ejecuta migración ni se alteran eventos1–7. Provisión/validadores reales requieren revisión administrativa separada; no hay reparaciones automáticas.

## Evidencia

Quince pruebas nuevas contratoCompensacionTarjeta.test.js: deltas opuestos COMPRA/PAGO y cupo0/10/100; entradas/getters/arrays/campos inválidos; roundtrip Mongoose sin cambio de hash/obligatorios/append-only; datos falsos con hash rehecho; cuenta/recibo/cupo diferentes y mezcla legacy; gasto/caja de compra; caja de pago y fechas; historial sin recuperación genérica; fuente ajena/incompatible; reserva de retorno; siete vectores1–7; registrador/INSERT/relectura/idempotencia; rollback de vínculo distinto; conversión del recibo r187 con cupo saturado; y bloqueo efectivo del servicio genérico sin reverso parcial.

Dirigidas (contrato/capacidad/bytes de retorno/historial/reportes):46/46 aprobadas,0 fallos/omisiones/cancelaciones,16185.099232ms. Suite node --test test/finanzas-personales/*.test.js:2109 casos,2100 aprobados,9 omitidos,0 fallos/cancelaciones,25817.871181ms. npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3623.722407ms. Sintaxis y git diff --check correctos.

Las pruebas integran constructor/modelo/estado/registrador/capacidad/proyecciones con BSON y transacciones simuladas. Roundtrip de Mongoose no es persistencia Mongo real. Helper tarjetaControlAutorizado prepara esquema y proyección sintéticos V8 con una fuente/recibo Mongo del fixture y comprueba foto financiera intacta; marcador FP_TARJETA_CONTRATO_V8. No inserta esa compensación ni aplica efectos de tarjeta. Preparado, no ejecutado aquí con Mongo real.

Un fallo inicial del fixture al intentar recalcular hash con undefined se corrigió eliminando el campo ausente para probar la manipulación serializable. Validaciones no debilitadas. Omisiones no equivalen a aceptación ni los tiempos locales acreditan escala.

## Siguiente paso y límites

1. Implementar coordinador completo de anulación/restauración: confirmar intención con clave estable y versión observada, releer recibo/fuentes/cadena y estado vigente en snapshot, serializar con compras/pagos y escritores existentes, aplicar deltas contra saldos actuales con límites seguros y CAS, registrar V8/V9/outbox/recibo juntos. Repetición debe recuperar evidencia sin duplicar caja/cupo/deuda; concurrencia y fallo de cada escritura deben abortar toda la unidad. Reservar capacidad y verificar restauración antes de habilitar rutas.
2. Actualizar previsualización al ciclo vigente, GET de estado/recibos y UI con confirmación/recuperación/doble clic/sesión. Históricos sin recibo confiable requieren revisión, no inventar deuda/cuenta/cupo/fecha ni asociar por importe.
3. Retomar instrucciones/matriz/informe, HEAD/base/389/407/CI exacta y lease antes de modificar. Después archivo sin pérdida y cierre/adopción de solicitudes; inventario global de escritores sigue pendiente.

Estos contratos y proyecciones no prueban la aplicación financiera atómica ni implementan recuperación operativa completa. El hash vincula contenido, no impide reescritura coherente por credenciales privilegiadas. Verificación de fuente no acredita por sí sola el recibo Mongo ni su deuda actual. Se mantienen separados pruebas simuladas, fixture preparado y evidencia real.

CI exacta sigue sin runs (causa no diagnosticada; no desactivar gates ni atribuir causa sin evidencia). Mongo autorizado mantiene bloqueo r172 documentado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json: exit100/open:Operation not permitted antes de conexión; no repetir idéntico ni eludir permisos. Requiere entorno autorizado/diagnóstico del operador. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones. Node24/Mongoose9/driver7 locales no acreditan Node20/Render.

#407/custodio/anclas/auditoría independientes reales, backups durables completos/retención/acceso/restore aislado/RPO-RTO, roles sin UPDATE/DELETE de historial, índices/validadores/credenciales admin-app separados, históricos/migración, seguridad/concurrencia/carga, dispositivos380/1280/Safari y compatibilidad/informe final permanecen pendientes. No inventar certificación, superioridad absoluta ni recuperación garantizada.

Aceptación global pendiente, tarea activa con trabajo independiente. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, usuarios reales, borrados/restores destructivos ni costos nuevos. SHA/árbol/publicación quedan en checkpoint hijo.

## Publicación r192 — 3 de diciembre de 2026, 23:55 Colombia

Código `080033ea8d84d94fe953c93dfc3c1e54e2299da2`; padre `a8fa7be4fb67d816ffa7e33ffa577869bf4ea15a`; árbol `8e15d5ae94a5b5c57b6cadd5cd2e93e1ea6ee33f`. Doce archivos del lote coinciden por árbol Git local/remoto. Publicación en integration/fp-hormiga-clasificacion-credito-v81 con expected_sha del padre y force:false, confirmada. Base feature/finanzas-personales permanece `652126a03f19fbec3c529cad1e84bff11cd3699e`.

Actions REST del código exacto sin filtro de evento, consulta2026-12-04 04:55:24 UTC (3 dic23:55:24 Colombia): `{"total_count":0,"workflow_runs":[]}`. No equivale a CI verde ni causa diagnosticada. Se genera checkpoint hijo solo documental; verificar HEAD/CI exacta al retomar. Gates intactos, sin merge ni Render. Contrato/proyecciones publicados; aplicación financiera de tarjeta todavía no habilitada. Siguiente: coordinador transaccional deuda/cupo/caja con intención/recibo y pruebas de idempotencia/concurrencia/rollback antes de habilitar rutas.
