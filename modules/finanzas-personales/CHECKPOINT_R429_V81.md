# R429 — transferencia conservadora de referencias archivadas
29-dic-2026 Colombia. Padre `6acc046ceab6cdcdbcc78540f833e0947c710e6e`; PR389 abierto integración integration/fp-hormiga-clasificacion-credito-v81 hacia feature/finanzas-personales, base1bc33d8518ef7f3d319f98126cbc87540a47fba4. Revisados PR389/#407, checkpointR428, código/pruebas remotos, árbol completo sin AGENTS.md; instrucciones de proyecto recibidas aplicables. No publicar índice local heredado.

## Evidencia de entrada y bloqueo
R428: V81push52617754229 failure (7/8jobs), PR52617769740 success(8/8). Seguridad52617754235/52617769316 yGate52617769537 success. Job162824143743 backend120000ms,28pass/5cancel; archivos R428 y nativo sí aprobaron. Los tres otros jobs originales/candidatos aprobaron backend33pass, transporte11, Mongo117 y preflight16.
Diagnóstico ya existente comparado en PR: original fallido120s frente original aprobado100,5s, preparación9,513vs8,683s. Retrasos repartidos. Perfil inicial30s no cubre final: pilas PERSONAL2,279vs2,273s; pesos no equivalen CPU ni son aditivos; no atribuir fallo a GC/bcrypt. Causa raíz no demostrada; no nuevo profiler, retry manual ni modificación de presupuestos/golden/auth/casos.

## Bloque seleccionado y contrato
Transferir referencias ya archivadas a otro almacenamiento sin sobrescribir otro historial ni ejecutar HTTP durante recuperación.
- extraerArchivos() exige raíz válida, al menos un archivo y ninguna intención activa. Devuelve FP_CIERRES_ARCHIVADOS_V1 con usuarioId, raíz literal y copias literales ordenadas. Origen intacto.
- planRecuperacionArchivos(paquete) valida estructura exacta, propietario, prefijos/cadena de referencias, recibos y límites (100copias,1MiB por literal,8MiB paquete). Usa lector virtual sin red ni escrituras. Plan contiene cantidad y representación literal completa para vincular confirmación; NO firma ni hash criptográfico.
- recuperarArchivos(paquete,plan,"RECUPERAR_ARCHIVOS_SIN_REENVIAR") copia argumentos antes de esperar Web Locks, revalida propietario/contexto y exige plan literal exacto. Rechaza todo conflicto conocido antes de escribir; cada clave debe estar ausente o ser idéntica. No enumera ni borra otras claves locales.
- Escribe/readback de copias primero y raíz al final. Una interrupción puede dejar copias parciales, sin publicar raíz; reintento reconoce copias idénticas sin reescribirlas. No es transacción atómica de localStorage. Raíz distinta se rechaza, incluso con confirmación. La fuente nunca se elimina.
- Repetición idéntica no escribe. Recuperación no usa api, POST, GET ni modifica servidor. Consultar después requiere recuperarArchivo por GET autorizado; paquete local no acredita autenticidad actual.
- Paquetes con intención activa se rechazan: no reactivar solicitudes antiguas ni generar nuevas claves. No libera capacidad del origen ni expulsa archivos al límite100.

## Pruebas y aceptación
Local30/30pass,0fail/cancel/skip,482.850388ms. Cinco casos nuevos: fidelidad/repetición/sin red/consulta posteriorGET; rechazo de ajeno/alterado/duplicado/activo/campos extra; confirmación y plan; conflicto de raíz; interrupción y reanudación; falta de locks/readback. Se conservan25regresiones.
Sintaxis de navegador/helper y diff --check correctos.
Chromium amplía tres escenarios existentes sin retirar assertions: paquete desde origen archivado, nuevo BrowserContext con almacenamiento aislado, recuperación sin red, literal intacto, GET posterior, origen con intención nueva intacto. Marcador FP_TRANSFERENCIA_ARCHIVOS_CIERRE_R429.
Helper HTTP/JWT/Mongo autorizado existente importa paquete en Map destino, comprueba recuperación sin HTTP y GET real posterior; mantiene comprobación final0escriturasMongo/BSON intacto. Marcador FP_TRANSFERENCIA_ARCHIVOS_HTTP_MONGO_R429.
Integraciones nuevas pendientes de CI del SHA contenedor al publicar; no ejecutadas Chromium/Mongo localmente. Confirmar todos los workflows y marcadores exactos. No heredar aprobación del padre.

## Alcance y límites
Bloque técnico de transferencia del componente, no interfaz completa: controlador aún sin montar en HTML/main. Paquete sólo en memoria, texto plano privado; no se crea archivo descargable ni se envía a terceros. Falta integración con copia cifrada/UI y operación off-device real. No afirmar backup independiente, retención, custodio, recuperación garantizada ni RPO/RTO.
Validación estructural no detecta falsificación coherente por dueño/script malicioso del origen; GET autenticado es autoridad. No cambia fuentes financieras, saldos, ledger, rutas, índices o permisos.
No importar a producción ni sobrescribir datos reales. Ensayos exclusivamente sintéticos, helper conserva base autorizada exacta. Workflow/golden/budgets/bcrypt/concurrencia intactos.

## Checkpoint y siguiente paso
SHA propio identificable por commit/PR y CI. Publicar cinco archivos con padre/árbol remoto, expected_sha y force:false; cotejar textos. Confirmar CI; corregir fallo demostrado, no crear commit sólo documental para reintentar.
Priorizar diagnóstico de tramos tardíos del timeout con datos existentes y montar flujo completo de emisión/panel/captura/turnos/recibos, incluyendo confirmación/selección de copias y limpieza al cambiar cuenta. Esta transferencia no completa ese flujo.
#407 sigue abierto: custodio independiente real, backups durables/retención/acceso, restauración aislada con métricas, roles/índices/migración/seguridad/aislamiento/dispositivos y compatibilidad operativa pendientes. Sin merge feature/main, Empresarial/Blushéa, Render, datos reales, borrados/restauraciones destructivas ni servicios/costos nuevos. Tarea continúa activa.
