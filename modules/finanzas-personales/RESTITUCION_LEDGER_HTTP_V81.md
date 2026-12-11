# Restitución V81: API privada y recibos — r244

10 de diciembre de 2026, Colombia. Un bloque de API/recibo integrado con el backend r243; interfaz aún pendiente. Exclusivamente Finanzas Personales, sin merge ni Render.

## Entrada verificada y plan

HEAD e40c37a98813cea202fac306798ecd83dfbd7609, árbol cb64be12e9bbdaf6e9b8a1071ec09c2e01499ef2; índice local igual al árbol remoto. PR #389 abierto/no fusionado, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. CI48712110371 success. #407 abierto/cuerpo y cuatro comentarios releídos, sin evidencia independiente nueva. README raíz/módulo y matriz/checkpoint r243 revisados; sin AGENTS.md local.

Se prioriza exponer el contrato append-only ya probado y permitir consultar su confirmación sin reenviar escrituras. No cambia hashes/modelo/índices ni permisos. No se abre escritura V81 en producción.

## Contrato

Base /api/finanzas-personales:

- POST /v81/restituciones: cuerpo exacto con id estable, anulacionId, anulacionHash, fechaContable, timestamp, motivo y confirmacion:true. IDs HTTP ASCII alfanuméricos/guion/guion bajo de1 a128 caracteres. Cero importe aportado; no acepta propietario/campos extra. Fecha civil Bogotá y timestamp válidos no futuros, motivo y hash exactos según backend r243. Responde200 tanto al confirmar como al recuperar la misma solicitud.
- GET /v81/restituciones/recibos/:id: solo la clave propia; sin query ni cuerpo. Consulta cadena completa/cabeza/proyección en una misma transacción snapshot primaria. Nunca crea cabeza ni llama al escritor, incluso sin recibo.404 significa recibo propio no encontrado en esa instantánea, no prueba que una solicitud pendiente no pueda confirmarse después.

Ambas rutas atraviesan JWT personal y entitlement; dueño solo de personalAuth verificado, no cuerpo/query/cabeceras. Cache-Control private,no-store,max-age=0 se aplica antes de autenticación y conserva rechazos. Limitador V81 existente en ambas rutas; producción exige Redis listo y modo redis, sin fallback local. GET comparte cuota con POST: ante429/503 conservar pendiente y volver a consultar después, nunca crear clave nueva.

Recibo público por lista explícita: evento con id/tipo/montoCentavos:"0"/versión/referencia y hash de anulación/confirmación/motivo/fecha/timestamp/hashes. No expone Mongo _id, usuarioId ni otros campos internos. confirmado:true confirma el evento histórico; modificaCaja:false y certificaEstadoActual:false evitan confundir versión5 recuperada con el estado actual de cabeza8. El recibo no acredita saldos, cuentas, pagos ni Disponible Hoy.

Errores400/401/403/404/409/503, inesperados500, sin texto interno/credenciales. Conflicto transitorio409 conserva instrucción CONSULTAR_MISMO_ID; no inventa rechazo definitivo del commit. Hash/cabeza/cadena o estado semántico incoherentes rechazan409, también si el evento solicitado parece correcto.

## Criterios y validación

| Criterio | Evidencia prevista/implementada |
| --- | --- |
| Autenticación/aislamiento | JWT real, tokenVersion antigua401 y sesión ausente401 en POST/GET; ajeno409 al restaurar y404 al consultar; no-store también en errores. |
| Confirmación estricta | Confirmaciónfalse/campo propietario extra400; hash/ref exactos validados por r243; datos sin efectos en Mongo. |
| Concurrencia | Dos POST reales con misma clave del segundo ciclo: un evento versión8; respuestas200/409 permitidas y GET converge al recibo confirmado. |
| Respuesta perdida | Se descarta respuesta HTTP confirmada y se consulta GET; foto completa de eventos/cabezas sin cambio entre GET, histórico, fallo y consulta ausente. |
| Histórico | GET de REST1 tras cabeza8 mantiene versión5/hash originales y certificaEstadoActual:false. Cambiar motivo con misma clave409. |
| Integridad/fallos | Pruebas puras de snapshot, cabeza ausente con eventos, adulteración intermedia, tipos distintos y404; sesión se cierra en éxito/fallo. Estados seguros400/403/404/409/503/500 sin filtrar errores internos. |
| Regresión | Suite r243 y copia BSON de68 colecciones intactas; nuevo HTTP opera sobre los mismos nueve eventos de la muestra, sin agregar propietarios/caja. |

11 pruebas nuevas/30 dirigidas con r243 aprobadas. Local módulo2485 aprobadas/9 omitidas/0 fallos (25593ms), ci:personal349/4/0 (1637ms). Mongo HTTP físico y CI exacta pendientes hasta cierre; las omisiones locales no se presentan como integración ejecutada.

## Límites y siguiente paso

Falta UI accesible con selección de anulación propia/ciclo vigente, confirmación explícita, solicitud exacta persistida antes de enviar y recuperación de incertidumbre por GET; pruebas de dispositivos y aceptación visual reales. Falta completar captura de contexto de auditoría HTTP protegida para este contrato (IP/dispositivo/origen bajo política verificable): evento actual registra dueño/instante/motivo/hashes, no se afirma auditoría contextual completa. No incorporar metadatos sin firmar a eventos ni regrabar historial para suplirlo.

La lectura/escritura completa O(n) no prueba gran historial/carga/millón de usuarios. Los binarios anteriores no conocen RESTAURACION; índice nuevo y compatibilidad de todos los lectores deben verificarse antes de activar. Ensayos HTTP locales sintéticos no acreditan configuración Redis, permisos o salud de producción. Copia aislada no acredita custodio independiente/retención/acceso/llaves/RPO-RTO productivos.

Siguiente: CI exacta y evidencia de este bloque; selección/confirmación/UI/recuperación y contexto de auditoría sin mutar originales. Luego ciclos de cuentas/recibos, migración histórica, dispositivos/carga/compatibilidad y matriz. #407 y evidencia independiente/roles e índices productivos siguen pendientes. Gates intactos; sin main/Empresarial/Blushéa, datos reales ni costos. Tarea activa.
