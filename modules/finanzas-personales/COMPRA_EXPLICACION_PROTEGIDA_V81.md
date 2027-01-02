# Explicación de compra separada del concepto registrado — r227

Corte: 10 de diciembre de2026 (Colombia). Un bloque funcional: impedir que etiquetas de compromisos se incorporen como órdenes del asesor y mantener la explicación monetaria en máximo seis líneas con una acción final. No cambia dinero, fuentes o criterios de autorización.

## Estado e instrucciones revisados

HEAD real inicial #389:3aa2d017af1d2cf585843ad0b88e8369ad4d2e89; árbolb7fda210a6af62ea936379b218896f2f9892992a confirmado por GitHub y coincidente con índice local. PR abierto/no fusionado; integration/fp-hormiga-clasificacion-credito-v81 sobre feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. #407 es issue abierto; cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]. No es CI verde verificable; causa sin demostrar.

Revisados instrucciones del usuario, README raíz/módulo, matriz/r226, gastoInteligentePersonal, fechaPersonal, validación C2 de Disponible Hoy, detalle de compromisos, interfaz y fixtures. Sin AGENTS.md en checkout. Se revisaron de nuevo próximo ingreso/condiciones estrictas: fecha futura civil Bogotá, importe positivo, snapshot/corte/saldo/obligaciones coherentes y rechazo sin horizonte permanecen cubiertos por pruebas; no se repite su implementación como bloque.

Plan completado: reproducir contaminación de explicación por etiqueta, separar datos y texto controlado, una acción al final y máximo seis líneas en las ramas monetarias, conservar comparación/cálculos/alerta y fuentes, validar interfaz y fallos, publicar documentación/checkpoint con lease.

## Hallazgo reproducido

Una etiqueta válida para el detalle C2 podía contener saltos de línea y “Acción: …”. alerta.concepto se interpolaba directamente en mensaje. Con un home verificado y concepto sintético Arriendo con varios saltos y una instrucción falsa, evaluar devolvía estado CABE con12 líneas y2 ocurrencias de Acción:. El precio, GMF y validación no eran alterados: el problema era atribuir texto del registro a la voz del asesor y romper su límite de lectura.

No es ejecución de HTML o código: la interfaz ya usa textContent. Tampoco se demostró acceso de otro usuario o escritura del ledger. La corrección protege la separación C2/datos/C3 y evita presentar instrucciones de una etiqueta como asesoría financiera.

## Criterios y resultados

| Criterio | Implementación/evidencia |
| --- | --- |
| Datos fuera de la voz del asesor | La advertencia usa solo importe y días verificados: existe un compromiso que vence hoy/en N días y ya está separado del disponible. No interpola concepto ni texto registrado. Conserva alerta.concepto como dato estructurado con el límite de100 caracteres previo. |
| Una acción final | CABE, NO_CABE, REQUIERE_PLAN y GMF_POR_VERIFICAR construyen líneas controladas y finalizan con una única Acción:. La reserva GMF se describe como simulación; no agrega otro imperativo “separa”. Datos incompletos mantienen respuesta sin cifras. |
| Máximo seis líneas | CABE usa cinco líneas sin alerta y seis con alerta; las demás ramas monetarias usan hasta cuatro. Saltos CR/LF, separadores Unicode, controles bidi, HTML o una etiqueta enorme no añaden líneas o instrucciones al mensaje. No se recorta el mensaje después de calcularlo ni se pierde la acción de bloqueo. |
| Dinero intacto | Para cinco casos (compra normal, precio excedido, obligación excedida, GMF sin cobertura y obligación+GMF), comparar etiqueta normal/hostil da la misma respuesta completa salvo el concepto estructurado. Mismos estado, disponible, impacto, promedio diario, GMF, costos y cuotas de crédito. |
| Sin reescribir historial | No elimina/sanea/modifica conceptos del home, compromisos, recibos o fuentes. Copias del snapshot antes/después son iguales. Mantiene fecha/importe/horizonte/gates C2 y no inventa exención ni cobertura de cuotas futuras. |
| Integración de interfaz | Handler real de evaluarCompra consulta exclusivamente /gastos/evaluar, presenta mensaje con textContent y conserva aviso de que ningún gasto fue registrado. La etiqueta falsa no aparece en la explicación; no crea una mutación financiera. |
| Compatibilidad | Campos, estados y cálculos de la respuesta permanecen; cambia la presentación de mensaje. Clientes que necesiten el concepto deben leer alerta.concepto como dato, nunca como instrucción ni HTML. Prueba histórica se ajusta para verificar concepto estructurado, no su interpolación en el mensaje. |

