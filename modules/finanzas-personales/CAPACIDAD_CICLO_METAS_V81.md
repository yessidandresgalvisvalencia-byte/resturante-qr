# Ciclo de metas: bytes verificables y espacio de retorno — r169

3 de diciembre de2026, Colombia. Reloj observado05:50:28UTC =00:50:28Bogotá. Solo Finanzas Personales. HEAD remoto/fetch `c74fe0676cdfb357ee31c5ff01c72719a6636d9f`, árbol `1995f110c23e2087d5822621e93883b3d489c993`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r168 revisados; no AGENTS.md encontrado en checkout ni ancestros consultados. Fetch/merge-tree con base confirman el mismo árbol sin conflicto de contenido. Sin rebase/cambio de base por mergeable:false del conector.

## Bloque y alcance

Un bloque funcional de lectura/admisión/conservación del ciclo de metas: completar presupuesto BSON del diario y reservar capacidad para restaurar retiros vigentes. Sin ese espacio, limitar solo bytes actuales podría permitir un retiro cuyo retorno excediera la capacidad de lectura. No se eliminan eventos ni se confunde reserva de almacenamiento con dinero. Reservas financieras, aportes/liberaciones de fondos siguen pendientes.

El lector r168 incorpora tipo CICLO: raw BSON por usuarioId/ObjectId en snapshot activo, orden secuencia, límite5001, batch1/maxTimeMS5000; máximo5000 eventos y16MiB de bytes físicos. Rechaza exceso antes de deserializar la siguiente fuente y nunca confirma un prefijo. Cierra cursor en éxito/límite/error; cierre fallido invalida lectura. ORIGINALES/RECIBOS mantienen500/8MiB por conjunto. Una WeakMap transitoria liga cada array leído a su medida física; arrays construidos en pruebas/llamadores internos usan cálculo BSON, sin atribuirlo como medida física de servidor.

## Admisión y retorno

Nuevo capacidadCicloMetaPersonal.service. Para cada meta retirada calcula una cota de un evento futuro RESTAURACION: tamaño BSON del contenedor con original y proyección canónicos más16KiB de margen para campos de evento, IDs/hash, solicitud/motivo, auditoría y overhead del esquema vigente. El original y la proyección de una retirada no cambian por corrección: el ciclo ya exige restaurarla antes de corregir. No se incorpora editable al evento, aunque incluirlo en la cota es conservador.

| Acción | Condición antes de INSERT y tras releer persistencia |
| --- | --- |
| Corrección/adopción | Bytes nuevos reales/propuestos más cotas de todas las retiradas no superan16MiB. No pueden consumir el espacio de retorno de otra meta. |
| Retiro | Además del evento nuevo, debe caber la cota de restauración de la nueva retirada y las ya existentes. Se conserva el límite de cantidad que también reserva un evento de retorno. |
| Restauración | Evento dentro de su propia cota, bytes actuales/nuevos dentro de16MiB y reserva de las otras retiradas conservada. Consume su espacio sin duplicar eventos ni reescribir fuente. |
| Déficit histórico de reserva conservadora | Puede existir antes de este control. Restaurar puede proceder si el evento cabe y no empeora bytes+reservas respecto del estado anterior; no se exige aumentar previamente una cota conservadora ya deficitaria. Nuevas correcciones/retiros/adopciones no pueden aprovechar esa excepción. |

Se asigna _id al nuevo evento antes de medir, sin cambiar el algoritmo de hash histórico (que ya excluía el _id asignado por Mongo). Se conserva el cursor por propietario y su conflicto transaccional. La comprobación previa evita un INSERT que ya excede capacidad; después se releen diario/proyección/cursor y se repite la admisión con bytes físicos persistidos. Una discrepancia o cierre fallido revierte evento y revisión de cursor, manteniendo fuentes anteriores.

No se promete restauración garantizada: cuentas/dinero no intervienen en este ciclo declarado, pero índices/permisos/red/corrupción o históricos ya fuera de16MiB pueden bloquear. Los históricos que exceden lectura se conservan y requieren ampliación auditada/recuperación explícita; no se reparan borrando. Antes de producción se debe inventariar capacidad y reservas de todos los históricos reales. Un cambio futuro de esquema/auditoría debe mantener o revisar la cota; se comprueba también el tamaño del evento de restauración solicitado y la capacidad persistida, sin confiar en una estimación sola.

## Integración, compatibilidad y límites

Todas las lecturas del contexto de ciclo (creación, listado, confirmación, historial y resumen) pasan por el lector acotado. El límite de5000 eventos/1000 revisiones por meta y el cupo de cantidad para restaurar se mantienen. No cambian contrato3 del resumen, rutas, esquema físico, hashes, colecciones/índices/roles, política29, backupV35/48 o lecturaV34/47. No requiere migrar ni mutar originales. Sin cambios de frontend/caché.

