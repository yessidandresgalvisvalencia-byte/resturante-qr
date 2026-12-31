# R464 — evaluación de obligación con solicitud capturada

2026-12-31. Fuente/HEAD remoto verificado1cbb78f503074493f285d6b52ae3576c98dc1370, PR#389 abierto sobre integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales; base1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin mover. #407 abierto, actualizado2026-10-21, sin nueva evidencia operativa. Fuente con cinco workflows success:52950852185,52950852189,52950858200,52950858243,52950858235; ambos V81 8/8. Instrucciones, R463, matriz de aceptación y estado R443 revisados; sin AGENTS.md adicional en checkout.

## Selección y criterio

Se priorizó un defecto funcional independiente del acceso productivo, en lugar de continuar añadiendo diagnóstico de rendimiento. El estado R443 es histórico: su pendiente de dependencias dev fue resuelto en R459; los requisitos reales de custodia, roles, copia y aceptación siguen pendientes. No se presume liberación por CI sintético.

Defecto demostrado: crearEvaluador valida input antes de Home, pero después del await invocaba evaluarEstado(h,input,corte), releyendo monto, concepto, referencia y alternativas potencialmente cambiados por el llamador. Una solicitud válida podía rechazarse o evaluarse con otros valores. Es una carrera sobre un objeto mutable de la interfaz interna; no se afirma explotación remota ni mutación de caja observada.

Aceptación: la decisión debe usar las primitivas y alternativas validadas al inicio; no modificar el objeto del llamador, compartir capturas entre solicitudes ni consultar Home más de una vez; preservar corte, comprobación de identidad, reserva propia, cálculos exactos y comportamiento de fallo/lectura. Integración con evaluador público y CI del SHA exacto obligatorios.

## Implementación

La salida propietaria de validarEntrada se captura antes del primer await. Un evaluador interno no exportado recibe esa estructura normalizada; evaluarEstado conserva contrato público y normaliza sincrónicamente, mientras crearEvaluador reutiliza su captura al resolver Home. No se agrega API de bypass ni se duplican cálculos. La normalización produce campos primitivos y una lista de alternativas nueva, sin referencias al input anidado. No cambia autorización de pago (false), afectaCaja (false), consulta de evidencia, fórmulas, escritura financiera, perfiles, dependencias, workflow o gates.

## Evidencia reproducible

Node20.20.2. Dirigidas evaluacionObligacion/reservaObligacion:19/19,0 fallos/omisiones,291.856757ms. Cuatro nuevas: mutación de campos/alternativa tras espera; dos llamadas con el mismo objeto resueltas fuera de orden; error de Home conservado sin reconsulta; referencia de deuda retirada durante espera no sustituye la reserva capturada. Los contratos y fallos iniciales ya existentes permanecen.

Contraste con baseline: se cargó únicamente obligacionesPersonal.service.js desde git show del HEAD fuente en un Module temporal del proceso Node (mismo filename/rutas de dependencias), sin cambiar archivos del checkout. Con las mismas pruebas nuevas y patrón capturados|simultáneas|deuda capturada:0 aprobadas,3 fallos esperados,16 omitidas por selección de nombre,589.60494ms. Las tres regresiones fallan en el servicio original y pasan con la corrección. Este harness es sólo reproducción local, no se instala ni modifica producción; el original permanece recuperable por SHA y ruta en Git.

Suite completa:5219 pruebas,5210 aprobadas,0 fallos,9 omitidas,168042.21211ms. git diff --check correcto. npm ci --ignore-scripts --no-audit --no-fund243 paquetes; lock y manifest sin cambios. Son pruebas locales sintéticas, no validación de roles/recuperación productivos. CI del nuevo SHA pendiente de observar; resultados y enlaces posteriores se registran en PR sin heredar verde del padre.

## Continuidad y límites

Publicar sólo con lease contra HEAD verificado y cotejar blobs completos. Verificar workflows del SHA publicado, incluidas rutas reales Mongo/HTTP y pruebas de seguridad. Siguiente: revisar otros límites asíncronos de decisiones financieras sólo con regresión demostrable y priorizar la evidencia real de protección/recuperación que permita cerrar #407. La investigación de rendimiento de R463 no acredita optimización ni es el único backlog.

Sin merge a feature ni despliegue Render. Faltan custodio independiente real/recibos, roles/índices/validadores productivos y separación administrativa, respaldo independiente completo con retención/acceso y restauración aislada autorizada con RPO/RTO, aceptación operativa/dispositivos y compatibilidad global. No main, Empresarial, Blushéa, datos reales o facturación. No garantías de seguridad, recuperación o escala.

## Corrección de integración de CI

Primer commit ad8f7aa7334a6d734a089c2071234ed843d6cb30 conserva la corrección funcional. V81 PR52960000264 falló en job163970259175 por timeout Chromium120000ms:30 casos terminados,2 cancelados; se solicitó un único reintento del job sin alterar presupuesto. V81 push52959993929 aprobó7 trabajos, pero evaluar-remediacion-restante (job163970237431) falló en smoke nodemon por NODEMON_SINTETICO_TIMEOUT. Las trazas SyntaxError/null de body-parser pertenecen a pruebas de entradas rechazadas, no demuestran la causa del fallo nodemon.

Revisión del smoke: esperaba sólo stdout del hijo antes de modificar valor.js, pero chokidar/nodemon puede terminar de preparar el vigilante después del arranque del hijo. Se añade espera de la señal real DEBUG nodemon "watch is complete" antes de la escritura, capturando stdout/stderr mediante un emisor privado. No se modifica nodemon ni el proceso productivo; DEBUG sólo en el hijo sintético. El contrato de readiness faltaba: el log anterior no permite demostrar cuál espera agotó los8s, por lo que no se declara causa completa de la intermitencia. Conserva8s por espera y20s globales, watch/delay, inicio/reinicio exactos y cierre de grupo; sin sleeps ni aumento de gates. La ausencia de señal sigue fallando.

Dirigidas nodemon/evaluación/reserva tras corrección final:28/28,0 fallos/omisiones,851.179768ms. La suite completa5219 anterior corresponde al producto corregido antes de este ajuste del smoke; el CI nuevo debe verificar la combinación final. Siguiente: cotejar blobs, observar CI exacto y registrar cualquier fallo/reintento; no dar por resuelta estabilidad temporal por un verde.
