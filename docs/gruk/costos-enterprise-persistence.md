# GRUK V2000 - Persistencia empresarial de Costos

## Estado

Infraestructura de modelos preparada.
No activada en el runtime empresarial.

## Colecciones propuestas

- gruk_centros_costos
- gruk_distribuciones_costos
- gruk_operaciones_costos

Estas colecciones son analiticas.

No sustituyen Gasto, Venta, MovimientoCaja
ni CuentaTesoreria.

## Invariantes

1. Identidad por empresa y sede.

2. Centros con codigo unico dentro de su sede.

3. Una distribucion agregada por gasto y empresa.

4. Importes enteros en centavos representados
   como cadenas.

5. Conservacion del importe original.

6. Control de concurrencia por revision.

7. Identificadores de operacion unicos.

8. Reversion sin eliminacion del historial.

9. Evidencia asociada al actor.

10. No contabilizacion duplicada.

## Condiciones del servicio futuro

La capa de persistencia debera comprobar:

- Empresa activa.
- Sede perteneciente a la empresa.
- Actor existente y autorizado.
- Gasto perteneciente al tenant.
- Gasto no anulado.
- Centro perteneciente al tenant.
- Moneda COP.
- Revision esperada.
- Huella del contenido de la solicitud.
- Colisiones de idempotencia.
- Exactitud del gasto original.
- Actualizaciones concurrentes.
- Confirmacion transaccional.

La operacion y su evidencia deben quedar
confirmadas en una misma transaccion.

La evidencia de revision no sustituye una
bitacora externa de solo adicion.

## Indices

autoIndex y autoCreate deshabilitados.

Los indices declarados en Mongoose deben
crearse y verificarse explicitamente en
un entorno MongoDB aislado antes de
habilitar el servicio.

No se autoriza syncIndexes en produccion.

## Restricciones

Los modelos no garantizan por si solos
autorizacion, integridad entre documentos
o seguridad frente a operaciones directas
sobre MongoDB.

Las actualizaciones deben ejecutarse a
traves del servicio empresarial autorizado.

No se activa ningun endpoint en esta entrega.

No se ejecuta migracion de registros locales.

## Trazabilidad

Plan Maestro:

- P0-04: Modelo empresarial por tenant.
- P0-06: Calidad de datos y conciliaciones.
- P0-07: Motor determinista.
- P0-08: Permisos y roles.
- P0-09: Bitacora de operaciones.

Certificacion integral: PENDIENTE.
