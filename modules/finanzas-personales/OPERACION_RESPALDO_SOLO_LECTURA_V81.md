# Herramienta operativa de respaldo personal — r201

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: comandos explícitos de captura/archivo con credencial de solo lectura y verificación offline de un SHA conocido. No instala tareas, restaura bases ni despliega servicios.

## Estado inicial e instrucciones

HEAD real de #389 `70b9290b12a58f59d18e8d5272ade2d5a04f4727`, árbol `2bace2e2f3d798c5dd7154cdc04a2a0bbc8b433a`, igual al índice local. Rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`; abierto/no fusionado, mergeable:false. No se supone vigente 649ccda. #407 es issue abierto con cuatro comentarios revisados, sin nueva evidencia de cierre. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz, r200, servicios de archivo/captura y fixture autorizado. Sin AGENTS.md encontrado en checkout; siguen las instrucciones del usuario. Fechas/condiciones de gastoInteligentePersonal constan resueltas en antecedentes, sin repetir trabajo. Plan: dar una interfaz operativa al archivador, exigir credencial segregada sin escritura, recibir llave sin argumentos/logs, integrar y probar fallos, dejar evidencia y pendientes versionados.

## Criterios implementados

| Criterio | Comportamiento/evidencia |
| --- | --- |
| Catálogo de comandos cerrado | tools/respaldoPersonal.js acepta solo capturar --confirmar-captura o verificar seguido de SHA256 minúsculo de64 caracteres. Argumentos adicionales, rutas como hash, restaurar/borrar y captura sin confirmación fallan antes de conectar. No llama herramientas administrativas ni instala cron. |
| Configuración separada | PERSONAL_BACKUP_MONGO_URI/DB/DIR/RETENER_HASTA explícitos; no toma URI de aplicación/provisión como fallback y rechaza coincidencia literal. Base no administrativa; retención futura ISO canónica en captura. No exige Mongo para verificar offline. |
| Destino de conexión acotado | Solo mongodb+srv con TLS sin opciones de degradación o mongodb a127.0.0.1:27018 para ensayo. Base explícita en path debe coincidir. Otros formatos, hosts de ensayo, puertos o TLS desactivado/inseguro se rechazan. No infiere una configuración de producción. |
| Privilegios efectivos antes de capturar | connectionStatus/showPrivileges exige autenticación/roles verificables, recursos exclusivamente de la base esperada y acciones de lectura conocidas. Rechaza insert/update/remove, DDL, administración, globales, otras bases y acciones desconocidas. Cada colección requiere find/listIndexes y la base listCollections. Un nombre de rol por sí solo no aprueba. |
| Llave por descriptor heredado | fd3 debe ser archivo regular de32 bytes, propietario UID actual,0600 y un enlace. Se lee con posiciones explícitas, sin stdin ilimitado, argumentos ni variable con el contenido de la llave. Se cierra antes de conectar; no se cierra otra vez después de que Mongo pueda reutilizar fd3. El Buffer propio se llena de ceros al salir, también por fallo de lectura/operación. |
| Conservación y acuse | Usa capturarYArchivar/verificarArchivo de r200 y sus rechazos de sobrescritura, cifrado autenticado, permisos privados y fsync. Cierra Mongo aun por fallo; si cierre falla no emite éxito y conserva archivo completo, si ya se creó. stdout contiene únicamente recibo JSON en éxito; stderr solo código genérico en fallo, con exitCode1. No revela URI, privilegios, usuarios, llave o rutas en errores. |

