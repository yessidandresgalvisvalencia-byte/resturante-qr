# Confirmación de calendario y listados tardíos — r315, bloque 2

## Hallazgo y corrección

El primer SHA del lote, `6db241dffa666ea601be57c962f0494dc3b45819`, aprobó las pruebas de recuperación, pero el CI de backend falló en `CALENDARIO_HTTP_INCIERTO_Y_RECHAZO_ANTIGUO`: esperaba el aviso «Recibo original confirmado» (línea87:1303 del ensayo protegido). La espera de Playwright agotó 30000 ms; el conjunto terminó por el límite global de 120000 ms, con 28 aprobadas/1 fallo/4 canceladas de33. Mongo previo117/117 aprobó. Run50593033289/job156110923481, intento1. No se presenta este SHA como CI verde.

La UI permitía que un listado iniciado antes de resolver una solicitud completara después y sobrescribiera el aviso de confirmación, rechazo o recibo no encontrado; también podía dibujar información obsoleta durante su verificación. Se reprodujo con promesas controladas, sin depender del reloj ni reintentar el mismo CI a ciegas: seis casos previos, uno aprobado/cinco fallos (200.322688 ms).

Al comenzar la petición explícita de resolución del recibo, la UI incrementa su versión de carga y descarta respuestas/errores del listado anterior. Para reenvío, esto ocurre después de la confirmación; cancelar no invalida la consulta previa ni envía cambios. El listado nuevo que el usuario solicita después funciona normalmente. No se añade HTTP, no se modifica el cuerpo/clave, no se confirma un recibo sin validarlo y no se alteran fuentes financieras, diario, formulario o caja.

## Aceptación y pruebas

Siete casos nuevos: listado que termina tras confirmar, listado durante validación del recibo, error tardío de listado, recibo404 con listado tardío, reenvío401 con error tardío, cambio de sesión con ambas respuestas en vuelo y cancelación del reenvío. El DOM y API se simulan en las pruebas de unidad; las solicitudes/locales originales se comparan literalmente. La confirmación real de recibos se mantiene en las regresiones existentes y el mismo ensayo nativo protegido.

Calendario y regresiones de copia/archivo/interfaz: **82/82**, 3889.495182 ms, cero fallos/omisiones. Una prueba nueva de cancelación amplía los seis casos de reproducción; no se inventa una séptima observación fallida. El bloque1 de entradas/cierre conserva sus 15 casos nuevos y64/64 dirigidos; total del lote **dos bloques/22 pruebas nuevas**. [Evidencia conjunta](evidencias/ENTRADAS_CIERRE_R315.json).

No se modifica `backend-recuperacion.browser.cjs` (blob bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4), normalizador (2976b7e2a80bcfabec94bcd585d6f4e6227a199a), timeout120000, concurrencia2, 32 casos, autenticación bcrypt12, cuotas, golden ni gates. Se corrige el producto; el fallo anterior se conserva.

## Límites y próximo paso

El fallo nativo es compatible con la carrera reproducida; no demuestra que sea la única causa de variabilidad o duración global. La aprobación posterior no certifica un SLO ni elimina posibles carreras diferentes (por ejemplo, otras consultas de historial). Las promesas viejas se ignoran al llegar, no se abortan sus requests. La UI sigue requiriendo recibo verificable, aislamiento de sesión y actualización explícita antes de otro cambio.

Confirmar CI del SHA corregido y guardar checkpoint. #407/custodio, retención y recuperación/roles/migración/aceptación operativa reales siguen pendientes. Sin merge ni Render ni cambios de main, Empresarial, Blushéa, costos o datos reales.

Fuente corregida r315 `0c633546715b8d8ceb2e249b33e90f47d990580b`, árbol `69eebfdb6abf1b56351238a8564dd28a1d864283`, padre `6db241dffa666ea601be57c962f0494dc3b45819`; lease/force:false/árbol igual. Local final de ambos bloques:4192 totales/4183 aprobadas/9 omitidas/0 fallos-cancelaciones (211290.135245 ms), recuperación64/64 y calendario82/82; ci:personal349/4 omitidas (4966.02538 ms). El primer SHA con fallo queda conservado; CI del SHA corregido debe confirmarse en evidencia. Sin merge/Render.

Cierre CI r315, 20 de diciembre de 2026, Colombia: fuente corregida `0c633546715b8d8ceb2e249b33e90f47d990580b` **12/12** trabajos, intento1. [Seguridad50594188571](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50594188571)4/4 y [V8150594188578](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50594188578)8/8. CI módulo4183 aprobadas/9 omitidas; core85/contratos61; Mongo117/backend33/Chromium18. Caso nativo de calendario TERMINADO en5127.028203 ms, backend101895.701157 ms dentro de120000; no se infiere SLO ni causa física única. Fallo6db241d conservado en evidencia. Auditorías0 conocidas prod/2 moderadas dev pendientes; dependencias publicadas sin cambios. Checkpoint documental hijo del SHA corregido, con lease/force:false/árbol igual; confirmar su propio CI después de publicar. Gate --enforce1 y #407 continúan; sin merge ni Render.
