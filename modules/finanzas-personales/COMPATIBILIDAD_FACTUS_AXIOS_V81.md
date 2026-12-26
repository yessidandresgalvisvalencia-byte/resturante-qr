# Compatibilidad aislada de consumidores Axios — r352

26-dic-2026 Colombia. Entrada b211bb5be00358ea9bae3ab5462b40885316cfa8, árbol55a958472d292a985ba95bfb5a8a5425062f0d6e. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, CI51937782514 y cuatro comentarios históricos de #407 revisados, sin nueva evidencia independiente; no AGENTS.md físico. Axios compartido sigue bloqueando auditoría.

## Bloque y aceptación

Validar dos consumidores compartidos sin modificarlos: lectura/ejecución de core/facturacion/providers/factus.provider.js y services/factusService.js en contexto VM con entorno completamente sintético. Inyección de Axios real con proxy:false; URLs exclusivamente servidor local127.0.0.1 puerto efímero. Sin importar aplicación, DB, credenciales reales, DIAN/Factus externo ni persistir factura. Interfaz base se sustituye por clase vacía: no certifica herencia real ni funcionamiento completo del proveedor.

Aceptación: POST JSON de token y factura, bearer sintético, rutasv2/v1 y mapeo de respuesta preservados; rechazo HTTP503, token ausente, modo deshabilitado sin red y fuentes sin mutación. Cuatro pruebas aprobadas,0 fallos/omisiones,619.35635ms con Axios instalado original. La suite completa existente ejecutará también esos tests en candidato aislado1.23.0; confirmar por SHA antes de afirmar compatibilidad candidata.

Límites: no valida servicio remoto, datos fiscales, normatividad, autenticación real ni aceptación DIAN. No ejerce rutas Wompi API.js/onboarding.js; siguen pendientes. No autoriza cambiar dependencias compartidas ni declara auditado Empresarial. Los consumidores originales, manifiesto y lock quedan intactos; sólo se añade prueba al área personal y documentación. Se prueba contrato HTTP para evaluar riesgo de actualización requerida por Personal.

## Publicación y siguiente paso

Parent/expected_sha y force:false, árbol remoto igual a preparado; identidad propia en Git/PR. CI fuente pendiente al preparar commit; registrar original/candidato y fallos reales sin relajar gates. Mantener observabilidad M009; no afirmar causa resuelta por últimos éxitos.

Siguiente: compatibilidad Wompi sin cobros/servicio externo, alcance coordinado antes de aplicar manifiesto/lock juntos y resolver conflictos de base. #407 custodio real/roles/índices/copias independientes-retención-restauración/RPO-RTO/dispositivos pendientes. Sin main/Empresarial/Blushéa modificados, datos reales, migraciones, costos, merge ni Render. Tarea activa sujeta a límites.
