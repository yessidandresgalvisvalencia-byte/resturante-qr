# Diagnóstico de presupuesto Mongo candidato — r349

26-dic-2026 Colombia. Entrada f37a41fa393fd20d5840e27b4e6c350e0fa47cbf, árbol7c5deaacf1c21b9c2b21f69428496eae59a4a494. PR389 abierto/sin merge, #407 abierto; base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, informe r348 y CI51918616735 revisados; sin AGENTS.md físico. Axios real sigue bloqueando auditoría.

## Bloque y criterios

Analizador offline de cortes existentes del ensayo: valida SHA, presupuesto fijo180000ms,105 casos máximo, IDs únicos y cronología finita; calcula duración observada y presupuesto al iniciar. No interpreta último caso como causa, ni tiempos como éxito. Entrada por stdin, salida JSON sin entradas financieras; error redactado. No consulta Mongo, cambia reloj o límite ni modifica fuentes. Cuatro pruebas positivas/negativas y CLI aprobadas,0 fallos/omisiones,688.615627ms.

## Evidencia real preservada

Log candidato job160517285769, run51917673793, fuente428a9fb2d0fce8edd5fee4141c378b35c3484dc9. Corte FIN original en evidencias/CORTE_MONGO_R348.json y resultado reproducible en evidencias/PRESUPUESTO_MONGO_R349.json. M009 terminado:25750.572545→91234.078677ms (65483.506132ms). M015:12486.444992ms. M101 restauración empieza171529.443215ms, sólo8470.556785ms restantes; observado aún activo al corte180811.83422ms y luego cancelado. Preparación17062.904866ms. No es correcto atribuir timeout sólo al backup. Duración de callback no identifica CPU, esperas o causa.

Original del mismo SHA pasó117/33/15; candidato Mongo112 aprobadas/3 fallidas/2 canceladas por timeout; suite4687/9/0 aprobada, backend no ejecutado. No se borran evidencias ni reintenta para ocultar fallo. Causa NO_DETERMINADA; siguiente: instrumentar/descomponer M009 (contexto base HTTP) y comparar tiempos originales/candidatos antes de optimizar, manteniendo180000ms. Este bloque mejora diagnóstico, NO corrige aún estabilidad ni certifica recuperación.

## Publicación y límites

Parent/expected_sha y force:false, árbol remoto igual a índice; SHA propio en Git/PR. CI fuente pendiente al preparar commit; registrar resultado exacto. Sin cambios de workflow/gates/benchmark, dependencias compartidas, main/Empresarial/Blushéa ni datos reales. Sin merge/Render/costos. Pendientes Axios/base/#407/custodio real/roles/índices/copias-retención-restauración aislada/RPO-RTO/dispositivos permanecen. Tarea activa sujeta a límites de ejecución.

## Cierre CI: patrón repetido, no resuelto

Fuente3c1d9808f98f51825d29f70af5108c37aa446509, árbolf115516054c954a224c833c91f25ee3943ef890b. [V81 51923830676](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51923830676):6/8. Suite4691 aprobadas/9 omitidas/0 fallos, core85/85, contratos61/61; navegador y Mongo autorizado aprobados. Auditoría real Axios bloqueada; [Seguridad51923830695](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51923830695) fallida. No declarar CI verde.

Candidato job160537138060: suite4691/9/0, Mongo112 aprobadas/3 fallidas/2 canceladas, backend no ejecutado, preflight15 aprobado. Segundo timeout180000ms; nuevo corte y resumen en CORTE_MONGO_R349.json/PRESUPUESTO_MONGO_ACTUAL_R349.json. M009:25297.285176→90691.27388ms,65393.988704ms; M101 inicia171610.376137ms,8389.623863ms restantes. Patrón repetido sin prueba de causa. M009 ya usa cierre explícito closeAllConnections y solicitudes acotadas10000ms; no cambiar cierre a ciegas.

Próximo paso prioritario: medir fases internas HTTP/persistencia/reintentos de M009 en original y candidato manteniendo límite, sin saltar pruebas ni reducir fixtures. La estabilidad candidata NO está corregida; diagnóstico es el bloque entregado. Checkpoint documental hijo con identidad propia en Git/PR; verificar CI propio. Sin merge/Render.
