# Contexto de archivos de respaldo — r313

## Bloque y aceptación

Un bloque de protección de recuperación: estabilizar la llave y comprobar que el archivo y directorio nombrados corresponden al contexto leído antes de emitir recibos locales o de ensayo. Integra el archivador existente y los comandos `verificar`, `capturar`, `reverificar-ensayo` e `inventariar`, sin nuevos comandos, servicios, claves o conexiones de producción.

La revisión del HEAD `fde8c448358f9e049a7e2444fce3443af7175a2a` encontró que `verificarArchivo` no comprobaba el directorio al terminar y que archivar/verificar/reverificar conservaban el Buffer de llave del llamador a través de esperas. La lectura verificaba el descriptor, pero no cotejaba finalmente el inode del nombre con ese descriptor. El inventario r312 ya copiaba su llave y comprobaba el directorio; no se repite ese bloque.

Criterios implementados:

- `archivarRespaldo`, `verificarArchivo` y `verificarEnsayoArchivado` exigen Buffer de 32 bytes, lo copian antes del primer await y usan esa copia durante la operación. La limpian al terminar, también ante errores, sin modificar la llave externa. Inventario reutiliza la misma validación, manteniendo su contrato.
- Lectura acotada, autenticación y sincronización existentes se conservan. Antes de devolver el paquete, el descriptor y `lstat` del nombre deben seguir identificando el archivo original: regular propio 0600, un enlace, mismo dispositivo, inode, tamaño, mtime y ctime. Sustituir el nombre por otro archivo con bytes idénticos no confirma ese contexto.
- Directorio abierto y ruta final: ambos propios y privados 0700, mismo dispositivo/inode y ruta canónica sin alias en ancestros. Verificación individual comprueba al terminar; archivado comprueba antes y después de fsync del directorio; reverificación comprueba antes de consultar ensayo y después de esa consulta. Un cambio detectado impide emitir recibo exitoso.
- Los errores siguen siendo genéricos; no se exponen llave, rutas internas ni BSON. No se borra, reescribe ni repara automáticamente ningún archivo. Un rechazo conserva también el material sustituido para revisión del operador. No devuelve un recibo exitoso porque el contenido coincida si el contexto requerido ya cambió.

## Pruebas y alcance

19 pruebas nuevas con filesystem real sintético y operaciones controladas por un adaptador VM: tres métodos × cuatro casos (llave mutable, fallo con limpieza, formas inválidas y directorio sustituido), sustitución de nombre en cuatro métodos, permisos durante fsync, alias en ancestro y cambio de directorio durante consulta de ensayo. Son 19 TAP; las variantes de entrada dentro de un TAP no se cuentan como bloques adicionales.

Resultado dirigido con regresiones de archivo/inventario/CLI/ensayo: **58/58**, cero fallos/omisiones, **2512.978239 ms**. Los reemplazos y fallos de IO se inyectan de forma determinística; los bytes, enlaces y directorios sí son objetos reales temporales propios. Las consultas de ensayo en las pruebas nuevas usan un adaptador que no conecta a MongoDB; CLI nativa y captura/restauración simulada se cubren por las regresiones existentes. No se realizó una restauración, captura ni lectura de respaldos de usuarios reales. Resultados amplios y CI del SHA exacto: [evidencia](evidencias/CONTEXTO_ARCHIVOS_R313.json).

## Límites y liberación

Estas comprobaciones ocurren en puntos definidos. No son una instantánea atómica del filesystem, no impiden un cambio posterior al último cotejo y no prueban retención futura ni seguridad frente a administrador/OS comprometido. atime puede cambiar por leer. Limpiar una copia de Buffer no demuestra borrado de todas las copias en runtime, sistema operativo o respaldo. Los recibos no certifican custodia independiente, inmutabilidad del almacenamiento, cobertura íntegra de producción ni RTO/RPO productivos.

El rechazo de contexto durante reverificación puede ocurrir después de una consulta de sólo lectura al ensayo; no implica rollback ni reparación de archivos o base. El archivado puede haber creado un archivo antes de un fallo posterior; se conserva sin sobrescribir ni limpiar, como antes. El llamador debe conservar la llave original y repetir explícitamente sólo después de revisar la causa; no hay reintento automático para eludir rechazos.

Entrada: árbol `6af198b206a3b44fbaa0e456e040e1ecd39692d2`; base `feature/finanzas-personales` SHA `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 sigue abierto; #407 es issue abierto, cuatro comentarios históricos, sin evidencia independiente nueva. Gasto inteligente revisado: fecha futura, importe, conciliación y obligaciones ya se validan; no se modifica ni se repite ese trabajo. No cambian comandos protegidos, casos, autenticación, concurrencia, presupuestos ni gates. No main, Empresarial, Blushéa, merge a feature ni Render.

Siguiente paso: confirmar CI exacto, guardar checkpoint y continuar la matriz de recuperación/aislamiento con pruebas sintéticas. Para liberar siguen faltando evidencias reales de custodio/anclajes, copia completa independiente, retención/acceso y separación de claves, restauración aislada y métricas, permisos/índices/validadores efectivos, migración y aceptación operativa/dispositivos. El gate `--enforce` permanece bloqueado; el bloque no sustituye esa evidencia.

Fuente r313 `183d386ca0afa9444d492b02c8635743ec4146ec`, árbol `d4d4544d06f7375564b3a432c0c3fabb2c470979`, padre `fde8c448358f9e049a7e2444fce3443af7175a2a`, publicada con lease y force:false. Local: 58/58 dirigidas (2512.978239 ms), amplia 4157 totales/4148 aprobadas/9 omitidas/0 fallos-cancelaciones (217401.268111 ms); ci:personal 349 aprobadas/4 omitidas/0 fallos (4955.410324 ms). CI del SHA exacto en evidencia; gate --enforce exit 1 conservado. Sin merge ni Render.

Cierre verificado r313 (19 de diciembre de 2026, Colombia): fuente `183d386ca0afa9444d492b02c8635743ec4146ec`, CI **12/12** trabajos, intento 1. Seguridad [50572570444](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50572570444) 4/4 y V81 [50572570505](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50572570505) 8/8. Módulo 4148 aprobadas/9 omitidas; núcleo85/contratos61; Mongo de ensayo117/backend33/Chromium18. Auditorías: 0 conocidas de producción/2 moderadas de desarrollo pendientes; sin modificar dependencias. La evidencia contiene IDs y extractos de métricas del SHA. Este checkpoint documental es hijo de la fuente y se verifica después de publicar; no se repiten las 19 pruebas como trabajo nuevo. #407 sigue abierto sin evidencia externa nueva. Tarea pendiente de recuperación/custodia y aceptación operativa reales, sin merge ni Render.
