# R431 — candidato selectivo Mongoose 9.13.5 (NO adoptado)
29-dic-2026 Colombia. Fuente3d553f1eb51eb95f58bf39ce66e91b0957e6b5ea; PR389 abierto integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales, base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Revisados PR389/#407/R430, CI, perfiles de lock, registro npm y árbol completo sin AGENTS.md; instrucciones recibidas aplicables. No usar índice local heredado.

## Bloqueo verificado
V81fuente52657267183/52657273770 failure(6/8jobs). Seguridad52657267189/52657273767 yGate52657273840 success. Código y cifradoR430 aprobados; root5065pass/9skip/core85/contratos70,pero auditlow falla por1moderada GHSA-5cx5-32j5-vrmm con Mongoose9.13.4. #407 abierto sin evidencia externa nueva.
Remediación automática162956627437/162956647713:4999pass/61fail/9skip. Primeros fallos rechazan lock de hash59fe39e64bfb896e0f9aff10c0913d3ba3c67006e0acdbaf04c42967f7523a84 frente perfil7970305d479b19b95c97d0ef71bcb7cf0fd46369169e3650d62ce930b4f657e5. No atribuir61fallos a regresión Mongoose; no adoptar ni admitir hash desconocido. El aviso oficial identifica9.13.5 como parche:https://github.com/advisories/GHSA-5cx5-32j5-vrmm.

## Preparación reproducible, alcance
Se conserva package.json/package-lock.json compartidos y todos los perfiles operativos anteriores. Nuevo perfil independiente, parche y verificador puro sin escrituras de runtime.
Fuente lock7970305d479b19b95c97d0ef71bcb7cf0fd46369169e3650d62ce930b4f657e5: incluye ya Joi18.3.2/redirects1.16.3; no confundir con baseline reconstruida42466123 de perfiles históricos.
Candidato07a48e21d456077da4995f6951c5fb970443d58bf455eb3de7733fa9677c091d.
Manifest2b2c79608c502dc529d8aa087f31d0dc0583d5d5497034e116908101c51af743.
Delta: exclusivamente versión9.13.4→9.13.5,resolved e integrity del registro node_modules/mongoose. Patch tiene3líneas sustituidas; ningún otro paquete/transitivo/manifest cambia. Dependencias declaradas,engines>=20.19.0,licencia y funding del paquete coinciden con metadatos9.13.5 consultados.
Perfil fijado por hash f288aa6be7d44830cb7705547a33ad823d419415ee495f6d3f8c87d01d9fd932. Verificador exige bytes fuente/manifest,delta exacto,hash candidato y reconstrucción literal. No registra/autoriza nuevo hash en normalizadores existentes, no aplica parche a root, no integra runtime.
Tarball496445bytes descargado npm pack --ignore-scripts: SHA512 coincide con integrity del perfil(terminación D9f9xg==). Comprueba consistencia con registro npm; no certificación externa ni verificación independiente de attestations/firma/procedencia editorial.

## Evidencia local
7/7pass,0fail/cancel/skip,407.681523ms:delta/reconstrucción/no mutación, rechazo de espacio/otro paquete/manifest/integridad/versión, patch literal aplicado en copia sintética produce candidato exacto. Prueba no escribe fuente real; elimina únicamente su directorio sintético propio.
Mongoose9.13.5 instalado aparte --ignore-scripts, sin cambiar node_modules del proyecto. Ensayo opt-in SOLO_COPIA_PERSONAL:2/2pass,300.361313ms. Documento conserva minor como string900719925474099300, rechaza inválidos, opciones sintéticas no heredan claves de prototipo. Conexión DB permanece0; NO prueba rutas/JWT/roles/aislamiento real de aplicación.
HostNode24.24.0: no presentar como validación Node20.20.2 de CI ni motor completo. Smoke aislado puede resolver transitivos distintos dentro de rangos; no acredita instalación integral del lock candidato.
Audit del lock selectivo en directorio aislado, sin instalar aplicación ni ejecutar scripts: npm audit --package-lock-only --omit=dev --audit-level=low --json,exit0,vulnerabilities{},total0. Reporte versionado MONGOOSE_9135_AUDIT_R431.json. Resultado temporal del registro npm para producción; no auditoría independiente ni validación de dev/ejecución ni declaración de seguridad absoluta.
Sintaxis/diff correctos. CI del SHA contenedor pendiente; la nueva prueba pura entra al glob existente. No se añade job/servicio/budget, no se ejecuta smoke externo automáticamente en CI.

## Adopción pendiente — criterio estricto
1. Confirmar CI/HEAD exactos del lote. Se espera que auditoría raíz siga bloqueada por9.13.4; no interpretar el perfil preparado como corrección adoptada. No commit sólo documental/retry ciego.
2. Integrar composición verificable Mongoose07→fuente797→baseline424 en normalizadores/preparadores y pruebas. Conservar trace de cada hash/delta,manifest y runtime real. NO cambiar simplemente whitelist ni falsificar prueba de origen.
3. Adaptar fixture de la nueva prueba para reconstruir la fuente desde candidato conocido cuando se adopte; no hacerla aceptar entradas desconocidas. Actualizar coherentemente contratos de perfiles,preparador de lock,Joi/redirects/Axios/semver/proxy y negativo de hash/manifest/runtime alterado. El candidato genérico59fe no se presume equivalente al selectivo07.
4. Instalar lock selectivo en copia completa Personal; Node20,pruebas financieras exactas/concurrencia/idempotencia,JWT/rutas/rolesMongo/índices/BSON/recuperación y navegador, sin omisiones de casos. Audit prod0 en SHA exacto. Sólo entonces adoptar lock en rama Personal. No despliegue parcial ni cambios de Empresarial/main.
5. Timeout intermitente previo aún no demostrado resuelto; no cambiar120s,bcrypt12,48identidades,32casos/concurrencia2 ni generar profiler redundante.
6. #407/custodio independiente real/backupdurable/retención/acceso/restauración/RPO-RTO/roles/índices/migración/aislamiento/dispositivos/compatibilidad y UI completa pendientes. Sin merge feature/main ni Render,datos reales,borrados/restauraciones destructivas,costos/servicios nuevos.

Lote prepara procedencia y candidato, NO completa remediación funcional de aplicación ni gate de liberación. Todo reproducible desde perfil/patch/verificador y fuente Git, sin depender de tarball/copia temporal ni chat. Publicación sólo7archivos personales con expected_sha/force:false y cotejo byte a byte.
