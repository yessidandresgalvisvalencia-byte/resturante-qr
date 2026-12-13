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
