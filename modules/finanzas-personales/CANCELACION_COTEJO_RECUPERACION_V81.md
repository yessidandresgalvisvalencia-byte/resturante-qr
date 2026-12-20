# Cancelación del cotejo de recuperación — r330

20 de diciembre de2026, Colombia. Sólo Finanzas Personales. Entrada/HEAD real `4f7f0631f6cdbafc038d47a8edcdcf5336d20c49`, árbol `b9251a9c1c454a80777026bd1057ca3c2a9989a5`; CI50691651185 aprobado. PR389 abierto/sin merge, rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios sin evidencia independiente nueva. Instrucciones proporcionadas, README/continuidad/pendientes/CI revisados; sin AGENTS.md físico encontrado. gastoInteligentePersonal.service.js mantiene fechas futuras/importe de ingreso, conciliación y obligaciones estrictos; no repetir ese trabajo.

## Problema y bloque

El ensayo de recuperación r326 compartía señal/límite con el restaurador, pero llamaba al informe posterior sin ese control. El padre sólo comprobaba cancelación al regresar; el cotejo podía continuar consultando las68colecciones, inspeccionar el índice y repetir verificación aun después de cancelar. El padre no debía confirmar una operación cancelada, pero faltaba detener nuevas lecturas dentro de esas etapas.

Un bloque completo: propagar el mismo AbortSignal nativo y límite monotónico desde ensayarRecuperacionArchivada a informarConservacionEnsayoArchivado/cotejo, ambas verificaciones de la copia y preflight del índice. No se renueva presupuesto al entrar en una etapa. Las APIs de lectura aceptan opcionalmente signal/presupuestoMs/limiteMonotonicoMs; sin esas opciones mantienen el flujo previo. El CLI ensayar-recuperacion ya suministra señal y presupuesto; ahora también gobiernan el cotejo posterior, sin nuevos argumentos ni descriptores.

Se reutiliza controlEnsayoRecuperacionPersonal: presupuesto entero1..60000ms,60s por defecto al activar control, límite absoluto compatible y AbortSignal nativo. Los puntos de comprobación cubren conexión/permisos, catálogo/guard, inventarios de índices, filas BSON, callbacks de snapshot/reintentos, cotejos finales, lectura final del archivo y cierres. La reverificación rechaza inicialmente señal abortada/control inválido/vencido antes de abrir MongoDB.

## Criterios de aceptación

- Los lectores de índices en pares comprueban antes del lote, antes de abrir cada lector y después de resolver ambos. Cancelar no abandona la promesa ni cierra el cliente mientras un lector siga en curso; no abre otro lote. El lector individual cierra su cursor al fallar una comprobación por fila.
- Las lecturas de documentos del snapshot permanecen secuenciales, con el mismo BSON/orden/cotas/readConcern. No se paralelizan operaciones de una sesión. Guard, UUID/catálogo, índices antes/después, permisos y archivo auténtico se siguen comprobando si la operación llega a completar.
- Cancelar en permisos, catálogo, guard, documentos, índices finales o durante cierre impide resultado exitoso; no entrega informe parcial ni conteos aparentes. Se espera la operación en vuelo y se cierran cursores/sesiones/clientes propios. El preflight no cierra el cliente prestado por su llamador.
- Cada control retira sólo su listener; credenciales/llaves propias se limpian también si se cancela o falla el cierre. Fuente/archivo/copia completa o parcial se conservan; no se reintenta restauración, repara, borra ni sobrescribe para resolver un cotejo cancelado. Una nueva lectura explícita puede cotejar la misma copia conservada.
- No Promise.race, timer nuevo, cancelación física del driver, rollback de datos ni salida temprana que abandone operaciones. El presupuesto es cooperativo: una consulta/cierre en vuelo puede rebasarlo; no se afirma timeout duro, RTO ni recuperación garantizada. SIGKILL/caída de host/red física no se simulan en este bloque.
- Misma señal y mismo número de límite en restaurador, verificaciones y preflight; no usar un presupuesto nuevo por cada fase. Cambios de estado se detectan en puntos de comprobación, no se promete interrupción instantánea.

