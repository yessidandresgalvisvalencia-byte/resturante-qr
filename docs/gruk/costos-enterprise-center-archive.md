# GRUK V2000 - Archivado empresarial

## Alcance

Archivado logico de centros.
No elimina registros ni distribuciones historicas.

Protege empresa, sede, actor, revision y UUID.

Impide archivar centros referenciados por
distribuciones no reversadas.

El archivado y la creacion de distribuciones
deben compartir una escritura sobre el mismo
documento de centro dentro de la transaccion.

La guardia tecnica modifica updatedAt sin
incrementar la revision empresarial.

## API preparada

POST /api/costos/centros/archivo

No se activa el router en produccion.

## Pendientes

Pruebas MongoDB reales de archivado y concurrencia.
Persistencia consultable de la justificacion.
Coordinacion de futuros escritores de distribuciones.
Verificacion integral de cadena de evidencia.
Integracion HTTP y administrador empresarial.


## P0-01I-R2

El motivo de archivado se conserva en el centro.
Se expone mediante consultas autorizadas de empresa y sede.
Los registros anteriores sin motivo conservan valor null.
No se inventan justificaciones historicas.
