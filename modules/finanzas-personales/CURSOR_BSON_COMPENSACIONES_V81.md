# Lectura de compensaciones por cursor BSON raw — r175

3 de diciembre de 2026 (Colombia), reloj11:54:55UTC /06:54:55Bogotá. Solo Finanzas Personales. HEAD remoto/FETCH_HEAD `a883bde5d8506146798982f83d5618cd3e547018`, árbol `51dc9e621e1e724f040b2286deb1aadbc3789843`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree de base/padre devuelve árbol del padre sin conflicto de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r174 revisados. Sin AGENTS.md en checkout ni ancestros consultados.

## Un bloque funcional de lectura acotada

r174 completó admisión/cota de retorno con BSON reconstruido, pero cargaba hasta10001 documentos antes de medir. Ahora el registrador y las consultas compensadas de período/caja comparten `leerCadenaBson` en bytesCompensacionPersonal.service. No se cambia historia para hacerla caber.

| Criterio de aceptación | Implementación |
| --- | --- |
| Ámbito y snapshot | Identidad string válida y sesión con transacción activa antes de consultar. Filtro nativo usuarioId exacto y comprobación del mismo propietario dentro de cada documento. |
| Cursor | Driver collection.find con raw:true, sort secuencia ascendente, hint usuarioId/secuencia, limit10001, batchSize1 y maxTimeMS5000. No hay fallback productivo a Model.find().lean() o toArray. |
| Medida | Sumar longitud de cada Buffer BSON entregado por el driver **antes** de deserializar. Máximo10000 documentos y16MiB por cadena. El documento que cruza capacidad no se deserializa ni se confirma un prefijo. |
| Tipos e identidad | BSON inválido, respuesta sin raw, ausencia de _id o propietario ajeno fallan cerrado. Se mide también _id y se separa del payload firmado, conservando hashes históricos. |
| Presupuesto de retorno | La medida raw se liga al array normalizado mediante WeakMap y alimenta las cotas/admisión/relectura r173–174. Propuestas y arrays no leídos por este cursor siguen cálculo BSON reconstruido; no se presentan como medida del servidor. |
| Cierre y fallos | Cerrar cursor disponible en éxito, exceso y error. Fallo de cierre invalida incluso una lectura completa; mensajes externos se redactan como503 aunque traigan statusCode422/503. Solo errores internos marcados conservan mensaje/código seguro. |
| Transacción | La relectura post-INSERT del registrador usa el cursor. Error/cierre fallido revierte evento/CAS y la transacción financiera del llamador. Consulta de caja no devuelve saldos/filas parciales ni escribe fuentes. |

Se mantiene la verificación de cadena completa, firmas/contenido, secuencia/cursor y estados compensados, y el CAS por propietario. El lector de bytes no sustituye esas validaciones ni autoriza dinero por sí solo. Los ensayos del lector con documentos de prueba no se presentan como prueba de integridad de toda una cadena; las fronteras con eventos/hash/registrador válidos se conservan en los casos r173–174.

## Integración y compatibilidad

`leerCadenaVerificada` del registrador y `consultarPeriodo`/`consultarCaja` emplean el mismo lector. Cubre las lecturas compensatorias de los flujos que pasan por ellos, incluido cálculo de caja; no se afirma cobertura de todos los lectores propios de auditoría u otras fuentes del módulo. La consulta de fuentes TransaccionPersonal conserva su límite5001 y todavía se materializa aparte: el cambio no limita por sí solo esa carga.

El máximo10000 está definido una sola vez en el servicio de bytes y lo comparten capacidad y consulta. La comprobación de conciliación de ci:personal que buscaba una declaración literal trasladada se actualiza para exigir valores runtime exactos10000/16MiB, enlace al lector, batch1, plazo5000 y ausencia de toArray. Se conservan sus comprobaciones de5000 fuentes y de las otras consultas de conciliación. No se desactiva ni relaja ningún gate.

Las fixtures se adaptan explícitamente en archivos de prueba mediante `helpers/cursorCompensacionFake.js`: convierten sus respuestas simuladas en Buffer BSON y simulan cursor/cierre. No se añade un camino alternativo productivo para hacerlas pasar. Constructor/hash/registrador/cálculo siguen siendo los reales; driver/servidor/CAS/rollback en estos ensayos son simulados.

Se mantienen la forma JSON de respuestas/rutas, hashes y almacenamiento, esquema, colecciones, roles/índices declarados, contrato3 de resumen, política29 o backupV35/48 y lecturaV34/47. El hint requiere el índice ya previsto por el esquema/provisión; si falta, falla la lectura, no lo crea con la credencial de aplicación. No hay migración, limpieza o nueva escritura de originales ni cambios de UI. Una representación BSON raw puede ocupar más que la reconstruida: inventariar históricos/reservas y comprobar compatibilidad real antes de liberar.

Entorno local observado: Nodev24.22.3, Mongoose9.11.4 igual al package-lock, driver MongoDB7.7.0. El código instalado del driver conserva raw mediante los bytes del documento; esto apoya compatibilidad de la API usada, pero no acredita conexión a Mongo ni compatibilidad operativa de Render/Node20. Esa evidencia sigue pendiente.

## Resultados locales

Once pruebas nuevas en `lecturaBsonCompensacion.test.js`:

