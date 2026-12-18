# Evidencia portable de un intento de recuperación V81 — r299

## Checkpoint vigente r299 — 18 de diciembre de 2026, Colombia

Un bloque de API interna de evidencia de intentos de rescate: lectura por UUID propio, cifrado/apertura de decisión y acuse literales sin writes, HTTP, instalación, activación ni autorización de gasto. No enumera almacenamiento ni acredita historial completo. Acuse ausente se informa sin presumir éxito/fracaso financiero. Fecha cliente; validación de dueño/UUID/campos/huella/fecha/tamaño, relectura tras hash/cifrado y aislamiento de tipos; otro dueño/adulteración/conflicto/sesión fallan sin reparar. Interfaz de selección/descarga/apertura e índice completo recuperable pendientes, no contados como terminados.

Fuente `4ae2c279fd46cba5e0682f4c63b34ea8411354ce`, árbol `385e017361afae1a2266d4d6f8bfd2453f236464`, padre `89a293c37b0bd0c0cf8c794c6a5bcdf7791225dc`. CI [V81 50364730500](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50364730500) y [Seguridad 50364730485](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50364730485) success12/12 intento1, SHA exacto. Publicación expected_sha/force=false/árbol local-remoto igual. PR389 abierto/sin fusionar hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 issue abierto/cuatro comentarios sin nueva evidencia independiente; --enforce1.

17 casos nuevos,43/43 dirigida API/adopción. Módulo local3865 aprobadas/9 omitidas/0 fallos (154856.500138ms), antes de deduplicar preparación del mismo archivo en el fixture; ensayo final separado1/1 (128992.362864ms), mismos escenarios/aserciones. ci:personal349/4/0 (3382.527911ms). CI final módulo3865/9/0 (157141.868624ms), núcleo85/85 y contratos61/61. Seguridad ci:personal349/4/0 (3379.861499ms), npm0 alertas conocidas producción/2moderadas desarrollo pendientes. Omisiones no equivalen a aprobación.

Capacidad100 sintética:412 pares/4413600bytes, conflicto en última fuente sin writes, cuota tardía con parciales conservados, reanudación sin reemplazar,100GET propios nuevos para activar y replay que conserva intentos/fuentes y vuelve a bloquear;0POST/GET en adopción. CI142893.603484ms; locales127137/152483/154550/128828ms. **Rendimiento máximo pendiente: exceden120s; watchdog Node no es cota de trabajo síncrono/microtareas. No afirmar SLO, estabilidad o mejora causal.** Límites, gates, cuotas, esperas y timeouts intactos.

Mongo autorizado sintético117/117 (142304.307418ms), backend33/33 (95263.976837ms), Chromium18/18 (101868.619667ms),0 fallos/cancelaciones/omisiones. HTTP/JWT/Mongo confirma dos intentos derivados de recibo propio, lectura del anterior tras replay, cifrado/apertura literal, dueño ajeno rechazado, fuentes/BSON intactos y0GET/POST agregados. WebCrypto real Chromium390/768/1440 confirma API interna, literal/acuse/destino vacío/sin writes ni autorización y0GET/POST. Red interceptada; no nueva interfaz, capturas, dispositivos físicos, Safari ni aceptación manual.

Diagnóstico Mongo218eventos/105TERMINADO/max1/sin aborto ni emisión fallida, FIN142070.510904ms/180000; backend70eventos/32TERMINADO/max2/sin aborto ni emisión fallida, FIN94793.549635ms/120000. Ensayo sintético, no producción ni atribución causal. No custodia independiente ni backup integral: preparación no incluye todos los diarios y este comprobante no restaura fuentes financieras; conservar UUID/archivo/frase aparte.

[Informe y criterios](INTENTO_RESCATE_PORTABLE_V81.md), [evidencias/SHA/resultados](evidencias/INTENTO_RESCATE_PORTABLE_R299.json). Siguiente: interfaz de acceso a intentos identificados y copia cifrada con sesión/doble clic/cancelación/reapertura; índice recuperable sin inventar completitud; optimizar capacidad con medición y guardas completas. #407, custodia/anclas/backups independientes/retención/accesos/llaves/restauración aislada/RPO-RTO, permisos/índices/validadores/admin-app separados, migración/carga/compatibilidad/dispositivos/auditoría final productivos pendientes. Render salud/live/configuración actuales no revalidados, contexto anterior sin workspace confirmado. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/costos nuevos. Tarea activa.

