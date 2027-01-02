# Lectura estable de llave de respaldo por FD3 — r311

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real `e80bcc4820026b8270b18c2fa9e156e77a2ac7cb`, árbol `ae5dd41dc80aa59f580c153c1cce6039074d9001`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR389 abierto/sin merge, CI entrada50557378631 success. #407 es issue abierto/cuatro comentarios históricos, sin evidencia independiente real nueva. Instrucciones suministradas/continuidad/pendientes/CI y gasto inteligente revisados: ingreso futuro/importe/conciliación/obligaciones ya estrictos; sin repetir. No AGENTS.md físico encontrado.

## Prioridad y bloque seleccionado

Se prioriza protección de respaldos ante un fallo concreto sobre más instrumentación de rendimiento. La lectura de FD3 comprobaba permisos/tamaño al principio, pero no EOF/metadatos al terminar y aceptaba conteos de readSync sin validar como enteros acotados. Una lectura ambigua podía entregar una copia de llave parcial o mezclada a captura/verificación. Rendimiento nativo/preparación, timeout histórico y rechazo anterior del perfil permanecen pendientes, no se declaran resueltos.

Un bloque completo: leer32bytes exactos del descriptor heredado privado, comprobar EOF y mismo dev/ino/tamaño/mtime/ctime y estado privado al terminar; conteos positivos enteros seguros dentro de restante. No reabre ruta, repara ni escribe llave. Sólo retorna la copia al servicio si todas las comprobaciones pasan. Error seguro del CLI, cierre de FD3/FD4 según modo y limpieza de buffers de llave/byte extra. Formato de respaldo, cifrado establecido, permisos de Mongo y contratos de comandos se conservan.

## Criterios de aceptación

- Archivo regular propio,0600,nlink1,tamaño32,dev/ino seguros y tiempos finitos. Estadísticas iniciales incompletas no leen bytes ni ejecutan servicios.
- Lecturas parciales válidas convergen a32bytes;0,negativos,fracciones,no finitos o exceso de bytes devueltos se rechazan sin llave parcial.
- EOF exacto y revalidación del mismo descriptor antes de retornar. Cambios de dev/ino/tamaño/mtime/ctime,owner/modo/enlaces/tipo rechazan. atime puede cambiar por lectura y no dispara falso rechazo.
- Fallo tras copiar parte de llave, EOF inesperado o stat final fallido limpian copias en memoria y no exponen causa/ruta/credencial. Buffers originales del llamador/archivos no se modifican. No garantiza borrado de todas las copias del runtime/OS.
- Capturar rechaza llave ambigua antes de cargar/conectar Mongo o escribir respaldo. Reverificar rechaza antes de leer credencial FD4/destino, cierra ambos descriptores; verificar no confirma recibo ambiguo.
- Integración con captura/archivo/CLI real de lectura/herencia de descriptores y reverificación existentes conserva aserciones y originales. No se ejecutan capturas/reparaciones/restauraciones sobre datos reales.
- Ningún gate retirado, presupuesto aumentado, cambio de escenario backend protegido/normalizador/golden, cuotas/autenticación/48altas/bcrypt12/concurrencia2. Sin nuevo servicio, costo, dependencia, workflow o UI.

24casos nuevos con fallos de lectura/metadatos inyectados determinísticamente; no se presenta como reproducción física de cada carrera. CLI offline existente usa descriptores/archivos reales sintéticos; captura usa Mongo simulado y archivo real. Dirigida55/55 (2253.606082ms), incluidos flujos existentes. Primera pasada local55:31aprobados/24fallos (2106.726454ms) por resolución relativa del require del arnés nuevo; corregida con createRequire desde el archivo del tool, sin cambiar aserciones. ci:personal349aprobadas/4omitidas/0fallos (5400.311342ms). Suite amplia local4115:4106aprobadas/9omitidas/0fallos-cancelaciones (237303.595165ms); CI inicial falló en perfil V8 (no en llave): detalle/corrección y nuevas pruebas en CRONOLOGIA_PERFIL_V81.md; Resultado final verificado en la sección siguiente.

## Resultado final del lote r311

Fuente `ecb02ab2ed98692ccb2155d86d61a7501c10d8ea`, árbol `28f672f06838db60ae2eb79f4259eabd6216c84a`, padre088e5aee21d319beb44daa057da6ee9c8773721f. [V81 50563437760](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50563437760)8/8 y [Seguridad 50563437769](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50563437769)4/4, ambos intento1 de este SHA. Módulo4114/9omitidas de4123 (140077.110192ms), núcleo85/85 (257.736689ms), contratos61/61 (307.384001ms), ci:personal349/4omitidas (2810.997076ms), Mongo117/117 (157953.523506ms), backend33/33 (105603.141744ms), Chromium18/18 (162817.931726ms);0fallos/cancelaciones. [Datos completos, alcance/fallos y límites](evidencias/LECTURA_LLAVE_CRONOLOGIA_R311.json).

Local: FD3 dirigida55/55 (2253.606082ms), conjunta89/89 (2932.689943ms), amplia4114/9omitidas de4123 (222006.322227ms);32pruebas nuevas entre dos bloques. Primer CI088e5ae se conserva como fallido por perfil RESUMIR/PESO_NEGATIVO, no por llave ni timeout. Nueva cronología usa suma/orden de puntos y validaciones, sin cambiar factor bcrypt, casos, límites o gates.

Perfil final válido del SHA:27298muestras, duración30009288us/peso30008641us. Cronología registró0deltas negativos,0reordenamientos, mínimo9us y647us finales sin asignar peso. La ejecución final no reprodujo el desorden nativo previo; pruebas controladas verifican regresiones/empates/conservación y rechazos de límites/tipos/referencias. El vector anterior no se conservó: no se afirma que todos sus puntos fueran recuperables ni que el reloj físico o timeout estén resueltos.

Sin llave/respaldos/datos reales ni producción. Son verificaciones de alcance definido, no certificación externa, retención inmutable, recuperación garantizada o SLO. npm0alertas conocidas producción/2moderadas desarrollo, --enforce1 y #407 abiertos. Backend/normalizador/golden y workflow se conservaron.

## Límites y siguiente

Comprobar metadatos no certifica almacenamiento inmutable ni protección ante un actor privilegiado capaz de falsificar observaciones, tampoco conservación futura de la llave. No detecta cambios posteriores a la captura final ni garantiza retención/custodia/recovery. Un archivo renombrado puede seguir referido por el mismo FD: se verifica descriptor, no un nombre futuro. La llave debe conservarse por operación/custodio independiente real; no se crea ni rota automáticamente.

Siguiente: revisar custodia/retención y lectura de material de recuperación por descriptor con evidencia verificable; conservar originales y ensayar restauración aislada real sólo con los permisos/destino exigidos. Rendimiento nativo/preparación y causas de rechazos/timeouts siguen pendientes por separado.

#407/--enforce1: custodio/anclas reales, backups completos independientes-retención-acceso-claves-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa pendientes. npm anterior0producción/2moderadas desarrollo, confirmar CI. Sin main/Empresarial/Blushéa, merge/Render, datos reales ni borrado/restauración destructiva, servicios/costos nuevos. Tarea activa.
