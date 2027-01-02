# Cierre verificable de intención de ciclo de tarjeta — backend r219

Corte: 5 de diciembre de2026, Colombia. Un bloque funcional de backend: resolver una solicitud de ciclo no aplicada mediante recibo append-only, consulta recuperable e impedimento de aplicación posterior. No se considera completo el flujo de interfaz ni la aceptación de producción.

## Estado e instrucciones revisados

HEAD real #389 `fb39fae9610f79be40b9b25656d215275343657b`, árbol `89d10cbc9e7eebcee8a7221b87c6c8edda0e0c90`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado; #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. No es CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz/r218, ciclo/recibo de tarjeta, cierre de transferencias, cursor/escritor compartido, política de privilegios/provisión, respaldo y fixtures. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal ya implementadas según antecedentes; no se repiten como trabajo nuevo.

Plan completado dentro de este alcance: colección protegida de cierres y cadena por usuario, cabeza separada en cursor existente, admisión/recibo/consulta/aplicación coordinados, endpoint autenticado de cierre, inclusión en respaldo/roles y ensayos normales/fallos. Interfaz de conservación/validación del nuevo recibo y ensayos físicos permanecen como siguiente bloque.

## Contrato y aceptación del bloque

| Criterio | Implementación y evidencia |
| --- | --- |
| Consentimiento y solicitud original | POST /tarjetas/compras o pagos/ciclo/:originalSolicitudId/cerrar-solicitud, con JWT propietario e Idempotency-Key ciclo_tarjeta_ estable. Body cerrado: confirmacionCierre:true, motivoCierre de8–240 caracteres, solicitud:{tipo,body}. Conserva ANULACION/RESTAURACION, confirmación, motivo, versionContexto y anulacionHash original cuando corresponda. Copia antes de await; no inventa clave/body nuevos. |
| Ausencia no equivale a cierre | GET de confirmación sin aplicación/cierre sigue404. Únicamente cerrar con consentimiento produce recibo noAplicada:true, afectaCaja:false, autorizaGasto:false, certificaEstadoActual:false y versión FP_CIERRE_CICLO_TARJETA_V1. No habilita aplicación pública financiera. |
| Original propio verificable | Requiere recibo original de compra/pago y fuentes/cadena financiera verificadas en snapshot. Cierres conservan hash del original y solicitud exacta; referencia ajena/ausente/contradictoria falla. |
| Append-only y control | Nueva fin_cierres_ciclos_tarjetas_personales_v1 con índices únicos usuario/solicitud y usuario/secuencia, guardas de UPDATE/DELETE/bulk/save histórico y política DB de aplicación find/insert/listIndexes. SHA256 encadenado y cabeza cierreTarjetaSecuencia/cierreTarjetaHash en CursorCompensacionPersonal. No añade eventos financieros cero ni usa Outbox mutable como prueba de no aplicación. |
| Coordinación transaccional | Cierre y aplicación usan serializarEscrituraFuente sobre el mismo cursor por usuario, dentro de snapshot/majority/primary. Insert del cierre y CAS de cabeza están en esa transacción; lectura posterior comprueba persistencia. Conflictos requieren consultar misma clave. Implementación preparada para MVCC; carrera física no acreditada aún. |
| Si ya se aplicó | Devuelve el recibo financiero exacto existente cuando coincide la solicitud; no agrega cierre contradictorio ni altera saldos. Si la clave identifica otros datos, rechaza. |
| Si se cerró | Replay exige misma solicitud y decisión de cierre; recupera mismo recibo. consultar por clave devuelve cierre verificado; aplicar con esa clave rechaza409 sin efectos, aun con contexto financiero distinto. Cierre de restauración obsoleta no restaura ni necesita inventar versión vigente. |
| Cadena íntegra o rechazo | Cada lectura de ciclo valida cierres del usuario, cabeza, continuidad, claves, contexto HTTP, fecha, originales y ausencia de aplicación contradictoria. Truncamiento, control parcial/hash o referencia alterada bloquean consulta/aplicación sin reparar. Captura por raw BSON, máximo1000 cierres/16MiB y64KiB por recibo; cursor acotado y cierre fallido rechazan. |
| Retención y capacidad | Índices únicos completos y ausencia de TTL exigidos antes de sesión; no hay poda/limpieza automática. Capacidad agotada rechaza nueva inserción422 y conserva1000 cierres; replay conocido sigue posible. |
| Recuperación ante fallos | Errores tras insert o CAS revierten el ensayo transaccional. Si falla cerrar sesión después de commit, el resultado queda incierto y puede recuperarse por GET. Ninguna respuesta de error se usa como prueba de no aplicación. |
| HTTP seguro | Endpoint usa identidad JWT, no acepta query, responde private/no-store y201 nuevo/200 previo. Errores internos ocultan detalles. Las rutas de confirmación existentes distinguen versión de recibo financiero frente a cierre. |

Ejemplo de body:
```json
{"confirmacionCierre":true,"motivoCierre":"Cerrar intención no aplicada","solicitud":{"tipo":"ANULACION","body":{"confirmacion":true,"motivo":"Motivo original conservado","versionContexto":"HASH_ORIGINAL_DE_64_HEX"}}}
```
El hash del ejemplo es un marcador, no un valor válido ni evidencia financiera.

## Respaldo y compatibilidad operativa

