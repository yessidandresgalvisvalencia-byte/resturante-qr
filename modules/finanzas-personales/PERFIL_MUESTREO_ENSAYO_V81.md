# Perfil por muestreo del ensayo backend V81 — r309

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real `0ccdc1a05e2e1aebc10c0336346a86190a286b35`, árbol `13a038437bd23d7790be6a86caf894d1e5323182`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR389 abierto/sin merge; CI entrada50483793449 success. #407 es issue abierto, cuatro comentarios históricos; sin evidencia independiente real nueva. Instrucciones suministradas, continuidad/matriz/pendientes/CI y gastoInteligentePersonal.service.js revisados: fechas futuras del ingreso, importes exactos, conciliación/obligaciones ya se validan; no repetir. No AGENTS.md físico encontrado.

## Plan y bloque

r308 midió CPU del proceso pero no funciones. Se completa un bloque de perfil por muestreo V8 del ensayo sintético: precarga ESM con await antes de ejecutar test, Session inspector local sin puerto/red, inicio/cierre idempotentes y salida agregada por categorías fijas. Ventana de observación con objetivo30s, timer unref sin retener proceso; publica corte VENTANA_30S/abarcaTodoEnsayo=false o BUCLE_VACIO antes de ese plazo. Un bucle ocupado puede retrasar el timer: la duración medida manda,30s no es un límite garantizado de ejecución. La ventana solo detiene el observador, nunca las pruebas. Optin solo paso backend de V81, padre del runner excluido. No optimiza todavía el producto ni demuestra arreglo causal de120s.

El muestreo solicitado es1000us. timeDeltas pondera muestras de tiempo observado del aislado V8 principal; NO es process.cpuUsage, CPU exclusiva de funciones ni de hilos nativos. En particular no mide los trabajadores nativos de bcrypt y no justifica debilitar sus factores. No incluye Chromium/MongoDB/otros hijos. La instrumentación añade costo. La ventana empieza antes de importar el ensayo y acaba a30s o al vaciarse el bucle; no coincide con r308, que empieza dentro del callback y termina antes del FIN. No comparar ambos intervalos como si fueran iguales ni inferir una mejora causal entre ejecuciones.

Categorías constantes: raíz, inactividad, GC, programa, Node interno, bcrypt del principal, Mongoose, MongoDB/BSON, Playwright, Personal, ensayo personal, otras dependencias y otro. El perfil crudo permanece solo en memoria durante el resumen; no se escribe archivo ni exportan rutas, símbolos dinámicos, IDs de nodos, URLs, argumentos, variables, credenciales o cuerpos. Las rutas internas solo se usan para clasificar. La salida no contiene stacks crudos.

## Aceptación y fallos

- Pesos hoja y muestras por categoría suman el total. Peso inclusivo de pila cuenta cada categoría una vez por muestra; categorías inclusivas se superponen y no son aditivas.
- Validación de tipos, enteros seguros/unidades, IDs únicos/relaciones/árbol sin ciclos, muestras referenciadas y límites100000nodos/1000000muestras/profundidad2048. Perfil inválido produce código seguro; no datos parciales con apariencia de éxito.
- Precarga valida NODE_ENV=test y URI Mongo exclusiva local antes de inspector/cargar ensayo. Solo NODE_TEST_CONTEXT=child-v8 con FP_BROWSER_PERFIL_MUESTREO=1. SHA fuente leído de git en GITHUB_WORKSPACE (checkout original para copias aisladas) o cwd local y formato40hex; sin perfil del runner padre.
- Inicia antes de cargar el ensayo; emite un resumen a30s o al beforeExit y desconecta. Inicio/stop/disable/disconnect fallidos o salida anticipada señalan no disponible/salida no cero, sin filtrar causa. SIGKILL/caída abrupta puede impedir toda salida; ausencia no acredita perfil.
- Aserción original y timeout siguen fallando. Un perfil disponible no certifica TAP ni autoriza producción. No se modifica archivo backend protegido, normalizador/golden,32callbacks/33TAP,120000ms backend,180000ms Mongo, concurrencia2,48altas/costo bcrypt12, cuotas/casos o gates.
- CI añade solo env optin y NODE_OPTIONS con --import al paso backend; conserva exactamente su comando protegido. Sin dependencia externa/puerto inspector/servicio/costo nuevos. No UI/producto/datos reales.

