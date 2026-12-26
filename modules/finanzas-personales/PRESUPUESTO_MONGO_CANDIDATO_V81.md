# Diagnóstico de presupuesto Mongo candidato — r349

26-dic-2026 Colombia. Entrada f37a41fa393fd20d5840e27b4e6c350e0fa47cbf, árbol7c5deaacf1c21b9c2b21f69428496eae59a4a494. PR389 abierto/sin merge, #407 abierto; base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, informe r348 y CI51918616735 revisados; sin AGENTS.md físico. Axios real sigue bloqueando auditoría.

## Bloque y criterios

Analizador offline de cortes existentes del ensayo: valida SHA, presupuesto fijo180000ms,105 casos máximo, IDs únicos y cronología finita; calcula duración observada y presupuesto al iniciar. No interpreta último caso como causa, ni tiempos como éxito. Entrada por stdin, salida JSON sin entradas financieras; error redactado. No consulta Mongo, cambia reloj o límite ni modifica fuentes. Cuatro pruebas positivas/negativas y CLI aprobadas,0 fallos/omisiones,688.615627ms.

## Evidencia real preservada

Log candidato job160517285769, run51917673793, fuente428a9fb2d0fce8edd5fee4141c378b35c3484dc9. Corte FIN original en evidencias/CORTE_MONGO_R348.json y resultado reproducible en evidencias/PRESUPUESTO_MONGO_R349.json. M009 terminado:25750.572545→91234.078677ms (65483.506132ms). M015:12486.444992ms. M101 restauración empieza171529.443215ms, sólo8470.556785ms restantes; observado aún activo al corte180811.83422ms y luego cancelado. Preparación17062.904866ms. No es correcto atribuir timeout sólo al backup. Duración de callback no identifica CPU, esperas o causa.

Original del mismo SHA pasó117/33/15; candidato Mongo112 aprobadas/3 fallidas/2 canceladas por timeout; suite4687/9/0 aprobada, backend no ejecutado. No se borran evidencias ni reintenta para ocultar fallo. Causa NO_DETERMINADA; siguiente: instrumentar/descomponer M009 (contexto base HTTP) y comparar tiempos originales/candidatos antes de optimizar, manteniendo180000ms. Este bloque mejora diagnóstico, NO corrige aún estabilidad ni certifica recuperación.

## Publicación y límites

Parent/expected_sha y force:false, árbol remoto igual a índice; SHA propio en Git/PR. CI fuente pendiente al preparar commit; registrar resultado exacto. Sin cambios de workflow/gates/benchmark, dependencias compartidas, main/Empresarial/Blushéa ni datos reales. Sin merge/Render/costos. Pendientes Axios/base/#407/custodio real/roles/índices/copias-retención-restauración aislada/RPO-RTO/dispositivos permanecen. Tarea activa sujeta a límites de ejecución.
