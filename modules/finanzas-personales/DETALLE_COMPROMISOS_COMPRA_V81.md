# Compromisos verificables antes de evaluar gasto — r171

3 de diciembre de 2026 (Colombia), reloj observado07:44:24UTC /02:44:24Bogotá. Solo Finanzas Personales. HEAD remoto/FETCH_HEAD `a8f784bb82140955926aa6425002537933badb00`, árbol `423e5c2ea07e120372a80d832b21e2f0cbbd787d`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree devuelve árbol del padre sin conflicto de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) es issue abierto/cuatro comentarios. Instrucciones, matriz e informe r170 revisados. Sin AGENTS.md en checkout ni ancestros consultados.

## Un bloque funcional: coherencia del detalle y período protegido

El verificador conversacional comprobaba señales de conciliación, horizonte, fórmula, GMF y totales, pero no exigía el detalle de compromisos. Un DTO con suma/formula coherentes podía omitirlo, incluir importes inválidos o fechas fuera del período y seguir habilitando evaluación de compra. No se constató explotación, corrupción productiva ni pérdida de dinero. Este control añade una condición necesaria de coherencia; no demuestra por sí solo que el catálogo original esté completo.

Nuevo `detalleCompromisosVerificablePersonal.service.js`, integrado en la condición C2 compartida de Disponible Hoy, compras, obligaciones, orientación y estado del master. No se sustituye el importe registrado por una suma alternativa para autorizar gasto.

| Criterio de aceptación | Resultado implementado |
| --- | --- |
| Detalle explícito | Debe existir un array. Vacío acredita únicamente total cero; ausencia o huecos no equivalen a cero conocido. |
| Importes | Cada compromiso exige montoMinor entero seguro positivo y concepto string no vacío. Total entero seguro no negativo; suma con BigInt y rechazo de desbordamiento. Fracciones, strings numéricos, null y números no finitos fallan. |
| Período | Fechas verificables con zona explícita o fecha civil Colombia. Cada instante debe estar en `[corte, próximoIngreso)`: corte inclusivo, ingreso exclusivo. No se normalizan fechas inválidas ni se acepta una hora sin zona. |
| Concordancia | Suma exacta del detalle igual a gastosFijosAntesProximoIngresoMinor. Diferencia, exceso o detalle incompleto bloquean; no publican un nuevo cupo calculado por otra vía. |
| Capacidad | Máximo15000 compromisos, derivado de5000 préstamos+5000 tarjetas+5000 recurrentes admitidos por los lectores actuales de Home. Un exceso rechaza el conjunto, nunca acepta un prefijo. Es límite de filas, no presupuesto total de bytes/CPU/red. |
| Fallo seguro | `COMPROMISOS_NO_VERIFICABLES`, sin cupo alternativo ni cantidades parciales. Compras devuelven solo estadoFALTAN_DATOS/mensaje; obligaciones no generan cálculo/recomendación. No se escriben datos. |
| No doble descuento | Se valida el total ya separado, sin restarlo otra vez del disponible. Una compra válida mantiene exactamente su restante anterior. No se deducen duplicados por nombre/importe; dos obligaciones iguales pueden ser legítimas. |

El cambio preserva las comprobaciones previas de ingreso futuro estricto en día civil Bogotá y monto conocido, corte exacto, evidencia de saldo/decisión y fórmula. No otorga garantía sobre llegada del ingreso ni certifica capacidad de pago futura.

## Alerta temporal de compra

La alerta usaba exclusión por día civil del ingreso. Podía omitir una obligación de las08:00 cuando el ingreso previsto era a las12:00 del mismo día, aunque Home sí la había incluido en el total protegido. Ahora compara instantes para pertenecer al período; utiliza días civiles únicamente para comunicar días restantes y la ventana de siete días. Excluye un vencimiento ya pasado del mismo día y el instante exacto del ingreso. No añade cargos ni vuelve a descontar obligaciones. Se conserva la etiqueta de compromiso ya separado.

## Integración y pruebas

Doce pruebas nuevas en `detalleCompromisosVerificable.test.js`: cero explícito/fuente intacta; suma hasta máximo seguro/desbordamiento; límites temporales al milisegundo; fecha civil Colombia y hora anterior al ingreso en el mismo día; montos/coerciones/etiquetas/huecos inválidos;15000/15001 filas; aptitud/fórmula sin detalle no autorizan; compra incompleta sin métodos/cupo parcial; compra válida sin descuento repetido; bloqueo compartido de obligaciones/master; alertas del mismo día del ingreso y exclusión de pasado/instante de ingreso.

Las fixtures de otros asesores ahora declaran compromisos sintéticos que suman sus totales, en lugar de usar arrays vacíos/ausentes con total positivo. No se relajó el control para hacer pasar esas fixtures. Los casos de reserva identificada distinguen el bloqueo general nuevo de RESERVA_NO_VERIFICADA por identidad/origen, conservando cálculo/recomendación nulos en todos los rechazos.

