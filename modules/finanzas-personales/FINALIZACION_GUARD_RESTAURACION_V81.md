# Finalización verificable del guard de restauración — r316

## Bloque y aceptación

Un bloque completo: creación confirmada y finalización condicional del marcador de un ensayo de restauración, con lecturas acotadas y rechazo de resultados ambiguos. Entrada verificada `fe9c2767a2381ca9a6c258432da5328020093139`, árbol `fd1c1ee412e5c29c2af8a82fdceae97d9a82fde4`; PR389 abierto hacia feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 sigue abierto, cuatro comentarios históricos, sin evidencia independiente nueva.

Antes, el guard se actualizaba sólo por `_id` y se ignoraba el resultado del driver. Este lote exige:

- `insertOne` confirmado (`acknowledged:true`, id `ensayo`) antes de copiar colecciones financieras. Si la respuesta se pierde o no confirma, se rechaza y conserva el marcador, sin un nuevo intento desde esta función.
- Lectura del guard anterior al cierre: exactamente un documento BSON de hasta64KiB, con las propiedades/valores del marcador inicial esperado. Consulta raw con limit2/batchSize1/maxTimeMS5000, orden por `_id`, sin acumular mediante toArray. Un segundo documento, tipo inválido, exceso o fallo impide avanzar. El cierre del cursor se solicita en finally; un cierre fallido también rechaza.
- CAS con filtro `_id`, estado `INCOMPLETO` y la huella del archivo autenticado; `upsert:false`. Cambio de estado/huella entre lectura y escritura provoca pérdida de carrera y no se sobrescribe al otro escritor.
- Resultado de actualización confirmado, exactamente una coincidencia/una modificación/cero upserts/sin id de upsert. Respuesta perdida, ausente, no confirmada o contradictoria nunca se convierte en recibo exitoso ni dispara un segundo llamado de escritura desde esta función.
- Segunda lectura acotada después del CAS, con el conjunto exacto de propiedades y valores finales, incluyendo tiempo y cuarentena. Sólo después se emite el resultado. Se preserva el formato anterior para paquetes V35/V38; no se inventan colecciones ni se cambia versión38.

Si el driver aplicó el cambio pero su resultado fue ambiguo, o un tercero cambió el guard después, puede permanecer `VERIFICADO_EN_CUARENTENA` aunque la función rechace. No se degrada ni elimina para aparentar rollback. Conservar archivo y destino y reverificar mediante el mecanismo de sólo lectura autorizado. Un reintento de restauración sigue rechazando la base ocupada. Los documentos financieros originales no se actualizan ni borran.

## Evidencia y alcance

23 pruebas nuevas con BSON real sintético y Mongo simulado: contrato normal, confirmación de inserción, respuestas perdidas, guard ausente/alterado, carreras de estado/huella, resultados ambiguos/contradictorios, alteraciones posteriores, filas extras/infinitas, tamaño/tipo, errores de ordenación/lectura/cierre, reintento sin sobrescribir y compatibilidad V35. Variantes internas se cuentan dentro de su TAP, no como bloques adicionales.

Con el servicio anterior y el adaptador ajustado al protocolo real de resultados/filtrado del driver: **1 aprobada/22 fallos de23**, 1993.940481 ms. Tras implementar: dirigida **68/68**, cero fallos/omisiones, 3616.363202 ms. La ejecución de unidad no prueba un custodio ni permisos de producción. El CI autorizado verifica además la interoperabilidad normal con MongoDB real aislado; se registra su resultado exacto antes de cerrar el checkpoint.

El adaptador compartido ahora devuelve resultados de inserción/actualización y respeta el filtro literal del CAS; no crea mediante upsert. En la regresión r314 se distingue la lectura del guard (limit2) de las financieras (limit5001), manteniendo intactas sus aserciones anteriores. Los23 casos nuevos cubren el guard por separado. No se modifican ensayos protegidos, golden, cuotas, autenticación, presupuestos o concurrencia. [Resultados y SHA](evidencias/FINALIZACION_GUARD_R316.json).

## Límites y siguiente paso

Son comprobaciones en puntos concretos, no una transacción global de toda la restauración ni una prueba de inmutabilidad frente a administrador/OS comprometido. Un actor privilegiado puede cambiar datos después del último cotejo o reescribir de forma coherente. El CAS protege ese estado y huella, no todos los cambios posibles del catálogo. El guard es metadato operativo del ensayo, no un historial financiero append-only ni un anclaje independiente. La comparación de campos no certifica identidad física de la colección o conservación futura.

`restauracionMs` conserva la medición previa de la fase de datos, antes de finalización/cotejos del guard/cierre de cliente; no es RTO extremo a extremo. Se requiere permiso de lectura del guard para el operador del ensayo, además de los permisos existentes; no se conceden roles nuevos ni se tocan credenciales productivas. No se afirma cierre físico cuando falla ni se garantiza borrado de todas las copias de memoria.

Siguiente: comprobar el catálogo y las colecciones del destino ante cambios concurrentes, con fuentes intactas y datos sintéticos. Para liberar siguen pendientes custodia/anclajes reales, copias completas independientes/retención/acceso/llaves/restauración aislada/métricas, roles/índices/validadores efectivos, migración y aceptación operativa/dispositivos. Gasto inteligente revisado: mantiene fecha futura/importe/conciliación/obligaciones estrictos, sin repetir su implementación. Gate --enforce conserva exit1; sin merge, Render, main/Empresarial/Blushéa, datos reales, costos o servicios nuevos.

Fuente r316 `e3fdbbb41f5ece73a8c931695d6e49a54e366a34`, árbol `efaa49349977bdfb77b275d96019f6baeca9c8cc`, padre `fe9c2767a2381ca9a6c258432da5328020093139`, publicada con lease/force:false e igualdad de árboles. Local: dirigida68/68 (3616.363202 ms), módulo4215 totales/4206 aprobadas/9 omitidas/0 fallos-cancelaciones (216371.822263 ms), ci:personal349/4 omitidas (5540.677455 ms). CI exacto se registra en evidencia antes de cerrar; gate --enforce1 conservado, sin merge/Render.

Cierre CI r316, 20 de diciembre de 2026, Colombia: fuente `e3fdbbb41f5ece73a8c931695d6e49a54e366a34` **12/12** trabajos, intento1: [Seguridad50596019964](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50596019964)4/4 y [V8150596020011](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50596020011)8/8. CI módulo4206 aprobadas/9 omitidas, core85/contratos61, Mongo real aislado117/backend33/Chromium18. Auditorías0 conocidas prod/2 moderadas dev pendientes; dependencias publicadas sin cambios. No se infiere SLO, custodia ni RTO productivos. Checkpoint documental hijo de la fuente, lease/force:false y árbol igual; confirmar su propio CI después de publicar. #407 y --enforce1 conservados, sin merge ni Render.
