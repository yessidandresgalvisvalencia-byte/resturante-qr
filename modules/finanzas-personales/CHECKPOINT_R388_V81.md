# Checkpoint r388 — fallo temporal no resuelto y verificación parcial r387
28-dic-2026 Colombia. HEAD fuente4ac744c7e9e55fbacb629b150d2ca18bf04fb9ad; PR389 abierto,base feature/finanzas-personales1bc33d8518ef7f3d319f98126cbc87540a47fba4. #407 abierto,última actualización2026-10-21T00:54:19Z. Revisados instrucciones,checkpoint r387 y CI remoto. No nuevo bloque funcional completo ni cambio de producto en este lote:se preserva evidencia de aceptación incompleta.

Fuente:Seguridad push52225936391/PR52225941238 y Gate52225941231 success. V81 push52225936400 CANCELLED,PR52225941281 FAILURE,intento1,sin reintentos. No declarar CI verde. Suite PR161502449810:4939 tests,4930 aprobadas,9 omitidas,0 fallos/cancelaciones;core85 y contratos70 aprobados.

Backend original push161502433144 y candidato PR161502449429:117 Mongo/8 transporte/33 backend/15 preflight aprobadas,0 fallos/omisiones/cancelaciones. Marcador FP_MEMORIA_SIN_SESION presente tras cotejo de fuentes/caja/contexto/borradores. Original PR161502449173:117/8/15 aprobadas pero backend28 aprobadas,0 fallos de aserción,5 canceladas (incluye padre). Timeout120000ms no equivale a éxito aunque fail0. Marcador de memoria pasó antes del fallo de navegador. Candidato push161502432994:117 Mongo y8 transporte aprobadas,marcador presente;cancelado por Actions durante backend,sin TAP final ni preflight acreditado. Los cuatro backends acreditan marcador puntual,no los cuatro ensayos completos.

Original PR corte ABORTO119992.042696ms:28 terminados,2 en curso y2 en cola,32 casos registrados. LEGADO_MANUAL_ANULADA inició116452.6703ms,cola3118.99127ms;CORREGIDA116653.666787ms,cola3319.912316ms. CONSTANCIA_HISTORICA_ANULADA/CORREGIDA no iniciaron:cola6657.97326/6657.915556ms. Sin PASO_BROWSER en este log,no atribuir fallo a operación de esos casos ni a su cierre. Fallo global previo a ejecución histórica,no evidencia de error de su aserción ni causa específica de latencia.

Candidato push:último CASO_INICIO CUENTA_POR_COBRAR_DECLARADA_VISIBLE_SIN_CAJA a53847.485092ms;Actions “The operation was canceled”2026-12-28T04:53:17.8377912Z durante backend. No confundir este corte externo con timeout120000ms interno. Fuente workflow conserva su límite de job;no elevarlo ni reintentar ciegamente. Investigar consumo acumulado de pasos usando tiempos existentes antes de proponer optimización;medir aislado y exigir equivalencia de casos/autenticación/errores/caja. Observaciones no demuestran causalidad,overhead nulo o SLO.

Aceptación r387 parcial:regresión local2 fallos antes/10 aprobadas después,marcador nativo4 backends;matriz completa y CI exacto NO aceptados. Aislamiento global por sesión sigue pendiente fuera de consultas de memoria reconocidas. No unir mensajes sin contrato sesión/dueño autenticado ni inventar vinculación retroactiva. Preservar originales e historial.

Siguiente:verificar CI del hijo documental por SHA de Git/PR,sin confundir verde del hijo con resolución retrospectiva de4ac744c. Analizar tiempos acumulados del candidato push y pruebas originales;no borrar fallos,gates,casos o budgets120000/180000,no bajarbcrypt12/identidades/concurrencia. Después implementar contrato sesión/dueño y prueba de mezcla real entre sesiones. #407 exige evidencia independiente real,custodio,copias/retención/acceso,restauración aislada RPO/RTO,roles/índices productivos,seguridad/idempotencia/concurrencia/migración/dispositivos;no disponible. Sin producción Render inspeccionada/desplegada,merge feature/main,datos reales alterados o servicios/costos nuevos. Sólo Personal;Empresarial/Blushéa intactos en este lote.

## Verificación posterior — 28-dic-2026 Colombia

SHA exacto59906e28908887b56c5a94fe88791bffa7a6dd01:4 workflows/17 jobs success. Runs52233635461,52233640844,52233640856,52233640868. Gate161526894672 imprime SHA exacto:819 aprobadas/3 omitidas y ledger2/2. Suite161526894071:4930 aprobadas/9 omitidas/0 fallos/cancelaciones;core85/contratos70. Original161526894148 y candidato161526894088:117 Mongo/8 transporte/33 backend/15 preflight aprobadas,0 fallos/omisiones/cancelaciones;ambos contienen FP_MEMORIA_SIN_SESION. Aceptación puntual de consultas de memoria reconocidas confirmada en este SHA;no aislamiento global,certificación operativa o resolución causal del rendimiento. Fallos4ac744c preservados.

Desglose temporal del job candidato push161502432994 (API Actions,segundos de reloj a resolución1s;no CPU exclusivo):

| Paso | Inicio UTC 28-dic | Fin UTC | Segundos |
| --- | --- | --- | ---: |
| Sintaxis y motor financiero | 04:41:22 | 04:45:48 | 266 |
| Privilegios Mongo | 04:46:01 | 04:47:57 | 116 |
| Instalar Chromium | 04:47:57 | 04:52:12 | 255 |
| Backend | 04:52:18 | 04:53:17 | 59,cancelado |

Job comenzó04:41:06;backend comenzó672s después,quedaban48s hasta límite nominal720s. Actions canceló a731s desde inicio (granularidad/supervisión no exacta). El ensayo backend aún no consumía sus120s;no atribuir la cancelación externa a una aserción. Instalación255s y suite266s son pasos relevantes,no evidencia de causa única ni regresión del cambio de memoria. No se midió caché ni equivalencia en runner,por lo que no se cambia instalación/workflow/gates.

Siguiente implementación prioritaria:contrato autenticado sesión/dueño en rutas,turnos y contexto,con reproducción de dos sesiones del mismo dueño;no usar session Mongo como identificador conversacional. Mantener fuentes e históricos originales,sin asignarles sesiones inventadas. En paralelo rendimiento:contrastar tiempos de instalación y suite en runs verdes antes de proponer caché compatible con Ubuntu/versión Playwright y mismo binario/dependencias;sin omitir pruebas ni reducir autenticación/identidades. No crear cierres documentales recursivos sólo para registrar su propio SHA:consultar CI desde Git/PR y avanzar a trabajo funcional. Este cambio sólo amplía evidencia;no contar como bloque funcional nuevo.
