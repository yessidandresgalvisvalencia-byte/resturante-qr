# Simulación de aporte a meta con Disponible Hoy verificado — V81, r180

## Estado y alcance

3 de diciembre de 2026, Colombia. Padre remoto `1ef29db98d053632084d2cde2870d044dcc4de25`, árbol `61a64fe3426530344313e88ffe23dae8fe2e03f7`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones, matriz y checkpoint r179 revisados; no AGENTS.md encontrado en módulo/checkout/ancestros. Fetch confirma padre; merge-tree contra base sin conflictos. SHA de publicación en checkpoint descendiente.

Un bloque funcional completo de simulación, con servicio determinístico, GET protegido, interfaz de metas y pruebas. Permite comparar un importe explícito con Disponible Hoy dentro del mismo snapshot de la meta. **No implementa aportes, reservas o liberaciones financieras reales.** No hay INSERT/UPDATE/DELETE, cuenta vinculada, transferencia, disminución del patrimonio/caja ni modificación del acumulado declarado. El usuario no confirma una operación financiera al simular; no se crea solicitud pendiente/idempotency key.

## Criterios de aceptación

1. Solo dueño JWT y meta propia gestionada/activa/no retirada con versión vigente. Rechazar identidad/meta/versión/importes ambiguos, decimales, fuera de rango o campos extra; capturar primitivas y Date antes de await. Falta de meta404/versión o estado409 sin consultar panel si falla la precondición.
2. Meta/contexto de historial y Home.obtenerEnSesion comparten una sesión snapshot primaria y el mismo corte. Reutilizar íntegramente disponibleConversacional.validar: conciliación, obligaciones, compromisos detallados, corte/fórmula/importes y fecha futura estricta con importe del próximo ingreso. No calcular cupo alternativo ante evidencia incompleta.
3. Simular resta exacta con BigInt y salida de enteros seguros en PESOS_ENTEROS/COP, unidad actual de Home. No convertir acumulado declarado ni ingresos previstos en dinero recibido o reservado. Pendiente declarado se informa aparte; superar ese pendiente no crea o elimina fondos. Cero conocido distinto de importe desconocido/null.
4. Disponible insuficiente muestra faltante exacto y no un saldo negativo presentado como dinero disponible; evidencia incompleta devuelve FALTAN_DATOS con importes de capacidad null. Todo resultado mantiene soloLectura/simulacion true, afectaCaja/autorizaGasto/autorizaAporte/creaReserva/cuentaVinculada false. Sin decisión de cuenta, transferencia, GMF o costos bancarios reales.
5. GET estricto/no-store/rate limit existente y autenticación personal; cuerpo o filtros de saldo/dueño no aceptados. Errores privados redactados y cierre de sesión fallido invalida resultado. UI usa texto seguro, máximo6 líneas/una acción, solo GET y controles accesibles. Cambiar sesión, lista, importe o consulta invalida respuesta tardía; conservar importe ante error.
6. Validar normal/fronteras/fallos/integración/interfaz, preparar ensayo Mongo autorizado sin atribuir ejecución, documentar límites y publicar solo personal con lease/árbol exacto. Mantener CI/gates de despliegue completos.

## Implementación

`simulacionAporteMetaPersonal.service.js` verifica meta/versiones mediante cicloMeta.contexto y Home en la misma transacción de lectura. El validador de Disponible Hoy existente conserva todos sus bloqueos. Calcula capacidad restante/faltante con BigInt; no reduce el colchón recalculándolo como si se hubiera gastado efectivo. Representa únicamente el escenario de apartar el importe del disponible ya calculado, sin costo de traslado conocido. Retorna identificadores/corte/versión/importe explícitos y campos públicos mínimos, nunca originales/cadena/auditoría.

`simulacionAporteMetaPersonal.handler.js` expone `GET /metas/:id/simulacion-aporte?montoMinor=...&versionMeta=...`, después de autenticación personal y con limiteCalendarioIngreso. Acepta solo decimal positivo canónico de hasta16 dígitos dentro del entero seguro, versión hex64 y dueño JWT. Cache-Control private/no-store/max-age0. El handler conserva400/404/409/503 con mensajes públicos fijos; no propaga mensajes privados aunque el error traiga status conocido.

`public/finanzas-personales-metas.js` añade importe/botón «Simular aporte sin mover dinero» solo a metas gestionadas activas no retiradas. Campo numérico textual y estado aria-live; texto seguro/white-space pre-line, sin innerHTML. Rechaza resultados cruzados o que pretendan autorizar/reservar/vincular cuenta. Epoch/token/contador/valor del campo invalidan respuestas de sesiones/listas/consultas anteriores; editar y volver al importe anterior también invalida. No modifica formulario original, diario de mutaciones, caja o declaración. «No se confirmó esta simulación» ante error evita presentar el GET como un aporte financiero fallido.

## Evidencia local

