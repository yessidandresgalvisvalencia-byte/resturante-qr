# Recuperación de vínculos históricos — r241

10 de diciembre de 2026, Colombia. Un bloque de respaldo/recuperación funcional, sin cambios de lógica productiva.

## Entrada, diagnóstico y plan

PR #389 abierto/no fusionado; integración integration/fp-hormiga-clasificacion-credito-v81, HEAD342c9fd9354eec377dbb4b63463402584c707cc7, árbol9bd39abe5321cd8047df9180ecbcbfbc911839b8 igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta; CI propia48685593526 success. #407 es incidencia abierta, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones/README raíz y módulo/matriz/checkpoint releídos; sin AGENTS.md local.

El respaldo completo ya ensayaba conciliaciones con anclas y recibos, pero faltaba probar vínculos de movimientos históricos sin cuentaId. Se agregan cuatro fuentes, cuatro vínculos, tres cuentas y dos propietarios sintéticos. La confirmación usa el servicio real con índices y transacciones; el vínculo no cambia la cuenta ni reescribe la fuente. La conciliación Mongo real se contrasta con C2 puro sobre archivo y copia restaurada en cuarentena. Mismo catálogo completo68 colecciones, capacidad y roles; no inicia Mongo local ni restaura sobre producción.

## Criterios de aceptación

| Caso | Resultado exigido |
| --- | --- |
| Referencias históricas | Período noviembre2026; cuatro fuentes insertadas como legado, cuentaId:null conservado. Valores del formato histórico existente250/100/50/100 en COP enteros seguros; C2 los convierte exactamente con BigInt×100 a centavos, sin cambiar esa convención. |
| Cuentas y propiedad | Propietario A: cuentas declaradas1150 y650; B:900. Una etiqueta de cuenta igual entre propietarios no mezcla fuentes. Un gasto50 etiquetado con el nombre de A1 se vincula explícitamente a A2 y no contamina A1. |
| Confirmación | Sin confirmación400, movimiento ajeno404, destino ajeno404; sin vínculos, conciliación bloqueada409. Mismos originales/saldos antes/después. |
| Idempotencia | Cuatro vínculos exactos; cada repetición y UUID en mayúsculas devuelve yaExistia:true/modificaSaldo:false. Misma clave con evidencia o destino diferente409. Snapshot de cuentas/fuentes/vínculos/Outbox/compensaciones/cursor intacto. |
| Conciliación real | A1:100000+25000−10000=115000 centavos,2 movimientos. A2:70000−5000=65000,1 movimiento. B:100000−10000=90000,1 movimiento. Estado CONCILIADA, diferencia0, origen REFERENCIAS_APORTADAS y saldoBancarioVerificado:false. Consulta con propietario ajeno404. |
| Archivo y copia | BSON de cuentas/fuentes idéntico; cuatro vínculos con propietario/destino/evidencia/HMAC de clave verificables. Join por IDs y C2 del período reproduce las tres conciliaciones con cuenta/propietario/cantidad explícitos. Ningún Outbox, compensación ni cursor nuevo para estos propietarios; sin activar identidad o suscripción. |
| Muestra global | Catorce identidades, once cuentas total41566 unidades de saldo del formato existente, quince compensaciones. Total declarado de cuentas no equivale a Disponible Hoy ni a saldo bancario confirmado. Conteo de documentos/métricas tras CI exacta. Mismos111 casos Mongo/33 navegador/120s/job8min/gates. |

Veintisiete pruebas dirigidas existentes de vínculos, confirmación, período y BSON aprobadas; sintaxis aprobada. Módulo2449 aprobadas/9 omitidas/0 fallos (27787ms), ci:personal349/4/0 (3238ms); sintaxis/diff-check aprobados. Ejecución física pendiente; las cifras anteriores son expectativas todavía. --enforce conserva exit1 por evidencias productivas faltantes, sin alterar el gate.

## Límites y siguiente paso

El vínculo preserva evidencia de una asociación declarada; no acredita origen bancario, ingreso nuevo ni gasto disponible. Los importes inicial y observado son referencias explícitas del ensayo, no inferidos del flujo. Las fuentes manuales representan legado sintético; no se ejecuta una migración de usuarios. El nombre de cuenta solo orienta una propuesta; no autoriza mezclar cuentas ni identidades. La reverificación de copia no ejecuta operaciones financieras ni habilita credenciales/Outbox.

Siguiente: confirmar SHA/CI y métricas exactas; revisar recuperación de ledger V81 con su cabeza/cadena y comprobar transición segura de históricos. Continuar margen/lecturas repetidas del navegador, matriz y moderadas dev. #407/custodio/anclas independientes reales, respaldo externo/retención/accesos/llaves/restauración operativa/RPO-RTO, roles/índices productivos, migración completa, dispositivos/carga/compatibilidad/auditoría independiente siguen pendientes. Gate --enforce intacto. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
