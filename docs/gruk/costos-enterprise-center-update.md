# GRUK V2000 - Edicion empresarial de centros

Implementacion P0-01H.

Permite modificar el nombre de un centro activo.

Conserva empresaId, sedeId, codigo e identificador.

Utiliza transacciones, revision optimista,
UUID de idempotencia y evidencia encadenada.

Las distribuciones historicas conservan
el nombre del centro registrado originalmente.

No modifica Gasto ni genera movimientos financieros.

Ruta preparada:

PATCH /api/costos/centros

La API permanece sin montar en app.js.

El archivado, la redistribucion y la concurrencia
con escritores de Gasto requieren implementacion
y pruebas adicionales.

El encadenamiento de hashes no constituye
por si solo una auditoria externa inmutable.
