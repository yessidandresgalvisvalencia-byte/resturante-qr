# Remediación semver — rama Personal V81, r291

## Remediación r291 — 17 de diciembre de 2026, Colombia

HEAD de entrada f92f13b16a86f06dac9c58b98373d866b906146e, árbol2287a9f6c50ac0ec2117ebc2bcc7aab858908cc6. PR389 OPEN/unmerged, base feature/finanzas-personales/652126a03f19fbec3c529cad1e84bff11cd3699e; #407 issue OPEN/cuatro comentarios sin evidencia independiente nueva. CI documental50207530601 success4/4, CI de código r29050206449932 failure por moderada semver7.7.4.

Un bloque propuesto: aplicar en la **rama Personal** el parche exacto semver7.8.6 ya ensayado, con solo version/resolved/integrity de node_modules/semver en package-lock.json. Este archivo raíz participa en el build Personal; su modificación aquí no modifica main ni despliega Empresarial. Decisión de alcance: r290 conservó el lock por precaución durante el ensayo; ahora existe evidencia compatible del candidato y el usuario pidió corregir CI. No se toca código específico Empresarial/Blushéa ni manifiesto, no se fusiona ni se despliega. No se afirma compatibilidad certificada de esos otros productos.

El ensayo acepta origen7.7.4 o7.8.6 completo; repetir el parche sobre7.8.6 devuelve copia independiente sin degradar, registra cero paquetes cambiados y hashes iguales. Parciales/otra versión/registro/integridad/nesting/enlaces fallan. Catálogos/bundles históricos permanecen literales; sigue el perfil verificable r290, sin relajarlo. 50 dirigidos aprobados (33 ensayo/17 matriz), JWT5/5; npm ci --ignore-scripts instalado. Auditoría local recién ejecutada producción0/desarrollo2 moderadas minimatch/nodemon (pendientes), sin altas/críticas. Suite local completa3567:3558 aprobadas/9 omitidas/0 fallos (63374.822371ms); ci:personal349/4/0 (5388.896694ms) y contratos18/18 (300.389237ms). CI exacta pendiente al preparar el código; esto no acredita seguridad absoluta ni despliegue.

[Plan y criterios](REMEDIACION_SEMVER_PERSONAL_V81.md), [evidencias/SHA/siguiente paso](evidencias/REMEDIACION_SEMVER_R291.json). --enforce sigue exit1/#407 abierto: custodia/anclas/roles/índices/backup-retención-acceso-restauración-RPO/RTO reales, migración/carga/dispositivos/auditoría independiente e informe final siguen pendientes. Escritor V2 ante cuota/recarga aún bloqueado. Gasto inteligente y fecha de ingreso ya cubiertos, revisados sin repetir cambios. Sin datos reales, reparaciones/migraciones/borrados/restauración productiva, servicios/costos nuevos ni instalaciones Mongo/Chromium locales. Tarea activa; GitHub publicado no equivale a Render desplegado/verificado.

## Criterios y plan

1. Cambiar solo tres propiedades del paquete semver en lockfile de la rama Personal. SHA256 final obligatorio ccbe528a19dffbac85a4dcded2c56f2dde2bab33bb8f62c14f00c83b1e46d5c5, idéntico al candidato aprobado r290. Manifiesto y todos los demás paquetes intactos.
2. npm ci --ignore-scripts, versión e integridad verificadas, JWT sintético normal y fallos. Ensayo idempotente sobre origen ya parcheado sin degradar ni afirmar cambios inexistentes. Rechazar estados parciales y paquetes ajenos/no revisados.
3. Mantener catálogo/bundles originales, verificador del perfil r290, gate audit --audit-level=low y --enforce sin cambios. Tests dirigidos, módulo completo, contratos y ci:personal; CI MongoDB/concurrencia/HTTP/Chromium del SHA exacto.
4. Evidencia de auditorías JSON completas, hashes y resultados con omisiones explícitas. Publicación con lease y árboles iguales. Conservar checkpoint y próximo paso; no fusionar ni desplegar mientras aceptación global pendiente.

## Evidencia inicial y límites

[GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) y npm confirmados17-dic: versión7.8.6/integridad coinciden con r290. Corrige el aviso conocido de interpretación de rangos; no se ha demostrado una entrada explotable en Personal ni se certifica toda autenticación. No se ejecutan payloads costosos en producción. Persisten dos moderadas de desarrollo, sin downgrade forzado de nodemon ni cambios ajenos.

La rama feature/finanzas-personales aún no se actualiza; Render no recibe este parche hasta una liberación integral autorizada. No afirmar que producción ya esté remediada. Se cambia metadata del build de la rama personal, no código ni despliegue de los productos excluidos. Compatibilidad observada de Personal no certifica Empresarial ni Blushéa.

50 dirigidos (736.99932ms), JWT5 comprobaciones y auditorías locales válidas. Suite local3567:3558 aprobadas/9 omitidas/0 fallos, ci:personal349 aprobadas/4 omitidas/0 fallos y18 contratos aprobados. CI exacta pendiente al preparar el código. [JSON trazable](evidencias/REMEDIACION_SEMVER_R291.json). El bloque se contará completo solo después de confirmar la integración publicada.

## Siguiente paso

Comprobar HEAD/PR389/#407/CI antes de retomar. Si CI aprueba el SHA exacto, cerrar evidencia de remediación en GitHub y continuar escritor V2 ante cuotas/recarga y evidencia real #407. Mantener tarea activa; no prometer continuidad sin límites. No merge/Render hasta aceptación productiva completa, custodia/anclas y backups independientes/restauración aislada/roles/índices con evidencia real, dispositivos y auditoría independiente cuando corresponda.
