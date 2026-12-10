# GRUK V2000 - Escrituras administrativas

## P0-01U

Operaciones de la interfaz:

- Crear centro.
- Editar centro.
- Archivar centro.
- Distribuir gasto existente.
- Redistribuir asignaciones.
- Reversar distribucion.
- Consultar historial.

Los importes se transmiten como cadenas decimales.
La autoridad empresarial procede de la sesion.

La interfaz utiliza las revisiones obtenidas del
servidor para las operaciones concurrentes.

Las operaciones sin confirmacion conservan su UUID
y cuerpo en memoria mientras el panel permanece abierto.

No se realiza reintento automatico ni se simula exito.

## Limitaciones

La cola pendiente no sobrevive al cierre o recarga
del navegador. Esto no constituye Offline First.

Los errores definitivos y los resultados inciertos
requieren una interfaz de reconciliacion adicional.

La paginacion visual se limita a 1000 registros
por categoria; si se excede, no habilita escrituras.

Las pruebas actuales verifican contratos y funciones.
Todavia se requiere navegador real y ciclo de sesion.

No se instala infraestructura productiva ni se
habilita la bandera de activacion.
