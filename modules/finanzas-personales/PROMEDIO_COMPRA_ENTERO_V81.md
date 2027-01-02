# Promedio diario de compra con división entera — r346

26 de diciembre de 2026, Colombia. Entrada verificada: 9851083d7bff9108eed754493d1c128e9a88bc43; árbol e565891a0ba6d25b0456cb12e6f8a5ec12b6d105. PR389 abierto, sin merge; #407 abierto. Base real feature/finanzas-personales: 1bc33d8518ef7f3d319f98126cbc87540a47fba4. Instrucciones, pendientes, documentación y CI revisados; no AGENTS.md físico encontrado. CI de entrada51899839281 failure: auditoría Axios compartido pendiente.

## Plan y aceptación

Un bloque: eliminar división flotante intermedia del promedio diario en consecuenciaDiaria. Se divide restante no negativo entre días civiles futuros usando BigInt y se convierte sólo el cociente entero seguro a Number para conservar contrato existente. No cambia unidad monetaria, precio, saldo ni reserva. No se ha demostrado un descuadre previo: la mejora hace explícita la aritmética entera requerida, sin afirmar un fallo de redondeo observado.

Aceptar si: cociente por días no supera restante, residuo menor que días, resultado entero seguro, negativos se limitan a cero y fechas inválidas/no futuras no producen promedio. Mantener contrato API/UI y condiciones estrictas de compra. No consultar ni alterar datos reales.

## Evidencia local

43/43 pruebas aprobadas, cero fallos/omisiones, 1593.718831ms: promedioCompraEntero, compraEntradaEstable, compraGmfPreventiva, compraExplicacionProtegida y horizonteIngreso. Tres nuevas pruebas; matriz de210 combinaciones de diez horizontes (1 a10000 días), siete saldos (incluido MAX_SAFE_INTEGER) y tres precios, más cambio de día colombiano, fecha imposible y rechazo de importes inválidos. Pruebas existentes integran servicio/ruta/UI, crédito, reserva GMF, snapshot estable, fallos de lectura y redacción segura.

CI del SHA publicado pendiente al preparar este commit. Registrar resultado por SHA, sin confundir validación dirigida con suite completa. Publicación con parent explícito/expected_sha y force:false; árbol Git remoto debe coincidir con índice preparado. Identidad propia del commit en Git/PR, sin autorreferencia circular.

## Límites y siguiente paso

No se actualiza Axios compartido ni se cambian gates o benchmarks. Conservados originales, ledger y auditoría; sin migración ni modificación de main/Empresarial/Blushéa. Sin merge a feature ni Render. No acredita capacidad, auditoría independiente, custodia ni restauración productiva.

Siguiente: verificar CI exacto de este lote; resolver compatibilidad/alcance de consumidores compartidos de Axios y conflictos con base real. #407 aún requiere evidencia independiente real, roles/índices, copias/retención/restauración aislada/RPO-RTO, dispositivos y criterios de producción. Tarea activa, sujeta a conectividad y límites de ejecución.

## Cierre CI por SHA

Fuente726a8d104252130ff5ef8c22f1375a8301989b7d, árbol787c7870daad6f866bd00a77e16d91c6648bb28e. [V81 51904507840](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51904507840): siete jobs aprobados y test-v81 fallido únicamente por auditoría final Axios. Suite completa4681 aprobadas/9 omitidas/0 fallos; core85/85 y contratos61/61. [Seguridad51904507831](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/51904507831):3/4, auditoría de dependencias fallida, una alta/0 críticas en Axios real. Sin reintentos ni gates relajados.

Mongo autorizado117/117, backend33/33, preflight nativo15/15; Chromium18/18 y WebKit13/13. Jobs Redis, Mongo integración, parche proxy, remediación restante y candidato HTTP aprobados. CI global10/12: no está verde. Este checkpoint documental es hijo de la fuente y requiere su propia consulta CI posterior. Próximo paso conserva los pendientes anteriores; publicado sólo en integración, sin merge/Render.
