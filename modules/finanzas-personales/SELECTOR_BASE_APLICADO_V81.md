# Selector de base aplicado y contrato frontend vigente — r363

26-dic-2026 Colombia. Entrada88502ca9772cb66cbd3f129ab03690c2bf5c861e, árbolc044675e68d65a5e2eec195173f52dedcdf071c1. PR389 abierto/no integrado; #407 abierto, cuatro comentarios y sin nueva evidencia operativa independiente. Base real feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4, no base_sha histórico del PR. CI documental52015222328 verde. Instrucciones y pendientes versionados revisados; sin AGENTS.md físico en repo.

## Bloque y alcance

Aplicar literalmente SELECTOR_BASE_R355.patch a public/finanzas-personales.html. Hash previof00e4a1df927ceacbb0bc9e838048d388150953ad6f769696c5a086339305fc0; actualbfb60e3af4d8ce204ea8e15894c3b7b040378f9a7c029de212579cc401ab9cfb coincide con candidato preparado. Prefijo incorpora selector/estilo de base; desde <section id="auth" se conservan80302 bytes literales, SHA256575b3078062ce1999ee9bb1854c4c908a5cda0cccdf9dba32fbe62dc881928af. CSS/JS financieros, autenticación y recuperación no se reescriben. No cambia public/finanzas-personales.js ni archivos/servicios de Empresarial o Blushéa. Tarjeta de acceso empresarial ya era parte del selector personal de base; las pruebas no navegan ni contactan ese servicio.

Fixture del parche reconoce sólo hashes fuente/candidato revisados; si raíz ya candidata, revierte y reaplica sólo en copia temporal propia, exigiendo hashes históricos y raíz intacta. Nuevo control exige selector realmente aplicado en HTML servido. Registro aplicado:false de r355 permanece evidencia histórica, no estado actual.

## Hallazgo real y cierre de cobertura

Contrato test/gruk/frontend-version-aislamiento-personal.test.js ejecutado antes del cambio:7 pruebas,5 aprobadas/2 fallidas. Exigía cache tokens anteriores al HTML ya publicado; revisión de todas las referencias detectó mainr303, control-mutacionesr302 y CSSr300. Se conserva criterio estricto de versiones/orden/unicidad, actualizado a URLs que ya estaban en HTML; no se cambia HTML financiero para satisfacer test antiguo ni se sustituye por patrón genérico. Una primera corrección parcial todavía detectó control-mutaciones; se revisó y corrigió referencia completa.

CI incorpora este contrato al mismo comando de seguridad/despliegue (antes no cubierto ahí); no omite fallos ni retira aserciones. Resultado local final:58/58,0 fallos/omisiones,1723.257701ms (selector, contrato frontend, cobertura CI y perfil protegido). Subconjunto selector/frontend11/11,0 fallos/omisiones,142.94085ms. Lock7970305d… aplicado r362 y demás dependencias intactos.

## Navegador y aceptación

Ensayo Chromium nuevo con HTML/CSS/35 scripts reales desde servidor loopback permitido; backend financiero no disponible y ninguna escritura/autenticación real. Rutas externas abortadas. Tres escenarios1280/390/390 reducido: dos/una columnas, opciones secundarias visibles sólo por elección, teclado Tab/Shift+Tab/Enter, foco visible, apertura de autenticación personal sin abrir app, sin desborde, sin error JS/escritura/contacto externo. Las opciones empresariales sólo se inspeccionan; no se pulsan login/registro externos. Capturas de selector público (sin datos) se guardan en artefactos CI con7 días de retención.

Ejecutar junto al transporte en los dos jobs Mongo/backend existentes, sin nuevos jobs ni aumento de límites. Mantener prueba protegida de33 casos y todos los controles de fuente/roles/recuperación. Aceptar bloque sólo con CI completo verde por SHA, evidencias de navegador y cotejo de capturas; no confundir viewport o Chromium con dispositivo físico, Safari real, auditoría de accesibilidad o certificación externa.

## Plan recuperable y límites

Publicar parent/expected_sha/force:false con árbol remoto igual al preparado; CI por SHA fuente pendiente al preparar commit. Conservar fallos antes de corregir, sin reensayo ciego o ampliación de límites. Cerrar con SHA/árbol/runs, resultados/capturas y siguiente paso. Selector aplicado no equivale a merge Git de base: falta reconciliación de ascendencia/conflictos y contrato de origen preservado. No copiar lock completo de base ni retroceder remediaciones; raíz conserva versiones aprobadas r362.

#407 pendiente de custodio independiente real, roles/índices productivos, copias independientes/retención/restauración aislada con RPO/RTO, dispositivos/auditoría cuando corresponda. Los artefactos de capturas no son backups financieros. Sin merge a feature/main ni despliegue solicitado a Render, datos reales, migraciones o servicios/costos contratados. Tarea activa sujeta a límites.


## Cierre del selector publicado

Fuente1c91e75cb960709df33c98a76357758d3f49a2a5, árbol73d04692365b7fad24b78c8eabce55849f0f9109. V8152020952570:8/8 y Seguridad52020952623:4/4 verdes en primer intento, sin reensayos. Suite4759 aprobadas/9 omitidas/0 fallos; núcleo85, contratos68 aprobados. Mongo117, selector/transporte8, backend33 y preflight15 aprobados sin omisiones en original/HTTP. Tres viewports/modos por entorno verifican teclado, foco, autenticación personal, movimiento reducido, desborde0, escrituras0 y contactos externos0.

Capturas originales17940309065 y HTTP17940248537 revisadas visualmente (móvil/escritorio), sin cortes; los tres PNG coinciden byte a byte entre entornos. Hashes/resultados/capturas en evidencias/SELECTOR_BASE_APLICADO_R363.json. Retención7 días no sustituye backup financiero ni aprobación física/externa. HTML actualbfb60e3a… y cola80302 bytes SHA575b3078… conservados; test actualizado a referencias reales r300/r302/r303 y añadido al gate, no relajado. Bloque selector completo. Reconciliación Git/ascendencia se documenta aparte en BASE_INTEGRADA_1BC_V81.md; PR389 continúa abierto y liberación condicionada por #407.
