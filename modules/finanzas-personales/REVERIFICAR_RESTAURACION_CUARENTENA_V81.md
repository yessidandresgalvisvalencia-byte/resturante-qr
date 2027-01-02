# Reverificación posterior del ensayo restaurado — r223

Corte: 5 de diciembre de2026 (Colombia). Un bloque funcional de protección/recuperación: contrastar nuevamente un destino aislado con el mismo archivo cifrado autenticado, sin restaurarlo otra vez, reparar datos ni habilitar operación.

## Estado, instrucciones y plan

HEAD real inicial de #389:52a0b0ecb1f820110600b68d3db3f3b3ff8cf01a; árbol06e6ec45819105f4fba0615ffaf3ee0897723124, confirmado por GitHub y coincidente con índice local. Integration/fp-hormiga-clasificacion-credito-v81 sobre feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. PR abierto/no fusionado. #407 es issue abierto; cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]; causa no demostrada, no CI verde.

Revisados instrucciones del usuario, README raíz/módulo, matriz/r222, respaldo/política de recuperación, arranque en cuarentena y fixtures. Sin AGENTS.md en checkout. GastoInteligentePersonal/fechas y criterios estrictos constan resueltos en antecedentes; no se repiten como bloque.

Plan completado: API de reverificación de solo lectura con snapshot y controles de catálogo/índices/marca; integración con restaurador real en fixtures; rechazo de alteraciones y fallos; compatibilidad histórica, documentación y publicación con lease. No es procedimiento de promoción posterior a cuarentena.

## Uso y aceptación

El servicio services/respaldoFinancieroPersonal.service.js exporta verificarEnsayoRestaurado({uri,auth,archivo,clave}). Recibe el Buffer original cifrado, llave independiente de32 bytes y autenticación separada del destino. Lo debe invocar un operador autorizado en entorno de ensayo con la aplicación detenida y credencial de lectura: find de las colecciones del manifiesto y guardia, listCollections completo y listIndexes. No expone endpoint HTTP, lee variables de producción, imprime secretos ni abre conexiones automáticamente al importar el módulo.

Mantiene validarDestino: no NODE_ENV=production; solamente mongodb://127.0.0.1:27018/gruk_v81_restore_test_ seguido de16 hex, sin credenciales/query en URI; auth se pasa separado. El llamador debe verificar privilegios/segregación efectivos del lector; esta API no certifica roles ni custodia.

| Criterio | Comportamiento y evidencia |
| --- | --- |
| Archivo autenticado primero | Valida destino y AES-GCM/manifiesto antes de conectar. Captura Buffer propio del archivo y fija su SHA256 antes de awaits. Llave incorrecta/URI no dedicada no abre Mongo. No requiere vigencia de retención para leer un archivo histórico conservado. |
| Catálogo exacto | Deben existir únicamente guardia y destinos del manifiesto, con mapa de cuarentena por versión, sin nombres activos paralelos ni extras, vistas/opciones especiales/duplicados. UUID y nombres se contrastan antes/después. listCollections completo, authorizedCollections:false y maxTimeMS:5000; permiso insuficiente rechaza. |
| Guardia vinculada | En snapshot exige un único documento ensayo, hash exacto del archivo, estado de restauración verificado esperado, duración entera no negativa y mapa/habilitaProduccion:false coherentes. Campos extra, estado INCOMPLETO/APROBADO, otro archivo o mapa falso rechazan. Relee bytes de guardia fuera del snapshot y exige igualdad. No cambia estado ni marca aprobación. |
| Datos e índices | Snapshot/primary compara por colección conteo y SHA256 de BSON raw ordenado por _id contra manifiesto autenticado; índices completos normalizados, incluidos únicos/parciales, se contrastan antes/después. Documento alterado/faltante/extra, TTL, índice cambiado o catálogo/guardia cambiados impiden resultado. |
| Capacidad y recursos | Máximo5000 documentos por colección y16MiB raw totales, límite5001 y maxTimeMS:5000 por lectura; exceso rechaza sin truncar ni borrar. Cierra cursores/sesión/cliente. Fallos de permiso/lectura/cierre producen error genérico sin datos privados. Reintentos de snapshot reinician contadores. |
| Informe honesto | Devuelve FP_VERIFICACION_ENSAYO_RESTAURADO_V1, COINCIDE_CON_ARCHIVO_EN_CUARENTENA, hash/versión/cantidades y tiempo de verificación/edad del archivo. habilitaProduccion, certificaIntegridadFinanciera, certificaEstadoOperativo, certificaRpoProduccion y certificaCustodiaIndependiente son false. No expone documentos, identidad, hash de contraseña ni estado de token. |
| Compatibilidad | V36 conserva53 colecciones y cuarentena de Outbox; V37 conserva67; V38 actual68. No rellena modelos faltantes, cambia el formato cifrado ni modifica bytes originales. El arranque sigue rechazando todas las marcas de restauración aunque esta verificación coincida. |
| Integración | Pruebas capturan/cifran/restauran mediante servicio real y reverifican mismo destino con adaptador transaccional. Fixture Mongo autorizado prepara una segunda credencial read, comprueba informe, guardia/fuentes intactas y rechazo del destino parcial. Preparado, NO ejecutado físicamente. |

