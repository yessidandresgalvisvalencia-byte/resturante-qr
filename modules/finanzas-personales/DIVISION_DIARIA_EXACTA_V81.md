# División entera de Disponible Hoy y gasto hormiga — r347

26 de diciembre de2026, Colombia. Entrada55736ba5805fa28ec86433b1935031c2afc067a8, árbol767d0100380c78bc67bce7af9d2a9d9a6164286d. PR389 abierto/sin merge, #407 abierto. Base real1bc33d8518ef7f3d319f98126cbc87540a47fba4. Revisadas instrucciones, pendientes y CI51905534808 fallido por Axios compartido; no AGENTS.md físico encontrado.

## Plan y aceptación

Un bloque de aritmética determinística: división entera BigInt del colchón10% y prorrateo diario de consumo/caja/crédito entre siete, incluidos restos y desempate conservado a favor de caja. Conversión a Number sólo del cociente entero dentro del rango validado. No cambia unidad ni contrato. No se demostró descuadre previo: elimina operaciones flotantes intermedias según requisito del proyecto.

Aceptación: identidad saldo−compromisos−colchón; disponible no negativo y rojo coherente; caja diaria+crédito diario=consumo diario; residuos0..6 y límites MAX_SAFE_INTEGER; rechazo de coerciones y suma fuera de rango. Preservar fuentes y contratos conversacionales/compra.

## Evidencia y publicación

57/57 dirigidas, cero fallos/omisiones,1524.994479ms: divisionDiariaExacta, disponibleConversacional, compraGmfPreventiva, hormiga-credito-no-duplica-caja y gastos-hormiga-resumen-integridad. Tres nuevas pruebas con424 combinaciones saldo/compromisos y matriz de totales/residuos, conservación de fuentes y rechazos. No se alteran datos reales.

CI del SHA fuente pendiente en este punto; confirmar y añadir cierre trazable. Publicar sólo integración con parent/expected_sha y force:false, árbol remoto igual al preparado; identidad propia obtenida de Git/PR. Sin reemplazar histórico.

## Límites y siguiente paso

No se modifica Axios compartido, gates ni benchmarks. No main/Empresarial/Blushéa, migraciones, borrados, costos nuevos ni Render. Sin merge a feature. No acredita custodia, recuperación productiva, capacidad ni auditoría externa.

Siguiente: confirmar CI exacto y conservar sus fallos; compatibilidad/alcance de consumidores Axios y conflictos de base pendientes. #407 requiere custodio independiente real, roles/índices, copias independientes/retención/restauración aislada/RPO-RTO, dispositivos y demás criterios operativos antes de producción. Tarea activa sujeta a límites de ejecución.

## Cierre verificado por SHA

Fuente a734e73a278866f7be737051bd40edf13ffbda33, árbol f61dfc426f0b92dc4effcb5a37a84df380b64f19. [CI V81 51910542448](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51910542448):7/8 jobs aprobados, test-v81 falla sólo en auditoría final Axios. Suite4684 aprobadas/9 omitidas/0 fallos, core85/85, contratos61/61, Chromium18/18 y WebKit13/13. Mongo autorizado117/117, backend33/33 y preflight15/15 sin omisiones. Candidato HTTP y restantes jobs aprobados. [Seguridad51910543193](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51910543193):3/4; auditoría real una alta/0 críticas en Axios compartido. Global10/12, no verde; sin reintentos ni relajación de controles.

Checkpoint documental hijo de la fuente, con identidad en Git/PR; consultar su propio CI posterior. No se integra ni despliega. Siguiente paso y pendientes operativos anteriores permanecen abiertos.
