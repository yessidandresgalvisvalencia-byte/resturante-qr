# Matriz ejecutable de lectores de diario y copia V81 — r257

11 de diciembre de 2026, Colombia. Solo Finanzas Personales. Entrada `5b6629df942619b81a3734f13cad9664d95e6653`, árbol `a5992e0473927a4a31728016055aa838f43115c5`, CI48853075511 success. PR389 abierto/no fusionado, integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales; base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. Instrucciones/README/continuidad/matriz/#407/cuerpo/cuatro comentarios revisados sin evidencia independiente nueva; sin AGENTS.md local. gastoInteligentePersonal.service.js conserva horizonte futuro/compra estricta ya resueltos. No repetir visor r256 ni presentar los perfiles abstractos r254 como ejecución de binarios.

## Bloque y criterios de aceptación

Un bloque de herramienta offline verificable: ejecutar las fuentes JavaScript exactas de lectores históricos de restitución contra diarios/copias sintéticos, documentar compatibilidad e incompatibilidad y conservar los originales. No cambia comportamiento financiero de la aplicación ni autoriza rollback.

1. Catálogo versionado con repositorio, ruta, commit completo, objeto Git blob SHA1 y SHA256. Dos fuentes históricas conservadas literalmente como .js.txt; la tercera referencia verifica el archivo actual del lector contra el commit de entrada. Fuente descargada mediante GitHub a SHA exacto y blob contrastado con el árbol Git remoto. No se resuelve una rama móvil en tiempo de ejecución.
2. Antes de ejecutar: catálogo estricto, rutas permitidas, identificadores/orden únicos, archivo regular y máximo128KiB, comparación de SHA256 y objeto Git. Un cambio de bytes, origen o ruta produce fallo, sin matriz parcial. Actualizaciones futuras del lector/helper requieren revisar catálogo y procedencia antes de cambiar sus huellas; no renovarlas automáticamente para volver verde.
3. Ejecutar tres referencias de lector en realms VM de Node separados, sin require/process/fetch expuestos, con generador de código deshabilitado y plazo de carga1s. Solo callbacks de almacenamiento Map privado y SHA256 del harness; ninguna API HTTP/MongoDB. La VM NO es un sandbox de seguridad para código hostil: solo se ejecutan estas fuentes conocidas con huellas fijadas, no archivos arbitrarios del usuario.
4. Siete fixtures sintéticos fijos: raízv1 con confirmación, raízv1 con cierre, raízv2 con archivo mixto, archivo ausente, archivo adulterado, propietario ajeno y recibo manipulado. Veintiuna lecturas comprueban resultado esperado y cero escrituras, con fotografía/hash anterior igual al posterior. No filtrar campos, convertir formatos ni quitar archivos para hacer compatible un lector anterior.
5. Tres copias AES generadas por el lector actual y helper criptográfico fijado; nueve cruces de apertura/instalación en Map vacío. Donde el lector acepta, TODOS los registros quedan PENDIENTE hasta GET, conserva la fuente exacta y reimporta idempotentemente. Rechazo deja destino vacío. Las instalaciones solo escriben Map sintético, nunca archivos de usuario ni DB. No se ejecuta GET ni POST. El helper de copia corresponde explícitamente al commit de entrada; no se afirma haber ejecutado helpers antiguos.
6. Informe JSON con hashes de artefactos/fixtures/cifrado, versiones de Node/V8, lecturas, cruces, resultados y límites. CoincidenTodos significa coincidencia con resultados esperados, incluyendo rechazos; NO significa todos compatibles. Siempre autorizaRollback/Migracion/Despliegue=false y certificaAplicacionCompleta/EstadoProductivo=false.
7. CLI normal/fallos, conservación de fuentes y pruebas de contrato. Añadir compatibilidad/** a los filtros push/pull_request del workflow V81 para que cambios exclusivos de catálogo/artefactos también disparen verificaciones; sin cambiar jobs, cuotas, skips ni timeouts. Confirmar CI del SHA exacto y checkpoint versionado.

## Referencias y alcance ejecutado

Archivo original: public/finanzas-personales-restitucion-v81.js.

| Referencia | Commit | Blob Git | Diario v1 válido | Archivo v2 válido y su copia |
|---|---|---|---|---|
| r251 | 7fe24a8bd29e1f51834858463044227ca643df9b | d8b2ba2a22abd2df1ec06a580006b9da842551cd | Acepta | Rechaza conservando |
| r252 | 7caad0bec88a80a9ca555a047505b79e7bdb679c | e69d1f4a7d781ebd4507c5770b1348e1969f07e1 | Acepta | Acepta; copia pendiente |
| entrada r256 | 5b6629df942619b81a3734f13cad9664d95e6653 | e69d1f4a7d781ebd4507c5770b1348e1969f07e1 | Acepta | Acepta; copia pendiente |

r252 y la entrada r256 tienen exactamente el mismo blob de este lector, no necesariamente la misma aplicación. Fuente antigua .txt idéntica a bytes del repositorio; sin cambios de estilo ni código en ella. Catálogo contiene SHA256 completos y el helper public/finanzas-personales-diario-portable.js del commit de entrada, blob9a35e986d63e3aa2126b4910d93ec0ea230c91cb.

Ejecución reproducible de solo lectura desde la raíz del repositorio:

```sh
node modules/finanzas-personales/compatibilidad/matrizDiarioV81.cjs
node --test test/finanzas-personales/matrizArtefactosDiarioV81.test.js
```

El CLI escribe JSON en stdout, no instala ni repara datos. Fallo de catálogo/bytes/resultados sale1 con error genérico y sin informe parcial. Archivo cifrado aleatorio cambia su hash entre ejecuciones por sal/IV; cada informe liga el hash concreto al cruce que ejecutó. Los fixtures y huellas de entradas son estables.

## Evidencia inicial y límites

13 pruebas nuevas aprobadas;21 lecturas y9 cruces con resultados esperados y originales intactos. Verificación local completa y CI/SHA/jobs definitivos se registran en el checkpoint de esta ejecución. No Mongo local ni conexión productiva.

Esto ejecuta módulos JavaScript concretos bajo Node, NO aplicaciones/bundles completos, navegadores antiguos, service workers, paquetes instalados, móviles físicos ni servidores Render. No demuestra matriz completa de otros diarios, libros, copias o DB ni compatibilidad de APIs/escrituras/migración. La independencia de custodia/retención y la protección de catálogo no se resuelven con huellas dentro del mismo repositorio; un adversario que cambie código/catálogo/artefactos requiere control externo para ser detectado. No se afirma recuperación garantizada.

El rechazo de r251 ante v2 confirma que un retorno de versión no puede ignorar archivos conservados. No borrar archivos, retirar campos ni reescribir recibos para regresar de versión. Conservar copia, intención y evidencias originales, y resolver el retorno solo con matriz completa y revisión operativa independiente.

#407/custodio/anclas reales/backup independiente completo/retención/acceso/llaves/RPO-RTO reales/permisos e índices productivos/migración/compatibilidad operativa/carga/rendimiento causal/auditoría independiente y aceptación manual/dispositivos/Safari siguen pendientes. Dos moderadas dev y --enforce exit1 conservados; gates intactos. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos/nuevos servicios/cambios de plan. GitHub publicado no equivale a Render desplegado/verificado.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; ampliar matriz a otros diarios/artefactos exactos y al backend/cadena V81 con dependencias identificadas, y cubrir confirmaciones históricas pendientes. No sustituir evidencia de artefacto por perfil abstracto ni declarar cubierta toda la aplicación. Tarea activa.

## Verificación publicada r257

Fuenteecafc942eeb58acf1ac196b2e318ae9c15adb29f/árbol24b4ff6c035fcd139e28666d270f6d8748745c4a publicada con lease.13 nuevas/13 dirigidas aprobadas; local módulo2671:2662 aprobadas/9 omitidas y ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. CI48863513029/48863513043 success12/12 en intento1 del SHA exacto; sin repeticiones ni cambios de gates/cuotas/timeouts. Matriz21 lecturas/9 copias confirmada en Node20.20.2, huella catálogo cfd39e97cada0d81e7bed531d036821acae1ab517d000729f4adefa212c629e4; informe local completo identifica Node24.24.0/V8. CI módulo2662/9, núcleo85 y contratos61 aprobados. Regresiones Chromium16/16 (390/768/1440); HTTP/Mongo112/112 en100633ms y navegador/backend33/33 en111538ms de120000ms,0 fallos/canceladas. Copia de regresión68 colecciones/194 documentos/267030bytes;3 vínculos protegidos/1 legado,18 propietarios/saldo cuentas41566minor intactos. Captura146ms/restauración1260ms/edad1403ms; custodiaIndependiente=false/rpoProduccion=false. No acredita estabilidad, carga, dispositivos físicos ni recuperación productiva.

[Evidencia estructurada e informe local completo](evidencias/MATRIZ_ARTEFACTOS_DIARIO_R257.json). Completa la evidencia inicial del plan anterior y distingue runtime local de CI. Sin repetición del SHA ni modificación de gates/cuotas/timeouts. SHA/CI del checkpoint documental descendiente en historial/PR, sin cambios funcionales respecto de la fuente verificada.

#407/custodio/anclas reales/backup independiente completo/retención/accesos/llaves/RPO-RTO reales/roles e índices productivos/migración/compatibilidad de otros diarios/libros/APIs/backend/dependencias/carga/rendimiento causal/auditoría independiente y aceptación manual/dispositivos/Safari mantienen bloqueo de liberación. Dos moderadas dev y --enforce exit1 pendientes; gates intactos. VM no es sandbox para código hostil; catálogo/artefactos en mismo repo no acreditan custodia independiente. No retirar archivos/campos ni recalcular historia para regresar a r251. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos servicios/cambios de plan. GitHub publicado no equivale a Render desplegado/verificado. Tarea activa.
