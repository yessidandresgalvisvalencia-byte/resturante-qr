# Actualización Axios aplicada en integración personal — r354

26-dic-2026 Colombia. Entrada061ebfe0cfc88c2006a8fe4279bb82e393feb88f, árbolce4b490f4f7f3fbfcdf49f43c5d58a25352cda22. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones/pendientes/CI51950185470 revisados, sin AGENTS.md físico.

## Decisión de alcance y plan

Corrección necesaria para auditoría de Personal: aplicar conjuntamente package.json/package-lock.json del parche literal r341, Axios1.20.0→1.23.0 y retiro de proxy-from-env sin otros cambios. Dependencia raíz compartida, efecto limitado a la rama de integración personal; no se modifica código, rama o despliegue de Empresarial/Blushéa/main. Autorización autónoma para corregir CI personal y evidencias r352/r353 de cuatro consumidores sustentan esta aplicación; no es autorización de desplegar Empresarial. Esto concreta el alcance antes pendiente, no elude el requisito de verificar consumidores.

Witness conserva dos contratos estrictos: fuente histórica exacta requiere delta package/lock; fuente ya parcheada exacta exige checkout limpio. Ambos exigen hash candidato literal, SHA del evento y versión1.23.0. Se distingue perfilFuente y hashesFuente de hashes históricos. Fuentes mixtas/alteradas siguen rechazadas; certificaciones/autorización false. Se mantienen goldens históricos y normalización del perfil exacto, sin reducir gates ni cambiar workflow.

## Aceptación y evidencia inicial

23/23 pruebas dirigidas,0 fallos/omisiones,985.512062ms (witness9, perfiles/backend y contratos Factus/Wompi). Nuevo test aplicado PRE/POST en fixture Git y rechazo de fuente extra alterada. npm ci --ignore-scripts instalado; auditoría producción cero vulnerabilidades, JSON original en evidencias/AUDITORIA_AXIOS_APLICADO_R354.json. Manifest sha2562b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743 y lock42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff. Suite local/CI fuente pendientes; sólo CI por SHA confirma cierre.

Criterios: auditoría real verde, suite completa/perfiles, PRE/POST limpio y ensayos originales/candidatos; preservar fallos y no aumentar180000ms. No afirmar ausencia absoluta de vulnerabilidades ni estabilidad resuelta. No más cambios de dependencias fuera del delta aprobado por evidencias.

## Checkpoint y siguiente paso

Parent/expected_sha y force:false; árbol remoto igual al preparado. Identidad propia en Git/PR. Publicar sólo integración, sin merge/Render/datos reales/migraciones/costos. Base conflictiva y #407 custodio independiente real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. M009 conserva observabilidad y causa no determinada. Siguiente: confirmar CI SHA publicado y resolver cualquier regresión de actualización; luego reconciliar base conservando cambios y completar evidencias operativas sin inventarlas. Tarea activa sujeta a límites.

## Cierre CI real por SHA

Fuente2cd38f8a746dc6755683b073ae9bcb75072e304f, árbol0337374be86ade31115000b0c3d63527e98e56f6. [V81 51956136311](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51956136311):8/8 aprobados. [Seguridad51956136310](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51956136310):4/4 aprobados. CI12/12 para código publicado, sin reintentos ni gates retirados. Suite4705 aprobadas/9 omitidas/0 fallos; core85/85, contratos61/61; auditoría producción found0 vulnerabilities. Original y candidato autorizados/browser aprobados; candidato Mongo117/117, backend33/33 y preflight15/15.

PRE/POST candidato declaran PARCHE_APLICADO_CHECKOUT_LIMPIO, rutas modificadas vacías y SHA fuente exacto. Se elimina bloqueo Axios de esta instalación; no equivale a certificación de ausencia absoluta de vulnerabilidades. La auditoría puede cambiar con nuevos avisos.

Límite local: se ejecutó por error npm test genérico (test/gruk/*.test.js), fallido por TEST_MONGO_URI requerido en suites sin fixture; no se considera aprobación ni se oculta. La validación completa pertinente es CI Personal anterior. No se conectó producción ni se modificaron pruebas excluidas para pasarlo.

Siguiente prioridad: reconciliar tres conflictos de base conservando cambios, después evidencias independientes reales de #407/operación/dispositivos. Causa de timeouts M009 permanece no determinada; últimos ensayos aprobados no borran historia. Checkpoint documental hijo identificado en Git/PR; verificar su CI propio. Sin merge a feature ni Render.
