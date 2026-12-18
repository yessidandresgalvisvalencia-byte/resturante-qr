# Ensayo aislado semver — Personal V81, r290

## Actualización r290 — perfil candidato separado, en verificación

Se conservó el rechazo inicial (nueve fallos por `Lock no verificado`) como evidencia. Ahora la matriz Personal distingue BASE_HISTORICA_LITERAL de CANDIDATO_PERSONAL_SEMVER_786; no modifica catálogo/bundles/artefactos históricos. El candidato exige SHA256 `ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5` y blob `6452733ea98a9eca283886ae4ae32986dcaf0199`, reconstruye **en memoria** la base y exige su SHA256/blob históricos y exactamente tres diferencias semver. Además comprueba runtime7.8.6; otro cambio/versión/espaciado/catálogo/runtime se rechaza. El informe separa perfil actual de dependencias históricas y conserva certificaBinario/autorizaDespliegue=false. No se instala ni restaura un lockfile antiguo sobre el candidato para hacer pasar las pruebas.

43 casos dirigidos aprobados (26 del ensayo,17 matriz); suite fuente y candidato3560 casos:3551 aprobados/9 omitidos/0 fallos (73276.486684ms y72849.641889ms). Nueva CI pendiente al preparar la actualización. Sigue una moderada en el árbol fuente: el gate de producción **permanece rojo** hasta remediar realmente esa dependencia dentro del alcance compatible. Perfil de compatibilidad no implica remediación del producto, custodia independiente ni preparación de producción. No se modifica package.json/package-lock.json compartidos ni gates.


**Resultado local confirmado; bloque NO aprobado:** candidato npm ci instalado, JWT5/5 y auditoría producción0; suite ampliada3551 casos:3533 aprobados/9 fallos/9 omitidos. Los nueve fallos son `matrizBackendArtefactosV81.test.js`: `Lock no verificado` por SHA/blob del lockfile distinto al catálogo histórico. No se restauró un lockfile antiguo para ocultarlo, no se cambió catálogo ni se excluyeron pruebas. El árbol fuente conserva semver7.7.4; el gate npm audit --audit-level=low debe fallar mientras permanezca la moderada. CI rojo se reportará como tal; no hay preparación para producción. Resolver requiere diseñar evidencia de compatibilidad nueva sin reescribir el catálogo histórico y una remediación del árbol compartido compatible con el alcance autorizado.


Fecha17-dic-2026, Colombia. Entrada ce63cc5f62c232d5f121f261012b074e61d91f34 / árbol ef1b6ed1af08e1c1077d8c81ef3ab9bff09a55b0. PR389 abierto/no fusionado hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierta, sin nueva evidencia independiente.

## Problema y alcance

La auditoría del checkpoint r289 CI50204048049 encontró una moderada en producción y tres en desarrollo. Semver7.7.4 llega vía jsonwebtoken9.0.3 y nodemon/simple-update-notifier. [Aviso oficial GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6), publicado15-dic: denegación de servicio al interpretar rangos no confiables;7.8.6 corrige la rama7. No se ha demostrado entrada explotable en Personal. Auditar dependencias no prueba explotación ni su ausencia.

El lockfile es compartido. Este lote modifica solo soporte/pruebas/documentación y workflow de Personal; propone un candidato fuera del repositorio sin cambiar runtime, manifiesto ni lockfile de origen. No cierra la alerta del producto. Los parches históricos más amplios se siguen ensayando aparte en el runner.

## Plan y criterios de aceptación del bloque

1. Preparar una copia literal del SHA en RUNNER_TEMP. Baseline7.7.4 y una sola entrada semver; fijar7.8.6/resolved/integrity de npm. Probar igualdad de todo lo demás y conservación del origen. Rechazar origen como destino, copia discrepante, enlaces, baseline/nesting inesperado.
2. npm ci --ignore-scripts en la copia verifica integridad. Pruebas JWT con datos exclusivamente sintéticos: firma válida, manipulación, clave/emisor incorrectos y token vencido. Suite completa del módulo Personal usando node_modules del candidato.
3. Guardar auditorías JSON antes/después, validar forma/resumen y rechazar alerta semver persistente. No convertir error de red o JSON incompleto en ausencia de alertas. Contabilizar avisos ajenos aunque permanezcan.
4. Publicar candidato, hashes/integridad, TAP y auditorías en artefacto de siete días. CI verde del SHA exacto y checkpoint de resultados. Un artefacto temporal no equivale a custodia independiente ni retención de backups productivos.

## Validación y estado

17 pruebas nuevas locales aprobadas inicialmente (224.547719ms), sin fallos/omisiones; resultados de integración y CI pendientes al preparar el código. npm audit local confirmó el hallazgo, sin npm audit fix sobre el origen. --enforce sigue exit1. Evidencia estructurada: [r290](evidencias/ENSAYO_SEMVER_AISLADO_R290.json).

## Límites y siguiente paso

Parche aislado no remedia el árbol compartido ni certifica JWT/autenticación completa, Enterprise, rendimiento, ReDoS, capacidad de un millón o seguridad absoluta. No ejecutar payloads costosos en producción. Quedan moderadas de desarrollo y falta aplicar/validar una remediación compatible dentro del alcance autorizado; no se cambia el lockfile compartido en este lote.

Retomar con comprobación fresca de HEAD/PR389/#407/CI; revisar evidencia candidato y alcance de la futura remediación. Continuar escritor V2 recuperable ante cuota/recarga. Custodio/anclas independientes, roles/índices productivos, backups completos independientes con retención/acceso/claves y restauración aislada/RPO/RTO reales, migración, carga, dispositivos/manual/Safari e informe final siguen pendientes. Sin merge ni Render ni operaciones sobre datos reales. Tarea activa; no promesa de ejecución ininterrumpida.
