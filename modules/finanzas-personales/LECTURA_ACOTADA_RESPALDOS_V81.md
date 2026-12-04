# Lectura acotada y rechazo de objetos especiales — r202

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de manejo seguro de fallos del respaldo: rechazar una tubería antes de esperar datos, acotar lectura/memoria del archivo y detectar cambios durante la verificación. Conserva formatos y originales; no habilita producción.

## Estado inicial y plan

HEAD real #389 `bdaae0abca4e04b1a0dd75754e659d128e4df966`, árbol `a9b07256288be7592126acdd1b1b61c316a62cf0`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. Abierto/no fusionado, mergeable:false. No se supone vigente 649ccda. #407 es issue abierto con cuatro comentarios revisados, sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, informe/herramienta r201 y archivo r200. Sin AGENTS.md encontrado en checkout; rigen instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes, sin repetir. Plan: reproducir el rechazo de tipo especial en proceso real, corregir apertura/lectura, probar alteraciones y reintentos, publicar evidencia y límites.

Hallazgo: leer abría O_RDONLY antes de fstat. Si el nombre de respaldo era una FIFO, podía esperar a un escritor antes de poder rechazar el tipo. Después de validar tamaño, readFile tampoco limitaba explícitamente la lectura si un archivo crecía. El reintento verificaba un descriptor pero reabría el nombre para sincronizar otro. No se ha observado este problema en datos de usuarios; se reproduce con objetos sintéticos.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Tipo especial no espera datos | La apertura de lectura usa O_NOFOLLOW y O_NONBLOCK; luego exige archivo regular privado antes de leer. El directorio exige soporte de esas constantes POSIX. FIFO real termina con rechazo genérico; no se abre para escribir, transforma ni elimina. |
| Lectura explícitamente acotada | Tamaño inicial entero seguro entre1 y32MiB, propietario/mode0600/enlace único. Se reserva un Buffer de ese tamaño y se lee por posiciones en bloques de hasta1MiB. Una lectura corta continúa, EOF prematuro falla. No usa readFile para el objeto. |
| Crecimiento y cambios fallan cerrados | Al terminar, una sonda de un byte detecta cola adicional. fstat compara dev/ino/size/mtimeMs/ctimeMs y vuelve a exigir permisos/propietario/enlace; SHA y AES-GCM/manifiesto permanecen obligatorios. Truncamiento/reescritura/cambio de metadata no devuelven éxito ni provocan reparación. |
| Sincronizar lo verificado | El reintento sincroniza el mismo descriptor leído/autenticado, verifica estabilidad después de sync y lo cierra. Se elimina la segunda apertura por nombre. Sigue vigente fsync del archivo nuevo y directorio antes del recibo de archivado. |
| Preservación y compatibilidad | No se agregan escrituras, limpieza ni renombrados. Errores conservan objeto/bytes/permisos encontrados, incluso alterados por la prueba. Mismos formatos/cifrado/manifiesto V37, SHA, recibos, límites, API de archivo y CLI. Los fallos se presentan con códigos genéricos existentes. |

Los checks son defensa en profundidad sobre un filesystem confiable. O_NONBLOCK evita la espera inicial de FIFO en el ensayo POSIX; no es un timeout universal para I/O de archivos regulares ni una garantía frente a un volumen o administrador hostil. El Buffer de archivo está acotado; JSON/descifrado/otros servicios tienen sus propias asignaciones, no se certifica un límite total de RSS.

## Validación

- node --test test/finanzas-personales/lecturaAcotadaRespaldoPersonal.test.js test/finanzas-personales/archivoRespaldoPersonal.test.js test/finanzas-personales/respaldoOperativoPersonal.test.js —24/24 aprobadas,0 omisiones/fallos/cancelaciones;1673.921543ms.
- node --test test/finanzas-personales/*.test.js —2215 casos:2206 aprobados,9 omitidos,0 fallos/cancelaciones;30286.214149ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3924.20894ms.
- node --check del servicio/test y git diff --check aprobados.

Siete pruebas nuevas usan archivos/cifrado reales sintéticos, con inyección controlada para provocar cambios y fallos: lecturas parciales con posiciones; crecimiento de1MiB sin leerlo entero ni recortar; truncamiento/reescritura/metadata; tamaños inválidos/excesivos antes de leer; descriptor leído=sincronizado; error de lectura/permisos alterados después de sync; FIFO física creada con mkfifo y proceso Node real de verificar offline con fd3. La CLI termina con exitCode1, stdout vacío y error sin rutas/secretos, antes de agotar el timeout de prueba de5s. La FIFO sigue presente. No es prueba de una base Mongo ni de latencia/discos de producción.

Las pruebas eliminan solo sus directorios sintéticos al terminar. El servicio no borra ni corrige archivos. La suite de archivo r200 y operación r201 se volvió a ejecutar; no se modifican gates/workflows, permisos reales ni formato de recibos. El fixture Mongo autorizado existente usa el servicio corregido, pero su ejecución física sigue pendiente.

## Límites y bloqueo de liberación

Detectar metadata/hash no constituye protección absoluta frente a root, cambio malicioso de ancestros/volumen, sustitución posterior al cierre o restauración de marcas externas. No se ofrece una foto atómica del filesystem ni vigilancia continua. Si cambia un objeto durante lectura puede rechazarse aunque luego vuelva a sus bytes anteriores; conservar y revisar antes de reintentar. Un error nunca autoriza borrarlo para forzar éxito.

Persisten las obligaciones de r198–r201: almacenamiento independiente durable, retención/acceso/llaves separados, custodio/anclas/auditoría reales y restauración aislada con RPO/RTO medidos. fsync local sigue sin certificar retención inmutable, custodia independiente o recuperación garantizada. No se ha conectado Mongo/Render ni usado datos reales. No se aumentan costos.

CI exacta continúa sin ejecuciones; Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, no repetir/eludir); #407 sigue abierto. Faltan roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render, además de informe final con aceptación completa. No fusionar ni desplegar parcialmente.

## Siguiente paso recuperable

Ejecutar la herramienta de captura/archivo/verificación y restauración en entorno aislado autorizado con almacenamiento independiente existente, verificar permisos/retención/acceso/llaves y medir recuperación. Obtener CI exacta y evidencia #407. Avanzar en cierre explícito de solicitudes no aplicadas con exclusión atómica/recibo recuperable y procedimiento posterior a cuarentena para sesiones/derechos/consumidores, antes de admisión pública.

Sin merge a feature, cambios main/Empresarial/Blushéa, despliegue Render, datos reales ni costos nuevos. Tarea activa; no se promete disponibilidad ininterrumpida de próximas ejecuciones o servicios.

## Publicación verificable

Código `6333c43640c02199f7465fc513bf4363150a19cc`, árbol `a5fff8b445d51fc4f696796379cdf62d8038df98`, hijo directo de `bdaae0abca4e04b1a0dd75754e659d128e4df966`. Cuatro archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; #389 permanece abierto/no fusionado sobre rama/base personales verificadas.

A las09:43:11 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde exacta; causa no demostrada. Se publica este informe como checkpoint documental hijo del código probado; su SHA se obtiene en HEAD de #389 y su padre identifica el código. Verificar de nuevo HEAD/árbol/CI y pendientes antes de continuar. Sin aceptación final ni despliegue Render.
