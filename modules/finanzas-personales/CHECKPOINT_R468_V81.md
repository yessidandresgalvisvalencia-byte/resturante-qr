# R468 — errores seguros de lectura y catálogo de captura

2026-12-31. HEAD fuente verificado3a061f4705fb8360cd6322ca0d370148e79eefd4; base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4. PR389 abierto sin merge; #407 abierto actualizado2026-10-21 sin nueva evidencia externa. Instrucciones del alcance personal y checkpoint R467 revisados; sin AGENTS.md adicional. Cinco CI fuente success:52984893048,52984893187,52984899721,52984899675,52984899650.

## Bloque y aceptación

Se reproducen errores originales de driver propagados al capturar sin control opcional: consulta de catálogo, apertura del cursor, iteración de documentos y cierre del cursor. Pueden contener detalle sensible en mensaje, stack, code o cause. No se afirma exposición en producción. Se protegen esos cuatro límites con errores nuevos RESPALDO_PERSONAL_RECHAZADO y mensajes fijos que exigen conservar fuentes y archivos. No se devuelve respaldo ante fallo; un cursor abierto se intenta cerrar y la sesión se cierra. La validación y clasificación anteriores a lectura conservan sus diagnósticos.

Cuatro regresiones exigen rechazo sin detalle sensible, número esperado de cierres, BSON de fuentes y llave del llamador intactos. Se preservan pruebas normales, limpieza de copia de llave, cierre de sesión fallido, retención y cuarentena. No hay cambios de formato, cifrado, cálculos, roles, datos ni permisos.

## Evidencia

Node20.20.2. Cuatro regresiones en servicio fuente:0 aprobadas,4 fallos esperados,588.672785ms. Servicio corregido y contratos relacionados:33/33,0 fallos/cancelaciones/omisiones,1814.276842ms. git diff --check aprobado. Delta completo del servicio cotejado contra contenido del SHA remoto: sólo las tres sustituciones que protegen cuatro fases de IO. Suite completa iniciada; resultados posteriores y CI del SHA exacto se registran en PR389. Publicar sólo servicio, test y este documento con lease y cotejo de blobs. No heredar verde del padre.

## Límites y siguiente paso

La corrección cubre catálogo y cursor de captura; no certifica todos los errores de apertura de cliente/sesión/transacción ni exposición productiva. Siguiente: confirmar CI y revisar esas fronteras restantes como un bloque completo, con regresiones reproducibles, sin ampliar cambios por apariencia. No repetir pruebas nominales como funcionalidades nuevas.

#407 pendiente de custodio independiente real/recibos, roles/índices/validadores y credenciales productivos, copia independiente completa con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. Sin merge a feature ni Render, main, Empresarial, Blushéa, datos reales, restauraciones destructivas, facturación o gates relajados. Sin garantías absolutas de seguridad ni recuperación. Reanudar desde el commit que contiene este checkpoint, no temporales ni chat.

## Ajuste exigido por integración

Primer SHA5e6eb0ffbee47e2438ee77c0d0702256976b4ebb: job Mongo PR164082691273 rechazó el cambio porque la prueba de respaldo de origen voluminoso esperaba el diagnóstico propio exacto de capacidad. La captura sí rechazaba, pero se ocultó demasiado. No se cambia el test de integración ni el límite ni los fixtures. Se identifican por WeakSet privado los errores creados por problema en este módulo; sólo ellos se conservan al iterar. Un código externo igual a RESPALDO_PERSONAL_RECHAZADO no acredita origen ni permite filtrar mensaje/causa. Se añade regresión de capacidad16MiB+1 sin cambiar el límite y se fortalecen los cuatro fallos externos con código falsificado.

Dirigidas finales34/34,0 fallos/cancelaciones/omisiones,2042.899023ms. Suite completa local anterior al ajuste:5229 totales,5220 aprobadas,0 fallos,9 omitidas,147186.640269ms; no acredita combinación final. CI del SHA corregido debe verificarla. Siguiente: exigir integraciones Mongo de capacidad y errores seguras verdes del SHA final; conservar evidencia del primer fallo.
