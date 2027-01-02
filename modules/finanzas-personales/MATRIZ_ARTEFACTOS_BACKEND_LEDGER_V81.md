# Matriz ejecutable de adaptador, cadena y cálculo V81 — r258

11 de diciembre de 2026, Colombia. Solo Finanzas Personales. Entrada `2808d1e15cb75c40d1b9d9985864e7d9ee931911`, árbol `bc17564c54c8d8d8ac06172e2638ba4fe23ff3e6`, CI48864704507 success. PR389 abierto/no fusionado: integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales; base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. Instrucciones, README raíz/módulo, continuidad, matriz, #407/cuerpo/cuatro comentarios y CI revisados sin evidencia independiente nueva; sin AGENTS.md local. gastoInteligentePersonal.service.js conserva horizonte futuro/compra estricta ya resueltos. No repetir la matriz del diario r257 ni tratar perfiles abstractos como ejecución de artefactos.

## Bloque y criterios de aceptación

Un bloque de matriz backend offline: ejecutar adaptador de documento persistido, verificador de cadena y proyección C2 de tres conjuntos exactos de fuentes con sus dependencias propias. El hallazgo esperado es operativo: lectores previos pueden rechazar contexto nuevo o aceptar documentos ignorando campos. Esto NO habilita retorno de versión ni cambia el comportamiento financiero productivo.

