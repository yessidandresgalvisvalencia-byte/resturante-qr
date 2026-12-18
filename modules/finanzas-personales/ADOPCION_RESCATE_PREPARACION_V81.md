# Recuperación de preparación desde copia aislada — r298

## Verificación del SHA publicado — r298

**CI12/12 verde al primer intento** para fuente d389d7ba8cc0e63af0da7aa16dfc345074877b6a, árbol aa84c3bd6863d94640989e023ad68ad5c1cba56a, padre d9d02e3aa8bcafbdf50c1c926b7447c726b8902c. [V81 50333245805](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50333245805) y [Seguridad 50333245735](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50333245735), ambos success. Publicación expected_sha/force=false y árbol local/remoto idéntico. PR389 OPEN/unmerged hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. Sin merge ni Render.

27 nuevos casos aprobados. CI módulo3848 aprobadas/9 omitidas/0 fallos (150077.445324ms), núcleo85/85 (441.639481ms), contratos61/61 (518.883555ms) y ci:personal349/4/0 (2096.569993ms). El marcador local/CI confirma18 posiciones de escritura y3 modos de fallo:54 puntos simulados dentro de las27 pruebas, no54 tests adicionales. npm producción0 alertas conocidas/desarrollo2 moderadas pendientes. Las omisiones no son aprobaciones.

Mongo autorizado117/117 (146376.895415ms), backend33/33 (95415.611999ms), sin fallos/cancelaciones/omisiones. FP_ADOPCION_RESCATE_V81_HTTP_MONGO confirma destino inicialmente con copia aislada, campos ausentes recuperados,2 intentos conservados, bloqueo previo, rechazo de activación sin GET,1 GET propio nuevo con JWT/recibo HTTP real, activación normal posterior, replay que invalida cotejos, preparación original recuperable, fuentes locales literales y BSON tras cierre intacto.0 POST agregados; el GET corresponde a verificación/activación posterior, no a copiar datos.

Diagnóstico Mongo218eventos/105TERMINADO/max1/sin pendientes-error-cancelados/aborto/emisión fallida, FIN146094.404676ms ante180000 intacto. Backend70eventos/32TERMINADO/max2/sin aborto/emisión fallida, FIN94898.333693ms ante120000. No se acortó la espera de cuota ni se modificaron gates; estas muestras no prueban estabilidad ni mejora causal.

Chromium18/18 (134028.682487ms),390/768/1440: destino coincidente, confirmación, cancelación sin cambios, intento/acuse conservados, fuentes originales literales, recuperación en cuarentena y activación sin GET rechazada,0 GET/POST añadidos en ese subrecorrido. La reactivación normal posterior conserva su recorrido con GET nuevos. Este caso de navegador no acredita destino vacío; ese escenario lo cubren unidad y HTTP/JWT/Mongo. Red interceptada, no dispositivo físico/Safari/aceptación manual.

Tres capturas descargadas, hashes cotejados y revisadas visualmente muestran verificación anterior invalidada e instrucción de consultar de nuevo/activar explícitamente, sin registrar dinero ni acreditar saldo. ZIP17242936812:8896262bytes/82archivos, SHA256767d4ef74860ec58ed42a16695ec24b8e926396c9c0bfe8c7aaae1f77ee7bab2; vence2026-12-25T16:05:00Z. Copias versionadas y hashes en evidencia. Retención7d/misma cuenta no son custodia independiente.

- [390px](evidencias/capturas/r298-adopcion-rescate-v81-390.png)
- [768px](evidencias/capturas/r298-adopcion-rescate-v81-768.png)
- [1440px](evidencias/capturas/r298-adopcion-rescate-v81-1440.png)

**Siguiente recuperable:** verificar capacidad máxima de adopción y ofrecer lectura/exportación validada del journal local de intentos sin borrar ni reescribir. La copia de preparación actual no transporta este journal; no es respaldo integral. Fecha cliente no certificada; mutex/sessionStorage no CAS contra escritores no cooperativos. #407/--enforce1, custodia/anclas/backups/permisos/recuperación/migración/carga/compatibilidad/dispositivos/auditoría productivos independientes siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/costos nuevos. Tarea activa.

18 de diciembre de 2026, Colombia. Solo Personal. Entrada d9d02e3aa8bcafbdf50c1c926b7447c726b8902c, árbol ed6f1ebcd5c2f85a3a3beb5b255909e2c40968dc; CI50322217082 success4/4. PR389 abierto/sin fusionar hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierto/cuatro comentarios, sin nueva evidencia independiente. Instrucciones suministradas, continuidad, matriz y CI revisadas; no AGENTS.md físico. HEAD/árbol consultados en GitHub. Gasto inteligente mantiene fecha verificable/ingreso futuro y condiciones de saldo conciliado; sin repetir cambios ya cubiertos.

## Comportamiento y aceptación