La capacidad se mide por conjunto, no como presupuesto global de todo el módulo: originales8MiB, recibos8MiB y ciclo16MiB. maxTimeMS es plazo del servidor por consulta; no limita selección/red ni CPU total de verificación/canonización. batch1 no impide recibir el documento que cruza el límite antes de rechazarlo. No acredita escala o recuperación operativa, ni protege contra un administrador que reescriba/trunque toda la evidencia de forma coherente. #407/custodia independiente y permisos reales siguen pendientes.

## Evidencia local y ensayo real pendiente

`node --test test/finanzas-personales/capacidadCicloMetaBytes.test.js test/finanzas-personales/metasPersistidas.test.js test/finanzas-personales/lecturaFuentesMeta.test.js test/finanzas-personales/cicloMetaPersonal.test.js`:44/44, cero fallos/omisiones/cancelaciones,1616.619643ms.

Trece pruebas nuevas: límite físico16MiB/byte adicional; fila5001 sin prefijo; retiro en frontera de bytes más reserva; corrección/adopción sin consumir retorno ajeno; restauración dentro de cota y rechazo de exceso; déficit histórico conservador que puede reducirse; restauración real de servicio con motivo Unicode/clave larga; persistencia sobredimensionada con rollback; consumo único y replay; otra meta mantiene su reserva; diario lleno rechazado antes de INSERT; error de cierre del cursor después de insertar impide commit y conserva estado anterior; error externo con statusCode422/503 redactado como503. Solo los errores marcados internamente por el lector conservan su mensaje seguro, no cualquier error externo con un código reconocido. Servicios/modelos reales con driver/rollback simulados; sin atribuir ejecución de Mongo distribuido.

Suite completa `node --test test/finanzas-personales/*.test.js`:1805 casos,1796 aprobados,9 omitidos,0 fallos/cancelaciones,26012.148832ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3878.812515ms. Sintaxis de capacidad/helper y diff --check correctos. Omisiones externas no son aprobaciones.

El helper Mongo autorizado prepara retiro/restauración con lecturas raw en snapshot y comprueba bytes+reserva dentro del presupuesto tras retirar y reserva cero después de restaurar. Mantiene las comprobaciones existentes de original/caja/replay. Marcador `FP_META_CICLO_BSON_RESERVA`. **Preparado, no ejecutado aquí**; las fronteras y fallos se acreditan solo localmente hasta obtener CI/Mongo real. No hay cambios de datos productivos ni limpieza de históricos.

## Bloqueos y siguiente paso

Actions REST del padre exacto sin filtro de evento devuelve total_count0/workflow_runs vacío, causa desconocida. CI remota pendiente; exigir3workflows/13jobs y Mongo110/Chromium33 sin fallos/omisiones/cancelaciones del SHA publicado y marcador nuevo. No hay dispatch autenticado disponible; falta ejecución autorizada sobre HEAD exacto y evidencia de resultados. No se desactiva gate ni se modifica base/estado/costos para simular preparación.

1. Al retomar, revisar informe/matriz, instrucciones, HEAD/base,389/407 y CI exacta; lease y alcance personal.
2. Implementar reserva/aporte/liberación **financiera** con cuenta propia e importe/consentimiento exactos, eventos append-only, recibos GET e idempotencia, transacción y serialización con otros usos de caja. Descontar disponible una vez sin reducir patrimonio por una simple reserva ni derivar fondos de acumulados declarados. Este bloque reserva bytes, no dinero.
3. Obtener CI/Mongo con marcadores r166–169 y pruebas reales de interfaz380/1280/Safari/dispositivos, copia/archivo/recuperación. Revisar presupuesto global de transporte/tiempo/CPU y capacidad real de históricos sin podas.
4. Completar #407/custodio/anclas/auditoría independientes reales, backups completos durables/retención/accesos/credenciales administrativas separados, restore aislado con métricas/RPO-RTO; roles/índices/validadores/migración/configuración, seguridad/concurrencia/carga/compatibilidad e informe final. No inventar certificaciones ni garantías absolutas.

Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas ni gastos nuevos. La aceptación global y producción siguen pendientes.


## Publicación y checkpoint r169

Código `a6a2cc34dc688295878f1068460183a3ef81c0fb`; padre `c74fe0676cdfb357ee31c5ff01c72719a6636d9f`; árbol `141dd9da554e78157e9c4db5e8a53616d58cdba5`, idéntico al índice local probado. Siete archivos personales explícitos; publicación fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre05:55:51UTC (00:55:51Bogotá), Actions REST por SHA de código sin filtro de evento: `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultado/métricas/plan; su SHA se obtiene del HEAD remoto/mensaje, sin autorreferencia circular. Exigir CI propia del checkpoint al retomar. #407/custodia/operación siguen pendientes, sin Render ni datos reales. Siguiente: reserva/aporte/liberación financiera con cuenta/evento/recibo y coordinación de caja; este lote reserva capacidad de retorno, no dinero.
