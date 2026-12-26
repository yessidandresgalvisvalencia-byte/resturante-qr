# Lock base aplicado en integración personal — r362

26-dic-2026 Colombia. Entrada `53662ec05db27dc1a3e434e06b88432dec60f809`, árbol `1cfb05565ef2a842ec0a66155c18c72189e186d9`. PR389 abierto/no integrado; #407 abierto, cuatro comentarios, sin nueva evidencia operativa independiente. Base real feature/finanzas-personales permanece1bc33d8518ef7f3d319f98126cbc87540a47fba4 (distinta de base_sha histórico del PR). CI documental52007501942 verde; instrucciones y pendientes versionados revisados, sin AGENTS.md físico en repo.

## Decisión y alcance

r359/r360/r361 probaron lock literal7970305d479b19b95c97d0ef71bcb7cf0fd46369169e3650d62ce930b4f657e5, Joi18.3.2/redirects1.16.3. Evidencia más reciente: fuente5083782ac0c6dfd146d8d0b00aed283b933bb698, CI52006128134/52006128145 verdes12/12 sin reensayos; suite4743 aprobadas/9 omitidas/0 fallos; Mongo117, transporte4, navegador33 y preflight15 aprobados en original/candidato, testigos PRE/POST. Reproducción y propagación de errores del arnés cerradas; causa del reset r360 no acreditada ni ausencia de intermitencia prometida.

Aplicar esas dos entradas de package-lock en esta integración Personal. Son las versiones que ya contiene la base real feature, sin copiar su lock entero ni retroceder Axios/Mongoose/semver u otras remediaciones. Único cambio funcional raíz: version/resolved/integrity de node_modules/joi y node_modules/follow-redirects; package.json y todas las demás entradas intactas. Hash anterior42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff; nuevo7970305d… idéntico al candidato. No cambia ninguna rama o servicio Empresarial/Blushéa/main. Root lock compartido dentro del checkout de integración personal; no afirmar validación completa de productos empresariales ni desplegarlos.

## Implementación y aceptación

Preparador verifica manifiesto exacto, hash de entrada limitado a baseline/candidato y parche literal SHA256832bc74235d1448bc2d2d077aa68740b5dd5fae47a2248843faba8520de5d1bf antes de actuar. Alimenta bytes ya verificados del parche por stdin, aplica sólo baseline y no escribe cuando ya está aplicado. Ambos modos reconstruyen baseline con normalizador r359. Manifest/lock/parche alterado o symlink fallan sin reparar. Flags no certifican runtime/producción.

Testigo PRE/POST añade LOCK_BASE_APLICADO_CHECKOUT_LIMPIO únicamente con perfil explícito, fuente manifest/lock literal, cero diferencias rastreadas y Axios1.23.0/Joi18.3.2/redirects1.16.3 instalados. Versiones solas, SHA Git consistente con fuente distinta, cambio posterior, perfil incorrecto o archivo ajeno no bastan. Conserva perfiles históricos/temporales y sus hashes. No actualiza goldens ni catálogos históricos. Metadato aplicado:false de r356 queda histórico de aquella preparación; evidencia nueva y perfil de fuente describen adopción actual.

CI sustituye aplicación incondicional de parche por preparador idempotente en dos puntos existentes. Conserva ocho jobs, budgets, contratos, suite, auditorías, HTTP, transportes, Mongo, browser, preflight y testigos; estado del ensayo informa si fuente ya aplicada. La prueba del parche histórico sigue aplicándolo literalmente sólo en fixture propia. No retiro de gates.

Quince pruebas nuevas: ocho preparación y siete fuente aplicada/drift.39/39 locales tras aplicación,0 fallos/omisiones,1841.014463ms, con fixtures sintéticas propias. No se afirma suite local completa con instalación antigua: npm ci de CI instalará runtimes del lock aplicado y ejecutará la suite completa por nuevo SHA. Aceptar bloque sólo con CI completo verde, lock797… y testigos de checkout limpio antes/después. Si falla, conservar fallo y corregir sin reensayo ciego, retiro de controles o aumento de límites.

## Plan recuperable y límites

Publicar con parent/expected_sha y force:false, árbol remoto idéntico al preparado; CI fuente pendiente al preparar commit. Cerrar con SHA/árbol/runs/resultados y evidencia durable. Luego reconciliar selector/los conflictos de base preservando ambas fuentes; adopción no equivale a merge de base resuelto. Mantener observación de transporte y mecanismos exactos de recuperación.

#407 continúa bloqueando liberación: custodio independiente real, roles/índices efectivos productivos, copias independientes/retención/restauración aislada con RPO/RTO, dispositivos y auditoría cuando corresponda. CI sintético no sustituye esa evidencia ni certificación externa. Sin merge a feature/main, Render, datos reales, migración/restauración productiva o costos/servicios. Tarea activa sujeta a límites.


## Cierre por SHA aplicado

Fuente `048acde47d3004e723622ef20e1339e8386b2575`, árbol `2c71739f995a404f1d15d33e40191eb15b3eac1b`. CI V81 [52013629611](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52013629611):8/8 y Seguridad [52013629600](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/52013629600):4/4, todos verdes en primer intento, sin reensayos. Suite principal y HTTP:4767 totales,4758 aprobadas,9 omitidas,0 fallos; núcleo85/85, contratos61/61 y auditoría producción0 reportadas. Mongo117/117, transporte4/4, navegador33/33 y preflight15/15 tanto en job aplicado como HTTP, sin omisiones en estos ensayos.

Testigos PRE/POST del SHA048acde…: perfil LOCK_BASE_APLICADO_CHECKOUT_LIMPIO, fuente manifest2b2c7960…/lock7970305d…, rutasModificadas[], runtimesJoi18.3.2/redirects1.16.3 y Axios1.23.0. La copia adicional informa YA_APLICADO_LITERAL, hashes origen/final797… y archivosModificados[]; suite4758/9/0,17 dirigidas,5 HTTP y auditoría0 reportadas aprobadas. No se reaplicó el parche ni se eludió un error para obtener verde.

Evidencia durable: `evidencias/LOCK_BASE_APLICADO_R362.json`, con decisión/delta exacto, testigos, resultados, y resumen/hashes de artefacto17938395676 (retención7 días). Preservar este resumen versionado; no usar URL temporal o artefacto CI como copia de seguridad financiera. Los catálogos y perfiles históricos, incluidos registros aplicado:false de r356, permanecen como evidencia de su momento; fuente y preparación actuales acreditan adopción en integración Personal. No trasladar esa adopción a feature, main, otros productos ni producción.

Bloque de adopción literal e idempotencia/procedencia completo. Próximo: reconciliar base real y selector preparado sin descartar ambos comportamientos ni asumir conflictos Git resueltos por el nuevo lock. Mantener gates de recuperación y observación de transporte; causa del reset r360 no acreditada. #407 sigue pendiente de evidencia independiente real y aceptación operativa (custodio, roles/índices, copias/retención/restauración aislada/RPO-RTO, dispositivos y auditoría cuando corresponda). Sin merge a feature/main ni despliegue solicitado a Render, sin datos reales o migraciones. Checkpoint documental hijo con identidad Git/PR y CI propio a confirmar. Tarea activa sujeta a límites.
