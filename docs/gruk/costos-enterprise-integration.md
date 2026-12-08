# GRUK V2000 - Integracion real de Costos

## Protocolo

La suite requiere MongoDB temporal local,
configurado como replica set de pruebas.

No utiliza bases de datos de produccion.

No carga dotenv ni credenciales.

La instancia de pruebas se crea sin volumenes
productivos ni montajes del repositorio.

## Controles

- Creacion efectiva de indices unicos.
- Persistencia de centros de costo.
- Persistencia de evidencia.
- Distribucion monetaria exacta.
- Idempotencia.
- Concurrencia de creaciones.
- Aislamiento empresarial.
- Aislamiento por sede.
- Revocacion de sesiones.
- Suspensiones empresariales.
- Ausencia de duplicacion de Gasto.

## Limitaciones

Estas pruebas no certifican cambios concurrentes
del importe del Gasto original mientras se
distribuye.

Tampoco certifican las identidades historicas,
edicion, archivo, reverso, Offline First,
interfaz administrativa ni despliegue.

El servicio no se activa automaticamente.

La certificacion requiere el resultado efectivo
de ejecucion y no la mera existencia del archivo.
