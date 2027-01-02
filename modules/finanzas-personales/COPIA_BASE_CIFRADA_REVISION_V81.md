# Copia base cifrada y recuperación en revisión aislada

## Plan r269 y entrada

Entrada real `5106cffa1d3f7ef2018eb7bba22419766c330c3f`, árbol `b9c27a2146bb64c082c578609546ac63e473df76`, CI48988583653 success4/4. PR389 abierto/no fusionado hacia feature/finanzas-personales, rama integration/fp-hormiga-clasificacion-credito-v81, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. #407/cuerpo/cuatro comentarios, instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados; fechas futuras y compra estricta ya resueltas, sin repetirlas.

Un bloque funcional: descargar copia cifrada de solicitudes/recibos/catálogo base referenciados y abrirla en revisión aislada del mismo usuario, incluso desde otra sesión sin los originales activos. Reutiliza cifrado existente AES-256-GCM, sal16bytes/IV12bytes aleatorios, tag128, PBKDF2-SHA256 con600000 iteraciones y frase16–256 caracteres. Sin dependencias nuevas ni cambios del algoritmo compartido. No instala un control activo ni resuelve pendientes: recupera cuerpos y recibos para consultar; instalación/verificación productiva siguen pendientes.

## Criterios de aceptación

| Caso | Resultado |
| --- | --- |
| Captura | Literales de control/catálogo y recibos referenciados intactos; no Authorization/tokens/frase dentro del paquete |
| Validación | Control original, huellas, C1/propietario/importe/fechas de recibos y catálogo mediante lectores existentes en Map aislado de solo lectura |
| Otro flujo o referencia sin cuerpo | Rechaza copia entera, no omite silenciosamente ni reconstruye |
| Recibo contradictorio, campos futuros/duplicados/capacidad | Rechaza, conserva fuentes |
| Copia individual ausente pero catálogo válido | Conserva ausencia literal y recibo del catálogo, sin recrear clave faltante |
| Fuente cambiada durante cifrado | Relectura detecta cambio y no entrega snapshot mezclado |
| Frase incorrecta, otro usuario, archivo/autenticador/metadatos alterados | No muestra revisión ni toca control/destino |
| Revisión aislada | Cuerpos/recibos exactos, indicadores de pendientes del archivo, sin leer/escribir destino activo ni enviar HTTP |
| Abrir repetidamente | Misma revisión; cero efectos financieros y sin instalar/resolver |
| Interfaz | Descarga real, frase limpiada, resultado tardío descartado al salir, sin doble descarga; vista textContent y sin desborde |

Paquete FP_BASE_PORTABLE_V1 / SOLO_SOLICITUDES_RECIBOS_BASE_V81: usuario, controlOriginal, catalogoOriginal, recibosOriginales por ID (original literal o null). IDs alcanzables = unión exacta de solicitudes pendientes y catálogo, hasta200; no se escanean claves huérfanas sin referencia. Control100/catálogo100 y4MiB/sobre32KiB/literales16KiB intactos. Plano máximo8MiB y archivo cifrado12MiB según motor existente. Usuario cifrado dentro del contenido; marco externo genérico autenticado y scope interno estricto impiden aceptar una copia de otro diario como base. No incluye MongoDB, otros diarios ni archivos no referenciados; no es copia completa de la aplicación.

22 pruebas nuevas con criptografía real y controles aislados: literales/dinero máximo/centavos, lectura en destino inaccesible, idempotencia de revisión, frase/usuario incorrectos, aleatoriedad, campos/duplicados/IDs/ausencias, corrupción, referencia de otro flujo, capacidad, datos cifrados alterados, archivo auténtico de otro diario, fuente cambiante, copia vacía explícita, doble descarga y resultado tardío/logout. Módulo local2958:2949 aprobadas/9 omitidas,0 fallos/canceladas (30661.233686ms); ci:personal353:349/4,0 fallos (3539.724642ms). --enforce exit1 confirmado; Fuente final0c9368f20c2a66d4eeb562f0d9f7d73bb871d977, árbol3c4118eff3dbd0beb0c6e9c93fb5f06835f07b12 publicada con lease.

Helper Mongo autorizado existente exporta dos recibos de HTTP/JWT reales y una intención local pendiente: tres filas recuperadas en revisión aislada/una pendiente, Map original intacto, huellas BSON de ledger/caja tras commit idénticas y cero POST/GET agregados por copia. Registra bytes/huella del archivo y tiempos de exportación/apertura. Sin iniciar Mongo local ni tocar producción.

