# Copia cifrada y revisión recuperable de cierres base — r275

## Plan, alcance y criterios

Entrada aa4357d5d06d407819c245c6f8771868048d6ef6/árbolf75bdb0271b2a5fe21bc98ce9edb4778a0b3479e, CI49031826872 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e intacta. #407/cuerpo/cuatro comentarios revisados; sin evidencia independiente nueva. Se revisaron instrucciones, README, continuidad, matriz y gastoInteligentePersonal; fechas del próximo ingreso y compra estricta ya cubiertas, sin repetir trabajo.

Un bloque de copia portátil del historial local de cierres y recuperación en revisión separada. No instala controles activos ni activa cuarentenas con cierre. No resuelve pendientes, reenvía movimientos o modifica MongoDB/caja. El archivo y frase deben guardarse por separado; no se contrata ningún servicio ni se atribuye custodia independiente.

- Paquete FP_CIERRE_BASE_PORTABLE_V1/alcance exclusivo. Conserva control original, catálogo literal y sobres de decisión/recibo de las referencias visibles en control/catálogo. Mantiene fecha, motivo, cuerpo monetario textual, C1 y propietario. Referencia sin decisión sigue sin decisión; no se convierte en cierre. Sobres parciales por cuota se conservan aunque falte su índice. Si faltan claves individuales, evidencia literal del catálogo puede verificarse en memoria y se marca su origen; el paquete conserva los null originales, sin inventar claves o sobres.
- Validación aislada: esquemas/cotas/propietario, huella de solicitud, decisión/C1/sellos, relación entre control/sobres/catálogo y ausencia de contradicciones. Control con flujos no base, cuerpo no reconstruible o referencia sin evidencia exigible: rechazo conservador, sin reparación. Límite200 referencias,32KiB por sobre,8MiB de plano; no poda ni reemplaza anteriores.
- Reutiliza el cifrado existente: AES-256-GCM, PBKDF2-SHA256/600000, sal16bytes, IV12bytes aleatorios, frase16–256. Versión/alcance/propietario del paquete se verifican tras descifrar. Archivo máximo12MiB. Captura argumentos antes de await y comprueba fuente antes/después de cifrar; cambio de sesión/fuente, frase incorrecta, metadatos o datos alterados rechazan sin instalar.
- Abrir muestra revisión con textContent y limpia frase. Conservar exige confirmación: guarda paquete inmutable por SHA256 y luego índice separado con readback. Cuota o índice interrumpido conserva original parcial; reanudar reutiliza el mismo literal. Reimportar no sobrescribe.20 revisiones y8MiB agregados, índice4KiB; al alcanzar capacidad falla sin truncar. Se verifican las revisiones anteriores antes de ampliar su índice.
- Retomar verifica índice/tamaño/SHA/paquetes completos y muestra historial después de recargar, sin depender del chat ni de un archivo temporal. Logout limpia vista/frase/archivo sin borrar revisiones. Controles y evidencias preexistentes en destino permanecen intactos. El almacenamiento de revisión sigue siendo local; guardar el archivo cifrado aparte es necesario.

## Validación pertinente

23 casos nuevos: AES real, aleatoriedad, revisión aislada e idempotencia, frase/usuario/metadatos/cifrado alterados, alcance/versión/campos, referencias duplicadas/extra, evidencia parcial y solo catálogo, contradicciones, cuota por fase/readback, cancelación/sesión, fuente cambiada, cotas, índice/original previo corrupto, límite20 sin poda, controles preexistentes y referencia sin decisión.

Fixture Mongo autorizado existente: usa recibo obtenido por HTTP/JWT real, exporta/descifra a destino separado, rechaza otro propietario, conserva/retoma sin reescritura ni instalar control. Snapshot BSON y fuente local intactos; cero GET/POST añadidos. Marcador FP_COPIA_CIERRE_BASE_V81_HTTP_MONGO. Sin Mongo local nuevo ni datos reales.

Chromium390/768/1440: descarga real, archivo sin texto financiero visible, frase incorrecta, apertura en otra vista, cancelación, cuota del índice con original parcial preservado, reanudación, recarga/retomar, reimportación idempotente, logout y desborde. Conserva las aserciones del cierre existente. Red interceptada; no es prueba de dispositivo físico/Safari ni del navegador contra backend real. Resultados efectivos/SHA/artefactos se incorporan después del CI exacto.

## Límites y siguiente paso

Solo incluye referencias visibles del control y catálogo; no enumera evidencia huérfana sin ninguna referencia, otros diarios, paquetes de cuarentena ni MongoDB. No es backup integral. Paquete verificado acredita coherencia histórica local y control criptográfico del archivo, no identidad de un custodio externo ni saldo actual. SHA no impide reescritura por administrador/XSS. Revisión descifrada se guarda en almacenamiento local del consumidor, no como cifrado adicional en reposo.

Abrir o conservar revisión no instala controles ni resuelve referencias. No activa la copia para asesoría; la vista de revisión no alimenta cálculos. Cuarentena base con cierre conserva el bloqueo existente hasta ampliar y verificar su contrato. sessionStorage puede perderse al cerrar pestaña: conserva archivo cifrado y frase aparte. Perder la frase puede impedir descifrar; no promesa de recuperación garantizada.

Siguiente: HEAD/#389/#407/CI; diseñar incorporación explícita de evidencias de cierre recuperadas, con cotejo GET propio fresco, control de destino/instalación parcial/idempotencia y originales preservados, sin registrar dinero ni liberar asesoría con evidencia histórica. Ampliación de cuarentena y archivo paginado pendientes.

#407/custodio/anclas independientes reales, roles/índices/validadores Mongo productivos, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO reales, cobertura/migración/compatibilidad operativa/carga/auditoría independiente/aceptación manual/dispositivos/Safari siguen pendientes. --enforce permanece exit1. Sin gates debilitados, cuotas/timeouts ampliados, merge/Render/main/Empresarial/Blushéa/datos reales/costos. Publicado en GitHub no equivale a Render desplegado/verificado.

## Evidencia confirmada y límite temporal de CI

Fuente c2d2918a990e3936f3944944b071dc110fc1dd4a/árbol d6461b4b0c2737722bed7003e8e90f4eaa347e40; CI49036546732 success4/4 intento1,49036546764 success8/8 intento2.23 nuevas; módulo3118 aprobadas/9 omitidas/0 fallos. Chromium18/18 con descarga/revisión en otra vista y cotas/recarga/retoma en390/768/1440. Mongo117/117 con recibo HTTP real y snapshot intacto; copia12188bytes sin instalar control ni GET/POST añadidos. Backend33/33 en revalidación; intento inicial agotó límite120000ms con28 aprobadas/5 canceladas. Mismo SHA y límites, sin cambio de suite ni atribución causal: diagnóstico temporal pendiente antes de afirmar estabilidad. [SHA, métricas, artefacto, incidente y límites](evidencias/COPIA_CIERRE_BASE_R275.json). --enforce exit1/#407 abierto, sin merge/Render.
