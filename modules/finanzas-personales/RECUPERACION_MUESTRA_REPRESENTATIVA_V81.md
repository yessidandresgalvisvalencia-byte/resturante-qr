# Ensayo de recuperación con fuentes representativas — r231

Corte: 10 de diciembre de 2026 (Colombia). Un bloque: ampliar la semilla de la base efímera de respaldo y verificar BSON/estado compensado restaurados. Solo Finanzas Personales; sin datos reales, limpieza del origen, cambio de límites/gates, merge o Render.

## Resultado vigente

Fuente `3fd0ee2860975b9d3356fbd2bca60b90d121003e`, árbol `f5ab26676f0f81cf8af49abddb3210136e41a6bb`. [Seguridad y Pruebas](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48585848826) y [Precisión e Integridad](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/48585848807): 12 jobs aprobados en primer intento. Un bloque completo dentro de este alcance sintético; no autoriza producción.

| Verificación | Resultado |
| --- | --- |
| Captura/restauración | 68 colecciones, 34 documentos, 2 propietarios; BSON completo conservado |
| Estado financiero | 3 compensaciones válidas; original del gasto1000minor intacto y vigente800/no anulado; cuentas9600+6000+700=16300minor exactos; préstamo500 y meta2500 separados de caja |
| Reintentos | Restauración, préstamo, transferencia y meta repetidos sin modificar BSON ni duplicar efectos |
| Métricas sintéticas | Archivo91690bytes; captura94ms, restauración1005ms, edad1067ms |
| Mongo autorizado | 111 aprobadas, 0 omisiones/fallos |
| Chromium/backend/rutas/Mongo | 33 aprobadas, 0 omisiones/fallos;89713ms; sin reintento |
| Módulo/contratos | 2430 aprobadas,9 omitidas; núcleo85 y contratos61 aprobados en CI |

La base volumétrica anterior se conservó y su captura siguió rechazándose por capacidad. Se mantuvieron las pruebas de archivo existente, lector insuficiente/inseguro, paquete corrupto con duplicación, destino ya poblado y cuarentena tras fallo parcial. No se borró origen, no se levantó cuarentena ni se reactivaron identidades/Outbox. Métricas de una muestra pequeña no son RPO/RTO productivos ni garantía de recuperación.

Checkpoint documental hijo: consultar HEAD de #389. Evidencia estructurada en `evidencias/RECUPERACION_MUESTRA_R231.json`. #407/--enforce sigue bloqueado; la ausencia de sus patrones heurísticos no acredita inmutabilidad completa. Sin merge ni Render. Siguiente: ampliar casos aún no representados y revisar límites/migración, custodia/retención/llaves independientes y moderadas dev antes de aceptación final. Los pendientes de CI siguientes describen el plan anterior y quedan sustituidos por este resultado vigente.

## Entrada, plan y alcance

HEAD inicial real de #389:96629857cb5c8069a570adb8e92cf85d7e61fdbb; árbol22975c3b1f3fc1ee89e2d22f3dd792a0af522716 coincidente con índice local. Base feature/finanzas-personales en652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81, PR abierto/no fusionado. #407 abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. CI de entrada48574471415 success. Releídos instrucciones del usuario, README raíz/módulo, matriz/r230 y helpers de recuperación. Sin AGENTS.md en checkout. No se usa el HEAD antiguo local para publicar.

El ensayo anterior copia todo el catálogo, pero su base positiva solo contiene seis documentos de tarjeta. No acredita otros flujos. Plan: sembrar operaciones reales de servicios en la misma base nueva y con el escritor restringido existente; conservar instantánea BSON completa; validar captura y restauración con dos usuarios; mantener pruebas negativas de capacidad/corrupción y cuarentena. Publicar con lease; verificar CI por SHA y conservar checkpoint.

## Comportamiento y aceptación

| Criterio | Evidencia exigida |
| --- | --- |
| Fuentes variadas | Pago de tarjeta existente más ingreso, gasto corregido/anulado/restaurado, préstamo por cobrar con salida real de caja, cuenta de ahorro declarada y transferencia propia, meta declarada sin efecto monetario, identidades y cuenta de otro propietario. Servicios reales para operaciones; identidades sintéticas sin credenciales válidas. |
| Originales íntegros | Gasto original de1000minor permanece byte a byte tras corrección a800, anulación y restauración. Se captura TODO el catálogo de la base aislada, incluidas colecciones vacías; no se seleccionan documentos convenientes del origen voluminoso. |
| Estado financiero | Tras la restauración: cadena de3 compensaciones válida con C2 real, gasto vigente800/no anulado, cuenta principal9600, ahorro6000, cuenta ajena700; suma exacta BigInt16300minor. Préstamo pendiente500 y meta declarada2500 conservados como conceptos separados de caja. |
| Idempotencia/propiedad | Repetir restauración, creación de préstamo, transferencia y meta conserva el BSON de todas las colecciones. Propietarios de ambas cuentas permanecen distintos y vinculados a sus IDs. |
| Archivo/restauración | La captura descifrada debe coincidir con el BSON previo y la copia restaurada con ese mismo BSON, respetando destinos de cuarentena. Se conserva verificación física existente de índices, archivo exclusivo0600, lector separado, destino vacío, rechazo de segunda restauración y paquete con _id duplicado. |
| Fallos seguros | Rechazo de fuentes/colecciones ausentes, duplicadas, añadidas o recortadas y de importe/tipo BSON/orden de campos reescritos. La base volumétrica previa sigue rechazándose por capacidad y permanece intacta; no se sube el límite. |

Se usa prepararCadenaBson del módulo para excluir _id únicamente del payload firmado al comprobar C2, igual que el lector normal; el BSON archivado conserva ese _id y se contrasta completo. No se reescribe historial ni se aplica compensación alguna sobre el destino restaurado.

## Pruebas y límites

Seis dirigidas iniciales (comparación BSON y límites del ensayo) aprobadas,0 omisiones/fallos. Sintaxis y diff-check aprobados. Mongo local no se inicia; se reutiliza el job autenticado efímero de CI. Suite completa:2439 casos,2430 aprobados/9 omitidos/0 fallos (27899.910777ms). ci:personal:349 aprobados/4 omitidos/0 fallos (1865.407082ms). CI real y métricas se registrarán por SHA. --enforce conserva salida1 por evidencia independiente de #407 pendiente.

El ensayo sigue en cuarentena: identidad/Outbox no se activan, no se republícan avisos ni se entregan sesiones. No acredita cobertura completa de aplicación, inversiones/activos/cuotas/recurrencias ni todos los históricos posibles; tampoco custodia, retención o acceso independientes, RPO/RTO productivos o recuperación garantizada. Solo compara esta muestra sintética completa y su proyección determinística. No se usan cuentas reales ni se sobrescribe producción.

Persisten #407/gate independiente, roles/índices de producción, custodia/anclas reales, respaldo durable/llaves/retención/acceso y ejercicio de recuperación con métricas, dos moderadas dev y validación de dispositivos/carga/compatibilidad. Mantener --enforce y todos los gates.

Siguiente: verificar este SHA exacto sin ocultar fallos; ampliar muestras a flujos aún no representados y a aislamiento/migración de históricos, mantener seguimiento del navegador y resolver moderadas dev mediante cambio revisado. Solo integrar feature/desplegar servicio personal cuando TODOS los criterios estén cumplidos. Tarea activa; continuidad sujeta al entorno y próximas ejecuciones.