Dieciséis pruebas nuevas:10 de servicio/handler y6 de interfaz. Comprueban snapshot compartido, meta propia, declaración separada de caja, cero/frontera/exceso/MAX_SAFE_INTEGER, bloqueos de evidencia/ingreso/compromisos/corte/fórmula, entradas sin I/O, ausencia/estado/versión/aislamiento, captura de Date/DTO, fallos de inicio/fuentes/panel/cierre redactados, flags sin escritura; GET/JWT/filtros/rangos/error; UI accesible/texto seguro/no POST/confirmación, datos ambiguos, respuesta cruzada, cambios de sesión/lista/importe, concurrencia de consultas y conservación de datos. Mocks prohíben escrituras sobre metas/cuentas/transacciones/outbox. No son evidencia de aislamiento o snapshot Mongo reales.

Grupo dirigido de cinco archivos (servicio, interfaz y regresiones de UI metas/ciclo/adopción):32/32 aprobadas,0 fallos/omisiones/cancelaciones,512.932846ms. Suite `node --test test/finanzas-personales/*.test.js`:1940 casos,1931 aprobados,9 omitidos,0 fallos/cancelaciones,21460.968346ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1822.529059ms. Sintaxis de servicio/handler/UI/helper y git diff --check correctos. Omisiones no son aprobaciones externas; tiempos locales no son garantía de escala/latencia.

Helper Mongo `test/finanzas-personales/helpers/creacionMetaAutorizada.js` añade marcador FP_META_SIMULACION_APORTE. Con meta real de fixture y sin caja/horizonte verificados exige FALTAN_DATOS/importes null/flags de no autorización,404 ajeno y409 versión antigua; fotografía fuentes/metas/recibos/ciclo/cursor y compensaciones/cursor por nombres de modelos/identidad correcta permanece intacta. No sustituye Home/Ciclo por mocks. **Preparado, no ejecutado en Mongo aquí**. Casos de capacidad conocida del servicio se validan localmente con panel sintético; falta ensayo real de ese caso y navegador/dispositivos reales.

## Límites y decisión financiera pendiente

La simulación no constituye compromiso de fondos, bloqueo de concurrencia de escritores ni recibo financiero. Un resultado dentro del disponible es lectura al corte; nuevos movimientos, obligaciones o cambios de metas lo invalidan. No vincula ni verifica una cuenta concreta para un aporte, no garantiza ingreso futuro, suficiencia diaria ni costo/exención bancarios. El acumulado/objetivo siguen siendo declaración y no prueba de ahorro separado. No convertir este resultado en permiso de un POST financiero sin nueva verificación/serialización/confirmación explícita.

Home/contexto reutilizan lectores y límites ya presentes; esto no acredita presupuesto global de CPU/red/memoria, compatibilidad histórica, rol real insert-only o protección frente a un administrador que reescriba cadena y cursor coherentemente. Dependencias pueden realizar varias lecturas dentro del mismo snapshot. No hay credenciales/servicios/costos nuevos ni migración.

## Bloqueos y siguiente paso recuperable

Actions REST exacto del padre, sin filtro de evento: total_count0,workflow_runs[]. Causa no acreditada; sin dispatch nuevo disponible ni run exacto fallido que reintentar. No cambiar base/estado/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos. Requiere entorno autorizado o diagnóstico del operador. No acredita roles/índices/backup/restore; Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no acreditan Node20/Render ni compatibilidad operativa.

1. Retomar instrucciones/informe/matriz, HEAD/base/389/407/CI exacta y lease sin concurrencia. Ejecutar Mongo r170–180 autorizado, incluido caso de simulación con caja/horizonte reales y fotografías, UI380/1280/Safari/dispositivos, históricos/índices/roles/compatibilidad y presupuesto global.
2. Completar aporte/reserva/liberación financieros reales: cuenta propia verificable, consentimiento e importes exactos, ledger append-only/recibos GET/idempotencia/transacción, reserva descontada una vez de Disponible Hoy sin disminuir patrimonio. Serializar contra TODOS los escritores de caja y decisiones de retiro/restauración de meta/cuenta; no inferir fondos del acumulado ni usar esta simulación como autorización.
3. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente; tarea activa con bloques independientes. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Sin certificaciones/superioridad absoluta/garantías inventadas. Publicado en GitHub no equivale a desplegado/verificado en producción.

## Publicación y checkpoint r180

Código `8ef0d49d489a38b6feabffc803737e817cf9c49a`; padre `1ef29db98d053632084d2cde2870d044dcc4de25`; árbol `6b0a36eacb1a170069b1b9e631a318f06ad30c8f`, idéntico al índice local probado. Nueve archivos personales explícitos; fast-forward con lease en integración. PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a16:59:16UTC /11:59:16Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. CI remota pendiente, no verde acreditada. Checkpoint documental descendiente conserva criterios/evidencias/límites/plan; su SHA se obtiene de HEAD remoto/mensaje de commit y exige CI propia. Mongo/#407/custodia/operación pendientes, sin Render. Siguiente: aporte/reserva/liberación financieros reales con cuenta/consentimiento/ledger/recibos/idempotencia y serialización contra escritores de caja; simulación no los autoriza ni implementa.
