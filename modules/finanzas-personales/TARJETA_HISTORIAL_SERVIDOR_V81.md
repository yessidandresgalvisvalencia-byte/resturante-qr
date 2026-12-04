# Tarjetas: referencias recuperables desde el servidor — V81, r189

## Estado revisado y decisión

3 de diciembre de 2026, Colombia. HEAD real de PR #389: `ede4ff4ad046771c7c2d81832f560bc5d65c7d21`; árbol `08f0eb69d54d5b90643faf4ed455e3492a5ea2a8`. Integración `integration/fp-hormiga-clasificacion-credito-v81`; base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #389 abierto/no fusionado; #407 es issue abierto/cuatro comentarios, no PR. Consulta Actions REST del HEAD sin filtro de evento: total_count0/workflow_runs[]. Causa no acreditada, no CI verde. Fetch HTTPS de ambas ramas y merge-tree contra base sin conflictos. Origin local era una copia antigua sin la base: se usó fetch HTTPS sin modificar origin ni ramas. Revisados README del proyecto/módulo, matriz, informe r188 e instrucciones; no AGENTS.md en checkout/ancestros consultados.

Un bloque funcional de lectura: recuperación de referencias y solicitudes originales de tarjeta desde el servidor, aunque se pierda la pestaña o no esté disponible el almacenamiento del navegador. Prioridad de conservación frente a la limitación explícita de r188. No implementa aún compensaciones de deuda/cupo ni cierre/adopción de pendientes. No repite compra/pago ni escribe caja, fuentes, control financiero, historial local o recibos.

## Criterios de aceptación implementados

1. GET autenticado por propietario JWT, sin usuario elegido en query/cuerpo. Solo acepta cursor despues de tipo string con formato de referencia; rechaza filtros, arrays, operadores y cursores inválidos antes del servicio.
2. Cada página consulta cinco recibos y un sexto para detectar continuación, ordenados por solicitudId con índice propietario/referencia y collation simple explícita. Cursor keyset, sin offset ni conteo que afirme totalidad. Identidad se copia antes de esperar índices/sesión.
3. Misma transacción snapshot/primary para recibos y sus fuentes. Antes de devolver cualquier fila verifica huella/cuerpo, hash, semántica exacta de deuda/caja, movimiento original y evento; también verifica el sexto recibo. Ausencia, corrupción, desorden, duplicados, dueño incorrecto o cierre fallido rechazan toda la página.
4. Lectura raw BSON acotada antes de deserializar: máximo seis documentos de1MiB, batch1, maxTimeMS5000 por consulta; fuentes conservan sus límites r187. Índices se exigen antes de sesión, no se provisionan ni reparan. Lecturas privadas conservan auth/entitlement/no-store del router.
5. UI consulta explícita de inicio/siguiente solo por GET, sin nuevas claves ni reenvío. Copia página antes de esperar hashes, valida hasta cinco filas/64KiB, orden/cursor y vínculo propietario/ruta/cuerpo/huella antes de dibujar el conjunto. Usa nodos/textContent y descarta respuestas de sesión/revisión anterior; doble clic no repite consulta en vuelo.
6. Error retira la página anterior de la vista, conserva cursor para reintentar la misma página siguiente; reinicio fallido no reutiliza cursor viejo. Limpiar sesión borra solo vista y estado de consulta. Verificar una referencia no crea ni libera pendientes, no modifica recibos locales y funciona sin leer/escribir storage.

## Contrato e integración

`GET /api/finanzas-personales/tarjetas/recibos?despues=tarjeta_...` devuelve ok/historial. historial contiene orden REFERENCIA_ASC, certificaEstadoActual:false, instantaneaEntrePaginas:false, filas de recibo resumido y solicitud original {path,body}, y siguiente (última referencia visible si hay sexta, null en otro caso). No expone fotos privadas de deuda/cuenta ni contexto de red sin resumir. No añade colecciones, índices, permisos ni dependencias.

`operacionTarjetaRecuperablePersonal.listar` reutiliza los verificadores de recibo/fuentes r187. `referenciaTarjetaValida` reutiliza el vínculo del control r188, sin cargar ni resolver el control. Formulario existente añade sección Buscar mis recibos en el servidor con conceptos/importes/fecha/tarjeta/cuenta/referencia/transacción/hash. Recursos control/tarjetas/main versionados juntos en HTML, sin modificar lógica empresarial.

Helper tarjetaControlAutorizado, ya conectado al fixture autorizado existente, añade listado propio/ajeno, cursor final, solicitud original y foto financiera sin cambios; marcador FP_TARJETA_HISTORIAL_SERVIDOR. Preparado, no ejecutado aquí contra MongoDB real. El simulador ahora aplica orden/límite antes de inyectar daños para probar paginación; no simula privilegios ni aislamiento físico.

## Verificación local

