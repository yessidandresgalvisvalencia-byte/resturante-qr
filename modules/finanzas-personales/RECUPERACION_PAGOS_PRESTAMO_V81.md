# Recuperación de pagos de préstamo — r238

10 de diciembre de 2026, Colombia. Un bloque de validación funcional del respaldo completo; sin cambios de lógica productiva.

## Resultado verificado

Fuente09e85d7eb8ee4cbe40a01a24a8e05b73440bac88, árbol6c0c4811ce30815b9126348b9469539c8732ef15. CI48667051544 y48667051560 success, doce jobs verdes en primer intento. Mongo111/111, navegador/backend33/33, navegador aislado5/5; núcleo85/85 y contratos seguridad61/61. Evidencia trazable: evidencias/RECUPERACION_PAGOS_PRESTAMO_R238.json.

Archivo y copia restaurada:68 colecciones/135 documentos/11 propietarios/7 cuentas total37766minor, trece compensaciones. Dos ciclos de pago firmados, cuatro compensaciones de préstamos y una imputación legada verificados. Home previo510minor; caja propia900, tres préstamos900 cada uno. Reintentos/fallos y originales intactos. Captura133ms, restauración1117ms, edad1227ms,189422bytes; custodiaIndependiente=false/rpoProduccion=false.

Navegador119920.165722ms bajo límite120000ms, margen muy reducido. Observador del mismo SHA:5249 solicitudes terminadas/0 pendientes, máximo13, HOME/RESUMEN/PATRIMONIO180 cada una. No acredita estabilidad ni mejora causal; investigar fragilidad es prioridad del siguiente lote, conservando33 casos/120s/job8min/autenticación/gates. Auditoría producción0 vulnerabilidades, dos moderadas dev pendientes. Gate de liberación --enforce conserva exit1 por evidencia productiva faltante; no desactivado. Sin merge ni Render.

## Entrada, plan y alcance

PR #389 abierto/no fusionado, integración integration/fp-hormiga-clasificacion-credito-v81, HEAD9a4964251fbd2085ae0c86e5fbf1e839dc9dce1b, árbol685d8b7a05d4ec9e6e6279063d9261991b349c14 igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. CI entrada48657811598 success. #407 es incidencia abierta, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. Instrucciones/README/matriz/checkpoint releídos; sin AGENTS.md local.

La muestra completa recuperaba compromisos de cuotas, pero no pagos de préstamos con ciclo firmado ni imputación explícita de un pago legado. Se añade un propietario sintético dentro de la base efímera autenticada del ensayo existente. Mantiene catálogo completo de68 colecciones, originales BSON, roles separados, archivo cifrado, copia restaurada en cuarentena y verificador independiente de lectura. No se inicia Mongo local ni se toca producción.

## Criterios de aceptación

| Caso | Resultado exigido |
| --- | --- |
| Pago CUENTA | Cuenta1000→900; préstamo1000→900; ciclo firmado válido. Anulación devuelve capital/caja; restauración vuelve a900 sin reescribir transacción. |
| Pago HISTORICO | Otro préstamo1000→900, sin débito de cuenta. Anular/restaurar conserva caja y agrega dos eventos de delta cero. |
| Fallos y reintentos | Propietario ajeno404, hash de anulación incorrecto409, mismos documentos antes/después; restauración repetida devuelve duplicado sin nuevo efecto, Outbox ni cursor. |
| Fuente legada | Pago100 sin ciclo original deja Disponible Hoy no autorizable. Imputación APLICAR explícita, verificada y repetible, delta caja0, original BSON idéntico y sin inventarle ciclo. |
| C2 previo a copia | Tres deudas de saldo900/cuota200, tres abonos100, cuenta900 y calendario previsto+10 días: Disponible Hoy510minor; sin pagos pendientes de imputar. |
| Archivo y copia | Cada original idéntico; cuatro compensaciones encadenadas, cursor final coincidente, firma de dos ciclos y cadena/cursor de imputación válidos. Resolver C2 aplica exactamente tres pagos100 a sus deudas. Verificación corre tanto sobre archivo descifrado como sobre copia restaurada en cuarentena. |
| Muestra global | Once identidades, siete cuentas total37766minor y trece compensaciones. Sin recortar colecciones ni subir capacidad. Cantidad real de documentos/métricas y SHA/CI se consignan tras ejecución. |

Tres contratos BSON existentes y sintaxis/diff-check aprobados localmente. Módulo2441 aprobadas/9 omitidas/0 fallos (28232ms); ci:personal349/4/0 (3101ms). La integración física del SHA fuente quedó aprobada con los resultados anteriores; el descendiente documental requiere su propia CI.

## Límites y siguiente paso

Las cifras son centavos sintéticos, no saldos de usuarios. Disponible510 se exige al Home real antes de respaldar; sobre la copia se verifican fuentes/cadenas/decisiones con C2 sin activar identidad, suscripción ni Outbox. El ensayo no acredita retención operativa, custodia externa, claves independientes ni RPO/RTO productivos. No amplía límites ni cambia gates.

Siguiente: confirmar CI propia del checkpoint, investigar fragilidad de navegador y conciliación histórica restante sin modificar originales, continuar matriz y moderadas dev. #407/custodio real/anclas, respaldo independiente/retención/accesos, restauración operativa, roles/índices productivos, migración completa, dispositivos/carga/compatibilidad y auditoría independiente siguen pendientes. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
