# Preflight de índice legado de activos — r321

## Plan y aceptación

Un bloque funcional: diagnóstico de sólo lectura del índice usuarioId/legacyId de ActivoPatrimonial y de duplicados del dominio ObjectId, con entrada operativa restringida a una copia aislada. Entrada remota verificada el20 de diciembre de2026 (Colombia): `963632087977af9e3dc4f912b546f6b1a349fd8f`, árbol `755a3592503f2ea15b224e382a131c9df675a47e`; PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI entrada50629218643 aprobado. #407 abierto/cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z; sin evidencia independiente nueva. No hay AGENTS.md adicionales.

- Validar base/conexión y privilegios efectivos de sólo lectura antes de índices/documentos y después de los cotejos. Se reutiliza lectorRespaldoPersonal; rechaza acciones de escritura y recursos fuera de la base. El cliente pertenece al llamador; el servicio cierra sesión y cursores, el CLI cierra su cliente.
- Leer catálogo completo de índices de fin_activos_patrimoniales con batch1/maxTime5000, máximo100 filas/64KiB por especificación/1MiB por inventario, nombres únicos e índice _id_ obligatorio; no toArray. Mantener BSON completo decodificado para cotejar pre/post, sin descartar opciones históricas desconocidas para hacerlas coincidir.
- Clasificar sólo el índice compuesto de nombre esperado o misma clave ordenada: AUSENTE, MULTIPLES, NOMBRE_DISTINTO, DIVERGENTE, NO_ADMITIDO o COINCIDE. COINCIDE exige nombre/clave ordenada/unique:true/predicado legacyId tipo objectId, sin sparse/hidden activos ni collation adicional y con política de opciones admitidas. Equivalencias semánticas alternativas conservan revisión: no se las presume iguales.
- En snapshot primary, proyectar únicamente usuarioId/legacyId para documentos cuyo legacyId es ObjectId, ordenar por _id_ sin incluirlo en salida, máximo5000 registros/1MiB de BSON (consulta5001/batch1/maxTime5000). Cada fila debe contener exactamente los dos ObjectId. Superar alcance o recibir datos malformados rechaza sin devolver conteos parciales.
- Agrupar en memoria por usuario+legacyId; informar sólo cantidad de documentos, grupos duplicados y documentos excedentes. Mismo legacyId en propietarios distintos no es duplicado. No devolver IDs, pares, documentos, nombres de índices aportados por datos, URI ni credenciales.
- Reintento transaccional reinicia contadores. Cambio de catálogo o permisos posteriores, fallo de ordenación/lectura/cierre/sesión impide resultado; solicitar cierre sin afirmar cierre físico cuando el driver falla. Siempre habilitaDDL:false, habilitaProduccion:false, certificaMigracion:false y certificaCustodiaIndependiente:false.

## Operación aislada e integración

Nuevo modo del CLI existente; no consume FD3 ni requiere llave/directorio de respaldo. Usa FD4 con la validación privada0600/un enlace/propietario/metadatos estables ya implementada. URI sin credenciales debe satisfacer validarDestino: loopback127.0.0.1:27018/base gruk_v81_restore_test_ seguida de16hex, sin query/fragmento/credenciales, NODE_ENV distinto de production. No hay fallback a otra base ni órdenes DDL.

    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js preflight-indice-legado \
      4</ruta/privada/lector.json

La credencial de ejemplo debe ser preparada por un operador autorizado y contener únicamente username/password según la política existente. No se ha ejecutado esta orden contra una base real en este lote. Salida JSON agregada: exit0 para inspección coincidente sin duplicados, exit2 si requiere revisión, exit1 ante fallo/no verificable. Exit0 no autoriza migrar ni desplegar. Se mantienen las salidas previas de otros modos. El cliente se cierra aun si falla conexión/inspección; strings de auth se vacían al terminar y buffers de lectura se limpian, sin prometer borrado seguro de todas las copias del driver/GC.

