# Fuentes originales de recibos: huellas por cursor BSON — V81, r177

## Estado y alcance

3 de diciembre de 2026, Colombia. Padre remoto `7af30eb21d5d519cf1181c4a5286106578be1777`, árbol `3b6e9a8cfda189479c8d00b184147617ee61933c`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones, matriz y checkpoint r176 revisados; no AGENTS.md encontrado en checkout/ancestros. Fetch confirma padre; merge-tree contra base sin conflictos. El SHA publicado queda en checkpoint descendiente.

Un bloque funcional: crear y verificar recibos de revisión de ingresos de trabajo ahora calculan huellas de fuentes originales mediante cursor nativo BSON raw acotado. Se reemplazan ambas materializaciones toArray del servicio de recibos. No cambia la fórmula histórica SHA256(JSON.stringify(canonSeleccion(documento completo))). Cifrado, keyVersion, auditoría y campos desconocidos del documento completo siguen formando parte de la huella, pero nunca salen del nuevo lector: devuelve solo id/hash. No cambia esquema, hashes guardados ni movimientos. No reemplaza todas las lecturas de transacciones del módulo.

## Criterios de aceptación del bloque

1. Exigir identidad válida, IDs propios explícitos/únicos, máximo5000 y snapshot activo antes de consultar. Capturar identidad/IDs antes de esperar. Selección vacía comprobada devuelve vacío conocido sin consultar.
2. Consultar por usuario ObjectId e IDs, orden _id, índice nativo _id_, raw:true, batch1, máximo5001 y maxTimeMS5000. Admitir hasta5000 fuentes/16MiB sumados de BSON raw; comprobar presupuesto antes de deserializar cada fuente. Nunca confirmar prefijo o subconjunto incompleto.
3. Verificar _id/usuarioId ObjectId, pertenencia, ausencia de repetidos y completitud. Fuente faltante o hash distinto produce409; exceso422; fallos externos, BSON inválido o cierre fallido503 redactado. No adoptar statusCode/mensaje privados de errores externos.
4. Cerrar todo cursor obtenido, incluso fallo durante su configuración; no publicar huellas si falla el cierre. Creación no inserta recibo tras fallo; verificación no repara ni escribe fuentes. Integrar ambos caminos y conservar salida histórica sin datos privados ni certificación de estado financiero actual.
5. Validar casos normales/fronteras/fallos e integración, preparar ensayo de transacción Mongo autorizado y documentar resultados/omisiones. Publicar únicamente Finanzas Personales con árbol exacto/lease. CI remota exacta y aceptación global siguen exigidas.

## Implementación y pruebas

Nuevo `services/huellasFuentesRevisionTrabajoPersonal.service.js`, consumido por `reciboRevisionTrabajoPersonal.service.js` en crear/verificarFuentes. El cursor se conserva antes de configurarlo para cerrarlo ante excepción del builder. Solo se retienen huellas, conjuntos de IDs y el documento en procesamiento; no lista completa de originales. Deserialización nativa sin normalizar o reescribir históricos; comparación posterior del recibo conserva409 ante adulteración. Verificación de compensaciones/cadena actual permanece intacta y no se elimina ningún gate.

Trece pruebas nuevas en `test/finanzas-personales/huellasFuentesRevisionRaw.test.js`: equivalencia de hash histórico con BSON Double y campos privados, entrada/snapshot/duplicados/capacidad, captura de IDs, ausencia sin prefijo confirmado, filas ajenas/no solicitadas/repetidas/tipos inválidos, fronteras16MiB/byte adicional y5000/5001, errores externos422 redactados como503, cierre fallido tras éxito/ausencia/exceso, fallo de configuración, creación/verificación/salida sin datos privados, fallo sin INSERT y detección de fuente alterada sin reparación. Los buffers originales permanecen intactos; fixtures prohíben toArray. Sesión/cursor/persistencia son simulados: no acreditan Mongo ni rollback real.

Grupo dirigido de dos archivos:16/16 aprobadas,0 fallos/omisiones/cancelaciones,1235.624274ms. Suite `node --test test/finanzas-personales/*.test.js`:1898 casos,1889 aprobados,9 omitidos,0 fallos/cancelaciones,25397.842046ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3702.757525ms. Sintaxis de servicios/helper y git diff --check correctos. Las omisiones no son aceptación ni pruebas externas acreditadas; tiempos locales no son garantía de rendimiento/escala.

