# Resumen: liquidez observada no equivale a reserva — r167

2 de diciembre de2026, Colombia. Reloj observado3 de diciembre03:51:00UTC =2 de diciembre22:51:00Bogotá. Solo Finanzas Personales. HEAD remoto/fetch `f3b38fc49bf1b03888001e00b711baec141ea6a9`, árbol `c442d74d02108c80d5241f0b199f8c7b1ad95d79`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. [389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r166 revisados; no AGENTS.md encontrado en checkout/ancestros consultados. Fetch y merge-tree confirman padre y árbol sin conflicto de contenido con base; sin rebase ni alteración de base por mergeable:false.

## Hallazgo y bloque

El resumen HTTP contrato2 asignaba toda la liquidez conciliada de Home a `fondoEmergencia.saldo`. Una persona con800 de caja podía recibir fondo800 sin evidencia de que hubiera separado dinero. Las metas se exponían con acumulado/progreso sin el contexto de declaración que ya muestra su listado específico. No se encontró descuento de estas metas en Home/Disponible Hoy; sí una etiqueta de saldo que podía inducir a interpretar una reserva inexistente.

Un bloque funcional de contrato/semántica/lectura segura: `/resumen` contrato3 distingue liquidez observada, fondo no acreditado y progreso declarado de metas. No se presenta como reserva implementada ni modifica caja. Incluye casos normales, ceros/desconocidos, legados, errores, ruta HTTP y ciclo de metas con servicios reales/DB simulada, más integración Mongo preparada.

## Contrato3 y criterios

| Campo | Resultado y significado |
| --- | --- |
| `contrato` |3. Los consumidores de contrato2 deben adaptar la interpretación de fondo; no se mantiene un saldo falso para preservar compatibilidad. |
| `liquidezObservada.saldoMinor` | Liquidez de Home del mismo snapshot si caja está conciliada; cero conocido se conserva como0. Sin conciliación devuelve null, no saldo de perfil ni cero inventado. |
| `liquidezObservada.conciliada/fuente/esDineroSeparado` | Flag de conciliación, HOME_MISMO_SNAPSHOT y false. Conciliación puede ser declarada por usuario; no es certificación bancaria ni prueba de un bolsillo separado. |
| `fondoEmergencia.saldo/saldoVerificado/reservaVerificada` | null/false/false hasta disponer de evidencia real de una reserva de fondo. No se infiere de caja, perfil o metas. |
| `fondoEmergencia.objetivoMeses/objetivoConfirmado` | Conserva objetivo registrado y false; no confirma que ese objetivo sea viable o esté financiado. Meses cubiertos sigue null. |
| Ratios de liquidez/gasto | Ratio exacto BigInt, contextualizado como relación con gasto registrado. Se expone en liquidezObservada; alias `ratioLiquidezGastoRegistrado` de fondo se conserva para transición, con criterio explícito de que no acredita fondo ni meses de cobertura. |
| `metasActivas` | Cada fila tipo META_DECLARADA, acumuladoDeclarado y progresoDeclaradoPct exactos; saldoReservadoMinor:null, saldoVerificado:false, afectaCaja:false y autorizaGasto:false. |
| Origen de meta | DECLARACION_USUARIO para fuente de creación, LEGADO_DECLARADO_POR_USUARIO para adopción o LEGADO_SIN_VERIFICAR. Marcadores no sustituyen verificación: la consulta real obtiene las filas después de contexto/cadena/cursor del mismo snapshot. |
| Aliases de meta | `acumulado`, `progresoPct`, `progresoRatio` se conservan como aliases de declaración, no evidencia de dinero. Migrar textos/consumidores a los campos explícitos; progreso200% legado no se oculta ni se transforma en capacidad para gastar. |

Nombres de metas vacíos, blancos, mayores120 o con controles/DEL se rechazan también en el adaptador de resumen. Mantiene rechazo por dueño, importes aproximados/negativos, IDs duplicados y capacidad500. No devuelve resumen parcial ante error; la ruta conserva identidad JWT, caché privada/no-store y redacción de fallos.

## Trazado de consumidores y compatibilidad

`finanzasPersonales.resumen` delega a resumenHttp; planFinanciero lo incluye como contexto y sigue PENDIENTE_PLAN_VERIFICABLE con capacidadInvertibleAhora/flujoLibre/reservaFondoSugerida desconocidos. Brain consume ese plan pendiente. Home/gastoInteligente calculan desde caja/obligaciones/ingreso y no usan acumulados de metas para añadir o restar caja. El listado/UI específico de metas ya indica acumulado declarado y No reserva caja; no necesita cambio de recursos para este bloque backend.

La búsqueda en public no encontró consumidores de metasActivas/fondoEmergencia.saldo/ratioLiquidezGastoRegistrado ni chequeos del contrato2 del resumen. Esto no acredita clientes externos no presentes en el repositorio. Deben actualizarse antes de liberar: `fondoEmergencia.saldo` ahora es null aun con caja conciliada; usar liquidezObservada para mostrar caja con esa etiqueta. No se despliega una versión parcial para probar compatibilidad en datos reales.

Las pruebas anteriores que exigían fondo800/900 se reemplazan por fondo null **y** liquidez800/900, conservando las comprobaciones monetarias y de fuentes intactas. La prueba genérica de passthrough del handler puede usar un servicio stub contrato2; no declara la versión real actual. API/rutas existentes, cálculos de ingresos/gastos/deuda/flujo/patrimonio, hashes/colecciones/roles, backupV35/48 y política29 permanecen sin cambios.

## Evidencia

`node --test test/finanzas-personales/resumenSinReservasInventadas.test.js test/finanzas-personales/resumenHttpPersonal.test.js test/finanzas-personales/resumenHttpPersonal.handler.test.js test/finanzas-personales/resumenHttpSesion.test.js`:21/21, cero fallos/omisiones/cancelaciones,652.796749ms.

Nueve pruebas nuevas: contrato3 con liquidez positiva/fondo desconocido y entradas intactas; cero conciliado vs desconocido; perfil/meta de cifra máxima no sustituyen caja/reserva; origen/aliases/flags declarativos; legado sobre objetivo/cero sin capacidad inventada; nombres/dueño/importes inválidos sin respuesta parcial; JWT/no-store; creación/corrección/retiro/restauración con cifras financieras invariantes y originales intactos; cadena corrupta bloquea resumen completo sin alterar datos.

Se usan servicios/modelos reales y adaptador de persistencia simulado para ciclo de metas. El helper Mongo autorizado actualiza las aserciones de contrato, liquidez separada, fondo null y metas sin reserva, conservando snapshot entre sesiones, caja/flujo exactos, aislamiento y fuentes intactas. Marcador preparado `FP_RESUMEN_DECLARACIONES_NO_RESERVAS`. **No ejecutado/acreditado en Mongo real aquí**; CI remota sigue pendiente. Suite completa `node --test test/finanzas-personales/*.test.js`:1782 casos,1773 aprobados,9 omitidos,0 fallos/cancelaciones,29196.080757ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,4834.536588ms. Sintaxis del servicio/helper y diff --check correctos. Publicación/SHA/árbol/CI exacta se registran en checkpoint descendiente; no se interpretan omisiones como aprobaciones.

## Bloqueos y plan

Actions REST del padre exacto sin filtro de evento devuelve total_count0/workflow_runs vacío; causa desconocida. Se exige CI de cada SHA publicado3workflows/13jobs, Mongo110/Chromium33 sin fallos/omisiones/cancelaciones y marcador nuevo. No hay dispatch autenticado disponible: falta ejecución autorizada sobre el HEAD exacto y evidencia de sus resultados. No se modifica base/estado/gates ni costos para simular preparación.

1. Revisar informe/matriz, instrucciones, HEAD/base/389/407 y CI exacta al retomar; mantener lease y alcance personal.
2. Completar un flujo de reserva de dinero para metas con cuenta propia, importe exacto y consentimiento. Requiere eventos append-only, claves idempotentes, serialización con otras escrituras de caja, aporte/liberación/reversión atómicos y recibos GET. Su resumen deberá descontar de disponible exactamente una vez y preservar la liquidez patrimonial, sin usar acumulado declarado como saldo de reserva. Es trabajo pendiente, no una capacidad de contrato3.
3. Presupuesto verificable de bytes/tiempo de metas y capacidad para restauraciones sin podar fuentes. Obtener CI/Mongo real con marcadores r166/r167, pruebas de interfaz real380/1280/Safari/dispositivos y aceptación operativa de los flujos de copia/archivo.
4. Completar #407/custodio/anclas/auditoría independientes reales; backups completos durables, retención/accesos/credenciales administrativas separadas, restauración aislada con métricas/RPO-RTO; roles/índices/validadores/migración/configuración, seguridad/carga/compatibilidad e informe final. No afirmar superioridad, recuperación garantizada ni seguridad absoluta sin evidencia.

Tarea activa con trabajo independiente. Sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas ni gastos nuevos. Producción continúa pendiente de aceptación integral.


## Publicación y checkpoint r167

Código `c8270617de5942d6eb60e2729fcd3bdece311b27`; padre `f3b38fc49bf1b03888001e00b711baec141ea6a9`; árbol `fdb85e049fcc73298fac6bb4bfe250345cffc5cc`, idéntico al índice local probado. Seis archivos personales explícitos; publicación fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre03:53:38UTC (2 de diciembre22:53:38Bogotá), Actions REST por SHA de código sin filtro de evento: `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultado, plan y métricas; su SHA se obtiene del HEAD remoto/mensaje, sin autorreferencia circular. Requerir CI propia del checkpoint al retomar. #407/custodia/operación siguen pendientes. Sin Render/datos reales; cambio de contrato3 debe entrar con aceptación final y compatibilidad de clientes. Siguiente: reserva/aporte/liberación real con cuenta, evento y recibo recuperable, sin usar declaraciones como saldos ni duplicar descuento de disponible.
