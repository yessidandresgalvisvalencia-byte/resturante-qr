# Tarjetas: control compartido y exactitud — V81, r186

## Corte, plan y alcance

3 de diciembre de 2026, Colombia. HEAD real `1acc32945eef443a33180cf643489e0c1ca04a3a`, árbol `4351bf1b613ae156b186877866beba8ea3db1488`, integración `integration/fp-hormiga-clasificacion-credito-v81`. Base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto/no fusionado; #407 es issue abierto/cuatro comentarios, no PR. Fetch confirma HEAD; merge-tree contra base sin conflictos. Revisados README, matriz, informe r185 e instrucciones del usuario; no AGENTS.md encontrado en módulo/checkout/ancestros consultados.

Un bloque de coordinación y exactitud: comprar/pagar de tarjeta se incorporan al control global por usuario, capturan entrada antes de await y rechazan aritmética/fechas/cuenta ambiguas. Compra declara impactoCaja:false; pago guarda cuentaId propia COP. **No completa aún la recuperación/idempotencia de las rutas de tarjeta ni habilita su liberación.** No se introducen reservas de metas ni se certifica cobertura universal de escritores.

## Criterios de aceptación de este bloque

1. Nueva compra/pago toma control global antes de lecturas/escritores de deuda/caja/original/Outbox. Misma transacción snapshot/majority/primary. Solo revisión mutable avanza; secuencia/hash financieros se conservan. Fallo o retry de callback revierte/confirma un conjunto, sin parcialidades.
2. Capturar usuario/deuda/importe/cuenta/textos/Date antes de abrir sesión. Importes positivos enteros seguros sin coerción; conceptos/categoría/cuenta acotados sin controles; fecha Date válida o ISO literal canónico Z, real y no futura. Rechazar accesores/campos ajenos sin ejecutarlos.
3. Tarjeta propia activa COP, saldo/cupoTotal/cupoDisponible enteros seguros no negativos; total positivo y disponible<=total. Compra requiere cupo y suma saldo mediante BigInt sin exceder MAX_SAFE_INTEGER. No se exige saldo+disponible=total: cargos/intereses pueden impedir esa identidad, no se inventan ni borran.
4. Compra crea original GASTO/CREDITO con impactoCaja:false y no cambia cuenta. Pago no excede deuda, identifica exactamente una cuenta por dueño/nombre/activa/COP, valida saldo seguro y fecha posterior a ancla existente. UPDATE por cuentaId/propietario/saldo exacto/intervalo seguro; original PAGO_DEUDA vincula cuentaId.
5. Pago resta deuda/caja mediante operaciones exactas; restaura cupo con BigInt y límite de total, incluso si la suma intermedia supera MAX. Error de cuenta/deuda/INSERT/Outbox/control conserva originales y todas las proyecciones mediante abort. No reescribir historial para corregirlo.
6. Rutas de tarjeta preservan identidad JWT, rechazan monto de texto y conservan fecha literal para validación real del servicio. Pruebas de normal/fallos/propiedad/rollback/retry y preparación de ensayo Mongo, con límites explícitos.

## Implementación e integración

`tarjetaCreditoPersonal.service.js` reutiliza copia estructurada r172 y serializarEscrituraFuente r181 al inicio del callback de cada intento. Valida deuda antes de mutarla, usa BigInt para sumas/restas monetarias y convierte a Number solo resultados enteros dentro del rango seguro. Mongoose persiste sus modelos vigentes; no se modifica esquema/índices/unidad monetaria.

Comprar ya decía en descripción que no reducía caja, pero omitía impactoCaja y el modelo lo predeterminaba true. Ahora explicita false. Pagar antes elegía por nombre y dejaba cuentaId null; ahora lee máximo2 candidatas activas COP, exige una, verifica ancla/saldo y actualiza por ID con CAS de saldo e intervalo de filtroSaldoSeguro. Se mantiene el límite del cupo restaurado al total; cálculo intermedio es BigInt. Campos de deuda distintos a los saldos/cupos vigentes no se alteran.

