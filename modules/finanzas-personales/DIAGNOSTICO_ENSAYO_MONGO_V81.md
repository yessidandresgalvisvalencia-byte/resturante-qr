# Diagnóstico del presupuesto de Mongo autorizado — r296

## Resultado CI del SHA publicado — r296

**CI12/12 verde al primer intento** para be09faa7f18196b5f3a3bc075381d3f32dd3f08b/árbol9c04acc86b158589e03f0bd743c85921ed8f82aa/padre62f6cd8c7dd2dce85119180f690b438afac40d21. [V81 50308562262](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50308562262) y [Seguridad 50308562243](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50308562243), ambos success. Publicación con lease/force=false y árbol local/remoto idéntico. PR389 abierto/sin fusionar, basefeature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. Solo Personal.

Módulo3789 aprobadas/9 omitidas/0 fallos (141093.653764ms); núcleo85/85 y contratos61/61. ci:personal349/4/0 (2728.277545ms), npm producción0 alertas conocidas/desarrollo2 moderadas pendientes. Mongo autorizado117/117 (140464.965498ms), backend33/33 (91633.976814ms), Chromium interceptado18/18 (127904.27054ms). Cero fallos/cancelaciones/omisiones en esas tres integraciones; no físico/Safari/manual ni certificación externa.

Diagnóstico Mongo218eventos,105esperados/105registrados/105TERMINADO, max1activo,0pendientes-error-cancelados, sin aborto ni fallo de emisión, SHA exacto. FIN140243.077011ms/presupuesto restante39756.922989ms respecto a180000 intacto. Preparación12585.520038ms, migración/flujos127541.568829ms, limpieza115.035592ms. Backend70eventos/32TERMINADO/max2/sin aborto/emisión fallida; FIN91150.635543ms ante120000 intacto. TAP determina aprobación; estos tiempos no prueban estabilidad o mejora causal. R295 fallido/reintento permanece documentado.

| Caso | Duración observada | Lectura limitada |
| --- | --- | --- |
| M009 cuerpo base/recuperación HTTP |61746.039648ms | Incluye58000ms de Retry-After real:5 GET físicos/4 cotejos/1 HTTP429/0 POST agregado, fuentes/BSON intactos |
| M015 transferencias conversacionales |7789.484176ms | Tiempo del callback completo; sin atribución interna |
| M101 backup cifrado aislado |5998.252613ms | Fixture sintético/lector separado, sin custodia independiente |
| M066 ciclo de metas |5099.916875ms | Tiempo del callback completo; sin atribución interna |

Fases y casos pueden solaparse (Outbox durante preparación): no sumarlos como consumos independientes ni CPU. El diagnóstico localiza el mayor intervalo; no justifica reducir la espera de cuota. Fuente/runtime/105 filas completas/contratos en [evidencia](evidencias/DIAGNOSTICO_ENSAYO_MONGO_R296.json). No hay capturas nuevas ni cambios de interfaz/aplicación en este bloque.

**Siguiente recuperable:** diseñar aislamiento del recorrido HTTP con espera real respecto a acumulación de escenarios, sin bajar gates/cuotas/aserciones ni añadir servicios/costos. No se afirma causa o estabilidad corregida. Después paquete portable cifrado de preparación/constancias/cuarentena con dueño/confirmación/idempotencia y rescate aislado sin sobrescribir. #407/--enforce1, custodia/anclas/backup/operación y aceptación productivos independientes siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauraciones productivas/costos nuevos. Tarea activa.

18 de diciembre de2026, Colombia. Solo Personal. Entrada62f6cd8c7dd2dce85119180f690b438afac40d21/árbol8430bfb8f055c22bdf16aa7513a597b562d37ced; PR389 abierto/sin fusionar/base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. CI de entrada50299220369 success4/4. #407 abierto/cuatro comentarios sin evidencia independiente nueva. Instrucciones suministradas y continuidad/matriz/CI revisadas; no AGENTS.md físico. Fechas/compra estricta ya cubiertas, sin repetir cambios.

## Problema y comportamiento

