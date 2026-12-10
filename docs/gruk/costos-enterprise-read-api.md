# GRUK V2000 - Consultas empresariales de Costos

Implementacion P0-01E-R2.

## Funcionalidades

- Consulta centralizada de centros.
- Consulta centralizada de distribuciones.
- Consulta de gastos y elegibilidad.
- Aislamiento por empresa y sede.
- Paginacion limitada.
- Conciliacion monetaria exacta.
- Deteccion de gastos modificados o anulados.
- Deteccion de sobreasignacion.
- Conservacion de importes historicos.
- Respuestas HTTP sin cache compartida.

## API preparada

GET /api/costos/centros
GET /api/costos/distribuciones
GET /api/costos/gastos-elegibles

El router no esta montado en app.js.

## Estados de conciliacion

CONCILIADO
REVERSADO
INCONSISTENTE
ORIGEN_NO_DISPONIBLE
ORIGEN_INVALIDO
SOBREASIGNADO
DESACTUALIZADO

No se publican importes vigentes acreditados
cuando la informacion financiera es inconsistente.

## Correccion R2

Se utiliza correctamente centroId: centerId
en los datos sinteticos de las pruebas.

Se conservan las 31 pruebas de lectura anteriores
y se agregan seis controles de regresion.

## Pendientes de certificacion

- Consultas MongoDB reales.
- Autenticacion HTTP.
- Identidades historicas.
- Escrituras de actualizacion y reversion.
- Concurrencia entre Gasto y DistribucionCosto.
- Montaje de API.
- Integracion del administrador.
- Migracion historica.
- Offline First.
- Despliegue.

No se modifica Caja, Tesoreria ni Finanzas Personales.
