# Consulta paginada del historial local de cierres — r282

## Entrada, alcance y prioridad

Entrada69e7a40777a960c08fbcd97cc5f27e6761adad6a/árbol1b49379f4a4ec880b4577ed045bccbe255baaa92, CI49069221821 success4/4. PR389 OPEN hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. #407 es issue OPEN, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones del usuario, README/continuidad/matriz, archivo/interfaz y gastoInteligentePersonal revisados; próximo ingreso y compra estricta ya cubiertos. Sin AGENTS.md local adicional.

Un bloque funcional de consulta: páginas de hasta10 referencias del catálogo local de cierres, incluyendo todas sus evidencias DECISION/RECIBO sin dividir una referencia entre páginas. Anterior/siguiente, indicadores de página/rango y capacidad lógica del catálogo; originales monetarios/textos/recibos conservados literalmente. Antes se renderizaban hasta200 evidencias juntas en el DOM. Ahora cada página valida el catálogo completo C1, pero renderiza únicamente sus referencias: limita el DOM, no reduce el costo de verificación C1.

Este bloque no archiva ni libera capacidad y no eleva las cotas100 referencias/200 evidencias/4MiB. No cambia cálculos ni registra dinero. Archivo explícito para liberar capacidad y contrato portátil de páginas siguen pendientes; no declarar resuelto ese criterio.

## Criterios de aceptación

- Captura estricta del cursor antes de awaits: objeto plano con version/alcance/usuarioId/huella/desde exactos; rechazar extras incluso undefined, versiones/alcances/propietarios ajenos, huellas inválidas, negativos/fracciones/fuera de rango. Cursor local no es credencial/autorización de servidor; propietario se coteja con la sesión cliente.
- Cursor ligado por SHA256 al catálogo original literal y propietario. Valida todas las evidencias C1 por lectura; si catálogo cambia durante lectura/hash o entre páginas, falla conservadoramente, conserva fuentes y exige reinicio. Cursor no autentica escritor ni impide XSS/administrador. No certifica la cadena financiera global, saldo ni estado del servidor.
- Hasta10 referencias por página, ambas evidencias de cada id siempre en la misma página, orden del catálogo conservado. Sin omisiones/duplicados al recorrer todas las páginas. Anterior recupera cuerpos/decisiones/recibos exactos. Vacío: página1 de1, rango0 a0, sin filas inventadas. Frontera100 referencias/200 evidencias: diez páginas sin ampliar cotas.
- Capacidad deriva del catálogo local completo, no de la página: referencias/evidencias usadas y espacios libres. No suma dinero ni convierte importes; puede haber decisiones sin cierre confirmado o evidencia de un destino parcial. Vista histórica no acredita totalidad de MongoDB ni recuperación completa; no autoriza gasto.
- UI anterior/siguiente con estados deshabilitados en extremos, contador/rango, capacidad y advertencia de que navegar no archiva/libera cupos. Cambio de catálogo muestra error y limpia filas obsoletas; reinicio incorpora fuentes nuevas. Cambio de sesión/logout invalida vista/cursor de esa sesión y conserva originales. Texto mediante textContent, pre con ajuste de líneas, navegación adaptable390/768/1440.
- No llamadas HTTP, mutaciones, borrados, índices, reparaciones o cambios de claves. Pruebas normales/fallos/capacidad/sesión/owner/snapshot/cursor mutable. Integración con un recibo de HTTP/JWT real y diez decisiones adicionales solo locales, dos páginas y BSON observado intacto. Chromium separado con catálogos sintéticos; no afirmar paginación de una API de servidor.

## Verificación y límites

Pruebas dirigidas, módulo, ci:personal y --enforce exit1 mientras falten bloqueos reales. Publicar con expected_sha/force=false y árbol cotejado; confirmar CI exacta, evidencias/HISTORIAL_CIERRES_PAGINADO_R282.json y checkpoint recuperable. Mongo/Chromium únicamente fixtures autorizados existentes de CI, sin instalación local nueva.

Solo catálogo local visible con validación individual C1; no archivo paginado persistente, liberación de capacidad, backup completo o paginación de MongoDB. SessionStorage puede perderse; conservar copias cifradas/frases aparte. SHA/controles clientes no son defensa contra XSS/administrador ni autorización de servidor. Todas las páginas revalidan el catálogo; no se acredita mejora de CPU/latencia ni capacidad de un millón con esta prueba.

#407/custodio-anclas independientes reales, roles/índices/validadores productivos, backup completo independiente-retención-accesos-llaves-restauración aislada-RPO/RTO reales, migración/compatibilidad/carga/auditoría independiente y aceptación manual/dispositivos/Safari permanecen pendientes. Sin datos reales, migración, eliminación, merge, Render, main, Empresarial, Blushéa, costos ni servicios nuevos. Gates/cotas/timeouts intactos.

Siguiente: archivado explícito para liberar capacidad preservando catálogo original y sobres, y ampliar copia/recuperación por páginas antes de habilitarlo. No vaciar ni truncar catálogos para eludir límites. Obtener evidencia operativa externa real de #407 antes de integrar/desplegar; seguir observando variabilidad temporal sin certificar estabilidad con una muestra.

## Corrección de CI de la fixture

88ca0cc9b5e3633b333133a142e23ae786eeec94: trabajo browser150954124642 falló al cargar Mongoose indirectamente desde la fixture nueva. Se elimina esa dependencia del constructor sintético usando únicamente crypto/public; prueba adicional coteja literalmente sus recibos con el constructor C1 del servidor. No se instala Mongoose en el job de navegador ni se suprimen aserciones. Capacidad mostrada es lógica del catálogo; no acredita cuota física disponible del navegador. Volver a comprobar CI sobre el SHA corregido; conservar este fallo como evidencia.