- `node --test` del nuevo archivo:12/12 aprobadas,0 fallos/omisiones/cancelaciones,635.417634ms.
- Grupo dirigido de ocho archivos de compras/disponible/obligaciones/orientación/master:64/64,0 fallos/omisiones/cancelaciones,1167.631162ms.
- `node --test test/finanzas-personales/*.test.js`:1829 casos,1820 aprobados,9 omitidos,0 fallos/cancelaciones,31251.232881ms.
- `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,2869.3431ms.
- Sintaxis del helper Mongo y diff --check correctos. Omisiones externas no son aprobaciones; pruebas con fuentes/servicios reales y persistencia simulada no acreditan Mongo distribuido, dispositivos ni carga.

El helper Mongo `comprasAutorizadas.js` prepara una obligación sintética propia con cuota100000 y saldo de cuenta1000000. Lee Home real, exige detalle/total100000, compra100000 deja700000 tras colchón y compromiso separado una sola vez. Conserva fotografía de cuenta/calendario/movimientos/outbox/préstamos. Intercepta solo el DTO leído para ensayar detalle vacío, importe discordante y vencimiento igual al ingreso; restaura método en finally y exige fotografía intacta. Marcador `FP_COMPRA_DETALLE_COHERENTE`. **Preparado, no ejecutado aquí**. No modifica datos productivos ni elimina fuentes. Los casos previos del helper permanecen.

## Compatibilidad y límites

No cambia la forma JSON de respuestas existentes, hashes, almacenamiento, rutas, esquema, contratos3 de resumen, política29, backupV35/48 o lecturaV34/47. No exige migración/reparación ni reescribe histórico. Es admisión más estricta para DTO de asesoría: un consumidor interno/externo que suministre totales sin detalle deja de estar autorizado. Confirmar compatibilidad operativa de clientes antes de liberar. Los originales se conservan aun cuando la consulta falle.

La suma de un detalle coherente no prueba ausencia de obligaciones omitidas en el catálogo, propiedad real de credenciales ni integridad frente a un administrador capaz de reescribir todas las fuentes/evidencias. IDs/duplicados/lecturas completas, permisos, auditoría independiente y recuperación requieren sus controles y ensayos propios. No hay reserva/aporte/liberación financiera nueva; se verifican compromisos ya descontados por Home. No hay cambios de UI ni afirmación de aprobación Safari/dispositivos.

## Bloqueos y plan de continuación

Actions REST del SHA padre sin filtro de evento: `total_count:0,workflow_runs:[]`, causa desconocida; CI remota pendiente. No hay dispatch autenticado disponible. Se requiere ejecución autorizada del SHA publicado con tres workflows/13jobs y Mongo110/Chromium33 sin fallos/omisiones/cancelaciones, incluidos marcadores nuevos y de lotes previos. No cambiar base/estado/gates para aparentar preparación.

1. Retomar leyendo este informe/matriz, instrucciones, HEAD/base reales,389/407 y CI exacta; respetar lease y alcance personal. Obtener ejecución Mongo del nuevo caso y del snapshot de caja r170; revisar compatibilidad de DTO estrictos.
2. Completar reserva/aporte/liberación financiera con cuenta propia, consentimiento/importes exactos, eventos append-only, recibos GET, idempotencia y transacción. Coordinar serialización con todos los escritores de caja, descontar disponible una sola vez sin reducir patrimonio por reserva ni derivar fondos de acumulados declarados.
3. Obtener ensayos reales de UI380/1280/Safari/dispositivos, copia/archivo/recuperación; verificar capacidad global de bytes/transporte/CPU/red y capacidad de históricos sin podas. Mantener mensajes breves y sin recomendaciones sin evidencia.
4. Resolver #407 con custodio/anclas/auditoría independientes reales; backups durables independientes completos, retención/accesos y credenciales separadas, restore aislado con métricas/RPO-RTO. Comprobar roles Mongo que impidan UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga/compatibilidad e informe final trazable.

La aceptación global sigue pendiente. Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, despliegue Render parcial, datos reales, operaciones destructivas ni costos nuevos. No se afirman certificaciones o recuperación/seguridad absolutas.

## Publicación y checkpoint r171

Código `7991cd91fae7e2740315001bfc7b4c8d3b4d6a1e`; padre `a8f784bb82140955926aa6425002537933badb00`; árbol `694e8bc78809b7807bea50cea29c555b3e584a51`, idéntico al índice local probado. Catorce archivos personales explícitos; fast-forward con lease sobre integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre de2026 a07:47:08UTC /02:47:08Bogotá: Actions REST por SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultados/criterios/plan; su SHA se obtiene del HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir CI propia del checkpoint. #407/Mongo/custodia/operación siguen pendientes, sin Render ni datos reales. Siguiente: ensayo Mongo y compatibilidad de DTO estrictos; completar reservas/aportes/liberaciones financieras coordinadas con todos los escritores de caja. Este lote verifica compromisos ya descontados; no crea reservas financieras.
