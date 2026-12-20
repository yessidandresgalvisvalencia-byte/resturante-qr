# Ventanas observadas de CPU alrededor del perfil V8 — r310

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real `521a553cadc471f752a526ecb2019f080d049aec`, árbol `c60e3626f53fc8c98033060b225f8e42d2821231`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR389 abierto/sin merge; CI entrada50550150719 success. #407 es issue abierto/cuatro comentarios históricos, sin evidencia externa nueva. Instrucciones/continuidad/pendientes/CI y gastoInteligentePersonal.service.js revisados: fechas/importe del futuro ingreso, conciliación y obligaciones ya validados; no repetir. Sin AGENTS.md físico encontrado.

## Bloque y aceptación

r309 obtuvo pesos V8 de30s y CPU de una ventana distinta dentro del callback. No se pueden restar esas cantidades para atribuir CPU a trabajadores nativos. Se implementa un bloque de cuatro lecturas de process.cpuUsage y reloj monotónico alrededor de Profiler.start/stop: ANTES_INICIAR, DESPUES_INICIAR, ANTES_DETENER y DESPUES_DETENER. Las lecturas no son atómicas ni cotas certificadas de la ventana V8 exacta.

Interior = después de iniciar hasta antes de detener. Exterior = antes de iniciar hasta después de detener. Bordes = inicio y cierre; se muestran duraciones observadas ms y CPU usuario/sistema/total us, además de núcleos equivalentes (pueden superar1; duración0 produce null, no tasa inventada). CPU interior+bordes conserva exactamente exterior; tiempo conserva suma con tolerancia de redondeo de coma flotante. Son métricas de proceso, no dinero.

Incluye hilos nativos del mismo proceso y costo del observador; excluye hijos Chromium/MongoDB y no atribuye a un hilo, función o callback concurrente. No genera un campo CPU_bcrypt ni resta CPU y pesos V8. El muestreo V8 sigue siendo tiempo ponderado del aislado principal, no CPU. No cambia factor bcrypt12 ni48altas/login HTTP. start/stop y envío del perfil también cuestan; el exterior los incluye hasta la lectura posterior al stop, no el resumen posterior del árbol.

- Validar orden y cuatro lecturas completas, reloj/counters monotónicos, tipos/enteros seguros y sumas sin desbordar; falla cerrada sin ventana parcial.
- Whitelist: no PID/TID, nombre de hilo, rutas, símbolos, valores absolutos, argumentos, variables, tokens o toJSON. DTO contradictorio se rechaza; clon independiente al releer.
- Fallo de cualquiera de las lecturas o DTO inyectado inválido impide perfil disponible y desconecta sesión; solo códigos MEDIR_CPU/ORDEN_CPU/RELOJ_CPU/CONTADOR_CPU. No filtra mensajes internos ni reemplaza aserción original.
- Capturas exactamente antes/después de start/stop, no alrededor de la ejecución de otro caso o desde el corte global posterior. Conserva inicialización/cierre idempotentes y un resumen final/parcial.
- Optin/precarga/workflow/escenario backend protegido/normalizador/golden se conservan.32callbacks/33TAP,120000/180000ms,concurrencia2,cuotas/seguridad/gates intactos. Sin nuevo timer, dependencia, servicio, UI o cambio financiero.

19pruebas nuevas de conservación, multicore, duración0, lecturas inválidas, sanitización, orden, fallo de cada lectura y DTO contradictorio. Primera dirigida86/86 (2188.266038ms), antes de ampliar el smoke nativo de integración. Dirigida final101/101 (3976.095878ms); ci:personal349/4omitidas/0fallos (7328.322828ms). Suite amplia local4091:4082aprobadas/9omitidas/0fallos-cancelaciones (225875.907658ms); CI exacta verificada en la sección siguiente, sin certificación externa o productiva.

## Resultado verificado del SHA

Fuente `593427c87e56a3f59c1e7d8a53cbf8e33bc4863e`, árbol `5b8d585206150189b680ea344b68de3e069c9a97`, padre521a553cadc471f752a526ecb2019f080d049aec. [V81 50556488870](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50556488870)8/8 y [Seguridad 50556488883](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50556488883)4/4, ambos intento1. Módulo4082/9omitidas de4091 (143673.549936ms), núcleo85/85 (280.632241ms), contratos61/61 (334.074589ms), ci:personal349/4omitidas (3685.780287ms), Mongo117/117 (132131.717261ms), backend33/33 (83392.328004ms), Chromium18/18 (164410.968115ms);0fallos-cancelaciones. [Evidencia con SHA/jobs/DTO y límites](evidencias/VENTANA_CPU_PERFIL_R310.json).

Se publicó un perfil parcial válido del SHA exacto,27495muestras, intervalo solicitado1000us, duración30006268us/peso hoja30005571us. Corte VENTANA_30S/abarcaTodoEnsayo=false. CPU del mismo proceso en intervalos observados alrededor de start/stop:

| Intervalo observado | Duración (ms, redondeo de presentación) | CPU usuario (us) | CPU sistema (us) | CPU total (us) |
|---|---:|---:|---:|---:|
| Interior | 30000.219635 | 25974779 | 1219294 | 27194073 |
| Exterior | 30078.649989 | 26103927 | 1226265 | 27330192 |
| Borde de inicio | 5.771160 | 3824 | 1957 | 5781 |
| Borde de cierre | 72.659194 | 125324 | 5014 | 130338 |

CPU interior+bordes=exterior:27194073+5781+130338=27330192us. Durante el borde de cierre se observaron1.7938266697535934núcleos equivalentes, válido con varios hilos. NO es CPU exclusiva de Profiler.stop: incluye trabajo concurrente de todos los hilos del proceso. No acredita CPU de bcrypt ni de una función. start/stop también tienen costo, pero estas capturas no lo aíslan.

Lecturas no atómicas, sin cotas certificadas para la ventana V8 exacta; CPU excluye hijos. Los pesos V8 no son CPU: no restarles estas cifras para inventar CPU nativa. Al FIN del callback, r308 entrega63476736usCPU/82939.401690ms de otra ventana, no comparable como un efecto causal o SLO. El rechazo previo del perfil y timeout histórico no se declaran resueltos por estos verdes. No se modificaron escenario protegido, workflow, autenticación, casos, volumen, cuotas, límites o gates. Sin nueva revisión UI/dispositivos ni producción. npm0alertas conocidas producción/2moderadas desarrollo y --enforce1/#407 abiertos.

## Límites y siguiente

No se declara arreglado el rechazo anterior del perfil6bc9cca ni el timeout histórico. El nuevo campo permite observar CPU en intervalos cercanos al perfil; no demuestra qué función o hilo la consumió ni rendimiento productivo. Si recurre rechazo, conservar código seguro y evidencia; no recortar validación o reintentar a ciegas para producir verde.

Siguiente: leer ventanas y perfil del SHA exacto, cuantificar costo observado de bordes sin atribuirlo a bcrypt ni confundir pesos/CPU; seleccionar hipótesis/cambio causal verificable con mismo volumen/budgets. Claves/retención y evidencia independiente real de #407 pendientes.

#407/--enforce1: custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa siguen pendientes. npm CI0producción/2moderadas desarrollo pendientes. Sin main/Empresarial/Blushéa, merge/Render, datos reales o borrado/restauración destructiva, servicios/costos nuevos. Tarea activa.
