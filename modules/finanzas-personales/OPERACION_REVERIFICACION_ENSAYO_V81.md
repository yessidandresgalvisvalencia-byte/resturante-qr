# Reverificación operativa con lector y credenciales separados — r224

Corte: 5 de diciembre de2026 (Colombia). Un bloque funcional: conectar la reverificación r223 con el archivo privado y una herramienta de operación cerrada; exigir privilegios efectivos de solo lectura antes de consultar catálogo, índices o documentos. No restaura, repara, promueve ni habilita una base.

## Estado e instrucciones revisados

HEAD real inicial #389:2a8b20fd3f02bc298311030bb6698ff761da77a0; árbol00c5c1cd367145c1c70d0190325eb80576a1b7a5 confirmado por GitHub y coincidente con índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales en652126a03f19fbec3c529cad1e84bff11cd3699e. PR abierto/no fusionado. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia nueva independiente. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. Causa no demostrada; no equivale a CI verde.

Revisados README raíz/módulo, matriz/r223, servicios de archivo/respaldo, privilegios de captura, herramienta y fixtures. Sin AGENTS.md en checkout; instrucciones del usuario vigentes. GastoInteligentePersonal/fechas y condiciones estrictas constan implementados en antecedentes y no se cuentan de nuevo.

Plan completado: extraer comprobación de lectura compartida sin relajar captura; exigirla en el servicio de reverificación; conectar archivo autenticado al ensayo; añadir orden explícita con llave/credencial separadas por descriptores; probar fallos, ausencia de escrituras y compatibilidad; publicar evidencia/checkpoint con lease.

## Procedimiento preparado para operador autorizado

Solo en un ensayo existente y aislado, con aplicación y escritores externos detenidos. No ejecutar sobre producción ni reutilizar su identidad administrativa o escritora. Se requiere un lector de la base del ensayo con find/listIndexes de guardia y todos los destinos del manifiesto, y listCollections completo de base. El servicio comprueba privilegios declarados por connectionStatus con showPrivileges:true; no crea/otorga roles.

Archivos ya preparados: directorio de respaldos privado0700, archivo cifrado0600 nombrado por su SHA256; llave binaria independiente de32 bytes en archivo0600; credencial de lector en otro archivo0600 con un único enlace y propietario del proceso. FD3 hereda la llave, FD4 el JSON de credencial. No se pasan contraseña o llave por argumentos/variables de la orden. El JSON admite únicamente username y password (usuario1–100 caracteres no vacío, contraseña16–512, sin controles). Las rutas de ejemplo no son credenciales reales.

    PERSONAL_BACKUP_DIR=/ruta/respaldos-privados \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js reverificar-ensayo SHA256_DEL_ARCHIVO \
      3</ruta/llave-privada 4</ruta/lector-ensayo.json

SHA256_DEL_ARCHIVO debe sustituirse por los64 hex minúsculos previamente verificados. No se escribe archivo/llave/credencial desde esta orden. Autenticación usa authSource igual a la base aislada. No se admiten URI con credenciales, otros hosts/puertos, query/fragmento, nombres no dedicados ni NODE_ENV=production. No hay órdenes de restaurar/promover/reparar/borrar.

La salida es un informe agregado JSON o error genérico con código de proceso1; nunca incluye documentos, contraseña, llave ni URI. El resultado conserva habilitaProduccion:false y todos los límites de r223. La credencial del operador, archivo/llave y custodia deben prepararse y verificarse fuera de producción con acceso autorizado; esta documentación no acredita que existan o sean independientes.

## Aceptación e integración

| Criterio | Resultado y evidencia |
| --- | --- |
| Lector efectivo obligatorio | security/lectorRespaldoPersonal.service.js valida identidad/roles/privilegios presentes, recursos exactos de la base y solo acciones de lectura conocidas. Exige find/listIndexes para cada nombre, incluido guardia y cuarentenas, y listCollections de base. Escritura/administración incluso en otra colección, recursos globales/otra base, acciones desconocidas o cobertura incompleta rechazan. |
| Antes de datos | verificarEnsayoRestaurado conecta, ejecuta connectionStatus, comprueba permisos y solo después lee catálogo/índices/snapshot. Error o permiso inseguro cierra cliente y no abre sesión/consulta documentos. Su resultado añade privilegiosLecturaVerificados:true, sin certificar segregación independiente. Ya no basta confiar en que el llamador verificó roles. |
| Archivo auténtico y privado | archivoRespaldoPersonal.verificarEnsayoArchivado reutiliza lectura acotada del descriptor, NOFOLLOW/NONBLOCK, propietario/permisos/un enlace, SHA256, AES-GCM/manifiesto y comprobación del directorio. Pasa el Buffer cifrado al servicio; no expone payload descifrado ni relee archivo por una ruta distinta. Falla si no puede cerrar el descriptor del directorio. |
| Llave y credencial separadas | CLI mantiene FD3 para llave32 bytes y añade FD4 para JSON, archivo regular privado de1–4096 bytes. Lectura acotada con EOF y metadatos antes/después; rechazo de cambio, tamaño excesivo, enlace múltiple, otro propietario, permisos abiertos o estructura inválida. No usa stdin ni imprime secretos. |
| Cierre y memoria | Cierra FD3/FD4 y borra buffers mutables de llave/credencial; vacía campos del objeto auth al terminar llamada, también ante rechazo de archivo. JavaScript/driver pueden conservar copias de strings hasta GC; no se promete borrado seguro de memoria. Descriptor4 se intenta cerrar también si falló configuración/llave del modo nuevo; otros modos no lo consumen. |
| Compatibilidad | Capturar/verificar offline conservan contrato y error externo; export validarLectura de la herramienta sigue disponible como wrapper. Captura y reverificación usan la misma política, sin dependencia del servicio hacia CLI ni ciclos de imports. Formatos V1–V38 no se cambian; V36/37/38 siguen probados por r223. |
| Sin efectos financieros | Servicio/archivo/orden solo leen, salvo cierre de recursos y limpieza de buffers. No insertan ni actualizan documentos/guardia, no crean índices/roles y no reenvían Outbox. Igualdad del ensayo con el archivo no autoriza caja, gasto, acceso, suscripción ni producción. |

