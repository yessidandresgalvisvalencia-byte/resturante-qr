# Recarga pendiente ante evento remoto — r237

10 de diciembre de 2026, Colombia. Un bloque funcional: no perder una actualización financiera recibida durante la carga del panel; invalidar su observación anterior y agrupar avisos pendientes por sesión. Solo Finanzas Personales; sin cambios de cálculo monetario, autenticación, permisos, datos reales, gates, merge o Render.

## Resultado verificado

Fuente `c54a9d83a573e2ffe09f99187f00a89c99b9bde3`, árbol `6f403928113f4c815ca1d71a950f82f3b0deff01`. CI48656498216 y48656499233:12/12 jobs aprobados en primer intento. Mongo111/111, navegador/backend33/33 y aislado5/5 sin omisiones/fallos. Módulo remoto2441/9 omitidas, núcleo85 y contratos61 aprobados. Un bloque completo en el alcance probado; aceptación global=false. [Evidencia estructurada](evidencias/RECARGA_REMOTA_PANEL_R237.json).

Chromium390/login real: primera respuesta de resumen retenida; ingreso1000minor registrado mediante HTTP real; un aviso por Socket.IO autorizado; dos lecturas de resumen; resultado actual1000minor con una sola transacción y snapshot intacto. La respuesta anterior no impide la nueva consulta. Unidad dinámica: ráfaga100 durante una lectura produce exactamente una lectura posterior; errores/obsolescencia/cambio de token/sesión/ocultamiento conservan límites de propiedad.

MediciónSHA coincidente:5254 solicitudes terminadas/0 pendientes, máximo12; navegador97627.237292ms bajo120000, sin ampliar gates. HOME/RESUMEN/PATRIMONIO180 cada una frente178 anteriores; el nuevo escenario aporta dos observaciones. No demuestra mejora causal de velocidad ni estabilidad futura. Recuperación existente68 colecciones/114 documentos/10 propietarios intacta, restauración1041ms; custodiaIndependiente=false/rpoProduccion=false.

## Entrada y hallazgo

HEAD real #389:c6041bd294203176aed0f2c8b405330c8a8d0178; árbolbe9f3927392bfcdcd9c66662f48c849597836529 coincide con índice local. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e; integración integration/fp-hormiga-clasificacion-credito-v81. PR abierto/no fusionado; #407 abierto/cuerpo y cuatro comentarios revisados sin evidencia independiente nueva. CI entrada48645177767 success. Releídos instrucciones, README raíz/módulo, matriz/checkpoint, medición r236, carga del panel y realtime; sin AGENTS.md local. HEAD local antiguo no se usa para publicar.

La medición previa muestra178 lecturas HOME/RESUMEN/PATRIMONIO. No son todas duplicados eliminables. Hallazgo: el callback financiero del socket llamaba load(); si ya existía carga de esa sesión/revisión, reutilizaba su promesa y descartaba la necesidad de otra observación. Una respuesta capturada antes de un cambio remoto podía quedar visible sin nueva lectura. Prioridad: coherencia de Disponible Hoy antes de optimización. No se introduce caché de saldos.

## Plan y aceptación

| Caso | Criterio |
| --- | --- |
| Aviso durante carga | Invalidar autorización/asesoría anterior al recibir aviso, marcar observación remota y dejar una recarga pendiente. Respuesta anterior no puede pintar cifras al quedar obsoleta. |
| Ráfaga | Cien avisos mientras una lectura está detenida producen una sola lectura posterior, sin cien solicitudes simultáneas. Eventos posteriores durante otra lectura conservan su siguiente recarga. |
| Propiedad | Recarga pendiente vinculada a token y revisión de sesión; cambio de token/sesión u ocultamiento descarta la cola anterior. No comparte resultados ni datos entre usuarios. |
| Carga pública | aria-busy permanece activo hasta finalizar la lectura vigente; no se libera por finalización antigua. Un error conserva indicadores sin autorización y permite nueva lectura. |
| Integración física | Chromium autenticado mantiene respuesta anterior de resumen retenida, registra ingreso por API real de otro cliente del mismo propietario y recibe aviso por Socket.IO autorizado. Tras liberar la respuesta, exige una nueva lectura con ingreso1000minor y snapshot financiero intacto/una sola transacción. |
| Gates | Mantener33 casos, todas sus aserciones,120s/job8min y medición sin datos privados. No afirma mejora de velocidad por modificar el orden. |

Veintidós dirigidas aprobadas: errores, ráfaga, evento sin carga, identidad y respuesta exitosa obsoleta. Sintaxis/diff-check aprobados; cuatro contratos de canal aprobados. Suite local2441 aprobadas/9 omitidas/0 fallos (25922ms), ci:personal349/4 (1686ms). CI exacta se consigna al finalizar. Mongo local no se inicia: integración física solo en job efímero autenticado existente.

No hay restauración/borrado/migración de datos reales. La marca remota es identidad de observación, no una secuencia financiera ni evento ledger. No sustituye verificación de cadena, recibos o revisiones de servidor. Un flujo continuo de cambios requiere lecturas sucesivas; no se prometen cero latencia, carga constante o estabilidad de CI.

Siguiente: verificar SHA y medición real, revisar solicitudes repetidas restantes sin debilitar coherencia; recuperar pagos/conciliación histórica y resolver moderadas dev. #407/custodio/anclas independientes reales, respaldo externo/retención/acceso/llaves/RPO-RTO, roles/índices productivos e históricos completos/dispositivos/carga/compatibilidad siguen pendientes. Se mantiene --enforce; sin certificación externa ni garantía absoluta. Tarea activa; integrar/desplegar solo con aceptación global.