- Rechazo antes de consultar sin identidad/snapshot activos.
- Raw BSON Double promovido a number conserva medida raw distinta de la reconstruida y el hash financiero válido.
- Cadena vacía conserva cero conocido y cierra.
- Fronteras10000/10001 y16MiB/byte adicional: el exceso se rechaza antes de deserializar un BSON deliberadamente inválido.
- BSON inválido, respuesta no raw, _id ausente o dueño ajeno sin prefijo confirmado.
- Errores externos de apertura/iteración redactados; cierre fallido invalida éxito y exceso.
- Cierre fallido tras INSERT revierte evento/cursor en el registrador simulado.
- Consulta de caja usa fuente propia, mantiene original/fecha del delta, sin escribir; fallo al cerrar no publica resultado y termina la sesión propia.

Archivo nuevo:11/11 aprobadas,0 fallos/omisiones/cancelaciones,1027.090023ms. Grupo dirigido de siete archivos (lector, bytes, filas, intención, registrador y contextos):72/72,0 fallos/omisiones/cancelaciones,10669.852147ms.

Suite completa `node --test test/finanzas-personales/*.test.js`:1876 casos,1867 aprobados,9 omitidos,0 fallos/cancelaciones,23434.50577ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1788.058826ms. Sintaxis de lector/registrador/consulta/helper y diff --check correctos. Omisiones externas no son aprobaciones; tiempos locales no son garantías de escala/latencia.

El helper Mongo `restauracionCajaAutorizada.js` obtiene capacidad mediante lector compartido y snapshot real, conserva casos de fuente/caja/replay/rollback y prepara un fallo de cierre del tercer cursor raw (después de insertar la restauración). Exige503, restaura método en finally y fotografía completa sin cambios. Marcador `FP_COMPENSACION_CURSOR_RAW`. **Preparado, no ejecutado en Mongo aquí**; no se acredita rol real o rollback distribuido a partir del mock.

## Límites de la protección

Los bytes raw son la representación BSON del documento recibida del driver, no tamaño de disco WiredTiger, índices ni bytes comprimidos del transporte. batch1 no impide recibir el documento que cruza el límite antes de rechazarlo. La deserialización puede ampliar memoria en JavaScript; se retiene la cadena admitida para verificarla. No hay garantía de memoria constante o tiempo total de CPU/red. maxTimeMS es plazo del servidor por consulta, no deadline global ni cancelación por desconexión HTTP.

Quedan fuentes originales/otros lectores y presupuesto global; no se afirma que toda consulta del módulo sea streaming. Históricos fuera de capacidad se conservan y requieren ampliación auditada o recuperación explícita en entorno autorizado. Saldo insuficiente, corrupción, red/índices/permisos y cambios de esquema también pueden bloquear restauración. Sin promesa de pérdida imposible ni recuperación garantizada. No se implementan reservas/aportes/liberaciones financieras de metas con este cupo de almacenamiento.

## Bloqueos y plan recuperable

Actions REST del padre exacto sin filtro de evento: `total_count:0,workflow_runs:[]`, causa desconocida. No hay dispatch nuevo disponible ni run exacto fallido para reintentar. CI remota pendiente. Exigir tres workflows/13jobs y Mongo110/Chromium33 del SHA publicado sin fallos/omisiones/cancelaciones, con marcadores recientes; no cambiar base/estado/gates para simular preparación.

Permanece el bloqueo Mongo según [evidencia r172](evidencias/MONGO_ARRANQUE_LOCAL_R172.json): arranque local auth/loopback terminó exit100/open:Operation not permitted antes de conexión. No se repitió el intento idéntico ni se alteraron permisos/aislamiento. Se necesita entorno autorizado capaz de arrancar mongod o diagnóstico del operador; no hay evidencia real de custodia, roles o backup/restore por ese intento.

1. Retomar con informe/matriz/instrucciones, HEAD/base,389/407 y CI exacta; lease y alcance personal. Ejecutar Mongo r170–175, validar raw/hint/roles/relectura y compatibilidad Node/driver/servicio/históricos con evidencia real.
2. Inventariar lectores restantes de eventos/auditoría y fuentes originales; extender lectura acotada/cierre seguro donde falte y verificar presupuesto total de transporte/CPU/red sin podas ni prefijos financieros confirmados.
3. Completar reservas/aportes/liberaciones financieras con cuenta propia, consentimiento/importes exactos, eventos append-only/recibos GET/idempotencia/transacción y serialización de todos los escritores de caja. Descontar disponible una vez sin reducir patrimonio por reserva ni inferir fondos de acumulados declarados.
4. Obtener UI380/1280/Safari/dispositivos/copia/archivo/recuperación reales; resolver #407/custodio/anclas/auditoría independientes, backups durables completos/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas ni costos nuevos. Sin certificaciones ni garantías absolutas inventadas.

## Publicación y checkpoint r175

Código `ee11d2723060476f150ccb9069c16f5a740f360b`; padre `a883bde5d8506146798982f83d5618cd3e547018`; árbol `9536786e081d457e15b5837c8307399d03738bd9`, idéntico al índice local probado. Dieciséis archivos personales explícitos; fast-forward con lease en integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre de2026 a12:03:41UTC /07:03:41Bogotá: Actions REST del SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultados/criterios/plan; su SHA se obtiene de HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir CI propia del checkpoint. Mongo EPERM/#407/custodia/operación siguen pendientes, sin Render ni datos reales. Siguiente: Mongo autorizado, lectores restantes/fuentes originales y presupuesto global; reservas/aportes/liberaciones financieras coordinadas con caja. Raw BSON no certifica tamaño de disco ni memoria constante del módulo.
