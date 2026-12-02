# Interfaz y recuperación de solicitudes de transferencia — r162

2 de diciembre de 2026, Colombia. Solo Finanzas Personales. Padre real `808c417637b7673d2657db695a5005c92ecd7371`, árbol `8d46910dc6595edc5c87c3a11f6319f1b59633a6`; base `feature/finanzas-personales` `652126a03f19fbec3c529cad1e84bff11cd3699e`. [PR #389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin integrar; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto con cuatro comentarios. Instrucciones/matriz/informe r161 revisados; no AGENTS.md versionado encontrado. HEAD real verificado, no649ccda.

## Bloque y alcance

Un bloque candidato de interfaz/control/lectura recuperable implementado y validado localmente. En Patrimonio se consultan transferencias propias protegidas, estado actual lógico, originales y compensaciones del servidor; se confirma anulación/restauración con motivo. El control conserva solicitud antes de POST, recupera recibo por UUID y evita duplicar ante respuesta perdida. No declara aceptación global ni disponibilidad en producción.

Los conflictos sin recibo de no aplicación quedan conservados y bloqueados; su cierre verificable requiere trabajo adicional. La copia cifrada/archivo/importación del nuevo diario local también sigue pendiente. No se borra ni se desbloquea artificialmente ese estado para presentar preparación. API y backend r161 conservan sus garantías limitadas y requisitos operativos.

## Criterios implementados

1. Panel personal en Patrimonio con listado paginado de20 originales protegidos, selección o referencia del recibo, estado activo/anulado, importe histórico, motivo y confirmación explícita. Botones solo según estado consultado y ausencia de otro pendiente. Se advierte que ajusta registros propios, no hace transferencias bancarias y requiere conciliación posterior; no se inventa saldo actual.
2. Dos lecturas privadas nuevas: `GET /transferencias/originales?antes=secuencia` y `GET /transferencias/:externalId/historial?antes=secuencia`. Snapshot propio, N.contexto verifica toda cadena/transporte, respuestas compactas de máximo20 filas. Cursor decimal canónico1..1000, campos extra rechazados, dueño solo JWT, no-store antes de autenticación. Historial incluye original y efectos sin modificar fuentes; un GET ajeno devuelve404 para original inexistente y lista ajena vacía. No se exponen auditorías privadas en el listado.
3. El historial del servidor muestra tipo/fecha/motivo y permite GET del recibo histórico. Puede consultarse sin los acuses locales de una pestaña anterior. No confirma operaciones pendientes por mirar estado/historial: para eso siempre se necesita el recibo de **la clave de aquella solicitud**. Un recibo histórico no certifica saldo vigente.
4. Extensión del control genérico existente: p.solicitud conserva ruta/body/original identificado por dueño/UUID/hash/cuentas/importe, además de clave estable y huella. Se copia antes de await, persiste y verifica escritura antes de fetch. Rechaza claves distintas para mismo intento, otro propietario, cuerpo/original cambiados y segundo ciclo mientras hay uno pendiente. Datos viejos sin estos campos no se reinterpretan como solicitud de ciclo.
5. El transporte real de la página valida que el recibo responda al contrato propio y deja el control **INCIERTO**, incluso ante201, hasta que el componente conserve su acuse y confirme la referencia original. Errores400/401/403/404/409/422/429 de estas rutas tampoco retiran el pendiente. Control coherente/usuario/sesión se vuelven a comprobar al confirmar. El servidor sigue siendo autoridad de transacción, hash y permisos.
6. Se valida vínculo de recibo con propietario, UUID de intento y original, hash original/versión de referencia, tipo, consentimiento/motivo/cuerpo, importe, dirección de ambas cuentas, fotos propias COP activas, enteros seguros y delta con BigInt. El frontend compara formatos/referencias y estructura; **no recalcula una firma ni todo el hash privado del servidor** ni acredita autenticidad independiente de un origen comprometido.
7. Acuses de sesión por usuario en `gruk.fp.transferencias.recibos.v1:<usuario>`, append de originales de solicitud y recibo, máximo100/2MiB, sin limpieza automática. Verifica lectura original, escritura y readback; no reemplaza acuse anterior contradictorio. Antes de otro POST reserva1MiB+16KiB para próximo recibo: al llenar capacidad se bloquea antes de aplicar. Si falla guardar acuse tras commit, solicitud general permanece pendiente y un GET posterior puede resolverla sin reenviar.
8. Respuesta perdida conserva cuerpo/clave/original; al recargar se consulta GET del UUID.404 no prueba falta de aplicación: solo un reenvío explícitamente confirmado usa exactamente clave/body/original guardados. No hay reenvío automático ni nueva clave para eludir incertidumbre.409 por versión cambiada conserva la solicitud para revisión; no se presume no aplicada.
9. Sesión/época se captura para listados, selección, recibos y reenvíos. Logout limpia solo vista; las solicitudes/recibos originales permanecen bajo su usuario. Renovar token del mismo dueño recupera pendientes; otro dueño no los ve. Respuestas tardías no rellenan la nueva sesión. Motivos, nombres e historial usan textContent/nodos, sin innerHTML.
10. El estado financiero global agrega pendientes o corrupción de los acuses; la asesoría/compras se bloquea antes de fetch aunque la raíz genérica esté vacía. Acusar una solicitud exige recibo propio y almacenamiento coherente, invalida Disponible Hoy y actualiza lectura; no crea anclas ni dinero. Las operaciones r161 conservan reserva de restauración y transacción de caja.

Código: `public/finanzas-personales-transferencias.js`, integración de control y transporte en JS/HTML personales, lecturas en servicio/rutas del ciclo. Bundle personal pasa a `20261202-ciclo-transferencia-ui-v81`; las dos regresiones de versión mantienen exigencia de URL uniforme, y el fixture de navegador con allowlist incorpora el archivo nuevo. No se cambia modelo, política28, backupBSON V34/47 ni dependencias; no se modifica producto empresarial.

## Evidencia local

| Comprobación | Resultado |
| --- | --- |
| `transferenciasInterfaz.test.js` | 18/18 aprobados;1243ms |
| Suite completa del módulo | 1716 totales;1707 aprobados;9 omitidos;0 fallos/cancelaciones;21976ms |
| `npm run ci:personal` | 353 totales;349 aprobados;4 omitidos;0 fallos/cancelaciones;2096ms de suite |
| Versiones/aislamiento HTML-JS | 9/9 aprobados |
| Sintaxis JS público/control/servicio/rutas y diff--check | Aprobados |

Los18 casos nuevos ejercitan componente DOM, control general y servicios financieros reales contra modelos/sesión sustituidos; además extraen y ejecutan el **api real** de la página en VM. Cubren: normal anular/restaurar/original intacto/caja1500; cancelación/motivo; commit con respuesta perdida y recarga GET;404/reenvío con confirmación estable; fallo o escritura ignorada antes de POST; acuse fallido después de commit y recuperación;409 con pendiente intacto; recibo ajeno/motivo/delta adulterado; sesión/renovación/tardías; textos literales; acuses corruptos; listado paginado/cursores/aislamiento;201 que no libera hasta acuse y GET de estado que no confirma; rechazo real409/respuesta desvinculada; asesoría bloqueada por acuse corrupto con raíz vacía; copia antes de digest y clave distinta rechazada; capacidad100 sin efecto; historial de servidor sin recibos locales.

El fixture de capacidad usa recibos sintéticos derivados para llenar100 entradas; no representa100 nuevas operaciones reales ni certifica legitimidad financiera offline de esas entradas. Los tests de DOM/VM no acreditan dispositivos físicos, Safari, Chromium real o Mongo replica set.

Durante regresión inicial seis pruebas VM expusieron acceso innecesario a window desde el transporte; se reemplazó por identificación de ruta y se repitió la suite completa, conservando sus controles. El primer fixture de capacidad modificaba UUID sin actualizar payload; se corrigió el fixture y se reejecutó, sin debilitar verificador productivo. No se elimina ninguna aserción, skip, caso, timeout o gate para pasar.

## Límites y bloqueos reales

Actions REST del padre exacto sin filtro de evento devuelve total_count0; causa desconocida. Cada SHA publicado debe tener CI propia:3workflows/13jobs, Mongo110/110 y Chromium33/33 sin fallos/omisiones/cancelaciones. No se atribuye verde de ancestros ni de estas pruebas locales. La capacidad autenticada de dispatch/catálogo de workflows no está disponible con el conector actual; no se eluden permisos ni se cambia base/estado/quotas/gates para simular ejecución.

Los nuevos escenarios no se han acreditado en Chromium/Safari/dispositivos reales, ni listados/ciclo con rol Mongo real en esta ejecución. Ajustar la allowlist del fixture previo permite cargar el bundle; no constituye por sí solo prueba de los escenarios nuevos. Es un requisito antes de liberar, junto a carga/contención/compatibilidad de clientes e instancias.

La sesión de navegador es temporal.100/2MiB y reserva conservadora pueden bloquear antes de llenar el máximo; almacenamiento/cuota/corrupción o cierre de pestaña pueden impedir recuperar los acuses locales. Fuentes y recibos del servidor no se borran y el historial propio permite consultarlos; los intentos que no llegaron al servidor solo están en el control local. **No hay aún copia/archivo/importación específica verificada de este nuevo diario y acuses.** No se presentan como backup independiente ni se invita a cerrar la pestaña o borrar almacenamiento para resolver pendientes.

Si POST recibe409 y GET del UUID devuelve404, no se emite prueba de no aplicación. La UI mantiene la incertidumbre y bloqueo hasta diseñar un cierre consentido con recibo append-only verificable en backend. No se debe borrar, cambiar clave/body ni confirmar por estado vigente. Este caso abierto impide declarar el flujo global terminado; es siguiente prioridad, no una excusa para desactivar protección.

Siguen #407/custodio/anclas/auditoría independientes reales; backup durable independiente/retención/accesos/credenciales separadas/restauración aislada/RPO-RTO; roles/índices/validadores/migración/configuración efectivos; seguridad/carga/dispositivos/compatibilidad/informe final. Sin todos los criterios y CI exacta no se integra a feature ni se despliega. No hay Render parcial/main/Empresarial/Blushéa, datos reales, borrados/restauraciones/migraciones productivas o gastos/servicios nuevos.

## Plan de continuidad versionado

1. Reabrir este informe/matriz; revisar instrucciones, HEAD/base/389/407 y CI exacta. Conservar fuente de CI/limitaciones, no atribuir resultados ausentes; avanzar en trabajo independiente si Actions no ejecuta.
2. Cierre de solicitud de ciclo no aplicada: confirmación específica del dueño, clave/body/original guardados, serialización con aplicación, comprobación en snapshot de ausencia/aplicación y recibo append-only de cierre. Reintentos idénticos recuperan la misma evidencia; no cambia caja ni permite doble reverso. UI consulta ese recibo para resolver, nunca un404 o estado general como prueba. Validar carreras con aplicación/otros intentos, rollback, preservación de originales y usuarios.
3. Copia cifrada/archivo/importación verificable del nuevo control y acuses, separación de dueño y recuperación en pestaña aislada sin reemplazar originales. Todo pendiente/cerrado importado exige GET propio antes de liberar asesoría; métricas y límites explícitos, sin purga. Añadir escenarios reales de navegador380/1280, red/storage/sesiones y pruebas Mongo de lecturas/cierre.
4. Continuar metas/reservas/aportes/retiros y archivo verificable sin duplicar Disponible Hoy; obtener las evidencias independientes/operativas antes de cierre de #407, merge y despliegue final.

Un bloque candidato local no es aceptación global. Tarea activa con pendientes independientes; publicación/SHA/árbol/lease/CI remota se preservan en checkpoint descendiente.

## Checkpoint publicado r162

Código `e8f27cda4f441d18abfbf729925be698752aed89`; árbol local/remoto idéntico `ee4455acd033fd54edecc60dfad12d0ccf9f6fcc`; padre `808c417637b7673d2657db695a5005c92ecd7371`. Publicación fast-forward con expected_sha exacto/force=false; lectura posterior confirma HEAD/base652126a/PR389 abierto sin integrar. Actions REST exacta sin filtro devuelve total_count0: **CI propia pendiente**, sin causa atribuida. El checkpoint documental descendiente también requiere verificación de HEAD/CI propia. No se atribuyen pruebas Mongo/Chromium/dispositivos nuevas ni backup independiente/recuperación operativa. Siguiente: recibo de cierre consentido de intento no aplicado y copia/archivo/importación verificable del nuevo diario/acuses, según el plan anterior. Los rechazos sin evidencia no se descartan. Sin merge ni Render; tarea activa.
