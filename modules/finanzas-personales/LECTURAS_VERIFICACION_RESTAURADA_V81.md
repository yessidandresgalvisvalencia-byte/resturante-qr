# Lecturas acotadas de verificación restaurada — r318

## Plan y aceptación

Un bloque funcional: el verificador posterior de sólo lectura debe cotejar el destino sin acumular catálogos o guards ilimitados y debe solicitar cierre del cursor incluso si falla su ordenación. Entrada verificada el20 de diciembre de2026, Colombia: `3cc783722b1bef5f5ffa030a2a255e83a3b016d4`, árbol `f9380f2dbcbb710661a192a709a8a1c364f5f501`, PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI de entrada50598617155 aprobado. #407 abierto, cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z; sin evidencia independiente nueva. No hay AGENTS.md adicionales en el repositorio.

Criterios implementados:

- Reutilizar el cotejo completo/acotado del catálogo del restaurador, antes y después del snapshot: sin filtro de nombres/colecciones autorizadas que oculte extras, batchSize1/maxTimeMS5000, conjunto exacto, tipo collection/opciones vacías y UUID BSON subtipo4/16bytes único. Cortar en nombre/identidad duplicados o fila extra, sin toArray. Comparar identidad por nombre entre lecturas.
- Guard: iterar consulta raw con limit2/batchSize1/maxTimeMS5000, aceptar exactamente un Buffer BSON de5 a65536bytes; rechazar segunda fila, tipo/tamaño inválido o guard ausente antes de interpretar. Conservar una copia propia acotada del BSON, cotejar campos/archivo/estado/cuarentena y comparar BSON literal entre snapshot y lectura posterior.
- Ordenar guard y cursores financieros dentro de try/finally para solicitar cierre también si sort falla. Las lecturas financieras conservan consulta5001/máximo5000documentos por colección/16MiB acumulados y hash/conteos anteriores; se añade batchSize1.
- Mantener validación previa de privilegios exclusivamente de lectura, snapshot primary, comparación posterior de índices y guard, reintentos transaccionales sin acumular contadores, formatos V36/V37/V38 y formato externo del resultado. No hay escrituras, reparación, promoción de cuarentena o cambios de credenciales.
- Todo fallo sigue produciendo error genérico sin detalle privado; se solicita cierre de sesión y cliente. No se afirma cierre físico si falla el driver ni protección absoluta de memoria.

## Evidencias y límites

19 pruebas nuevas, con BSON/UUID reales sintéticos y Mongo simulado; dirigidas junto con las regresiones del verificador y catálogo:49/49, cero fallos/omisiones (3119.640647ms). Casos: normal/V36/V37, UUID textual/repetido/sustituido, opciones ausentes/vistas, catálogo infinito/extra, fallos de catálogo, guard infinito/noBSON/corto/grande/ausente/malformado, fallos de lectura/cierre/ordenación de guard y datos, reintento snapshot y ejecución repetida de sólo lectura. Las fuentes BSON originales permanecen literales.

El adaptador de la regresión existente pasa de UUID textual inventado y catálogo toArray a UUID BSON estable, iteración y cierre separado de catálogo. Conserva las aserciones originales de70 y139 cierres de guard/datos y añade dos cierres de catálogo por ejecución; no se reducen casos ni expectativas. Los ensayos protegidos del backend, normalizador, golden, cuotas, autenticación y presupuestos permanecen intactos. [Evidencia estructurada](evidencias/LECTURAS_VERIFICACION_R318.json).

Son cotejos puntuales alrededor de un snapshot financiero; el catálogo no está incluido en una transacción global. Requiere destino de ensayo sin escritores activos. Un administrador comprometido o cambios que ocurren y se revierten entre cotejos quedan fuera de la garantía; un UUID estable no garantiza datos permanentes. El límite de filas controla acumulación de metadatos de la aplicación, no el BSON ya decodificado dentro del driver. Esto no verifica custodia independiente, copias productivas, RTO/RPO, roles efectivos de producción, migración histórica o aceptación operativa/dispositivos.

Gasto inteligente se revisó: mantiene fecha futura/horizonte verificable, importes exactos, saldo conciliado y obligaciones confirmadas antes de evaluar compras; no se repite implementación. Gate --enforce conserva exit1 por falta de evidencias suficientes de roles Mongo/anclajes independientes/cobertura completa de escrituras, vinculado a #407. Persisten dos vulnerabilidades moderadas de desarrollo registradas en el lote anterior; no se cambian dependencias en este lote.

## Siguiente paso recuperable

Publicar con lease/force:false y árbol idéntico, confirmar CI del SHA fuente y checkpoint. Después acotar las lecturas de inventarios de índices del respaldo/restauración/verificación, sin recortar índices extras ni perder su comparación posterior; conservar incompatibilidades como fallos, sin repararlas. #407 requiere evidencia real independiente antes de integrar/desplegar. Sin main/Empresarial/Blushéa, merge a feature, Render, datos reales, costos o servicios nuevos.

Validación local r318: módulo4252 totales/4243 aprobadas/9 omitidas/0 fallos-cancelaciones (219864.810155ms); ci:personal349/4 omitidas/0 fallos (5806.958516ms), dirigida49/49 (3119.640647ms). CI exacto del SHA publicado se registrará en checkpoint; gate --enforce1 y ensayos protegidos intactos.

Cierre CI r318, 20 de diciembre de 2026, Colombia: fuente `32507b8f7d66e61fbb66c9bde3da4a694769ed15`, árbol `6802fdc913c0e3f5b79bbb34150f0e7fcbbf7ec6`, padre `3cc783722b1bef5f5ffa030a2a255e83a3b016d4`; lease/force:false y árboles local/remoto iguales. **12/12** trabajos, intento1: [Seguridad50604251844](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50604251844)4/4 y [V8150604251874](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50604251874)8/8. CI módulo4243 aprobadas/9 omitidas, core85/contratos61, Mongo real aislado117/backend33/Chromium18; npm0 conocidas prod/2 moderadas dev pendientes. Sin cambios de dependencias, ensayos protegidos, presupuestos ni gates. No acredita custodia, RTO ni roles productivos. Checkpoint documental hijo de la fuente: confirmar su propio CI tras publicar. #407 abierto, --enforce1 conservado, sin merge/Render.
