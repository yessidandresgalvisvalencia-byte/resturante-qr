# Conservar y leer el recibo base V81 sin resolver el pendiente

## Plan r266 y entrada

Entrada real `5143f7f55bda5f62baa96489f981f8ff70d28bca`, árbol `712f7e6006ea10a44ad57edc6ec7fdc19956388e`, CI48971959091 success4/4. PR389 abierto/no fusionado en integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407/cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. README/instrucciones/continuidad/matriz y gastoInteligentePersonal revisados: próximo ingreso futuro y compra estricta ya implementados, sin repetirlos.

Un bloque: después de consultar y cotejar un recibo base propio, conservar copia local con el cuerpo original y su huella; leerla tras recargar sin nueva consulta HTTP. No resuelve el control pendiente, no reenvía solicitudes ni modifica caja/ledger/servidor. Es conservación de sesión; no backup independiente ni recuperación externa de pestaña cerrada.

## Criterios de aceptación

| Caso | Comportamiento |
| --- | --- |
| Recibo propio legado/contextual | Verifica C1, cinco campos originales, propietario y monto BigInt antes de escribir |
| Vínculo con solicitud | Verifica huella de POST canónico y literal exacto del cuerpo, sin reconstruir originales |
| Conservación | Clave por propietario+ID; sobre con versión, literal del recibo, literal de solicitud, huellas y usuario; lectura exacta después de escribir |
| Repetición equivalente | Conserva primer literal aunque cambie orden JSON; no sobrescribe ni duplica |
| Otro recibo incluso C1 válido pero distinto | Rechaza; mantiene primer original, no decide cuál sustituir |
| Recarga y vista | Revalida sobre/huellas/C1/vínculo y sesión antes de mostrar textContent; no GET adicional |
| JSON roto/alterado, versión/campo futuro o cambio externo | Rechaza sin reparar, truncar, reemplazar o borrar |
| Cuota, escritura ignorada, lectura fallida o sesión perdida | No declara conservación; conserva solicitud/pendiente. Si escritura llegó a persistir, próxima lectura puede verificarla |
| Carrera local | Relectura antes de escribir evita sustituir copia de otro intento; nunca efectos financieros |
| Aislamiento | Claves por usuario; otra cuenta normal no lee el recibo desde su vista; no acepta token cliente como frontera de seguridad servidor |

Sobre máximo32768bytes UTF8; literales de solicitud y recibo máximo16384bytes cada uno. Si combinación no cabe se rechaza íntegra. No aumenta cotas del servidor2000 eventos/8MiB ni del control100 pendientes. No enumera ni limpia otras claves. Crecimiento/espacio del navegador puede bloquear futuras conservaciones: mantener originales; archivo/copia cifrada externos y administración de capacidad siguen pendientes.

El literal del recibo es JSON.stringify de la respuesta ya decodificada capturada antes del primer await, no bytes originales del transporte ni firma externa. Sello SHA256 del sobre enlaza dominio/propietario/huella de solicitud/cuerpo literal/recibo literal; no aporta autenticidad frente a control total de navegador. Recibo histórico no acredita saldo/estado actual. La solicitud original y el control existente no se reescriben para añadir recibos.

## Integración y pruebas

27 pruebas nuevas: legado/contexto/monto máximo exacto, recarga, repetición con distinto orden, campos contradictorios y válidos C1 alternativos, corrupción del sobre/cuerpo/huella/usuario/versión/campo futuro, JSON roto/capacidad, propietario inválido, fallos de cuota/lectura/escritura ignorada/readback, captura antes del await, cambios de sesión/externos, concurrencia y control original bloqueado/intacto. Suite local2884:2875 aprobadas/9 omitidas,0 fallos/canceladas (48811.346645ms); ci:personal353:349/4,0 fallos (4891.391756ms). --enforce exit1 confirmado por evidencia productiva pendiente. Fuente final cd894bbe4ab150f5b3a13cfc22b67b19fc6a2f9f, árbol b4cd5a8f1611693a4f1eddec9cb44b0d13b29541 publicada con lease.

