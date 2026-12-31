# R475 — orden económico de cuentas por cobrar en historial

2026-12-31. Fuente42199b5c5e42ce7f034355555957df9c9048f099, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4 verificados. PR389 abierto sin merge; #407 abierto actualizado2026-10-21 sin evidencia externa nueva. Instrucciones, checkpoint R474 y pendientes revisados; sin AGENTS.md adicional. Cinco workflows fuente success:53043500275,53043500271,53043505889,53043505866,53043505898.

## Bloque y aceptación

La ruta historial/buscar pagina préstamos con sort createdAt/_id, pero presenta orden por fechaInicio. Registrar un préstamo económico antiguo después de uno nuevo desplaza registros entre páginas; ordenar sólo los20 recuperados no corrige el orden económico entre páginas. Se cambia exclusivamente sort del préstamo a fechaInicio descendente y _id descendente. Mantiene paginación actual separada por fuente, límites, filtros, campos, usuario del JWT y respuesta API.

Aceptación:25 préstamos con fecha de registro inversa a económica aparecen en orden económico en dos páginas sin duplicación/omisión en esa fuente, hayMas correcto; fecha económica igual desempata por ID descendente; propietario tomado del JWT incluso con usuarioId query y página inválida sin consultar. Tres pruebas de la ruta real extraída ejecutan Joi real y consulta/modelo controlados. No equivalen a permisos DB productivos. Reglas de movimientos/historial y recuperación anteriores permanecen.

## Evidencia

Node20.20.2. Fuente:1/3 aprobada,2 fallos esperados,139.954577ms. Corregidas y suites historial existentes11/11,0 fallos/cancelaciones/omisiones,410.213918ms. Archivo routes completo cotejado contra contenido remoto: sólo cambia clave de orden en la consulta descrita. git diff --check aprobado. Suite completa iniciada; resultados y CI del SHA exacto posteriores en PR389 sin heredar verde. Publicar servicio de rutas/test/checkpoint por lease y cotejar blobs.

## Límites y continuidad

No unifica paginación global de fuentes: la API existente pagina movimientos y préstamos separadamente y combina hasta20 de cada una. No afirmar orden global entre páginas de fuentes mezcladas. Esta corrección completa orden y desempate entre páginas de préstamos. No modifica índices, formato de fechas, escritura financiera ni autorización. Próximo: especificar y validar paginación global de fuentes mezcladas conservando compatibilidad de interfaz y cotas de lectura; no presentar el contrato actual como página global de20. Revisar necesidad de índice de consulta sin provisionar producción automáticamente.

#407 continúa con seis bloqueos globales: custodio independiente real/recibos, roles/índices/validadores y credenciales productivos, copia independiente completa con retención/acceso/restauración aislada autorizada RPO/RTO, interfaz/dispositivos, compatibilidad global y operación Render. Workspace confirmado sigue requerido. Sin merge a feature ni Render, main/Empresarial/Blushéa, datos reales, restauraciones destructivas, gastos o gates relajados. Reanudar desde este checkpoint versionado.
