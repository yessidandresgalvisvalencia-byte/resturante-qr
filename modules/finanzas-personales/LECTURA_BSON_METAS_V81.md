# Metas: lectura BSON con capacidad verificable — r168

2 de diciembre de2026, Colombia. Reloj observado3 de diciembre04:50:04UTC =2 de diciembre23:50:04Bogotá. Solo Finanzas Personales. HEAD remoto/fetch `a3a1596ae8c924a6885ae0af4ffabe47718ad3ce`, árbol `437d2f99711e1f011f0bb3de2d9475d22e312764`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r167 revisados; no AGENTS.md encontrado en checkout ni ancestros consultados. Fetch/merge-tree con la base devuelven el mismo árbol del padre sin conflicto de contenido; no se cambia base ni historia por mergeable:false del conector.

## Prioridad y bloque funcional

Antes de añadir fuentes financieras de reserva, se cierra el pendiente de capacidad de lectura de **originales y recibos de creación de metas**. Sus consultas anteriores limitaban cantidad pero cargaban todos los documentos sin un presupuesto de bytes. El alta podía superar una capacidad razonable aun sin alcanzar500 fuentes. La relectura transaccional r166 permite rechazar ese estado antes de commit, sin recortar ni limpiar información.

Un bloque de conservación/lectura/inserción segura implementado e integrado: lector BSON acotado, validación de propietarios/tipos/cierre, uso en altas/ciclos/resumen y rollback al cruzar el presupuesto persistido. No se presenta como reserva de dinero implementada. Reservas/aportes/liberaciones financieras siguen pendientes.

## Contrato y aceptación

| Criterio | Comportamiento |
| --- | --- |
| Alcance | Nuevo lecturaFuentesMetaPersonal.service para ORIGINALES de meta y RECIBOS de creación; dueño canónico del servidor, sesión con transacción activa. No acepta filtro/propietario arbitrario de cliente. |
| Capacidad | Máximo500 documentos y8MiB de BSON por conjunto. Originales y recibos se miden por separado, no como un presupuesto global de todo el contexto. Ocho MiB alinea originales con la revisión de fuentes existente. |
| Consulta | Driver nativo, filtro por userId/usuarioId ObjectId, raw:true, orden _id descendente o secuencia ascendente, límite501, batchSize1 y maxTimeMS5000. Reutiliza índices/privilegios ya requeridos; no crea ni elimina índices. |
| Verificación | Suma raw.length antes de deserializar. Rechaza fila501 o byte excedente sin confirmar prefijo. Exige Buffer BSON, _id ObjectId y propietario coincidente; conserva Date/ObjectId y campos originales sin coerción de importes. |
| Errores | Fuera de capacidad422, lectura/ámbito/tipo no verificables503. Apertura/iteración/cierre redactados; no se filtran errores internos ni documentos parciales. Un cierre de cursor fallido invalida incluso una lectura correcta. |
| Cierre | finally cierra cursor en éxito, límite o error. No elimina documentos para cumplir capacidad ni devuelve los primeros500 como si fueran todo. |
| Fuentes ya cargadas | verificarMetas aplica también presupuesto BSON calculado sobre los documentos recibidos, como defensa de llamadores internos. Esa medida recalculada no se atribuye como bytes originales del servidor; los caminos normales leen BSON raw. |
| Inserción | El alta r166 relee fuentes y recibos realmente persistidos dentro de la misma transacción. Si la nueva fila hace cruzar8MiB, falla422 y revierte nueva fuente/recibo/cursor. Los originales previos quedan intactos. |

## Integración y límites reales

Creación/listado/confirmación y contexto de ciclo leen originales mediante leerFuentes exportado. La verificación de recibos usa el lector raw. Resumen HTTP usa la misma lectura antes de contexto/cadena; conserva contrato3, cálculo de caja y distinción entre liquidez y reserva. El mock de sesión secuencial se adapta a esa frontera compartida y conserva comprobaciones de orden, reintento y fallos sin resultado parcial.

No cambian hashes, modelos, rutas, permisos, política29colecciones, backup financieroV35/48 o compatibilidadV34/47; no hay migración ni reescritura. Los legados que exceden capacidad se conservan y requieren ampliación de lectura/recuperación explícita, no limpieza automática. Aún no hay archivo de fuentes del servidor que permita evadir límites conservando verificabilidad; no se anuncia como disponible.

Este bloque **no** acota en bytes el diario de eventos de ciclo (sigue con límite5000), ni introduce un presupuesto total de red/CPU/tiempo. batch1 limita la entrega por lotes; el driver todavía puede recibir el documento que cruza el límite antes de rechazarlo. maxTimeMS es por consulta de servidor, no garantía del tiempo de selección/conexión/red ni de toda la transacción. No certifica escala, seguridad absoluta o recuperación garantizada. Los originales/recibos no cambian al retirar/restaurar metas; este presupuesto no consume ni sustituye la reserva de cantidad de eventos para restaurar retiros.

