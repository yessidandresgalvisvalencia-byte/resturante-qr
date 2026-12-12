# Decisión y recibo de cierre base conservados — r273

## Alcance y aceptación

Entrada a986756ef57cf1af4149cb5c1bc0b333056637da, árbol7104715388a4ede8357fc48be52d58bc77d239db, CI49014573676 success4/4. PR389 abierto hacia feature/finanzas-personales (base652126a03f19fbec3c529cad1e84bff11cd3699e), #407 sigue abierto, cuerpo y cuatro comentarios revisados. Se revisaron instrucciones, README, continuidad, matriz y gastoInteligentePersonal; próximo ingreso y compra estricta ya cubiertos, sin repetir cambios.

Componente de archivo recuperable del protocolo CIERRE_BASE; no es la integración de pantalla. Módulo browser/CommonJS independiente, sin HTTP, sin resolver controles ni cambiar caja. Su consumidor debe obtener el recibo por GET propio autenticado, comprobar vigencia y guardar/indexar antes de resolver explícitamente. Un hash válido por sí solo no autentica el origen de red ni acredita saldo actual.

Criterios del componente:

- Preparación por confirmación explícita, con solicitud base literal, huella canónica, cinco campos de decisión exactos, motivo8–240 sin controles y fecha civil Bogotá. Instante no futuro ni anterior a solicitud. Primera decisión conservada antes de habilitar envío por el futuro consumidor; repetición reutiliza fecha/cuerpo/motivo, nunca los regenera ni sustituye.
- Recibo estricto propio CIERRE_BASE, cero centavos, noAplicada/cerrada, confirmado=false, modificaCaja=false, certificaEstadoActual=false. Coteja intención, motivo, fecha, instante, versión/hash anterior y C1 público con dominio y compromiso contextual exactos del servidor. Campos adicionales/privados, propietario ajeno, importe/tipo/firma/cuerpo contradictorios se rechazan.
- Sobres separados de decisión y recibo, sellos SHA256 con dominio/propietario/literales. Catálogo conserva las entradas previas y sus literales; DECISION precede a RECIBO. Máximo100 IDs/200 entradas/4MiB de catálogo,32KiB por sobre, solicitud4KiB y recibo16KiB. No poda, sobrescribe originales ni borra datos al alcanzar capacidad.
- Cuota o readback fallido no se interpreta como éxito. Sobre parcialmente escrito queda consultable; se reanuda con la misma decisión/recibo y se indexa antes de devolver estable. No promete transacción de almacenamiento browser: solo comprobaciones de vigencia/valor previo/readback, fallo conservador ante otro escritor y captura de argumentos antes de await.
- Historial consultable por catálogo con decisión y recibo literales, independiente del control de pendientes. No hay método de borrar ni modificar dinero. 404/objeto de error, respuesta de otro dueño o ausencia de recibo no cierran una intención.

## Validación

47 casos nuevos del componente,79 dirigidos junto al cierre backend: normal, contrato C1 del servidor, browser sin require en VM, extremo monetario textual, fechas de medianoche Bogotá, cancelación, recibos alterados, conflictos con C1 válido, cuotas por fase, fallo al indexar recibo, readback ignorado, captura antes de await, sesión cambiada, escritura concurrente detectada, originales intactos y límite100 sin truncar. VM no es navegador real ni prueba de dispositivos.

Fixture Mongo autorizado existente extendido, sin servidor local nuevo: decisión preparada antes del POST de cierre ya ensayado; recibo GET propio real/JWT se valida y conserva; cuota del catálogo deja sobre intacto; recarga reanuda sin reescritura. El control original sigue pendiente/bloqueado, otro propietario es rechazado y huellas BSON de ledger/caja no cambian por archivar. No añade POST ni GET al escenario existente. Marcador FP_ARCHIVO_CIERRE_BASE_V81_HTTP_MONGO. Resultados efectivos/SHA/CI se registran en el checkpoint tras ejecución, sin asumirlos.

## Límites y siguiente paso

No se carga en la página ni conecta aún al controlador/API común. No se completó el bloque funcional de cierre desde interfaz; solo su componente de conservación/cotejo. La interfaz actual y cuarentenas siguen bloqueadas ante cierre; no se relaja ese gate. Siguiente ejecución: HEAD/#389/#407/CI, integrar preparación/envío con cuerpo conservado, GET propio y archivo antes de resolución, historial accesible, casos de conflicto/404/cuota/sesión/concurrencia y Chromium390/768/1440. Nunca reenviar dinero ni crear ID sustituto automáticamente.

Almacenamiento local suministrado por el consumidor: si es sessionStorage puede perderse al cerrar la pestaña; este catálogo aún no se incluye en la copia cifrada portátil actual. Exportación/importación/recuperación del cierre, archivo paginado y respaldo independiente siguen pendientes. SHA local no impide reescritura por administrador/XSS ni detecta eliminación total sin referencia externa. No es cifrado ni custodia independiente. Nunca usarlo como evidencia única de saldo, de rechazo de intento o de integridad productiva.

#407, custodio/anclas reales, permisos/índices/validadores Mongo productivos, backup completo independiente/retención/acceso/llaves/restauración aislada/RPO-RTO reales, cobertura/migración/compatibilidad/carga, auditoría independiente, aceptación manual/dispositivos/Safari siguen pendientes. --enforce mantiene exit1. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. GitHub publicado no equivale a Render desplegado/verificado.

## Evidencia confirmada del componente

Fuente a588051076333de8519144fd5dccd249e9bebdfd/árbol3a1c49228efa523a62d7abf22c4c055030771509; CI49025058750/49025058786 success12/12 intento1.47 nuevas/79 dirigidas; módulo3079 aprobadas/9 omitidas/0 fallos local y CI. Mongo117/117 confirmó el marcador nuevo de archivo: decisión antes de POST, GET propio real, cuota/recarga/idempotencia, originales/pendiente bloqueado y foto BSON intactos. Backend de regresión33/33 y Chromium de regresión17/17; no prueba de UI nueva. --enforce exit1/#407 abierto. [Resultados, SHA, huellas y límites](evidencias/ARCHIVO_CIERRE_BASE_R273.json). Siguiente: integrar interfaz y después copia portátil, sin parcial a Render.
