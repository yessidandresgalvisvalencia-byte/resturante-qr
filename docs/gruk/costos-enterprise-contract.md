# GRUK V2000 — Contrato empresarial de Costos

## Alcance de esta entrega

Contrato determinista de costos analiticos.

No activa endpoints HTTP, no crea colecciones y no
modifica las interfaces de produccion.

## Reutilizacion

El contrato utiliza core/finance/enterpriseMoney.js.

No se implementa un segundo motor general de dinero.

## Invariantes

- Moneda COP.
- Importes positivos en cadenas decimales canonicas.
- Aritmetica de distribucion con BigInt.
- Conservacion exacta del importe original.
- Validacion de centros y catalogos.
- Identificador UUID v4 para operaciones.
- Referencia obligatoria al gasto de origen.
- Rechazo de campos de empresa, sede y autoridad.
- Entradas acotadas.
- Resultados deterministas e inmutables.

La validacion formal del gastoId no acredita que el
gasto exista ni que pertenezca al tenant.

Estas comprobaciones corresponden al servicio
autorizado de persistencia.

## Integridad financiera

Un costo analitico distribuye un gasto previamente
reconocido. No crea otro Gasto, no registra un pago
y no modifica Caja, Tesoreria ni el Ledger.

La depreciacion y otros costos sin gasto de origen
requieren un contrato contable independiente que
debera revisarse antes de contabilizarse.

## Pendientes obligatorios

- Autorizacion real de empresa, sede y actor.
- Verificacion de propiedad del gasto.
- Persistencia transaccional.
- Idempotencia mediante indices unicos.
- Deteccion de conflictos concurrentes.
- Bitacora de operaciones.
- Migracion historica autorizada.
- Integracion Offline First.
- Renderizado seguro de datos.
- API y frontend.
- Pruebas MongoDB aisladas y E2E.

La validacion del contrato no sustituye las pruebas
de persistencia ni de autorizacion.

## Trazabilidad preliminar

Plan Maestro: requisitos 04, 06, 07, 08, 09 y 75.

Estado de certificacion: NO VERIFICADO INTEGRALMENTE.
