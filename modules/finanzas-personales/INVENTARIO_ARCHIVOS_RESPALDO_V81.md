# Inventario local de respaldos personales — r312

## Alcance y criterios de aceptación

Un bloque funcional: descubrir archivos cifrados sin conocer previamente su SHA, autenticar cada paquete y señalar problemas sin modificar originales. Servicio `inventariarArchivos` y CLI `inventariar` integrados al archivador existente. Usa la llave estable de 32 bytes por FD3; no abre MongoDB ni requiere FD4. No se ejecutó contra respaldos o datos reales.

- Directorio absoluto/canónico, propio, privado 0700; archivos propios regulares 0600, un enlace, sin seguir symlinks, hasta 32 MiB cada uno. Reutiliza lectura acotada, EOF, identidad/metadatos, SHA y autenticación del sobre existentes.
- Enumeración secuencial de hasta 100 entradas, incluidas las desconocidas; la entrada 101 rechaza todo el inventario. No hay paginación ni selección automática del respaldo más reciente. El límite de lectura agregado teórico es 100 × 32 MiB; el resultado sólo contiene recibos, no paquetes.
- Sólo nombres canónicos `<sha256 hexadecimal minúscula>.gruk-backup`. Los nombres desconocidos se cuentan sin divulgarlos; un archivo reconocible inválido sólo expone SHA y código genérico. Un fallo no oculta la existencia de los otros archivos, pero requiere revisión.
- Orden determinístico por SHA. Fecha de evaluación y llave copiadas antes del primer await; copia local de llave limpiada al terminar. No garantiza borrar todas las copias del runtime/OS.
- Retención declarada `VIGENTE` sólo cuando `retenerHasta > evaluadoEn`; igualdad/vencimiento produce `VENCIDA`. El vencimiento no impide verificar, no elimina y nunca autoriza eliminar.
- Directorio vacío, entradas desconocidas o cualquier archivo inválido: `REQUIERE_REVISION`, sin declarar respaldo disponible. Todos los archivos reconocidos y autenticados, sin desconocidos y al menos uno: `INVENTARIO_VERIFICADO`.
- Detecta cambios de identidad/permisos/mtime/ctime del directorio durante la operación; no es una instantánea atómica ni garantiza que archivos permanezcan iguales después de su lectura. atime puede cambiar por leer. No resuelve un atacante privilegiado ni sustituye almacenamiento inmutable.

## Uso operativo

En un sistema POSIX compatible, con `PERSONAL_BACKUP_DIR` apuntando a la carpeta privada y FD3 heredado desde un archivo privado de llave estable, ejecutar:

```sh
node modules/finanzas-personales/tools/respaldoPersonal.js inventariar
```

No colocar la llave en argumentos, salida, variables de entorno o en la carpeta inventariada. La preparación segura del descriptor corresponde al operador; no se proporciona una llave ni se crea una automáticamente.

Salida JSON: recibos con SHA, bytes, versión del paquete, retención declarada y estado de verificación; no devuelve BSON, nombres de colecciones, datos personales, rutas ni llave. Códigos: **0** inventario verificado, **2** inventario que requiere revisión (JSON disponible), **1** rechazo de configuración/llave/directorio/límite/cambio detectado (sin recibo exitoso, error genérico). `verificar`, `capturar` y `reverificar-ensayo` conservan su contrato 0/1.

Todos los resultados mantienen `autorizaBorrado:false`, `certificaCustodiaIndependiente:false`, `certificaRetencionInmutable:false`, `certificaRpoProduccion:false` y `certificaCoberturaCompletaBase:false`. Enumerar esta carpeta no prueba cobertura de toda la base, disponibilidad futura, frecuencia real de captura, custodia separada, roles efectivos de producción ni RTO/RPO de producción. Se necesita llave y paquete válidos para recuperar; un inventario no restaura datos.

## Evidencia y siguiente paso

Pruebas nuevas sintéticas: varios archivos válidos y vencidos, carpeta vacía, corrupto, permisos, symlink, hardlink, directorio disfrazado, nombres secretos, llave incorrecta, límites 100/101, configuración inválida, carrera de directorio, copia defensiva y CLI nativa FD3 con códigos 0/2/1 y originales intactos. Con regresiones del archivador/CLI/ensayo: **39/39**, 2408.879557 ms, cero fallos/omisiones. El resto de resultados y los SHA publicados se registran en `evidencias/INVENTARIO_ARCHIVOS_R312.json` tras verificar CI.

Entrada verificada: `c2b92f388d5f052030e574956ea42b8cb77c7c9d`, árbol `c3ffc180d97e9d36811fff3488d1d8991699e818`; base `feature/finanzas-personales` SHA `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR #389 abierto, #407 issue abierto; sin nueva evidencia independiente. Próximo: revisar ejecución real de capturas/custodia/ensayo con operador independiente y evidencia verificable; continuar bloques independientes de recuperación que no precisen datos reales. No merge ni Render hasta cerrar todos los criterios. No se alteran gates, comandos protegidos, concurrencia, presupuesto ni casos.

Checkpoint: fuente `79b1f1724f71791cc78a0cc8ca6a7aca34ce158c`, árbol `e1e1d96af1e1a93b41a7cfb8b41328d6c6796c00`, publicada con lease sobre la entrada. Suite local: 4138 totales, 4129 aprobadas/9 omitidas/0 fallos-cancelaciones (226144.723199 ms); ci:personal 349/4 omitidas/0 fallos (5284.850187 ms). Gate --enforce exit 1 conservado por evidencia externa faltante. CI del SHA exacto se registra en evidencia antes de publicar este checkpoint.

Cierre CI r312: fuente 79b1f1724f71791cc78a0cc8ca6a7aca34ce158c, 12/12 trabajos aprobados en intento 1: V81 50567351656 (8) y Seguridad 50567351648 (4). Módulo 4129/9 omitidas; core85; contratos61; Mongo de ensayo117; backend33; Chromium18. Auditoría npm: 0 conocidas en producción y 2 moderadas en desarrollo; sin cambiar dependencias. El checkpoint documental requiere confirmar su propio CI tras publicar. Sin merge ni Render, sin levantar #407.
