# Lectura acotada al verificar restauraciones — r314

## Problema y bloque completo

En el HEAD revisado `84a349f3c251435d0de6f98cbc5bae296dfe4784`, `restaurarEnEnsayo` cargaba los documentos restaurados con `toArray()` antes de comparar cantidad y hash. Un destino modificado concurrentemente podía ampliar esa lectura antes de ser rechazado. Este bloque reemplaza esa acumulación por un cursor acotado, mantiene la comparación literal de BSON e índices y conserva el destino incompleto sin limpieza ni reparación automática.

## Criterios de aceptación implementados

- Consulta de documentos restaurados: `raw:true`, `limit:5001`, `batchSize:1`, `maxTimeMS:5000`, orden `_id:1`. Mantiene el máximo de 5000 documentos por colección; el documento de diagnóstico adicional permite detectar exceso, no amplía lo aceptado.
- Consume por iteración asíncrona, sin `toArray()` sobre documentos financieros del destino. No convierte objetos o texto a BSON para aparentar coincidencia.
- Rechaza la primera fila que exceda la cantidad declarada o 5000, incluso si un adaptador no respeta el límite del servidor. También falla ante una fila en una colección declarada vacía.
- Cuenta bytes globalmente entre colecciones, con el límite existente de 16 MiB. Ante exceso se detiene sin seguir consumiendo filas. El tamaño del paquete y su validación previa mantienen sus límites originales.
- Hash y cantidad deben coincidir al terminar cada cursor; no ordena de nuevo, rellena filas faltantes ni corrige bytes. Los índices originales siguen cotejándose.
- El cierre de cada cursor se solicita en `finally`, también ante error de ordenación, lectura, exceso o tipo inválido. Un error de cierre impide el recibo exitoso; se solicita además el cierre del cliente con el manejo existente. No se certifica que un recurso cuyo cierre falló haya quedado liberado.
- La base debe seguir siendo nueva, vacía y de ensayo en loopback:27018 con nombre restringido; la reclamación exclusiva de `__gruk_restore_guard` no cambia. El perdedor de una carrera o un reintento no sobrescribe ni borra. Un fallo de esta verificación, antes de completar el guard, conserva su estado `INCOMPLETO` y exige revisión explícita; no se limpia para volver a probar.

## Evidencia

13 pruebas nuevas: caso normal con 68 colecciones/BSON/índices conservados, frontera de 5000, fila extra desde cursor infinito, colección vacía con fila extra, tipos no Buffer, lectura incompleta, bytes alterados, orden distinto, límite global de bytes entre dos colecciones, fallos de lectura/cierre/ordenación y carrera de dos restauradores. Las variantes internas no se cuentan como bloques adicionales.

Con regresiones de tarjeta, archivo y ensayo: **33/33**, cero fallos/omisiones, **2912.929103 ms**. La primera pasada obtuvo 31/33 en 2196.687028 ms: dos fallos del arnés nuevo por no retornar el resultado de un adaptador que devuelve undefined. Se corrigió sólo la captura de ese resultado, conservando las aserciones. El adaptador compartido de destino ahora implementa iteración/cierre y mantiene su API anterior; no se cambia una aserción de producto para simular preparación.

Las pruebas nuevas usan Mongo simulado y BSON real sintético. No son un ensayo operativo independiente ni una restauración de datos reales. [Resultados amplios y CI exacto](evidencias/LECTURA_RESTAURACION_R314.json) se completan en checkpoint hijo de la fuente. No se repiten como trabajo nuevo las pruebas de r313.

## Límites y siguiente paso

La lectura acotada no es una instantánea transaccional de todo el destino ni impide cambios posteriores, sabotaje administrativo o una sustitución coherente. El paquete original sigue presente en memoria dentro de su límite; tampoco se afirma memoria total constante del proceso. `batchSize:1` limita el lote solicitado y puede aumentar viajes de red; no demuestra un RTO ni un SLO. No cambia la política de cuarentena, versión 38 del paquete, cobertura, autenticación, concurrencia, presupuestos o gates.

Entrada: árbol `b4acce19b03b8dc49436ca034759cbca1ee7f02f`, base `feature/finanzas-personales` SHA `652126a03f19fbec3c529cad1e84bff11cd3699e`; PR #389 abierto, #407 issue abierto con cuatro comentarios históricos y sin evidencia independiente nueva. Gasto inteligente revisado en los bloques anteriores y conserva ingreso futuro/importe/conciliación/obligaciones estrictos, sin cambios de comportamiento en este lote.

Siguiente: confirmar CI del SHA exacto y checkpoint; continuar recuperación/aislamiento sintéticos. Para liberar sigue pendiente evidencia real de custodio/anclajes, copias completas independientes, retención/acceso/separación de llaves, restauración aislada y métricas, roles/índices/validadores, migración y aceptación operativa/dispositivos. Gate --enforce se mantiene bloqueado. Sin merge, Render, datos reales, costos o servicios nuevos; exclusivamente Finanzas Personales.

Fuente r314 `218a2dfd9aede674afebad24281ddb78eb1275ec`, árbol `672ca805e1adf7b5111ec5e13b4561e4ae64cd7f`, padre `84a349f3c251435d0de6f98cbc5bae296dfe4784`, publicada con lease/force:false y árbol local/remoto igual. Local: dirigida33/33 (2912.929103 ms); módulo4170 totales/4161 aprobadas/9 omitidas/0 fallos-cancelaciones (222615.161926 ms); ci:personal349/4 omitidas/0 fallos (6016.805592 ms). Gate --enforce exit1 conservado. CI exacto y siguiente paso en evidencia; sin merge ni Render.

Próximo bloque independiente a revisar: manejo de fallos de cierre de MongoClient en recuperación y estabilidad de entradas durante captura/restauración. Reproducir con datos sintéticos antes de cambiar comportamiento; este lote no certifica esos contratos generales ni modifica la política productiva.

Cierre CI r314, 20 de diciembre de 2026, Colombia: fuente `218a2dfd9aede674afebad24281ddb78eb1275ec`, **12/12** trabajos aprobados en intento 1. [Seguridad50587846408](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50587846408)4/4 y [V8150587846461](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50587846461)8/8. CI módulo4161 aprobadas/9 omitidas, core85/contratos61, Mongo de ensayo117/backend33/Chromium18. Auditorías0 conocidas de producción/2 moderadas desarrollo pendientes; sin modificar dependencias publicadas. Checkpoint documental hijo de la fuente con lease/force:false y árbol igual; confirmar su propio CI después de publicar. Gate --enforce1 y #407 permanecen, sin evidencia independiente real nueva, sin merge ni Render.
