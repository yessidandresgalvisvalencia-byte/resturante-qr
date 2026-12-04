# Tarjetas: copia cifrada y recuperación del diario local — V81, r190

## Estado y alcance

3 de diciembre de 2026, Colombia. PR #389 abierto/no fusionado, HEAD real `69cb7c9a7c9793937a226d71cd502207b3ff9369`, árbol `d0f4632d3d490cd9b8a14269517a174d23606c7c`; integración `integration/fp-hormiga-clasificacion-credito-v81`. Base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios, no PR. Actions REST del HEAD sin filtro de evento: total_count0/workflow_runs[]. Causa no acreditada. Fetch HTTPS ambas ramas y merge-tree sin conflictos; índice local coincide con árbol del padre. Revisados README proyecto/módulo, matriz r189, informe de historial, instrucciones y código contable; no AGENTS.md encontrado en checkout/ancestros consultados.

Un bloque funcional de conservación: exportar una copia cifrada de solicitudes/recibos de tarjeta y recuperarla en otra pestaña vacía, preservando originales y referencias. Los recibos importados deben contrastarse por GET propio antes de nuevas mutaciones/Disponible Hoy. No modifica registros financieros, movimientos, deudas, cupos, saldos ni recibos del servidor; no despliega. Archivo/rotación de páginas y compensaciones completas de tarjeta siguen pendientes.

## Criterios de aceptación e implementación

1. Paquete FP_TARJETAS_PORTABLE_V1/SOLO_TARJETAS ligado a dueño. Conserva literalmente controlOriginal y recibosOriginal del estado local actual. Hasta100 solicitudes/100 recibos, página de recibos1MiB y paquete2MiB; verifica estructura, claves, cuerpos, huellas, identidad y coincidencia pendiente/recibo. No omite otros flujos: rechaza exportar si el control contiene pendientes ajenos a tarjetas o solicitudes sin cuerpo verificable.
2. Exportación requiere sesión estable y ninguna operación activa/instalación incierta/recibo importado pendiente de contraste. Relee control, recibos, marca y revisión después de awaits. Usa el cifrado existente de diario: AES-256-GCM, sal16bytes e IV12bytes aleatorios, PBKDF2-SHA256/600000 iteraciones, frase16–256caracteres; no se persiste la frase. La copia cifrada no sustituye el recibo del servidor.
3. Importación exige propietario, paquete y plan exactos, confirmación humana y destino vacío. No mezcla ni reemplaza control/recibos existentes. Marca INCIERTA antes de instalar; conserva el paquete original en clave separada, verifica escritura/readback de cada clave y comprueba cambios externos. Pasa a INSTALADA solo al completar y verificar. Los fallos conservan lo escrito; reintentar la misma copia completa su instalación, no borra para reparar.
4. Reimportar la misma copia instalada no reabre solicitudes ni reinicia verificaciones. Comprueba que pendientes originales sigan presentes o tengan su recibo conservado; contradicción exige revisión. Fallos incluso después de escribir la última marca no pierden el control cargado ni requieren sobrescribir originales. Cambios externos al final impiden declarar éxito y se conservan.
5. Estado financiero y admisiones normales/cierres explícitos bloquean por instalación incierta o recibos importados sin contrastar. La recuperación de pendientes mantiene clave/cuerpo, sin reenviarlos automáticamente. Consultas GET siguen disponibles. Un404, respuesta inválida o recibo distinto no desbloquea nada.
6. UI personal añade descarga, frase, archivo e instalación confirmada; limpia frase/archivo al terminar o cambiar sesión y descarta resultados tardíos. Cada recibo local tiene botón de contraste GET contra su ruta original. Solo acepta respuesta ok y recibo exactamente vinculado al original; no crea nuevas claves, no envía otro pago y no afirma saldo actual. El contraste puede resolver también su pendiente conservado después de guardar recibo.

