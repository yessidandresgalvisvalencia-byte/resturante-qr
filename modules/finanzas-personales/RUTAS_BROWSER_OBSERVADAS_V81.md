# Rutas de navegador observadas por escenario — r361

26-dic-2026 Colombia. Entrada `01a7cc7fefc430558651382f5794d4932b7a4196`, árbol `546a38c29a010b24b6e9c8b6e4a784c99ecd45ff`. PR389 abierto/no integrado, #407 abierto con cuatro comentarios y sin actualización operativa nueva. Base real `feature/finanzas-personales` sigue `1bc33d8518ef7f3d319f98126cbc87540a47fba4`. CI documental52001163754 verde. Instrucciones suministradas, pendientes y evidencia BACKEND_LOCK_BASE_R360 revisadas; búsqueda sin AGENTS.md físico en repo. No repetir cierre previo de fechas/condiciones de compra.

## Bloque y criterios

r360 conservó un rechazo no manejado de route.fetch (ECONNRESET) y un reensayo aprobado, sin causa del reset acreditada. Este bloque reproduce la clase de fallo de transporte con cortes controlados y corrige su atribución en el arnés; no afirma haber descubierto la causa original ni corrige red productiva.

Nuevo control de rutas AsyncLocalStorage: captura ámbito al registrar callback, espera tareas pendientes y propaga su primer error al callback de escenario. Aborta la ruta fallida sin reenvío, conserva error aunque abort falle, rechaza registro fuera de escenario y rutas tardías, y bloquea cobertura si queda error/tarea. Contextos y escenarios concurrentes no comparten errores. unroute conserva identidad de handler por patrón. No transforma respuesta ni modifica route.fetch ni sus opciones.

Integración exclusiva en helpers de ensayo: adquisición de recurso chromium observa nuevos contextos; diagnostico.probar ejecuta su callback dentro del control y exigirCobertura exige cero fallos de ruta. Archivo protegido backend-recuperacion.browser.cjs sigue blob bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4; normalizador y hashes históricos intactos. Sin cambios de escenarios, aserciones, timeout120000/concurrencia2, límites HTTP o código financiero.

Pruebas locales81/81,0 fallos/omisiones,2082.387233ms. Diez pruebas nuevas de rutas incluyen runner Node real --unhandled-rejections=strict: fallo original atribuido al caso, siguiente caso ejecutado y salida no cero/cobertura rechazada; no unhandledRejection ni cancelación en cascada. Casos normales, error de red/aserción/abort, concurrencia, retraso y rechazos falsy. Las fixtures sólo cierran recursos sintéticos propios.

CI añade reproducción Chromium loopback obligatoria en jobs original y HTTP candidato existentes, sin nuevos jobs ni aumento de límites. Tres modos: respuesta normal, corte antes de efecto sintético y corte después; exactamente un POST, efectos0/1 respectivamente, fetch incierto en cortes, control rechaza, sin promesa huérfana. Contador sintético de transporte, no ledger financiero ni sustituto de prueba Mongo. Emitir sólo categorías/contadores sin URL/headers/cuerpo/identidad. Exigir también suites completas, Mongo/browser/preflight originales y candidato, testigos PRE/POST y todos los gates del SHA.

## Plan y límites

Publicar parent/expected_sha/force:false tras cotejar árbol local/remoto; CI fuente pendiente al preparar commit. Si falla, conservar primer error y corregir con evidencia, no reensayo ciego ni suavizar expectativas. Cierre versionará SHA/árbol/runs/resultados y siguiente paso. Reproducción controlada no demuestra la causa del incidente r360 ni eliminación de toda intermitencia; mantener observación.

Joi18.3.2/redirects1.16.3 siguen sólo candidatos aislados, lock raíz sin adoptar. Después del cierre, evaluar adopción/reconciliación de base con selector preparado y tres conflictos conocidos, conservando comportamiento de ambos lados. #407 pendiente de custodio real y evidencia independiente, roles/índices efectivos, copias-retención-restauración aislada/RPO-RTO, dispositivos/auditoría cuando corresponda. Sin merge a feature/main, Empresarial/Blushéa, Render, datos reales, migraciones o costos/servicios. Tarea activa sujeta a límites de ejecución.
