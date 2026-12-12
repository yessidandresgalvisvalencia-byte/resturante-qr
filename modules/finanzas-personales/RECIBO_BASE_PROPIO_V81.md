# Recibo propio de ingreso/gasto V81 y cotejo explícito

## Plan r265, alcance y entrada

Entrada verificada `8c91dcd4176e5ae668d7f040041a624fd2fa3f2f`, árbol `d380432506c291b8f0f7724b864c339e1ed8dbee`, CI48955483057 success4/4. PR389 abierto/no fusionado hacia feature/finanzas-personales; base `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 sigue abierto: revisión del cuerpo y cuatro comentarios sin evidencia independiente nueva. Instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados; fechas de próximo ingreso y evaluación estricta de compra ya resueltas, sin repetirlas.

Un bloque: GET privado autenticado /v81/movimientos/recibos/:id y botón explícito «Consultar registro propio» en la vista de solicitudes originales. El servidor audita formato, cadena C1 y proyección C2 completos en snapshot/primary del propietario; publica únicamente el evento base histórico. El navegador coteja cinco campos originales, monto exacto BigInt, propietario y SHA256 C1, con compromiso contextual cuando exista. No reenvía, no resuelve el control pendiente ni acredita saldo/estado actual.

## Criterios y fallos

| Caso | Resultado exigido |
| --- | --- |
| Evento INGRESO/GASTO legado o contextual propio | Recibo mínimo histórico y cotejo con cuerpo conservado exacto |
| Monto, ID, tipo, fechas, propietario, hash, versión o campos contradictorios | Cotejo rechazado; original y bloqueo permanecen |
| Evento corregido posteriormente | Se muestra el original histórico, sin certificar vigencia ni saldo |
| Usuario distinto, sin JWT, filtros/cuerpo/ID inválidos | 404/401/400, sin datos parciales ni lectura cruzada |
| Lectura fallida o cadena/proyección inconsistente | 503/409, sin recibo parcial ni escritura |
| Más de2000 eventos/8MiB o DTO mayor16KiB | 422; no truncar ni borrar historia, conservar solicitud |
| Clave contextual ausente | Verificar compromiso público existente sin exponer contexto privado |
| Interfaz | GET solo por clic explícito; verifica sesión/control/cuerpo antes y después; textContent y sin POST |
| Ausencia, alteración, recarga o logout | No prueba rechazo definitivo; conserva cuerpo y estado pendiente |

Se reutiliza lector acotado: medición BSON antes de materializar, límite2001 y maxTimeMS5000 por consulta; sin aumentar cotas/gates/timeouts ni crear cabeza en vacío. Eventos con corrigeId/motivo/tipoCorregido no nulos no se reinterpretan como cuerpo base de cinco campos:409 conservador. Cache-Control private,no-store,max-age=0 en éxitos/fallos. Rate limit y autorización personal existentes antes del handler.

## Evidencia y validación

32 pruebas unitarias nuevas para legado/contexto, vinculación exacta/importe máximo, alteraciones, consulta tras corrección, auditoría íntegra, capacidad, cierre de sesión Mongo, errores y handler sin filtración. Módulo local2857:2848 aprobadas/9 omitidas,0 fallos; ci:personal353:349/4. --enforce exit1 confirmado. Fuente69c5c9b3d4761a0d2a6bbb9e264de319f52f51d1, árbol2370241d3549309f5c0dc88cfd19e948b429f7c7 publicados con lease.

El helper Mongo autorizado existente añade seis GET HTTP/JWT reales sobre datos sintéticos: recibo propio200, sin clave contextual200, ajeno404, filtro400, ID400, sin JWT401. Comprueba cuerpo local intacto, control bloqueado, un único POST original y huellas BSON/caja idénticas antes/después. Sin Mongo local ni producción.

El helper Chromium existente añade tres GET explícitos por ancho390/768/1440: recibo válido, hash alterado y404. Preserva solicitud y control; recarga/logout/aislamiento y sin desborde. HTML/scripts reales con red sintética interceptada, no dispositivo físico. Resultados exactos/artefactos verificados a continuación.

CI48971319282 (intento2) y48971319281 (intento1) success12/12 para el SHA exacto. El primer trabajo Chromium150622580551 falló antes de pruebas al responder403 packages.microsoft.com durante instalación; un reintento exclusivo150623767167 pasó17/17 en25645.617161ms. Primer pedido de reintento fue rechazado porque el run seguía ejecutándose; se esperó su término. No cambios de gates/cuotas/timeouts. Módulo CI2857:2848 aprobadas/9 omitidas; núcleo85/85, contratos61/61 y ci:personal349/4.

Mongo autorizado117/117 en74294.426546ms: seis GET con JWT real, propietario propio200, sin clave contextual200, otro propietario404, filtros/ID400, sinJWT401; cuerpo original, control bloqueado y huellas BSON/caja intactos. Un único POST original del fixture, sin reenvío. Backend33/33 en89963.323765ms de120000. Chromium en390/768/1440 valida GET explícito/cotejo válido/alterado/ausente, ceroPOST, recarga/logout/aislamiento/sin desborde; red interceptada, no dispositivo físico. Artefacto16615283726 / fp-recuperacion-browser-69c5c9b3d4761a0d2a6bbb9e264de319f52f51d1,1880604bytes no expirado al consultar. SHA256 de capturas y jobs en evidencia JSON.

Copia de regresión sintética68 colecciones/194 documentos/267030bytes,18 propietarios/saldo cuentas41566minor: captura80ms/restauración969ms/edad1063ms, custodiaIndependiente=false/rpoProduccion=false. No acredita recuperación productiva. Auditoría de dependencias productivas0 vulnerabilidades conocidas; desarrollo2 moderadas pendientes. No certifica ausencia de vulnerabilidades ni estabilidad/carga/mejora causal.

[Informe trazable](evidencias/RECIBO_BASE_PROPIO_R265.json). SHA/CI del checkpoint documental constan en historial/PR, sin atribuirle otra ejecución funcional.

## Límites y siguiente paso recuperable

No persiste aún el recibo cotejado ni libera asesoría/control. No es firma externa, ancla independiente ni prueba cliente de cadena completa. Servidor verifica cadena completa dentro de cotas; cliente verifica vinculación C1 del evento recibido. La copia de sesión puede perderse al cerrar/limpiar pestaña y no protege ante XSS/control total de navegador. Un recibo ausente/inaccesible/fuera de capacidad no acredita no aplicación: mantener cuerpo y clave.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; conservar recibo cotejado y diseñar resolución explícita vinculante del pendiente sin duplicar efectos, copia cifrada externa de intención y ampliación verificable de capacidad sin perder originales.

#407 mantiene custodio/anclas reales, copias independientes completas con retención/accesos/llaves/RPO-RTO reales, roles/índices productivos, compatibilidad/migración/carga/auditoría externa y aceptación manual/dispositivos/Safari pendientes. --enforce debe seguir rechazando preparación productiva sin evidencia. Sin merge ni Render ni main/Empresarial/Blushéa/datos reales/costos. Publicación GitHub no equivale a despliegue verificado.
