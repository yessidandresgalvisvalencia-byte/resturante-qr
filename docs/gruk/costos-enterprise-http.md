# GRUK V2000 - API empresarial de Costos

## P0-01L

Rutas preparadas:

- GET /api/costos/centros
- GET /api/costos/distribuciones
- GET /api/costos/gastos-elegibles
- POST /api/costos/centros
- PATCH /api/costos/centros
- POST /api/costos/centros/archivo
- POST /api/costos/distribuciones
- PATCH /api/costos/distribuciones
- POST /api/costos/distribuciones/reversion

Los routers permanecen sin montar en app.js.

Todas las operaciones requieren autenticacion.
Se conserva Cache-Control private, no-store.

## Pendientes antes de produccion

- Revisar escritores y lectores de Gasto.
- Proteger el contador tecnico reservado.
- Verificar sesiones autenticadas por HTTP.
- Verificar indices en entorno de despliegue.
- Exponer historial con alcance empresarial.
- Integrar administrador y Offline First.

Las pruebas de rechazo de solicitudes anonimas
no equivalen a una certificacion HTTP completa.