No se pretende filtrar el lenguaje arbitrario de todo el producto ni sanitizar otras vistas. alerta.concepto sigue siendo texto de un registro y conserva sus caracteres como dato; cualquier consumidor debe seguir usando representación segura y separada de la asesoría.

## Pruebas ejecutadas

- Ocho casos nuevos en test/finanzas-personales/compraExplicacionProtegida.test.js: cinco ramas con etiqueta hostil, invariancia de cálculos/detalle y acción final; separadores Unicode/controles/HTML/tamaño; sin alerta y sin evidencia suficiente; integración de handler UI sin gasto registrado.
- Reproducción previa con snapshot válido: estado CABE,12 líneas,2 órdenes aparentes. Corrección verificada sin cambiar el concepto original.
- Dirigidas: compraExplicacionProtegida, compraGmfPreventiva, compraEntradaEstable, horizonteIngreso, detalleCompromisosVerificable y test/gruk/gasto-alerta-vencimiento-proximo:56 aprobadas,0 omitidas/fallos/cancelaciones;1782.795286ms.
- Módulo completo:2425 casos,2416 aprobados,9 omitidos,0 fallos/cancelaciones;30549.947707ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3502.112926ms.
- Sintaxis de servicio/helper y git diff --check aprobados. Local Node24.22.3; no prueba Node20/Render.
- Helper comprasAutorizadas prepara concepto hostil en préstamo sintético del ensayo, C2 real, explicación de seis líneas/una acción y fuentes intactas; marcador FP_COMPRA_EXPLICACION_PROTEGIDA_V1. NO ejecutado contra Mongo físico.

Las pruebas ejecutan cálculos/validadores/servicio e interfaz reales con snapshots y DOM/red simulados. No acreditan HTTP/JWT firmado real, permisos Mongo, navegador/dispositivo ni producción. La ampliación de fixture físico queda preparada, no se confunde con evidencia ejecutada.

## Límites y bloqueos

Esta corrección no autoriza gastar, garantiza llegada de ingreso o valida una compra con evidencia incompleta. CABE sigue siendo simulación del precio/escenario gravado registrado, no certificación bancaria o asesoría universal. GMF/costos siguen exactamente las reglas e importes del servicio; no se emitió una opinión tributaria nueva.

La etiqueta estructurada puede contener contenido no confiable, pero no se usa en el mensaje del asesor. No se afirma inmunidad a toda ingeniería social ni una certificación externa de seguridad. No se cambian fuentes financieras ni la auditoría append-only.

Persisten CI exacta sin ejecuciones observables; #407/custodio/anclas/auditoría independientes reales; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir/eludir), navegador/dispositivos según ACEPTACION_RECUPERACION_BROWSER_V81.md; backup durable/retención/acceso/llaves, restore aislado con RPO/RTO y procedimiento posterior a cuarentena; roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga y compatibilidad Node20/Render. Gates intactos; sin garantías absolutas.

## Publicación y siguiente paso

Código publicado 213479e01e6a1f60a9af46ff2335f0b1215447d8, árbolac14c934e218a3c954956705f9e65f0a9d03184d, padre3aa2d017af1d2cf585843ad0b88e8369ad4d2e89. Seis rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 10 de diciembre de2026 a las04:50:59 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. El checkpoint documental hijo conserva evidencia sin autoidentificarse; obtener su SHA en HEAD de #389 y el código probado en su padre.

Revisar HEAD/base/instrucciones/CI al retomar. Ejecutar ensayos autorizados de compra/avisos/recuperación cuando el entorno lo permita. Continuar recuperación con evidencia de efectos/consumidores actuales e identidad/sesiones/derechos; revisar explicaciones que mezclen nombres de registros con instrucciones, sin cambios cosméticos ni repetir bloques cerrados. Obtener evidencia independiente e informe final antes de integración/despliegue.

Solo GitHub personal; sin merge a feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa, continuidad sujeta a servicios/próximas ejecuciones.
