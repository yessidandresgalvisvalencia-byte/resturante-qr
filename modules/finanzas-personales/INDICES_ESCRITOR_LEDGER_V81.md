# Índices reales antes de escribir en el ledger V81

## Plan y alcance r260

Entrada verificada: `489a9e1e97ce4fac1350151a661a0357a7b5bf27`, árbol `5324c54da0918600150ef1b08c78d0bf0125290b`; PR389 abierto hacia `feature/finanzas-personales`, base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI de entrada48873549295 aprobado. #407 sigue abierto sin nueva evidencia independiente. El horizonte del próximo ingreso y la evaluación estricta de compras ya están implementados; este lote cubre un bloque distinto: precondiciones reales del escritor V81.

El esquema Mongoose declaraba unicidad, pero los cuatro tipos base no comprobaban todos los índices presentes en Mongo antes de escribir. La restitución comprobaba solo parte de ese contrato. Una declaración del modelo no acredita la instalación real.

## Criterios de aceptación

| Operación | Índices ascendentes únicos necesarios |
| --- | --- |
| INGRESO, GASTO, CORRECCION, ANULACION, RESTAURACION, CIERRE_RESTITUCION y replay | Eventos: usuarioId/eventId y usuarioId/version; cabezas: usuarioId |
| ANULACION adicional | Eventos: usuarioId/corrigeId/tipo, parcial exactamente tipo=ANULACION |
| RESTAURACION y CIERRE_RESTITUCION adicionales | Conservan el guard existente de restitución |

Los tres índices completos deben cubrir todos los documentos: sin parcial, sparse, collation ni TTL. Se comprueban claves, orden y dirección; el nombre puede variar. El parcial de anulación admite exclusivamente el predicado especificado. Ausencia, forma inválida o error de consulta producen503 antes de abrir sesión, capturar contexto o modificar documentos. El HTTP existente devuelve DEPENDENCIA_NO_VERIFICADA/no-store sin detalles Mongo; el cliente conserva su referencia. Un503 no demuestra por sí mismo que una solicitud anterior no se comprometió.

Se consulta el catálogo en cada intento, sin caché. La aplicación inspecciona y no crea, repara ni elimina índices. No hay cambio de cálculo, hashes, originales, compensaciones, caja ni contrato idempotente. La fotografía es anterior a la transacción porque listIndexes no está permitido dentro de ella: no elimina la ventana frente a un administrador que cambie DDL después de comprobarla. Las credenciales de aplicación deben carecer de DDL y el control operativo administrativo sigue siendo necesario.

## Validación y evidencia

27 pruebas nuevas cubren todos los tipos, índices ausentes/no únicos/parciales/sparse/collation/TTL/orden incorrecto, catálogos malformados, error de driver, consulta fresca y rechazo anterior a sesión/contexto. Dirigidas65/65; módulo local2713:2704 aprobadas y9 omitidas; ci:personal353:349 aprobadas y4 omitidas; sin fallos ni cancelaciones. --enforce permanece exit1 por evidencias productivas pendientes.

El helper Mongo se integra únicamente en el fixture autorizado existente de CI, con DB/URI exactas y datos sintéticos. No inicia Mongo local. Se prueban seis variantes reales: eventId no único/ausente, versión parcial/con collation, cabeza sparse y anulación con parcial incorrecto. Solo el administrador del fixture modifica metadatos y los restaura con finally; la aplicación debe recibir denegación de DDL. Se comparan literalmente todos los BSON financieros antes/después de rechazos, diez HTTP503 con JWT real, replay sin duplicar, nueva alta/anulación tras restaurar e independencia entre propietarios. El catálogo original debe quedar idéntico. Estas operaciones no son reparación ni restauración productiva.

Fuente `36b4127b2327554993984d98ad01685350db2506`, árbol `6b7b6f68bc3dbd73f873d21576d20bc6cb18b404`, publicada con lease. CI48933646013/48933646099 success12/12 en intento1 del SHA exacto. Marcador FP_INDICES_ESCRITOR_LEDGER_V81_MONGO confirmado:6 variantes,36 rechazos servicio,10HTTP503, BSON intacto, catálogo original restaurado, permisos DDL denegados y replay/alta/anulación tras restaurar aprobados. Mongo autorizado113/113 (103986.765989ms); backend33/33 (112726.880008ms de120000), Chromium16/16 (22553.219651ms). Módulo2704 aprobadas/9 omitidas; núcleo85/85 y contratos61/61. No hubo repetición de CI ni cambio de gates/cuotas/timeouts. La duración backend es una muestra, no estabilidad demostrada.

[Informe trazable completo](evidencias/INDICES_ESCRITOR_LEDGER_R260.json) con jobs y métricas de copia sintética:68 colecciones/194 documentos/267030bytes, captura136ms/restauración1274ms/edad1418ms. Custodia independiente y RPO productivo siguen false. Continuidad y matriz actualizadas; SHA/CI del checkpoint documental en historial/PR.

## Límites y siguiente paso

No certifica permisos/índices productivos, custodia independiente, anclas externas, retención, recuperación productiva, RPO/RTO, carga, dispositivos ni aplicación completa. #407 y sus exigencias siguen bloqueando liberación; no modificar gates para declararla lista. Sin merge ni Render, main, Empresarial, Blushéa, datos reales o nuevos costos.

Siguiente: confirmar CI y checkpoint recuperable; revisar cobertura restante de escritores y lecturas de cadena/cabeza, límites operativos y recuperación de intención histórica. Mantener originales y resolver evidencias externas por su vía real.
