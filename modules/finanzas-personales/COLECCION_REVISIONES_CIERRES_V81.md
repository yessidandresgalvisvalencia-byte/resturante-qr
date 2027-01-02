# Colección recuperable de revisiones de cierres — r286

Entrada verificada: PR389 abierto, integración `integration/fp-hormiga-clasificacion-credito-v81`, HEAD `12431dd3f0f0be2844ee6fce36aed820a56c072b`, árbol `44fb445382a1aa1b7687d017983bca90c567b322`; base `feature/finanzas-personales` (`652126a03f19fbec3c529cad1e84bff11cd3699e`). CI de entrada 49092247972: 4/4. #407 es una issue abierta; cuatro comentarios, sin nueva evidencia independiente.

## Bloque y aceptación

1. Exportar juntos todos los originales V1/V2 indexados (máximo20, agregado8MiB) y constancias conocidas de archivado, sin leer ni modificar caja/control/catálogo activo. Capturar y comprobar fuentes antes/después de cada operación asíncrona y cifrado.
2. Abrir como colección V3 de revisión: dueño, campos estrictos, hash/bytes/orden, decisiones encadenadas y acuses cotejados; conservar ausencias de una operación pendiente. Rechazar hijos V3, faltantes, índices contradictorios, excesos y cero revisiones. No truncar ni ampliar límites.
3. Conservar colección en espacio separado, máximo20/8MiB agregado, idempotentemente; original antes de índice, sin borrar parciales. Retomar/exportar tras recarga. Seleccionar hijo sin instalarlo; incorporación continúa exigiendo confirmación y GET propio nuevo.
4. Interfaz explícita de colección/revisiones/archivos pendientes; AES existente, misma frase y parámetros; validación Chromium390/768/1440 y HTTP/JWT/Mongo mediante CI autorizado.
5. Evidencia trazable del SHA exacto, pruebas normales/fallos/cuota/sesión/concurrencia de fuentes, CI completo y checkpoint versionado.

## Límites y siguientes pasos

No incluye datos activos, huérfanos no indexados, colecciones previas, MongoDB completo ni custodia independiente. La cota del texto completo8MiB incluye escapado JSON; si no cabe, usar exportación individual, conservando todo. Recuperar no instala constancias en el diario original ni reanuda archivados. Cuotas locales pueden impedir conservar; originales parciales quedan recuperables desde la revisión abierta. La compatibilidad del archivado con cuarentena instalada sigue pendiente. #407 requiere custodio/anclas reales, roles/índices de producción, backup independiente/retención/acceso y restauración aislada con RPO/RTO reales, auditoría/compatibilidad/migración/carga y dispositivos físicos/Safari. No integrar ni desplegar hasta verificar todos los gates. No modificar main/Empresarial/Blushéa.

## Resultado

Implementación completa local: colección V3 estricta, conservación separada20/8MiB, selección explícita de hijos, rescate de constancias completas y pendientes, cifrado existente e interfaz integrada.44/44 casos nuevos;101/101 de compatibilidad; módulo3429 totales/3420 aprobadas/9 omitidas/0 fallos (37836.116026ms); ci:personal353/349 aprobadas/4 omitidas/0 fallos (3370.431929ms). --enforce exit1: permisos MongoDB/anclas independientes/cobertura de escrituras sin certificar.

Se añadieron recorridos al CI autorizado: Chromium390/768/1440 (dos revisiones y archivo pendiente, abrir/conservar/recargar/reexportar/seleccionar hijo sin instalar) y HTTP/JWT/Mongo (una revisión fuente con recibo real del ensayo, dos GET nuevos, conservación e incorporación idempotentes, BSON intacto). No se ejecutan MongoDB/Chromium localmente. Próximo paso: publicar con lease, verificar CI del SHA exacto y registrar resultados; después compatibilidad de archivado con cuarentena instalada.

## Verificación del SHA publicado y cierre del lote

Entrada `12431dd3f0f0be2844ee6fce36aed820a56c072b` / árbol `44fb445382a1aa1b7687d017983bca90c567b322`, CI49092247972 success4/4. PR389 OPEN hacia `feature/finanzas-personales`, base `652126a03f19fbec3c529cad1e84bff11cd3699e`; integración `integration/fp-hormiga-clasificacion-credito-v81`. Instrucciones/README/continuidad/matriz y gastoInteligentePersonal revisados; fechas de próximo ingreso y compra estricta ya cubiertas. #407 es issue OPEN, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente.

Un bloque completo: colección V3 cifrada de todas las revisiones V1/V2 indexadas y constancias conocidas de archivado. Captura literales antes de awaits, verifica dueño, campos, orden, bytes, hashes y C1 de cada hijo; decisiones enlazadas al prefijo exacto del índice y acuses cotejados con SHA de la decisión. Admite la operación actual incompleta conservando decisión/acuse ausentes como tales, incluida decisión solo en marcador. Las anteriores requieren acuse. Una constancia debe referir una revisión V2 completa elegible. Rechaza cero revisiones, hijos V3/anidación, faltantes, exceso, contradicciones y cambios observados de fuentes/sesión; no trunca ni repara.

Abrir es solo revisión, sin instalar controles/catálogo/índice de archivos/marcador ni completar archivados. Conserva colecciones en namespace separado `gruk.fp.cierreBase.colecciones.v3:`: máximo20 colecciones y8MiB agregados, con original antes de índice, comprobación de lectura y reintento idempotente; cuota preserva parciales conocidos para volver a descargar y reintentar. Retomar/reexportar tras recarga; selección de hijo de solo lectura. Conservar/incorporar hijo es explícito, respeta límites originales y exige confirmación y nuevo GET propio para incorporar, sin POST financiero.

