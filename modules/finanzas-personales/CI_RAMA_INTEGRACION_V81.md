# Cobertura CI de la rama de integración personal — r228

Corte: 10 de diciembre de2026 (Colombia). Lote de infraestructura de pruebas personal: agregar la rama de integración conocida al selector push de los dos workflows personales existentes, conservando los mismos jobs, permisos y gates. Publicar esta configuración no equivale a CI remoto aprobado.

## Estado e instrucciones revisados

HEAD real inicial #389:74ca61cca5bafa622b4564fe87eec65fe3380c53; árbol2f00500a9b51b5e318305723930a300a27778963 confirmado por GitHub y coincidente con índice local. PR abierto/no fusionado, rama integration/fp-hormiga-clasificacion-credito-v81 sobre feature/finanzas-personales en652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia nueva independiente. Actions REST del HEAD exacto sin filtro de evento:0 ejecuciones.

Revisados instrucciones del usuario, README raíz/módulo, matriz/r227, workflows personales y contratos CI existentes. Sin AGENTS.md en checkout. No se modifican main, código/CI Empresarial/Blushéa ni el workflow general de seguridad. GastoInteligentePersonal/fechas y bloque de explicación r227 ya verificados en antecedentes, sin repetirlos.

Plan: identificar controles y disparadores reales; intentar despacho por interfaz si autorizado/disponible; corregir cobertura de integración sin alterar pruebas; validar configuración y contratos; publicar con lease y observar runs del SHA exacto; conservar checkpoint aunque la ejecución externa continúe bloqueada.

## Hallazgos y límites del diagnóstico

- finanzas-personales-v81.yml (workflow387933482) y finanzas-personales-ci.yml (388695132) informan state:active por API individual. La colección /actions/workflows fue rechazada por el conector con INVALID_ARGUMENT; no significa que Actions esté deshabilitado.
- Ambos push solo incluían feature/finanzas-personales; los commits en integration/fp-hormiga-clasificacion-credito-v81 no coincidían con ese selector. Esta ausencia de cobertura sí está demostrada.
- El conector ofrece consulta y reintento de runs/jobs existentes, pero no iniciar workflow_dispatch nuevo. Reintentar otra revisión no validaría este SHA.
- La página pública del workflow se abrió por interfaz para intentar Run workflow. Mostraba Sign in y no una sesión autorizada/botón de ejecución. No se pidieron credenciales ni se inició login; no se pudo despachar manualmente.
- REST /pulls/389 devuelve mergeable:false/mergeable_state:dirty. Sin embargo, compare HEAD...base devuelve status:behind, ahead_by:0, behind_by:692, merge_base igual a base y cero archivos/commits del lado base. Esa observación muestra base ancestro del HEAD y no identifica conflictos concretos que resolver. No se hace rebase/merge/force para intentar corregir un indicador contradictorio.
- GitHub Docs explica que pull_request no ejecuta workflows si hay conflicto de merge, pero estos datos no permiten concluir que esa sea la causa única de ausencia de runs aquí. También hay otras condiciones de disparo/permisos/eventos que no se demostraron. Fuente oficial consultada: https://docs.github.com/en/actions/how-tos/troubleshoot-workflows .

Evidencia estructurada en evidencias/CI_DISPARADORES_R228.json. No contiene credenciales, tokens, cookies ni datos financieros.

## Cambio y criterios

| Criterio | Resultado |
| --- | --- |
| Rama exacta | Agrega únicamente integration/fp-hormiga-clasificacion-credito-v81 junto a feature/finanzas-personales en push de ambos workflows personales. No usa comodines de ramas, no agrega main ni otra rama/producto. |
| Mismos controles | Comparación YAML BaseLoader antes/después comprueba igualdad del documento completo al restaurar solo el selector branches anterior. Se conservan4 jobs de Seguridad/Pruebas y8 de Precision/Integridad, permisos contents:read, filtros paths, pull_request/workflow_dispatch, timeouts, instalación, auditorías, suites, Mongo/Redis/backup/gates y artifacts. |
| Sin eludir aprobación | No usa pull_request_target, no modifica condiciones de éxito o permite fallos nuevos; no desactiva comprobaciones ni presupone autorización final. No cambia configuración de facturación, runners, servicios o credenciales. |
| Aislamiento | Cambios de configuración exclusivamente en .github/workflows/finanzas-personales-ci.yml y finanzas-personales-v81.yml, pertenecientes al módulo personal. No se toca CI global/empresarial. No invoca Render. |
| Validación local | YAML válido, igualdad de jobs/condiciones documentada,21 contratos de CI aprobados y349 de ci:personal aprobadas/4 omitidas. Resultado remoto se verifica por SHA y se informa por separado. |

El lote amplía una cobertura de CI que faltaba; no garantiza que el mecanismo que publica commits genere eventos o que GitHub acepte/ejecute los jobs. La aceptación completa de este bloque requiere runs reales del SHA exacto y sus resultados; mientras no existan queda pendiente verificación remota.

## Pruebas y operación

- Comparación con PyYAML BaseLoader: única diferencia semántica son ramas push;12 jobs y permisos/pull_request/paths intactos.
- node --test test/gruk/ci-personal-aislado.test.js test/gruk/v81-ci-coverage-contract.test.js:21 aprobadas,0 omisiones/fallos/cancelaciones;150.892178ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;1754.599679ms.
- git diff --check aprobado. Local Node24.22.3. No se repite la suite funcional completa porque no cambia aplicación/pruebas/jobs; esa ejecución forma parte del workflow existente cuando se dispare.
- No se inventan tests de texto equivalentes a las dos líneas cambiadas. Se reutilizan contratos de cobertura/aislamiento/artefactos ya existentes y comparación estructural.
- No se abren puertos Mongo locales ni se repite el arranque denegado. Los jobs mantienen sus ensayos efímeros existentes, sin conceder acceso a una base real ni crear servicios pagados. No se modifican cuotas o presupuestos.

## Bloqueos de liberación

Aunque se generen runs, un resultado fallido se debe investigar; no reducir gates para obtener verde. Rerun solo corresponde al SHA validado, no a runs históricos de otra revisión. No integrar feature ni desplegar para intentar provocar CI.

Persisten #407, custodio/anclas/auditoría independientes reales, Mongo autorizado y navegador/dispositivos físicos según evidencias previas, backup durable/retención/acceso/llaves y restore-RPO/RTO reales, roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga y compatibilidad Node20/Render. Un CI futuro verde tampoco sustituiría esa evidencia independiente ni cerraría aceptación global. Sin garantías absolutas/certificaciones externas.

## Publicación y siguiente paso

Pendiente registrar SHA/árbol de código y observación de Actions después de publicar con expected_sha/force:false. El checkpoint documental hijo conservará el resultado real, sin autoidentificarse; su SHA se consulta en HEAD de #389 y el código en su padre.

Observar runs para source/checkpoint exactos. Si hay jobs, revisar errores y corregir sin cambiar otros productos o gates. Si siguen sin runs, conservar evidencia de cobertura publicada y requisito exacto de acceso/ejecución externa; avanzar en trabajo independiente y no afirmar CI verde. Retomar con HEAD/base/instrucciones/CI actuales, ensayos físicos y recuperación pendiente antes de aceptación, integración y despliegue.

Solo GitHub personal; sin merge feature/main, Render, datos reales ni costos/servicios nuevos. Tarea activa; continuidad sujeta a servicios/próximas ejecuciones.