## Pruebas ejecutadas

- Diez casos nuevos en test/finanzas-personales/verificarEnsayoRestauradoPersonal.test.js: éxito posterior al restaurador, V36/V37, BSON alterado/faltante/extra/orden, guardia adulterada/incompleta/duplicada, catálogo/índices/TTL, cambios durante revisión, errores y cierres, retry con contadores estables, autenticidad/URI antes de conexión y exceso5001 sin poda.
- Dirigidas (archivo nuevo, recuperacionCuarentenaPersonal, baseOperativaPersonal, respaldoTarjetaPersonal y test/gruk/respaldo-financiero-personal):74 aprobadas,0 omitidas/fallos/cancelaciones;1743.552458ms.
- Módulo completo:2390 casos,2381 aprobados,9 omitidos,0 fallos/cancelaciones;25624.38866ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2866.991881ms.
- Sintaxis del servicio/helper y git diff --check aprobados. Local Node24.22.3; no acredita compatibilidad real Node20/Render.
- La ejecución ampliada detectó tres fallos previos en test/gruk/respaldo-financiero-personal.test.js, fuera de la selección actual de ci:personal: fixture rotulado V37 usaba COLECCIONES actuales (68) y una aserción del tamaño actual seguía en67. Se corrigió el fixture V37 con slice(0,67) y tamaño actual68; no se relajó validarContenido ni se cambió el alcance de formatos antiguos. La suite dirigida final aprueba los tres.

Las pruebas usan Mongo simulado y bytes BSON reales, cifrado AES-GCM y lógica de servicio reales. No son transacciones físicas ni prueba de permisos, durabilidad, RPO/RTO o auditoría independiente.

## Límites y protección de datos

No escribe, borra, renombra, crea índices/roles ni reenvía Outbox; no reejecuta restauración. Conserva archivo y destino incluso al fallar. No elimina marcas para arrancar, no reactiva identidades/sesiones/suscripciones/derechos ni considera una comparación de bytes autorización para promover.

El resultado es una observación limitada al manifiesto y snapshot; catálogo/índices se revisan antes/después, sin impedir cambios administrativos posteriores o cambios transitorios revertidos entre observaciones. No certifica invariantes monetarias, cadena/anclas, autorización de propietarios, eventos consumidos ni derechos actuales. Igualdad con un archivo también reproduce defectos que ese archivo contenga. maxTimeMS limita lecturas individuales, no el tiempo total; no implica capacidad para volumen productivo.

Requiere replica set para snapshot, escritores externos detenidos y permisos efectivos adecuados del operador. El ensayo preparado usa lector read distinto de la cuenta restauradora readWrite en una base sintética. No se han concedido permisos ni creado credenciales reales en esta ejecución. La reverificación no demuestra retención externa, separación efectiva de custodios o independencia de llaves.

Persisten bloqueo Mongo documentado en evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; no repetir/eludir), navegador/dispositivos físicos bloqueados según ACEPTACION_RECUPERACION_BROWSER_V81.md, #407/custodio/anclas/auditoría independientes reales, backup durable/retención/acceso/llaves y restore aislado con métricas reales, roles que nieguen UPDATE/DELETE de historial, índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga, compatibilidad Node20/Render y CI exacta sin runs. Gates intactos; sin certificación externa ni garantías absolutas.

## Publicación y siguiente paso recuperable

Código publicado 5269a10396ced579357d0f9845397b42c42643b6, árbolafda883182e8abd8e77146dbbff1af110ad44289, padre52a0b0ecb1f820110600b68d3db3f3b3ff8cf01a. Siete rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las06:47:24 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conservará evidencia sin autoidentificarse; su SHA se obtiene del HEAD de #389 y su padre identifica código probado.

Próxima ejecución: revalidar HEAD/base/instrucciones/pendientes/CI. Ensayar reverificación con lector Mongo real y prueba de recuperación/dispositivos cuando el entorno lo permita. Continuar procedimiento posterior a cuarentena con revocación de sesiones, validación de derechos y reconciliación Outbox, preservando fuentes; no reducirlo a renombrar colecciones o borrar guardia. Obtener evidencias independientes e informe final antes de integrar/desplegar.

Exclusivamente GitHub personal; sin merge a feature/main, Empresarial/Blushéa, Render, datos reales ni costos nuevos. Tarea activa con trabajo pendiente y continuidad sujeta a servicios/próximas ejecuciones.