Helper Chromium existente en390/768/1440 descarga el archivo cifrado desde UI real; otra sesión/contexto sin datos activos rechaza frase incorrecta y abre la copia correcta, muestra cuerpos/recibos exactos y conserva control/catálogo destino ausentes. Abrir invalida indicadores de gasto; logout limpia vista/frase/archivo. Layout/capturas y cero POST/GET adicionales del escenario. Red sintética interceptada, no dispositivo físico/Safari. Resultados/capturas verificados en CI existente; sin descarga local de Chromium.

## Incidente del ensayo y corrección

Primer SHA6bb1b3d205109de5595f96c94967cc76a7e64677, CI48993977452/Chromium150694723658: la copia se abrió, pero el inicializador del contexto aislado reinyectaba JWT tras la recarga de logout, impidiendo observar app oculta. Se corrige semilla única de sesión como en el contexto original, manteniendo comprobaciones de logout/frase/archivo/vista y sin debilitar gates/timeouts. CI completo del SHA corregido verificado a continuación.

CI48994329253/48994329288 success12/12 en intento1 del SHA final exacto0c9368f20c2a66d4eeb562f0d9f7d73bb871d977. Primer SHA6bb1b3d205109de5595f96c94967cc76a7e64677 falló en Chromium porque el inicializador aislado reinyectaba JWT tras logout/reload; corrección de semilla única conserva todas las aserciones de salida y limpieza, sin debilitar gates/cuotas/timeouts ni repetir a ciegas. Módulo CI2958:2949 aprobadas/9 omitidas, núcleo85/85, contratos61/61 y ci:personal349/4.

Mongo autorizado117/117 en105744.348079ms: recibos de HTTP/JWT reales y una intención pendiente local, cifrado real8796bytes/huella SHA256 en evidencia; tres filas/una pendiente recuperadas en revisión aislada, propietario ajeno rechazado, fuentes locales y huellas BSON de ledger/caja tras commit intactas, cero POST/GET añadidos por copia. Exportación159ms/apertura156ms de ese ensayo; no son RPO/RTO productivos ni instalación activa. Backend33/33 en111554.861093ms de proceso total; timeout de prueba principal120000 sin cambios, distinto del total. No acredita latencia/SLO/carga/estabilidad/mejora causal.

Chromium17/17 en34925.604558ms,390/768/1440: descarga real7236bytes por ancho con huella individual, frase incorrecta rechazada, otra sesión/contexto sin control/catálogo activos abre cuerpos/recibos exactos para revisión, sin instalar ni agregar POST/GET; originales fuente intactos, logout limpia vista/frase/archivo y sin desborde. Red sintética interceptada, no dispositivo físico/Safari/aceptación manual. Tres capturas copia-base-revision con SHA256 en evidencia; artefacto16624619529 / fp-recuperacion-browser-0c9368f20c2a66d4eeb562f0d9f7d73bb871d977,2687218bytes no expirado al consultar. Retención CI no es backup independiente.

Copia sintética de regresión68 colecciones/194 documentos/267030bytes,18 propietarios/saldo cuentas41566minor; captura139ms/restauración1268ms/edad1411ms,custodiaIndependiente=false/rpoProduccion=false. No prueba recuperación productiva. Auditoría de dependencias productivas0 vulnerabilidades conocidas y2 moderadas de desarrollo pendientes; no garantiza ausencia de vulnerabilidades.

[Informe trazable](evidencias/COPIA_BASE_CIFRADA_REVISION_R269.json). SHA/CI del checkpoint documental en historial/PR, sin atribuirle otra ejecución funcional.

## Límites y siguiente paso

«Descarga solicitada» no acredita que el archivo esté guardado duraderamente ni fuera del dispositivo: la persona debe comprobarlo y conservar frase aparte. No podemos recuperar frase perdida; una frase débil reduce protección. No protección contra XSS/control completo de navegador mientras texto/frase estén en memoria, ni borrado seguro garantizado de memoria JS. La sesión original continúa en claro como antes; no se altera automáticamente ni se borra tras descargar.

Abrir solo recupera una vista de revisión; no instala fuentes/control activo, no libera incertidumbre, no acredita estado vigente/saldo actual ni es backup independiente/custodiado. Revisión es idempotente por ausencia de escrituras y efectos financieros. La instalación recuperable con marcadores conservadores, comparación de destino y verificación real de recibos queda pendiente. No sobrescribe producción ni hace restauraciones destructivas.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; diseñar e implementar instalación recuperable no destructiva con bloqueo de asesoría y verificación de recibos propios, ampliar capacidad verificable y obtener custodia/retención/llaves/RPO-RTO reales. #407/roles e índices productivos/cobertura completa/migración/compatibilidad/carga/auditoría independiente/aceptación manual/dispositivos pendientes. --enforce conserva bloqueo. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos. GitHub publicado no equivale a Render desplegado/verificado.
