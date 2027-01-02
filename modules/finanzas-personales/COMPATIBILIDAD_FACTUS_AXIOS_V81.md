# Compatibilidad aislada de consumidores Axios — r352

26-dic-2026 Colombia. Entrada b211bb5be00358ea9bae3ab5462b40885316cfa8, árbol55a958472d292a985ba95bfb5a8a5425062f0d6e. PR389/#407 abiertos, base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, CI51937782514 y cuatro comentarios históricos de #407 revisados, sin nueva evidencia independiente; no AGENTS.md físico. Axios compartido sigue bloqueando auditoría.

## Bloque y aceptación

Validar dos consumidores compartidos sin modificarlos: lectura/ejecución de core/facturacion/providers/factus.provider.js y services/factusService.js en contexto VM con entorno completamente sintético. Inyección de Axios real con proxy:false; URLs exclusivamente servidor local127.0.0.1 puerto efímero. Sin importar aplicación, DB, credenciales reales, DIAN/Factus externo ni persistir factura. Interfaz base se sustituye por clase vacía: no certifica herencia real ni funcionamiento completo del proveedor.

Aceptación: POST JSON de token y factura, bearer sintético, rutasv2/v1 y mapeo de respuesta preservados; rechazo HTTP503, token ausente, modo deshabilitado sin red y fuentes sin mutación. Cuatro pruebas aprobadas,0 fallos/omisiones,619.35635ms con Axios instalado original. La suite completa existente ejecutará también esos tests en candidato aislado1.23.0; confirmar por SHA antes de afirmar compatibilidad candidata.

Límites: no valida servicio remoto, datos fiscales, normatividad, autenticación real ni aceptación DIAN. No ejerce rutas Wompi API.js/onboarding.js; siguen pendientes. No autoriza cambiar dependencias compartidas ni declara auditado Empresarial. Los consumidores originales, manifiesto y lock quedan intactos; sólo se añade prueba al área personal y documentación. Se prueba contrato HTTP para evaluar riesgo de actualización requerida por Personal.

## Publicación y siguiente paso

Parent/expected_sha y force:false, árbol remoto igual a preparado; identidad propia en Git/PR. CI fuente pendiente al preparar commit; registrar original/candidato y fallos reales sin relajar gates. Mantener observabilidad M009; no afirmar causa resuelta por últimos éxitos.

Siguiente: compatibilidad Wompi sin cobros/servicio externo, alcance coordinado antes de aplicar manifiesto/lock juntos y resolver conflictos de base. #407 custodio real/roles/índices/copias independientes-retención-restauración/RPO-RTO/dispositivos pendientes. Sin main/Empresarial/Blushéa modificados, datos reales, migraciones, costos, merge ni Render. Tarea activa sujeta a límites.

## Cierre por SHA

Fuentee1c0949887868210a61b25afc413527bfa530b88, árbol060e6578cd9eec7396957ade1b2ffcaa7b1dff0d. [V81 51943330778](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51943330778):7/8. Original y candidato pasan las cuatro pruebas Factus y suite4701 aprobadas/9 omitidas/0 fallos; core85/85, contratos61/61 en instalación original. Candidato job160598654064 aprobado (suite/Mongo/backend/preflight); browser y original autorizado aprobados. [Seguridad51943330788](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51943330788) fallida por Axios real. Global10/12, no verde; sin relajar controles ni reintentos.

Lecturas de consumidores originales identificadas por blobs Git fc0b6af87a458cfa6d5ab2f3426f9cbed268165e (provider) y14afe84aa8377b2b9db230f0064949beb39b147c (servicio). Archivos intactos. Resultado acotado: compatibilidad HTTP local de ambos consumidores con original/candidato, no certificación de facturación ni Empresarial. Wompi, alcance compartido, conflictos de base y evidencia de #407 siguen pendientes. Checkpoint documental hijo con identidad propia en Git/PR y CI propio posterior. Sin merge/Render.