31pruebas nuevas; 82/82dirigidas con contrato de cobertura, smoke NODE_OPTIONS y publicación parcial/final/fallo (2691.905793ms), incluyendo perfil nativo del runner, optin apagado, destino inválido, aserción/timeout/salida anticipada, sanitización/toJSON, ciclo y fallos. ci:personal local349aprobadas/4omitidas/0fallos (4791.423071ms). Suite amplia local4068:4059aprobadas/9omitidas/0fallos-cancelaciones (212759.562934ms). Resultados finales del SHA en la sección siguiente; los fallos de los primeros SHA se conservan abajo.

## Primer CI y corrección de integración

Fuente inicial f0c17ca0f1286a7fbe77f2b9b45795f55546832a/árbol9f3ed094a8cf176fdcbbed06e088d14dff804eb1. Seguridad50489167213:4/4. V8150489167222 falla: módulo4059/9omitidas/0fallos, núcleo85/85; contrato60/61 exige texto del comando backend original. Job155787786439/copia semver sin .git:4056aprobadas/3fallos/9omitidas (143207.893482ms), tres smokes de perfil fallan antes del fixture por git ausente; artefacto17309709399 conserva TAP. No se presenta como CI verde ni se cambia gate. Corregido: NODE_OPTIONS scoped preserva comando exacto, SHA se obtiene del checkout fuente GITHUB_WORKSPACE, y caso nuevo reproduce cwd sin .git contra fuente real. Pruebas de aserción/timeout/salida y destinos conservadas. Además job155787786502: Mongo117/117 (172356.677329ms), backend33:28aprobados/5cancelados por120s (121195.384885ms), perfil no disponible al salir forzado. No se afirma causa única ni arreglo. Se acota observación a30s para disponer de perfil parcial antes de un posible aborto; no se aumenta timeout/concurrencia ni se retira caso. Resultado posterior documentado sin borrar este fallo.

## Segundo CI y diagnóstico seguro

Fuente6bc9cca0007b713f31569c512450c530780e1fbb/árbol8195406d39542315235907bd435ca8133093d0f2. Seguridad50489959873:4/4. V8150489959882: copia semver4072/4063aprobadas/9omitidas/0fallos (175924.265809ms), Chromium18/18 (155933.193064ms); contrato61/61 y núcleo85/85. test-v81 y proxy fallan una prueba previa r308: un solo timer45ms no obtuvo muestras bajo carga. Se conservan45ms solicitados y la aserción muestras>0, distribuyéndolos en tres turnos15ms; no se aumenta límite ni retira aserción. Módulo4062/1fallo/9omitidas (234834.256902ms), proxy mismo fallo (237847.137205ms). Backend: Mongo117/117 (168957.593248ms),33TAP aprobadas pero fallo adicional del perfil (34total/33pass/1fail,111764.110011ms). Corte30s declaró no disponible; detalle todavía desconocido. Se añaden códigos de etapa/validación constantes (sin mensaje interno/perfil crudo) para identificar la causa; no se presenta como perfil válido ni se relaja validación. Dirigida82/82 (2626.446685ms), smoke de carga JSON nativa local1480muestras/1688916us de peso disponible; no sustituye Node20/CI real. Resultado posterior en la sección siguiente; no demuestra resuelto causalmente el rechazo anterior.

## Resultado verificado del SHA final

