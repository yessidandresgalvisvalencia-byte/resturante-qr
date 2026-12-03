# Referencias de revisión contra una sola cadena completa — V81, r178

## Corte y alcance

3 de diciembre de 2026, Colombia. Padre remoto `63a3352254d18f73a1df4eb8a126f2e1b4bec9d5`; árbol `9f011e862fb1bd835cfa2bd60a8e05ede04b3ef3`. PR #389 abierto/no fusionado, integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios, no PR. Instrucciones, matriz y checkpoint r177 revisados; no AGENTS.md encontrado en checkout/ancestros. Fetch confirma padre y merge-tree contra base no presenta conflictos. El SHA publicado se registra en checkpoint descendiente.

Un bloque funcional: verificar referencias compensatorias conservadas en recibos de revisión dentro de la misma lectura completa de cadena/cursor/fuentes que ya exige su integridad actual. Elimina la consulta Mongoose adicional por subconjunto de hashes; no reemplaza la verificación de cadena por un subconjunto. Corrige además el cierre de cursor raw compartido cuando falla la configuración tras obtenerlo. Solo Finanzas Personales, sin escrituras o cambios de esquema/hash/estado financiero.

## Criterios de aceptación

- Capturar referencias históricas antes del primer await, máximo5000, IDs/hashes/secuencias válidos, movimientos/hashes únicos; entrada inválida sin consultas. Permitir lista vacía sin omitir la verificación de cadena cuando el recibo tiene fuentes.
- En snapshot activo comprobar fuentes propias, cadena COMPLETA, documentos, hash, estados derivados y cursor mediante el camino existente de consultaCompensada. Usar un único cursor raw completo para esta verificación, con índice usuario/secuencia, batch1,10000+1/16MiB/maxTimeMS5000. No consultar un subconjunto materializado adicional.
- Comparar cada referencia con movimiento, hash, secuencia, CORRECCION, cambios.tipo INGRESO y deltaCajaMinor cero. El recibo conserva resultado histórico aunque después exista reclasificación legítima; no afirmar que su clasificación histórica sea el estado actual.
- Cadena corrupta/incompleta/cursor incoherente o fuente ajena invalidan confirmación aunque la referencia aislada sea válida. Exceso o error/cierre/configuración fallidos no confirman prefijos. Cerrar cursor obtenido aun si sort/hint/configuración falla, redactar error externo y finalizar sesión propia sin escribir.
- Integrar recibos/fixtures, comprobar casos normales/fallos y preparar evidencia Mongo real sin atribuir ejecución. Documentar límites/omisiones y publicar con lease/árbol exacto; CI remota y aceptación global siguen exigidas.

## Implementación

`consultaCompensadaPersonal.service.js` conserva consultarPeriodo/consultarCaja y sus respuestas. La lectura privada compartida primero proyecta/valida toda la cadena, cursor y fuentes. La nueva entrada de servidor verificarReferenciasTrabajo captura tuplas mínimas, contrasta referencias con esa misma cadena y devuelve undefined: no expone originales, eventos ni campos privados. Admite sesión externa activa o su propio snapshot primario con finalización. No añade endpoint HTTP ni deja pasar validadores desde HTTP.

`reciboRevisionTrabajoPersonal.service.js` usa esa entrada después de verificar hashes completos de fuentes con el lector r177. Conserva409 de referencias no verificables y traducción de INTEGRIDAD_LEDGER; no cambia salida/hashes del recibo. La fixture r177 intercepta la nueva entrada, manteniendo sus invariantes.

`bytesCompensacionPersonal.service.js` guarda cursor al obtenerlo y configura después; finally puede cerrarlo ante excepción del builder. Afecta al mismo lector compartido por registrador/relectura posterior al INSERT, caja/períodos y anclas. Conserva límites, medida raw, firma/hash, errores propios/externos, rechazo de prefijos y cierre que invalida éxito. No altera gates, contratos de custodia ni formatos históricos.

## Resultados locales

Doce pruebas nuevas en `test/finanzas-personales/referenciasTrabajoCadenaRaw.test.js`: referencia histórica tras cambio legítimo, snapshot propio, referencias vacías con verificación completa, entrada/capacidad/sesión inválidas sin I/O, captura antes de await, hash/movimiento/secuencia ajenos/dirección inversa, corrección monetaria sin reclasificación, corrupción posterior/fila faltante/cursor incoherente, exceso10001/bytes sin prefijos, configuración/cierre fallidos con finalización, fuente ajena y recibo integrado con huella/ref/cadena sin consulta parcial ni escrituras. Fixtures prohíben Evento.find para subconjuntos y escrituras; conservan originales/recibo intactos. Son simulaciones, no acreditan Mongo ni rollback real.

Grupo dirigido de tres archivos (referencias, huellas y lector BSON):36/36 aprobadas,0 fallos/omisiones/cancelaciones,1306.974039ms. Suite `node --test test/finanzas-personales/*.test.js`:1910 casos,1901 aprobados,9 omitidos,0 fallos/cancelaciones,25278.962192ms. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,3696.357758ms. Sintaxis de servicios/helper y git diff --check correctos. Omisiones no son aprobaciones; tiempos locales no garantizan escala/latencia.