Catorce pruebas nuevas en tarjetaHistorialServidor.test.js: siete recibos y dos páginas tras pérdida del cliente; entrada estricta/propietario copiado; corrupción de recibo/Tx/evento/frontera; raw/capacidad/duplicados/orden/dueño/cierre; índice/red; opciones de cursor/índice/collation/snapshot; ruta HTTP/JWT/error privado; UI vacía/GET/paginación sin storage; vínculo de referencia sin liberar pendiente; rechazo íntegro de página/cuerpo/cursor; doble clic y respuestas de sesión anterior; retry de página/reinicio; copia durante hash; y storage inaccesible/concepto potencialmente XSS mostrado como texto. Ejecutan servicios y control reales con persistencia BSON/transacciones y DOM simulados.

Dirigidas con regresión r187/r188:45/45 aprobadas,0 fallos/omisiones/cancelaciones,1014.77426ms. Suite node --test test/finanzas-personales/*.test.js:2069 casos,2060 aprobados,9 omitidos,0 fallos/cancelaciones,22642.871114ms. npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1951.104004ms. Omisiones no equivalen a aceptación; tiempos locales no acreditan escala. No confundir integración preparada con Mongo real aprobado. Sintaxis y git diff --check sin errores. Un error inicial de sintaxis del archivo nuevo de pruebas fue corregido antes de las ejecuciones finales.

## Límites y aceptación global

La página es una observación histórica verificada contra fuentes existentes en esa instantánea. No acredita saldo vigente, historia completa, estado compensado ni autenticidad bancaria. Nuevas inserciones con referencia anterior al cursor pueden requerir consultar desde inicio; no hay una instantánea única entre páginas, marca global ni garantía de ausencia de truncamiento. Una fuente ausente/alterada bloquea la página; no se recrea ni se borra. Confirmar cero filas no certifica ausencia de todos los movimientos históricos.

Consulta del mismo MongoDB no es backup independiente, exportación cifrada, custodia ni recuperación garantizada. Recuperar referencias visibles no adopta solicitudes sin cuerpo ni cierra solicitudes sin recibo; el control conserva esos pendientes. No cambiar clave para salir de incertidumbre. Archivo/copia portable de tarjetas, retención/acceso/protección independientes y recuperación con verificación siguen pendientes.

CI exacta sin runs, bloqueo Mongo r172 (evidencias/MONGO_ARRANQUE_LOCAL_R172.json, exit100/open:Operation not permitted antes de conexión), #407/custodio/anclas/auditoría independientes reales siguen abiertos. No repetir idéntico arranque ni eludir permisos. Se requiere entorno autorizado/diagnóstico del operador, tres workflows/13jobs del SHA exacto con evidencia Mongo110/Chromium33 sin fallos/omisiones/cancelaciones. Node24/Mongoose9/driver7 locales no acreditan Node20/Render.

También faltan permisos/índices/validadores y credenciales admin/app separados en destino, backup durable completo/retención/acceso/restore aislado/RPO-RTO, históricos/migración, seguridad/concurrencia/carga, navegadores/dispositivos380/1280/Safari/compatibilidad operativa e informe final. No se inventa certificación ni recuperación garantizada.

## Siguiente paso recuperable

1. Revisar instrucciones/matriz/informes, HEAD/base/389/407/CI exacta y lease antes de modificar. Priorizar compensación de tarjeta coordinando deuda/cupo/caja y preservando originales; inventariar callers de aprobación/escritores para no aplicar reversos parciales o duplicar caja.
2. Cierre/adopción explícitos de solicitudes antiguas/no aplicadas con prueba propia; archivo y copia protegida de referencias/solicitudes/recibos, retención sin limpieza automática y verificación al recuperar.
3. Ejecutar helper autorizado y dispositivos reales; obtener evidencias externas y CI antes de aceptación global. Sin merge a feature/main ni Render parcial, Empresarial/Blushéa, datos reales, borrados/restores destructivos o costos nuevos. La tarea sigue activa con trabajo independiente.

## Publicación r189 — 3 de diciembre de 2026, 20:52 Colombia

Código `599c6b84efa902eb22d5d03e6c4d928fb7885c09`, padre `ede4ff4ad046771c7c2d81832f560bc5d65c7d21`, árbol `f9bd12a81605dba4f3c575860471c4ccf8e96036`. Los diez archivos del lote coinciden por árbol Git local/remoto. Publicación en integration/fp-hormiga-clasificacion-credito-v81 con expected_sha del padre y force:false, confirmada. Base feature/finanzas-personales permanece `652126a03f19fbec3c529cad1e84bff11cd3699e`.

Consulta REST Actions a las 2026-12-04 01:52:12 UTC (3 dic20:52:12 Colombia), SHA de código exacto sin filtro de evento: `{"total_count":0,"workflow_runs":[]}`. No es CI verde ni causa diagnosticada. Se genera checkpoint hijo solo documental; comprobar su HEAD y CI exacta al retomar. Pruebas y límites arriba; sin cambios de gates, merge final, Render ni datos reales. Siguiente bloque: compensación de tarjeta completa deuda/cupo/caja; no aplicar solo el reverso genérico de caja.
