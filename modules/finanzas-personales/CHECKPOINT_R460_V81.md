# R460 — diagnóstico de margen Chromium

Fuente verificada: 4912d6bf8c5487785bff8759a02f21c451504b48. PR #389 abierto hacia feature/finanzas-personales, base 1bc33d8518ef7f3d319f98126cbc87540a47fba4; #407 abierto. Cinco workflows de la fuente aprobados (52918631383, 52918631664, 52918636429, 52918636441, 52918636447). Instrucciones del proyecto revisadas; no AGENTS.md adicional en el checkout.

## Alcance y resultado

Cero bloques funcionales implementados en esta ejecución: no se presenta una investigación como remediación terminada. Se revisaron gastoInteligentePersonal.service.js y su validación común: el próximo ingreso exige fecha civil futura e importe exacto positivo, evidencia del mismo corte, saldo conciliado y detalle de compromisos coherente. No se identificó aquí un defecto nuevo demostrado que justifique alterar esas condiciones.

Se extrajeron los CORTE de los jobs HTTP 163833149530 (push) y 163833166172 (PR) del SHA fuente. Ambos completaron 32 casos, sin errores ni cancelaciones. Duración del diagnóstico: 103560.33189 y 112440.857009 ms. Duración TAP de navegador: 104161.245306 y 113121.488341 ms; margen respecto a 120000 ms: 15838.754694 y 6878.511659 ms. No mezclar duración de diagnóstico y TAP.

Los casos más largos en ambas muestras son ARCHIVO_DIARIO_MANUAL_CAPACIDAD (13773/14317 ms), CUENTA_POR_COBRAR_DECLARADA_VISIBLE_SIN_CAJA (12165/13177 ms) y CONTEXTO_RETIRO_DEUDA (11762/13647 ms). GET RESUMEN p95 279/291 ms y GET HOME p95 251/257 ms. Las sumas HTTP se solapan y no explican por sí solas la duración total. Las respuestas 4xx/5xx/cerradas del ensayo incluyen fallos sintéticos: no se atribuyen a producción ni a un defecto sin revisar cada escenario.

## Criterios y siguiente experimento

La evidencia JSON conserva SHA, IDs, tiempos, estados, grupos HTTP y cinco casos superiores. Criterio cumplido: análisis reproducible de dos ejecuciones del mismo código sin inventar causalidad. Criterio NO cumplido: causa raíz y remediación de variabilidad. No es un A/B controlado, prueba de capacidad ni garantía de cumplir siempre 120s.

Siguiente bloque: examinar primero ARCHIVO_DIARIO_MANUAL_CAPACIDAD y sus lecturas Home/Resumen con el instrumental existente, aislar CPU/esperas en ensayos sintéticos equivalentes y proponer un cambio sólo si la medición permite distinguir hipótesis. Conservar escenario, concurrencia 2, bcrypt, 48 identidades, límite de 120s y aserciones. Exigir casos normales/fallos y CI del SHA exacto a cualquier cambio funcional. No añadir otro instrumento nominal ni cachear saldos entre usuarios/cortes para obtener un verde.

## Límites operativos

Siguen pendientes #407: custodio independiente real y recibos verificables; roles/índices/validadores de producción y separación administrativa; copia independiente con retención/acceso y restauración aislada autorizada con RPO/RTO; aceptación operativa/dispositivos y compatibilidad global. No merge a feature, despliegue Render, cambios de main/Empresarial/Blushéa, datos reales ni facturación. Esta entrega sólo versiona evidencia y un experimento delimitado. El CI posterior se registra en el PR, sin heredar automáticamente el verde de la fuente.
