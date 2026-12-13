# Incorporación explícita de cierre recuperado al historial — r278

## Entrada, alcance y prioridad

Entrada43d36a73cb32218d2ab85e3235b218c965e41c05/árbol2804f3541106d00fca28eb8ec4355541094b20a3, CI49048055609 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e; rama integration/fp-hormiga-clasificacion-credito-v81. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones del usuario, README, continuidad, matriz, contratos/archivo/copia/interfaz y pruebas revisados. Próximo ingreso y compra estricta ya cubiertos; sin repetirlos.

Un bloque funcional: desde una copia abierta o retomada, incorporar una decisión de cierre al historial local mediante consentimiento y GET propio nuevo. Preserva primero el paquete recuperado completo e inmutable; coteja propietario, solicitud/C1, motivo/fecha/contexto y recibo; copia sobres literales y agrega referencias al catálogo. No instala control base, activa cuarentenas, resuelve pendientes, reenvía solicitudes financieras ni altera caja. Una referencia sin decisión permanece en revisión. Una decisión sin recibo puede incorporarse solo con recibo propio validado en esa acción; el null original de la copia permanece null.

## Criterios de aceptación

- Confirmación explícita y sesión vigente. Abrir/retomar no consulta ni incorpora por sí solo; cancelación no consulta. Cada incorporación/reintento exige GET nuevo a /v81/movimientos/cierres/:id con cache no-store;404, red, propietario/C1/hash/contexto/forma inválida fallan conservadoramente. No reutiliza un cotejo de otra acción como autorización.
- Preservar paquete e índice de revisión, control de destino y evidencias originales. Contradicción en sobre/catálogo se rechaza; ninguna evidencia existente se reemplaza. Caso mismo id/otro cuerpo en control destino se rechaza antes del GET. Referencias sin cuerpo no se inventan. No incorporar una referencia sin decisión de cierre.
- Conservar literales de sobres, incluidos originales disponibles solo en catálogo. Cotas100 decisiones/200 entradas/4MiB del archivo intactas; preflight de capacidad/ambas claves/catálogo antes de primera escritura. SessionStorage no es transaccional: cuota/readback puede dejar un parcial explícito; no borrarlo. Reintento coteja otro GET y completa solo claves ausentes/entradas anexadas, sin duplicar ni podar.
- Cambio concurrente de sesión/control/revisión invalida la acción; cambio de archivo durante awaits se detecta por cotejo de originales. Capturar recibo fresco antes del primer await para evitar mutación por referencia. No garantiza aislamiento contra otro escritor no cooperativo entre instrucciones síncronas/XSS.
- UI por cierre muestra cuerpo/decisión/recibo literal como historial, no saldo actual; botón separado de incorporación con confirmación, mensajes de fallo/parciales, historial consultable y logout limpia vista conservando originales. Disponible Hoy se invalida, requiere fuentes nuevas consistentes; revisión histórica no autoriza gasto.
- Casos normales, rechazo, cuota, repetición, capacidad, aislamiento y concurrencia local; HTTP/JWT/Mongo en fixture CI autorizado con BSON posterior al cierre intacto y cero POST agregado; Chromium390/768/1440 con GET interceptado, cancelación/404/hash/cuota/reintento/historial sin desborde. No atribuir prueba HTTP/Mongo a Chromium.

## Validación y límites operativos

Pruebas dirigidas y regresión local; ci:personal; --enforce debe conservar exit1 mientras haya bloqueos. Publicar con lease y árbol cotejado; confirmar CI del SHA exacto. Registrar resultados en evidencias/INCORPORACION_CIERRE_RECUPERADO_R278.json y checkpoint versionado al finalizar.

No es instalación de control activo ni adopción de cuarentena con cierre; ese contrato y la activación explícita permanecen pendientes. No recupera huérfanos sin referencia ni otros diarios. SessionStorage puede perderse al cerrar pestaña; conservar archivo cifrado y frase aparte. SHA local no acredita red ni impide reescritura administrativa/XSS. No es respaldo productivo independiente ni garantía de recuperación.

#407 sigue bloqueando liberación: custodio/anclas independientes reales, roles/índices/validadores productivos, respaldo completo independiente-retención-accesos-llaves-restauración aislada-RPO/RTO reales, migración/compatibilidad operativa, carga/auditoría independiente y aprobación manual de dispositivos/Safari pendientes. Gates/cotas/timeouts conservados. Sin producción, datos reales, merge, Render, main, Empresarial, Blushéa, costos ni servicios nuevos.

Siguiente: compatibilidad de cuarentena con decisiones/recibos de cierre y activación explícita mediante GET propio fresco para todas las referencias, sin instalar/autorizar automáticamente. Seguir observando variabilidad del ensayo sin reducir aserciones ni ampliar límites; obtener evidencia externa real de #407 antes de integrar/desplegar.