## Validación y evidencia

29 unidades nuevas; dirigida191/191,0fallos/omisiones/cancelaciones (9189.048013ms). Incluye controles inválidos/abortados/vencidos, planificación en pares con dos lecturas bloqueadas, cancelación entre callbacks, conservación de snapshot/recursos, cancelación en cada fase y durante cierres, herencia exacta del límite absoluto, listeners limpios y conservación de copia completa cuando falla el informe. Las suites existentes de índices/reverificación/preflight/cotejo/ensayo conservan sus casos y contratos.

Integración nativa prevista: un subcaso adicional en el fixture aislado existente,14TAP totales, sin nueva base. Sobre la copia completa conservada r327, observador pasivo cancela después de un listIndexes real confirmado. Debe observar máximo2listIndexes del primer lote,0find y0escrituras, cierre del cliente,0listeners de abort restantes, BSON/índices/UUID y archivo/fuente literales; después una lectura explícita sin restaurar debe cotejar la misma copia y conservar requiereRevision. No modifica comandos/resultados del servidor; retira observadores/prototipos propios en finally. Hasta CI del SHA exacto, estas aserciones nativas permanecen pendientes.

[Evidencia versionada](evidencias/CANCELACION_COTEJO_R330.json). ci:personal353 totales/349 aprobadas/4omitidas/0fallos (5184.111008ms); suite amplia en curso al preparar este plan. No presentar omisiones como aprobaciones ni CI antigua como validación nueva. Se publicará con expected_sha/force:false tras verificar HEAD/árbol iguales y se conservarán fallos reales del SHA publicado.

## Límites y siguiente paso

No cambia cifrado, formato de respaldo, cuotas/Retry-After, dependencias, workflow, backend protegido/golden/normalizadores,105casos Mongo/32callbacks backend, concurrencia2,48altas/bcrypt12 ni límites180000/120000/60000ms/job8min. La nueva comprobación cooperativa usa el presupuesto ya establecido del ensayo, sin relajar gates. Sin cambios financieros, UI/dispositivos o nuevas aprobaciones manuales.

Gate --enforce sigueexit1 por permisos efectivos Mongo/anclajes independientes/cobertura de escrituras no acreditados. #407/custodio real y auditoría independiente cuando corresponda, backups independientes/retención/acceso/claves/restauración aislada/RPO-RTO, roles/índices/validadores/migración/compatibilidad/dispositivos/aceptación operativa reales siguen pendientes. Dos moderadas de desarrollo conocidas pendientes; escaneo del SHA nuevo aún por confirmar. No certifica custodia ni estado operativo; flags de producción permanecenfalse.

Sin main, Empresarial/Blushéa, merge a feature, Render, datos reales, borrados/restauraciones destructivas, servicios ni costos nuevos. Siguiente: confirmar CI exacta y el subcaso nativo, conservar fallos/esperas reales, revisar estabilidad sin atribuir diferencias entre runners a una causa no probada y avanzar requisitos externos reales de #407. Este documento/JSON y el historial Git constituyen checkpoint recuperable; no requieren archivos temporales ni historial del chat. Tarea activa.

Validación local final: módulo4563 totales/4554 aprobadas/9omitidas/0fallos-cancelaciones (213924.099737ms); ci:personal349aprobadas/4omitidas (5184.111008ms); dirigida191/191 (9189.048013ms). Sintaxis/diff correctos. Blobs protegidos backend bb3c9bdcd09fb02f2467a2582301ae3d7b838fb4, normalizador2976b7e2a80bcfabec94bcd585d6f4e6227a199a y workflow21a02a70f702a506d812a6986a412c7a5076baec conservados. CI del SHA publicado y14TAP nativos pendientes hasta resultado verificable.
