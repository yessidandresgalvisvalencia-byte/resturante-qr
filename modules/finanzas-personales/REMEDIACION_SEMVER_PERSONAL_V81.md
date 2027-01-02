# Remediación semver — rama Personal V81, r291

## Checkpoint vigente r291 — 17 de diciembre de 2026, Colombia

**Remediación aplicada en GitHub a la rama Personal; sin merge ni despliegue en Render.** Fuente `549a43d0da01409f81a02c8dd644c3ab579ea6f1`, árbol `f7dab2cda8e713c92db2221386c2882854e08cfc`, padre `f92f13b16a86f06dac9c58b98373d866b906146e`. PR389 OPEN/unmerged hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e; publicación expected_sha/force=false y árboles cotejados.

Un bloque completo: parche **semver7.8.6** en package-lock.json de la rama de integración personal, con solo version/resolved/integrity de ese paquete. SHA256 final ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5, idéntico al candidato aprobado r290; manifiesto/otros paquetes intactos. Es metadata del build Personal en esta rama; no cambia main ni código/despliegue Empresarial/Blushéa. r290 conservó el lock durante el ensayo; la evidencia obtenida permitió aplicar el parche para corregir CI, como pidió el usuario. No se afirma homologación de otros productos.

El ensayo conserva origen y acepta7.7.4 o7.8.6 completos, sin degradar; sobre origen ya parcheado declara cero paquetes cambiados y hashes iguales. Parciales/otra versión/URL/integridad/nesting/enlaces se rechazan. Catálogos/bundles/artefactos históricos y perfil r290 intactos. Siete casos nuevos:33 del ensayo más17 de matriz,50/50 dirigidos; JWT5/5 sintéticos. npm ci --ignore-scripts, árbol jsonwebtoken9.0.3→semver7.8.6 y gate audit --omit=dev --audit-level=low aprobados.

**CI del SHA exacto verde12/12**, intento1: [V81 50208806010](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50208806010) y [Seguridad 50208806126](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50208806126), ambos success. test-v81 que fallaba en r290 ahora success, sin cambiar gates/timeouts. Auditoría de producción0 alertas conocidas; desarrollo2 moderadas minimatch/nodemon, altas0/críticas0, pendientes sin downgrade forzado. JSON CI descargados/cotejados: producción17186483076/SHA256e3aff2af2f2ebe3bbb880fb3cfca6fcb138cff998b789a09917e1c86651fb9c2; desarrollo17186827852/SHA2562be2950863927ab6cde8da323606ace560f9cb1034047f1d2eeac685f9f47d40. Esto no prueba ausencia de vulnerabilidades desconocidas ni remediación del servicio ya desplegado.

Suite local3567:3558 aprobadas/9 omitidas/0 fallos (63374.822371ms). CI módulo3558/9/0 (68852.600884ms), núcleo85/85, contratos61/61 y ci:personal349 aprobadas/4 omitidas/0 fallos (2125.003288ms). Ensayo idempotente en CI3558/9/0 (89094.737741ms), origen7.8.6/yaParcheado=true/paquetesCambiados=[] y ambos audit0; lock/manifest origen conservados. Artefacto17187657399,167878bytes,ZIP SHA2563f0b80a5032be5b417eb37635ae92149aa43f2a95659cf9c0b4b2030b82d2060; vence2026-12-25T02:23:55Z. Retención de CI7 días no es custodia independiente ni backup productivo. Remediación amplia del runner también3558/9/0 y audit0 (89086.729423ms), no agrega cambios al árbol publicado.

Mongo autorizado117/117 (108411.225667ms), backend33/33 (117051.279488ms),70 eventos/32 terminados/max2/0 pendientes-error-cancelados/sin aborto ni emisión fallida; FIN116369.733358ms ante120000 intacto. Margen≈3.63s en esta muestra: observar sin ampliar gate ni atribuir causalidad al parche; no acredita estabilidad/SLO/capacidad garantizados. Chromium18/18 (84377.88568ms),390/768/1440; artefacto17186393661/8592184bytes. No cambio de interfaz; no dispositivos físicos/Safari/manual ni entorno productivo. Omisiones no cuentan como aprobaciones.

#407 sigue issue OPEN/cuatro comentarios sin evidencia nueva; --enforce exit1. Faltan custodio/anclas independientes reales, roles/índices/validadores productivos y separación admin/app, backup completo independiente-retención-acceso-llaves-restauración aislada-RPO/RTO reales, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final. CI verde no completa estos criterios ni permite liberar. No hay certificación externa, recuperación garantizada ni pérdida imposible.

**Límite operativo comprobado17-dic:** la lectura get_selected_workspace de Render respondió no workspace selected. No se eligió uno por inferencia, no se consultaron otros productos ni se inició despliegue/configuración/reinicio. Para verificar servicio/rama/commit live/configuración por este conector falta un workspace confirmado. Estado actual de Render no revalidado; este lote solo acredita GitHub/CI y no afirma producción remediada. Este bloqueo de lectura no impide seguir bloques de código personal.

