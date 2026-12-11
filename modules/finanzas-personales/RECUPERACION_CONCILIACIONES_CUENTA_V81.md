# Recuperación de conciliaciones de cuenta — r240

10 de diciembre de 2026, Colombia. Un bloque funcional del respaldo completo; sin cambios en lógica productiva.

## Entrada, diagnóstico y plan

PR #389 abierto/no fusionado; integración integration/fp-hormiga-clasificacion-credito-v81, HEADe61fd94f6e196b838e6ef9eab0b38151798c6dbb, árbolda51394bb3cd0bf729b4e1dcc4d87fe846b7fe10 igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta; CI propia48676792821 success. #407 es incidencia abierta, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. Instrucciones/README raíz y módulo/matriz/checkpoint releídos; sin AGENTS.md local.

La copia completa ya comprobaba préstamos e imputación histórica; faltaba una muestra de conciliación de cuentas con gastos a ambos lados del ancla y recibos antiguos reintentados después de nuevos movimientos. Se agrega un propietario sintético mediante servicios reales de apertura, conciliación, gastos, compensación y calendario. Se integra con el mismo archivo cifrado y restauración completa en cuarentena, con68 colecciones sin recortes ni cambios de capacidad. No se inicia Mongo local.

## Criterios de aceptación

| Caso | Resultado exigido |
| --- | --- |
| Apertura | Cuenta confirmada1000; recibo original BSON intacto y verificable aunque cambie el saldo posterior. |
| Conciliación inicial | Solicitud confirmada fija ancla1200; gasto100 posterior deja1100. |
| Segunda conciliación | Nueva versión revisada fija1150, posterior al primer gasto. Gasto50 posterior deja1100. Se conservan ambos gastos originales. |
| Recuperación de gasto | Anular el segundo gasto deja1150; restaurar vuelve a1100. Dos eventos append-only, cursor íntegro y original sin reescribir. Repetir restauración no duplica efectos. |
| Recibos antiguos | Reintentar cada conciliación devuelve duplicado; consultarla no certifica saldo actual. Ambos reintentos y consultas conservan BSON de cuentas, fuentes, eventos, cursor, Outbox y recibo inicial; caja actual1100. |
| Fallos | Misma clave/cuerpo alterado409; nueva clave/versión anterior409; recibo de otro propietario404. Mismo snapshot antes/después. |
| C2 previo | Patrimonio real deriva1100 desde ancla1150 y movimientos posteriores, sin volver a descontar gasto100 anterior al ancla. Home990 con calendario previsto+10 días; no es una autorización productiva. |
| Archivo y copia | Recibo inicial y dos fuentes BSON idénticos, dos conciliaciones verificadas con su cursor/ancla, cadena compensatoria/cursor íntegros. Proyección de caja real C2 desde las fuentes/eventos recuperados vuelve a1100. No activa identidad, suscripción ni Outbox en la copia. |
| Muestra global | Doce identidades, ocho cuentas total38866 unidades menores y quince compensaciones. Conteo real de documentos y métricas solo tras CI del SHA exacto. Mismos111 casos Mongo/33 navegador/120s/job8min y gates. |

Ocho dirigidas existentes de BSON/conciliación aprobadas; sintaxis del nuevo helper aprobada. Módulo2449 aprobadas/9 omitidas/0 fallos (27951ms) y ci:personal349/4/0 (2794ms); sintaxis/diff-check aprobados. Ejecución física pendiente hasta CI. Gate --enforce conserva exit1 por evidencias productivas faltantes, sin alterar controles. Las cifras anteriores son expectativas verificadas por aserciones, no evidencia de ejecución física todavía.

## Límites y siguiente paso

El ensayo es sintético y efímero; no modifica datos reales, no restaura sobre producción ni ejecuta migraciones. Disponible990 se exige al Home antes de copiar; sobre archivo/copia se verifican BSON/cadenas/cursor y caja C2 sin habilitar la identidad. No acredita custodia independiente, retención externa, llaves separadas ni RPO/RTO productivos.

Siguiente: comprobar CI propia, resultados y métricas exactas; continuar conciliación histórica y lecturas repetidas/esperas del navegador con evidencias de estado completo. Revisar margen sin ampliar gates; luego matriz y moderadas dev. #407/custodio/anclas independientes, respaldos externos/retención/accesos/restauración operativa, roles/índices productivos, migración histórica completa, dispositivos/carga/compatibilidad/auditoría independiente siguen pendientes. Gate --enforce intacto. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