Fuente `849949bad6f655df7583dbbc7de35c4e6b60d539`, árbol `ee46914e4a2944b097ce31761cae2a07ddd0b750`, padre6bc9cca0007b713f31569c512450c530780e1fbb. [V81 50490831487](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50490831487)8/8 y [Seguridad 50490831455](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50490831455)4/4, ambos intento1 del SHA final. Módulo4063/9omitidas/0fallos-cancelaciones de4072 (236693.091718ms), núcleo85/85 (419.451735ms), contratos61/61 (517.204362ms), ci:personal349/4omitidas (3522.802878ms), Mongo117/117 (142055.994019ms), backend33/33 (91973.616692ms), Chromium18/18 (140316.690341ms). Local dirigida final82/82 (2492.760511ms). Las suites locales4068/4069 fueron previas al corte final; no se confunden con CI4072. [Datos completos, fallos y jobs](evidencias/PERFIL_MUESTREO_ENSAYO_R309.json).

Se emitió exactamente un perfil parcial válido/sha exacto:27481muestras, intervalo solicitado1000us, duración30005688us, suma hoja30005535us. Corte VENTANA_30S, abarcaTodoEnsayo=false. El objetivo del timer no garantiza30s exactos bajo carga. No son CPU: los pesos incluyen inactividad y se limitan al aislado principal.

| Categoría fija | Muestras hoja | Peso hoja (us) | Peso inclusivo (us, no aditivo) |
|---|---:|---:|---:|
| RAIZ | 0 | 0 | 30005535 |
| INACTIVO | 16210 | 17500751 | 17500751 |
| RECOLECCION | 752 | 884921 | 884921 |
| PROGRAMA | 276 | 303995 | 303995 |
| NODE_INTERNO | 3289 | 3621705 | 10796442 |
| BCRYPT_PRINCIPAL | 5 | 5989 | 8111 |
| MONGOOSE | 698 | 756426 | 1837039 |
| MONGODB_BSON | 1905 | 2078244 | 3858765 |
| PLAYWRIGHT | 1451 | 1570780 | 2775010 |
| PERSONAL | 639 | 701595 | 2460857 |
| ENSAYO_PERSONAL | 40 | 44640 | 1038030 |
| OTRAS_DEPENDENCIAS | 417 | 456632 | 1429225 |
| OTRO | 1799 | 2079857 | 8076689 |

Los pesos hoja suman30005535us. No sumar columnas inclusivas; tampoco restar estas magnitudes a CPU de otra ventana. En particular5989us de bcrypt principal no acreditan el consumo de sus trabajadores nativos. El resultado no justifica cambiar factor12 ni quitar altas/login. Recursos del proceso al FIN:73765319us CPU en91480.770733ms; RSS actual466165760bytes/heap usado221222200bytes, no picos. Empieza dentro del callback, ventana distinta del perfil anterior a imports.

El rechazo previo del perfil6bc9cca no tiene causa registrada/reproducida; el SHA final añade códigos seguros de etapa/validación para capturar recurrencia. No se afirma solucionado por un verde. Tampoco se demuestra corregido el timeout histórico. No se optimizó producto, se bajaron presupuestos o retiraron escenarios. Sin nueva prueba de interfaz/dispositivos; casos Chromium existentes siguen pasando. npm0alertas conocidas producción/2moderadas desarrollo, --enforce1 y #407 abiertos.

## Evidencia y siguiente

Conservar SHA/árbol fuente, jobs/attempt/resultados, resumen saneado y lectura limitada en checkpoint. CI verde por sí sola no acredita corrección causal ni rendimiento productivo. No comparar pesos inclusivos como partes de un total ni sumar perfiles separados como CPU exclusiva; para comparación controlada mantener Node/runner/volumen/límites y reconocer variabilidad.

Siguiente: investigar reproducibilidad del rechazo previo con códigos seguros si recurre; medir ventanas alineadas para distinguir CPU del proceso, aislado principal e hilos nativos sin restar pesos como CPU ni atribuirlos a casos concurrentes. Mantener autenticación, volumen, límites y gates. Retención/claves y evidencia independiente real de #407 siguen pendientes.

#407/--enforce1 mantienen bloqueo por custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa. npm CI0producción/2moderadas desarrollo pendientes. Sin merge/Render/main/Empresarial/Blushéa, datos reales ni borrado/restauración destructiva. Tarea activa.
