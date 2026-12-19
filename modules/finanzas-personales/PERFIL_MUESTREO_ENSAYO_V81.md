# Perfil por muestreo del ensayo backend V81 — r309

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real `0ccdc1a05e2e1aebc10c0336346a86190a286b35`, árbol `13a038437bd23d7790be6a86caf894d1e5323182`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR389 abierto/sin merge; CI entrada50483793449 success. #407 es issue abierto, cuatro comentarios históricos; sin evidencia independiente real nueva. Instrucciones suministradas, continuidad/matriz/pendientes/CI y gastoInteligentePersonal.service.js revisados: fechas futuras del ingreso, importes exactos, conciliación/obligaciones ya se validan; no repetir. No AGENTS.md físico encontrado.

## Plan y bloque

r308 midió CPU del proceso pero no funciones. Se completa un bloque de perfil por muestreo V8 del ensayo sintético: precarga ESM con await antes de ejecutar test, Session inspector local sin puerto/red, inicio/cierre idempotentes y salida agregada por categorías fijas. Ventana de observación máxima30s, timer unref sin retener proceso; publica corte VENTANA_30S/abarcaTodoEnsayo=false o BUCLE_VACIO antes de ese plazo. La ventana solo detiene el observador, nunca las pruebas. Optin solo paso backend de V81, padre del runner excluido. No optimiza todavía el producto ni demuestra arreglo causal de120s.

El muestreo solicitado es1000us. timeDeltas pondera muestras de tiempo observado del aislado V8 principal; NO es process.cpuUsage, CPU exclusiva de funciones ni de hilos nativos. En particular no mide los trabajadores nativos de bcrypt y no justifica debilitar sus factores. No incluye Chromium/MongoDB/otros hijos. La instrumentación añade costo. La ventana empieza antes de importar el ensayo y acaba a30s o al vaciarse el bucle; no coincide con r308, que empieza dentro del callback y termina antes del FIN. No comparar ambos intervalos como si fueran iguales ni inferir una mejora causal entre ejecuciones.

Categorías constantes: raíz, inactividad, GC, programa, Node interno, bcrypt del principal, Mongoose, MongoDB/BSON, Playwright, Personal, ensayo personal, otras dependencias y otro. El perfil crudo permanece solo en memoria durante el resumen; no se escribe archivo ni exportan rutas, símbolos dinámicos, IDs de nodos, URLs, argumentos, variables, credenciales o cuerpos. Las rutas internas solo se usan para clasificar. La salida no contiene stacks crudos.

## Aceptación y fallos

- Pesos hoja y muestras por categoría suman el total. Peso inclusivo de pila cuenta cada categoría una vez por muestra; categorías inclusivas se superponen y no son aditivas.
- Validación de tipos, enteros seguros/unidades, IDs únicos/relaciones/árbol sin ciclos, muestras referenciadas y límites100000nodos/1000000muestras/profundidad2048. Perfil inválido produce código seguro; no datos parciales con apariencia de éxito.
- Precarga valida NODE_ENV=test y URI Mongo exclusiva local antes de inspector/cargar ensayo. Solo NODE_TEST_CONTEXT=child-v8 con FP_BROWSER_PERFIL_MUESTREO=1. SHA fuente leído de git en GITHUB_WORKSPACE (checkout original para copias aisladas) o cwd local y formato40hex; sin perfil del runner padre.
- Inicia antes de cargar el ensayo; emite un resumen a30s o al beforeExit y desconecta. Inicio/stop/disable/disconnect fallidos o salida anticipada señalan no disponible/salida no cero, sin filtrar causa. SIGKILL/caída abrupta puede impedir toda salida; ausencia no acredita perfil.
- Aserción original y timeout siguen fallando. Un perfil disponible no certifica TAP ni autoriza producción. No se modifica archivo backend protegido, normalizador/golden,32callbacks/33TAP,120000ms backend,180000ms Mongo, concurrencia2,48altas/costo bcrypt12, cuotas/casos o gates.
- CI añade solo env optin y NODE_OPTIONS con --import al paso backend; conserva exactamente su comando protegido. Sin dependencia externa/puerto inspector/servicio/costo nuevos. No UI/producto/datos reales.

31pruebas nuevas; 82/82dirigidas con contrato de cobertura, smoke NODE_OPTIONS y publicación parcial/final/fallo (2691.905793ms), incluyendo perfil nativo del runner, optin apagado, destino inválido, aserción/timeout/salida anticipada, sanitización/toJSON, ciclo y fallos. ci:personal local349aprobadas/4omitidas/0fallos (4791.423071ms). Suite amplia local4068:4059aprobadas/9omitidas/0fallos-cancelaciones (212759.562934ms). CI exacta pendiente hasta checkpoint, sin aprobación anticipada.

## Primer CI y corrección de integración

Fuente inicial f0c17ca0f1286a7fbe77f2b9b45795f55546832a/árbol9f3ed094a8cf176fdcbbed06e088d14dff804eb1. Seguridad50489167213:4/4. V8150489167222 falla: módulo4059/9omitidas/0fallos, núcleo85/85; contrato60/61 exige texto del comando backend original. Job155787786439/copia semver sin .git:4056aprobadas/3fallos/9omitidas (143207.893482ms), tres smokes de perfil fallan antes del fixture por git ausente; artefacto17309709399 conserva TAP. No se presenta como CI verde ni se cambia gate. Corregido: NODE_OPTIONS scoped preserva comando exacto, SHA se obtiene del checkout fuente GITHUB_WORKSPACE, y caso nuevo reproduce cwd sin .git contra fuente real. Pruebas de aserción/timeout/salida y destinos conservadas. Además job155787786502: Mongo117/117 (172356.677329ms), backend33:28aprobados/5cancelados por120s (121195.384885ms), perfil no disponible al salir forzado. No se afirma causa única ni arreglo. Se acota observación a30s para disponer de perfil parcial antes de un posible aborto; no se aumenta timeout/concurrencia ni se retira caso. Suite final/CI del código corregido pendientes hasta checkpoint.

## Evidencia y siguiente

Conservar SHA/árbol fuente, jobs/attempt/resultados, resumen saneado y lectura limitada en checkpoint. CI verde por sí sola no acredita corrección causal ni rendimiento productivo. No comparar pesos inclusivos como partes de un total ni sumar perfiles separados como CPU exclusiva; para comparación controlada mantener Node/runner/volumen/límites y reconocer variabilidad.

Siguiente: interpretar categorías del SHA exacto; según evidencia, seleccionar una hipótesis y cambio conservador medible. Si domina carga nativa fuera del aislado, requiere medición propia; no inferirla como medida por este perfil. Retención/claves y evidencia independiente real de #407 siguen pendientes.

#407/--enforce1 mantienen bloqueo por custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa. npm previo0producción/2moderadas desarrollo pendientes de verificar CI. Sin merge/Render/main/Empresarial/Blushéa, datos reales ni borrado/restauración destructiva. Tarea activa.
