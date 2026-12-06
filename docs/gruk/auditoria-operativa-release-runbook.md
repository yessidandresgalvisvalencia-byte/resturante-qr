# Auditoría Operativa — autorización de liberación y reversión

Estado inicial: NO-GO hasta completar todas las puertas obligatorias.
No modificar Finanzas Personales ni la configuración de Auditoría Financiera.

## G0 — Versión exacta
- Registrar SHA candidato y SHA vigente en Render. No liberar un SHA distinto al certificado.
- Exigir todos los workflows aprobados, documentar pruebas omitidas y cobertura equivalente.
- Comparar candidato con main inmediatamente antes de fusionar.
- Mantener autoDeploy desactivado.

## G1 — Respaldo productivo (obligatorio antes de desplegar)
- El responsable autorizado de MongoDB debe identificar el clúster y base efectivamente usados por el servicio productivo sin copiar URI ni secretos al PR.
- Obtener respaldo consistente de la base completa, no solo de las colecciones nuevas.
- Registrar identificador del respaldo, hora UTC, alcance, método de consistencia y ubicación protegida.
- Restaurar exclusivamente a un destino independiente autorizado; nunca sobre producción.
- Acreditar integridad, índices, controles de acceso, muestras no sensibles de conciliación y tiempo real de restauración.
- Registrar evidencia y aprobación del responsable. No almacenar datos personales, archivos de respaldo ni credenciales en GitHub.
- El preflight nativo de almacenamiento es una comprobación de lectura/capacidad, NO respaldo ni prueba de recuperación.
- No activar GRUK_NATIVE_REAL_BACKUP_ENABLED para eludir la restricción de almacenamiento standby.

## G2 — Publicación oscura (requiere aprobación expresa)
- Tras G0 y G1, fusionar candidato revisado y certificar SHA resultante.
- Conservar variables existentes; establecer GRUK_OPERATIVA_RELEASE=false, GRUK_AUDITORIA_OPERATIVA_API=false, GRUK_AUDITORIA_OPERATIVA_AUTO=false, GRUK_OPERATIVE_EVENTS_ENABLED=false y GRUK_OPERATIVA_EMERGENCIA=true.
- Desplegar SHA exacto y verificar /health, /ready, conexión Mongo, autenticación y continuidad de Auditoría Financiera.
- Verificar índices reales de las cinco colecciones; no ejecutar syncIndexes ni eliminar índices existentes. Si falta un índice, preparar migración aditiva revisada y autorizada.
- Validar que el endpoint operativo devuelve 404 a una sesión autorizada con módulo deshabilitado.

## G3 — Piloto lectura (requiere autorización e identificador real)
- Elegir empresa piloto con autorización verificable. Nunca usar IDs sintéticos ni comodines.
- Configurar GRUK_OPERATIVA_EMPRESAS con el ObjectId canónico y GRUK_OPERATIVA_RELEASE=true, GRUK_OPERATIVA_EMERGENCIA=false, GRUK_AUDITORIA_OPERATIVA_API=true.
- Mantener AUTO y EVENTOS deshabilitados. Verificar dueño/admin autorizados, empleado denegado, empresa excluida 404, aislamiento de sedes.
- No avanzar ante errores, ausencia de índices o evidencia insuficiente.

## G4 — Captura y automatización (aprobación separada)
- Habilitar EVENTOS solo después de validar creación y transición normal de pedidos; después habilitar AUTO.
- Verificar hallazgo con datos reales autorizados o fixture expresamente segregado; no fabricar desperdicio/ventas en producción.
- Validar entrega, mensaje explicativo, solución, recepción, historial, ausencia de duplicados e aislamiento.
- Monitorizar errores, tiempos, CPU/memoria, operaciones Mongo, backlog y eventos de vigilancia. Registrar línea base y cambios. No afirmar entrega a todos los destinatarios por un único ACK.

## Reversión
- Ante fuga de datos, error de autorización, regresión financiera, falta de disponibilidad o fallos persistentes: detener ampliación, activar GRUK_OPERATIVA_EMERGENCIA=true y deshabilitar API/AUTO/EVENTOS/RELEASE mediante configuración y reinicio controlado.
- El interruptor requiere aplicar la configuración al proceso; no es un kill switch remoto instantáneo.
- Si continúa la regresión, redeplegar SHA anterior exacto, sin restaurar base sobre producción ni eliminar colecciones.
- Confirmar /health, /ready, autenticación, ventas/pedidos y Auditoría Financiera. Mantener trazas y evidencia de incidente.
- Restaurar datos solo bajo procedimiento independiente de recuperación, autorización expresa y evaluación de cambios posteriores al respaldo.

## Evidencia de salida
Registrar fecha UTC, SHA, identificador de deploy, resultados de pruebas, referencia de respaldo y restauración, aprobación, empresa piloto (referencia interna), incidencias, decisión GO/NO-GO y responsable. Sin secretos ni datos de clientes.
