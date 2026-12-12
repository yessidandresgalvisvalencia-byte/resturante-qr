# Resolver pendiente base con cuerpo y recibo accesibles

## Plan r267 y entrada

Entrada real `44be8be0dd06107d03d6cd57f51f79acd5b69616`, árbol `40127d88bb7b1d3cca73e8fc6330a4767a9fe314`, CI48976546422 success4/4. PR389 abierto/no fusionado hacia feature/finanzas-personales, rama integration/fp-hormiga-clasificacion-credito-v81 y base `652126a03f19fbec3c529cad1e84bff11cd3699e` intactas. #407/cuerpo/cuatro comentarios, instrucciones, README, continuidad, matriz y gastoInteligentePersonal revisados. Próximo ingreso futuro y compra estricta ya implementados; no repetir.

Un bloque funcional: resolver explícitamente un pendiente base V81 solo después de verificar y conservar cuerpo/recibo en un catálogo accesible al mismo usuario. Botón «Resolver pendiente con recibo», confirmación de la persona y vista «Ver recibos base conservados». Sin GET adicional al cerrar/consultar catálogo, sin reenviar POST ni modificar datos financieros del servidor. El recibo histórico no acredita saldo actual: cambio de control invalida Disponible Hoy y exige actualizar fuentes antes de decidir.

## Criterios de aceptación

| Caso | Resultado requerido |
| --- | --- |
| Confirmación cancelada/ausente | No escribe catálogo ni resuelve control |
| Recibo propio ya conservado y solicitud exacta | Audita huella de solicitud/C1/sobre, copia literal íntegra al catálogo y verifica lectura antes de resolver |
| Recibo ausente, ajeno, cuerpo/huella discordante | No inventa prueba ni cierra |
| Repetición del cierre | Verifica las mismas copias, sin reescribir ni duplicar catálogo/control |
| Fallo/cuota/escritura ignorada/readback de catálogo | Pendiente intacto; conserva copia individual |
| Fallo al guardar control después del catálogo | Catálogo accesible y copia individual intacta; bloqueo conservador, permite revisar/reintentar |
| Interrupción/cambio de sesión/control/recibo/catálogo durante await | No declara éxito ni sustituye cambios externos; copias ya escritas se conservan |
| Otro usuario normal | No ve catálogo propio ni puede cerrar usando recibo ajeno |
| Catálogo corrupto/futuro/duplicado/fuera de capacidad | Rechaza íntegro, no repara ni compacta ni entrega parcial |
| Recarga/cierre completado | Cuerpo original y recibo literal siguen visibles en catálogo independiente de lista de pendientes |
| Límite100 | Bloquea entrada101 sin borrar, truncar o aumentar otras cotas |

El catálogo es una proyección local única por propietario, máximo100 entradas/4MiB; cada entrada conserva literalmente el sobre previo máximo32KiB y sus literales16KiB. Añade entradas manteniendo todas las anteriores; la copia individual nunca se borra. El control de pendientes se actualiza únicamente después de la copia verificada, por el resolutor existente con comparación de original/huella/ID y rechazo de operaciones en curso. No se afirma transacción atómica entre claves del navegador: interrupción puede dejar evidencia catalogada y pendiente todavía abierto. La vista lo describe como evidencia conservada para resolución, no como prueba de cierre o saldo.

23 pruebas nuevas y regresiones dirigidas: cierre/contexto, cancelación, repetición, recibo ausente, cuerpo/huella/ID discordantes, propietario ajeno, cuota/escritura ignorada/readback, error al guardar control, operación activa, corrupción/capacidad/duplicados, sesión/cambio externo, acumulación de originales y lectura aun con control roto. Módulo local2907:2898 aprobadas/9 omitidas,0 fallos/canceladas (42607.671914ms); ci:personal353:349/4,0 fallos (5319.05344ms). --enforce exit1 confirmado; Fuente final377c1ac2728bfc78ca77ae2b630bd6e9056fef40, árbol b25f6ddfdd7609ddbd54187e3aff9b8884a50feb publicada con lease.

Helper Mongo autorizado existente añade cierre con recibo real/JWT real: cancelación preserva, cierre copia/cierra, recarga lee cuerpo/recibo, repetición no reescribe, otra cuenta no accede y huellas BSON/caja siguen idénticas. Mantiene seis GET y un único POST original del ensayo, sin efectos adicionales. No Mongo local ni producción.

Helper Chromium existente en390/768/1440 añade cancelar/aceptar confirmación y vista de catálogo tras cierre, lectura del literal exacto, aislamiento/logout/sin desborde y nuevas capturas. HTML/scripts reales con red sintética interceptada; sin dispositivo físico/Safari. Resultados/capturas verificados en CI existente, sin descarga local.

## Compatibilidad de interfaz