`routes.js` cambia exclusivamente tarjetaOperacion: montoMinor strict y fecha como texto canónico ISO Z, para impedir que Joi convierta texto monetario o normalice una fecha imposible antes del servicio. No cambia otras rutas/validadores. Compra exige concepto no vacío; pago conserva su concepto predeterminado. Llamadores anteriores con fechas Date en HTTP, texto monetario, nombres ambiguos o fechas anteriores al ancla necesitan revisión, no una reparación que borre datos. La API interna admite Date válida capturada.

## Evidencia local

Catorce pruebas en `tarjetaControlExactitud.test.js`: compra sin caja y orden de control, pago con ID/saldos exactos, rollback de control/deuda/cuenta/Tx/Outbox, retry con un efecto por callback confirmado, saldos/cupos no finitos/fraccionarios/negativos/inseguros y desborde, cupo/deuda insuficientes, cuenta duplicada/ajena/noCOP/saldo inválido, fechas anteriores/simultáneas a ancla o ancla corrupta, entrada/fecha imposible/futura previa a I/O, captura de ObjectId/Date/cuerpo durante sesión, propietario ajeno, suma de cupo intermedia superior a MAX, encabezado financiero conservado/accesores no ejecutados y validación/handler HTTP con JWT.

Modelos/persistencia/snapshot/retry son simulados; se ejecutan servicio/guardia/rutas reales. No demuestra MVCC, permisos DB, concurrencia real, entrega HTTP bajo fallos o recuperación tras respuesta perdida. Dos solicitudes independientes siguen siendo operaciones independientes: **no confundir retry de callback con idempotencia de la intención del usuario.**

Dirigidas:14/14 aprobadas,0 fallos/omisiones/cancelaciones,639.61998ms. Suite `node --test test/finanzas-personales/*.test.js`:2024 casos,2015 aprobados,9 omitidos,0 fallos/cancelaciones,23425.974392ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3732.433511ms. Sintaxis del helper y diff --check correctos. Omisiones siguen pendientes; tiempos locales no acreditan rendimiento/escala.

Helper `helpers/tarjetaControlAutorizado.js` preparado/exporta probarTarjetaControlAutorizado, **no ejecutado ni conectado todavía al fixture CI autorizado**. Requiere incorporar a ese fixture el modelo/colección DeudaPersonal y verificar privilegios existentes mediante administrador del entorno aislado, sin elevar los de producción. Usa dueños aleatorios y fuentes sintéticas; no conecta/provisiona/borra nada por su cuenta. FP_TARJETA_CONTROL_EXACTITUD verifica compra sin caja, pago vinculado, revisión1/2 con genesis, aislamiento/cupo/fecha rechazados y rollback conjunto por Outbox fallido. Falta carrera real y pruebas HTTP completas. No se ejecutó contra datos reales.

## Pendientes imprescindibles de tarjetas

- Crear contrato recuperable con confirmación explícita, clave estable por propietario/intención, recibo append-only con huella/antes-después/fuentes verificables, replay/GET sin nuevas escrituras, y relectura raw acotada postINSERT. Hoy estas dos rutas conservan su respuesta antigua transaccion y carecen de ese recibo. Repetir HTTP puede duplicar deuda/pago; no certificar liberación.
- Integrar auditoría de contexto e integridad del original de tarjeta; compensaciones de compra/pago deben coordinar también la proyección de deuda/cupo, no asumir que compensación genérica de caja la corrige automáticamente. Anulación/restauración y migración auditable de históricos de tarjeta siguen pendientes, sin alterar originales.
- Interfaz con diario recuperable/clave/confirmación, protección de respuesta perdida y aislamiento de sesión; aceptación de dispositivo/seguridad y compatibilidad de datos no canónicos antes de operar.

## Inventario y siguiente paso recuperable