1. Conservar fuentes literales de r252 `7caad0bec88a80a9ca555a047505b79e7bdb679c`, r253 `3e6ab21b8ec8f7a61858e03e10915cfcffc505b3` y entrada r257 `2808d1e15cb75c40d1b9d9985864e7d9ee931911`. Catálogo identifica ruta original, commit, Git blob, SHA256 y bytes. Descarga GitHub por commit completo; contraste de cada blob con árbol remoto.21 referencias deduplicadas en12 fuentes .js.txt por SHA256, sin cambiar un byte.
2. Cierre de dependencias propias6/7/8 módulos según versión: cadenaEventosV81, proyeccionLedgerV81, fechaPersonal, contextoAuditoriaPersonal y dominios restitución/cierre; r253 añade dominio base y la entrada añade formatoLedgerV81. Un lector antiguo no recibe helpers nuevos ni stubs. Imports relativos se resuelven solo contra los archivos de su conjunto. Imports externos permitidos: node:crypto, node:net y Mongoose real.
3. Los tres commits tienen el mismo package-lock Git blob `9f96289ee76cee475eb89dfaafd8944c764f7165`, contrastado con árboles remotos y bytes locales. Verificar SHA256/blob del lock y Mongoose runtime9.13.4, igual a la versión resuelta por ese lock, antes de ejecutar. Registrar Node/V8/Mongoose y los imports observados. No se afirma haber auditado byte a byte todos los módulos transitivos instalados: npm ci de CI y su lock se identifican, no sustituyen revisión independiente del suministro.
4. Catálogo estricto, identificadores/rutas/archivo por huella únicos, capacidad128KiB por fuente y archivo regular. Verificar TODOS los bytes y dependencias antes de ejecutar; también contrastar los ocho archivos actuales de entrada para impedir atribuir un lector cambiado al commit anterior. Error => salida1 genérica sin matriz parcial. No actualizar huellas automáticamente para hacer pasar CI.
5. Realm VM Node separado por conjunto, módulos CommonJS exactos y cache local, sin process/fetch/fs en sus imports. Deserializar fixtures dentro del mismo realm para conservar semántica real de Object/Date. Plazo de evaluación1s, generación de código deshabilitada. La VM NO es sandbox contra código hostil: solo admite fuentes conocidas fijadas; Mongoose/builtins son dependencias reales del proceso. No admitir archivos arbitrarios ni credenciales del usuario.
6. Trece fixtures sintéticos independientes de los escritores de aplicación;39 cruces. Construcción explícita del formato canónico/SHA256 de eventos de prueba. Cubren base legada,10+20=30 centavos con contexto, restitución/cierre contextual, entero muy superior a MAX_SAFE, campo futuro, alias discordante, importe fraccionario inválido, hash roto, dueño ajeno, corrección huérfana, restitución con anulación falsa y cadena vacía. Verificar hashes ANTES de C2. C2 se evalúa contra propietario del fixture, sin cuenta/caja productiva.
7. Registrar por fila huella de entrada, resultado real, esperado, cantidades exactas como texto y coincidencia. `ACEPTA_OMITIENDO_CAMPO` se registra como hallazgo peligroso, nunca como compatibilidad conservadora. Vacío es SIN_EVIDENCIA. CoincidenTodos incluye los rechazos/hallazgos esperados; no significa que todos los lectores sean aptos. Siempre autorizaRollback/Migracion/Despliegue=false y certificaServidorCompleto/EstadoProductivo=false.
8. Conservar entradas, catálogo y fuentes literalmente; CLI solo stdout, sin conexión Mongo, HTTP, migración, reparación, escritura de usuarios o efectos de caja. Pruebas normales/fallos/CLI/dependencias, suite completa, CI del SHA exacto y checkpoint versionado. El filtro compatibilidad/** ya añadido en r257 cubre estos nuevos artefactos sin cambiar workflows/gates/cuotas/timeouts.

## Matriz resumida y ejecución

| Caso | r252 | r253 | Entrada r257 |
|---|---|---|---|
| Base legada, restitución/cierre contextual, entero grande | Acepta con C2 exacto | Acepta con C2 exacto | Acepta con C2 exacto |
| Base contextual10+20 centavos | Rechaza hash | Acepta:30 | Acepta:30 |
| Campo financiero futuro / alias de identidad discordante | Acepta omitiendo campo | Acepta omitiendo campo | Rechaza formato |
| Dueño ajeno, importe inválido, hash roto, corrección huérfana, restitución falsa | Rechaza | Rechaza | Rechaza |
| Sin eventos | Sin evidencia | Sin evidencia | Sin evidencia |

El mismo módulo C2 tiene blob374025aa22fa993f939beb78a38acd97a0b66ca1 en los tres conjuntos; el adaptador/cadena y los helpers contextuales cambian. La diferencia no se deduce solo de un perfil: se ejecutan estos archivos concretos. El saldo de referencia es del libro V81 sintético, separado de caja/Disponible Hoy. La aceptación de un campo ignorado no autoriza usar ese lector con documentos extendidos.

Desde la raíz del repositorio:

```sh
node modules/finanzas-personales/compatibilidad/matrizBackendV81.cjs
node --test test/finanzas-personales/matrizBackendArtefactosV81.test.js
```

El JSON incluye catálogo, fuentes/imports/runtimes y39 resultados, sin originales reales. Quince pruebas nuevas aprobaron inicialmente. Verificación completa local, SHA, CI/jobs y métricas definitivas se añadirán al checkpoint. Sin Mongo local.

## Límites y siguiente paso

Solo adaptador/cadena/C2: no se ejecutan router/JWT, persistencia/escritor/transacciones, selector/recibos del servidor, índices/roles, binarios completos de Render, navegadores/service workers ni todos los diarios/copias. No se verifican cabezas Mongo ni anclas externas aquí. Aceptación global, migración y operación productiva continúan pendientes. El paquete externo se identifica por versión/lock, sin certificar todos sus bytes transitivos; runtimes local y CI se informan por separado.

Fuente y catálogo en el mismo repositorio no son custodia independiente. Un adversario que controle ambos requiere revisión/anclas externas; no se afirma inmutabilidad absoluta, cifrado de datos productivos ni recuperación garantizada. No retirar contexto/archivos/campos ni recalcular hashes del historial para hacer compatible un artefacto anterior.

#407/custodio/anclas reales/backup independiente completo/retención/acceso/llaves/RPO-RTO reales/permisos e índices productivos/cobertura de escrituras/migración/compatibilidad operativa/carga/rendimiento causal/auditoría independiente y aceptación manual/dispositivos/Safari siguen pendientes. Dos moderadas dev y --enforce exit1 se conservan; gates intactos. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos/nuevos servicios/cambios de plan.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; ampliar compatibilidad a persistencia/lecturas/cabezas con conjunto y dependencias exactos y otros diarios, y completar confirmaciones históricas pendientes con intención/clave/recibo recuperable. No declarar cubierta toda la aplicación. GitHub publicado no equivale a Render desplegado/verificado. Tarea activa.

## Verificación publicada r258

Fuented7236f339191bbbf612e478a7924a03e3dd296dd/árbolcb9b97e660fa44982deed45542a4dd7b5e7905d0 publicada con lease.15 nuevas aprobadas; local módulo2686:2677 aprobadas/9 omitidas y ci:personal353:349 aprobadas/4 omitidas,0 fallos/canceladas. CI48872287219/48872287239 success12/12 en intento1 del SHA exacto; sin repeticiones ni cambios de gates/cuotas/timeouts.39 cruces confirmados en Node20.20.2/V8 11.3.244.8-node.38/Mongoose9.13.4, catálogo183b5ec692857c7e728b56476059fc10a6039885278cb91cd916cf3d02e1d28c; informe local completo distingue Node24.24.0/V8. CI módulo2677/9, núcleo85 y contratos61 aprobados. Regresiones Chromium16/16 (390/768/1440); HTTP/Mongo112/112 en78047ms y navegador/backend33/33 en96087ms de120000ms,0 fallos/canceladas. Copia de regresión68 colecciones/194 documentos/267030bytes;3 vínculos protegidos/1 legado,18 propietarios/saldo cuentas41566minor intactos. Captura97ms/restauración1074ms/edad1190ms; custodiaIndependiente=false/rpoProduccion=false. No acredita estabilidad, carga, dispositivos físicos ni recuperación productiva.

[Evidencia estructurada e informe local completo](evidencias/MATRIZ_ARTEFACTOS_BACKEND_R258.json). Completa la evidencia inicial del plan anterior y distingue runtimes local/CI. Sin repetición del SHA ni cambios de gates/cuotas/timeouts. SHA/CI del checkpoint documental descendiente en historial/PR, sin cambios funcionales respecto de la fuente verificada.

#407/custodio/anclas reales/backup independiente completo/retención/accesos/llaves/RPO-RTO reales/roles e índices productivos/cobertura completa de escrituras/migración/compatibilidad de persistencia/cabezas/APIs/otros diarios/carga/rendimiento causal/auditoría independiente y aceptación manual/dispositivos/Safari mantienen bloqueo de liberación. Dos moderadas dev y --enforce exit1 pendientes; gates intactos. Fuentes propias exactas/lock/versiones no certifican todos los bytes transitivos ni servidor completo; VM no es sandbox para código hostil. Catálogo/artefactos en mismo repo no son custodia independiente. No quitar contexto/campos/archivos ni recalcular historia para volver a lectores antiguos. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos servicios/cambios de plan. GitHub publicado no equivale a Render desplegado/verificado. Tarea activa.
