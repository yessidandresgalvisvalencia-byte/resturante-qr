# Versiones de referencias cifradas V81 — r306

19-dic-2026 Colombia. Solo Personal. Entrada/HEAD real204ad70b993bc5cacfbe5c12b39564f487a2e8aa/árbol96c6a81c397aff517dd0380d962a6f9d2de0b665; basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. PR389 abierto/sin merge, CI de entrada50452471713 success. #407 es issue abierto, cuatro comentarios históricos, sin evidencia externa nueva. Instrucciones suministradas/continuidad/matriz/CI y gasto inteligente revisados; sus validaciones estrictas de próximo ingreso ya existen, no se repiten. Sin AGENTS.md físico encontrado.

## Bloque y criterios de aceptación

Conservar varias copias cifradas de referencias con selección tras recarga, apertura con la frase de cada archivo y descarga literal. Namespace nuevo gruk.fp.cierreBase.versionesReferenciasCifradas.v1 por dueño. No cambia el archivo único r305, las copias planas r304, catálogo activo, control, fuentes financieras ni MongoDB. No enumera almacenamiento ni migra/borra originales automáticamente.

Hasta20 literales distintos/8MiB de originales y2MiB por archivo, índice hasta4096bytes. El puntero pendiente duplica un archivo y el almacenamiento real puede agotarse antes; son límites lógicos, no cuota nativa certificada. La identidad es SHA256 del literal cifrado, no del paquete descifrado: volver a cifrar o cambiar espacios puede producir otra versión. No se infiere fecha, orden financiero, contenido más reciente, historial completo ni deduplicación semántica. No persiste frase, clave ni paquete descifrado nuevo; dueño en clave/índice, huellas, tamaños y número de archivos permanecen visibles.

Guardar exige confirmación estricta y apertura AES/contrato/propietario con adaptador existente antes de escribir, incluido replay. Reutiliza AES-256-GCM/PBKDF2-SHA256/600000, sin cambiar parámetros/algoritmos/dependencias. Índice explícito canónico, originales por huella y puntero pendiente con ciphertext completo. Tres escrituras verificadas: pendiente → original si falta → índice. No reescribir originales, no borrar puntero ni rollback destructivo. Otro pendiente incompleto bloquea un archivo distinto; confirmar el mismo completa lo durable. Puntero anterior solo sustituible si ya está indexado coherente. Repetir una versión confirmada no escribe, incluso si hay otro pendiente; siempre valida la frase de la versión solicitada.

Inventario valida esquema/base64/tamaños del sobre establecido, hashes/bytes locales y estabilidad de todo lo referenciado. Devuelve solo huella/tamaño/pendiente, soloInventario:true/contenidoVerificado:false. No autentica dueño cifrado ni integridad GCM ni detecta eliminación coherente por administrador. Abrir/descargar seleccionado exige de nuevo frase/contrato/propietario y archivo/índice estables, en memoria; un ciphertext ajeno inyectado con índice y hash coherentes puede aparecer como inventario pero debe rechazarse al abrir/descargar. Índice/original/puntero contradictorios fallan cerrados, sin reparar ni saltar registros. Mutex cooperativo por usuario existente, sin CAS contra escritor externo.

UI: conservar archivo seleccionado con confirmación; listar inventario; botones por huella para abrir con frase; descargar solo versión abierta y revalidada. No deja el paquete preparado para conservación plana previa. Frase retirada al iniciar, doble clic bloqueado, revisión/archivo/sesión y logout/limpieza descartan callbacks y vistas tardíos. Cancelar no lee archivo ni escribe; no guarda secretos. Pendiente se explica y se completa seleccionando/confirmando el mismo archivo. Contenido original se presenta como texto. Recursos CP/UI cacheados juntos; componentes anteriores permanecen compatibles.

| Criterio | Validación requerida |
| --- | --- |
| Preservación/idempotencia | Dos archivos/frases, tres claves iniciales/cuatro para dos versiones, originales anteriores y replay sin writes |
| Interrupción | Antes/después/ignorada en tres escrituras: nueve posiciones internas; inventario/apertura/descarga de pendiente y confirmación posterior |
| Capacidad |20/21 y8MiB en Map, rechazo sin truncar; no cuota nativa ni retención durable |
| Seguridad/aislamiento | Confirmación estricta, tamaño/frase/dueño/sesión, índice/bytes/hash/puntero/original contradictorios; inventario no autentica contenido ajeno |
| Concurrencia | Dos conservaciones cooperativas/replay, cambio de sesión/hash/escritura, sin reparación destructiva |
| UI | Dos versiones/frases, selección tras montaje, cancelación, pendiente, descarga literal, botones antiguos, doble clic/logout tardío |
| Integración | HTTP/JWT/Mongo sintéticos con BSON/fuentes anteriores intactos y0HTTP financiero nuevo; Chromium390/768/1440 y capturas |

## Resultados de trabajo

Inicial58casos:57aprobados/1fallo (9565.621574ms): el inventario aceptaba un pendiente '{}' porque solo comprobaba tamaño/huella. Corregido validando formato del sobre establecido antes de inventariarlo, sin pretender autenticidad GCM hasta abrir. Final62/62 dirigidos (9595.36779ms):18API nuevos y4UI nuevos; nueve posiciones internas de cuota no se cuentan como nueve tests TAP. Regresión final167/167 (11816.994925ms), incluida autenticación GCM de ciphertext alterado con índice/huella locales coherentes. ci:personal349aprobadas/4omitidas/0fallos (1729.149764ms), --enforce1. Suite completa y CI exacta del SHA publicado pendientes hasta checkpoint, sin aprobación anticipada.

## Límites y siguiente

No cifra ni borra fuentes/copias anteriores en texto plano. Sesión/pestaña, frase perdida, cuota, XSS o administrador comprometido pueden impedir acceso o perder datos. Mantener archivos/frases externos separados; no garantiza recuperación. Las nuevas versiones no son backup integral de MongoDB, historial financiero, custodia independiente, retención durable ni una restauración activa. No hay borrado/limpieza por antigüedad o capacidad. Gestión de claves/rotación/retención con consentimiento queda pendiente; no se autoriza migración destructiva ni restaurar producción.

#407/--enforce1 siguen bloqueando: custodio/anclas independientes reales, backups completos-retención-acceso-claves separados-restauración aislada-RPO/RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa reales. CI previo cercano a180000/120000ms; no ampliar tiempos/cuotas/concurrencia ni quitar casos/gates. npm último0producción/2moderadas desarrollo, verificar CI. Dirty no prueba conflictos concretos; no forzar merge/rebase.

Siguiente: CI exacta/evidencia, perfilado causal del presupuesto, cuota nativa100 y política explícita de claves/retención sin perder originales; evidencia externa real de #407. Tarea activa. Sin merge/Render/main/Empresarial/Blushéa, cambios reales de usuarios ni costos/servicios nuevos.
