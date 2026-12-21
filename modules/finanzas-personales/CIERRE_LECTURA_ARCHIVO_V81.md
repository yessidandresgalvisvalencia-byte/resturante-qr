# Cierre de lectura de respaldos — r333

20 de diciembre de 2026, Colombia. Sólo Finanzas Personales. Entrada verificada `f987552243d9b05e7a266f766ba26554f5b266c4`, árbol `89d2e13708c1e99140f57902d96add6de3234411`; checkpoint CI50718466735 success y fuente previa dc3aa24562cbbed5c5a4ae1f4c5cdd22124593b9 con CI12/12. PR389 abierto, rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. Instrucciones proporcionadas/pendientes/CI y #407 con sus cuatro comentarios revisados; no AGENTS.md físico. Gasto inteligente ya exige fecha futura/importe/conciliación/obligaciones: no se repite ese trabajo.

## Bloque y aceptación

VerificarArchivo e inventariarArchivos ocultaban un rechazo de close del descriptor de directorio. Ahora esperan el cierre y rechazan con ARCHIVO_RESPALDO_NO_VERIFICADO si falla; no confirman resultado exitoso con cierre no confirmado. El error público conserva el mensaje genérico, sin rutas ni detalles internos. El inventario sigue marcando REQUIERE_REVISION para archivos ilegibles o cuyo cierre falla, siempre cerrando también el directorio. No se cambia el formato ni las comprobaciones de archivo, permisos, importes o el cifrado.

Ocho pruebas nuevas, cuatro por API: cierre normal; cierre de directorio fallido y reverificación posterior; cierre en vuelo esperado mediante barrera; lectura o cierre de archivo fallidos. Usan captura real del servicio sobre Mongo simulado y filesystem real privado/sintético; sólo se inyecta IO/cierre, después de cerrar realmente los descriptores para no crear fugas en el test. Verifican bytes, inode/dev/tamaño/mtime/ctime/permisos, llave del llamador y listado idénticos. La lectura puede modificar atime; no se afirma inmutabilidad física total. No se reparan, sobrescriben ni eliminan copias para reintentar. La reverificación es lectura, no una recaptura que duplique objetos.

Integración normal captura→archivo→verificación/inventario, además de CLI offline existente, en dirigida40/40 (3426.688864ms). Fallos de cierre se inyectan; no se atribuyen a un disco real averiado ni a Mongo nativo. Suite amplia/ci:personal y CI exacta pendientes al preparar el lote. Evidencia estructurada: evidencias/CIERRE_LECTURA_R333.json.

## Publicación y límites

Publicar exclusivamente estos cambios personales con comprobación fresca de HEAD/base/PR abierto, expected_sha y force:false; cotejar árbol local/remoto. Confirmar CI del SHA fuente y checkpoint documental hijo. No se modifican workflow, backend protegido/golden, límites, concurrencia ni gates. Backend bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4 y workflow21a02a70f702a506d812a6986a412c7a5076baec conservados.

--enforce sigue rechazando liberación (exit1): faltan evidencias reales de permisos MongoDB, anclas independientes y cobertura completa de escrituras. #407 abierto; custodio independiente, backups durables separados/retención/acceso, restauración aislada con métricas RPO/RTO, migración/índices/compatibilidad/dispositivos y aceptación operativa pendientes hasta evidencia real. Dos moderadas de desarrollo conocidas pendientes. CI y tests sintéticos no certifican custodia, recuperación garantizada, pérdida imposible ni estabilidad productiva. Sin merge a feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos.

Siguiente: confirmar CI exacta y conservación en integraciones existentes; continuar revisión de cierres/entradas del flujo operativo y requisitos independientes reales de #407. Tarea activa; este documento y JSON son el checkpoint recuperable versionado.

Validación local completa: módulo4602 totales/4593 aprobadas/9 omitidas/0 fallos, 223527.322725ms; ci:personal349 aprobadas/4 omitidas/0 fallos,6363.379546ms. CI exacta por confirmar tras publicación.
