# GRUK V2000 - Coordinacion Costos y Gastos

## P0-01K-R1

Las operaciones de creacion y redistribucion
adquieren una escritura transaccional sobre Gasto.

El campo reservado _grukCostosFence representa
un contador tecnico, no dinero.

La operacion no cambia el monto, estado,
estadoPago, fecha contable ni updatedAt.

La escritura permite detectar conflictos sobre
el mismo documento durante una transaccion.

## Restricciones

No impide modificaciones posteriores de Gasto.

Las consultas deben detectar distribuciones
que dejan de estar conciliadas.

Antes de activar la API deben revisarse
todos los escritores de Gasto, incluyendo
reemplazos, importaciones y exportaciones.

El campo tecnico debe quedar excluido
de las respuestas publicas que no lo requieran.

No se modifican Caja, Tesoreria,
Finanzas Personales ni produccion.
