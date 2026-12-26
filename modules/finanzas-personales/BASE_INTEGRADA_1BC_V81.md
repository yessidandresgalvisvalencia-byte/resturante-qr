# Base1bc hacia integración personal — r363

26-dic-2026 Colombia. Primer padre previsto: integración1c91e75cb960709df33c98a76357758d3f49a2a5, árbol73d04692365b7fad24b78c8eabce55849f0f9109; selector aprobado CI52020952570/52020952623,12/12 en primer intento. Segundo padre: base real feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4. Ancestro común652126a03f19fbec3c529cad1e84bff11cd3699e. Esta operación lleva base a integración, no integra PR389 hacia feature ni modifica feature/main. #407 permanece abierto.

## Revisión completa del delta de base

Consulta GitHub compare común→base: cuatro commits, exactamente tres archivos modificados. Sus blobs de base y resolución explícita quedan en evidencias/BASE_RESOLUCION_R363.json; no se asume que base_sha antiguo del PR sea HEAD real.

- package-lock.json:19 entradas cambiadas por base (incluida raíz).15 se conservan completas literalmente. Cuatro excepciones revisadas mantienen estado posterior ya validado: raíz sólo difiere por Axios1.23.0 frente a1.20.0; saslprep1.6.5 frente a1.6.3; brace-expansion5.1.4 frente a5.1.0; mongoose9.13.4 frente a9.13.1. No se decide por superioridad del número: son remediaciones existentes con pruebas y hashes de r354/r362/selector actual. No retrocederlas copiando lock entero. Lock final7970305d… igual a r362.
- public/finanzas-personales.html: fuera del selector/estilo, base es idéntica al común. Selector y estilo se preservan literalmente (SHA237e56bf…/3bb82872…), con cola financiera actual80302 bytes SHA575b3078… intacta y HTMLbfb60e3a… validado. Ninguna función financiera se descarta por incorporar base.
- test/gruk/frontend-version-aislamiento-personal.test.js: base corrige una referencia de caché20261020→20261102. Resolución conserva propósito y controles de aislamiento/cache/no-store con URLs reales posteriores r300/r302/r303 y siete pruebas actuales, ahora incluidas en CI. Archivo resuelto SHA256f4cb97fa837ac7cee96a2313a8b5449a4c9aaac292363254d592b74c300a38b3. No conservar expectativa obsoleta ni retirar aserciones.

No hay cambios de base fuera de esos tres archivos. Verificador de contenido nuevo exige esas rutas,19 entradas únicas,15 literales/4 excepciones exactas, selector/estilo/cola/lock/contrato aprobados; lectura solamente. No certifica ascendencia Git ni custodia independiente: esas conclusiones exigen verificación separada.

## Pruebas y aceptación de merge real

Seis pruebas nuevas de resolución: positivo y rechazo de pérdida de entrada base, retroceso de remediación, selector alterado, cola modificada y contrato cambiado, sin reparar fuente.17/17 locales con selector/frontend,0 fallos/omisiones,168.02727ms; seis del verificador después de validar blobs144.435032ms. Datos de prueba en copias temporales propias.

Publicar commit de merge con padres ordenados [integración actual, base1bc] y árbol de resolución preparado; leer commit creado y cotejar padres y árbol antes de mover ref. Releer HEAD de base y PR389; actualizar sólo integración con expected_sha y force:false. Confirmar por GitHub compare que merge-base base→nuevoHEAD sea1bc y behind_by0. No usar merge automático hacia feature ni estrategia ours sin revisar cambios.

El nuevo test dispara suite V81 completa y seguridad en el SHA real de merge; no bastan pruebas del padre aunque el producto conserve esos bytes. Mantener ocho jobs y todos los gates/budgets, transporte/selector, Mongo, navegador y preflight. CI del merge pendiente al preparar commit; conservar fallos y corregir con evidencia. Cierre versionará SHA real, árbol, padres, ascendencia y runs/resultados.

## Siguiente paso y límites

Después de confirmar merge y CI, revisar pendientes de aceptación operativa y respaldo independiente sin alterar datos reales. No declarar PR389 listo para producción sólo por resolver conflictos. #407 pendiente de custodio independiente real, roles/índices productivos, backups independientes/retención/restauración aislada/RPO-RTO, dispositivos/auditoría cuando corresponda. Este informe es revisión interna y CI, no certificación externa. Causa del reset r360 sigue sin acreditarse; manejo del arnés y cortes controlados están documentados.

Sin merge a feature/main, despliegue solicitado a Render, cambios Empresarial/Blushéa, datos reales, migraciones ni servicios/costos contratados. Tarea activa sujeta a límites. Checkpoint documental final después de CI.