**Siguiente paso recuperable:** verificar HEAD/PR389/#407/CI y continuar escritor V2 ante cuota/recarga. Su guardia sigue bloqueada: diseñar fases durables ligadas al mismo archivo/plan, conservar originales antes de rotar y renovar guardia C1 desde controlador con cotejos propios, sin usar acuse persistido como autorización. Validar cada fallo de cuota/operación ignorada/cambio de sesión, reintento/concurrencia y cero efectos financieros; [plan preciso](REMEDIACION_SEMVER_PERSONAL_V81.md), [evidencia/SHA](evidencias/REMEDIACION_SEMVER_R291.json). Gasto inteligente/fechas estrictas ya cubiertos, revisados sin repetir cambios. Mantener las2 moderadas de desarrollo y margen del ensayo como pendientes. Sin datos reales, migraciones/borrados/restauración productiva, instalaciones locales Mongo/Chromium, servicios/costos nuevos ni cambios de gates. Tarea activa, sujeta a límites de ejecución/conexión.

## Criterios del bloque

| Criterio | Evidencia | Estado |
| --- | --- | --- |
| Parche mínimo y procedencia | npm7.8.6/SRI confirmados17-dic; un paquete/tres campos, hash idéntico al candidato r290 | Aprobado en rama Personal |
| Instalación reproducible y auth compatible | npm ci --ignore-scripts, JWT5 comprobaciones sintéticas, versión7.8.6 | Aprobado en ensayos |
| Repetición segura y fallos |33 casos del ensayo,17 de matriz; ya parcheado conserva bytes/hashes y declara cero cambios; parciales/versiones/nesting/enlaces rechazados |50/50 dirigidos |
| Historia y gates conservados | Catálogo/bundles/perfil r290 sin cambios; gate audit low y --enforce intactos | Aprobado en alcance del bloque |
| Integración y auditoría del SHA | CI12/12; auditorías JSON descargadas, módulo/Mongo/backend/Chromium y artefacto cotejados | Aprobado para GitHub |
| Liberación productiva global | #407/--enforce1; custodia, backup/restauración, roles, migración, carga y dispositivos reales pendientes | Bloqueada; sin merge/Render |

## Hallazgo y alcance de la corrección

[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) describe denegación de servicio al interpretar rangos no confiables;7.8.6 corrige la rama7. La dependencia instalada en el SHA de integración personal ahora corresponde a esa versión/SRI. No se ha demostrado una entrada explotable en Personal ni se certifica toda autenticación. No se ejecutaron payloads costosos en producción. Persisten dos moderadas de desarrollo: no se fuerza downgrade de nodemon ni se ocultan avisos.

El archivo raíz participa en el build Personal de esta rama. El usuario pidió corregir CI; el parche mínimo ya había pasado el ensayo r290. Aplicarlo a la rama de integración personal no actualiza main, la base feature/finanzas-personales ni los servicios desplegados. No se modifica código específico Empresarial/Blushéa ni se homologa su producción. Los originales de catálogo/históricos siguen literales; el perfil reconstruye la base antigua solo en memoria.

La evidencia completa de auditorías, hashes, runs/jobs, métricas y siguiente paso está en [REMEDIACION_SEMVER_R291.json](evidencias/REMEDIACION_SEMVER_R291.json). Los artefactos expiran y no sustituyen custodia independiente. Backend quedó cerca de su cota en esta muestra; no se elevó el gate ni se repitió para buscar tiempos favorables.

## Retoma de recuperación V2 después de este lote

El escritor sigue bloqueado en guardiaArchivoRecuperado de public/finanzas-personales-cierre-base-portable-v81.js. No basta aceptar versionV2 allí: el guardia retenido de activación vigila índice, marca, acuses y conservación, por lo que una rotación legítima invalidaría la sesión durante sus propias escrituras. No retirar ese bloqueo sin implementar el protocolo completo.

Próximo bloque: separar preparación de transición y fases durables. Exigir estado instalado/cotejos propios de la sesión, propietario/plan/confirmación; conservar revisión completa antes de marca de fase y verificar que originales/sobres sigan literales. Cada fase debe aceptar únicamente su estado anterior o posterior exacto, manteniendo bloqueo financiero mientras esté pendiente. Reanudar solo el mismo archivo/plan con confirmación y evidencias propias renovadas tras recarga; nunca usar acuse guardado como autorización de sesión. Tras terminar, reconstruir conservación C1 y renovar guardia por el controlador; no reutilizar una función que capturó el estado anterior ni activar por banderas.

Validar fallos de cuota/escritura ignorada antes y después de copia, marca, decisión, índice, catálogo y acuse; reintentos/concurrencia, cambio de sesión, fuentes ausentes/alteradas, otro propietario y recarga. Cero POST financieros, originales/BSON/recibos intactos y ningún doble efecto de caja. Integrar UI explicando pendiente/reanudación, HTTP/JWT/Mongo sintético y Chromium390/768/1440. No contar como implementado por este plan.
