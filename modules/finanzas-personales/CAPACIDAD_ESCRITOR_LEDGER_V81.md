# Admisión atómica por capacidad del escritor ledger V81

## Plan r262 y entrada

Entrada real `2a8df40a4b84e1e78906ff2ba54bdd0380f08021`, árbol `2866b79e3f4c2565cb75655ec281042e9ca6b124`, CI48938928316 success verificados. PR389 abierto/no fusionado hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e` intacta. #407/cuerpo/cuatro comentarios revisados; sin evidencia independiente nueva. Instrucciones/README/continuidad/matriz revisados; próximo ingreso futuro y compra estricta ya resueltos en gastoInteligentePersonal.service.js.

Un bloque: completar capacidad del escritor V81 e integración con errores y control de intención. r261 acotó dos lectores pero permitía que el escritor superara esa capacidad. Ahora reutiliza la medición BSON en el mismo snapshot antes de materializar y después del CAS/inserción, antes del commit. El servidor observa sus propias escrituras transaccionales para comprobar tamaño real, incluidos campos/contexto/defaults y cabeza. No estima bytes desde JSON ni altera importes.

## Criterios de aceptación

| Caso | Resultado |
| --- | --- |
| Seis tipos base/restitución/cierre | Miden antes de consultar fuentes y al final del intento nuevo |
| Preexistente fuera de2000 eventos/8MiB combinados |422 antes de capturar contexto o mutar; también bloquea replay que no puede auditarse completo |
| Candidato supera cantidad/bytes |422 dentro de la transacción; rollback de evento, CAS y primera cabeza si correspondía |
| Replay existente dentro de capacidad | Audita cadena completa, conserva evento/contexto; sin nueva captura ni segunda inserción |
| Dos altas disputan último cupo | Solo una confirma2000; la otra conserva ID, puede requerir reintento tras409 y termina422 sin duplicación |
| HTTP de alta/restitución/cierre | Código CAPACIDAD_LEDGER_V81_NO_VERIFICADA, no-store, mensaje de conservar solicitud/clave sin detalles DB |
| API de interfaz | Ese422 no libera un control pendiente: INCIERTA, persiste tras recarga y mantiene bloqueo de asesoría; no reenvía automáticamente |

No se incrementan cotas ni gates. La guarda de índices reales r260, integridad/proyección completas, CAS, readConcern snapshot y writeConcern majority permanecen. Lecturas del escritor tienen maxTimeMS5000 y la carga de cadena limit2001. Las mediciones también usan5000 por consulta; no es SLA global. No hay borrados, compactación, reparación de fuentes, cambios de hashes/caja ni nuevas credenciales/servicios.

La cota aplica también a correcciones, anulaciones, restituciones y cierres: al llegar al máximo no se admiten nuevos eventos de esos tipos. No descartar historia para liberarlos. La ampliación verificable de lectores/escritor y recuperación para cadenas superiores sigue pendiente antes de producción. La cota no prueba invalidez financiera de un origen ni autoriza migración. Un422 no acredita que una solicitud anterior no se hubiera confirmado: conservar ID y buscar recibo cuando la lectura sea verificable.

La API de interfaz conserva referencia/huella de las operaciones base y cuerpo ya recuperable de restituciones; este lote no añade recuperación del cuerpo base V81. La recuperación completa de cuerpos/intenciones restantes es pendiente explícito.

## Validación

31 pruebas nuevas: los seis tipos normales, capacidad previa, rollback posterior por cantidad y bytes, replay, HTTP de tres handlers y API real extraída con control persistente/recarga/aislamiento y comportamiento anterior de otros422.69 dirigidas aprobadas. Módulo local2782:2773 aprobadas/9 omitidas; ci:personal353:349 aprobadas/4 omitidas, sin fallos/canceladas. --enforce exit1 sigue vigente por evidencias externas/productivas pendientes.

Helper nuevo solo en el fixture CI autorizado existente, DB/URI exactas y datos sintéticos. Cadena1999 y dos altas concurrentes; replay en2000; legado canónico de BSON combinado exactamente8MiB-1 más candidato que debe revertirse; primer evento demasiado grande que debe revertir también la primera cabeza; tresHTTP422 con JWT real y alta independiente201 de otro dueño. Finalmente un administrador añade un evento2001 sintético para comprobar rechazo previo sin recortar fuentes. Conserva1999 originales literalmente y compara huellas SHA256 de BSON financieros durante rechazos. No inicia Mongo local ni borra/restaura producción.

Fuente `7a01ddfbaa9a7eb3c096fd75cc8144662ede7978`, árbol `530d8af89dcf17cd39dbae1d5e7b3acaf5906702`, publicada con lease. CI48943797053/48943797066 success12/12 en intento1 del SHA exacto, sin repeticiones ni cambios de gates/cuotas/timeouts. Marcador FP_CAPACIDAD_ESCRITOR_LEDGER_V81_MONGO confirmado: carrera1999→2000 con una sola alta, replay en frontera, BSON previo8388607 y rechazo posterior, primera cabeza revertida,3HTTP422 y otro dueño201, origen2001 bloquea replay;1999 originales literales conservados y huellas BSON financieras intactas en rechazos.

Mongo115/115 (72768.131778ms), backend33/33 (88647.273939ms de120000), Chromium16/16 (22880.410683ms). Módulo2773 aprobadas/9 omitidas; núcleo85/85 y contratos61/61. [Informe completo](evidencias/CAPACIDAD_ESCRITOR_LEDGER_R262.json). Copia sintética de regresión68 colecciones/194 documentos/267030bytes: captura100ms/restauración880ms/edad974ms, custodia independiente y RPO productivo false. No acredita recuperación productiva ni estabilidad. Continuidad/matriz actualizadas; SHA/CI del checkpoint documental en historial/PR.

## Límites y siguiente paso

#407/custodio/anclas independientes reales, copias independientes completas/retención/accesos/llaves/RPO-RTO productivos, roles/índices productivos, cobertura completa de escritores/lectores, migración/compatibilidad global, carga/rendimiento causal, auditoría independiente y aceptación manual/dispositivos/Safari siguen pendientes. No garantiza recuperación ni pérdida imposible. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos.

Siguiente: verificar CI/checkpoint y ampliar capacidad mediante un diseño verificable que conserve todos los originales; completar recuperación de cuerpos base V81 y otros lectores/escritores. GitHub publicado no equivale a Render desplegado/verificado.
