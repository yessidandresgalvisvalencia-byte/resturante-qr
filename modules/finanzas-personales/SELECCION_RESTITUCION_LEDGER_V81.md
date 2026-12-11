# Selección privada de anulaciones V81 — r245

10 de diciembre de 2026, Colombia. Un bloque de consulta/selección integrada con C2 y API, previo a la interfaz de restitución; no añade UI ni despliega.

## Entrada y plan

PR #389 abierto/no fusionado, HEAD d7f5362590a93ef1b22c678d98fb1b858ab36952, árbol701682451c2452f48d4afd76cd885f9ac7becb7b igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. CI48713605410 success. #407 abierto; cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. README raíz/módulo, matriz y checkpoint r244 leídos; sin AGENTS.md local.

El POST y recibo r244 no ofrecían selección de anulaciones vigentes para una pantalla. Se implementa esa consulta antes de permitir que el usuario escoja qué restituir. No inferir por concepto/importe ni ofrecer anulación antigua de un ciclo ya restituido. gastoInteligentePersonal.service.js revisado: mantiene validación estricta/horizonte futuro de ingreso y captura de primitivas ya resueltos; no se repite ese trabajo.

## Contrato y criterios

GET /api/finanzas-personales/v81/restituciones/elegibles, sin cuerpo ni query. Mismo JWT personal verificado, entitlement, no-store antes de autenticación y limitador V81 de las otras rutas. En producción exige Redis listo/modo redis, sin fallback local. Identidad exclusiva del JWT; no acepta usuario ni filtros. Comparte cuota con POST y recibos; no consultar en bucle ante429/503.

Lectura de cabeza/eventos en snapshot primario; verifica cantidad, hashes y estado semántico completo antes de proyectar opciones. Refactor interno comparte la reconstrucción C2 con el saldo y reutiliza el lector verificado de recibos; forma/totales de proyectarLedger y recibo r244 conservados. No crea cabeza/eventos ni realiza otra escritura.

Cada opción contiene solo anulacionId/anulacionHash/versión, originalId, tipoRestituido, montoCentavos como texto exacto, fecha/timestamp y motivo de anulación. Tipo e importe son los inmediatamente anteriores a esa anulación, incluidas correcciones/reclasificaciones; no se devuelve el importe original como si fuera el corregido. Orden determinístico por versión descendente. No expone Mongo _id/usuarioId. Los motivos son datos: la futura UI debe representarlos con textContent, nunca HTML ni instrucciones del asesor.

Respuesta con cabeza versión/hash de la instantánea, elegibles, modificaCaja:false, autorizaRestaurar:false. Es observación, no permiso ni garantía de vigencia futura; POST vuelve a verificar anulación/hash/confirmación y estado dentro de su transacción. Después de una restitución, desaparece su anulación; un ciclo posterior ofrece solamente la nueva anulación y su importe corregido. Un movimiento ajeno nunca se devuelve por compartir ID/concepto.

Sin ledger se devuelve SIN_INICIALIZAR, cabeza:null y lista vacía, sin inventar saldo ni crear cabeza. Cabeza inconsistente/hash adulterado/estado imposible409, sin lista. Capacidad de respuesta: máximo200 opciones;201 o referencia de anulación incompatible con IDs HTTP ASCII1–128 produce422 SELECCION_REQUIERE_REVISION, nunca lista parcial/vacía simulada. No migra/regraba identificadores. Completar compatibilidad/capacidad antes de operar esos históricos; ninguna excepción autoriza borrarlos.

