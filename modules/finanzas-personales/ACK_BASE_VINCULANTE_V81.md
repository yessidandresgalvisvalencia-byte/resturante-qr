# Reconocimiento automático base con recibo vinculado y conservación

## Plan r268 y entrada

Entrada verificada `90941866286032111ead4f0be4ff007aa73503bd`, árbol `4544d778b88c6256330752d402ab977bd7514b97`, CI48983357791 success4/4. PR389 abierto/no fusionado hacia feature/finanzas-personales, rama integration/fp-hormiga-clasificacion-credito-v81, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. #407/cuerpo/cuatro comentarios, instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados. Fechas de próximo ingreso y evaluación estricta de compras ya resueltas; no repetir.

Un bloque: el reconocimiento exitoso de POST /v81/movimientos deja de confiar solo en j.ok/CONFIRMADA. Exige HTTP201, captura su respuesta antes de otro await, conserva el control incierto, consulta el recibo propio por GET y verifica su vínculo con POST y cuerpo original. Conserva recibo y catálogo verificados antes de resolver. No cambia escritor/colecciones/aritmética del servidor ni reenvía POST automáticamente. La intención de registrar ya fue aprobada por la persona; cerrar su confirmación por recibo válido no vuelve a registrar dinero ni solicita otra aprobación financiera.

## Criterios de aceptación

| Caso | Resultado |
| --- | --- |
| POST201 y GET propio válidos | Compara ID/tipo/centavos/versión/hash/compromiso y audita C1/propietario/fechas/cuerpo; conserva literal de recibo/catálogo antes de cerrar |
| j.ok sin recibo verificable o HTTP distinto201 | No certifica el registro ni libera el pendiente |
| POST/GET contradictorios o campos inesperados | Rechaza, mantiene cuerpo y bloqueo; no elige otra referencia |
| Contexto público contradictorio | Rechaza, no expone ni almacena contexto privado |
| GET404/422/503 o respuesta perdida | No demuestra rechazo definitivo; conserva solicitud/clave sin reenviar POST |
| Cuota/escritura ignorada/readback/sesión/control externo | No declara confirmación sin conservación; originales ya guardados se mantienen |
| Reintento explícito del mismo cuerpo/ID | Escritor idempotente existente; un solo evento, mismas copias/catálogo sin sustitución |
| Cliente anterior con CONFIRMADA genérico | Control nuevo conserva pendiente base hasta reconocimiento vinculante |
| Control antiguo sin método o HTML sin vista de catálogo | API nueva no envía base POST; no elimina copias para compatibilizar |
| Catálogo/copia consultables | Mismo flujo y límites100 entradas/4MiB, sobre32KiB/literales16KiB, sin elevar cotas ni borrar fuentes |

GET hereda la política existente de consultas:503 puede agotar tres intentos de lectura; eso no reenvía POST ni duplica efectos financieros. La respuesta perdida de POST no dispara GET ni otro POST automáticamente. El cierre explícito r267 sigue disponible para revisar pendientes inciertos. Un recibo histórico no certifica estado/saldo actual: se mantiene invalidación de Disponible Hoy y necesidad de actualizar fuentes.

29 pruebas nuevas y regresiones dirigidas cubren ACK legado/contextual, captura del POST antes del GET, datos/compromiso/contexto contradictorios, GET404/422/503, HTTP no201, cuota en copia/catálogo/control, sesión/cambio externo, HTML/control anteriores, CONFIRMADA genérica, respuesta perdida y repetición con primeros literales intactos. Módulo local2936:2927 aprobadas/9 omitidas,0 fallos/canceladas (31672.836021ms); ci:personal353:349/4,0 fallos (3379.295115ms). --enforce exit1 confirmado; Fuente finald20e2a3f988f638717f070d91a486ee091075bca, árbol a5d222e4cb1b795bbb331c85752766c0a52982c5 publicada con lease.

Helper Mongo autorizado existente usa API real extraída, HTTP/JWT/Mongo reales y datos sintéticos. ACK mutado tras primer commit deja cuerpo pendiente; dos reintentos explícitos mantienen un evento nuevo/version final2, tres POST y tres GET del escenario, catálogo/recibo sin reescritura y huellas BSON de ledger/caja tras commit idénticas. Sin Mongo local, permisos productivos ni datos reales.

