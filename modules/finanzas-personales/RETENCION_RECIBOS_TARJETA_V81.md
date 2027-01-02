# Retención sin TTL de recibos de tarjeta en caliente — r217

Corte: 5 de diciembre de 2026, Colombia. Un bloque funcional de protección de información: el flujo recuperable de tarjeta rechaza un catálogo que permita caducar sus recibos, aunque sus dos índices únicos continúen correctos.

## Estado revisado y plan

HEAD real #389 `3138dec2fa38cb589ffb257a1dcb1730f7395186`, árbol `8fac413ba6b1f5fce1e81a622336de8829df646b`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado. #407 es issue abierto; cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]. No acredita CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz/r216, gastoInteligentePersonal y antecedentes, diario y servicios de ciclo/recibo de tarjeta, resolución de retiros y cierre de transferencias. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas futuras/importe exacto de ingreso y evaluación estricta de compras ya implementados: no se repiten como trabajo nuevo. Cierre consentido de intenciones de ciclo de tarjeta no aplicadas sigue pendiente; exige recibo protegido y serialización con aplicación, no basta un404 ni Outbox mutable.

Hallazgo: exigirIndices del recibo comprobaba usuario/solicitud y usuario/transacción usando indiceExacto, que rechaza TTL solo sobre cada índice candidato. Un tercer índice TTL sobre fecha podía coexistir con ambos únicos correctos y la admisión en caliente lo aceptaba. El recibo conserva evidencia necesaria para reintentos, integridad y recuperación; su caducidad no es admisible.

Plan completado: exigir catálogo array coherente y ausencia de expireAfterSeconds en cualquier índice de fin_recibos_tarjetas_personales_v1; conservar únicos existentes; reutilizar la misma admisión en altas/lecturas/ciclos; comprobar rechazo previo a fuentes, rutas HTTP y conservación de datos con modelos/sesiones simulados. No crear, borrar ni reparar índices automáticamente.

## Criterios de aceptación y resultados

| Criterio | Evidencia |
| --- | --- |
| TTL adicional rechazado | 0,3600,2147483647 y metadatos inválidos null/string en expireAfterSeconds rechazan503 aun manteniendo ambos únicos. El cero no se trata como falso. |
| Alta/replay sin efectos | COMPRA y PAGO normales crean un recibo y permiten replay sin duplicar. Si luego se observa TTL, alta/replay fallan antes de startSession; no cambian caja, deuda, recibos, transacciones, Outbox o control. |
| Consultas no certifican parcialmente | consultar/listar/previsualizarAnulacion rechazan503 antes de abrir sesión o leer fuentes. Estado/historial/recibo de ciclo heredan la misma comprobación. No entregan éxito ni prefijo financiero bajo catálogo inseguro. |
| Ciclos coordinados | Aplicación nueva y replay interno de ciclo bloqueados; prueba sobre un ciclo previamente aplicado preserva cadena/cursor/saldos/recibos completos. Aplicación pública continúa sin habilitar. |
| Catálogo no verificable | null, objeto, filas nulas/no objeto, índices ausentes o fallo al listar índices fallan cerrados; error interno no expone URI/secretos. |
| Compatibilidad | Índice adicional ordinario de consulta sigue permitido. Volver a observar catálogo seguro permite consultar el mismo recibo sin reiniciar, recrear datos ni reponer saldos. El test cambia su adaptador simulado; no ejecuta DDL de reparación. |
| HTTP | Siete handlers reales de alta/confirmación/historial/previsualización/estado y confirmación de ciclo devuelven503 con solo ok:false y error; sin recibo, cifras o decisión parcial. JWT sigue siendo fuente de propietario. |

## Pruebas ejecutadas

- Nuevas:5 aprobadas,0 omitidas/fallos. Ejecutan servicios y handlers reales con persistencia/sesiones simuladas, incluidos COMPRA/PAGO, catálogo normal/TTL/corrupto, aplicación/replay y conservación integral.
- Dirigidas: node --test test/finanzas-personales/tarjetaRetencionRecibos.test.js test/finanzas-personales/tarjetaRecuperable.test.js test/finanzas-personales/tarjetaHistorialServidor.test.js test/finanzas-personales/tarjetaPrevisualizacionAnulacion.test.js test/finanzas-personales/cicloTarjetaPersonal.test.js test/finanzas-personales/tarjetaHistorialCiclo.test.js:77 aprobadas,0 omitidas/fallos/cancelaciones;5002.369408ms.
- Módulo completo:2326 casos,2317 aprobados,9 omitidos,0 fallos/cancelaciones;26798.518766ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3132.226097ms.
- node --check de servicio/test y git diff --check aprobados. Alcance y árboles se verifican antes de mover rama con lease.

## Límites, datos y bloqueos

Detección en admisión, no prevención del proceso TTL de MongoDB ni garantía de conservar un recibo ya caducado. Un administrador que cree/cambie un TTL después de la comprobación puede afectar la colección; se requieren permisos efectivos separados y monitoreo administrativo. No hay bloqueo de DDL entre inspección y transacción. Un503 no repara índices ni recupera datos ausentes. No se instala un TTL para probar, ni se borra o modifica dato real.

La comprobación agregada se limita a esta colección de recibos; no certifica retención de todas las fuentes/base ni historial completo. Se conservan controles existentes de otros dominios. Sin nuevas colecciones, índices, permisos, backup/versiones, migraciones, API/UI ni gates. La eliminación lógica/anulación y restauración financieras siguen siendo sus flujos explícitos e idempotentes; no se reinterpretan como limpieza.

Mongo autorizado continúa pendiente según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted), sin repetir ni eludir. Estos ensayos no acreditan TTL físico, replica set, roles DB, navegador/dispositivo o producción. CI exacta sin ejecuciones; #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves y restore aislado-RPO/RTO reales, históricos/migración, índices/roles efectivos, seguridad/concurrencia/carga/dispositivos y compatibilidad Node20/Render pendientes. Sin certificación externa.

## Publicación y checkpoint

Código publicado `6378826f192898aa506178a340e0c1dda5a822b4`, árbol `a36bbf900040866dc7d0d3a5a20dd3c201ed74c2`, padre `3138dec2fa38cb589ffb257a1dcb1730f7395186`. Cuatro rutas personales; árbol remoto igual a git write-tree local. Actualización con expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las00:49:39 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva plan/evidencia/siguiente paso sin insertar su propio hash; consultar HEAD de #389. Solo GitHub personal, sin merge feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Verificar de nuevo HEAD/base/instrucciones/CI. Continuar recibo de cierre explícito de intenciones de ciclo de tarjeta no aplicadas y recuperación posterior a cuarentena, conservando originales y autorización del dueño. Preparar/verificar evidencias físicas en Mongo autorizado sobre retención y privilegios sin instalar TTL que pueda caducar historial. Validar dispositivos y obtener evidencia independiente #407, backup/restore e informe final antes de integrar o desplegar. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
