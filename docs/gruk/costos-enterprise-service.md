# GRUK V2000 - Servicio transaccional inicial

## Funcionalidades implementadas

- Creacion inicial de centros.
- Creacion inicial de distribuciones.
- Autorizacion por identidad empresarial.
- Verificacion de empresa y sede.
- Comprobacion del gasto de origen.
- Aritmetica exacta.
- Verificacion de indices unicos.
- Huella determinista de solicitudes.
- Registro de evidencia dentro de transaccion.
- Respuesta posterior al commit.
- Rechazo de confirmaciones sin persistencia.

## Garantias y limitaciones

Las pruebas actuales evalúan contratos locales y
respuestas simuladas de dependencias.

No certifican transacciones MongoDB reales.

Las identidades historicas ADMIN y RESTAURANTE
requieren validacion adicional de su esquema real
antes de habilitarse en produccion.

El servicio conserva una instantanea del importe
original. Cambios posteriores en Gasto requieren
reconciliacion y control de version del origen.

No existe aun bloqueo compartido entre escritores
de Gasto y DistribucionCosto. Debe implementarse
antes de acreditar invariantes concurrentes
entre ambos agregados.

No se permite activar este servicio en produccion
hasta verificar dichas condiciones.

## Pendientes

- Inicializacion controlada de colecciones e indices.
- Pruebas con replica set MongoDB aislado.
- Concurrencia real y conflictos de escritura.
- Actualizacion y reversion de distribuciones.
- Archivo seguro de centros.
- Reconciliacion cuando cambia el gasto original.
- Compatibilidad acreditada de identidades antiguas.
- API HTTP.
- Frontend.
- Migracion historica.
- Offline First.
- Bitacora externa inmutable.
- Despliegue controlado.

No se modifica Caja, Tesoreria ni Finanzas Personales.

Estado: IMPLEMENTACION LOCAL PARCIAL.
