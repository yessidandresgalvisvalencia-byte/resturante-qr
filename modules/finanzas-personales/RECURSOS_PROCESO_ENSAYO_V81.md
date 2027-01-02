# Recursos del proceso del ensayo backend V81 — r308

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real9f4580fbdf3a66844e20aa03c7caabee136a6ebf/árbol60a84077999a35d34c3c84b6eb0ebe770515756a; basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. PR389 abierto/sin merge y CI de entrada50463856084 success. #407 issue abierto/cuatro comentarios históricos sin evidencia externa nueva. Instrucciones suministradas, continuidad/matriz/CI/pendientes y gasto inteligente revisados; validación estricta del próximo ingreso/conciliación/obligaciones ya existe, no se repite. Sin AGENTS.md físico encontrado.

## Bloque seleccionado

Observabilidad del límite global backend: el diagnóstico previo tiene colas/duración/HTTP pero no CPU. Sus sumas HTTP se superponen y no identifican causa exclusiva. Se completa un observador de recursos del proceso Node del ensayo, activado solo por FP_BROWSER_RECURSOS_DIAGNOSTICO=1 en el paso CI backend. No se reduce autenticación, cobertura, volumen, espera, concurrencia o gates para producir verde. No se afirma corregido el timeout ni se cambia código financiero/productivo.

CPU: process.cpuUsage por diferencia desde creación, microsegundos de usuario/sistema/total y núcleos equivalentes CPU/tiempo observado, sin recortar valores mayores a1 por varios hilos. Incluye servidor/driver/observador del proceso Node, no CPU de Chromium, MongoDB u otros hijos. Bucle: diferencias de performance.eventLoopUtilization, activo/ocioso/fracción; no son CPU. Memoria: snapshot actual rss/heapTotal/heapUsed/external/arrayBuffers en bytes, no pico ni prueba de fuga. Retraso: monitorEventLoopDelay nativo, resolución20ms y mínimo/máximo/media/p50/p95/p99 en ms; sin muestras devuelve null, no el mínimo centinela enorme ni retraso inventado. Percentiles no se confunden con duración HTTP o CPU.

Métricas acumuladas globales en eventos/cortes existentes; no se atribuyen a callbacks concurrentes ni se suman sus ventanas como CPU exclusiva. La instrumentación también consume recursos. Los datos permiten distinguir magnitudes del proceso, no atribuir funciones o demostrar causa única/SLO. Si se requiere perfil de Chromium, MongoDB o stacks de funciones, queda pendiente con evidencia propia.

## Comportamiento y aceptación

- Whitelist de números/constantes y unidades: no PID, URL, cabeceras, cuerpos, usuarios, tokens, claves, argumentos, variables de entorno ni perfiles de pila. Campos ajenos y toJSON no se incorporan a JSON. Errores internos solo devuelven RECURSOS_PROCESO_NO_DISPONIBLES.
- Reloj/CPU/ELU monotónicos; CPU y bytes enteros seguros, retrasos/porcentajes finitos. Valores inválidos detienen observador y no producen métricas falsas. Muestras vacías son válidas en inicio.
- Activación después de validar configuración; monitor liberado al finalizar, cierre idempotente. Fallo de cierre produce perfil final no disponible, sin filtrar causa. Timeout real del runner puede emitir corte antes de limpieza pendiente sin retener el proceso.
- Observador fallido bloquea exigirCobertura cuando está activado; no suprime aserción original del callback. Resultados y flags certificaPruebas/autorizaProduccion permanecen false; TAP decide pruebas.
- CI agrega una variable solo al paso backend Personal; ningún job, caso, límite120000/180000ms, concurrencia2, cuota, dependencia ni gate retirado/modificado. Optin no afecta unidades ni producción por defecto.
- backend-recuperacion.browser.cjs conserva todos sus bytes/hash crudo bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4; normalizador intacto y golden normalizado274154bytes/SHA256dcd4fd3345adfa8217f6184972b42cfbe84a97d80397fdda972ff8dee5ed7c7d. No se modifica el escenario protegido para facilitar aprobación.
- Integración esperada:32callbacks/33TAP contra HTTP/JWT/Mongo autorizado, recursos con SHA exacto en preparación/casos/aborto/cierre, medidas disponibles/no sensibles y cobertura intacta. Guardar evidencia de fallo inicial y reintento si ocurren; nunca afirmar causa por reintento verde.

