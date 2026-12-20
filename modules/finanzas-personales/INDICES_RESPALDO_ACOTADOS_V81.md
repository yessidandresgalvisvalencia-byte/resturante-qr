# Inventarios de índices acotados — r319

## Plan y criterios de aceptación

Un bloque transversal: capturar, restaurar y reverificar índices sin materializar inventarios ilimitados, sin truncarlos para aparentar coincidencia y sin reparar el origen/destino. Entrada remota verificada el20 de diciembre de2026 (Colombia): `bdfd09572ebbed57588c0d0abf16938a6311e2b1`, árbol `ebd3cc54d66abac3e3f708ea9284b593761160a0`; PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI entrada50614703556 aprobado. #407 abierto, cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z; sin evidencia independiente nueva. No hay AGENTS.md adicionales en el repositorio.

- Las cinco lecturas del servicio usan un lector común con listIndexes batchSize1/maxTimeMS5000, iteración y cierre en finally. No usa toArray para índices.
- Máximo100 especificaciones por colección, consistente con el límite del manifiesto vigente; la fila101 rechaza. Nombres no vacíos/únicos, objetos válidos e índice _id_ obligatorio. Duplicado rechaza en la segunda fila, sin acumular indefinidamente.
- Antes de conservar cada especificación, serializar BSON y exigir hasta65536bytes por especificación y1048576bytes acumulados por colección. Copiarla desde ese BSON para no retener una referencia mutable del cursor. No truncar metadatos ni omitir una fila para hacerla caber.
- Mantener la normalización previa de índices y sus comparaciones completas: pre/post captura, cotejo de restauración contra manifiesto y pre/post snapshot del verificador. Índices extras, incompatibles o alterados siguen fallando; sólo el origen de una captura define su inventario legítimo, no un subconjunto fijo del modelo.
- Cualquier fallo de creación/iteración/serialización/cierre del cursor da error genérico, sin detalle privado; cursor creado recibe solicitud de cierre. Conservar fuentes, paquete y destino, incluso cuando el ensayo ya es parcial. Sin dropIndex, borrados, reparaciones, reintentos artificiales ni cambios de permisos.

## Evidencias

35 pruebas nuevas integradas en captura/restauración/verificación: normales, infinito/101 filas, duplicados, tamaño individual/acumulado, filas inválidas, _id_ ausente, errores de creación/lectura/cierre, límite exacto100 en captura sintética, cambios posteriores y extras válidos. Dirigidas junto con regresiones:73/73, cero fallos/omisiones,4631.968619ms. Primer ensayo local:72/73 (3805.014715ms); el escenario nuevo de concurrencia del verificador empezaba con sólo _id_, distinto del inventario legítimo, y por eso rechazaba antes del cambio posterior. Se corrigió el escenario para partir del inventario real y añadir el extra en la segunda lectura, conservando la exigencia de dos cotejos; no se cambió producto para ocultar ese fallo.

Los adaptadores de origen/destino y dos regresiones de verificación incorporan cursor iterable/cerrable de índices y batch1. Conservan las reglas de cambios/fallos y las aserciones anteriores de guard/datos; no se reducen casos ni presupuestos. Los ensayos protegidos del backend/normalizador/golden y límites de autenticación/concurrencia permanecen intactos. [Evidencia estructurada](evidencias/INDICES_ACOTADOS_R319.json).

## Compatibilidad y límites

Versión38 y formato de paquetes/recibos sin cambios. Un paquete anterior con especificaciones mayores de64KiB o inventario mayor de1MiB por colección ahora queda fuera de esta capacidad verificable: se rechaza, se conserva intacto y requiere revisión operativa de capacidad; no se borra ni se recorta para aceptarlo. La prueba de100 es sintética y prueba el límite de aplicación, no afirma que un servidor permita crear100 índices.

Los límites son posteriores a decodificar la fila dentro del driver y a serializar temporalmente una especificación; no certifican RAM física, límites de transporte ni RTO. El presupuesto es por colección, no global; captura conserva inventarios de varias colecciones. Cierre solicitado no garantiza cierre físico si el driver falla. Mantiene normalización preexistente de campos soportados (key/name/unique/sparse/partialFilterExpression/expireAfterSeconds/collation/hidden); no acredita preservación de todas las opciones posibles de MongoDB. Catálogo fuera del snapshot financiero y cotejos puntuales requieren escritores detenidos. No certifica custodia, integridad financiera completa, roles productivos, migración ni recuperación productiva.

Gasto inteligente revisado: conserva fecha futura/horizonte verificable, importes exactos, conciliación y obligaciones confirmadas. Gate --enforce conserva exit1 por evidencias insuficientes de roles Mongo efectivos, anclajes independientes y cobertura completa de escrituras; #407 abierto. Dos vulnerabilidades moderadas de desarrollo siguen pendientes del lote anterior; dependencias sin cambios.

## Siguiente paso recuperable

Confirmar suite local y CI del SHA publicado; publicar checkpoint con lease/force:false y árboles idénticos. Revisar política explícita de opciones de índice no admitidas antes de normalizar, evitando ignorar una opción con efectos operativos. Mantener originales y rechazo sin reparación. Para liberar faltan evidencias independientes reales de #407, custodia/retención/llaves/restauración aislada/métricas, roles/índices efectivos, migración y aceptación operativa/dispositivos. Sin merge a feature, main/Empresarial/Blushéa, Render, datos productivos, costos o servicios nuevos.

Validación local r319: módulo4287 totales/4278 aprobadas/9 omitidas/0 fallos-cancelaciones (220277.827818ms); ci:personal349/4 omitidas/0 fallos (5603.113076ms); dirigida73/73 (4631.968619ms). CI exacto del SHA publicado pendiente de registro; ensayos protegidos y gate --enforce1 intactos.
