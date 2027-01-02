# Tarjetas: previsualización verificada de anulación — V81, r191

## Corte y alcance

3 de diciembre de 2026, Colombia. HEAD real PR #389 `673c1d470c678d7ca2a9bd9c6330743aac9a417a`, árbol `6d56080cab5b2c441ca499478c02a7269972a086`, abierto/no fusionado. Integración `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios, no PR. Actions REST del HEAD sin filtro de evento: total_count0/workflow_runs[]. Fetch HTTPS ambas ramas, merge-tree contra base sin conflictos. Revisados README del proyecto/módulo, matriz/informe r190, instrucciones y servicios contables. No AGENTS.md encontrado en checkout/ancestros consultados.

Un bloque funcional completo de solo lectura: previsualizar el efecto de anular una compra o pago de tarjeta con recibo protegido, sobre una misma instantánea de fuentes, deuda, cuenta y cadena compensatoria. Implementa cálculo/consulta/interfaz/casos normales/fallos/integración y evidencia local. No aplica la anulación, no la habilita ni implementa aún su ciclo de escritura/restauración. Se mantiene el bloqueo genérico descrito en r190; no se cuenta una compensación financiera como completada.

## Criterios de aceptación

1. Identidad y referencia se copian antes de awaits. GET propio exige usuario JWT, referencia estable y tipo/ruta correctos; rechaza filtros. Comprueba índices de recibos/compensaciones/cursor antes de abrir sesión. No acepta usuario/deuda/cuenta/importe elegidos en query.
2. Recibo, movimiento original y evento se verifican por los controles r187. Exige movimiento ACTIVA sin vínculos a préstamo/recurrencia y verifica la cadena completa/cursor del usuario. Un ajuste ya existente para ese movimiento exige su futuro ciclo vigente: no infiere otra anulación.
3. Deuda y cuenta actuales se leen en la misma transacción snapshot/primary; no se sobrescriben fotos antiguas. El plan usa deltas de deuda y cupo realmente conservados en el recibo, con BigInt. Compra: invierte deuda/cupo y caja simulada0, sin inventar cuenta ni saldo. Pago: invierte deuda y cupo efectivo y simula retorno del monto a la cuenta original.
4. Cupo saturado se conserva exactamente: pago100 con disponible4990/total5000 liberó10, por lo que la simulación resta10 de cupo, no100. También admite delta de cupo0. Rechaza saldo/cupo negativos, cupo mayor al total, desbordamientos, cambio del límite original, moneda/propietario/cuenta inactiva o datos inseguros.
5. Respuesta ligada a recibo/transacción/solicitud/deuda, con observado, simulado y deltas separados; soloLectura:true, aplicaCambios:false, anulacionHabilitada:false, certificaSaldoActual:false. versionContexto es huella de recibo/fotos/cursor observados; no es firma, permiso, bloqueo, promesa de vigencia ni autorización para aplicar posteriormente. Consulta fechada no acredita banco.
6. UI agrega Simular anulación, sin aplicar a recibos de servidor. GET explícito, sin clave nueva ni confirmación de escritura. Valida propietario/referencia/hash/tipo/monto, enteros/rangos/deltas y ausencia de caja en compra antes de dibujar cifras. Cambios de sesión o página descartan respuestas; fallos retiran cifras simuladas previas. Muestra registros observados y simulados, sin recomendar gasto.

## Integración

Nuevo planAnulacionTarjetaPersonal.service.calcular copia entradas y valida efectos originales/currentes con aritmética exacta, sin modelos ni escrituras. operacionTarjetaRecuperablePersonal.previsualizarAnulacion reutiliza verificación raw de recibos/fuentes y registradorCompensacionPersonal.leerCadenaVerificada dentro del snapshot. Lecturas conservan límites: recibos/fuentes1MiB, batch1/maxTimeMS5000; cadena10000eventos/16MiB, índice por propietario/secuencia y cierre verificado. Son límites por lectura, no plazo global de red.

Rutas GET /tarjetas/compras/previsualizar-anulacion/:solicitudId y /tarjetas/pagos/previsualizar-anulacion/:solicitudId heredan auth/entitlement/no-store. Errores internos no se exponen. No hay nueva ruta de aplicación. La respuesta no expone fotos privadas completas ni contexto de red; solo identifica fuentes/huella y cantidades del propio usuario.

Interfaz se integra en listado de recibos r189; conserva controles/copias r190 y limpia vista por sesión/consulta. Nodo/textContent; no interpretación de contenido como HTML. Recursos control/tarjetas/main versionados en HTML20261203-previsualizacion-tarjeta-v81 para servir contrato junto; control/main no cambian de comportamiento.

Helper tarjetaControlAutorizado, ya conectado al fixture autorizado, prepara GET de servicio con propietario/cadena/fuentes reales y comprueba simulación deuda/caja y foto financiera intacta; marcador FP_TARJETA_PREVISUALIZACION. Preparado, no ejecutado aquí en Mongo real. No se crean colecciones/índices, migraciones ni dependencias; no cambia ningún gate.

