# GRUK V2000 - Reversion analitica

## P0-01G-R2

Reversion transaccional de distribuciones existentes.

- Identidad empresarial verificada.
- Revision optimista.
- Idempotencia.
- Conservacion de importes historicos.
- Evidencia en la misma transaccion.
- Exclusion del importe analitico vigente.
- Conservacion del gasto financiero original.

La reversion analitica no devuelve dinero,
no anula el gasto y no modifica Caja o Tesoreria.

## API preparada

POST /api/costos/centros
POST /api/costos/distribuciones/reversion

Router no montado en app.js.

## Compatibilidad

Modelos con defaults condicionados a documentos
nuevos, conservando strict throw e inmutabilidad.

## Pendientes

- Edicion y redistribucion.
- Coordinacion con escritores de Gasto.
- Archivo y edicion de centros.
- Verificacion integral de cadena de evidencia.
- Almacenamiento externo inmutable.
- Autenticacion HTTP.
- Integracion de administrador.
- Migracion historica.
- Offline First.
- Despliegue.