Helper Mongo autorizado existente: toma recibo de seis GET reales/JWT real del fixture y lo conserva/recupera mediante API pública nueva; comprueba repetición sin reescritura/aislamiento/contradicción y huellas BSON/caja idénticas, un único POST original. No inicia Mongo local ni modifica producción.

Helper Chromium existente en390/768/1440: HTML/scripts reales con red sintética interceptada; cuota sintética rechaza conservación sin tocar solicitud; siguiente GET conserva literal, alterado/404 no reemplazan, recarga recupera sin GET nuevo, logout/otra cuenta y sin desborde. Resultados y capturas del CI existente verificados a continuación; sin instalación/descarga de Chromium local.

## Incidente de verificación y corrección

Primer SHA publicado b7d31d448c7fd2a88bf2c813190e164a17063c7e, CI48975755892: Chromium150636716240 falló porque el selector heredado #v81BaseVista pre encontró ahora cuerpo y recibo. Se corrige el ensayo para identificar explícitamente el cuerpo con pre:not(.v81BaseRecibo), manteniendo aserciones independientes del recibo literal y sin debilitar gates/timeouts. No se declara ese SHA verde. Se verificó CI completo para el SHA corregido, como se detalla a continuación.

CI48975988552/48975988531 success12/12 en intento1 del SHA corregido exacto. Primer SHA b7d31d448c7fd2a88bf2c813190e164a17063c7e tuvo fallo del selector Chromium heredado que encontraba cuerpo y recibo; corrección cd894bbe4ab150f5b3a13cfc22b67b19fc6a2f9f distingue ambos y mantiene aserciones del literal, sin debilitar gates/cuotas/timeouts ni repetir a ciegas. Módulo CI2884:2875 aprobadas/9 omitidas, núcleo85/85, contratos61/61 y ci:personal349/4.

Mongo autorizado117/117 en75107.908214ms: recibo de GET real/JWT real conservado y leído literal tras recarga, repetición sin reescritura/otro usuario sin recibo/contradicción rechazada, cuerpo/control bloqueado y huellas BSON/caja intactos. Seis GET existentes y un único POST original, sin efectos adicionales. Backend33/33 en91039.868253ms, timeout de prueba principal120000 sin cambios; no acredita carga/estabilidad/mejora causal.

Chromium17/17 en27569.915765ms,390/768/1440: cuatro GET explícitos por ancho (cuota simulada fallida, válido conservado, alterado y404); recarga lee recibo exacto sin GET nuevo, original pendiente intacto/ceroPOST/logout/aislamiento/sin desborde. Red interceptada, no dispositivo físico/Safari. Tres nuevas capturas recibo-base-conservado con SHA256 en evidencia; artefacto16617172310 / fp-recuperacion-browser-cd894bbe4ab150f5b3a13cfc22b67b19fc6a2f9f,2049411bytes no expirado al consultar. No es backup independiente.

Copia sintética de regresión68 colecciones/194 documentos/267030bytes,18 propietarios/saldo cuentas41566minor; captura77ms/restauración1020ms/edad1114ms,custodiaIndependiente=false/rpoProduccion=false. No prueba recuperación productiva. Auditoría de dependencias productivas0 vulnerabilidades conocidas y2 moderadas de desarrollo pendientes; no garantiza ausencia de vulnerabilidades.

[Informe trazable](evidencias/ARCHIVO_RECIBO_BASE_R266.json). SHA/CI del checkpoint documental en historial/PR, sin atribuirle otra ejecución funcional.

## Límites y checkpoint recuperable

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; diseñar resolución explícita vinculante conservando referencia/cuerpo/recibo, copia cifrada externa de intención y ampliación de capacidad sin pérdida de fuentes. Este bloque no resuelve ni elimina pendientes, no preserva copia tras cerrar/limpiar pestaña, no protege contra XSS/control completo de navegador y no prueba aceptación manual ni Safari/dispositivo físico.

#407 sigue abierto: custodio/anclas reales, copias independientes completas/retención/accesos/llaves/RPO-RTO productivos, roles/índices reales, cobertura completa/migración/compatibilidad/carga/auditoría externa/aceptación manual/dispositivos pendientes. --enforce debe seguir bloqueando sin evidencia. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos. GitHub publicado no equivale a Render desplegado/verificado.