## Evidencia local

Trece pruebas nuevas tarjetaPrevisualizacionAnulacion.test.js: delta de cupo10/0 y máximo exacto de caja; rechazo de flotantes/strings/getters/deltas falsos; saldo/cupo/desbordamientos/cuenta ajena/límite cambiado; servicio completo sin escribir; operaciones posteriores conservadas y versionContexto diferente; ausencia/tipo/usuario; recibo/Tx/evento/cursor/cierre corruptos; ajuste previo propio; índices antes de sesión/identidad copiada; HTTP/JWT/filtros/redacción; UI integrada GET con backend/BSON/transacción simulados y sin storage; respuesta con dinero/hash/dueño/habilitación inconsistentes; respuesta tardía de sesión anterior.

Dirigidas con regresión de recibo/interfaz/historial/copia:70/70 aprobadas,0 fallos/omisiones/cancelaciones,2793.803952ms. Suite node --test test/finanzas-personales/*.test.js:2094 casos,2085 aprobados,9 omitidos,0 fallos/cancelaciones,22508.571412ms. npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3134.451053ms. Sintaxis y git diff --check correctos. Omisiones no equivalen a aceptación; tiempos locales no acreditan escala.

Pruebas usan servicios/cifras/controles reales con modelos/BSON/transacciones y DOM simulados. No acreditan snapshot físico, roles DB, descarga/browser/dispositivo ni entorno operativo. El helper Mongo requiere entorno autorizado y ejecución sin omisiones.

## Límites y siguiente paso

Simulación de la primera anulación sobre movimiento con recibo r187 íntegro. No restaura, no corrige importe ni calcula estados ya compensados; no adopta históricos sin recibo. Puede quedar obsoleta inmediatamente después de la consulta. Los saldos son registros contables observados, no certificación bancaria ni Disponible Hoy.

Antes de aplicar: ampliar el contrato de evento/identidad/enlace al recibo y delta de cupo, preservar hashes históricos, reservar capacidad de retorno, actualizar estado/proyecciones/caja y serializar con escritores existentes. Nueva aplicación debe releer todo en su transacción, comparar contexto, registrar cadena/idempotencia/outbox y confirmar deuda/cupo/caja atómicamente. versionContexto sola nunca autoriza una escritura. Cubrir concurrencia con compra/pago, rollback de cada etapa, restauración exacta y no duplicación antes de habilitarla.

Siguiente bloque prioritario: implementar ese ciclo completo y proyecciones compatibles; después archivo sin pérdida, cierre/adopción de solicitudes y aprobación/escritores restantes. Retomar siempre instrucciones/matriz/informe, HEAD/base/389/407/CI exacta y actualización con lease.

Siguen pendientes Actions del SHA exacto sin runs (causa no diagnosticada; sin dispatch expuesto actualmente ni run fallido exacto que reintentar), Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json: exit100/open:Operation not permitted antes de conexión; no repetir idéntico ni eludir permisos), #407/custodia/anclas/auditoría independientes reales. Exigir tres workflows/13jobs y evidencia Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones. Node24/Mongoose9/driver7 locales no acreditan Node20/Render.

Backups durables completos/retención/acceso/restore aislado/RPO-RTO, roles sin UPDATE/DELETE de historial, índices/validadores/credenciales admin-app separados, históricos/migración, seguridad/concurrencia/carga, dispositivos380/1280/Safari y compatibilidad/informe final siguen pendientes. Cifrado/Map o custodia simulada no son respaldo independiente ni certificación. Sin garantías inventadas.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, usuarios reales, operaciones destructivas ni costos nuevos. SHA/árbol/evidencia de publicación se registran en checkpoint hijo.

## Publicación r191 — 3 de diciembre de 2026, 22:49 Colombia

Código `57e2f90dbb23a867ebdbee4882cddb02529dd08c`; padre `673c1d470c678d7ca2a9bd9c6330743aac9a417a`; árbol `21141b0d6fcb049343f81a043ca73bd3a3dda2ee`. Nueve archivos del lote coinciden por árbol Git local/remoto. Actualización de integration/fp-hormiga-clasificacion-credito-v81 con expected_sha del padre y force:false, confirmada. Base feature/finanzas-personales permanece `652126a03f19fbec3c529cad1e84bff11cd3699e`.

Actions REST del código exacto sin filtro de evento, consulta2026-12-04 03:49:41 UTC (3 dic22:49:41 Colombia): `{"total_count":0,"workflow_runs":[]}`. No equivale a CI verde ni a causa diagnosticada. Se genera checkpoint hijo exclusivamente documental; verificar su HEAD y CI exacta al retomar. Gates intactos, sin merge ni Render. Cálculo/consulta/interfaz de simulación publicados; anulación financiera todavía no habilitada. Próximo: contrato de evento/enlace al recibo, cupo efectivo, cadena/capacidad/proyecciones y unidad atómica deuda/cupo/caja antes de habilitar el ciclo.
