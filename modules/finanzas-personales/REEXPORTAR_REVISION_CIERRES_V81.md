# Descargar otra copia de una revisión de cierres conservada — r284

Entrada652bc854bb78e6c980ddf2b31fae335b27eed1f2/árbol7b091a3fc637b1e7eeacaa4f3ee159d082114f86, CI49080204638 success4/4. PR389 OPEN hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. Instrucciones/README/continuidad/matriz/gastoInteligentePersonal revisados, fechas y compra estricta ya cubiertas. Sin AGENTS adicional local. #407 es issue OPEN, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva.

## Bloque funcional y criterios

Antes de habilitar archivado que libere capacidad falta poder descargar cada revisión conservada, sin reconstruirla desde un catálogo activo que pudo cambiar. Implementar reexportación explícita de una revisión V1 o paginada V2 por su huella y original completo conservado, con AES256-GCM/PBKDF2-SHA256 de600000 iteraciones existentes. Copia histórica, no estado activo ni saldo actual.

- Capturar paqueteOriginal/huella antes de await; validar owner, contrato completo C1, hash y serialización exterior canónica existente. Exigir que el original literal esté ya conservado bajo la clave de ese propietario/huella; abrir sin conservar no basta.
- Índice/capacidad y revisiones indexadas verificables; selected original tiene que seguir literal. Cambio de índice/original/sesión durante hash/cifrado falla, sin reparar ni escoger otra revisión. La doble extracción del cifrado comprueba identidad de la fuente al terminar.
- Original parcial conservado pero aún no indexado por cuota puede descargarse si la revisión seleccionada sigue abierta/verificable. No completa el índice ni descubre huérfanos después de recargar. Original ausente/corrupto, propietario ajeno y contradicción fallan.
- Ninguna escritura, GET, POST ni consulta del catálogo/control activo para reexportar. Recuperación activa pendiente/corrupta no debe impedir rescatar una revisión separada válida. No mezcla anexos ni fuentes posteriores. Conserva versión V1 o páginas V2 y todos los literales originales. JSON exterior según contrato existente.
- Botón por revisión abierta/retomada, incluyendo navegación; solicita frase y descarga cifrada real. Nueva copia se abre en otro destino como revisión, puede conservarse/retomarse idempotentemente, sin instalar controles, resolver pendientes o registrar dinero. Logout invalida la vista y conserva originales.
- Casos normales/fallos, cuotas/parciales, concurrencia de fuente/sesión e índice, cifrado real. Chromium390/768/1440: red interceptada, descarga/reapertura en otro contexto y originales intactos. HTTP/JWT/Mongo autorizado: recibo fuente real, copia histórica en otro destino y BSON observado sin cambios por reexportar. No confundir ambos ensayos.

## Límites y siguiente paso

No archiva ni libera cupos. La rotación del catálogo sigue pendiente hasta cubrir constancia recuperable, exclusión de escritores y compatibilidad de cuarentena instalada, además de copia/recuperación de todos los archivos preservados. No truncar catálogo como atajo. Este bloque cierra una salida de rescate necesaria, no certifica una restauración productiva ni custodia independiente.

Topes8MiB/20 revisiones/100 referencias/200 evidencias/4MiB y gates intactos. SessionStorage puede perderse; copia y frase aparte. SHA/control cliente no protegen frente a reescritura integral por administrador/XSS. Copia no incluye MongoDB completo ni índices/parciales desconocidos.

--enforce exit1 por #407/custodio-anclas reales, roles-índices-validadores productivos/separación admin-app, backup completo independiente-retención-accesos-llaves-restauración aislada-RPO/RTO reales, migración/compatibilidad/carga-auditoría independiente/manual-dispositivos-Safari pendientes. Sin datos reales, nuevas instalaciones locales Mongo/Chromium, migración, eliminación, merge, Render, main, Empresarial, Blushéa o costos. Publicar con expected_sha/force=false, árboles cotejados y CI exacta; conservar resultados/SHA/evidencias/checkpoint.

La conexión del lector de cierres identifica el propietario local por payload sub/scope del token, sin llamar estado() del control activo. Es el mismo criterio de identificación local usado por otros diarios; no verifica firma/expiración ni sustituye autenticación JWT de las rutas del servidor. Las escrituras y consultas de incorporación conservan sus guardias y JWT real. Prueba del montaje real verifica que extraer propietario no consulta almacenamiento/estado financiero; unitarias rechazan scope/sub o payload inválidos.