## Pruebas y evidencia

`node --test test/finanzas-personales/lecturaFuentesMeta.test.js test/finanzas-personales/metasPersistidas.test.js test/finanzas-personales/resumenHttpSesion.test.js test/finanzas-personales/resumenSinReservasInventadas.test.js`:35/35, cero fallos/omisiones/cancelaciones,800.262931ms.

Diez pruebas nuevas: filtro/sesión/orden/raw/batch/plazo/cierre y conservación BSON; límite exacto8MiB y byte adicional rechazado antes de deserializar; bytes UTF8 distintos de longitud UTF16; fila501 sin prefijo; BSON/tipo/dueño inválidos; apertura/iteración/cierre y errores combinados redactados; entrada/snapshot inválidos sin consulta; presupuesto de fuentes ya cargadas sin mutación; cruce de presupuesto de originales durante alta con rollback; cruce de recibos durante alta conservando fuentes/cursor previos. Usa servicios/modelos reales con adaptadores de persistencia y rollback simulados.

Suite completa `node --test test/finanzas-personales/*.test.js`:1792 casos,1783 aprobados,9 omitidos,0 fallos/cancelaciones,27267.718652ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,4425.715293ms. Sintaxis del lector/helper y diff --check correctos. Omisiones externas registradas, no aprobaciones ni evidencia de Mongo real.

Helper Mongo autorizado de creación prepara fuente sintética cerca del límite mediante INSERT administrativo en base aislada, luego exige422 al cruzar con un alta y comprueba legado idéntico, un original, cero recibos y cero cursor nuevos. Marcador `FP_META_BSON_ACOTADO`. **Preparado, no ejecutado aquí**; se conservan los ensayos previos y no se cambia el conteo de declaraciones de pruebas para aparentar cobertura. No se toca producción ni se hace restore/borrado destructivo.

## CI y plan de continuidad

Actions REST del padre exacto sin filtro de evento devuelve total_count0/workflow_runs vacío. Causa desconocida, CI remota pendiente. Cada SHA publicado exige sus3workflows/13jobs y Mongo110/Chromium33 sin fallos/omisiones/cancelaciones, con marcador nuevo. No se hereda verde de ancestros ni se desactivan gates. Falta ejecución autorizada de workflows sobre HEAD exacto; no hay dispatch autenticado disponible aquí.

1. Revisar informe/matriz, instrucciones, HEAD/base/389/407 y CI real al retomar; mantener lease y scope personal.
2. Implementar reserva/aporte/liberación financiera explícita con cuenta propia, importe exacto y confirmación. Requiere evento append-only y recibo GET, transacción y serialización con otros usos de caja, descuento de disponible una sola vez sin reducir patrimonio por una simple reserva, reversos/restauración idempotentes. No derivar saldo reservado del acumulado declarado; no considerar el contrato3 como implementación de esos fondos.
3. Completar presupuesto de bytes/tiempo y capacidad de restauración del diario de ciclo de metas sin podar historial. Obtener CI/Mongo con marcadores r166–168, UI real380/1280/Safari/dispositivos y pruebas operativas de copia/archivo/recuperación.
4. Cerrar #407 solo con custodia/anclas/auditoría independientes reales; backups completos durables, retención, accesos/credenciales administrativas separados, restauración aislada con métricas/RPO-RTO; roles/índices/validadores/migración/configuración, seguridad/concurrencia/carga/compatibilidad e informe final. No afirmar evidencias externas inexistentes.

Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue Render parcial, datos reales, operaciones destructivas ni costos nuevos. La aceptación global y producción siguen pendientes.


## Publicación y checkpoint r168

Código `97e290416b09ea55db019298fa6cc446e1cf3a4b`; padre `a3a1596ae8c924a6885ae0af4ffabe47718ad3ce`; árbol `624020eaa5a87b522dc33bb69ea1960da495c212`, idéntico al índice local probado. Diez archivos personales explícitos; publicación fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre04:52:49UTC (2 de diciembre23:52:49Bogotá), Actions REST por SHA de código sin filtro de evento: `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultado/métricas/plan; su SHA se obtiene del HEAD remoto/mensaje, sin autorreferencia circular. Requerir CI propia del checkpoint al retomar. #407/custodia/operación siguen pendientes. Sin Render/datos reales. Siguiente: reserva/aporte/liberación real con cuenta/evento/recibo y coordinación de caja, más capacidad verificable del diario de ciclo; no convertir acumulado declarado en saldo reservado.
