# GRUK V2000 - Integracion administrativa

## P0-01V

Las pruebas cargan las funciones reales de
public/js/costos.js en una maquina virtual.

Las solicitudes generadas por makeOperation
se ejecutan contra HTTP autenticado y MongoDB
temporal, utilizando la infraestructura existente.

Se verifica:

- Creacion, edicion y archivado de centros.
- Distribucion, redistribucion y reversion.
- Consulta de historial.
- Conservacion del gasto financiero original.
- Idempotencia mediante UUID.
- Aislamiento entre empresas.
- Rechazo de revisiones antiguas.
- Rechazo de sesiones invalidas.

Estas pruebas no ejecutan el navegador real
ni simulan clics sobre los botones.

No certifican el ciclo completo de autenticacion
del administrador ni la persistencia Offline First.

Produccion permanece desactivada.
