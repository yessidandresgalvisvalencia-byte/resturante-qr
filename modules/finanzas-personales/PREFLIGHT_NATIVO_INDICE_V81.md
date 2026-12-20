# Ensayo nativo aislado del preflight de índice — r322

## Plan y aceptación

Un bloque de verificación integrada: ejecutar el diagnóstico r321 y su CLI real contra el MongoDB7 autorizado/replica set que ya usa el CI personal. No crear servicios ni ampliar presupuestos de jobs/casos protegidos. Entrada verificada el20 de diciembre de2026, Colombia: `68c9d227ebff2bb9355e52021cb6113a6e18c8d6`, árbol `125dd693d0b1d647251cc9a383c42d6937c1aa28`; PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI entrada50635165983 aprobado. #407 abierto/cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z; sin evidencia independiente nueva. No hay AGENTS.md adicionales.

Criterios del bloque:

- Paso nativo obligatorio en mongo-privileges-v81, después de las pruebas de privilegios y antes de Chromium/backend, usando el mismo contenedor ya autorizado. timeout-minutes8 del job y límites previos180000/120000ms se conservan. Suite nativa propia con timeout60000ms, sin skips ni if que ignore fallo.
- Guard explícito: GRUK_REQUIRE_PREFLIGHT_INDICE_TEST=1, confirmación SOLO_PRUEBAS_SINTETICAS y URI literal loopback127.0.0.1:27018/gruk_v81_restore_test_3220000000000000. Bloquear producción, URI distinta y variables de conexión externas. Las tres bases nuevas terminadas0000/0001/0002 son fijas del ensayo. Rehusar cualquiera con colecciones o usuarios previos, antes de crear fixtures; no limpiar/reutilizar bases ocupadas.
- Preparar sólo datos sintéticos y roles/usuarios de prueba en esas bases: índice histórico divergente exento de sus filas duplicadas, índice coincidente con propietarios distintos y lote5001. Credencial root del contenedor CI separada de los clientes read/readWrite. Son credenciales públicas exclusivas de este fixture, no secretos de aplicación ni acceso productivo.
- Demostrar diagnóstico DIVERGENTE con conteos, COINCIDE sin duplicados entre propietarios distintos, negativa efectiva a INSERT/UPDATE/DELETE del lector y rechazo del writer antes de inventario/lecturas (monitor de comandos). Rechazar5001 filas sin resultado parcial.
- Ejecutar CLI en procesos Node reales con FD4 heredado de archivos sintéticos privados0600, sin llave/FD3 utilizable; comprobar exit2/0/1, ausencia de URI/credenciales y flags habilitaDDL/Produccion:false. Destruir únicamente los archivos de credencial sintética creados por ese test. No ejecutar dropDatabase/dropIndex/deleteMany/reindex/syncIndexes sobre las bases.
- Cotejar BSON literal de todas las filas y los dos índices de cada base al terminar. La limpieza existente del contenedor CI afecta exclusivamente fixtures sintéticos autorizados; no se modifica su política ni se usa para borrar datos de usuarios.

## Validación local y trazabilidad

Cuatro casos nuevos de guard y contrato del workflow. Dirigidas con las27 regresiones previas:31/31, cero fallos/omisiones,893.847547ms. ci:personal349 aprobadas/4 omitidas/0 fallos (5204.345153ms). Sintaxis del nuevo ejecutable y git diff --check aprobados.

El ejecutable nativo se llamó localmente sin autorizaciones: exit1, ENSAYO_INDICE_LOCAL_RECHAZADO antes de cualquier conexión; es un control negativo esperado, no un ensayo con servidor. La suite nativa se ejecuta sólo con la tupla autorizada dentro del CI y sus resultados/SHA se registran antes de cerrar el checkpoint. El archivo está en integracion/*.cjs, fuera del glob de pruebas de unidad, y el workflow/guard exige ejecutarlo explícitamente: no se añade una omisión silenciosa a la suite ordinaria. Prueba nativa prevista: siete subcasos más el padre TAP; no se cuenta como aprobada hasta obtener evidencia real. [Evidencia estructurada](evidencias/PREFLIGHT_NATIVO_R322.json).

## Alcance y límites

Demuestra interoperabilidad en la versión/entorno de prueba del pipeline, no en producción ni en todas las versiones de MongoDB/Node/Render. El fixture instala índices iniciales en bases nuevas sintéticas; no migra un índice de una base histórica ni resuelve duplicados. El origen real, fidelidad/completitud de una copia, custodia independiente y roles productivos siguen sin acreditarse. El diagnóstico conserva cotejos puntuales de catálogo/privilegios alrededor del snapshot; no protege contra un administrador comprometido ni cambios posteriores. Las cotas de r321 siguen vigentes y un exit0 no autoriza DDL/producción.

Los intentos de escritura al lector son pruebas negativas con documentos sintéticos, esperados como Unauthorized13; el cotejo final impide declararlos exitosos si cambiaron los originales. El escritor de prueba se usa sólo para demostrar que el diagnóstico rechaza credenciales demasiado amplias; no se usa para reparar índices o datos. No se crean roles ni usuarios fuera del contenedor del ensayo.

Gasto inteligente revisado: conserva fecha futura/horizonte verificable, importes exactos, conciliación y obligaciones confirmadas. Gate --enforce mantiene exit1 por roles/anclajes/cobertura de escrituras sin evidencia completa, ligado a #407. Dependencias/ensayos protegidos/golden/autenticación/concurrencia sin cambios. Persisten dos vulnerabilidades moderadas de desarrollo; no hay instalación persistente de dependencias ni servicios nuevos. Sin main/Empresarial/Blushéa, merge a feature, Render ni datos reales.

## Siguiente paso recuperable

Publicar con lease/force:false y árboles iguales, verificar CI del SHA fuente incluyendo el paso nativo obligatorio, corregir cualquier fallo real sin debilitar gates y cerrar checkpoint. Después preparar cotejo de fidelidad entre archivo autenticado, copia restaurada e informe de índice, sin promover ni reparar; inventario/migración/custodia efectivos #407 permanecen pendientes antes de liberar.

Validación local r322: módulo4348 totales/4339 aprobadas/9 omitidas/0 fallos-cancelaciones (232381.320215ms); ci:personal349/4 omitidas/0 fallos (5204.345153ms); dirigida31/31 (893.847547ms). Las omisiones previas no aumentan: el paso nativo separado es obligatorio y falla sin autorización, no se omite. CI exacto y ocho TAP nativos previstos pendientes de resultado real; gate --enforce1 y ensayos protegidos intactos.
