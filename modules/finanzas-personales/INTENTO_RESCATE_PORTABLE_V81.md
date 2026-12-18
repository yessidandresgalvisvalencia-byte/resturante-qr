# Evidencia portable de un intento de recuperación V81 — r299

18 de diciembre de 2026, Colombia. Exclusivamente Personal. Entrada GitHub `89a293c37b0bd0c0cf8c794c6a5bcdf7791225dc`, árbol `fae6eb89862123b24b9a66be97c4a91f0d798669`; PR389 abierto/sin fusionar, base `feature/finanzas-personales` / `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto, cuatro comentarios históricos sin evidencia independiente nueva. CI de entrada50335098513 success. Instrucciones suministradas, continuidad, matriz y gasto inteligente revisados: este último mantiene fecha verificable, ingreso futuro e importe, saldo conciliado y obligaciones confirmadas. No AGENTS.md físico encontrado.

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