La lista de lectura contempla listSearchIndexes para compatibilidad con el rol read, según [documentación oficial de MongoDB](https://www.mongodb.com/docs/manual/reference/built-in-roles/?deployment-type=self), consultada el4 de diciembre de2026. No habilita crear/modificar/eliminar índices. La compatibilidad física del rol concreto se confirma con su respuesta efectiva; acciones futuras desconocidas requieren revisión y fallan cerradas.

## Uso por un operador autorizado

Desde raíz del repositorio, usando variables configuradas en un gestor de secretos y un descriptor heredado abierto de forma segura:

```bash
node modules/finanzas-personales/tools/respaldoPersonal.js capturar --confirmar-captura 3< /ruta/privada/llave-separada
node modules/finanzas-personales/tools/respaldoPersonal.js verificar SHA256_DEL_RECIBO 3< /ruta/privada/llave-separada
```

Los nombres son ejemplos, no rutas existentes. Reemplazar SHA por el hash real del recibo. El shell/gestor debe abrir fd3 de una llave autorizada; no imprimirla ni poner su contenido en historial de comandos. Verificar acceso y retención separados antes de usar datos reales. El programa no crea ni guarda llaves, ni usa dotenv para buscar otras credenciales. No invocar main dentro de un servidor que use fd3 para otro recurso: es una entrada de herramienta operativa con ese descriptor reservado.

| Variable | Alcance |
| --- | --- |
| PERSONAL_BACKUP_DIR | Ambos comandos: carpeta absoluta privada0700 existente, según r200. |
| PERSONAL_BACKUP_MONGO_URI | Solo captura: credencial dedicada de lectura; nunca compartir la de aplicación/administración. |
| PERSONAL_BACKUP_DB | Solo captura: base personal explícita igual a la del path de URI. |
| PERSONAL_BACKUP_RETENER_HASTA | Solo captura: ISO UTC canónica futura. Declaración de retención, no política de borrado. |

El receipt incluye el SHA del archivo que debe conservarse fuera del entorno con evidencia y acceso apropiados. Una nueva captura genera otro paquete/IV: tras respuesta perdida no inventar el hash ni asumir que no se archivó; localizar/verificar los archivos conservados. No borrar objetos parciales para forzar reintento. La verificación offline no aplica efectos financieros ni activa una base restaurada.

## Pruebas y resultados

- node --test test/finanzas-personales/respaldoOperativoPersonal.test.js test/finanzas-personales/archivoRespaldoPersonal.test.js test/finanzas-personales/recuperacionCuarentenaPersonal.test.js —25/25 aprobadas,0 omisiones/fallos/cancelaciones;1548.883911ms.
- node --test test/finanzas-personales/*.test.js —2208 casos:2199 aprobados,9 omitidos,0 fallos/cancelaciones;26530.134892ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3062.16711ms.
- node --check de herramienta/fixture y git diff --check aprobados.

Siete pruebas nuevas: configuración/URI/TLS, privilegios y cobertura, captura con Mongo simulado y archivo real, fallos de conexión/auditoría/cierre sin captura o falso éxito, descriptor inseguro, cierre único y Buffer propio cero. Un proceso Node real ejecuta verificar offline con fd heredado y archivos cifrados sintéticos; confirma recibo/exitCode y ausencia de secretos en fallos de llave/argumentos. El fixture de respaldo autorizado prepara la validación del lector Mongo real y FP_RESPALDO_SOLO_LECTURA_V1, NO ejecutado aquí. Las primeras pruebas del harness VM omitían URL y comparaban objetos de distintos contextos; se corrigió el harness y se reportan solo resultados finales. No se alteraron gates/workflows.

## Límites reales

No se ha conectado a Mongo real ni usado credenciales o datos de usuarios. La captura probada emplea driver simulado; solo la verificación offline/archivado usan procesos y archivos físicos de ensayo. La comparación literal de URI evita reutilización accidental evidente, pero no acredita identidades independientes si una misma credencial se expresa distinto. La auditoría de acciones reduce privilegios efectivos; no demuestra custodia separada, controles del administrador ni permisos futuros. El proceso no puede impedir que un administrador conceda privilegios después de la comprobación.

El Buffer propio de llave se limpia como defensa en profundidad; JavaScript/crypto/OS pueden conservar copias en memoria y no se certifica borrado seguro de toda memoria. El archivo de llave debe tener custodia separada real; fd3 no garantiza por sí solo que no esté junto al backup. Un URI SRV válido no acredita TLS/roles/índices y compatibilidad del entorno real sin ensayo. El formato de conexión local es intencionalmente restringido; otros despliegues privados requieren revisión explícita, no fallback inseguro.

La herramienta no programa copias, compra almacenamiento, cambia permisos, borra, restaura, publica mensajes ni habilita producción. Aplican límites de captura/cuarentena y filesystem de r198–r200. fsync local no acredita retención WORM ni backup independiente. No usar disco efímero de Render como única copia. Sin evidencia de retención/acceso/llaves/custodio independientes ni RPO/RTO medidos de producción.

Persisten CI exacta sin ejecuciones; Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir); roles/índices físicos; #407/custodio/anclas/auditoría independientes; backup durable y ensayo aislado con métricas reales; históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. No se desactiva la tarea: hay trabajo independiente pendiente.

## Siguiente paso recuperable

Ejecutar captura/archivo/verificación/restauración en el entorno de prueba autorizado y almacenamiento independiente existente, contrastar identidad/roles/retención/acceso/llaves y medir recuperación sin datos reales. Obtener CI exacta y evidencia de #407. Continuar procedimiento posterior a cuarentena para sesiones/derechos/consumidores y cierre explícito de solicitudes no aplicadas con exclusión atómica/recibo recuperable antes de admisión pública.

Sin merge a feature, cambios main/Empresarial/Blushéa, despliegue Render ni costos nuevos. Publicación GitHub se verifica separada de despliegue y aceptación final.

## Publicación verificable

Código `660392512712a7b3fe65e5f1ce0e42f3b8c93f7a`, árbol `2fef7fa6cdbd009d9c8b34d07dde6b1e2d10b833`, hijo directo de `70b9290b12a58f59d18e8d5272ade2d5a04f4727`. Seis archivos del lote coinciden con el árbol local completo. Ref actualizada con expected_sha y force:false; #389 permanece abierto/no fusionado sobre rama/base personales verificadas.

A las08:46:03 Colombia del4 de diciembre de2026, Actions REST del SHA publicado sin filtro de evento devuelve `total_count:0`, `workflow_runs:[]`. No hay CI verde exacta; causa no demostrada. Este informe se publica como checkpoint documental hijo del código probado; su SHA se obtiene en HEAD de #389 y su padre identifica el código. Antes de continuar verificar HEAD/árbol/CI/pendientes de nuevo. Sin aceptación final ni despliegue Render.
