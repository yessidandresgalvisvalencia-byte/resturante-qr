# Revisión de vínculos Outbox/consumo del respaldo restaurado — r226

Corte: 10 de diciembre de2026 (Colombia). Un bloque funcional de recuperación: informe agregado de los vínculos entre Outbox y marcas de consumo incluidas en el respaldo, después de contrastar el destino aislado con ese archivo. No resuelve una cola, ejecuta handlers ni autoriza republicar.

## Estado, instrucciones y plan

HEAD real inicial #389:486ff14726be85fe08a8bdfdbefb5e2babdee379; árbold475f930e57913cd450cb63b6cdce05bb13ba98d confirmado por GitHub y coincidente con índice local. PR abierto/no fusionado; integration/fp-hormiga-clasificacion-credito-v81 sobre feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]; no CI verde verificable y causa sin demostrar.

Revisados instrucciones del usuario, README raíz/módulo, matriz/r225, respaldo/archivo/lector/cuarentena, publicador, consumidor y catálogo. Sin AGENTS.md en checkout. GastoInteligentePersonal/fechas y condiciones estrictas constan resueltos en antecedentes; no se cuentan de nuevo.

Plan completado: diagnóstico puro sobre BSON del respaldo, verificación del fingerprint real del consumidor y clasificación conservadora; integración con reverificación/CLI existentes sin consultas o escrituras adicionales; pruebas de casos compatibles/fallidos/antiguos/duplicados y preservación; fixture físico preparado; publicación y checkpoint con lease.

## Comportamiento e integración

services/revisionOutboxRestauradaPersonal.service.js exporta diagnosticar(payload) para uso interno con payload ya autenticado/validado. No autentica un archivo por sí sola ni recibe solicitudes HTTP. El servicio de reverificación r223/r224 lo llama únicamente después de verificar privilegios de lectura, snapshot BSON exacto, índices, catálogo y guardia. Su salida aparece como revisionOutbox dentro de FP_VERIFICACION_ENSAYO_RESTAURADO_V1; el comando reverificar-ensayo existente la devuelve sin credenciales ni contenido financiero.

No se modifica diagnosticarOutboxPersonal de la base operativa: sigue rechazando cuarentena. El nuevo informe no elude ese bloqueo, lee la copia ya autenticada que acaba de ser contrastada con el ensayo. No se conecta a la base activa, no compara contra un consumidor externo ni vuelve a ejecutar efectos.

| Criterio | Resultado |
| --- | --- |
| Fingerprint original | Reconstruye exactamente el evento que el publicador entrega al bus: eventId, usuarioId, aggregateId, payload y eventName. Reutiliza preparar del consumidor recuperable para su hash canónico, sin handler ni escrituras. occurredAt no altera ese fingerprint por la regla existente. No calcula ni transforma dinero. |
| Vínculo de usuario/nombre | Marca completa requiere eventId propio no ambiguo, mismo usuario y nombre, versión FP_CONSUMO_RECUPERABLE_V1 o FP_CONSUMO_MONGO_V1 y contenidoHash igual. Otro dueño, tipo o payload nunca cuenta como compatible completo. |
| Finalización observada | Exige COMPLETADO, fecha Date válida no posterior a fin del respaldo y leaseId/reclamadoEn null. ERROR/PROCESANDO, fecha ausente/futura o lease activo se clasifican incompletas. No se recupera una concesión vencida ni se cambia un marcador. |
| Claves ambiguas | Duplicación de eventId global en Outbox o consumidor/eventId en marcas nunca se resuelve eligiendo el primero. Se cuenta por filas, sin sobrescribir o borrar. Evento desconocido/inválido no produce un vínculo compatible. |
| Clasificación disjunta | Cada marca queda en una categoría: inválida, duplicada, sin evento Outbox incluido, evento ambiguo/inválido, vínculo incompatible, legacy/sin versión, hash incompatible, incompleta o compatible completada. La suma coincide con total de marcas. Sin evento incluido no se afirma corrupción: puede proceder de emisión directa u otra historia fuera de la copia. |
| Ausencias honestas | Versiones antiguas sin fin_eventos_procesados_personal devuelven marcasIncluidas:false y marcas/clasificacion/contadores de vínculos null. Colección incluida vacía da0. No se convierte una colección ausente en un historial vacío demostrado. Outbox faltante/duplicada o BSON ilegible/capacidad excesiva rechaza sin informe parcial. |
| Agregación privada | Solo versión/corte/cantidades/categorías: eventos inválidos/duplicados, PUBLICADO observado, eventos sin marca por id identificable, eventos con alguna marca compatible completa y PUBLICADO sin esa marca. No devuelve usuarioId, eventId, payload, hashes de contenido, credencial o documento. |
| Sin autoridad operativa | requiereRevisionOperativa:true siempre. consumidoresEsperadosVerificados, autorizaRepublicar, habilitaProduccion, certificaEntrega y certificaEstadoActual son false, también cuando no hay anomalías o la copia está vacía. Una marca compatible no certifica todos los consumidores esperados. |
| Conservación y recursos | Solo deserializa BSON privado y usa contadores/mapas. No toca buffers originales, marcas, guardia, estados de Outbox, índices, caja, tokens o derechos. Máximo5000 filas por colección y16MiB raw entre ambas, además de límites/autenticidad del respaldo existente. Sin poda ni reparación. |