18 de diciembre de 2026, Colombia. Exclusivamente Personal. Entrada GitHub `89a293c37b0bd0c0cf8c794c6a5bcdf7791225dc`, árbol `fae6eb89862123b24b9a66be97c4a91f0d798669`; PR389 abierto/sin fusionar, base `feature/finanzas-personales` / `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto, cuatro comentarios históricos sin evidencia independiente nueva. CI de entrada50335098513 success. Instrucciones suministradas, continuidad, matriz y gasto inteligente revisados: este último mantiene fecha verificable, ingreso futuro e importe, saldo conciliado y obligaciones confirmadas. No AGENTS.md físico encontrado.

Un bloque de API de evidencia portable; capacidad100 es validación del mismo bloque, no un bloque funcional adicional.

## Bloqueo de integración observado al cierre

Consulta REST fresca de PR389 después del checkpoint `b1e6430fa482deae0521dfd51fedbf596be01052`: `mergeable=false`, `mergeable_state=dirty`, `rebaseable=false`; base652126a03f19fbec3c529cad1e84bff11cd3699e. No confundir CI verde con ausencia de conflictos o autorización de integrar. No se ha intentado merge/rebase ni modificado feature/main. Siguiente prioridad independiente: identificar rutas en conflicto y preparar resolución únicamente en Personal con lease y pruebas; si exige cambios fuera de alcance, conservar bloqueo exacto sin eludirlo. Después continuar UI/índice y latencia. Este registro no cuenta como otro bloque funcional.

## Alcance implementado

API interna del módulo portable: `leerIntentoRescate(token, UUID)`, `exportarIntentoRescate(token, UUID, frase)` y `abrirIntentoRescate(token, archivo, frase)`. Lectura directa de exactamente las claves del intento solicitado y su acuse; no enumera storage ni presume un journal completo. Solo dueño local, UUID y literales válidos. Comprueba campos estrictos, fecha ISO declarada por el cliente, origen CLIENTE_LOCAL, huella de rescate y SHA256 de la decisión contra el acuse. UUID dentro del original debe coincidir con la clave solicitada. Relee fuentes después del hash y después del cifrado; cambios de sesión/originales fallan sin escribir ni reparar.

Paquete `FP_INTENTO_RESCATE_LOCAL_V1`: dueño, decisión original literal y acuse original literal o null. Ausencia de acuse se informa como SIN_ACUSE_CONSERVADO: no acredita fracaso ni éxito financiero. Un acuse válido acredita solo que se conserva un acuse local coherente, nunca estado actual del servidor, saldo, recuperación productiva o autorización de gasto. Se puede leer un intento anterior tras repetición sin depender del puntero más reciente.

Copia AES-256-GCM/PBKDF2-SHA256600000 mediante componente existente, frase16..256, IV12/sal16; límites8MiB plano/12MiB archivo intactos y cada literal del intento acotado4096bytes. Apertura en destino vacío valida dueño, integridad cifrada y contrato; no instala controles ni fuentes, no activa, no escribe storage, no realiza GET/POST. La copia general de preparación rechaza este tipo: no puede usarse como paquete de restauración financiera. No agrega dependencias ni servicios.

Este lote entrega la API de evidencia y su integración en el ensayo HTTP/JWT/Mongo; interfaz para selección/descarga/apertura y catálogo completo de intentos siguen pendientes. No contar esa interfaz como terminada. No se indexan ni borran intentos anteriores. Guardar UUID, archivo y frase por separado es necesario; sessionStorage puede perderse. No es custodia independiente, retención garantizada, defensa frente a XSS/administrador o respaldo de MongoDB.

## Criterios de aceptación del lote

| Criterio | Verificación |
| --- | --- |
| Selección exacta por dueño/UUID | UUID inválido, ajeno, ausente o discordante rechazan sin writes |
| Originales y acuses | Lectura/replay literal; campos extra, fecha inválida, hash adulterado y exceso rechazan |
| Fallos seguros | Sesión obsoleta y cambio externo durante hash/cifrado conservan datos nuevos, sin reparación |
| Copia portable | Roundtrip literal en destino vacío; frase/dueño/cifrado alterados rechazan; sin instalación ni HTTP |
| Integración | Dos intentos de recuperación derivados de recibo HTTP propio y JWT real, copia y apertura, snapshot local/BSON intacto |
| Capacidad100 | Ensayo con conflicto final, cuota tardía, reanudación, cotejo nuevo y replay; resultado exacto en evidencia |

No se cambian gates, cuotas, esperas, timeouts ni criterios de liberación. Las pruebas son sintéticas y no equivalen a carga o SLO productivo. La API también se ensaya directamente en WebCrypto de Chromium390/768/1440 con red interceptada, sin controles ni writes permitidos; la UI actual permanece en regresión. No nuevos dispositivos físicos, Safari ni aprobación manual. Las mediciones iniciales locales del máximo127137 y152483ms exceden120s; el watchdog de Node no equivale a una cota de rendimiento para trabajo síncrono/microtareas. No declarar cumplimiento temporal, SLO ni estabilidad. Se elimina preparación duplicada del mismo archivo en el fixture, conservando todos los escenarios/aserciones y límites; medir CI exacta antes de concluir.

## Plan y siguiente paso recuperable

Validar el lote localmente; publicar con HEAD comprobado y expected_sha/force=false; confirmar CI del SHA exacto y versionar resultados/SHA en evidencia y continuidad. Luego completar acceso desde interfaz a intentos identificados y copia cifrada con pruebas de cancelación, sesión, doble clic y reapertura, sin enumerar datos ajenos ni presentar historial completo. Diseñar índice recuperable de intentos nuevos sin perder los previos huérfanos; no inventar completitud.

#407 y `--enforce` siguen bloqueando liberación hasta evidencia independiente real: custodia/anclas, backups independientes con retención/acceso/llaves y restauración aislada con RPO/RTO; permisos/índices/validadores MongoDB y credenciales admin/app separadas; migración, carga, compatibilidad operativa, dispositivos y auditoría final. Render contexto anterior sin workspace confirmado; salud/live/configuración actuales no revalidados. Sin merge, Render, main, Empresarial, Blushéa, datos reales, borrados, restauración productiva ni costos nuevos. Tarea activa.