## Validación ejecutada

- Nueve pruebas nuevas: siete en test/finanzas-personales/reverificarEnsayoOperativoPersonal.test.js y dos en verificarEnsayoRestauradoPersonal.test.js. Incluyen orden/configuración cerrada, FD3/FD4 separados, credencial insegura/cambiada/extra/formato inválido, cierre tras fallos de llave/archivo, alcance inválido, archivo inseguro antes de Mongo y proceso CLI real que rechaza archivo inválido sin filtrar secretos.
- Servicio real con adaptador Mongo simulado comprueba rechazo de privilegios inseguros antes de cualquier catálogo/snapshot, cierres y fuentes intactas. Archivo privado/AES reales alimentan reverificación real hasta informe, sin modificar copia ni BSON. No se presenta el camino positivo como proceso CLI con Mongo físico.
- Dirigidas: reverificarEnsayoOperativoPersonal, verificarEnsayoRestauradoPersonal, respaldoOperativoPersonal y archivoRespaldoPersonal:36 aprobadas,0 omitidas/fallos/cancelaciones;4029.778878ms.
- Módulo completo:2399 casos,2390 aprobados,9 omitidos,0 fallos/cancelaciones;28899.247077ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2796.612838ms.
- Sintaxis del servicio/archivo/política/herramienta/helper y git diff --check aprobados. Local Node24.22.3, no prueba Node20/Render.
- Fixture Mongo autorizado ampliado: lector read debe obtener privilegiosLecturaVerificados:true y la credencial restauradora readWrite debe ser rechazada sin cambiar guardia. Marcador FP_REVERIFICACION_LECTOR_V2 preparado, NO ejecutado físicamente.

## Límites y bloqueos

El preflight refleja privilegios observados en la conexión; no impide cambios administrativos posteriores ni demuestra separación real entre personas/cuentas/llaves. Acepta acciones de lectura compatibles con el lector Mongo, incluso si el nombre del rol no es literalmente read; no confía en etiquetas para permitir escritura. No audita privilegios insert-only del historial productivo: eso sigue siendo prueba separada pendiente.

La herramienta inspecciona metadatos de descriptores ya heredados. El operador es responsable de abrir archivos privados correctos y proteger rutas/entorno; esto no demuestra custodia externa, confidencialidad de un host comprometido o borrado irreversible de strings. Archivo y destino se conservan ante fallo. No genera otra copia ni cumple retención independiente por existir localmente.

Conserva límites snapshot/catálogo/guardia de r223 y exige aplicación detenida. No habilita recuperación operativa, revoca sesiones, valida derechos actuales o reconcilia consumidores Outbox; ese procedimiento aún falta. No convierte bytes coincidentes en integridad monetaria/cadenas/anclas, recuperación garantizada ni certificación externa.

Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir), navegador/dispositivos según ACEPTACION_RECUPERACION_BROWSER_V81.md; #407/custodio/anclas/auditoría independientes reales; backup durable/retención/acceso/llaves y restauración aislada con RPO/RTO medidos; roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga y compatibilidad Node20/Render. Gates intactos.

## Publicación y siguiente paso

Código publicado e516078c95d85ca21a34d5a03e2d0c5869cf3a97, árbol9adb24aa4e493c958e151aa5cebea8d63d4cf932, padre2a8b20fd3f02bc298311030bb6698ff761da77a0. Once rutas personales; árbol remoto igual a git write-tree local. Ref actualizada expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las07:47:06 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. El checkpoint documental hijo conserva evidencia sin autoidentificarse: obtener SHA en HEAD de #389, cuyo padre es el código probado.

Revisar HEAD/base/instrucciones/CI en próxima ejecución. Ensayar herramienta y lector físico cuando el entorno lo permita. Continuar procedimiento posterior a cuarentena: identidad autorizada con sesiones previas revocadas, derechos verificados y Outbox reconciliado con consumidores/idempotencia, preservando fuentes. No promover por renombrado ni borrar guardia. Obtener evidencia externa e informe final antes de aceptación, integración y despliegue.

Solo GitHub personal; sin merge a feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa, continuidad sujeta a disponibilidad de servicios/próximas ejecuciones.