27 pruebas nuevas; dirigida final41/41 (4162.880813ms), incluyendo regresiones operativas anteriores; ci:personal349 aprobadas/4 omitidas/0 fallos (4689.997405ms). Pruebas de estados, privacidad/duplicados por propietario, predicados/claves distintos, snapshot/reintentos, cambios de privilegios/índices, catálogos infinitos/duplicados/excesivos, filas5000/5001, BSON inválido, fallos/cierres y CLI con FD4/sin FD3/sin archivos/exit0-2-1. Driver simulado, BSON/ObjectId reales sintéticos y harness VM del proceso CLI; no es evidencia de permisos o datos productivos. [Evidencia estructurada](evidencias/PREFLIGHT_INDICE_R321.json).

## Plan de migración por verificar

1. Conservar un respaldo independiente autenticado y demostrar primero la fidelidad/completitud de su restauración en aislamiento, sin sobrescribir producción. La inspección nueva no valida archivo, guard, custodia ni completitud de esa copia.
2. Ejecutar el diagnóstico con credencial separada de sólo lectura y guardar su informe/versiones/SHA bajo acceso autorizado. Cotejar índice instalado y predicado con el esquema y la evidencia original. Una colección ausente/no verificable no se presenta como cero duplicados.
3. Si hay duplicados, detener la migración y revisar originales con autorización del propietario/custodio; no borrar, combinar documentos, cambiar legacyId ni reescribir historia para hacer pasar el índice. Diseñar correcciones auditables independientes donde correspondan.
4. Preparar un plan de índices específico para la versión real de MongoDB, incluidos compatibilidad de coexistencia/nombres/permisos y validación antes/después. Ensayarlo en una copia aislada. Este lote no contiene ejecutor, dropIndex/reindex/syncIndexes ni cambio de privilegios; no prueba una migración de históricos.
5. Mantener bloqueo de integración/despliegue hasta evidencias reales de #407, custodia/retención/llaves/restauración/métricas, roles/índices efectivos, migración y aceptación operativa/dispositivos. Cualquier DDL productivo requiere su plan verificado y autorización aplicable; no resolver discrepancias automáticamente desde este diagnóstico.

## Límites y siguiente paso

Cotejos de catálogo/permisos son puntuales alrededor de un snapshot de datos, no una transacción global ni defensa contra un administrador comprometido. Requiere escritores detenidos. Los conteos cubren sólo legacyId ObjectId y propietarios ObjectId en el snapshot; no auditan otros tipos, integridad financiera, historial completo ni persistencia futura. Cotas después de decodificación/serialización no certifican RAM/RTO físico; más de5000 registros exige otro plan revisado, no truncamiento silencioso. Privilegios de lectura observados no acreditan separación real de personas/cuentas/custodios.

Gasto inteligente revisado: conserva fecha futura/horizonte verificable, importes exactos, conciliación y obligaciones confirmadas; sin repetir implementación. Gate --enforce mantiene exit1 por falta de evidencia de roles Mongo/anclajes independientes/cobertura de escrituras; #407 abierto. Dependencias/ensayos protegidos/golden/presupuestos/autenticación/concurrencia sin cambios, dos vulnerabilidades moderadas de desarrollo pendientes. Sin main/Empresarial/Blushéa, merge a feature, Render, datos reales, costos ni servicios nuevos.

Siguiente: confirmar suite/CI del SHA publicado y checkpoint con lease/force:false y árboles iguales. Preparar ensayo nativo aislado de este diagnóstico con rol real de sólo lectura, índice histórico divergente y duplicados sintéticos; conservar informes sin DDL productivo. Inventario/migración/custodia efectivos permanecen pendientes, no se sustituyen por la simulación.

Validación local r321: módulo4344 totales/4335 aprobadas/9 omitidas/0 fallos-cancelaciones (232240.286846ms); ci:personal349/4 omitidas/0 fallos (4689.997405ms); dirigida41/41 (4162.880813ms). CI del SHA publicado pendiente de registro; gate --enforce1 y ensayos protegidos intactos. Sin ejecución nativa específica ni DDL real.