Fuente `bfdbe6c046636cc269765fcca85df05b479d4529` / árbol `de353b9e1c4a46074359b693c572970ee84ae4c1`, padre12431dd. Publicación con expected_sha/force=false y árbol local/remoto idéntico. CI49095632678/49095632761 success12/12, intento1, SHA exacto.44/44 casos nuevos y101/101 de compatibilidad; módulo local3429:3420 aprobadas/9 omitidas/0 fallos (37836.116026ms); ci:personal353:349/4/0 (3370.431929ms). Módulo CI3420/9/0 (93616.745821ms), núcleo85/85, contratos61/61, ci:personal349/4/0 (3696.349297ms); remediación88831.113978ms, parche HTTP76765.714466ms, proxy119250.371473ms, sin cambiar gates/cotas/timeouts.

Mongo autorizado117/117 (87912.559813ms): una revisión fuente con recibo HTTP/JWT real del ensayo y una constancia completa, AES, apertura de colección sin escrituras, otro propietario rechazado, conservación/retomar idempotentes en espacio separado, selección literal del hijo sin instalar. Dos GET propios nuevos al incorporar/repetir,0 POST agregado; control/marcador/índice original no instalados, fuentes locales y snapshot BSON observado tras cierre intactos (evento/cabeza/transacciones/cuentas/compensaciones/outbox/cursor). No certifica toda la producción ni restauración de backup MongoDB.

Backend33/33 (95048.049243ms),70 eventos diagnósticos/32 TERMINADO/max2/0 pendientes-error-cancelado/sin aborto ni emisión fallida; FIN94578.098465ms ante120000 sin cambiar. Una muestra sintética no certifica SLO/capacidad/estabilidad. Chromium18/18 (89385.896972ms),390/768/1440: dos revisiones y una constancia pendiente, AES real, colección original literal, conservación separada/recarga/reexportación, hijo seleccionado sin instalar y conservado aparte, paginación, logout preservando fuentes,0 GET de recibos/POST y sin overflow. Red interceptada, distinta del ensayo HTTP/JWT/Mongo; no dispositivos físicos/Safari/aceptación manual. Tres capturas SHA256 registradas; artefacto16668501766/fp-recuperacion-browser-bfdbe6c046636cc269765fcca85df05b479d4529,6832719bytes/no expirado al consultar. CI no es custodia independiente.

Cotas originales sin elevar:20 revisiones fuente/8MiB agregados y20 archivos; colección serializada≤8MiB, incluido escapado. Si no cabe, falla preservando todo y se usan descargas individuales. No incluye datos activos, huérfanos no indexados ni colecciones anteriores; no es respaldo completo de MongoDB. Mantiene parámetros AES-256-GCM/PBKDF2-SHA256 600000 existentes. SessionStorage puede perderse: guardar archivo y frase aparte. Instantáneas no son ACID/CAS para escritores no cooperativos ni detectan cambio/restauración entre cotejos. SHA/validación cliente no autentican administrador/XSS ni certifican saldo/cadena global. Constancias importadas no reanudan archivos.

--enforce exit1 confirmado: faltan evidencias de permisos MongoDB, anclajes independientes y cobertura completa de escrituras. npm producción0 vulnerabilidades conocidas y2 moderadas de desarrollo pendientes. #407/custodio-anclas reales, roles-índices-validadores productivos/separación admin-app, backup completo independiente-retención-accesos-llaves-restauración aislada-RPO/RTO reales, migración/compatibilidad/carga-auditoría independiente/manual-dispositivos-Safari siguen pendientes. Sin datos reales, instalaciones locales Mongo/Chromium, migraciones/borrados/restauración de producción, merge, Render, main, Empresarial, Blushéa ni costos nuevos.

Siguiente: compatibilidad verificable del archivado con cuarentena instalada/importada, sin borrar raíces ni truncar historial. Obtener evidencia externa real de #407 antes de integrar/desplegar y observar tiempos sin ampliar límites. [Plan y criterios](COLECCION_REVISIONES_CIERRES_V81.md), [informe y evidencia](evidencias/COLECCION_REVISIONES_CIERRES_R286.json). Publicado en GitHub no equivale a desplegado/verificado en Render. Tarea activa.

## Criterios del bloque

| Criterio | Estado | Evidencia |
| --- | --- | --- |
| Colección completa literal, dueño/C1/hash/bytes/orden, sin anidación | Cumplido en ensayo |44 casos nuevos y módulo CI3420/9/0 |
| Constancias completas y pendientes, sin inventar acuses ni reanudar | Cumplido en ensayo |Cuota antes de decisión/índice/catálogo/acuse, Chromium3 anchos |
| Conservar/retomar/reexportar separado, selección sin instalar | Cumplido en ensayo |AES, cuota de índice antes/después, recarga UI |
| Incorporación idempotente con GET propio nuevo, fuentes/BSON intactos | Cumplido en ensayo |Marcador FP_COLECCION_REVISIONES_CIERRES_V81_HTTP_MONGO,2 GET/0 POST agregado |
| CI SHA exacto | Cumplido |49095632678 y49095632761,12/12 |
| Preparación final de producción | Pendiente |#407 y --enforce exit1; no se integró ni desplegó |

Los hashes de archivos del informe corresponden al árbol de fuente `de353b9e1c4a46074359b693c572970ee84ae4c1`; este checkpoint documental posterior agrega resultados sin cambiar código probado. No es certificación externa.