Respaldo actual V38 incluye68 colecciones/69 modelos clasificados (token reset efímero excluido);31 historiales protegidos y cuatro referencias de recuperación. La nueva colección se agrega al final, sin desplazar el alcance V1–V37. V37 sigue con67; no inventa cierres faltantes ni migra originales. Cursor antiguo sin ambos campos de cierre admite cadena vacía; control parcial o cadena sin cabeza falla. Solo primer cierre válido añade cabeza en transacción.

Provisión administrativa existente descubre el nuevo modelo y solicita colección/dos índices sin borrar documentos/índices. El servidor no los repara ni crea automáticamente: exigir provisión y privilegios reales antes de cualquier despliegue. No se ejecutó provisión en producción. Versiones antiguas no conocen cierres ni su cabeza: coordinar actualización de todos los escritores/lectores antes de habilitar el flujo final.

Ensayo simulado dirigido de captura/cifrado/descifrado/restauración:68 colecciones,11 documentos,46430 bytes; captura101ms, restauración49ms, edad59ms. BSON de cierre y cursor coincide con origen; destino queda VERIFICADO_EN_CUARENTENA con identidades/suscripciones/entitlement/Outbox segregados. No habilita producción, no certifica RPO/RTO, retención inmutable ni custodia independiente. Cifrado usa llave sintética de ensayo; no se conserva como credencial real.

## Pruebas realizadas

- Doce pruebas nuevas en cierreCicloTarjetaPersonal.test.js: compra/pago, confirmación404/cierre/GET/replay, aplicación previa, restauración no aplicada, solicitud cambiada/ajena, retry/rollback/CAS/cursor/session fallidos, manipulación/truncamiento, captura antes de await, acceso/TTL/índices, modelo/política, handler real, respaldo V38/V37 y capacidad1000.
- Dirigidas: node --test test/finanzas-personales/cierreCicloTarjetaPersonal.test.js test/finanzas-personales/cicloTarjetaPersonal.test.js test/finanzas-personales/tarjetaHistorialCiclo.test.js test/finanzas-personales/tarjetaRetencionRecibos.test.js test/finanzas-personales/respaldoTarjetaPersonal.test.js test/finanzas-personales/recuperacionCuarentenaPersonal.test.js:61 aprobadas,0 omitidas/fallos/cancelaciones;4709.105034ms.
- Módulo:2345 casos,2336 aprobados,9 omitidos,0 fallos/cancelaciones;23660.705156ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2674.106971ms.
- Sintaxis de servicios/rutas/helper y git diff --check aprobados. Se actualizaron contadores contractuales del manifiesto para V38/68 y se mantuvieron casos de rechazo de cobertura y lectura V37; no se debilitó gate.
- Fixture autenticado existente tarjetaControlAutorizado ampliado con cierre/GET/replay, rechazo nativo13 de UPDATE/DELETE, rollback tras insert y carrera cierre-vs-aplicación, marcador FP_CIERRE_CICLO_TARJETA. Está preparado, NO ejecutado en esta revisión; no abre conexión/provisiona/borra por su cuenta. Actualizada expectativa de versión del helper de backup a38.

Las pruebas ejecutadas usan servicios y handler reales con modelos/sesiones/DOM o destino Mongo simulados. No prueban MVCC, permisos físicos, base real, navegador físico ni Render.

## Límites y pendientes de aceptación

La interfaz/diario actual valida recibos financieros y no interpreta aún FP_CIERRE_CICLO_TARJETA_V1; conservará la intención bloqueada al recibirlo. Falta agregar confirmación específica de cierre, persistir decisión antes del POST, consultar primero el recibo propio y guardar/validar el cierre sin borrar la solicitud. Una resolución del backend no autoriza por sí sola Disponible Hoy. Deben actualizarse copia/importación/recuperación del diario y sesiones antes de contar el flujo de usuario como terminado.

Hashes/cabeza permiten detectar ciertas inconsistencias, no un atacante que pueda reescribir colección y control. La política declarada no acredita permisos físicos; faltan custodio/anclas/auditoría independientes reales. El mutex transaccional no protege versiones antiguas o escritores externos que lo omitan; verificar compatibilidad/inventario y carreras físicas. maxTimeMS es por cursor, no plazo global de la operación. Las referencias/cadenas son por usuario y acotadas, no prueba de historia completa.

Mongo autorizado sigue pendiente según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir ni eludir). Persisten CI exacta sin runs, #407, custodia/backup durable/retención/acceso/llaves/restauración aislada y RPO/RTO reales, roles/índices/validadores efectivos, históricos/migración, seguridad/concurrencia/carga/dispositivos y compatibilidad Node20/Render. Gates intactos; sin certificación externa ni garantía absoluta.

## Publicación y checkpoint

Código publicado `6d18e153f1d9b7529b1f2f6a996180a0eb60901c`, árbol `a3ed04222ea1227fa1d7b8c840821b5b2e05b3b9`, padre `fb39fae9610f79be40b9b25656d215275343657b`. Dieciocho rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las02:58:49 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva plan/evidencia/siguiente paso sin insertar su propio hash; consultar HEAD de #389. Solo GitHub personal; sin merge feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Verificar HEAD/base/CI e instrucciones. Integrar recibo de cierre en diario e interfaz personal con conservación de originales, decisión estable/confirmación, GET primero, acuse persistido, reintento/idempotencia y aislamiento de sesiones; ampliar copia/importación y pruebas de fallo de almacenamiento/respuesta perdida. Ejecutar fixture Mongo autorizado cuando exista acceso y evidencias independientes #407/backup-restore antes de aceptación global/integración/despliegue. Tarea activa, continuidad sujeta a servicios/próximas ejecuciones.
