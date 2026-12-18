# Diagnóstico del presupuesto de Mongo autorizado — r296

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
| Integración | CI debe ejecutar105 escenarios,3 fases, FIN sin abortos/emisión fallida y Mongo117/117/backend33/33 | Resultado CI pendiente al publicar fuente |

18 pruebas nuevas18/18 (766.294096ms). Suite módulo3798:3789 aprobadas/9 omitidas/0 fallos/0 canceladas,42647.690002ms. ci:personal353:349 aprobadas/4 omitidas/0 fallos,3201.661761ms. Omisiones no cuentan como aprobaciones. --enforce exit1 confirmado: permisos Mongo/anclas independientes/cobertura operativa faltantes; no se bajan gates.

## Siguiente y límites

Recoger diagnóstico del SHA publicado, localizar fases/casos dominantes y decidir una optimización o aislamiento que conserve verificaciones, cuotas y esperas reales. **No afirmar estabilidad o causa corregida con este observador.** Después completar paquete portable cifrado de preparación/constancias/cuarentena para rescate en destino aislado, dueño/confirmación/idempotencia/sin sobrescribir. La revisión cifrada actual no incluye todo el estado; sessionStorage puede perderse.

#407/custodio/anclas/backup independiente-retención-acceso-llaves-restauración aislada-RPO/RTO productivos, roles/índices/validadores/admin-app separados, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final siguen pendientes. Contexto Render previo sin workspace confirmado: salud/configuración/live actuales no acreditados. Sin merge/Render/main/Empresarial/Blushéa/datos reales/borrados/restauración productiva/dependencias ni costos nuevos. Tarea activa. Evidencia/SHA en evidencias/DIAGNOSTICO_ENSAYO_MONGO_R296.json.
