# R432 — composición verificable del candidato Mongoose (sin adopción)
29-dic-2026 Colombia. Padre e1cd4933cebf77047cd3285913205aacb18e2cfd. PR389 abierto integration/fp-hormiga-clasificacion-credito-v81→feature/finanzas-personales(base1bc33d8518ef7f3d319f98126cbc87540a47fba4). Revisados PR389/#407/R431, CI, perfiles/preparadores/consumidores/pruebas y árbol remoto completo sin AGENTS.md; instrucciones recibidas aplicables. No publicar índice local heredado.

## Entrada
V81padre52666230042/52666236023 failure6/8; Seguridad52666230044/52666236032 yGate52666236017 success. Root5072pass/9skip/core85/contratos70, audit falla por9.13.4 aún activo. Ensayos npm auditfix4999pass/68fail/9skip incluyen rechazos de fuente/perfil. No regresión funcional de9.13.5 demostrada por esos rechazos.
R431 preparó07a48e21d456077da4995f6951c5fb970443d58bf455eb3de7733fa9677c091d desde fuente7970305d479b19b95c97d0ef71bcb7cf0fd46369169e3650d62ce930b4f657e5. Audit aislado0 conocidas prod,7pruebasdelta/2APIlocales noDB; NO runtime completo ni adopción. #407 abierto,sin evidencia externa nueva.

## Bloque de procedencia
mongooseParcheSelectivoV81.reconstruirLock(Buffer) permite reconstrucción pura sin leer manifest, sólo para bytes del candidato exacto07; exige hash completo, entrada íntegra y fuente reconstruida797. reconstruir(Buffer,manifest) conserva además validación de manifest y delta completo. No cambia perfil/hash original ni paquete.
lockBaseParcheAisladoV81 reconoce9.13.5 únicamente mediante esa reconstrucción exacta. Luego aplica verificación Joi/redirects histórica sobre797 y obtiene baseline42466123eeb61988357b2fcd8dae0034aff412a0a0db4e723004b4278d0b1fff.
Prueba compuesta declara perfil MONGOOSE_9135_Y_BASE_JOI_REDIRECTS_LITERAL_V1, hash de entrada07, trace Mongoose07→797 y baseJoiRedirects797→424. Conserva versiones Joi/redirects y flags de no certificación. manifestVerificado=false en la prueba pura: no fingir validación de archivo que no recibió.
prepararLockBase valida manifest real2b2c..., candidato Mongoose exacto y patch Joi/redirects original incluso en no-op; reconoce07 sin sobrescribir/revertir Mongoose ni root. Repetición conserva bytes. Rechaza manifest/lock/patch/symlink ajenos.
Fixture R431 reconstruye fuente sólo cuando hash activo es exactamente07; cualquier entrada desconocida sigue siendo rechazada. La comparación de origen usa bytes reales originales, también si futura raíz contiene07.
No aplicar sólo un nuevo hash como whitelist genérica; la admisión requiere reconstrucción encadenada. Candidato genérico59fe de npm auditfix no se presume equivalente a07.

## Aceptación
Local100/100pass,0fail/cancel/skip,1842.299442ms,Node24.24.0. Matriz dirigida: composición Mongoose,nuevo/verificador R431,preparador base,perfil base,deltaJoi/Axios/semver y entorno PRE/POST.12pruebas nuevas comprueban cadena/hash real de entrada,semver/Axios,alteraciones,no-op literal,manifest/lock/patch/enlaces y gate histórico de runtime.
Los100 se ejecutan sobre instalación actual con nuevas fixtures de candidato en memoria/directorios sintéticos; NO afirmar100pruebas de aplicación ejecutadas con Mongoose9.13.5.
Syntax/diff correctos. No cambiar catálogo histórico,manifest/lock activo,workflow,golden,budgets,bcrypt,casos/concurrencia,dependencias ni datos de usuarios. CI propia pendiente en SHA contenedor; debe mantener audit bloqueado mientras raíz9.13.4. Cerrar resultados en PR/CI y próximo checkpoint.

## Descubrimiento de guard de runtime y próxima etapa
matrizBackendV81.cjs cargar() compara versión de lock y paquete instalado con CAT.dependencias.mongoose; el catálogo histórico no se modifica. La prueba nueva verifica que lock candidato07 NO cruza ese guard por el mero hecho de normalizar sus bytes.
Antes de adoptar: diseñar admisión explícita de runtime9.13.5 basada en perfil verificado, conservar catálogo histórico9.13.4 como verdad de artefactos y registrar versión realmente ejecutada por separado. Rechazar binario/versiones distintos,conexión previa,fuente/manifiesto/delta alterados. Adaptar matriz/entorno/pruebas coherentemente, sin omitir checks.
Instalar copia completa con lock07 en Node20; ejecutar pruebas exactitud/concurrencia/idempotencia/JWT/rutas/Mongo/roles/índices/BSON/recuperación/navegador y audit0. Validar todos los perfiles/candidatos derivados y luego adoptar lock sólo en integración Personal. El bloque actual integra procedencia, NO completa remediación ni autoriza runtime/producción.
Priorizar esta remediación; no otro profiler redundante para timeout previo aún no demostrado resuelto. Interfaz/copia off-device y #407/custodioindependiente/backupdurable/retención/restauración/RPO-RTO/roles/índices/migración/aislamiento/dispositivos/compatibilidad siguen pendientes.
Publicación6archivos personales,árbol/padre remoto,expected_sha/force:false,cotejo byte a byte. Sin merge feature/main,Empresarial/Blushéa,Render,datos reales,borrados/restauraciones destructivas,costos/servicios nuevos. No desactivar tarea ni gates ni crear commit sólo documental para reintentar CI.