Un bloque de recuperación local: después de abrir y conservar una copia aislada propia, Recuperar esta preparación en cuarentena exige confirmación. Revalida paquete/huella/C1 y original conservado antes de modificar campos locales. Rechaza pendientes, operaciones en vuelo, conflicto en cualquier campo (incluidos campos nulos en la copia), metadatos incoherentes y sesión cambiante. Solo agrega campos ausentes; los existentes deben ser literales idénticos. No borra, reemplaza datos nuevos, modifica saldos ni envía POST financiero.

Conserva un intento nuevo y su acuse como registros separados en gruk.fp.cierreBase.adopcionRescate.v1. El intento vincula propietario, UUID, huella de rescate, fecha ISO del cliente y origen CLIENTE_LOCAL; el acuse vincula su SHA256. No se reescriben intentos/acuses previos. Se verifica el intento previo y su acuse si existe; contradicción se rechaza sin reparar. La fecha es declarada por el cliente, no tiempo certificado de servidor. No se inventan IP/dispositivo, ni se afirma auditoría independiente o inmutabilidad ante administrador/XSS.

Un puntero de contexto de cotejo es metadata mutable, separado del historial de intentos: cambia en cada invocación confirmada para invalidar pruebas anteriores. Se escribe antes de recuperar datos; aun si falta la raíz por cuota, el controlador bloquea registros y asesoría. Después se agrega la raíz de cuarentena antes del resto de fuentes. Cada escritura se comprueba contra los originales y se relee; el acuse solo se agrega después de validar de nuevo todo el estado recuperado. No hay rollback mediante borrado. Una interrupción conserva copia, intento y parciales para retomar.

Los datos de la copia se recuperan una sola vez por sus claves; una repetición no duplica fuentes ni efectos financieros, pero agrega otro intento de auditoría e invalida cotejos. Esto no equivale a una operación sin escrituras de metadata. La señal de contexto se captura al iniciar cada GET de recibo y se exige para aceptar respuesta y activar: una respuesta tardía anterior a recuperación no restaura permiso. Recarga pierde pruebas privadas; caché histórica no equivale a GET nuevo. Activar sigue siendo explícito por el controlador normal después de GET propios nuevos, sin registrar dinero. Otros diarios y MongoDB no se restauran por este mecanismo.

Se actualizan versiones de caché de los tres componentes que deben trabajar juntos: controlador, cuarentena y copia. El método exige la capacidad de contexto del módulo de cuarentena antes de escribir. SessionStorage/mutex local y comprobaciones no son transacciones MongoDB ni CAS contra escritores no cooperativos. La copia cifrada/frase aparte sigue siendo necesaria. El registro de intentos vive en la pestaña; su respaldo/exportación y auditoría accesible independiente del almacenamiento siguen pendientes.

| Criterio | Evidencia local | Límite |
| --- | --- | --- |
| Propietario y consentimiento | Dueño ajeno/false/null/coerciones/sesión obsoleta rechazan sin escribir | Identidad local; autorización de servidor se comprueba en nuevos GET |
| Conservar originales | Ausentes o idénticos; conflictos, datos concurrentes y acuse adulterado no se reemplazan | No garantiza contra modificación coherente por administrador/XSS |
| Interrupción segura | 18 escrituras del ejemplo y54 puntos de fallo antes/después/ignorada; parcial se retoma | No afirma atomicidad de almacenamiento del navegador |
| Recibos nuevos | GET tardío individual/lote rechazado; replay y recarga exigen consulta nueva | Capacidad/rendimiento máximo de adopción pendientes |
| Integración de datos | Mezcla aplicado/cierres y archivo completo conservan originales sin resucitar catálogo | No restaura datos de producción ni otros módulos |
| Auditoría local | Intento/acuse separados, fecha cliente, hash y colisión/adulteración rechazadas | Exportación/retención independiente del journal pendiente |
| Flujo real | Extensiones Chromium390/768/1440 y HTTP/JWT/Mongo | CI exacta aprobada; resultado y límites arriba |

27 pruebas nuevas aprobadas; dirigida27/27 (10045.32277ms). Suite local3857:3848 aprobadas/9 omitidas/0 fallos/0 canceladas (43290.381945ms); ci:personal349 aprobadas/4 omitidas/0 fallos (3505.1411ms). Omisiones no son aprobaciones. Los tests simulan fallos de almacenamiento; integración Mongo/Chromium se ejecuta solo en fixtures efímeros de CI, sin instalaciones/inicios locales. Límites/gates/cuotas/esperas/timeouts y dependencias existentes intactos. --enforce exit1 confirmado.

## Siguiente y límites globales

Confirmar CI exacta y capturas; verificar la capacidad máxima de adopción y hacer accesible/exportable el registro local de intentos sin modificar originales. Seguir márgenes CI y recuperación de estados incompletos, siempre con copia original aparte. No añadir servicios ni aumentar costos. No considerar restauración de pestaña como respaldo completo de aplicación/MongoDB.

#407 sigue bloqueando: custodio/anclas reales independientes, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores/separación admin-app, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final. Render contexto previo sin workspace confirmado; salud/live/configuración actuales no revalidados. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauraciones productivas/costos nuevos. Tarea activa. Plan/evidencias/SHA/siguiente en evidencias/ADOPCION_RESCATE_PREPARACION_R298.json.
