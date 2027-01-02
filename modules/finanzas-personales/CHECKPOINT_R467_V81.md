# R467 — cierre seguro de sesión de captura

2026-12-31. HEAD fuente verificado3ea821768ad6031aa8f1686715b34e1257949780, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4. PR389 abierto, #407 abierto actualizado2026-10-21 sin nueva evidencia externa. Leídos checkpoint R466, instrucciones y pruebas existentes; sin AGENTS.md adicional. Cinco CI fuente success:52975528154,52975528178,52975538978,52975538966,52975539069.

## Bloque y aceptación

Defecto reproducido: crearRespaldo sin parámetros opcionales de control propaga el error original de session.endSession. Podría incluir detalle sensible del driver en mensaje, stack, code o cause. No se afirma exposición observada en producción. Se protege el cierre con error nuevo RESPALDO_PERSONAL_RECHAZADO y mensaje fijo que exige conservar fuentes y archivos. No se devuelve archivo si falla cierre. No modifica datos, algoritmos financieros, formato del respaldo ni autorización. La política de control/cancelación existente continúa fallando cerrada.

Dos regresiones cubren cierre fallido tras lectura completa y cierre fallido combinado con error de lectura. Exigen un único intento de cierre, ausencia del marcador sensible en mensaje/stack/JSON, fuentes BSON y llave del llamador intactas. Se mantienen las pruebas previas de éxito, limpieza de copia de clave, cancelación y restauración.

## Evidencia

Node20.20.2; cuatro archivos dirigidos:37/37,0 fallos/cancelaciones/omisiones,1857.050637ms. Mismas dos regresiones cargando el servicio con sólo el cambio de cierre revertido en memoria:0 aprobadas,2 fallos esperados,508.688561ms. Método reproducible: compilar el archivo con Module y sustituir exclusivamente el finally protegido por await session.endSession; no modificar el checkout ni controles CI. git diff --check aprobado. Suite completa iniciada; resultados posteriores y CI del SHA exacto se registran en PR389. No heredar el verde de la fuente. Publicar sólo los tres archivos de este bloque con lease contra HEAD remoto y cotejo de blobs.

## Continuidad y límites

Siguiente: confirmar CI exacta y revisar sanitización de errores de lectura/catálogo en captura sin control, conservando los diagnósticos de política ya probados. No ampliar cambios sin regresión demostrable. La corrección del cierre no acredita sanitización de todos los fallos de captura.

#407 permanece pendiente: custodio independiente real y recibos, roles/índices/validadores productivos y separación de credenciales, copia independiente completa con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. Sin merge a feature ni Render, main, Empresarial, Blushéa, datos reales, restauración destructiva, facturación o relajación de gates. Reanudar desde el commit que contiene este archivo; no depender de temporales ni chat. Sin garantías absolutas de seguridad o recuperación.
