# Checkpoint R427 — distinguir exclusión del cliente y retransmisión HTTP
29 de diciembre de 2026, Colombia. Padre observado: `96d120f65f0855c9c1911ff5ed9d2dd1e5df5c1b` (R426).
PR #389 abierto, sin fusionar: `integration/fp-hormiga-clasificacion-credito-v81` → `feature/finanzas-personales`; base `1bc33d8518ef7f3d319f98126cbc87540a47fba4`.
Revisados PR, #407 y sus cuatro comentarios, checkpoint R426, controlador y logs CI. Árbol remoto completo sin AGENTS.md; aplican instrucciones del proyecto recibidas. Publicación desde árbol remoto con expected_sha y force:false, sin usar índice local heredado. El SHA propio queda identificable por el commit que incorpora este archivo y por el pie R427 del PR.

## Hallazgo y evidencia del padre
Seguridad push52599973849/PR52599984053 y Gate52599984031: success.
V81 push52599973858/PR52599984040: failure. Jobs originales162763038625 y candidato162763039233 fallaron en cierre-sesion-locks.browser.cjs:36:63: esperado1 POST, observado2. Nueva assertion real, no atribuirla al timeout histórico. Transporte8pass/1fail; preflight16pass. Original Mongo117pass; candidato raíz5040pass y Mongo117pass.
La prueba R426 cortaba la conexión sin enviar ninguna cabecera HTTP y contaba peticiones en el servidor. Ese contador no permite distinguir una segunda invocación de la aplicación de una retransmisión interna del navegador. El controlador guarda enviado=true antes de fetch y conserva el bloqueo hasta resolver/rechazar; la hipótesis de retransmisión debe contrastarse con una medición independiente, no declararse confirmada sólo por inspección.

## Cambio y criterios de aceptación
Se conserva el escenario original sin cabeceras y se añaden cuerpo interrumpido y respuesta completa, cada uno con Chromium, dos pestañas, Web Locks y localStorage reales, sin interceptar fetch ni falsificar navigator.locks.
- En los tres escenarios: exactamente una invocación del adaptador POST entre ambas pestañas; todos los intentos HTTP conservan cuerpo exacto y clave original. No se cambia el producto para ocultar duplicados.
- Sin cabeceras: ambas pestañas quedan inciertas; se registra el número real de intentos HTTP (al menos uno), sin prometer control sobre retransmisiones internas. La idempotencia financiera corresponde al servidor, no al bloqueo de pestañas.
- Cuerpo interrumpido: servidor declara longitud completa y envía cabeceras y prefijo de JSON; el callback de escritura precede al corte real. Se exige exactamente un intento HTTP y ninguna confirmación.
- Respuesta completa: exactamente un intento HTTP, una confirmación y un rechazo del segundo envío.
- En los tres: recarga conserva enviado=true; reenvío se bloquea; GET recupera recibo y no genera POST; sin Web Locks sigue bloqueado el envío. Se cuentan también cero invocaciones POST después de recargar.
Marcador esperado por escenario: FP_WEB_LOCKS_CIERRE_DOS_PESTANAS_R427 con invocacionesPOST e intentosHTTP separados. La prueba anterior no acreditó POST único en red; este checkpoint corrige expresamente esa afirmación de R426.

## Validación y límites
Local: node --check del navegador correcto; controlador10/10 aprobadas, cero fallos/cancelaciones/omisiones,106.665936ms.
No hay Chromium local utilizable (ausencia de ejecutable ya documentada R426); no afirmar ejecución local de los tres escenarios. CI propia pendiente al publicar: verificar ambos jobs de transporte y sus tres marcadores, además de todos los workflows del SHA exacto. Si invocacionesPOST supera1, corregir el controlador; si falla otro caso, diagnosticar su log, no repetir ciegamente.
No se retiran casos ni se cambian workflow, budgets, autenticación, límites, golden, dependencias, servicios o gates. El adaptador/recibo de este ensayo son sintéticos de loopback: no acredita JWT/Mongo, UI visible, dispositivos móviles ni efecto financiero único. Evidencia nativa previa R423 verifica corte tras commit y recuperación por GET con fuentes intactas; no sustituye integración de este controlador con las rutas reales.

## Plan recuperable
1. Confirmar CI R427 y medición independiente. Registrar SHA/runs y resultados reales en PR; próximo checkpoint debe partir de ese SHA.
2. Integrar panel y transporte principal con await preparar, contexto/token capturados, invalidación inmediata al cambiar cuenta y archivo explícito recuperable de intención; cubrir fallos de almacenamiento, sesión, cierre de página y dispositivos. El componente aún no está montado en HTML/main.
3. Continuar presupuesto transaccional/commit incierto/multiproceso y captura/turnos/recibos. No repetir revisión ya concluida de gasto inteligente.
4. #407 sigue abierto: obtener evidencia real de custodio independiente, backup durable/retención/acceso y restauración aislada con RPO/RTO; verificar roles e índices productivos, migración, seguridad, aislamiento, interfaz/dispositivos y compatibilidad operativa. No inventar auditoría ni garantías.

Este lote corrige y amplía un ensayo de integración; no cuenta como bloque funcional de producto completo. No merge a feature ni main; sin cambios en Empresarial/Blushéa, despliegue Render, datos reales, borrados/restauraciones destructivas ni costos nuevos. La autorización de despliegue final sigue condicionada a TODOS los criterios.