Helper Chromium existente en390/768/1440 ejecuta función API exacta extraída dentro de la página, con control/sessionStorage/crypto reales y red sintética interceptada: dos POST201 y dos GET del mismo ID por reintento explícito del ensayo: cuota sintética tras primer201 conserva pendiente, siguiente intento con copia disponible cierra solo con recibo vinculado, catálogo anterior intacto y cuerpo/recibo accesibles en vista real. La función extraída se monta solo en el ensayo; no se añade API pública/eval al producto. No acredita todas las vinculaciones del cierre de la aplicación ni aceptación manual/dispositivo físico/Safari. Capturas y resultados verificados en CI existente; sin descarga de Chromium local.

## Incidente de ensayo y corrección

Primer SHA6c24b0b1ff9e4de38206d7973801a80ccd53c12c, CI48987596562/Chromium150674561786: el caso de éxito encontró la cuota sintética todavía activa tras recarga. Se ordena el ensayo para exigir primero el rechazo conservador por cuota y luego reintento explícito del mismo ID con almacenamiento disponible, conservando todas las aserciones y sin debilitar gates/timeouts. CI completo del SHA corregido verificado a continuación.

CI48987845320/48987845399 success12/12 en intento1 del SHA final exactod20e2a3f988f638717f070d91a486ee091075bca. Primer SHA6c24b0b1ff9e4de38206d7973801a80ccd53c12c falló en Chromium por cuota sintética todavía activa tras recarga; corrección del ensayo exige rechazo conservador tras201 y reintento explícito del mismo ID con copia disponible, sin debilitar gates/cuotas/timeouts ni repetir a ciegas. Módulo CI2936:2927 aprobadas/9 omitidas, núcleo85/85, contratos61/61 y ci:personal349/4.

Mongo autorizado117/117 en111432.470863ms: API real extraída/HTTP/JWT/Mongo reales, ACK contradictorio tras commit conserva cuerpo y bloqueo; reintentos explícitos mismo ID mantienen un único evento nuevo y versión final2. Tres POST y tres GET de ese escenario, catálogo/recibo sin reescritura y huellas BSON de ledger/caja tras commit intactas. Backend33/33: duración total del proceso111344.848471ms; timeout de prueba principal120000 sin cambios, distinto del total. No acredita latencia/SLO/carga/estabilidad/mejora causal.

Chromium17/17 en30537.658032ms,390/768/1440: función API exacta extraída dentro de página con control/sessionStorage/crypto reales, red sintética interceptada; dos POST201 y dos GET del mismo ID por reintento explícito del ensayo. Cuota tras primer201 conserva pendiente/cuerpo, segundo intento conserva y resuelve; catálogo anterior intacto, cuerpo/recibo visibles y otra cuenta aislada. Tres capturas ack-base con SHA256 en evidencia; artefacto16622721466 / fp-recuperacion-browser-d20e2a3f988f638717f070d91a486ee091075bca,2447357bytes no expirado al consultar. No acredita dispositivo físico/Safari/aceptación manual ni todas las vinculaciones del cierre de la aplicación. Retención CI no es backup independiente.

Copia sintética de regresión68 colecciones/194 documentos/267030bytes,18 propietarios/saldo cuentas41566minor; captura143ms/restauración1393ms/edad1543ms,custodiaIndependiente=false/rpoProduccion=false. No prueba recuperación productiva. Auditoría de dependencias productivas0 vulnerabilidades conocidas y2 moderadas de desarrollo pendientes; no garantiza ausencia de vulnerabilidades.

[Informe trazable](evidencias/ACK_BASE_VINCULANTE_R268.json). SHA/CI del checkpoint documental en historial/PR, sin atribuirle otra ejecución funcional.

## Límites y siguiente paso

El catálogo y las copias siguen siendo de sesión sin cifrado adicional; cerrar/limpiar pestaña puede perderlos. No backup independiente/firma/ancla externa, ni protección frente a XSS/control total del navegador. La comprobación pública C1 no sustituye autenticación/verificación completa del GET en servidor. No hay transacción atómica entre claves del navegador: puede quedar recibo/catálogo conservado con control todavía pendiente; revisar sin volver a registrar. No integra ledger V81 con caja ni certifica saldo o movimiento vigente. Otros flujos y cierres/rechazos conservan sus contratos existentes; cobertura global sigue pendiente.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; copia cifrada externa de intención/recibos/catálogo y recuperación no destructiva; ampliar capacidad de manera verificable sin perder originales. #407 mantiene custodio/anclas independientes reales, copias completas/retención/accesos/llaves/RPO-RTO productivos, roles/índices productivos, cobertura completa/migración/compatibilidad/carga/auditoría externa/aceptación manual/dispositivos. --enforce permanece bloqueando. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. GitHub publicado no equivale a Render desplegado/verificado.