Control añadido en finanzas-personales-control-mutaciones.js: extraerTarjetas, planRecuperacionTarjetas, recuperarTarjetas, estadoCopiaTarjeta y confirmarTarjetaGuardada. Claves locales de marca/original con prefijo gruk.fp.tarjetas.recuperacion.v1:usuario; recibos/control conservan formatos r188. La vista reutiliza finanzas-personales-diario-portable.js sin cambiar su criptografía. HTML carga control/tarjetas/main con versión20261203-copia-tarjeta-v81. No se modifican lógica empresarial, auth, esquemas, índices, gates ni dependencias.

Helper tarjetaControlAutorizado, ya conectado al fixture autenticado, prepara instalación en Map vacío y contraste de recibo Mongo propio, estado bloqueado/desbloqueado y foto financiera intacta; marcador FP_TARJETA_COPIA_RECUPERABLE. No se ejecutó aquí con Mongo real.

## Verificación

Doce pruebas nuevas en tarjetaCopiaRecuperable.test.js: cifrado real WebCrypto/recuperación literal de pendiente y terminal; frase/archivo/usuario/diario incorrectos; cuerpos/huellas/recibos/duplicados/capacidad; destino ocupado/plan obsoleto/otra copia; fallos antes/después de cada escritura con reintento; bloqueo de mutaciones/cierres y contraste exacto; no reapertura tras resolver pendiente; carrera de sesión/destino durante hash; no omisión de otros flujos/operación activa; cambio externo en última escritura; UI descarga/importación/GET con backend real y BSON/transacciones simulados sin efecto financiero; y404/recibo ajeno/archivo tardío de otra sesión. DOM y descarga usan fixture/callback, no un navegador real.

