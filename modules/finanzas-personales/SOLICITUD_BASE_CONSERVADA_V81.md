# Cuerpo original de ingreso/gasto V81 conservado antes de enviar

## Plan r264 y entrada

Entrada real `bbc7415f59ca1f4f784b3a6fb4b35b624cb53630`, árbol `e7cf908b674f202c6b026dcc6bd947396142621e`, CI48949602371 success verificados. PR389 abierto/no fusionado hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. #407/cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones/README/continuidad/matriz revisados; próximo ingreso futuro y compra estricta ya implementados, sin repetirlos.

Un bloque: conservar el cuerpo de solicitudes base V81 antes del primer POST y permitir al mismo usuario consultarlo localmente tras recargar. Antes el control genérico podía conservar solo referencia/huella. Ahora guarda solicitud propia con cinco campos originales, sin normalizar el monto textual ni inventar cuerpo para registros antiguos. La vista de Inicio no confirma registros, no consulta al servidor ni reenvía; conserva el bloqueo de asesoría.

## Criterios de aceptación

| Caso | Resultado |
| --- | --- |
| POST /v81/movimientos nuevo | Valida INGRESO/GASTO, campos estrictos, fecha/timestamp y monto decimal textual exacto; guarda y verifica lectura del cuerpo antes de enviar |
| Clave | Si falta header, se deriva Idempotency-Key del body.id; si difiere o está duplicado por mayúsculas, bloquea |
| Respuesta perdida | Persiste cuerpo/ID/huella y estado pendiente; recargar permite leer el cuerpo exacto enviado |
| Reintento explícito de código | Mantiene cuerpo original enviado aunque cambie orden del JSON; no sustituye clave ni datos |
| Cuota de almacenamiento, escritura ignorada o cambio externo | Bloquea antes de enviar, conserva originales; no limpia automáticamente |
| Legado sin cuerpo | Se mantiene referencia/huella sin reconstruir ni adoptar cuerpo desde otro intento |
| Consulta local | Verifica huella, versión del control, sesión y literal almacenado tras cada await; sin parciales ni escrituras |
| Vista de Inicio | Solo lectura con textContent, importe textual sin Number, limpia solo la vista al salir/cambiar sesión, conserva originales locales y no expone otra cuenta normal |

La recuperación no reinterpreta fechas originales con el reloj nuevo: valida estructura/calendario; la admisión nueva comprueba además que no sean futuras según reglas de cliente y servidor. Backend sigue validando todo de manera independiente. El wire body es JSON.stringify del cuerpo capturado antes de enviar; al reintentar se usa ese mismo cuerpo conservado. No se conserva Authorization ni tokens en la solicitud.

El visor lista solicitudes base reconocibles y cuenta referencias antiguas sin cuerpo identificable, que pueden corresponder a otros flujos personales. No atribuye cuerpos/path al legado. El control existente conserva máximo100 pendientes, sin aumentar cotas. No se agrega botón de reenviar, confirmar, anular o borrar.

## Validación e integración

24 pruebas nuevas: montos numéricos/exponentes/ceros/decimales/rango rechazados, diferencial con validador servidor, fechas y offsets, persistencia antes de enviar, header ligado al ID, cuerpo exacto tras recarga/reordenamiento, captura previa al await, pérdida de respuesta sin reenvío, cuota/escritura ignorada, cuerpo alterado, legado sin inventar, cambio de sesión/control y montaje/limpieza personal sin HTML ejecutable. Local módulo2825:2816 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas, sin fallos/canceladas. --enforce exit1 permanece por evidencia productiva/externa pendiente.

Nuevo ensayo Chromium en390/768/1440: HTML/scripts reales, solicitud semilla local sintética, vista de Inicio/cuerpo exacto, recarga/logout/cambio de propietario, original conservado y ceroPOST; red interceptada, no dispositivo físico. Se verifican límites de ancho y capturas. Chromium local no está disponible; la ejecución real queda en CI existente.