r295 agotó180000ms durante backup aislado (112 aprobados/3 fallos/2 cancelados); el mismo SHA aprobó en reintento,174530.734071ms. Había respetado56000ms de Retry-After real. Backend33/33 terminó114644.706189ms ante120000. Es fragilidad real, no atribuida causalmente ni resuelta por reintentar.

Este bloque de diagnóstico registra preparación, migración/flujos, limpieza y los105 callbacks existentes. Identifica cada caso por M001..M105 (catálogo público versionado en el helper); registra cola, ejecución, estado, corte de aborto síncrono y presupuesto restante ligado al SHA fuente. No imprime error, resultado, token, URI, cuerpo, propietario, importes ni credenciales. Cada salida está acotada a65536bytes.

El listener de aborto emite mientras el callback o limpieza aún puedan estar pendientes. FIN no equivale a aprobación: TAP conserva autoridad. La cobertura exige105 terminados, sin abortos/error de emisor y máximo1 callback activo; no permite que ausencia de diagnóstico o ejecución incompleta se conviertan en verde. Las duraciones observadas no distinguen CPU, I/O, esperas deliberadas ni causa. No cambia reloj, cuotas, timeout180000, timeout backend120000, job8min, dependencias, permisos, servicios ni aserciones de negocio. Sin nuevos recursos/servicios/costos.

Un normalizador usado únicamente en test reconstruye los39214bytes del fixture previo (SHA2564fd81ad7adfed518d11148f895dc491f4eb5bd741e607ca31f8c7cd40d6472fa), incluidas105 llamadas y todas las aserciones/guardias/provisión/limpieza existentes. No transforma el código de CI. No instala ni inicia Mongo/Chromium locales; integración solo en fixture efímero de CI ya autorizado. No toca aplicación ni datos operativos.

## Criterios de aceptación

| Criterio | Evidencia | Límite |
| --- | --- | --- |
| Resultado original intacto | Propaga valor/promesa/error del callback; bytes previos y catálogo105 cotejados | No demuestra comportamiento operativo externo |
| Diagnóstico ante fallo | Timeout real del runner sin Mongo; aborto activo/cola; emisor fallido y cancelación | No evita timeout ni garantiza limpieza tras interrupción |
| Salida mínima/acotada | IDs estáticos, no mensajes/resultados privados; máximo65536bytes | TAP original sigue mostrando sus nombres públicos |
| Cobertura completa | Rechaza vacío/parcial/error/abortado/concurrencia y emisor fallido incluso105 terminados | TAP/CI deben aprobar el SHA exacto |
| Integración | CI debe ejecutar105 escenarios,3 fases, FIN sin abortos/emisión fallida y Mongo117/117/backend33/33 | CI exacta aprobada; evidencia y límites en el resultado anterior |

18 pruebas nuevas18/18 (766.294096ms). Suite módulo3798:3789 aprobadas/9 omitidas/0 fallos/0 canceladas,42647.690002ms. ci:personal353:349 aprobadas/4 omitidas/0 fallos,3201.661761ms. Omisiones no cuentan como aprobaciones. --enforce exit1 confirmado: permisos Mongo/anclas independientes/cobertura operativa faltantes; no se bajan gates.

## Siguiente y límites

Recoger diagnóstico del SHA publicado, localizar fases/casos dominantes y decidir una optimización o aislamiento que conserve verificaciones, cuotas y esperas reales. **No afirmar estabilidad o causa corregida con este observador.** Después completar paquete portable cifrado de preparación/constancias/cuarentena para rescate en destino aislado, dueño/confirmación/idempotencia/sin sobrescribir. La revisión cifrada actual no incluye todo el estado; sessionStorage puede perderse.

#407/custodio/anclas/backup independiente-retención-acceso-llaves-restauración aislada-RPO/RTO productivos, roles/índices/validadores/admin-app separados, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final siguen pendientes. Contexto Render previo sin workspace confirmado: salud/configuración/live actuales no acreditados. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/dependencias ni costos nuevos. Tarea activa. Evidencia/SHA en evidencias/DIAGNOSTICO_ENSAYO_MONGO_R296.json.
