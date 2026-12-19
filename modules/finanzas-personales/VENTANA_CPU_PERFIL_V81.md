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

19pruebas nuevas de conservación, multicore, duración0, lecturas inválidas, sanitización, orden, fallo de cada lectura y DTO contradictorio. Primera dirigida86/86 (2188.266038ms), antes de ampliar el smoke nativo de integración. Dirigida final101/101 (3976.095878ms); ci:personal349/4omitidas/0fallos (7328.322828ms). Suite amplia local4091:4082aprobadas/9omitidas/0fallos-cancelaciones (225875.907658ms); CI exacta pendiente hasta checkpoint; no certificación anticipada.

## Límites y siguiente

No se declara arreglado el rechazo anterior del perfil6bc9cca ni el timeout histórico. El nuevo campo permite observar CPU en intervalos cercanos al perfil; no demuestra qué función o hilo la consumió ni rendimiento productivo. Si recurre rechazo, conservar código seguro y evidencia; no recortar validación o reintentar a ciegas para producir verde.

Siguiente: leer ventanas y perfil del SHA exacto, cuantificar costo observado de bordes sin atribuirlo a bcrypt ni confundir pesos/CPU; seleccionar hipótesis/cambio causal verificable con mismo volumen/budgets. Claves/retención y evidencia independiente real de #407 pendientes.

#407/--enforce1: custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa siguen pendientes. npm anterior0producción/2moderadas desarrollo, verificar CI. Sin main/Empresarial/Blushéa, merge/Render, datos reales o borrado/restauración destructiva, servicios/costos nuevos. Tarea activa.
