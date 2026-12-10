# GRUK V2000 - Redistribucion empresarial

## P0-01J

Redistribucion de gastos existentes entre centros
activos, con revision optimista e idempotencia.

Importes exactos en centavos.

Conservacion del gasto financiero original.

Historial anterior y posterior asociado a la evidencia
de la operacion, insertado en la misma transaccion.

Coleccion:
gruk_costos_historial_redistribucion

La coleccion debe someterse posteriormente a controles
de acceso, indices de consulta y auditoria externa.

No se considera almacenamiento inmutable externo.

## Restricciones

No permite redistribuir registros reversados ni
gastos cuyo origen ya no este conciliado.

No monta rutas HTTP ni modifica Caja o Tesoreria.

La coordinacion con todos los escritores de Gasto,
la consulta del historial y la integracion visual
permanecen pendientes.