Revisión posterior al primer SHA0be7b7ae2d1a7714cf8535bd021ea74e92cdf9dd: el cierre solo se ofrece si botón/estado/vista del catálogo están presentes. HTML anterior con scripts nuevos conserva solicitudes y recibos pero no ofrece resolver. Prueba con ambos DOM y control real; no se elimina la evidencia para compatibilizar. CI completo del SHA con esta guarda verificado a continuación.

CI48982689023/48982688996 success12/12 en intento1 del SHA final exacto377c1ac2728bfc78ca77ae2b630bd6e9056fef40. Fuente inicial0be7b7ae2d1a7714cf8535bd021ea74e92cdf9dd también tuvo CI verde; revisión de compatibilidad posterior añade prueba DOM anterior/completo y guarda que exige vista de catálogo antes de ofrecer cierre. No gates/cuotas/timeouts debilitados. Módulo CI2907:2898 aprobadas/9 omitidas, núcleo85/85, contratos61/61 y ci:personal349/4.

Mongo autorizado117/117 en107633.878556ms: recibo de GET/JWT reales, cancelación sin cierre, copia literal antes de resolver, cuerpo/recibo accesibles tras recarga/cierre, repetición sin reescritura, otra cuenta sin catálogo y huellas BSON/caja intactas. Mantiene seis GET existentes y un único POST original, sin efectos adicionales. Backend33/33: duración total del proceso120200.395862ms; timeout de prueba principal120000 sin cambios, distinto del total del proceso. No acredita latencia/SLO/carga/estabilidad/mejora causal.

Chromium17/17 en24891.912271ms,390/768/1440: cuatro GET previos por ancho; cancelar no escribe catálogo/cierra, aceptar conserva y resuelve, vista de cuerpo/recibo exactos tras cierre, sin GET al cerrar/ver catálogo, ceroPOST, logout/otra cuenta/sin desborde. Red interceptada, no dispositivo físico/Safari. Tres capturas resolucion-base con SHA256 en evidencia; artefacto16619619775 / fp-recuperacion-browser-377c1ac2728bfc78ca77ae2b630bd6e9056fef40,2201569bytes no expirado al consultar. Retención CI no es backup independiente.

Copia sintética de regresión68 colecciones/194 documentos/267030bytes,18 propietarios/saldo cuentas41566minor; captura152ms/restauración1471ms/edad1602ms,custodiaIndependiente=false/rpoProduccion=false. No prueba recuperación productiva. Auditoría de dependencias productivas0 vulnerabilidades conocidas y2 moderadas de desarrollo pendientes; no garantiza ausencia de vulnerabilidades.

[Informe trazable](evidencias/RESOLUCION_BASE_CONSERVADA_R267.json). SHA/CI del checkpoint documental en historial/PR, sin atribuirle otra ejecución funcional.

## Límites y siguiente paso

La copia sigue en sessionStorage sin cifrado adicional: cerrar/limpiar pestaña puede perderla. No es backup independiente ni firma/ancla externa, no protege frente a XSS/control total de navegador ni convierte el JWT decodificado por cliente en frontera de seguridad. Protección de autenticidad del servidor sigue en GET privado con JWT real y auditoría completa; no hay nuevos endpoints de escritura.

Este lote cubre el cierre explícito de solicitudes pendientes con recibo conservado. La respuesta exitosa de POST base todavía pasa por la confirmación automática genérica de api (j.ok/finalizar CONFIRMADA), sin homologar este catálogo ni el cotejo vinculante. Ese flujo sigue pendiente antes de producción y no queda certificado por este informe. Prioridad siguiente: someter también el reconocimiento automático base al recibo propio y a conservación verificable, antes de extender la copia cifrada externa.

Resolver elimina la incertidumbre local de esa referencia y conserva evidencia; no certifica estado vigente del movimiento ni integra ese ledger con caja. Otros pendientes/bloqueos siguen vigentes y autorización de Disponible Hoy se invalida. Si desaparece la copia individual, catálogo íntegro permite leer evidencia, pero el cierre no reconstruye ni instala automáticamente la copia faltante. Si se borran todas las copias locales no hay recuperación garantizada. Se requiere copia cifrada externa/recuperación verificable y paginación/capacidad para más de100 resoluciones antes de producción.

Siguiente: verificar HEAD/base/#389/#407/CI/checkpoint; homologar reconocimiento automático base con recibo vinculante/catálogo y después desarrollar copia cifrada externa de intención/recibos/catálogo y recuperación no destructiva, ampliar capacidad verificable y continuar criterios reales #407. Custodio/anclas independientes reales, copias completas/retención/accesos/llaves/RPO-RTO productivos, roles/índices productivos, cobertura completa/migración/compatibilidad/carga/auditoría externa y aceptación manual/dispositivos siguen pendientes. --enforce mantiene bloqueo. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos. GitHub publicado no equivale a Render desplegado/verificado.
