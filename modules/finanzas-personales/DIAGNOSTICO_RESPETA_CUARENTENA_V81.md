# Diagnóstico bloqueado por cuarentena de recuperación — r212

Corte: 4 de diciembre de 2026, Colombia. Un bloque de protección: el diagnóstico Outbox ya no puede entregar contadores de la colección operativa como si incluyeran avisos trasladados a cuarentena durante una restauración. No mueve ni libera esos avisos.

## Estado e instrucciones revisados

HEAD #389 `7a65ef0aa5fb3e2c2a6daf837723ec4a0c0c1c75`, árbol `988bbe052c46301128a77245c796acadb8554518`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia nueva independiente. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada.

Revisados README raíz/módulo, matriz/r211, política de recuperación, guard de base operativa, restaurador V37 y diagnóstico/CLI/tests. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/evaluación estricta de gastoInteligentePersonal constan resueltas en antecedentes. Plan: bloquear observación incompleta por cuarentena, conservar código seguro en CLI, probar catálogo/fallos/restauración/cierre y publicar con evidencia.

Hallazgo: r211 consulta fin_outbox_personal. V37 restaura Outbox en __gruk_cuarentena_fin_outbox_personal y deja __gruk_restore_guard. El servidor ya falla cerrado, pero la herramienta independiente podía devolver totalObservado:0 de la colección operativa ausente. Aunque certificaSaludGlobal:false, ese informe no observa los avisos restaurados y puede inducir a interpretar que no existen pendientes.

## Criterios de aceptación

| Criterio | Resultado |
| --- | --- |
| Mismo guard de recuperación | Después de verificar privilegios read-only, diagnosticar exigeBaseOperativa antes de abrir snapshot. Consulta catálogo con authorizedCollections:false/maxTimeMS5000 y los cinco namespaces reservados existentes; no lee identidad, credenciales o documentos de cuarentena. |
| Cualquier marca bloquea | Guard o colección/vista de cuarentena, incluso vacíos o con estado VERIFICADO, producen DIAGNOSTICO_OUTBOX_EN_CUARENTENA. No basta cambiar un estado ni una variable para habilitar el informe. No hay JSON de ceros ni lectura del Outbox operativo en ese caso. |
| Revisión antes de salida | Tras cerrar snapshot vuelve a verificar catálogo. Si se observó una marca agregada durante la consulta, descarta los contadores; no entrega el informe anterior como observación operativa vigente. |
| Catálogo no verificable | Permiso/error/respuesta malformada/nombre inesperado produce error genérico, no base sin marcas. No se degrada a authorizedCollections:true ni se ignora el guard. |
| CLI conserva señal segura | main preserva únicamente el código conocido de cuarentena con mensaje fijo. Entrada CLI imprime ese código por stderr/exit1, sin JSON/stdout, URI, contenido de error ni datos privados. Cierra la conexión también ante bloqueo. |
| Conservación | Sin INSERT/UPDATE/DELETE, DDL, renombrado, migración, eliminación de marcas, reemisión ni desbloqueo de base. Mantiene permisos de lectura, límites de r211 y gates de servidor/release. |

## Pruebas y evidencia

- node --test test/finanzas-personales/diagnosticoOutboxPersonal.test.js test/finanzas-personales/baseOperativaPersonal.test.js:25 aprobadas,0 omisiones/fallos/cancelaciones;505.232251ms.
- Suite módulo: 2297 casos,2288 aprobados,9 omitidos,0 fallos/cancelaciones;24825.125145ms.
- npm run ci:personal: 353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3141.198956ms.
- node --check de servicio/CLI y git diff --check aprobados; alcance/árbol local/remoto se verifican al publicar.

Cuatro pruebas nuevas: los cinco namespaces como colección/vista bloquean antes de sesión; catálogo fallido/malformado y marca que aparece tras el snapshot no entregan contadores; restaurador V37 real sobre destino simulado mantiene BSON/cuarentena y bloquea diagnóstico; entrada CLI integrada con servicio real preserva código y cierre sin imprimir cero ni secretos. Pruebas anteriores actualizadas para exigir catálogo previo/posterior y conservan cobertura de privilegios, capacidad, fechas y cierre incierto.

El ensayo V37 usa respaldo cifrado del servicio, restore sobre adaptador simulado y fotografía BSON antes/después de diagnosticar. No es MongoDB físico, restauración de producción, custodia independiente ni medición RPO/RTO real. No se ejecutaron restauraciones contra una base real ni se usaron datos reales. El ensayo autenticado de r211 sigue preparado y pendiente de ejecución en Mongo autorizado; este cambio no lo declara aprobado.

## Límites y operación

DIAGNOSTICO_OUTBOX_EN_CUARENTENA exige conservar destino y fuentes y seguir el procedimiento de recuperación; no retirar guard/colecciones para obtener un informe. No habilita servidor, sesiones, derechos ni Outbox restaurado. La herramienta no ofrece --force, --apply o bypass por variable. La revisión/reconciliación de cuarentena y liberación operativa siguen pendientes de diseño completo, autorización y evidencia; no se añade una liberación parcial.

Las dos consultas de catálogo ocurren fuera del snapshot de documentos y no son un lock ni una prueba de ausencia de cambios administrativos concurrentes. Marcas añadidas después del último control o creadas/eliminadas entre ambos pueden no observarse. No se afirma exclusión atómica de restauración ni detección de toda manipulación. Operar restauraciones solo en destino aislado y controlar credenciales/procesos administrativos; nunca sobrescribir producción. El guard tampoco certifica que una base sin marcas jamás haya sido restaurada.

Si falla cierre de conexión tras detectar cuarentena, CLI conserva error genérico de resultado no verificable, sin imprimir contadores. El catálogo añade dos lecturas acotadas; no se garantiza plazo total de red. R211 sigue limitado a5000 documentos operativos cuando no hay marcas, sin salud global ni entrega certificada.

Persisten CI exacta sin ejecuciones y Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir/eludir). #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render pendientes. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `858a51cbccac55ba663056e6ccca82f7b891eb35`, árbol `0a1d1fe6aa9ac254951a22818dd648ddf0ab96d2`, padre `7a65ef0aa5fb3e2c2a6daf837723ec4a0c0c1c75`. Cinco rutas personales; árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 19:49:59 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable del SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva plan/evidencia/siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Ejecutar diagnóstico/ensayos físicos con lector autorizado y revisar plan completo de recuperación posterior a cuarentena sin desbloqueo automático. Completar cierre explícito de solicitudes de ciclo no aplicadas y avisos obsoletos/interfaz/dispositivos. Obtener CI exacta y evidencia independiente #407 antes de aceptación/integración/despliegue. Conservar plan/evidencia y verificar HEAD en la siguiente ejecución.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
