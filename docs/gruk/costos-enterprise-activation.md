# GRUK V2000 - Activacion empresarial de Costos

## P0-01Q

Variable de activacion:

GRUK_COSTOS_ENTERPRISE_ENABLED=true

Sin la variable, los routers no se montan.

La activacion se mantiene deshabilitada en produccion.

El instalador de indices solo admite el entorno
MongoDB temporal de las pruebas de integracion.

No realiza syncIndexes ni elimina indices.

El historial exige su indice compuesto:

empresaId, sedeId, distribucionId, _id.

Los servicios de escritura mantienen sus controles
anteriores de indices unicos.

## Pendientes

- Instalacion autorizada de indices en produccion.
- Verificacion de infraestructura productiva.
- Auditoria de escritores de Gasto.
- Integracion visual del administrador.
- Migracion historica controlada.
- Sincronizacion Offline First.
- Revision de seguridad y despliegue.

El montaje por bandera no constituye
autorizacion para activar el modulo.
