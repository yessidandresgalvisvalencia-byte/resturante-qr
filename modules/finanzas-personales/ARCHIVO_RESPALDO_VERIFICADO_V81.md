# Archivo local verificado de respaldos personales — r200

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de protección de información: captura cifrada → archivo privado exclusivo → lectura autenticada → sincronización local → recibo. Es una herramienta de desarrollo/operación pendiente de aceptación, no un servicio de backup independiente desplegado.

## Estado inicial e instrucciones

HEAD real de #389 `fe4ca70675ee99d28a7c54ec1f66d7dc77e84298`, árbol `59aac56be01b3265f92637d3ec5395bd7e1edc0b`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. Abierto/no fusionado, mergeable:false. No se supone vigente 649ccda. #407 es issue abierto, cuatro comentarios revisados, sin nuevas evidencias de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, informes r198/r199, respaldo/restaurador y fixture autorizado. Sin AGENTS.md encontrado en checkout; se conservan instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal ya constan resueltas en antecedentes y no se repite ese trabajo.

Plan: cubrir la falta de un archivador del módulo (crearRespaldo devolvía solo un búfer y el fixture usaba writeFile directo), impedir sobrescritura, comprobar bytes/cifrado/permisos y fallos antes del recibo, integrar captura/restauración y documentar límites. No tocar bases reales ni desplegar.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Archivo cifrado autenticado | archivoRespaldoPersonal autentica AES-GCM y manifiesto mediante descifrar antes de crear un archivo. Exige sobre canónico con los cinco campos existentes y base64 canónico, sin campos adicionales ni texto fuera del cifrado. Acepta solo Buffer de hasta32MiB, copia defensiva contra mutación del llamador y nombre calculado SHA256.gruk-backup, sin nombres personales ni llaves. Se mantienen límites internos de captura/versión V37. |
| Destino explícito privado | Exige directorio absoluto canónico existente, propietario UID actual y modo0700, sin alias/symlink; abre con O_DIRECTORY/O_NOFOLLOW y contrasta inode/dispositivo. Plataforma sin soporte POSIX requerido falla cerrada. No crea carpetas, cambia permisos ni busca una ruta alternativa. |
| No sobrescribir | Archivo nuevo O_CREAT/O_EXCL/O_NOFOLLOW, modo0600. Un objeto existente solo se acepta si es regular, propietario actual,0600, un enlace, hash/bytes/cifrado válidos. Symlink, hardlink, archivo corrupto/parcial o permisos ampliados se rechazan sin reparar ni borrar. |
| Confirmación después de verificación | Escribe, fsync del archivo, cierra, vuelve a leer/autenticar y compara bytes; sincroniza el archivo existente y el directorio antes del recibo. Un error de escritura/lectura/sync nunca devuelve verificado:true. Los mensajes públicos omiten rutas/credenciales/errores del sistema. |
| Reintento y concurrencia | Mismo paquete cifrado confirma el mismo objeto sin reescribir inode/mtime. Una carrera puede recibir rechazo mientras otro escritor completa: conservar paquete y reintentar con los mismos bytes. El rechazo no permite sobrescribir un objeto parcial. Prueba concurrente de ocho llamadas produce un único archivo y converge tras completarse. |
| Preservación ante fallo | No hay unlink, truncate, renombrado ni limpieza en el servicio. Un fallo parcial reserva el nombre y deja bytes disponibles para revisión autorizada; un objeto completo tras fallo de sync puede verificarse/sincronizarse de nuevo sin reescribir. No se guarda la llave junto al archivo. |
| Integración | capturarYArchivar usa crearRespaldo existente y devuelve recibo sin Buffer ni llave. verificarArchivo comprueba un SHA conocido con lectura autenticada. Fixture Mongo autorizado usa el archivador real y prepara FP_ARCHIVO_RESPALDO_V1, antes de restaurar desde el archivo releído. |

## Uso de la interfaz del módulo

No es una ruta HTTP pública ni un cron instalado. Un operador autorizado debe proporcionar un directorio privado existente sobre un volumen apropiado y la llave de32 bytes obtenida por un canal separado; no incluir la llave en argumentos de shell, logs ni repositorio.

- archivarRespaldo({directorio,archivo,clave}) guarda únicamente el paquete cifrado ya capturado. Conservar sus mismos bytes/SHA para resolver respuesta perdida. Devuelve sha256, bytes, versión, conteos, retenerHasta, repetido y banderas de límites; no devuelve datos personales.
- verificarArchivo({directorio,sha256,clave}) vuelve a autenticar el objeto conocido; no lo modifica ni certifica que siga disponible en el futuro.
- capturarYArchivar({directorio,cliente,base,clave,retenerHasta}) realiza una nueva captura consistente y la archiva. Repetir esta función crea una captura nueva con IV distinto y puede crear otro archivo: la idempotencia del archivado aplica a los mismos bytes, no a dos capturas separadas. Se conservan ambas, sin efectos en caja.