Helper Mongo `test/finanzas-personales/helpers/reciboRevisionTrabajoAutorizado.js`, marcador `FP_REVISION_REFERENCIAS_CADENA_RAW`: GET del fixture exige exactamente una lectura raw de eventos, prohíbe subconjunto con hashes, conserva hash del recibo y verifica fotografía financiera sin cambios. Otro GET fuerza error externo422 durante configuración de cursor real, exige503 redactado y cierre del cursor obtenido. Restaura métodos en finally y conserva casos previos de fuente raw/rollback/concurrencia/replay/aislamiento/adulteración sintética. **Preparado, no ejecutado en Mongo aquí**; no operaciones contra datos reales ni prueba independiente.

## Compatibilidad y límites

No hay índice/migración/formato hash nuevos. La consulta completa con límites10000/16MiB y fuentes5000 ya existía después del subconjunto; ahora también sirve de evidencia para sus referencias. Sigue comprobando todo el historial actual aun cuando solo una referencia pertenezca al recibo. Esto no prueba ancla/custodio independiente: un atacante capaz de reescribir cadena y cursor coherentemente exige evidencia externa real según #407. La salida del recibo sigue certificaEstadoActual:false/afectaCaja:false.

La búsqueda del propio recibo/selección y el historial de recibos todavía materializan Mongoose; quedan pendientes de presupuesto raw y de compatibilidad/admisión. Fuentes de consultaCompensada siguen materializándose hasta5001 con select:false y auditoría explícita; no se reemplazan por documento nativo sin proyección privada. El lector r177 de fuentes hash no expone sus documentos privados. No se afirma que toda consulta del módulo esté acotada por bytes globales.

Raw BSON mide documento recibido, no disco/índices/transporte comprimido. batch1 recibe el documento excesivo antes de rechazarlo; se retiene la cadena admitida para verificarla y se construye proyección de fuentes. BSON/JSON/hash pueden expandir memoria/CPU. maxTimeMS no es deadline global de CPU/red ni cancelación HTTP; no memoria constante. Históricos fuera de capacidad se conservan y requieren inventario/ampliación auditada, no podas o prefijos confirmados. Coordinar todos los escritores y admisión antes de producción. No son reservas de dinero ni garantía de recuperación.

## Bloqueos y plan recuperable

Actions REST exacto del padre sin filtro de evento devuelve total_count0,workflow_runs[]. Causa no acreditada; no hay dispatch nuevo disponible ni run exacto fallido para reintentar. No cambiar base/estado/gates para simular CI. Exigir tres workflows/13jobs, Mongo110/Chromium33 sin omisiones/fallos/cancelaciones y marcadores recientes del SHA publicado.

Mongo sigue bloqueado según `evidencias/MONGO_ARRANQUE_LOCAL_R172.json`: arranque auth/loopback exit100/open:Operation not permitted antes de conexión. No se repitió intento idéntico ni se eludieron permisos. Requiere entorno autorizado o diagnóstico del operador; no acredita índices/roles/backup/restore ni compatibilidad Node20/Render. Node24.22.3/Mongoose9.11.4/driver7.7.0 locales no son certificación operativa.

1. Retomar instrucciones/informe/matriz y HEAD/base/389/407/CI exacta; lease sin ejecución concurrente. Ejecutar helpers Mongo r170–178 autorizados; comprobar una lectura completa, cierres, hashes/recibos históricos, rollback/índices/roles/compatibilidad reales.
2. Acotar lectura del propio recibo y su historial con presupuesto completo y admisión de nuevos recibos, sin exponer selección/auditoría privadas; inventariar históricos, fuentes restantes y presupuesto total. Conservar originales ante exceso, sin limpieza automática.
3. Completar reservas/aportes/liberaciones financieras de metas coordinadas con todos los escritores de caja, consentimiento/importes exactos, eventos append-only/recibos/idempotencia/transacción; no inferir fondos del acumulado declarado ni duplicar Disponible Hoy.
4. Resolver #407/custodio/anclas/auditoría independientes reales, backups independientes/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, UI380/1280/Safari/dispositivos, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente, tarea activa con trabajo independiente. Sin merge a feature/main, Render parcial, Empresarial/Blushéa, datos reales, borrados/restauraciones destructivas ni costos nuevos. Sin certificaciones/superioridad absoluta/garantías inventadas. Publicado en GitHub no equivale a desplegado/verificado en producción.

## Publicación y checkpoint r178

Código `50f6cd9357369c6b8a9fdef96cfd4ac595ee6dcf`; padre `63a3352254d18f73a1df4eb8a126f2e1b4bec9d5`; árbol `e0fe6df55020369fbf771d00425098fd1f10076a`, idéntico al índice local probado. Ocho archivos personales explícitos; fast-forward con lease en integración. PR389 abierto/base652126a sin merge.

Consulta del3 de diciembre de2026 a14:54:05UTC /09:54:05Bogotá: Actions REST del SHA de código exacto sin filtro de evento devuelve total_count0,workflow_runs[]. CI remota pendiente, no verde acreditada. Checkpoint documental descendiente conserva criterios/resultados/límites/plan; su SHA se obtiene de HEAD remoto/mensaje de commit y exige CI propia. Mongo/#407/custodia/operación pendientes, sin Render. Siguiente: lectura del propio recibo/historial con admisión y privacidad, inventario/presupuesto global de fuentes; reservas financieras de metas coordinadas con caja pendientes.
