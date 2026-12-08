# GRUK V2000 - Historial empresarial de Costos

## P0-01P

GET /api/costos/historial?distribucionId=ID

Paginacion mediante limite y cursor.

Solo permite consultar distribuciones de la empresa
y sede acreditadas por la sesion.

Devuelve las asignaciones anteriores y posteriores,
el responsable, la fecha y el motivo registrado.

Comprueba los hashes de los snapshots y el enlace
del snapshot posterior con la evidencia de operacion.

Esta comprobacion no constituye auditoria criptografica
externa ni verifica toda la cadena historica.

El motivo no cuenta todavia con verificacion
criptografica independiente.

Pendiente: indice de consulta en la coleccion
de historial, auditoria completa y administrador.

La API no se monta en produccion.