| Caso | Aceptación |
| --- | --- |
| Corrección/reclasificación | Original ingreso10, corregido gasto7 y anulado: opción gasto7, fuente10 intacta. |
| Ciclos | Restituir retira anulación1; corregir ingreso5 y anular ciclo vigente ofrece solo anulación2/ingreso5. |
| Exactitud | BigInt900719925474099312345 centavos se conserva como texto exacto; no Number/float. |
| Seguridad | Sin sesión/tokenVersion antigua401, query/cuerpo400; ajeno ve solo lista propia. no-store también en errores. |
| Integración HTTP | Cabeza7 ofrece un gasto5 con ID/hash exactos; dos POST confirman una versión8; GET elegibles queda vacío y selección previa reenviada con nueva clave409. |
| Integridad/no escritura | Rechazar adulteración intermedia/mala cabeza; GET/errores/capacidad conservan foto de eventos/cabezas. Sesión se cierra siempre. |
| Capacidad |200 opciones completas;201 y referencias antiguas incompatibles422, sin recorte ni escritura. |

Siete pruebas nuevas/42 dirigidas con r243/r244/proyección aprobadas. Local módulo2492 aprobadas/9 omitidas/0 fallos (25287ms), ci:personal349/4/0 (2956ms); sintaxis/diff-check verificados. Fuente4fce766cdb4b7e78bf8690c5da9bd85c9e086ab1/árbol4210d1943d86591f88ba19fe476bd6a256bb771a, CI48716160144/48716160162 success12/12. Módulo en CI2492/9/0, núcleo85, contratos61. Mongo autorizado111/111 y navegador/backend33/33 (105632ms/120000ms), aislado5/5; sin omisiones ni fallos en estas integraciones. El log FP_RESTITUCION_HTTP_V81 confirma selector propio5 centavos/cabeza7 que desaparece en8 y selección obsoleta409, con recibos históricos intactos. El ensayo HTTP extiende la misma muestra r244 sin aumentar eventos/propietarios/caja; cuerpo/recibo y copia histórica se mantienen.

## Evidencia y checkpoint

[evidencias/SELECCION_RESTITUCION_LEDGER_R245.json](evidencias/SELECCION_RESTITUCION_LEDGER_R245.json) registra fuente/árbol/CI/jobs/pruebas/métricas/límites. Copia68 colecciones/189 documentos/18 propietarios,11 cuentas total41566 minor y15 compensaciones previas; la muestra de restitución mantiene9 eventos/dos cabezas8/1/C2 saldo95 y99 centavos sin caja. Captura115ms/restauración1443ms/edad1572ms/243486 bytes. CustodiaIndependiente=false/rpoProduccion=false; no acredita copia independiente ni recuperación productiva. Navegador105632ms y48 identidades consumidas; no prueba estabilidad/escala. Gates/casos/timeouts intactos.

Este checkpoint documental desciende de la fuente verificada; su SHA se obtiene del historial Git y CI propia se verifica en #389, sin autorreferencia.

## Límites y continuidad

Este bloque completa el selector de backend/API, no la recuperación accesible en pantalla. Falta UI con selección propia, confirmación explícita del estado/importe, intención exacta persistida antes de enviar, recuperación de incertidumbre con GET y control de sesión/duplicados; aceptación visual/dispositivos y contexto protegido de auditoría IP/dispositivo/origen siguen pendientes.

C2 y lector auditan cadena completa O(n); límite200 es de respuesta, no un benchmark ni una protección de memoria para gran historial. No prueba millón de usuarios, carga productiva ni estabilidad. Snapshot/cabeza/cadena locales no sustituyen anclas/custodia independientes. Configuración Redis y roles/índices productivos, retención/acceso/llaves/copias independientes/RPO-RTO, migración completa/compatibilidad operativa y auditoría externa siguen pendientes. Dos moderadas de desarrollo siguen abiertas; no afirmar certificación externa.

Siguiente: confirmar CI propia del checkpoint; completar UI de selección/confirmación/recuperación y contexto de auditoría protegido, luego dispositivos/ciclos de cuentas/recibos/migración/carga/matriz. --enforce conserva exit1 por evidencia real faltante; #407 permanece abierto. Sin merge a feature, Render, main/Empresarial/Blushéa, datos reales ni costos. Tarea activa.
