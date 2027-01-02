# Checkpoint R428 — archivo explícito y consulta de cierres conservados
29 de diciembre de 2026, Colombia. Padre observado `16310f3ff1b3742966d9e6a31a95a518b4b1cdbf`.
PR389 abierto, sin fusionar; integración `integration/fp-hormiga-clasificacion-credito-v81` hacia `feature/finanzas-personales`, base `1bc33d8518ef7f3d319f98126cbc87540a47fba4`.
Leídos PR389, #407, R427, controlador/ensayos y rutas de recibo. Árbol remoto completo sin AGENTS.md; aplican instrucciones de proyecto recibidas. No usar el índice/HEAD local heredado para publicar.

## Estado verificado de entrada
Cinco workflows del padre success: V81push52613551968/PR52613564533, Seguridad52613552160/52613564532 y Gate52613564694. Esto cierra la CI que R427 dejaba pendiente dentro del archivo; no demuestra resolución causal del timeout intermitente. #407 abierto, actualizado2026-10-21, cuatro comentarios, sin nueva evidencia de custodia independiente.
Fuente anterior4a6ca239 falló en backend120s; diagnósticos existentes original84s/candidato120s con retrasos distribuidos. No reintentar a ciegas ni modificar budgets/casos/concurrencia/bcrypt/golden para ocultarlo.

## Problema y bloque seleccionado
El controlador sólo conservaba una intención: después de confirmar un cierre, preparar otro implicaba sobrescribir la referencia o quedar bloqueado indefinidamente. Añadir archivo explícito con copia literal antes de liberar la referencia, nueva intención y consulta del cierre previo sólo por GET. Un bloque del componente cliente con integración HTTP autorizada y navegador; no se presenta como interfaz completa ni como flujos conversacionales terminados.

## Comportamiento y contrato
Se mantienen preparar/leer/enviar/recuperar y compatibilidad de raíces V1, sin migración automática al cargar.
- archivar(sesionId,clave,"ARCHIVAR_CIERRE_VERIFICADO") requiere referencia activa enviada, propietario/contexto vigente, Web Locks real en navegador y GET autorizado nuevo. No acepta recibos aportados por el llamador.
- Escribe una copia con la raíz anterior literal y el recibo mínimo verificado bajo una clave propia del usuario/solicitud. Exige readback. Sólo después escribe raíz V2 con activo=null y lista de copias. No removeItem, expulsión, limpieza ni sobrescritura de copia distinta.
- Fallar antes de la copia conserva raíz; fallar al actualizar raíz deja copia huérfana y raíz original para reintento con misma clave. El reintento compara la copia literal y no vuelve a escribirla si coincide. No es una transacción atómica de almacenamiento del navegador: el orden de persistencia y las validaciones hacen recuperable ese corte concreto.
- Repetir archivo confirmado devuelve acuse local sin GET/POST ni tocar una intención posterior. Dos archivadores comparten lock por usuario. Preparar conserva referencias y rechaza claves ya archivadas o copias huérfanas en conflicto.
- archivos()/archivo(clave) exponen copias por propietario. recuperarArchivo(clave) consulta la ruta GET original con token/contexto capturados y descarta respuesta si cambian cuenta, revisión, raíz o copias durante la consulta. No reactiva intención ni ejecuta cierre/pago/movimiento.
- Valida todas las referencias, propietarios, recibos y prefijos de archivos antes de operar. Archivo ausente/JSON dañado/manifiesto inválido falla cerrado sin reparar ni borrar.
- Máximo100 archivos: al llegar al límite bloquea nueva intención conservando todo. No existe exportación/off-device para este archivo aún; no liberar capacidad eliminando originales.

## Criterios y evidencia
Local:25/25 aprobadas,0fail/cancelled/skipped,468.176387ms. Quince pruebas nuevas cubren copia literal/nueva intención, GET-only, idempotencia/concurrencia, confirmación, token/usuario/revisión, errores404/429/503, cuotas/readback, corte entre escrituras, conflicto huérfano, corrupción/prefijos/manifiesto, aislamiento y límite100. Las diez regresiones R424/R425 se mantienen.
Sintaxis de navegador/helper nativo y git diff --check correctos.
Chromium: se amplían los tres escenarios existentes (sin cabeceras/cuerpo interrumpido/respuesta completa), sin retirar assertions R427. Dos archivadores reales deben producir un GET propio para archivar, copia literal visible en otra pestaña, recarga con archivo intacto y nueva intención; recuperar archivo sólo añade GET, sin POST adicional. Marcador esperado FP_ARCHIVO_CIERRE_DOS_PESTANAS_R428 por escenario.
Nativo: se amplía el helper autorizado existente, base exacta gruk_v81_restore_test_3220000000000001, rutas/JWT/rol Mongo reales. Tras cierre previo con respuesta perdida, reconstruye referencia local enviada, verifica token ajeno rechazado, dos archivadores/una consulta propia, recarga/GET, aislamiento local y cero comandos de escritura/BSON intacto. Marcador esperado FP_ARCHIVO_CIERRE_HTTP_JWT_MONGO_R428.
Ambas integraciones pendientes de CI del SHA que incorpora este archivo; no se ejecutaron Chromium/Mongo autorizados localmente. Verificar marcadores y todos los workflows exactos antes de presentar integración aprobada. Identidad del SHA propio en commit/PR, sin insertar un SHA circular en su contenido.

## Límites de conservación y seguridad
Copias locales no son backup independiente, cifrado, almacenamiento inmutable administrado ni prueba criptográfica de autenticidad. No impiden que el usuario, otro script del origen o el navegador borren/alteren localStorage. Validaciones estructurales no detectan toda falsificación coherente; sólo GET autenticado acredita el recibo actual del servidor. Acuse de archivo no es confirmación financiera ni permiso de gasto.
No cambia fuentes financieras, ledger, saldos, eventos, rutas, permisos, índices o contratos Mongo. Los originales del servidor siguen siendo autoridad. Archivar no cierra una sesión nueva ni verifica que una sesión preparada esté abierta; esa autorización corresponde al servidor.
El controlador sigue sin montarse en HTML/main de la aplicación; falta UI/trasporte principal, emisión/contexto conversacional y pruebas móviles/WebKit. No contar este bloque técnico como entrega de producto completo ni declarar dispositivos aprobados.

## Plan de continuidad
1. Confirmar HEAD real y CI exacta R428; si falla, leer log y corregir causa demostrada sin retry ciego/relajar gates. Registrar SHA/runs/resultados en PR y próximo checkpoint versionado.
2. Montar panel/transporte principal con await preparar, confirmación de archivo, selector de referencias conservadas y limpieza inmediata de vista ante cambio de cuenta. Emisión de sesión y captura/turnos/recibos deben integrarse antes de afirmar flujo conversacional completo.
3. Resolver exportación/recuperación independiente de referencias y presupuesto transaccional total/commit incierto/multiproceso. Diagnosticar timeout con observaciones ya disponibles, no otro profiler redundante. Gasto inteligente ya revisado, no repetirlo.
4. #407/custodio independiente real, backup durable/retención/acceso, restauración aislada con métricas RPO/RTO, roles/índices productivos, migración, seguridad/aislamiento, dispositivos y compatibilidad operativa siguen pendientes.

Publicar sólo los seis archivos personales de este lote desde árbol/padre remoto, expected_sha/force:false y cotejo byte a byte. Sin merge feature/main, cambios Empresarial/Blushéa, Render, datos reales, borrados/restauraciones destructivas ni costos/servicios nuevos. No desactivar tarea ni gates.