20tests nuevos,41/41 dirigidos (977.779391ms); baseline21/21 (658.037953ms). Incluyen API real de Node, timeout real en subproceso con optin, sanitización/toJSON/errores/cierre, counters y flags, preservación de aserción y guardas del workflow/archivo protegido. Suite amplia4041:4032aprobadas/9omitidas/0fallos-cancelaciones (230740.314808ms); ci:personal349/4omitidas/0fallos (6666.791428ms). CI exacta de fuente `1898f2c90a50b856968dee30cb0183862252b97a`/árbol `1ade511e14b93944f8f600510baff8d6ad5d76c5`: [V81 50468102858](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50468102858)8/8 y [Seguridad 50468102845](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50468102845)4/4, ambos intento1. Módulo4032/9omitidas/0fallos-cancelaciones (176955.505417ms), núcleo85/85, contratos61/61, ci:personal349/4omitidas, Mongo117/117 (136757.165514ms), backend33/33 (94844.279576ms), Chromium18/18 (142333.100225ms). [Evidencia con eventos/intervalos/unidades](evidencias/RECURSOS_PROCESO_ENSAYO_R308.json).

## Mediciones reales y lectura limitada

70 eventos del SHA exacto, recursos disponibles;32callbacks terminados, máximo2activos,0errores/cancelaciones.

| Medida del proceso Node | Resultado |
|---|---:|
| Tiempo observado | 94408.210819ms |
| CPU usuario/sistema/total | 71331840 / 2958617 / 74290457us |
| Núcleos equivalentes | 0.78690673571211 |
| Bucle activo/ocioso | 47420.21017400013 / 46975.453829ms |
| Fracción activa del bucle (no CPU) | 0.5023558091873055 |
| RSS/heap usado actuales | 385818624 / 152086592bytes |
| Histograma20ms, muestras | 4572 |
| Retraso p50/p95/p99/máximo | 20.168703 / 23.412735 / 27.213823 / 116.457471ms |

69 intervalos globales no superpuestos; preparación9496239usCPU/5929.524961ms; contexto temporal CONTEXTO_RETIRO_DEUDA8902928usCPU/10602.520893ms. No son atribución exclusiva a callbacks. CPU puede superar un núcleo por hilos. HTTP6546 solicitudes/3961estáticos; suma de duraciones HTTP se superpone. Inferencia: 74.29sCPU en94.41s observados justifican desglosar funciones de Node/preparación y ese contexto; no demuestran causa única, arreglo del timeout r307 ni SLO. No se recorta autenticación/casos/presupuesto. Memoria es actual, no pico/fuga; CPU excluye hijos e incluye observador. Fallo previo r307 queda preservado. --enforce1 por evidencia independiente real ausente.

## Límites y siguiente

No optimiza todavía el backend ni corrige causalmente120s. El diagnóstico es global del proceso Node e incluye instrumentación; no cubre CPU/memoria de hijos, consumo total del host, pico de memoria, stacks ni rendimiento productivo. Muestreo20ms no certifica SLO. Posible falta de muestras iniciales y fallos de medición se declaran sin inventar ceros de éxito.

#407/--enforce1 mantienen custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa pendientes. npm CI0producción/2moderadas desarrollo pendientes. Sin main/Empresarial/Blushéa, datos reales, borrados/restauraciones productivas, servicios/costos nuevos, merge ni Render.

Siguiente: desglosar funciones/stacks CPU de preparación y CONTEXTO_RETIRO_DEUDA mediante comparación controlada, seleccionar una hipótesis causal y un cambio conservador verificable sin retirar comprobaciones; política de claves/retención y evidencia externa real de #407. Revisar HEAD/instrucciones/CI al reanudar. Tarea activa.
