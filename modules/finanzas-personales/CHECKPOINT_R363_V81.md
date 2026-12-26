# Checkpoint recuperable r363 — Finanzas Personales V81

26-dic-2026, Colombia. Alcance exclusivo del módulo personal. PR389 continúa abierto hacia feature/finanzas-personales; #407 continúa abierto. No modificar main, Empresarial ni Blushéa.

## Estado y evidencia

Entrada remota verificada88502ca9772cb66cbd3f129ab03690c2bf5c861e. Tres bloques completos: selector de base con contrato y ensayo de navegador; reconciliación literal/merge base hacia integración; corrección del Gate general para SHA fuente y fixture canónico seguro de cobros. Fuente final `2b1daa9566837ad72a316912910615d547aaf18f`, árbol `37ddfa14894d27f0639c869a33b553525e3efd19`. Base real `1bc33d8518ef7f3d319f98126cbc87540a47fba4` incorporada como segundo padre del merge6f13b538b477d976a76d7aec42e21f6c1d27564f; behind0. Feature permanece intacta.

Los cinco workflows de la fuente están verdes,25 jobs/intento1. Módulo4773 aprobadas/9 omitidas/0 fallos, contratos70, core85; Gate819 aprobadas/3 omitidas/0 fallos y ledger Mongo adicional2/2. Mongo/HTTP/navegador/preflight y selector aprobados en original/candidato y push/PR, sin tratarlos como certificaciones independientes. Fallo previo del Gate en6f13 conservado y corregido mediante hijo nuevo, sin reintento ciego. [Informe trazable por SHA/run/job](evidencias/CI_RECONCILIACION_R363.json), [base](BASE_INTEGRADA_1BC_V81.md), [Gate](GATE_GENERAL_PERSONAL_V81.md), [selector](SELECTOR_BASE_APLICADO_V81.md).

Este archivo es checkpoint documental descendiente de la fuente; obtener su SHA de Git/PR389. Antes de continuar, confirmar CI del SHA exacto del checkpoint, incluidos checks de pull_request que ahora se activan tras reconciliar base. No bastan los checks de push o del padre. No usar git HEAD local antiguo como evidencia del remoto.

## Criterios de aceptación conservados

La CI verifica código/fixtures sintéticos, no acredita custodia independiente ni datos productivos. Mantener pendientes reales: custodio independiente y gate externo cuando corresponda; backups independientes con retención/acceso/claves separados; roles MongoDB efectivos sin UPDATE/DELETE del historial e índices; restauración en destino aislado nuevo con métricas RPO/RTO; históricos/migración, seguridad/aislamiento/idempotencia/concurrencia y aceptación de interfaz/dispositivos reales. No declarar garantía absoluta ni auditoría externa sin evidencia. No eliminar, sobrescribir, reparar o restaurar datos reales; preservar originales y eventos append-only. No desactivar gates.

Render: consulta contextual devolvió sin workspace seleccionado. Requisito exacto: workspaceId confirmado antes de inspeccionar recursos; no inferir ni seleccionar arbitrariamente. No se consultaron servicios/credenciales ni se solicitó despliegue. Estado productivo no verificado. No aumentar costos/contratar servicios. Sólo integrar hacia feature y publicar en servicio personal cuando todos los criterios estén acreditados y CI exacto verde.

## Próxima ejecución

1. Releer instrucciones y documentación vigente; consultar HEAD real de integración y feature, PR389, #407 y todos los workflows del SHA exacto. Revisar cambios concurrentes antes de publicar con expected_sha/force:false; no sobrescribir otro trabajo.
2. Revisar matriz operativa de liberación y buscar evidencia real pendiente en fuentes autorizadas. No repetir correcciones ya cerradas de gastoInteligentePersonal.service.js, selector, lock o arnés sólo por el antiguo punto de partida649ccda.
3. Obtener contexto Render confirmado y evidencia operativa independiente; mientras falte, avanzar sólo en bloques independientes verificables, sin eludir permisos ni declarar cumplimiento por mocks. Mantener checkpoint recuperable con resultados y límites.

No se desactiva ni pausa seguimiento. Continuidad sujeta a disponibilidad del servicio/entorno; no se promete ejecución ininterrumpida.


## Cierre posterior: timeout conservado y repetición diagnóstica acotada

Checkpoint inicial `fa445a25f1562078263a21df1e250156a54159be`, árbol317c4825184d48aabca3086c0ed6ca0b6c63ee93: cuatro documentos frente a2b1daa9, sin delta de código/dependencias/workflow, confirmado por GitHub compare. Gate52025510580 y Seguridad52025510581/52025505470 aprobaron en intento1. V8152025510672 falló inicialmente en job160859455076: backend Chromium/HTTP/Mongo alcanzó120000ms,30 casos aprobados/dos hijos cancelados y padre timeout (33 TAP/30pass/3cancelled/0fail, NO aprobación). Mongo117/117, transporte+selector8/8 y preflight15/15 aprobaron; las pruebas de permisos no fueron el fallo. Mi actualización pública inicial confundió job terminado con aprobado; fue corregida al leer la conclusión/log.

Se conserva el fallo y se compara telemetría, sin atribuir causa: backend del padre2b1daa9=89604.304841ms; checkpoint fallido120077.100414ms. Una solicitud de repetición fue rechazada por GitHub403 porque el workflow seguía activo; no inició ensayo. Después de terminar los demás jobs se autorizó UNA repetición diagnóstica sólo del fallido, mismo SHA/casos/autenticación/concurrencia/budgets, job160862683442. Aprobó: Mongo117, transporte/selector8, backend33 y preflight15,0 fallos/cancelaciones/omisiones; backend90455.119496ms. El run V81 queda success en intento2; los otros tres workflows success/intento1. No contar como aprobación inicial ni arreglo causal: estabilidad/causa siguen pendientes. Sin nuevos reintentos para buscar verde.

[Detalle preservado del timeout y repetición](evidencias/TIMEOUT_CHECKPOINT_R363.json). Este cierre documental es hijo de fa445a2; confirmar sus propios cuatro workflows/17 jobs, incluido PR V81, después de publicar. Su SHA se obtiene de Git/PR389, sin autorreferencia circular. No rebajar gates ni asumir listo para producción: #407/custodia/recuperación/roles/índices/dispositivos/contexto Render y estabilidad temporal permanecen pendientes. Siguiente: diagnóstico controlado de variabilidad y requisitos operativos independientes, sin repetir desarrollo ya cerrado ni confundir CI con Render. No merge hacia feature/main ni despliegue solicitado.