Helper Mongo `test/finanzas-personales/helpers/reciboRevisionTrabajoAutorizado.js` añade marcador `FP_REVISION_FUENTES_CURSOR_RAW`. Envuelve solo los cursores raw de transacciones mientras ejecuta POST/GET del fixture: cierra cursor real y simula error posterior. Exige503 redactado, fotografía financiera completa sin cambios (compensación/cursor/outbox/recibo revierten en POST), GET sin alteraciones y recuperación posterior del mismo hash. Restaura el método en finally; conserva concurrencia/replay/aislamiento y los ensayos existentes de adulteración administrativa en datos sintéticos aislados. **Preparado, no ejecutado en Mongo aquí**. Nunca ejecutado en producción ni usado para borrar o reparar usuarios.

## Compatibilidad, privacidad y límites

Se mantiene la semántica del cursor nativo anterior: hash del documento completo deserializado con valores BSON, incluidos _id/campos privados. No se proyectan esos campos antes del hash porque invalidaría recibos anteriores; tampoco se devuelven documentos originales al llamador/UI. La consulta general de caja con Mongoose y select:false permanece como estaba; no se sustituye por documentos nativos sin proyección privada. _id_ es índice nativo de Mongo; debe comprobarse comportamiento/explain/permisos en el entorno real.

El presupuesto es por lectura de fuentes de este recibo, no global entre consultas, ni medición de disco/índices/transporte comprimido. El documento que cruza el límite ya fue recibido; raw puede expandir memoria/CPU durante BSON/JSON/hash. maxTimeMS no es deadline global. El resultado conserva hasta5000 hashes, no memoria constante del proceso. No se promete latencia o recuperación garantizada.

La admisión del recibo nuevo y su verificación usan el mismo presupuesto; no se inserta un recibo cuando su lectura falla. Fuentes originales de otros flujos aún pueden crecer fuera de capacidad; recibos históricos superiores a16MiB quedan conservados pero no confirmados por este lector, requieren inventario y ampliación auditada. No aplicar en producción antes de inventariar históricos y coordinar admisión con todos los escritores; no podar, modificar hashes ni aceptar prefijos para eludirlo.

El subconjunto de compensaciones del recibo todavía usa Mongoose find con hashes y requiere presupuesto propio; después se verifica la cadena completa por consultaCompensada. La búsqueda del propio recibo/selección y su historial también materializan documentos: pendientes de inventario/capacidad antes de ampliar alcance. Fuentes originales de caja/períodos/legado/cuentas/préstamos y presupuesto total siguen pendientes. Reservas de ahorro/aportes/liberaciones financieras no se implementan con este límite de almacenamiento.

## Bloqueos y plan recuperable

Actions REST exacto del padre sin filtro de evento devuelve total_count0,workflow_runs[]. Causa desconocida, sin dispatch nuevo disponible ni run exacto fallido para reintentar. No modificar base/estado/workflows/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque local auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos; requiere entorno autorizado o diagnóstico del operador. No acredita índices/roles/backup/restore. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan compatibilidad Node20/Render ni capacidad de un millón de usuarios.

1. Retomar instrucciones/informe/matriz y HEAD/base/389/407/CI exacta, comprobar lease. Ejecutar Mongo r170–177 autorizado; verificar raw/_id_/cierres, rollback real, hashes históricos y compatibilidad operativa.
2. Acotar subconjunto compensatorio y lectura del propio recibo sin quitar verificación de cadena completa; inventariar históricos/fuentes/campos privados, presupuesto global y todos los escritores antes de endurecer otras lecturas. Auditar cierre ante configuración fallida en los demás lectores compartidos.
3. Completar reservas/aportes/liberaciones financieras de metas coordinadas con todos los escritores de caja, importes exactos, consentimiento, eventos append-only, idempotencia/recibos/transacción. No inferir fondos del acumulado declarado ni duplicar descuentos del Disponible Hoy.
4. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, UI380/1280/Safari/dispositivos, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente. Tarea activa con trabajo independiente; sin merge a feature/main, Render parcial, cambios Empresarial/Blushéa, información real, borrados/restauraciones destructivas, servicios nuevos o costos. No inventar certificaciones, superioridad absoluta ni garantías de pérdida imposible. GitHub publicado es distinto de producción desplegada/verificada.

## Publicación y checkpoint r177

Código `88dab0da79cb0d8195ad4161126ded4ef5b987a6`; padre `7af30eb21d5d519cf1181c4a5286106578be1777`; árbol `a6bd5fcb441ea347eb8d5c8a4e9cda7011d6b74d` idéntico al índice local probado. Seis archivos personales explícitos, fast-forward con lease en integración; PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a13:54:23UTC /08:54:23Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. CI remota no acreditada como verde. Este checkpoint documental descendiente conserva resultados/criterios/plan; su SHA se consulta en HEAD remoto/mensaje del commit y exige CI propia. Mongo/#407/custodia/operación pendientes, sin Render. Siguiente: subconjunto compensatorio/recibo propio, cierre ante configuración fallida en otros lectores, inventario de históricos/fuentes/admisión y presupuesto global; reservas financieras de metas aún pendientes.
