# Auditoría de anclas con cursor BSON — V81, r176

## Corte y alcance

3 de diciembre de 2026, Colombia. Padre remoto comprobado `af125f1dfa11042ab4f2a0917dcfa4cf7f863ed7`; árbol `0088dd277176cfc77773b7a452de9b89e2ab05b3`. PR #389 abierto, sin merge, rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones y matriz revisadas; sin AGENTS.md encontrado en checkout/ancestros. Fetch confirma el padre y merge-tree contra base no presenta conflictos. El SHA publicado se registra en checkpoint descendiente para evitar autorreferencia.

Un bloque funcional: `auditoriaAnclaCompensacionesPersonal.service.js` deja de materializar toda la cadena mediante Mongoose antes de medirla y usa `leerCadenaBson`. Mantiene verificación de documentos, cadena completa, cursor y firma Ed25519 contra el ancla obtenida por adaptador confiable del servidor. No configura un custodio de producción ni modifica fuentes/eventos/caja. `certificaCustodiaIndependiente:false` incluso con firma válida.

## Criterios de aceptación del bloque

- Leer únicamente propietario solicitado, en snapshot primario activo, cursor nativo raw con índice usuario/secuencia, batch1, límite10001 y maxTimeMS5000. Máximo admitido10000 documentos y16MiB de BSON recibido, antes de deserializar el documento que excede; no confirmar prefijos.
- Cerrar cursor disponible en éxito/error y finalizar sesión propia. Cierre fallido impide confirmar validez. Error de capacidad del lector se informa `LIMITE_VERIFICABLE_EXCEDIDO`; otros errores se redactan como `LECTURA_LEDGER_NO_DISPONIBLE`, incluso si el error externo aporta statusCode422. Sin fallback a lectura materializada.
- Conservar detección de alteración financiera, cursor incoherente, cadena vacía y truncamiento coherente frente a ancla posterior. No escribir o mutar datos financieros, ni convertir simulación criptográfica en evidencia independiente.
- Integrar fixtures existentes y preparar prueba Mongo con cursor real y fotografía de invariantes. Diferenciar preparación de ejecución acreditada. Documentación, pruebas y publicación con lease, CI del SHA exacto pendiente hasta observar runs aprobados.

## Implementación y evidencia

El lector compartido conserva BSON raw, dueño y contexto; devuelve payload sin _id para el hash. El auditor captura sus errores solo alrededor de la lectura; conserva el verificador criptográfico y la sesión snapshot, sin alterar contratos de firma ni gates. La fixture antigua usa un adaptador raw exclusivamente de pruebas y declara transacción activa.

Nueve pruebas nuevas en `test/finanzas-personales/anclaCursorRawPersonal.test.js`: firma válida con BSON Double, fila10001 tras10000 eventos válidos sin confirmar prefijo, exceso de bytes, cierre fallido, apertura/iteración con error externo422 y mensaje privado redactado, dueño/contexto inválidos, alteración/cursor incoherente, truncamiento coherente y cadena vacía. Prueban cero escrituras, buffers originales intactos y cierre/finalización según escenario. Son simulaciones del driver/sesión y firmas locales reales sobre datos sintéticos, no prueba de Mongo ni custodio independiente.

Suite completa `node --test test/finanzas-personales/*.test.js`:1885 casos,1876 aprobados,9 omitidos,0 fallos/cancelaciones,25484.475697ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3577.930076ms. Las omisiones no acreditan aceptación. Grupo dirigido de cuatro archivos (auditor raw, compatibilidad de auditoría, verificador criptográfico y lector BSON):34/34 aprobados,0 fallos/omisiones/cancelaciones,5343.493365ms. Sintaxis del auditor/helper y git diff --check correctos. Publicación se añade al checkpoint.

Helper `test/finanzas-personales/helpers/anclaCompensacionesAutorizada.js`: marcador `FP_ANCLA_COMPENSACIONES_CURSOR_RAW`; envuelve únicamente durante la auditoría el cursor nativo real, cierra y luego simula error. Exige resultado no disponible, independenciafalse, cursor cerrado y fotografía fuentes/eventos/cursor/cuentas/outbox sin cambios. Restaura método en finally y conserva las pruebas de ancla antigua, truncamiento y recuperación del fixture. **Preparado, no ejecutado en Mongo aquí**. Las alteraciones administrativas originales del ensayo pertenecen exclusivamente a su entorno sintético aislado; ninguna ejecución contra producción.

