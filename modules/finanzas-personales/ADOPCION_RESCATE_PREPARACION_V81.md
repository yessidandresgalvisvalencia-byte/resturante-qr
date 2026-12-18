# Recuperación de preparación desde copia aislada — r298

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
| Flujo real | Extensiones Chromium390/768/1440 y HTTP/JWT/Mongo | CI del SHA exacto pendiente al publicar |

27 pruebas nuevas aprobadas; dirigida27/27 (10045.32277ms). Suite local3857:3848 aprobadas/9 omitidas/0 fallos/0 canceladas (43290.381945ms); ci:personal349 aprobadas/4 omitidas/0 fallos (3505.1411ms). Omisiones no son aprobaciones. Los tests simulan fallos de almacenamiento; integración Mongo/Chromium se ejecuta solo en fixtures efímeros de CI, sin instalaciones/inicios locales. Límites/gates/cuotas/esperas/timeouts y dependencias existentes intactos. --enforce exit1 confirmado.

## Siguiente y límites globales

Confirmar CI exacta y capturas; verificar la capacidad máxima de adopción y hacer accesible/exportable el registro local de intentos sin modificar originales. Seguir márgenes CI y recuperación de estados incompletos, siempre con copia original aparte. No añadir servicios ni aumentar costos. No considerar restauración de pestaña como respaldo completo de aplicación/MongoDB.

#407 sigue bloqueando: custodio/anclas reales independientes, backup completo independiente/retención/accesos/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores/separación admin-app, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final. Render contexto previo sin workspace confirmado; salud/live/configuración actuales no revalidados. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauraciones productivas/costos nuevos. Tarea activa. Plan/evidencias/SHA/siguiente en evidencias/ADOPCION_RESCATE_PREPARACION_R298.json.
