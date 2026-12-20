# Catálogo verificable al cerrar restauración — r317

## Plan y aceptación

Un bloque funcional: comprobar el catálogo completo del destino antes y después del cierre, sin sobrescribir ni borrar. Entrada remota verificada el 20 de diciembre de 2026 (Colombia): `16c9702458050b745b1d3b54ce5bfc694146aaed`, árbol `0aa81b01963dd0f48dad7ae697d6e8ad2d95cf59`; PR #389 abierto hacia `feature/finanzas-personales`, base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI de entrada `50597111435` aprobado. #407 es issue abierto, cuatro comentarios históricos, sin evidencia independiente nueva. No se encontraron AGENTS.md adicionales en el repositorio.

Criterios del bloque:

- Antes de reclamar el destino, recorrer su catálogo y rechazar desde la primera colección existente, cerrando el cursor. Sin acumular mediante toArray.
- Antes del CAS del guard y después de verificar el guard final, consultar el catálogo completo, sin filtros por nombre ni authorizedCollections que oculten filas. batchSize1/maxTimeMS5000. Al recibir una fila extra, duplicada o ajena, rechazar y cerrar; la cantidad almacenada queda limitada al conjunto esperado.
- Exigir exactamente guard y destinos derivados del paquete autenticado, tipo collection, opciones vacías y UUID BSON binario subtipo4 de16 bytes, único por colección. Rechazar vistas, opciones especiales, nombres ausentes/duplicados/ajenos, identidades inválidas o repetidas.
- Comparar las identidades por nombre entre los dos cotejos finales; orden de llegada no determina identidad. Un reemplazo detectado durante el cierre impide emitir recibo exitoso.
- Errores de lectura o cierre no se convierten en éxito ni exponen detalle interno. Conservar el archivo y todo el destino, incluso si el CAS ya dejó un marcador verificado. Reintentar sigue rechazando una base ocupada. Sin rollback aparente, reparaciones, eliminación ni nueva escritura de originales.
- Conservar compatibilidad V35/V38, formato del recibo y medición restauracionMs de fase de datos. No modificar los presupuestos, casos protegidos ni gates.

## Validación y límites

18 pruebas nuevas con BSON/UUID reales sintéticos y Mongo simulado: normal y V35, vistas/opciones/identidades/nombres inválidos, colección extra antes/después de CAS, sustitución de UUID, colección ausente, catálogo infinito, fallos de lectura/cierre y base ocupada conservada. El adaptador compartido modela UUID estables y cursor iterable/cerrable; mantiene toArray para consumidores anteriores. Las comprobaciones nuevas exigen no usarlo al restaurar. Dirigida18/18, cero fallos/omisiones, 1334.68463 ms. La suite completa y el CI del SHA publicado se registran en [evidencia](evidencias/CATALOGO_CIERRE_R317.json).

Los cotejos son puntuales, no un snapshot o transacción global del catálogo ni prueba frente a un administrador comprometido. Un cambio transitorio que se revierte entre cotejos, un reemplazo anterior al primero o una modificación posterior al último pueden no ser detectados. La comprobación no vuelve a leer todos los documentos financieros después de cada colección; un UUID estable no acredita que sus documentos o índices permanezcan intactos. El ensayo requiere escritores detenidos y posterior verificación de sólo lectura con archivo autenticado; no habilita producción ni acredita custodia independiente. El límite de filas evita acumulación ilimitada de catálogo en la aplicación, no impone una cota al BSON ya decodificado por el driver ni certifica RAM/RTO del servidor. Se requiere listCollections sobre la base completa; no se amplían permisos de producción.

El servicio gastoInteligentePersonal.service.js se revisó de nuevo: exige fecha futura, horizonte verificable, importes exactos y evidencia de conciliación/obligaciones; se conserva su implementación. Gate --enforce mantiene exit1 por roles Mongo efectivos, anclajes independientes y cobertura completa de escrituras sin evidencia suficiente. #407 sigue bloqueando la liberación; también faltan custodia/retención/llaves/restauración independiente con métricas, migración y aceptación operativa/dispositivos reales. Dependencias: dos vulnerabilidades moderadas de desarrollo pendientes del lote anterior; no se cambian dependencias para aparentar resolución.

## Siguiente paso recuperable

Confirmar CI del SHA publicado y checkpoint. Después revisar verificación posterior de sólo lectura: sus catálogos/guard aún usan toArray; acotar sin perder detección de filas extras e identidad. Mantener datos originales, pruebas reales aisladas y gates. Sin merge a feature, main/Empresarial/Blushéa, Render, datos productivos, costos ni servicios nuevos.

Validación local r317: módulo4233 totales/4224 aprobadas/9 omitidas/0 fallos-cancelaciones (213227.838119 ms); ci:personal349/4 omitidas/0 fallos (6899.222386 ms). Dirigida18/18. Ensayos protegidos intactos; CI del SHA publicado pendiente de registro en checkpoint.

Cierre CI r317, 20 de diciembre de 2026, Colombia: fuente `5aa2ca883efcb5e4c5489233d87371f7f3d9b5b7`, árbol `0d0e889c08d874eeb1ef56a872ab346d5076af97`, padre `16c9702458050b745b1d3b54ce5bfc694146aaed`; lease/force:false y árbol local/remoto iguales. **12/12** trabajos, intento1: [Seguridad50598031144](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50598031144)4/4 y [V8150598031173](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50598031173)8/8. CI módulo4224 aprobadas/9 omitidas, core85/contratos61, Mongo real aislado117/backend33/Chromium18; npm0 conocidas prod/2 moderadas dev pendientes. Sin cambios de dependencias, casos protegidos, presupuestos o gates. No acredita custodia, RTO ni permisos productivos. Checkpoint documental hijo de la fuente, confirmar su propio CI tras publicar; #407 sigue abierto, --enforce1 conservado, sin merge/Render.
