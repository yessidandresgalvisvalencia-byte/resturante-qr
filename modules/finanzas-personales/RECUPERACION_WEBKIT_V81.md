# Recuperación Personal en WebKit — r338

21 de diciembre de 2026, Colombia. Entrada `2265cee8ba0522c5a65ff7feac450da120c3a81d`, árbol `a4975c917ed86545bd3fba93274f6e0ff0293fc9`. PR389 abierto/sin integrar; #407 issue abierto sin evidencia externa nueva. Base real git/ref `1bc33d8518ef7f3d319f98126cbc87540a47fba4`; SHA histórico en metadatos PR `652126a03f19fbec3c529cad1e84bff11cd3699e`. Tres conflictos y alcance compartido documentados en [integración](INTEGRACION_BASE_REAL_V81.md). No se hace merge artificial para ocultarlos.

## Plan y aceptación del bloque

Un bloque de verificación de compatibilidad, cero funciones financieras nuevas. La misma recuperación de cuotas debe aprobar en Chromium y WebKit: respuesta perdida conserva solicitud; doble clic produce un POST; recarga recupera recibo o cierre con la misma clave; recibo ajeno conserva pendiente; cambio de propietario no expone datos; sin solicitudes externas ni errores de página. Cuatro escenarios a 390/768/1440px: aplicada, ANULACION_SUPERADA, CALENDARIO_NO_VIGENTE y recibo ajeno. Capturas PNG sintéticas con huellas y versión del motor en logs. Un fallo en cualquier caso impide el marcador final y falla CI.

Se extrae sin cambiar su cuerpo el escenario común. Resto de Chromium reconstruido byte a byte con la lista original; no se eliminan sus otras suites (18 TAP previstos). WebKit usa su motor explícito sin fallback, cuatro hijos más padre (5 TAP previstos), cierra el navegador antes de declarar éxito. Se agrega una unidad de contrato CI; los ensayos de backend/Mongo/nativos existentes permanecen obligatorios.

## Integración y conservación

Sólo nueve líneas nuevas del workflow: instalar WebKit y ejecutar el nuevo ensayo en el mismo job de navegador, también si el paso previo falló, con carpeta de capturas separada. Al retirarlas se reconstruye el workflow previo byte a byte. Permanecen ocho jobs V81, cuatro seguridad, browser10min/Mongo8min, backend120000ms/concurrencia2/48 registros y bcrypt12. Sin cambios de dependencias compartidas, producto, selector HTML, datos reales, main, Empresarial o Blushéa. No se aumenta plan ni contrata servicio. La extracción común no importa Playwright ni registra tests por sí misma.

Workflow nuevo SHA256 `6bae948522560b53d98f0580f6a61b3300a745b21e2f8fb4197ecc80e8938009`; cuerpo común preservado `a05b84a8af9cbc70ebee7d05a8658c53d566a9f403cfd9838f2675c2765105a6`. Fuente Chromium anterior `6f950f07dbb60fb3bee0271c7fb269257ad69469123d51a68301fd2c3b7a9bbd`. Contrato asegura pasos obligatorios sin continue-on-error. Ver [evidencia](evidencias/WEBKIT_R338.json).

## Resultados y límites iniciales

Dirigidas26/26 (442.798381ms); ci:personal349 aprobadas/4 omitidas (9518.460493ms); módulo4672 totales/4663 aprobadas/9 omitidas/0 fallos (323062.529052ms). Sintaxis y diff correctos. --enforce exit1: permisos MongoDB, anclajes independientes y cobertura completa aún no acreditados. Navegadores locales no ejecutados por binarios ausentes; no se cuentan como aprobados. CI del SHA publicado pendiente, se documentará en checkpoint hijo.

[Documentación oficial Playwright](https://playwright.dev/docs/browsers): binarios vinculados a versión, instalación WebKit con dependencias. WebKit en Linux no acredita Safari de producción ni iPhone físico. Aquí la red se intercepta con fixtures sintéticos: no es integración de backend WebKit, ensayo de pérdida real de host, recuperación operativa, auditoría independiente ni prueba de carga de un millón de usuarios. RPO/RTO productivos no medidos. npm producción0 conocidas/desarrollo2 moderadas previas pendientes de revalidar CI. #407/custodio independiente/retención/roles/índices/migración/dispositivos físicos y aceptación final pendientes. No merge ni Render.

## Checkpoint y siguiente paso

Publicar sólo en integración con parent/expected_sha de entrada, force:false y árbol local/remoto idéntico; comprobar HEAD y base real justo antes. Ejecutar CI exacto sin omitir fallos: Chromium18 y WebKit5 deben terminar; conservar versiones, logs, huellas y resultados. Si falla WebKit, diagnosticar y corregir compatibilidad dentro de Personal sin debilitar aserciones ni límites. Cuando termine, anotar fuente/SHA/CI en este documento y JSON en checkpoint documental hijo, con CI propio. No desplegar hasta cerrar todos los criterios y evidencia externa real de #407. Tarea activa, sin promesa de ejecución ininterrumpida.

## Cierre verificable del lote

Fuente `ae6bc34ba6b318597b77c7df2371fddcc9700a26`, árbol `1c352fe3237aac557186e13a5b71b3a8259f2228`, padre de entrada2265cee. Árbol local/remoto idéntico; publicación con expected_sha/force:false, base real1bc33d8 comprobada. [V81 50765265425](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50765265425)8/8 y [Seguridad 50765265466](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50765265466)4/4, **success intento1** para la fuente exacta. Sin fallos ni reintentos en este lote. Módulo4663 aprobadas/9 omitidas (266663.725366ms), core85/contratos61 aprobados; producción0 vulnerabilidades conocidas y desarrollo2 moderadas pendientes.

Job navegador156654328538: Chromium18/18 (126942.769101ms) y WebKit5/5 (5832.367195ms), cero fallos/omisiones/cancelaciones. WebKit26.5, Playwright1.62.1; cuatro escenarios y cuatro PNG válidos, navegador cerrado antes del marcador final. Capturas y hashes exactos en JSON; artefacto17422446583 de13477093bytes, digest SHA256 `7a774afcc6a3f0b251db6371d04c23884eea013eef71a63b7aef23aff3a06ef6`, retención7d hasta2026-12-28T09:03:01Z. Ese artefacto temporal no es copia independiente ni retención de producción; las huellas/resultados quedan versionados.

Job autorizado156654328788: Mongo117/117 (144788.954248ms), backend33/33 (94376.283536ms), nativo15/15 (12537.393141ms), cero fallos/omisiones/cancelaciones. Backend sigue Chromium: no se atribuye a WebKit. Un bloque de verificación cerrado; cero funciones financieras nuevas. No se cambió el comportamiento de producto ni se aumentaron presupuestos. Un resultado exitoso no acredita estabilidad temporal ni SLO.

Checkpoint documental hijo: sólo README, este informe y JSON; SHA del propio checkpoint en Git/PR y CI propio comprobado después de publicar. Siguiente ejecución debe verificar refs/CI/instrucciones de nuevo. Seguir aceptación física y evidencia operativa real de custodio, roles/índices, copias independientes/retención/acceso/restauración/RPO-RTO y migración. La conciliación con base real sigue detenida por tres conflictos compartidos: no descartar upstream, alterar Empresarial/Blushéa ni fabricar un merge. #407 abierto, --enforce1 intacto; sin integración a feature ni Render, datos reales o servicios/costos nuevos.
