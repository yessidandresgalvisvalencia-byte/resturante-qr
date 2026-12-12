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

31 pruebas nuevas: los seis tipos normales, capacidad previa, rollback posterior por cantidad y bytes, replay, HTTP de tres handlers y API real extraída con control persistente/recarga/aislamiento y comportamiento anterior de otros422.69 dirigidas aprobadas. El módulo completo y ci:personal se ejecutan antes de publicar. --enforce exit1 sigue vigente por evidencias externas/productivas pendientes.

Helper nuevo solo en el fixture CI autorizado existente, DB/URI exactas y datos sintéticos. Cadena1999 y dos altas concurrentes; replay en2000; legado canónico de BSON combinado exactamente8MiB-1 más candidato que debe revertirse; primer evento demasiado grande que debe revertir también la primera cabeza; tresHTTP422 con JWT real y alta independiente201 de otro dueño. Finalmente un administrador añade un evento2001 sintético para comprobar rechazo previo sin recortar fuentes. Conserva1999 originales literalmente y compara huellas SHA256 de BSON financieros durante rechazos. No inicia Mongo local ni borra/restaura producción.

Pendiente al publicar fuente: CI del SHA exacto, marcador FP_CAPACIDAD_ESCRITOR_LEDGER_V81_MONGO y regresiones completas. Registrar resultados reales en evidencias/CAPACIDAD_ESCRITOR_LEDGER_R262.json y actualizar continuidad/matriz.

## Límites y siguiente paso

#407/custodio/anclas independientes reales, copias independientes completas/retención/accesos/llaves/RPO-RTO productivos, roles/índices productivos, cobertura completa de escritores/lectores, migración/compatibilidad global, carga/rendimiento causal, auditoría independiente y aceptación manual/dispositivos/Safari siguen pendientes. No garantiza recuperación ni pérdida imposible. Sin merge/Render/main/Empresarial/Blushéa/datos reales/nuevos costos.

Siguiente: verificar CI/checkpoint y ampliar capacidad mediante un diseño verificable que conserve todos los originales; completar recuperación de cuerpos base V81 y otros lectores/escritores. GitHub publicado no equivale a Render desplegado/verificado.
