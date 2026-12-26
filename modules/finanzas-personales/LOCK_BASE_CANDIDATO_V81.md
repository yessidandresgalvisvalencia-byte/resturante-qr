# Candidato de conciliación del lock — r356

26-dic-2026 Colombia. Entrada57ea4b2129a05428b9ba6e761917b34ca7433bf4, árbolce14ae91a91a3eacd10363048c28964e64c70036; PR389/#407 abiertos, base1bc33d8518ef7f3d319f98126cbc87540a47fba4 sin cambios. Instrucciones/pendientes/informe r355/CI51964349813 revisados; sin AGENTS.md físico.

Bloque de evaluación aislada: patch de sólo dos entradas de lock copiadas literalmente de base (joi18.3.2 y follow-redirects1.16.3), conserva todo lo demás incluido Axios1.23.0. Dos pruebas preparatorias aprobadas,0 fallos/omisiones,217.391626ms; hashes origen/candidato en evidencias/LOCK_BASE_CANDIDATO_R356.json. No aplicar al lock servido.

CI añade etapa al job existente evaluar-remediacion-restante-v81, mismo límite15min y número de jobs. Copia git archive HEAD bajo RUNNER_TEMP; aplica parche, npm ci, verifica hash y versiones instaladas, contratos compra estricta/Factus/Wompi, cinco casos HTTP de Axios (incluye redirects), auditoría producción y raíz intacta. Conserva TAP/lock/JSON7 días; no es backup de usuarios. Gates/ensayos completos originales permanecen activos.

Aceptación: dos entradas y ninguna otra; instalación reproducible con ambos runtimes nuevos, contratos normales/errores y auditoría reportados por SHA. Este candidato NO ejecuta suite completa con nuevos perfiles históricos ni Mongo/browser propios; no afirmar compatibilidad completa ni adopción autorizada por estos resultados. Es evaluación dirigida antes de normalizar perfiles para la combinación. No se cambia benchmark ni se incrementa límite para pasar.

Siguiente: confirmar CI y artefactos; si dirige positivo, definir normalización exacta a baseline preservando goldens, y ejecutar conjunto completo antes de adoptar dos entradas en integración. Selector preparado r355 no aplicado; merge/base/#407/custodio real/roles/índices/copias-retención-restauración/RPO-RTO/dispositivos pendientes. Sin main/Empresarial/Blushéa, datos reales, migraciones, nuevos servicios/costos, merge ni Render. Parent/expected_sha y force:false; árbol remoto igual al preparado, identidad propia Git/PR. Tarea activa sujeta a límites.

## Cierre dirigido y rectificación de diagnóstico

Fuenteb8c89d4cad1e0db8d7701f14d1673326964bcc61, árbolf7c8616557cdc32cbb122a5ca7018d503f6b701c. V8151969898614:7/8, Seguridad51969898674:4/4. Suite4710 aprobadas/9 omitidas/0 fallos, core85/85, contratos61/61, auditoría0 reportadas; candidato Axios/browser aprobados. Original autorizado falla timeout180000ms (112 aprobadas/3 fallidas/2 canceladas), no se oculta ni amplía límite.

Job160682164063 aprueba etapa dirigida lock-base: runtime Joi18.3.2/follow-redirects1.16.3 y hash7970305d479b19b95c97d0ef71bcb7cf0fd46369169e3650d62ce930b4f657e5 confirmado; contratos, smoke HTTP y auditoría terminan exit0, raíz intacta. Artefacto17920891703 conserva lock/TAP/JSON7d; no es custodia independiente. No se ha descargado/inspeccionado cada archivo del ZIP en este cierre, no se inventan conteos TAP. No significa suite completa aprobada con esas dos versiones ni lock adoptado.

**Rectificación importante de r349–r351:** CASOS[8] es M009 «cuerpo base V81 conservado antes de HTTP…», helper solicitudBaseConservadaV81Autorizada; CASOS[9] es M010 «contexto base V81…», helper contextoLedgerBaseV81Autorizado. Las marcas añadidas al segundo estaban equivocadamente etiquetadas M009; por tanto las comparaciones internas históricas de193/290ms no corresponden al caso externo65s. Se conservan registros sin reescribir, pero NO usar esa atribución. En este fallo el caso externo M009 toma65578.195159ms; contexto interno erróneamente rotulado termina294.764124ms después. Los logs muestran CASO_FIN M009 antes de INICIO del contexto. La diferencia no demuestra por sí sola tiempo de carga ni causa.

Este checkpoint corrige emisor a FP_M010_FASE/casoM010 y añade prueba de ID contra catálogo literal; cuatro pruebas de marcas aprobadas,0 fallos/omisiones,222.907028ms. No cambia tiempos, límites ni casos. Comparador histórico conserva etiqueta de los archivos viejos, no usarlo como validación de M009 real. Siguiente prioridad: instrumentar el helper correcto solicitudBaseConservadaV81Autorizada antes de optimizar; descartar hipótesis causal basada en comparación de casos distintos. CI del checkpoint por SHA propio a consultar.

Estado: candidato lock sigue sin aplicar; perfiles completos, selector/merge/base y #407 continúan pendientes. No merge/Render ni datos reales alterados.

## Cierre de la corrección de etiqueta

Código corregido e984b45252d8a8f300e6e3c9ce415bb92214f8a4, árbolddb268554f9913aa07f86ee5b48e78a207ca4145. CI V8151971188232:8/8, Seguridad51971188225:4/4;12/12 verde para ese SHA, sin reintentar el SHA anterior fallido. Suite y ensayos completos originales/candidatos aprobados. Etapa dirigida Joi/redirects también aprobada con hash esperado y raíz intacta. No prueba adopción ni suite completa con lock nuevo.

Se conserva el primer fallo de este lote y la rectificación. La ejecución corregida no reprodujo timeout; no se atribuye a la etiqueta ni se declara resuelta causa. Próximo paso prioritario: instrumentar realmente M009 (solicitudBaseConservadaV81Autorizada), con correspondencia explícita en catálogo; no seguir comparando sus65s con contextoM010. En paralelo, continuar perfil exacto de lock antes de adoptarlo. Checkpoint documental hijo: SHA propio Git/PR y CI propio posterior. Sin merge/Render.
