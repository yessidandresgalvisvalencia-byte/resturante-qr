# Bloqueo del arranque sobre bases restauradas — r199

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional del módulo personal: conecta la cuarentena de recuperación con el arranque del servicio HTTP y sus tareas auxiliares. No habilita recuperación operativa ni producción.

## Estado e instrucciones revisados

HEAD real inicial del PR #389: `b38c12b98cce19f84dda32f29a965d3b75afa6b2`; árbol `aaffbed807639b86506f0d158f302ee3588e60ae`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se presupone vigente 649ccda. #407 es issue abierto, no PR; sus cuatro comentarios siguen sin evidencia nueva de cierre. Actions REST del HEAD, sin filtro de evento, devuelve total_count:0/workflow_runs:[]; no se demuestra la causa.

Revisados README raíz/módulo, matriz, política de restauración V37, informe r198, arranque, permisos y fixture Mongo autorizado. Sin AGENTS.md encontrados en checkout; rigen las instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal ya están documentadas en antecedentes y no se repite ese trabajo.

Plan: cerrar la brecha entre una copia marcada como restaurada y un servidor que antes no consultaba esa marca; probar rechazos y arranque normal; preparar cobertura Mongo con permisos mínimos; conservar evidencia y límites versionados.

## Criterios implementados

| Criterio | Resultado |
| --- | --- |
| Detectar recuperación sin activar datos | baseOperativaPersonal consulta solo nombres: __gruk_restore_guard y los cuatro namespaces de cuarentena de r198. Cualquier existencia bloquea, incluso colección vacía, vista o marca con estado antiguo VERIFICADO. No lee ni confía en campos de aprobación dentro del documento. |
| Consulta completa o rechazo | nameOnly:true, authorizedCollections:false, filtro explícito y maxTimeMS:5000. Falta de permiso, error de cursor, timeout o respuesta malformada producen ESTADO_RECUPERACION_NO_VERIFICABLE, sin detalles privados. Un catálogo vacío permite seguir pero no certifica recuperación. |
| Antes de HTTP y tareas | server.start exige la comprobación después de conectar con autoIndex:false/autoCreate:false y antes de auditorías, listen, macro, cobros, Outbox y timers. Al fallar cierra Socket.IO, desconecta Mongo y mantiene salud 503. En arranque normal siguen vigentes los controles de privilegios/índices previos. |
| No reparar ni sobrescribir | Ninguna escritura, borrado, renombrado o lectura de credenciales; ninguna variable de aprobación ni promoción automática. Reintento tras error transitorio vuelve a consultar. Se conservan BSON y destino parcial. |
| Compatibilidad explícita | La marca histórica VERIFICADO también bloquea, igual que INCOMPLETO/VERIFICADO_EN_CUARENTENA. Un destino restaurado no pasa a ser operativo por haber validado bytes. Hace falta listCollections de base, sin lectura de documentos de cuarentena; configurar y verificar fuera de producción antes de liberar. |

El permiso mínimo y las consecuencias están descritos en [security/MONGO_PRIVILEGIOS.md](security/MONGO_PRIVILEGIOS.md). No se concede ningún permiso real ni se altera el rol de producción. El fixture replica set autorizado añade solo listCollections de base al rol writer existente, prepara aceptación de catálogo y denegación de find en los cinco namespaces reservados. El fixture de respaldo prepara rechazo de destino restaurado completo/parcial y marcador FP_ARRANQUE_CUARENTENA_V1. No se han ejecutado físicamente aquí.

## Validación

- Dirigidas: node --test test/finanzas-personales/baseOperativaPersonal.test.js test/finanzas-personales/recuperacionCuarentenaPersonal.test.js test/gruk/arranque-personal-no-bloqueante.test.js —19/19 aprobadas, sin omisiones/fallos/cancelaciones;586.866769ms.
- node --test test/finanzas-personales/*.test.js —2191 casos:2182 aprobados,9 omitidos,0 fallos/cancelaciones;22821.253264ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;2963.272237ms.
- node --check del servidor, control y fixtures; git diff --check aprobados.

Siete pruebas nuevas ejecutan el control y el código real de server.start con dependencias de HTTP/Mongo/tareas simuladas: catálogo vacío, cada namespace/vista, permisos/timeout/cursor/forma inválida, todos los estados heredados, cierre/desconexión/salud, reintento y orden de tareas. Paquete cifrado V37 y restaurador reales con driver simulado producen destinos completos o fallidos; iniciar contra esos catálogos se rechaza sin modificar BSON. Una primera variante del caso de fallo no activaba la inyección porque no tenía recibos; se corrigió para provocar pérdida de índice y verificar un destino parcial real del simulador. Los resultados finales incluyen el caso corregido.

No se presenta una simulación como arranque HTTP físico ni una prueba Mongo autorizada. No se han abierto puertos, contactado bases reales ni llamado a Render. Los umbrales/workflows/gates permanecen intactos.

## Límites y pendientes

La comprobación ocurre al arrancar el servidor personal. No es monitoreo continuo ni impide a un administrador alterar el catálogo después, borrar marcas o reconstruir una base sin ellas. No acredita integridad de cadenas/anclas, cobertura física completa del backup, autorización del propietario, derechos actuales, revocación de sesiones, reconciliación de consumidores ni recuperación garantizada. No convierte otros entrypoints o procesos externos en seguros. La separación de credenciales, permisos reales y custodia independiente siguen siendo necesarias.

La consulta de catálogo es una nueva dependencia operativa: una identidad existente sin listCollections deberá ajustarse y verificarse con autorización y mínimos privilegios, sin conceder lectura de cuarentena ni administración. Ausencia de marcas significa solo que no se encontraron esos nombres; nunca sustituye la aceptación de recuperación. No eliminar marcas para forzar el arranque.

Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir); roles/índices reales; #407/custodio/anclas/auditoría independientes; backup durable/retención/acceso/llaves y restauración con RPO/RTO medidos; históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad operativa Node20/Render. No se desactiva la tarea: hay trabajo independiente pendiente.

## Siguiente paso recuperable

Definir y probar el procedimiento autorizado de recuperación posterior a cuarentena: identidad con revocación de sesiones anteriores, derechos verificados y Outbox reconciliado con consumidores/idempotencia, preservando los originales. No reducirlo a borrar la marca o renombrar colecciones. Ejecutar los fixtures en Mongo autorizado, obtener CI del SHA exacto y evidencias de #407. Continuar cierre explícito de solicitudes no aplicadas/obsoletas con exclusión atómica y recibo recuperable antes de admisión pública.

Sin merge a feature, main/Empresarial/Blushéa, despliegue Render, operaciones sobre datos reales ni costos nuevos. Publicación GitHub se verifica aparte de cualquier eventual despliegue.

## Publicación verificable

Código publicado `9b274b1d497ee9f1c0469710fb8bbe92e03110e4`, árbol `f2edf95c3dc1ded7b991ba4c1f8f971f093206e2`, hijo directo de `b38c12b98cce19f84dda32f29a965d3b75afa6b2`. Ocho archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; PR #389 abierto/no fusionado sobre la misma base personal.

A las06:51:15 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No se declara CI verde; causa no demostrada. Este informe se publica como checkpoint documental hijo del código probado, sin ampliar alcance. El SHA del checkpoint se consulta en HEAD del PR y su padre identifica el código. Antes de continuar verificar HEAD/árbol/CI/pendientes; no asumir vigente este corte. No hay despliegue Render ni aceptación final.