## Inventario y límites

Lectores completos de cadena compensatoria identificados: registrador/relectura posterior al INSERT, consulta compensada de caja/período y ahora auditoría de anclas usan el lector raw compartido. Esto no cubre todas las consultas del módulo. `reciboRevisionTrabajoPersonal.service.js` consulta un subconjunto de hashes con Mongoose y requiere revisión propia de cantidad/bytes; las consultas exists no verifican una cadena completa. Fuentes originales/legadas/cuentas/préstamos y presupuesto global permanecen pendientes. Un lector nativo de transacciones deberá respetar select:false de auditoría/cifrado/keyVersion y proyección autorizada; no sustituirlo ingenuamente exponiendo campos.

Raw BSON mide documento codificado recibido del driver, no disco WiredTiger/índices/transporte comprimido. batch1 recibe el documento excesivo antes de rechazarlo; la cadena admitida se retiene para verificarla y puede ampliar memoria al deserializar. maxTimeMS no es deadline global de CPU/red ni cancelación HTTP. No se garantiza memoria constante o recuperación de cualquier histórico. Datos fuera de capacidad se conservan; necesitan inventario y ampliación auditada, nunca poda automática o prefijos confirmados. No son reservas financieras de ahorro.

## Bloqueos y siguiente paso recuperable

Actions REST exacto del padre, sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; no hay dispatch nuevo disponible ni run exacto fallido que reintentar. No cambiar base/estado/gates para forzar apariencia de CI. Se exige CI remota del SHA publicado (tres workflows/13jobs, Mongo110/Chromium33 sin omisiones y marcadores recientes) antes de aceptación final.

Mongo local sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100, open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos. Hace falta entorno autorizado capaz de iniciar mongod o diagnóstico del operador. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan Node20/Render ni permisos/índices reales.

1. Retomar instrucciones, este informe/matriz, HEAD/base/389/407 y CI exacta; verificar lease sin ejecución concurrente. Ejecutar helpers Mongo pendientes r170–176 y comprobar raw/hint/cierre, índices, roles, históricos y compatibilidad operativa reales.
2. Revisar recibos por subconjunto y fuentes originales con proyección privada, admisión de todos sus escritores y presupuesto global; impedir que nuevas fuentes queden ilegibles sin borrar originales.
3. Completar reservas/aportes/liberaciones financieras coordinadas con todos los escritores de caja, autorización, importes exactos, eventos append-only, recibos, idempotencia y transacción; no inferir fondos del acumulado declarado ni duplicar descuentos de disponible.
4. Resolver #407 con custodio/anclas/auditoría independientes reales, backups durables independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga/UI380-1280/Safari/dispositivos y verificación final trazable.

Aceptación global pendiente; tarea activa con trabajo independiente. Sin integración a feature/main ni Render, cambios Empresarial/Blushéa, datos reales, borrados, costos nuevos o certificaciones inventadas. Publicado en GitHub no equivale a desplegado/verificado en producción.

## Publicación y checkpoint r176

Código `6635862e054527764dc27ee236b25607abc8362d`, padre `af125f1dfa11042ab4f2a0917dcfa4cf7f863ed7`, árbol `8da37202568896d22a3ec683820283eb6bf27852` idéntico al índice local probado. Seis archivos personales explícitos, avance fast-forward con lease en rama de integración; PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a12:53:48UTC /07:53:48Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. No hay CI remota verde acreditada. Checkpoint documental descendiente conserva esta evidencia; su SHA se obtiene de HEAD remoto/mensaje del commit, exigir su propia CI. Continúan Mongo autorizado/#407/custodia/operación pendientes, sin Render. Siguiente bloque: recibos por subconjunto/fuentes originales con privacidad/admisión coordinada; reservas financieras de metas pendientes, no confundir con cupo BSON de retorno.
