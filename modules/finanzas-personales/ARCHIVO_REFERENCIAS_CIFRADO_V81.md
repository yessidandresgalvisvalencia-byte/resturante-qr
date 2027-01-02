# Archivo de referencias cifrado local V81 — r305

19-dic-2026 Colombia. Solo Finanzas Personales. Entrada/HEAD real13da850f61d2b744eb3aee87c321f3f8db3611c7, árbol64d20ed0f1533eaf6c2691183ed040bedc2ed498; basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. PR389 abierto/sin merge; CI de entrada50441295585 success. #407 es issue abierto, cuatro comentarios históricos, sin evidencia independiente nueva. Instrucciones, continuidad, matriz, CI y gastoInteligentePersonal revisados: ingreso futuro/importe/conciliación/obligaciones ya exigidos; no se repite esa corrección. No AGENTS.md físico encontrado.

## Bloque seleccionado y comportamiento

Conservar un archivo cifrado de referencias ya exportado, reabrirlo tras recarga en memoria y descargar exactamente sus bytes. Namespace separado gruk.fp.cierreBase.archivoReferenciasCifrado.v1 por dueño; un único archivo hasta2MiB, nunca sustituir datos previos. No índice, puntero ni copia descifrada nuevos; una escritura setItem con lectura exacta. Mutex cooperativo existente serializa conservaciones. Una interrupción después de escritura puede dejar el archivo recuperable: abrir/repetir mismo archivo con frase, sin rollback destructivo. Cambio externo o cuota falla cerrado; no reparación automática.

Antes de escribir y en replay se abre usando el adaptador establecido AES-256-GCM/PBKDF2-SHA256/600000, se verifica dueño y contrato completo en memoria aislada. No criptografía nueva, cambio de parámetros ni persistencia de frase/clave. Otro archivo, aunque válido o cifrado con igual contenido, se rechaza si el espacio está ocupado. Se conserva el literal cifrado original; reexportación del mismo archivo exige frase/dueño válidos y estado estable. Apertura no lee ni instala fuentes activas, control financiero o MongoDB. No modifica caja, saldos ni autorización de gasto.

UI en panel de comprobantes: selector de archivo/frase existentes, tres acciones explícitas. Guardar/descargar con confirmación; cancelar no lee archivo ni escribe. Frase retirada al iniciar, doble clic bloqueado, logout/limpieza descartan vistas/resultados tardíos y conservan archivo. Abrir el archivo guardado muestra solo evidencia en memoria, sin dejarlo seleccionado para el guardado plano anterior. Avisos explican un archivo, pérdida posible al cerrar pestaña y copias previas en texto plano. Recursos CP/UI versionados juntos; dependencias compatibles anteriores conservadas.

## Aceptación verificable

- Confirmación estricta antes de lectura/escritura; dueño, frase, contrato, tamaño y sesión inválidos no crean datos.
- Única clave nueva con ciphertext exacto, replay sin writes; originales y copias previas literales, sin lectura activa ni HTTP añadido.
- Cuota antes/después/ignorada conserva únicamente lo durable; recarga reabre y reintento completa sin borrar.
- Conflicto de archivo o escritor externo rechaza sin sustituir; replay no omite validación de frase/dueño.
- Interfaz confirmar/cancelar/recarga/descarga, frase retirada, logout, doble clic/respuesta tardía; geometría390/768/1440 con navegador CI existente.
- Integración HTTP/JWT/Mongo sintética compara BSON y fuentes originales; ningún POST/GET financiero nuevo.

Fuente8f47a12a35569edc6635fb7c66a759f4e672ec76/árbol85bd5a7292d43aea4a2814c2be95fd1223d43b40, padre13da850; lease/force:false y árboles local/remoto iguales.17nuevos (14API+3UI),54/54 dirigidos (2853.546977ms) y91/91 compatibilidad (11711.208587ms). Suite local3983:3974aprobadas/9omitidas/0fallos-cancelaciones (139666.427087ms); ci:personal349/4omitidas/0fallos (2029.453493ms). CI exacta Seguridad50451709023 4/4 yV8150451709050 8/8, intento1. Módulo3974/9omitidas (217875.31176ms), núcleo85, contratos61, ci:personal349/4omitidas (2196.191423ms), Mongo117 (171503.382868ms), backend33 (113511.777068ms), Chromium18 (123715.649813ms), sin fallos/cancelaciones. --enforce salida1; npm0producción/2moderadas desarrollo. No se afirma presupuesto resuelto ni SLO.

HTTP/JWT/Mongo: única clave ciphertext, replay/recarga/descarga literal, aislamiento, BSON/fuentes originales intactos y0GET/POST financiero nuevo. Chromium390/768/1440: cancelar/frase errada/confirmar/replay/recarga/descarga/logout; sin overflow observado. Tres capturas nuevas verificadas CRC/SHA/PNG e inspeccionadas, no dispositivos físicos. Artefacto17295056562/ZIP11454273bytes/94archivos/SHA256cb0227e8c93a460d845f27c38eb1bb9fd8ca8155a6a224190fce8485dee4fef9, vence2026-12-26T06:01:25Z. Retención7d/misma cuenta no independiente. Detalles/IDs/huellas en evidencias/ARCHIVO_REFERENCIAS_CIFRADO_R305.json. Este checkpoint documental es hijo de la fuente; revisar su HEAD/CI real antes de reanudar.

## Límites y siguiente

Esto protege únicamente el nuevo archivo conservado: dueño en clave y tamaño/presencia siguen visibles; contenido abierto existe en memoria. No protege contra XSS con frase activa, administrador/dispositivo comprometido, pérdida de frase/pestaña o borrado externo. Los originales y copias anteriores siguen donde estaban, posiblemente en texto plano; no se cifran, migran ni borran automáticamente. Un solo archivo no resuelve versiones, retención durable ni backup completo independiente. No garantiza recuperación. Archivos/frases externos separados siguen necesarios.

#407 y --enforce1 permanecen: custodio/anclas reales, backups independientes completos, retención/acceso/claves separados, restauración aislada/RPO/RTO, roles/índices/validadores y aceptación/migración/dispositivos productivos pendientes. No ampliar CI120000/180000ms ni cuotas/concurrencia para ocultar fallos. Perfilado causal global y cuota nativa100 pendientes. npm último0producción/2moderadas desarrollo, verificar CI. Dirty sin conflicto demostrado: no forzar integración.

Siguiente: diseñar ciclo explícito de versiones cifradas/retención y gestión de claves sin pérdida ni migración automática de los originales; perfilar presupuesto global y obtener evidencia externa real de #407. Tarea activa, sin merge/Render/main/Empresarial/Blushéa, datos reales ni costos/servicios nuevos.