| Camino | Estado observado |
| --- | --- |
| Caja/préstamo/cobro/conciliación/ciclo/apertura/metas | Control incorporado r181–185; ensayos Mongo reales pendientes. |
| tarjetaCreditoPersonal comprar/pagar | Control/exactitud/cuenta y fechas r186; idempotencia/recibo/auditoría/ciclo de deuda/UI pendientes. |
| aprobacionConversacional y llamadores | Altas de cuenta/cambios de saldo observados r185; revisar coordinación completa del llamador y orden antes de cobertura universal. |
| Modelos directos/versiones antiguas/otras sesiones | No cubiertos automáticamente; inventario/compatibilidad pendientes. |

1. Retomar informe/matriz/instrucciones y HEAD/base/389/407/CI exacta; lease sin concurrencia. Priorizar recibos/idempotencia/ciclo/auditoría de tarjetas y coordinación del llamador de aprobacionConversacional. No habilitar reservas antes de revisar todos los escritores.
2. Integrar/ejecutar helper autorizado con roles/índices/carreras/retry/rollback/aislamiento reales, conservar anclas/fuentes. Upsert de control concurrente puede dar duplicate key: no presumir retry automático. Permisos del cursor mutable no sustituyen prohibición DB UPDATE/DELETE de historial.
3. Completar aporte/reserva/liberación real de metas con cuenta propia/consentimiento/importes exactos/eventos/recibos/idempotencia/transacción y descuento único en Disponible Hoy sin reducir patrimonio. Acumulados declarados y simulación r180 no son reserva.

## Bloqueos y límites de liberación

Actions REST del padre exacto sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; workflows activos observados r182–183 no equivalen a CI del SHA. Sin dispatch nuevo expuesto ni run fallido exacto que reintentar; gates intactos. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones según gate vigente.

Mongo sigue bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No repetir idéntico ni eludir permisos; requiere entorno autorizado o diagnóstico del operador. Node24/Mongoose9/driver7 locales no acreditan Node20/Render.

#407 abierto: custodia/anclas/auditoría independientes reales, roles DB/índices/validadores/credenciales separados, migración histórica auditable, backups independientes/retención/accesos/restore aislado/RPO-RTO, seguridad/concurrencia/carga, UI/dispositivos, compatibilidad operativa e informe final pendientes. Sin certificaciones/garantías externas inventadas. Control global no protege frente a versiones antiguas que no lo usan ni sustituye autorización/recuperación.

Aceptación global pendiente; tarea activa con trabajo independiente. Solo GitHub personal; sin merge a feature/main, Render parcial, Empresarial/Blushéa, usuarios reales, operaciones destructivas ni costos nuevos. SHA/árbol/CI de publicación quedan en checkpoint descendiente. GitHub publicado no equivale a producción desplegada/verificada.

## Publicación verificable r186

3 de diciembre de 2026, 17:55:29 America/Bogota: código/pruebas/documentación publicados en `f70ba890fc9af994e360bf0cb0125fe5a33893ea`, padre `1acc32945eef443a33180cf643489e0c1ca04a3a`, árbol `7a5c36ac2305bac82a8810c5f8b8afcdb05ea33f` idéntico a git write-tree local. Ref de integración fast-forward con expected_sha/force:false confirmada, seis archivos exclusivamente personales; base sin cambios. Actions REST del SHA de código exacto sin filtro de evento: `{"total_count":0,"workflow_runs":[]}`; no CI remota aprobada.

Checkpoint descendiente conserva evidencia/plan/criterios/límites; recuperar su SHA desde HEAD del PR #389/footer r186, sin depender de scratch/chat. Próximo bloque independiente: confirmación/clave/recibo/GET/idempotencia/auditoría/ciclo de tarjeta y coordinación del llamador de aprobación. Helper Mongo de tarjeta requiere incorporación explícita al fixture autorizado antes de ejecutarlo. CI/Mongo/#407/custodia/roles/backup-restore/compatibilidad/UI pendientes. Sin merge final ni Render.