Estados como PUBLICADO son observaciones de la copia, no prueba de entrega de dispositivo ni garantía de efecto externo. Una marca compatible es coincidencia estructural/de contenido dentro del respaldo. No verifica firma/ancla independiente, historial completo ni que la marca no haya sido falsificada antes de capturar el archivo.

## Evidencia ejecutada

- Ocho casos nuevos en test/finanzas-personales/revisionOutboxRestauradaPersonal.test.js: hashes reales de ambos consumidores, dueño/nombre/payload distintos, legacy/incompletas/fechas/leases, claves duplicadas incluso entre usuarios, ausencia/evento inválido, formatos viejos/colección vacía, clasificación exhaustiva y BSON/manifiesto/capacidad rechazados.
- Integración de verificarEnsayoRestauradoPersonal comprueba revisionOutbox en reverificación real del servicio con snapshot Mongo simulado y en archivo privado autenticado. La fila sintética malformada del fixture se informa inválida, sin rechazar falsamente la coincidencia de bytes ni autorizar efectos.
- Dirigidas: revisionOutboxRestauradaPersonal, verificarEnsayoRestauradoPersonal, reverificarEnsayoOperativoPersonal, recuperacionCuarentenaPersonal y consumidorRecuperablePersonal:47 aprobadas,0 omitidas/fallos/cancelaciones;3721.599545ms.
- Módulo completo:2417 casos,2408 aprobados,9 omitidos,0 fallos/cancelaciones;29323.857219ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3023.472746ms.
- Sintaxis de servicios/helper y git diff --check aprobados. Local Node24.22.3; Node20/Render no verificado.
- Helper respaldoFinancieroAutorizado prepara marcador FP_REVISION_OUTBOX_RESTAURADA_V1, conteos iguales al archivo, categorías exhaustivas y banderas no operativas; el flujo existente contrasta guardia/fuentes intactas. NO ejecutado físicamente.

Pruebas con BSON/cifrado/servicios reales y Mongo simulado; no acreditan permisos físicos, JWT real, navegador/dispositivo, custodia externa ni recuperación productiva.

## Límites y pendientes de recuperación

La API interna supone payload ya autenticado/validado; sus comprobaciones de estructura/capacidad no sustituyen AES-GCM/manifiesto. fin del respaldo es el corte usado para comparar fechas de marca, no una atestación externa del reloj o del momento real de entrega.

Se cuentan eventos con al menos una marca completa compatible, sin afirmar que existan todos los receptores actuales ni sus efectos/destinatarios. Se incluyen todos los usuarios de la copia autorizada en contadores, sin API pública o lectura de producción. Marcas legacy, ausentes o inválidas requieren revisión; ninguna condición genera reenviar, borrar, completar un marcador o seleccionar un documento conflictivo.

El informe se obtiene del archivo cuyo destino coincidía en el snapshot contrastado; no acredita que la base permanezca igual después. No reconcilia efectos fuera de Mongo ni marcas posteriores a captura. Falta procedimiento autorizado con evidencia de consumidores actuales/idempotencia, identidad/sesiones revocadas y derechos verificados antes de cualquier promoción. No se reduce a borrar guardia o renombrar cuarentenas.

Persisten Actions sin ejecuciones para SHA exacto; #407 y custodio/anclas/auditoría independientes reales; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; no repetir/eludir); navegador/dispositivos según ACEPTACION_RECUPERACION_BROWSER_V81.md; backup durable/retención/acceso/llaves, restore aislado-RPO/RTO reales; roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga y compatibilidad Node20/Render. Sin relajar gates, certificación externa ni garantías absolutas.

## Publicación y siguiente paso

Código publicado 8cde2a5ac958dd257054c6fa305b76f9a0f036d7, árbol1d20643cfef5077fb6ad664d78a92e7b5aac0ef3, padre486ff14726be85fe08a8bdfdbefb5e2babdee379. Siete rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 10 de diciembre de2026 a las03:50:14 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. El checkpoint documental hijo conserva evidencia sin autoidentificarse; consultar HEAD de #389 y su padre como código probado.

Revisar HEAD/base/instrucciones/CI al retomar. Ensayar en Mongo autorizado los vínculos y los avisos r225 cuando el entorno lo permita. Continuar reconciliación con evidencia de efectos actuales y procedimiento de identidad/sesiones/derechos antes de promover; obtener evidencias independientes e informe final antes de integración/despliegue.

Solo GitHub personal; sin merge a feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con continuidad sujeta a servicios/próximas ejecuciones.
