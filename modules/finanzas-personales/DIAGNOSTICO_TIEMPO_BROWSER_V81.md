# Diagnóstico acotado del ensayo backend — r276

## Alcance y criterios

Entrada c1d34e003322aa470322a2547ee3225f99300f61/árbol dad3e11a9327be24be7ebee2075f2507d2a349ea, CI49037762571 success4/4. PR389 abierto hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e intacta; #407/cuerpo/cuatro comentarios revisados, sin evidencia independiente nueva. Instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados. Próximo ingreso y compra estricta ya cubiertos; sin repetirlos.

Prioridad: incidente r275, timeout padre120000ms con28 aprobadas/5 canceladas; posterior revalidación33/33 del mismo SHA no acredita estabilidad ni explica causa. El perfil previo solo se imprimía después de esperar cierre asíncrono; al cancelar podía faltar. Este bloque añade diagnóstico de cola, ejecución, preparación, limpieza y HTTP agregado, incluso si el cierre no termina. No cambia comportamiento financiero ni corrige por sí solo la causa del timeout.

- Listener de abort síncrono registrado antes del gestor de recursos: emite corte ABORTO antes de await/limpieza. Corte ANTES_CIERRE y FIN separado en recorrido normal; no interpreta FIN como aprobación. Eventos de inicio/fin por escenario permiten saber qué comenzó, terminó, falló o quedó en cola.
- 32 nombres internos permitidos, sin nombres dinámicos privados. Reloj monotónico; cola y ejecución separadas, preparación y limpieza medidas. Preserva resultado/argumento del callback y relanza su error original, sin registrar mensaje/stack privado. Exige32 callbacks terminados antes de considerar completo el diagnóstico; TAP mantiene autoridad sobre aprobación.
- HTTP solo por categorías existentes con campos permitidos, números y familias de estado validados; descarta metadatos ajenos. No incorpora URLs, cuerpos, cabeceras, identidad, montos o secretos. Salida máxima64KiB; no poda escenarios para aparentar éxito. Fallo del emisor queda marcado y no permite declarar diagnóstico completo.
- No timers nuevos en el observador, procesos terminados, reintentos automáticos, cambios del timeout120000, concurrencia2, cantidad48 de altas reales o bcrypt12. La limpieza existente sigue en finally, aun si falla un corte diagnóstico. La suite financiera/backend conserva aserciones y fixtures.
- Comprobación de integridad: retirar únicamente la instrumentación reproduce exactamente la fuente publicada en c1d34e003322aa470322a2547ee3225f99300f61.273505bytes, blob Git3529f1af4f1d6bdaf28e34413c27d55da188d0b4 y SHA2567e38b22547a20edb294ee8da574edd4edf1fd6542d6f36253855090a0132481e. Cotejo directo contra GitHub y prueba versionada; normalizador solo compara bytes, no ejecuta la fuente anterior. Cambios funcionales futuros requieren revisar/actualizar conscientemente este baseline y conservar su evidencia.

## Validación y evidencia

14 casos nuevos,24 dirigidos con observador/cierre previos: métricas determinísticas, callbacks activos/en cola al abortar, error de aserción preservado, cobertura completa, duplicados/esquemas, señal ya abortada, retiro de listener, emisor fallido, privacidad, categorías HTTP, reloj, límites y baseline exacto. Fixture separado del runner con timeout deliberado45ms demuestra corte antes de finally pendiente y salida de error real; excluye NODE_TEST_CONTEXT heredado para no ejecutar como subproceso del mismo runner. No inicia MongoDB ni navegador local ni modifica el límite real del ensayo.

Prueba integrada prevista en el fixture Mongo/Chromium autorizado existente:32 escenarios originales más padre33/33, eventos diagnósticos y cortes con SHA exacto, preparación/limpieza/cola/ejecución y HTTP agregado. El corte abortado se prueba en fixture corto, sin provocar cancelación artificial del gate de120000. Métricas/SHA efectivos del CI se incorporan después; no anticipar resultados ni comparar tiempos como mejora causal.

## Límites y siguiente paso

Instrumentación observacional, no profiler CPU ni atribución de origen de lentitud. Sumas HTTP concurrentes no equivalen a tiempo de CPU o duración crítica. Estado TERMINADO indica callback resuelto, no sustituye TAP. Un proceso terminado abruptamente antes del listener puede impedir emitir diagnóstico; no garantiza logs ni recuperación. No es auditoría externa, benchmark de carga ni certificación de estabilidad/SLO.

Siguiente: HEAD/#389/#407/CI; analizar casos/fases observadas y optimizar solo si la evidencia justifica un cambio con mismas aserciones/límites. Incorporación explícita de revisión de cierres recuperada mediante GET propio fresco/destino verificado/idempotencia/originales preservados sigue pendiente; cuarentenas con cierre no se activan.

#407/custodio/anclas reales, roles/índices/validadores Mongo productivos, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO reales, cobertura/migración/compatibilidad/carga/auditoría independiente/manual/dispositivos/Safari y diagnóstico de estabilidad siguen pendientes. --enforce exit1 conservado. Sin gates debilitados, merge/Render/main/Empresarial/Blushéa/datos reales/costos. Publicado en GitHub no equivale a Render desplegado/verificado.

## Evidencia confirmada

Fuente72e9dcc5e7840fa2bd766c740a524f2643e48962/árbol967769989974efff42aba106024687f88f46b422; CI49042849069/49042849117 success12/12 intento1.14 nuevas/24 dirigidas; módulo3132 aprobadas/9 omitidas/0 fallos. Mongo117/117,backend33/33,Chromium de regresión18/18.70 eventos diagnósticos/32 inicios y32 fines/cortes ANTES_CIERRE y FIN, SHA exacto, sin emisión fallida. FIN116516.188414ms; preparación8365.514568ms/limpieza44.785238ms. Tres callbacks mayores: archivo/capacidad13409.484013ms,cuenta por cobrar13117.84912ms,retiro12896.546605ms. No aborto real del gate ni causa del timeout acreditada; abort probado en fixture45ms. [Cortes completos, SHA, métricas y límites](evidencias/DIAGNOSTICO_TIEMPO_BROWSER_R276.json). --enforce exit1/#407 abierto, sin merge/Render. Analizar casos/serialización preservando cobertura antes de atribuir causa u optimizar.
