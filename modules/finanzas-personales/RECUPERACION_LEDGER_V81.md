# Recuperación de ledger V81, cabeza y cadena — r242

10 de diciembre de 2026, Colombia. Un bloque funcional de recuperación; sin cambios productivos ni integración implícita con caja.

## Resultado verificado

Fuente c374777c174637d77686d8d77d7024918f6cace0, árbol bdb8e924b821ed708b9b2578269d64c471c1f917. CI48701124160/48701124175 success, doce jobs verdes en primer intento. Mongo111/111, navegador/backend33/33 y aislado5/5; núcleo85/85 y contratos seguridad61/61. Evidencia: evidencias/RECUPERACION_LEDGER_R242.json.

Archivo/copia verificaron seis eventos/dos cabezas5/1, corrección/anulación, fuente original5 centavos intacta y proyecciones30/99 exactas. Reintento histórico conserva hash/versión1 tras alcanzar cabeza5; fallos/rollback mantienen BSON completo. Sin integración de ese saldo a cuentas, TransaccionPersonal, Outbox o compensaciones de caja.

Muestra68 colecciones/176 documentos/16 propietarios; once cuentas declaradas41566 unidades y15 compensaciones anteriores intactas. Captura112ms, restauración1060ms, edad1179ms,233682bytes; custodiaIndependiente=false/rpoProduccion=false. Navegador98564.883058ms/120000ms,48 identidades HTTP/bcrypt12 consumidas48/48 y máximo2. Mismos gates/33 casos; variación entre corridas no atribuye mejora causal ni prueba estabilidad. Producción0 vulnerabilidades, dos moderadas dev pendientes; --enforce sigue exit1 por evidencia real faltante. Sin merge/Render. Descendiente documental requiere CI propia.

## Entrada y plan

PR #389 abierto/no fusionado; integración integration/fp-hormiga-clasificacion-credito-v81, HEAD656e31a57db706fd588a72d7f013b03e3febceb9, árbol d4d27dca3858024d203edd67150450b515a8bf2d igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta; CI propia48693794500 success. #407 es incidencia abierta, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones/README raíz y módulo/matriz/checkpoint releídos; sin AGENTS.md local.

La muestra completa recuperaba fuentes históricas y vínculos, pero las colecciones de eventos/cabezas V81 quedaban sin una cadena representativa. Se agregan dos propietarios sintéticos mediante el escritor transaccional real, con auditoría completa de cadena y CAS de cabeza. La copia conserva eventos y proyección mutable de cabeza en BSON; sobre archivo y destino en cuarentena se verifica cada cadena y su proyección C2. Mismo catálogo68 colecciones/roles/capacidad; no inicia Mongo local ni restaura sobre producción.

## Criterios de aceptación

| Caso | Resultado exigido |
| --- | --- |
| Exactitud | Propietario A: ingreso10+20 centavos, gasto5 corregido a7 y luego anulado. Después de corrección saldo23; al final ingresos30/gastos0/saldo30 centavos exactos con BigInt. Original gasto5 intacto. |
| Propiedad | B usa el mismo eventId externo del primer ingreso con99 centavos: cadena/cabeza propia y saldo99, sin mezclarse con A. Seis eventos y dos cabezas en total, versiones5/1. Referencia de anulación de otro propietario409. |
| Reintento | Repetir el primer ingreso de A después de alcanzar cabeza5 devuelve hash/versión1 originales; no lo vuelve a firmar contra la cabeza actual. Repetición de B conserva el BSON completo de ambas cadenas/cabezas. |
| Fallos | Mismo ID con otro importe409; nueva anulación del gasto ya anulado409; Number0.1 rechazado. Mismos eventos/cabezas antes/después. |
| Atomicidad | Falla inyectada al insertar evento después del CAS de cabeza revierte toda la transacción, incluidos timestamps de cabeza. No deja versión adelantada ni evento parcial; originales conservados. No se borra ni altera una cadena para provocar el fallo. |
| Archivo y copia | BSON original completo; conteo, propietario, secuencia/hash anterior/actual y cabeza válidos. Monto persistido conserva texto entero, convertido a BigInt para C2. Saldo30/99 y movimientos activos2/1. Sin cuentas, TransaccionPersonal, Outbox, compensaciones o cursor de compatibilidad para estos propietarios. |
| Negativos del verificador | Rechazar pérdida intermedia/recorte/orden alterado, monto cambiado o decimal/Number, cabeza falsa/ausente, cadena vacía, mezcla de propietarios e ID duplicado aunque sus hashes encadenen correctamente. No reparar automáticamente. |
| Muestra global | Dieciséis identidades, once cuentas declaradas total41566 unidades existentes y quince compensaciones anteriores intactas. Conteo real de documentos/métricas tras CI exacta. Mismos111 casos Mongo/33 navegador/120s/job8min/gates. |

Seis pruebas nuevas del verificador y ocho existentes de BSON/cadena:14 dirigidas aprobadas; sintaxis aprobada. Módulo2455 aprobadas/9 omitidas/0 fallos (29075ms), ci:personal349/4/0 (3308ms), sintaxis/diff-check aprobados. Integración física del SHA fuente aprobada con las cifras observadas anteriores. --enforce conserva exit1 por evidencias productivas faltantes sin alterar el gate.

## Límites y siguiente paso

Los eventos son sintéticos y sus IDs estables siguen el contrato externo V81 actual. La proyección V81 parte de sus eventos y no acredita un saldo bancario, cuenta conciliada, Disponible Hoy ni historia completa fuera del alcance copiado. No se migra ni vuelve a registrar el ledger histórico. La cadena hash local detecta alteraciones frente a la cabeza recuperada; no sustituye anclas/custodia independientes ni impide reescritura por un adversario con control administrativo. Tampoco acredita tiempos reales de captura de hechos bancarios por usar fechas del fixture.

La recuperación del archivo conserva la anulación; no reactiva el movimiento. El enum del ledger V81 aislado actual no incluye RESTAURACION: la restitución funcional explícita/idempotente de sus anulaciones queda pendiente, distinta del flujo restaurable de TransaccionPersonal/compensaciones. El escritor verifica cadena completa O(n); seis eventos no prueban volumen histórico grande ni escala productiva.

Siguiente: comprobar CI propia del checkpoint; diseñar e implementar restitución append-only de anulaciones V81 aisladas con propietario/confirmación/anulación exacta y caja separada. Después recuperar ciclo de retiro/restauración de cuentas/recibos y mantener transición histórica explícita. Continuar margen/lecturas del navegador/matriz y moderadas dev. #407/custodio/anclas independientes reales, respaldo externo/retención/accesos/llaves/restauración operativa/RPO-RTO, roles/índices productivos, migración completa, dispositivos/carga/compatibilidad/auditoría independiente siguen pendientes. Gate --enforce intacto. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