Nuevo helper solo en el fixture Mongo autorizado existente, DB/URI exactas y datos sintéticos. Usa API de interfaz real extraída/control persistente y servidor HTTP/JWT/Mongo reales: guarda cuerpo antes del POST, descarta respuesta201 después del commit y verifica un evento/versión. Recarga recupera cuerpo sin HTTP ni desbloquear asesoría; otra cuenta no lo ve. Alteración y legado se prueban en copias de Map sin reescribir originales. Fallo de disco produce ceroPOST para el otro usuario. Compara huellas BSON de ledger de usuarios del ensayo y caja/compensaciones/outbox/cursor globales tras lecturas/fallos locales. No inicia Mongo local ni borra/restaura producción.

Fuente `f459c905f6fd697080f142fe4321d881e7a5e977`, árbol `15d0b9fa4b953e7d55e189cca0fa5265b182f494`, publicada con lease. CI48954843117/48954843116 success12/12 en intento1 del SHA exacto, sin repeticiones ni cambios de gates/cuotas/timeouts. Marcador FP_SOLICITUD_BASE_CONSERVADA_V81_HTTP_MONGO confirmado: unPOST/commit201 con respuesta descartada, cuerpo guardado antes y recuperado exacto tras recarga, JWT real/un evento/una versión, lectura local sin HTTP, asesoría bloqueada, aislamiento/alteración/legado/disco fallido sin reescritura ni efectos nuevos.

Mongo117/117 (87059.629135ms), backend33/33 (92485.051143ms de120000), Chromium17/17 (25306.598328ms). Marcadores de visor en390/768/1440 confirman recarga/logout/aislamiento/cuerpo exacto/ceroPOST/sin desborde; capturas con SHA256 en [informe completo](evidencias/SOLICITUD_BASE_CONSERVADA_R264.json). Artefacto16608787252 / fp-recuperacion-browser-f459c905f6fd697080f142fe4321d881e7a5e977 no expirado al consultar; retención de CI no equivale a backup independiente.

Módulo local/CI2825:2816 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas; núcleo85/85 y contratos61/61. Copia sintética68 colecciones/194 documentos/267030bytes: captura95ms/restauración1122ms/edad1225ms,custodia independiente y RPO productivo false. No prueba recuperación productiva, dispositivo físico ni estabilidad. Continuidad/matriz actualizadas; SHA/CI del checkpoint documental en historial/PR.

## Límites y siguiente paso

Esta es una copia local de sesión, sin cifrado local adicional; puede perderse al cerrar/limpiar la pestaña. No es backup independiente ni recuperación garantizada. Depende del aislamiento del navegador/dispositivo y no protege contra XSS/control completo de almacenamiento o token cliente manipulado. La huella local no es prueba del servidor ni ancla independiente. Se mantienen pendientes copia cifrada/recuperación externa, consulta de recibo base propio y aceptación vinculante del resultado antes de resolver el pendiente. Un servidor201 recibido conserva el comportamiento existente de confirmación genérica: este lote no lo certifica como recibo vinculante.

Compatibilidad: lector antiguo de control puede bloquear la forma nueva de solicitud; no quitar el cuerpo para retroceder. Fuentes de diario/copia anteriores permanecen intactas; compatibilidad global/binarios/operación sigue pendiente. No amplía capacidad de2000 eventos/8MiB ni cambia cálculo/caja/ledger del backend.

#407/custodio/anclas reales, copias independientes completas/retención/accesos/llaves/RPO-RTO productivos, roles e índices productivos, cobertura completa/migración/compatibilidad global/carga/rendimiento causal/auditoría independiente/aceptación manual y dispositivos/Safari siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos; gates intactos.

Siguiente: verificar CI/checkpoint; añadir recibo base propio y cotejo vinculante sin reenvío, copia cifrada/recuperación externa de intención y ampliación verificable de capacidad manteniendo todos los originales. GitHub publicado no equivale a Render desplegado/verificado.
