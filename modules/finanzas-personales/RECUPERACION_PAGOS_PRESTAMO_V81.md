# Recuperación de pagos de préstamo — r238

10 de diciembre de 2026, Colombia. Un bloque de validación funcional del respaldo completo; sin cambios de lógica productiva.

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

Tres contratos BSON existentes y sintaxis/diff-check aprobados localmente. Módulo2441 aprobadas/9 omitidas/0 fallos (28232ms); ci:personal349/4/0 (3101ms). La integración física permanece pendiente hasta obtener CI del SHA publicado; las expectativas anteriores no equivalen a evidencia de ejecución.

## Límites y siguiente paso

Las cifras son centavos sintéticos, no saldos de usuarios. Disponible510 se exige al Home real antes de respaldar; sobre la copia se verifican fuentes/cadenas/decisiones con C2 sin activar identidad, suscripción ni Outbox. El ensayo no acredita retención operativa, custodia externa, claves independientes ni RPO/RTO productivos. No amplía límites ni cambia gates.

Siguiente: comprobar CI y métricas exactas, investigar conciliación histórica restante sin modificar originales, continuar matriz y moderadas dev. #407/custodio real/anclas, respaldo independiente/retención/accesos, restauración operativa, roles/índices productivos, migración completa, dispositivos/carga/compatibilidad y auditoría independiente siguen pendientes. Sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
