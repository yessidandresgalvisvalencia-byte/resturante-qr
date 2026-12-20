# Margen observado del padre TAP — r328

20 de diciembre de 2026, Colombia. Sólo Finanzas Personales. Entrada real `2eb8c1119fb8de1815f141c8396d8ca3dd5da175`, árbol `980db8a63c2df68dba3ec230b0251b0c8466d671`, CI50679499446 aprobado. PR389 abierto/sin merge; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`; rama integration/fp-hormiga-clasificacion-credito-v81. #407 es issue abierto, cuatro comentarios históricos y sin evidencia independiente nueva. Se revisaron instrucciones proporcionadas, pendientes, CI y gastoInteligentePersonal.service.js: fechas futuras/importes del ingreso, conciliación y obligaciones ya estrictos; no duplicar ese trabajo. No se encontró AGENTS.md físico.

## Bloque y criterios de aceptación

Un bloque de diagnóstico reproducible: lector offline API/CLI `tools/margenTapPersonal.js`, con pruebas normales/de fallo y ejecución sobre cuatro logs reales conservando resultados negativos. Anteriormente los informes citaban el total del proceso TAP con una salvedad; ahora se separa la duración del padre sujeto al timeout. No cambia el comportamiento financiero ni promete arreglar el timeout.

- Tres segmentos TAP13 completos del job Mongo, cada uno con un padre conocido único y sus ocho campos de resumen. Orden de procesos conservado, presentación estable Mongo/backend/preflight. Duraciones de hijos concurrentes no se suman.
- Presupuestos fijos180000/120000/60000ms, cotejados con los nombres/timeouts del código vigente en una prueba. No se reciben límites de configuración ni se modifica workflow/escenario protegido.
- Margen observado = límite del padre menos su duración TAP. Puede ser negativo. Tiempo fuera del padre = total TAP menos duración del padre; no es CPU ni overhead exclusivo del observador, incluye otros casos/preparación/cierre del proceso.
- Rechazar padres repetidos/ausentes, SKIP/TODO del padre, resumen incompleto/repetido/contradictorio, diagnóstico sin cierre, duración duplicada/no finita/negativa/no canónica, conteos inseguros/fraccionarios, truncado y Bail out. No es un validador general de todo el protocolo TAP ni sustituye al runner.
- stdin máximo16MiB, línea máximo128KiB. Sin abrir Mongo, red, credenciales, rutas de entrada ni archivos de salida. Errores sólo MARGEN_TAP_NO_VERIFICABLE; DTO whitelist sin nombres de casos hijos, trazas ni datos privados del log. Huella SHA256 del log recibido; no firma ni autentica la procedencia.
- SHA/job/intento son metadatos declarados por el operador. Se cotejaron aquí con GitHub y la evidencia histórica; el lector no prueba por sí mismo que un log pertenezca a ese SHA. Flags certificaPruebas/certificaEstabilidad/atribuyeCausa/autorizaProduccion siemprefalse.

Uso, con log previamente recuperado de GitHub:

```sh
node modules/finanzas-personales/tools/margenTapPersonal.js SHA40 JOB_ID INTENTO < job.log
```

Exit0 sólo significa que se produjo un diagnóstico legible; también devuelve0 para un TAP fallido con cancelaciones, preservado en el JSON. Exit1 significa evidencia no verificable por este lector. Nunca usar ese exit0 como gate de pruebas/liberación. El resultado real continúa siendo el del runner y GitHub Actions.

## Evidencia histórica procesada

[JSON versionado](evidencias/MARGEN_TAP_R328.json): cuatro informes íntegros, SHA/job/intento, huellas de logs y tres segmentos por informe. Valores ms redondeados sólo en esta tabla; JSON conserva números originales. No son montos monetarios.

| Job / caso | Padre Mongo | Margen Mongo | Padre backend | Margen backend | Cancelaciones backend |
| --- | ---: | ---: | ---: | ---: | ---: |
|156279592596 / r323 fallo|175172,975|4827,025|120010,504|−10,504|5|
|156282958071 / r323 mismo SHA, intento2|141185,078|38814,922|89196,164|30803,836|0|
|156288851646 / r324 fallo|173418,936|6581,064|120012,669|−12,669|4|
|156378044362 / r327|151640,068|28359,932|95803,724|24196,276|0|

r323 conserva fuente `a2d40567a87371f4402ec5071b22a94b7ee969ee` para ambos intentos. r324 fuente `608dee34d27055e43bf174f449b307436413e777`; r327 fuente `07b07bf74cc7435a99a9a66514c1a1db1fff1850`. Los logs r323/r324 ejecutaban preflight antes de backend; r327 después, y el lector conserva esa posición. La diferencia entre intentos del mismo SHA demuestra variación observada sin cambio de código; no identifica causa, distribución, host, contención ni garantía de holgura. Los dos fallos sí alcanzaron el timeout del padre; la diferencia del total TAP no debe confundirse con tolerancia adicional del límite.

El perfil V8/ventanas CPU existentes siguen siendo agregados parciales con trabajo concurrente; estos tiempos no atribuyen costo a bcrypt, BSON, MongoDB ni una función. No se inventa una optimización productiva a partir de correlaciones. Próxima hipótesis a contrastar: distinguir el tiempo de preparación/cierre y las fases observadas en fallos y reintento del mismo SHA antes de elegir un cambio causal. Conservar flags y casos de fallo.

## Validación y checkpoint

31 pruebas nuevas dirigidas cubren aritmética temporal/negativos, CLI real stdin, orden histórico, contratos de presupuestos, contaminación privada y entradas ambiguas. Ejecución del lector sobre cuatro logs reales:12 padres procesados, incluidos dos fallos y el reintento del mismo SHA; ninguna escritura de datos del usuario. CI del SHA que publique este bloque pendiente hasta resultado verificable; no etiquetar verdes históricos como prueba del código nuevo.

Sin cambios a dependencias, workflow, backend protegido, normalizadores/golden, relojes/pesos de perfil, bcrypt12/48 altas, casos, concurrencia2, límites o gates. Gate `gruk-personal-ledger-mutability-audit.js --enforce` sigueexit1: faltan roles Mongo reales, anclajes/custodio independientes y cobertura completa de escrituras. Dos alertas moderadas de desarrollo conocidas siguen pendientes, sin nueva certificación de dependencias. #407, respaldos independientes/retención/acceso/claves/restauración aislada/RPO-RTO, roles/índices/validadores/migración/compatibilidad/dispositivos y aceptación operativa real siguen pendientes.

No merge a feature, Render, main, Empresarial/Blushéa, datos reales, borrados, restauraciones destructivas ni nuevos servicios/costos. Este informe y JSON son checkpoint recuperable; los logs temporales se usaron sólo como entrada y no son requisito para conocer plan, criterios, resultados o siguiente paso. El historial Git conserva la implementación y el padre de cada publicación. Revisar HEAD/CI/#407 antes de retomar; la tarea sigue activa sin promesa de ejecución ininterrumpida.

Validación local: dirigida final31/31 (967.4436ms), ci:personal353 totales/349 aprobadas/4 omitidas/0 fallos (4883.573341ms). Suite amplia4510 totales/4501 aprobadas/9 omitidas/0 fallos-cancelaciones (204146.883946ms): snapshot anterior a la última prueba de contrato, cubierta por la dirigida final. CI final prevista4511, no se presenta esta corrida local como esa suite exacta. Sintaxis/diff correctos; blobs protegidos backend bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4, normalizador2976b7e2a80bcfabec94bcd585d6f4e6227a199a y workflow21a02a70f702a506d812a6986a412c7a5076baec conservados.

Contexto histórico adicional del observador, incluido con campos acotados en JSON: r323 fallo ABORTO/28 terminados/2 en curso/2 en cola; mismo SHA reintento FIN/32 terminados. Preparación9498.956 frente a6801.944ms; diferencia2697.012ms, menor que la diferencia30814.340ms entre padres completos. No basta para atribuir el timeout a preparación. r324 ABORTO/29 terminados/2 en curso/1 en cola; r327 FIN/32 terminados. Los cortes anteriores a TAP aún reportan CANCELADO0: no sustituyen las5/4 cancelaciones finales del runner. CPU de proceso y fracción activa del bucle son ventanas distintas, no tiempo exclusivo de MongoDB/Chromium ni de un callback.

SHA fuente publicado `5e36ebd5dc7d76d5e811896d16d655aa6bc608a9`, árbol `168ee2e347cc03d42520c672522efbca14e325d9`, padre2eb8c11; lease expected_sha/force:false y árbol local/remoto iguales. El lector se ejecutó también sobre su propio job156398883952: Mongo117/117, backend33/33, preflight13/13, sin fallos/omisiones/cancelaciones. Padres177958.805964/112094.724309/18860.612865ms; márgenes2041.194036/7905.275691/41139.387135ms. Totales TAP178277.36488/112702.838705/19059.263322ms. La escasa holgura Mongo sigue pendiente y pasa a primera prioridad de diagnóstico causal; esta nueva observación no acredita estabilidad ni mejora. Informe íntegro y huella de ese quinto log en JSON.

## Cierre verificado del lote

Fuente `5e36ebd5dc7d76d5e811896d16d655aa6bc608a9`: **12/12 jobs aprobados**, intento1, SHA exacto confirmado en ambos runs. [Seguridad50684979073](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50684979073)4/4 y [V8150684979082](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50684979082)8/8. Módulo4511 totales/4502 aprobadas/9 omitidas/0 fallos-cancelaciones (151206.511192ms), núcleo85/85 (275.743631ms), contratos61/61 (317.782045ms), Chromium18/18 (127904.536245ms). Mongo117/backend33/preflight13 aprobados con duraciones/márgenes arriba; sin omisiones en esos tres procesos. Escaneo del SHA:0 vulnerabilidades conocidas producción/2 moderadas desarrollo pendientes. JSON conserva IDs de los12 jobs y el alcance de cada medición. El verde del lote no sustituye el gate de liberación exit1.

Un bloque completo,31 pruebas nuevas y API/CLI integradas sobre cinco logs reales, incluidos los fallos previos y su reintento. No se afirma corrección causal del timeout ni estabilidad productiva. Este cierre es un commit sólo documental hijo de la fuente: verificar su propio CI después de publicarlo; su SHA se obtiene del historial Git y del PR389 sin autorreferencia. No se repiten ni se alteran ensayos para producir un verde.

**Siguiente ejecución:** revisar HEAD/PR389/#407/CI e instrucciones; priorizar el padre Mongo por su margen2041.194036ms. Contrastar fases/casos observados en los dos intentos del mismo SHA y seleccionar una hipótesis causal verificable antes de modificar producto. Mantener límites180000/120000/60000ms, job8min, concurrencia2,48altas/bcrypt12 y todos los gates. Continuar bloques independientes y exigir evidencia real para custodio, roles, backups/retención/restauración/migración/compatibilidad/dispositivos/aceptación operativa; no inventar aprobaciones. Sin merge ni Render hasta cumplir TODOS los criterios. Tarea activa.
