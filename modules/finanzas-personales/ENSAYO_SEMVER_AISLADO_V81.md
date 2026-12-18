# Ensayo semver aislado — Personal V81, r290

## Checkpoint vigente r290 — 17 de diciembre de 2026, Colombia

**GitHub publicado; liberación bloqueada.** Fuente `5ed2e71ff285bb6df609465db1fafe94105a7a60`, árbol `c2b99e6755f64169cf3ddbd2a6425225991ee347`, padre `7043073673f07cf4b98fddcbcd65c1c791524427`. PR389 sigue OPEN/unmerged hacia feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. Publicación con expected_sha/force=false y árboles locales/remotos iguales. No se tocó main/Empresarial/Blushéa ni package.json/package-lock.json compartidos.

Un bloque completo de **compatibilidad aislada Personal**, sin remediación del runtime original: generador candidato semver7.8.6 con integridad fijada, comprobaciones JWT sintéticas y perfil de matriz que verifica SHA256/blob y reconstruye en memoria la base histórica con solo tres campos distintos. Catálogo, bundles y artefactos anteriores intactos; no se restaura lock antiguo para ocultar diferencias. Baseline/copia/nesting/enlaces, auditorías incompletas/inconsistentes, versión/runtime y cambios ajenos se rechazan. Perfil actual separado de dependencias históricas; certificaBinario/autorizaDespliegue=false.

CI del SHA exacto: [V81 50206449932](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50206449932) **failure**, [Seguridad 50206449941](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50206449941) success; **11/12 jobs aprobados**. Único fallo: test-v81 ejecutó su suite/núcleo/contratos correctamente y el gate npm audit --omit=dev --audit-level=low rechazó una moderada semver7.7.4. No se cambió el gate. Producción1 moderada; desarrollo3 (semver/minimatch/nodemon), altas0/críticas0. Ceros del13-dic son históricos, superados por aviso15-dic. **CI del código no está verde.**

26 casos del ensayo y17 de matriz dirigidos43/43; suites locales fuente/candidato3560:3551 aprobadas/9 omitidas/0 fallos. CI fuente3560:3551/9/0 (76285.841316ms), candidato3560:3551/9/0 (126316.292996ms); núcleo85/85 y contratos61/61. JWT5/5, auditoría candidata producción0; ensayo amplio de remediación del runner también3551/9/0 (126719.466984ms), producción0 allí. Son copias de ensayo: el lockfile original conserva la alerta. Artefacto17186786469/168483bytes, ZIP SHA256 cd3e3619c68538d0dad62cae704855574b6ecabfcff1b5dbbfdd9b6e3fd9375d, descargado/cotejado; lock candidato ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5. Vence2026-12-25T02:07:25Z; no es custodia independiente.

Regresión CI: Mongo autorizado117/117 (81562.195989ms), backend33/33 (92056.139399ms), FIN91614.795845ms ante120000 intacto,32 terminados/max2/0 pendientes-error-cancelados/sin aborto ni emisión fallida. Chromium18/18 (97114.533216ms),390/768/1440, sin cambio de interfaz; no dispositivos físicos ni Safari/manual. ci:personal349 aprobadas/4 omitidas/0 fallos. Los omitidos no cuentan como aprobados. No atribuir mejoras de tiempos ni capacidad garantizada a este lote.

#407 continúa OPEN/cuatro comentarios sin nueva evidencia independiente; --enforce exit1. Custodio/anclas reales, roles/índices/validadores productivos y separación admin/app, backups completos independientes con retención/acceso/llaves y restauración aislada/RPO/RTO reales, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final siguen pendientes. Este ensayo no acredita protección absoluta ni recuperación de producción.

**Siguiente paso recuperable:** comprobar HEAD/PR389/#407/CI; resolver remediación real de semver sin modificar productos excluidos y exigir CI verde del SHA exacto antes de liberar. Continuar escritor de archivado V2 recuperable ante cuota/recarga (aún bloqueado) y obtener evidencia real de #407. Gasto inteligente ya exige conciliación explícita e ingreso futuro válido con importe positivo; se revisó sin repetir cambios. Plan/criterios/resultados/límites en [informe](ENSAYO_SEMVER_AISLADO_V81.md) y [evidencia r290](evidencias/ENSAYO_SEMVER_AISLADO_R290.json). Sin datos reales, migraciones/borrados/restauraciones productivas, instalaciones locales Mongo/Chromium, merge, Render ni costos nuevos. Publicado en GitHub no equivale a desplegado/verificado en Render. Tarea activa, sujeta a límites de ejecución/conexión.

## Criterios del bloque y evidencia

| Criterio | Resultado verificado | Límite |
| --- | --- | --- |
| Copia aislada, fuente literal, solo tres campos semver | Preparador rechaza destino propio, discrepancia/enlaces/nesting/baseline; npm ci --ignore-scripts verifica integridad | No actualiza runtime original |
| Compatibilidad histórica sin reescritura | Perfil candidato exige hash/blob, reconstruye base en memoria y compara catálogo literal;42 cruces históricos por suite | No certifica binario/servidor completo |
| Casos normales y fallos |26 casos del ensayo;17 matriz, JWT5 comprobaciones, suite3560 con3551 aprobadas/9 omitidas/0 fallos | No prueba todas las entradas de autenticación ni explotación ReDoS |
| Auditorías antes/después sin éxito ante error | JSON validado, resumen coincide; original1 moderada, candidato0 | Npm audit conoce avisos publicados, no toda vulnerabilidad |
| Integración/evidencia reproducible | Candidato SHA5ed2e71, CI y artefacto descargado con hashes/JSON/TAP en evidencia r290 | Artefacto7 días no equivale a custodia independiente |
| Gates de liberación intactos | SourceCI11/12; test-v81 falla por moderada; --enforce1/#407 abierto | No aprobado para merge/Render |

## Hallazgo e interpretación

[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6), publicado15-dic-2026, describe denegación de servicio al interpretar rangos no confiables en semver;7.8.6 corrige rama7. Semver7.7.4 figura transitivamente vía jsonwebtoken9.0.3, también nodemon/simple-update-notifier en desarrollo. No se ha demostrado una entrada explotable en Personal; esto no elimina la alerta.

El primer ensayo del SHA7043073 conservó9 fallos Lock no verificado y CI10/12. Esa evidencia motivó el nuevo perfil: catálogo histórico y lock actual deben informarse por separado, con pruebas explícitas de diferencias y runtime. No se excluyeron pruebas ni se restauró un lock antiguo sobre el candidato; tampoco se amplió el rango permitido a versiones arbitrarias. Solo se reconoce el candidato de hash exacto y las tres diferencias verificadas. Toda futura actualización exige evidencia nueva.

## Operación y reproducción

El job existente evaluar-remediacion-restante-v81 exporta el SHA exacto a RUNNER_TEMP, prepara allí el candidato, ejecuta npm ci --ignore-scripts, auditorías/JWT/suite Personal y sube artefactos7 días. No agrega servicios ni cambia timeouts. npm audit fix del ensayo histórico más amplio opera únicamente en runner efímero; su éxito no se traslada al árbol fuente. Los archivos originales package.json y package-lock.json conservan SHA256976ae5f33128f3dc44d13582fa03f3c8f53b3dfe289fcb40c67675c80b3ddb7b yde477b3bbfb2c41e80bf9c455c968396187c01139fbea9fe9adcb5655f5386e5.

Criterios de liberación globales, permisos e información real no se sustituyen por este bloque. Remediación del producto y CI verde siguen pendientes junto con #407. No hay certificación externa, superioridad absoluta, pérdida imposible ni recuperación garantizada.
