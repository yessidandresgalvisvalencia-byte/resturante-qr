# R469 — apertura y transacción de captura con errores seguros

2026-12-31. HEAD fuente9bcc742dc3c0a1480fb3a73e248a729522e0a7e0 verificado, base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin mover. PR389 abierto sin merge, #407 abierto actualizado2026-10-21 sin nueva evidencia externa. Leídos instrucciones, checkpoint R468 y pendientes; sin AGENTS.md adicional. Cinco CI fuente success:52994372431,52994370978,52994383443,52994383425,52994383449.

## Bloque y aceptación

Cuatro regresiones reproducen propagación de detalle sensible del driver sin control opcional en selección de base, apertura de sesión y fallo de withTransaction antes/después de leer. Se protegen base y sesión con errores fijos RESPALDO_PERSONAL_RECHAZADO. El catch de transacción conserva exclusivamente errores propios reconocidos por WeakSet privado; errores externos, incluso con code falsificado igual, se sanitizan. withTransaction conserva sus opciones snapshot/primary y reintentos internos; sólo se convierte el fallo final propagado. El finally mantiene cierre de sesión y limpieza de copia de llave. No se devuelve archivo confirmado ante fallo.

Aceptación: no exponer marcador sensible en mensaje/stack/JSON ni causa/código externo; sin mutar fuentes BSON ni llave del llamador; sin cierre de sesión inexistente y un cierre para sesión abierta. Pruebas relacionadas conservan capacidad, errores propios, éxito, reintento snapshot, retención y cuarentena. No cambia formato de archivo, cifrado, cálculos, roles, datos reales o API pública.

## Evidencia

Node20.20.2. Regresiones en fuente:0/4 aprobadas,4 fallos esperados,584.054244ms. Corregidas y contratos relacionados38/38,0 fallos/cancelaciones/omisiones,2004.36237ms. git diff --check aprobado. Suite completa iniciada; resultados posteriores y CI del SHA exacto se registran en PR389, sin heredar verde del padre. Publicación limitada a servicio/test/checkpoint, con lease contra HEAD remoto y cotejo de blobs.

## Continuidad y límites

Siguiente: confirmar CI exacta, actualizar matriz de aceptación consolidada y priorizar evidencias operativas externas de protección/recuperación; evitar seguir fragmentando la misma revisión por apariencia. La sanitización de estas fronteras no certifica todos los posibles errores, permisos reales ni recuperación productiva.

#407 sigue pendiente de custodio independiente real/recibos, roles/índices/validadores productivos y separación administrativa, respaldo independiente completo con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. Sin merge a feature ni Render, main, Empresarial, Blushéa, datos reales, restauraciones destructivas, facturación o gates relajados. Sin garantías absolutas de seguridad/recuperación. Reanudar desde el commit que contiene este documento, no temporales ni chat.