No se escribe un manifiesto lateral potencialmente desincronizado: retención/contenido están dentro del paquete autenticado, el nombre es su hash y el recibo es verificable por lectura. retenerHasta es una declaración de política, no una orden de borrar; archivos vencidos siguen siendo verificables/restaurables. No hay expiración ni limpieza automática. Un archivo parcial requiere investigación y decisión autorizada sobre una copia separada; no borrarlo para forzar un nuevo intento.

## Pruebas

- node --test test/finanzas-personales/archivoRespaldoPersonal.test.js test/finanzas-personales/recuperacionCuarentenaPersonal.test.js test/gruk/respaldo-financiero-personal.test.js —55/55 aprobadas,0 omisiones/fallos/cancelaciones;932.932157ms.
- node --test test/finanzas-personales/*.test.js —2201 casos:2192 aprobados,9 omitidos,0 fallos/cancelaciones;26943.69889ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3459.403222ms.
- node --check del servicio y fixture; git diff --check aprobados.

Diez pruebas nuevas utilizan archivos reales de datos sintéticos en directorios de ensayo privados: contenido cifrado y modo0600, reintento sin sobrescritura, captura→archivo→lectura→restaurador con Mongo simulado, archivos parciales, rutas/permisos/enlaces, clave errónea/archivo inválido/límite/campos extra o base64 ambiguo, corrupción posterior, ocho escritores y fallos de write/fsync de archivo/directorio y retención declarada vencida sin borrado. La inyección simula fallos de disco sin exponer sus mensajes. Solo las pruebas eliminan sus directorios sintéticos al terminar; el servicio no limpia archivos. El fixture de restauración Mongo autorizado queda preparado, NO ejecutado físicamente aquí.

## Límites y aceptación pendiente

fsync es una solicitud de sincronización al sistema local y no demuestra durabilidad del proveedor, resistencia a corte eléctrico, retención WORM, copia remota, acceso segregado ni custodio independiente. Las banderas certificaCustodiaIndependiente/certificaRetencionInmutable/certificaRpoProduccion siguen false. Un SHA sin ancla externa no evita sustitución por un administrador. Un nombre existente puede ser un archivo incompleto tras interrupción; no se inventa éxito ni se destruye evidencia para reemplazarlo.

Requiere filesystem POSIX compatible, directorio y ancestros/operadores confiables y espacio disponible. O_NOFOLLOW/comprobaciones de propietario no constituyen defensa completa frente a root o un atacante que controla ancestros/volumen y puede cambiarlos concurrentemente. El dueño puede modificar/borrar archivos; falta custodia/retención independiente. No hay réplica automática ni nuevo almacenamiento contratado. No usar almacenamiento efímero de Render como única copia. La llave permanece responsabilidad separada; perderla impide descifrar.

No se ha archivado información de usuarios ni conectado Mongo/Render. No se amplía el manifiesto V37 ni cambia el restaurador de archivos anteriores o su cuarentena. El archivador nuevo acepta el sobre canónico generado por cifrar; sobres reformateados o con campos extra se rechazan, aunque el restaurador anterior pudiera leerlos. Conservar sus originales, sin reescribirlos automáticamente. No se habilita recuperación de identidad/derechos/Outbox ni se elimina la marca que bloquea arranque. Ausencia de borrado en este servicio no implica pérdida imposible.

Persisten CI exacta sin ejecuciones; Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir); roles/índices reales; #407/custodio/anclas/auditoría independientes; backup durable/retención/acceso/llaves fuera del entorno y ensayo con RPO/RTO reales; históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Los ensayos locales no cierran esos gates.

## Siguiente paso recuperable

Ensayar archivado/recuperación en el almacenamiento independiente autorizado, verificar retención/acceso/llaves separados y medir RPO/RTO con datos sintéticos en destino aislado. Obtener CI exacta y evidencia de #407. Continuar procedimiento autorizado posterior a cuarentena (sesiones/derechos/consumidores) y cierre explícito de solicitudes no aplicadas con exclusión atómica y recibo recuperable.

Sin merge a feature, main/Empresarial/Blushéa, despliegue Render ni costos nuevos. Tarea activa con trabajo independiente pendiente; no se promete ejecución ininterrumpida.

## Publicación verificable

Código `9cd56bffe7a7448b44f0694e9fb475b28c1c8aa1`, árbol `4e06ef7807792b3237c3afbe374a3abd1562d82a`, hijo directo de `fe4ca70675ee99d28a7c54ec1f66d7dc77e84298`. Cinco archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false. PR #389 permanece abierto/no fusionado en la rama/base personales verificadas.

A las07:51:04 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde del lote; causa de ausencia no demostrada. Se publica este informe como checkpoint documental hijo del código probado; su SHA se obtiene del HEAD del PR y su padre identifica el código. Antes de continuar, verificar de nuevo HEAD/árbol/CI y pendientes. No hay aceptación final ni despliegue Render.
