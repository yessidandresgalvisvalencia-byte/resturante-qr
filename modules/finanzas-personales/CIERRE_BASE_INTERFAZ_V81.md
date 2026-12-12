# Cierre base explícito desde interfaz — r274

## Plan, alcance y aceptación

Entrada a68efe8a55f2c392cbe8569fcf07beb120bc8fd9/árbol63aa9c61888d7d3092961507e43f0b223ba345ed, CI49025673516 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e intacta. #407/cuerpo/cuatro comentarios revisados; no evidencia nueva de custodio real. Instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados; fecha de próximo ingreso y compra estricta ya cubiertas, sin repetir trabajo.

Un bloque de interfaz para intenciones base del control activo. No activa cierres de cuarentenas importadas. Backend CIERRE_BASE r272 y archivo de decisión/recibo r273 conservan su contrato. No modifica sus fuentes fijadas ni manifiestos de compatibilidad, cuotas, timeouts, roles o índices.

1. Ver intención original, ingresar motivo8–240 y confirmar. La decisión con fecha civil Bogotá, instante y cuerpo exactos se conserva/indexa antes de habilitar envío; se reutiliza tras recarga. No sustituye motivo/fecha ni crea otro ID. La decisión bloquea otros envíos financieros por API común y controladores de inicio.
2. Enviar explícitamente la decisión conservada a POST /v81/movimientos/cierres, con Idempotency-Key original, control específico y comprobación de sesión/registro/decisión antes de fetch. Cliente anterior sin controlador/historial actualizado falla antes de enviar. El acuse, rechazo o pérdida de respuesta solo libera el estado en curso: no elimina el pendiente ni acredita saldo.
3. Consultar GET propio de cierre, cotejar DTO/C1/propietario/solicitud/motivo/fecha y conservar sobre/catálogo con readback. La consulta mantiene el pendiente.404, recibo ajeno/alterado, cuota o fallo de sesión preservan originales y bloqueo; no son prueba de rechazo.
4. Resolver por confirmación y otro GET propio fresco. Primero conservar e indexar el recibo, luego resolver solamente esa referencia del control. Fallo al guardar control conserva pendiente y evidencia para reintento. Disponible Hoy se invalida y exige fuentes actuales consistentes; evidencia histórica no autoriza gasto.
5. Historial separado conserva solicitud/decisión/recibo literales después de resolver; logout/cambio de sesión limpia vista sin borrar almacenamiento. Presentación usa textContent, motivo etiquetado, estados y controles explícitos. Un resultado fallido nunca muestra mensaje de resolución exitosa.

Carrera donde ganó el registro financiero: consultar su recibo base original sigue siendo válido para resolver, conservando antes la decisión de cierre indexada. No interpretar409 como cierre confirmado, no anular compras reales ni devolver dinero mediante este flujo.

## Pruebas y evidencias

16 casos dirigidos nuevos de flujo/control/API común extraída,63 con archivo: respuesta perdida y replay exacto, GET fresco antes de resolver, errores401/403/404/409/422/503, cancelación, clave/confirmación/ruta, bloqueo de otros inicios, recarga, cuota/readback, propietario, sesión, concurrencia y cuarentena.

Fixture Mongo autorizado existente extendido: API común real para replay explícito de cierre cuya respuesta se descarta, dos GET propios (consulta y resolución), recibo archivado antes de resolver, historial accesible y snapshot BSON posterior al cierre intacto. No POST financiero ni nuevo evento por replay. Marcador FP_FLUJO_CIERRE_BASE_V81_HTTP_MONGO. La fase previa del archivo se verifica aún bloqueada; luego el marcador de flujo verifica resolución. No iniciar Mongo local ni alterar datos reales.

Chromium previsto390/768/1440 con red interceptada: cancelación, decisión antes de POST, respuesta descartada, recarga,404/hash alterado, cuota de catálogo, recibo parcial reutilizado, GET fresco al resolver, historial literal, logout y desborde. Capturas con SHA256 cuando CI las genere; no son dispositivo físico, Safari, aceptación manual ni backend real. Backend real se comprueba por el fixture separado. SHA y resultados efectivos se incorporan tras CI del commit exacto.

## Límites y siguiente paso

La decisión conserva lo presentado por el propietario: no acredita recepción previa de una intención no registrada. Cerrar reserva la clave y no anula compra real ni afecta caja. Historial/decisión/recibo locales siguen fuera de la copia portátil cifrada actual; cerrar la pestaña puede perder sessionStorage. No se borra almacenamiento ni se simula backup independiente. Después de este bloque: incluir estas evidencias en exportación/importación cifrada y recuperación verificable; cuarentenas con cierre necesitan contrato propio y siguen bloqueadas.

#407 permanece abierto: custodio/anclas independientes reales, roles/índices/validadores Mongo productivos, backup completo/retención/accesos/llaves/restauración aislada/RPO-RTO reales, cobertura/migración/compatibilidad operativa/carga, auditoría independiente y aceptación manual/dispositivos/Safari pendientes. --enforce conserva exit1. No certificación absoluta ni capacidad de un millón acreditada. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. Publicado en GitHub no equivale a desplegado y verificado en Render.

## Evidencia confirmada

Fuente f828b89136b879775bbea651a485e6d452f89d3a/árbol2567985a8c325b3afa0391c525ae2e3278733119; CI49031220550/49031220563 success12/12 intento1.16 nuevas/63 dirigidas aprobadas; módulo3095 aprobadas/9 omitidas/0 fallos local y CI. Mongo117/117 confirmó API común real, replay con respuesta descartada,2GET propios, archivo antes de resolución y snapshot BSON intacto. Backend de regresión33/33; Chromium18/18 con flujo nuevo en390/768/1440, capturas SHA256 y red interceptada. No equivale a dispositivo físico, Safari, aceptación manual ni navegador de cierre contra backend real. [SHA, métricas, artefacto y límites](evidencias/CIERRE_BASE_INTERFAZ_R274.json). --enforce exit1/#407 abierto; próximo bloque copia cifrada y recuperación del historial de cierre. Sin merge/Render.
