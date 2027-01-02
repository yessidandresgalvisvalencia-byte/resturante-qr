# Protocolo servidor de cierre base atómico — r272

Entrada `0a350bf50f93755c3148b66d5020b80183d26936`, árbol `65969a2a4dac09ec355f74e52688ae783cf9ffee`; CI49007495860 verde. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e sin modificar; #407/cuerpo/cuatro comentarios revisados y abiertos. Instrucciones/README/continuidad/matriz/gastoInteligentePersonal revisados; próximo ingreso/compra estricta ya implementados.

## Bloque funcional y criterios

Un bloque del servidor: cierre explícito de una intención base no confirmada, por JWT propio, conservando solicitud y motivo en un evento CIERRE_BASE de cero centavos. Comparte ID y colección con el ingreso/gasto original: índice único usuarioId/eventId y CAS de cabeza transaccional impiden confirmar ambos. No crea colección ni cambia privilegios o índices automáticamente.

- POST `/v81/movimientos/cierres`, cuerpo exacto `{solicitud,fechaContable,timestamp,motivoCierre,confirmacionCierre:true}` y `Idempotency-Key` igual al ID original. Solicitud conserva cinco campos y monto decimal textual. Motivo explícito8–240, fecha/instante con zona, civil Bogotá, no futuro y no anterior a la intención. Timestamp de cierre declarado por cliente; contexto privado conserva capturadoEn observado por servidor.
- GET `/v81/movimientos/cierres/:id`, propio y sin filtros/cuerpo, solo lectura. DTO incluye solicitud literal, motivo, C1 y compromiso contextual; no expone IP, token de red, rastro ni contexto privado. Ambas rutas usan auth/entitlement, no-store y limitador existente, sin ampliar cuotas.
- Nuevo C1 con dominio FP_CIERRE_BASE_V81_V1 y contexto base existente; campos de cierre prohibidos en otros tipos. C2 reserva el ID pero no suma caja/saldo ni movimiento activo. No permite anular/corregir un cierre como si fuera ingreso/gasto.
- Reintento exacto devuelve el mismo recibo sin otro evento. Cierre de ID ya registrado o registro tardío sobre ID cerrado:409, conservar ambos originales. Carrera cierre/registro: un solo ganador. Fallo de inserción revierte cabeza y evento; resultado incierto conserva clave. No usa404 como prueba de rechazo.
- Capacidad2000 eventos/8MiB e índices reales se comprueban como en el escritor existente. Cierre no elude auditoría de cadena/C2 ni cotas; sin capacidad no se cierra ni se borra historia.

## Compatibilidad y verificación

Nuevo perfil ACTUAL_CIERRE_BASE_V1. ACTUAL_CTX_BASE_V1 mantiene sus capacidades anteriores y declara incompatible una cadena que necesite CIERRE_BASE. No modifica bytes/hashes históricos. Los21 artefactos anteriores permanecen intactos; sus39 cruces se conservan y tres cruces nuevos verifican rechazo del tipo nuevo por esos artefactos (42 en total); código actual se coteja contra manifiesto separado de10 fuentes con tamaño/SHA256/blob, manteniendo rechazo de fuentes alteradas, rutas ajenas, dependencias incompletas y cota128KiB. No se certifica binario antiguo ni despliegue.

Pruebas puras/handler: monto textual extremo, fechas/confirmación/motivo/campos inválidos, contexto privado/público, tampering, C1 canónico, C2 cero, aislamiento, errores seguros, índices, perfil antiguo/nuevo y manifiesto. Prueba real prevista en fixture Mongo autorizado existente: JWT/HTTP, clave, replay, cierre frente a registro, dos cierres concurrentes, rollback de inserción tras CAS, originales BSON/caja intactos, cadena/proyección/saldo/integridad verificados. No iniciar Mongo local. Resultados/SHA finales se incorporan al checkpoint tras CI.

## Límites y siguiente paso

La solicitud conservada es la presentada por el propietario al cerrar: si no existía evento confirmado, no acredita que el servidor recibiera un intento anterior ni certifica su literal de red.

Es protocolo backend: la interfaz todavía no reconoce este recibo para resolver una cuarentena o liberar asesoría. GET base de un ID cerrado no devuelve recibo de ingreso/gasto; consultar también el recibo de cierre. Los tres artefactos históricos ensayados rechazan el evento nuevo; no equivale a ejecutar servidores completos. Lectores/binarios anteriores pueden rechazar el tipo nuevo: no hacer rollback parcial ni activar sobre una flota no compatible. No migrar ni reinterpretar originales antiguos.

Cierre es decisión sin aplicación; si luego se requiere otro registro, su nueva intención debe ser explícita y verificada, nunca reenvío automático con otro ID. SHA encadenado no impide modificación por administrador DB: roles y anclas/custodia independientes reales siguen pendientes. No restaura Mongo ni acredita saldo actual productivo.

#407, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores Mongo productivos, cobertura/compatibilidad/carga, auditoría externa y aceptación manual/dispositivos/Safari pendientes. --enforce no se desactiva. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos.

Siguiente: verificar HEAD/#389/#407/CI; integrar en UI la decisión y su cuerpo durable, cotejo explícito del recibo propio de cierre y conservación idempotente antes de resolver, manteniendo bloqueo ante404/conflictos y sin reenvíos financieros. Archivo/capacidad paginados y evidencia operativa independiente pendientes.

## Evidencia confirmada

Fuente `fc7753ad12d2785c542d4e6d5fdb9539ad81abec`, CI49013689583/49013689617 success12/12 intento1. Local34 nuevas/64 dirigidas aprobadas, módulo3032 aprobadas/9 omitidas/0 fallos; Mongo117/117, backend de regresión33/33 y Chromium de regresión17/17. [SHA, resultados y límites](evidencias/CIERRE_BASE_ATOMICO_R272.json). Reconocimiento UI del cierre pendiente; --enforce exit1/#407 abierto, sin merge/Render.