Dirigidas node --test tarjetaCopiaRecuperable/tarjetaRecuperableFrontend/tarjetaHistorialServidor:41/41 aprobadas,0 fallos/omisiones/cancelaciones,2463.588529ms. Suite completa node --test test/finanzas-personales/*.test.js:2081 casos,2072 aprobados,9 omitidos,0 fallos/cancelaciones,22538.510561ms. npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,2835.296957ms. Sintaxis y git diff --check correctos; tiempos locales no acreditan escala y omisiones no acreditan aceptación.

Una prueba inicial de sesión no vigente detectó que el helper debía retornar antes de leer recibos; se corrigió el rechazo temprano sin escribir. Criterios globales pendientes: pruebas locales/simuladas y helper preparado no equivalen a CI, permisos Mongo reales, descarga en navegador ni dispositivo aprobado.

## Por qué no se aplica todavía un reverso de tarjeta

Inspección de compensarMovimientoPersonal: la caja genérica ya rechaza GASTO con impactoCaja:false/medioPago:CREDITO y pagos PAGO_DEUDA. No se retiró ese bloqueo. RestauracionMovimiento también exige flujo específico para pagos. Por tanto no se cuenta una compensación de tarjeta como implementada.

Para completar el ciclo sin reversos parciales hay que coordinar recibo original r187, cadena/evento, deuda, cupo real y cuenta dentro de la misma transacción y con serialización común. Pago puede haber incrementado cupo solo parcialmente por el tope: si estaba4990/5000, un pago100 libera10 de cupo, no100. La compensación debe usar el delta efectivo conservado, no inferirlo del importe ni restaurar una foto antigua sobre operaciones posteriores. Debe rechazar saldo/cupo fuera de rango y conservar evidencia/retorno idempotente.

EventoCompensatorio admite actualmente versiones1–7; originalDesdeFuente/estadoCompensado/capacidadRetorno y consultaCompensada.proyectarCaja tienen contratos que no describen todavía todos los efectos de tarjetas. Antes de habilitar cualquier ruta hay que diseñar y validar el enlace de recibo/deuda/cupo, preservar hashes históricos, reservar capacidad de restauración y actualizar todas las proyecciones/reconstrucción de caja. Los originales anteriores sin recibo confiable requieren revisión, no inventar deuda/fecha/cupo.

## Límites y pendientes

Copia del estado local actual, no exportación completa de MongoDB, otros diarios, archivos previos ni cadena de instalaciones. Conservar también el archivo fuente anterior. Capacidad finita; no archiva ni limpia para liberar espacio. SessionStorage/originales locales pueden perderse con la pestaña o datos del navegador. Perder frase/archivo puede impedir abrir la copia; no hay garantía de recuperación. Clave separada dentro de sessionStorage no es respaldo independiente. La descarga implementada y pruebas con callback no demuestran que el usuario conserve una copia fuera del dispositivo.

No se importan solicitudes antiguas sin cuerpo ni se cierran solicitudes sin recibo. El helper cliente contrasta vínculo/formato y confía en endpoint autenticado; no recalcula evidencia privada ni acredita anclas independientes. Importar/cifrar/localmente validar no confirma movimiento ni saldo. Hash local y cifrado no sustituyen permisos del servidor, custodia ni consentimiento.

Sigue pendiente CI exacta (sin runs; causa no diagnosticada), Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json: exit100/open:Operation not permitted antes de conexión; no repetir idéntico ni eludir permisos), #407/custodio/anclas/auditoría independientes reales. Exigir tres workflows/13jobs y Mongo110/Chromium33 del SHA exacto sin fallos/omisiones/cancelaciones; Node24/Mongoose9/driver7 locales no acreditan Node20/Render.

Backups durables completos/retención/acceso/credenciales admin-app separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE de historial e índices/validadores reales, históricos/migración, seguridad/concurrencia/carga, navegadores/dispositivos380/1280/Safari y compatibilidad/informe final permanecen pendientes. No hay certificación ni recuperación garantizada.

## Próximo bloque y checkpoint

1. Retomar instrucciones/matriz/informes, HEAD/base/389/407/CI exacta y lease; implementar ciclo de tarjeta completo con deuda/cupo/caja y proyecciones compatibles según requisitos anteriores. Inventariar callers de aprobación/escritores y cubrir concurrencia/idempotencia/rollback; no habilitar un reverso parcial.
2. Archivo finito sin pérdida para recibos de tarjeta y cierre/adopción de solicitudes sin cuerpo/no aplicadas con evidencia propia. Contrastar siempre recibos recuperados antes de asesoría, no borrar para salir de bloqueo.
3. Ejecutar fixture Mongo autorizado y descarga/restauración/dispositivos reales; obtener evidencia externa de custodia/backups/roles y CI. Tarea activa con trabajo independiente; sin merge a feature/main, Render parcial, Empresarial/Blushéa, información real, operaciones destructivas ni costos nuevos. Publicación/SHA/árbol se registran en checkpoint hijo.

## Publicación r190 — 3 de diciembre de 2026, 22:00 Colombia

Código `06368c4cbe18dd6816457bcff30bca1f8c6e3d48`; padre `69cb7c9a7c9793937a226d71cd502207b3ff9369`; árbol `434694e5c061356c27a8b0bc60115117da91444d`. Los siete archivos del lote coinciden por árbol Git local/remoto. Publicación confirmada en integration/fp-hormiga-clasificacion-credito-v81 con expected_sha del padre y force:false. Base feature/finanzas-personales permanece `652126a03f19fbec3c529cad1e84bff11cd3699e`.

Actions REST sin filtro de evento para el SHA de código, consulta2026-12-04 03:00:30 UTC (3 dic22:00:30 Colombia): `{"total_count":0,"workflow_runs":[]}`. No es CI verde ni causa diagnosticada. Se genera checkpoint hijo exclusivamente documental; verificar su HEAD/CI exacta antes de retomar. Gates intactos, sin merge final ni Render. Las pruebas locales y sus omisiones/límites constan arriba; Mongo autorizado/dispositivos/custodia externa pendientes. Próximo: ciclo completo de tarjeta con deuda/cupo efectivo/caja y proyecciones compatibles, sin reversos parciales.
