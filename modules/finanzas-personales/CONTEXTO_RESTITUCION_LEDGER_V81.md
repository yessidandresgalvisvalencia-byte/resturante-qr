# Contexto mínimo de restitución V81 — r246

11 de diciembre de 2026, Colombia. Un bloque de auditoría contextual integrado con escritor, cadena, lectores, recibos y respaldo. UI sigue pendiente; sin despliegue.

## Entrada, prioridad y alcance

HEAD3869e37da8fc83146b7543c7de3f5b0f826c37d0/árbol2917a0a516eea133dd3d7eb096daa2993c551566 igual al índice; PR #389 abierto/no fusionado, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e. CI48716886050 success. #407 abierto, cuerpo/cuatro comentarios releídos sin evidencia independiente nueva. README raíz/módulo, matriz y checkpoint r245 revisados; sin AGENTS.md local.

Antes de conectar la pantalla se prioriza el pendiente de contexto de auditoría de r244/r245. La restitución registraba dueño/instante/motivo/hash, pero no conexión/dispositivo. Se reutiliza el contrato mínimo de auditoría del módulo con dominio exclusivo FP_RESTITUCION_V81_CTX_MIN_V1. No se añaden colecciones ni se reescriben eventos, índices o permisos.

## Comportamiento y compatibilidad

El handler captura primitivas observadas de socket remoto y User-Agent antes de su primer await; la captura efectiva se difiere hasta confirmar que no es un replay. Ignora X-Forwarded-For y otros datos de cliente para determinar el peer. El peer puede ser un proxy: no se presenta como IP verificada del usuario.

Para una nueva restitución HTTP exige PERSONAL_AUDIT_CONTEXT_KEY y PERSONAL_AUDIT_CONTEXT_KEY_ID válidos; clave de32 bytes base64, separada de claves de autenticación/datos según validador existente. Si falta/es inválida o socket no verificable,503 sin avanzar cabeza ni insertar evento. No configura secretos en producción. El contrato operativo y separación real de credenciales siguen pendientes de verificación.

Conserva token HMAC-SHA256 del peer por dominio/propietario/día Bogotá/claveId; no conserva IP en claro ni User-Agent crudo. Dispositivo/navegador son solo categorías declaradas y verificado:false. Incluye origen HTTP_SOCKET o INTERNO_SIN_RED, dueño, captura ISO/día y rastro UUID. Llamadas internas sin contexto HTTP registran ausencia de red/dispositivo, sin inventarla ni exigir clave para un contexto que no observa red.

El contexto se copia antes de crear evento y se guarda inmutable dentro del mismo INSERT de RESTAURACION y transacción CAS/majority. Backend rechaza auditoriaContexto/auditoriaCompromiso aportados en datos de solicitud. La clave/rastro/captura se resuelven una sola vez por invocación, incluso con reintentos de transacción; el replay usa el contexto original persistido y nunca recaptura. Después de confirmar, replay y GET funcionan sin clave activa o con rotación, manteniendo hash/contexto original; no reescriben historial.

Cadena: solo RESTAURACION con contexto agrega dominio FP_RESTAURACION_V81_CTX_V1 y compromiso SHA256 canónico de la evidencia. Contexto y compromiso público simultáneos se rechazan; otros tipos no admiten estos campos. Vector antiguo de restitución sin contexto df996dd849f45e2ff3da3c7ed7a480502c52128cf542c408b6c1a0544cb53304 conserva su hash, obtenido del módulo r245 antes de editar. Tuplas anteriores sin contexto quedan intactas.

Adaptador de documentos valida propietario/política/forma y exige evidencia real cuando se persistió contexto: no permite sustituirla con solo compromiso público. Lectores/copia/verificador encadenan ese compromiso; cambiar o eliminar contexto rompe hash. El recibo expone únicamente compromiso y resumen mínimo (origen, captura, categorías no verificadas, ipExpuesta:false), sin token de red, rastro ni contexto completo. Su lista explícita conserva los demás campos y modificaCaja:false/certificaEstadoActual:false.

Lectores anteriores a r246 desconocen el compromiso nuevo: verificar compatibilidad antes de habilitar nuevas escrituras, incluso si ya conocen RESTAURACION. No borrar contexto/eventos ni recalcular hashes para regresar a un binario anterior. Los eventos legados sin contexto se siguen verificando sin simular que disponen de él.

## Criterios y pruebas

| Caso | Aceptación |
| --- | --- |
| Minimización | Socket IPv4/mapeado, XFF ignorado, HMAC propietario/día/dominio, categorías sin UA/IP crudos; dispositivo no verificado. |
| Configuración | Clave ausente/reutilizada/socket inválido503; HTTP físico conserva foto completa antes del POST rechazado. |
| Integridad | Contexto ligado al hash; cambio de categoría/propietario o sustitución por compromiso público en BSON se rechaza. No permite contexto en otros tipos. |
| Compatibilidad | Vector r245 conservado; modelo opcional sin default sobre originales antiguos. |
| Idempotencia | Dos POST concurrentes: un evento/contexto; replay sin clave y tras rotación devuelve exactamente recibo original. GET también. |
| Captura | Primitivas de socket/UA fijadas antes de await; mutación tardía de req no cambia evidencia observada. |
| Persistencia/copia | Contextos interno y HTTP en muestra existente; BSON/cadena/cabeza y C2 preservados en archivo/copia, sin caja ni documentos financieros adicionales. |

Nueve pruebas nuevas/46 dirigidas aprobadas. Local módulo2501 aprobadas/9 omitidas/0 fallos (29319ms), ci:personal349/4/0 (3371ms). Fuente35dc6fa143b39fec5aff7570ed2186a260c591e3/árboldd70f18aed39b821e95097edbc118e6c6bf853db: CI48723940104 y48723940180 success12/12. Módulo en CI2501/9/0, núcleo85 y contratos61. Mongo autorizado111/111, navegador/backend33/33 (94068ms/120000ms), aislado5/5; sin fallos/omisiones en estas integraciones. Log FP_RESTITUCION_HTTP_V81 confirma contexto ligado al hash, ausencia de IP/UA crudos y replay sin clave/tras rotación preservado. No se equiparan nueve omisiones locales con integración ejecutada.

## Evidencia física y checkpoint

[evidencias/CONTEXTO_RESTITUCION_LEDGER_R246.json](evidencias/CONTEXTO_RESTITUCION_LEDGER_R246.json) registra fuente/árbol/CI/jobs/pruebas/métricas/límites. Copia68 colecciones/189 documentos/18 propietarios,11 cuentas total41566 minor y15 compensaciones previas; muestra V81 de restitución9 eventos/dos cabezas8/1/C2 saldo95 y99 centavos sin caja. Contextos interno/HTTP y compromisos en BSON/cadenas originales y copia; no se agregaron documentos financieros. Captura111ms/restauración1029ms/edad1124ms/245138 bytes. CustodiaIndependiente=false/rpoProduccion=false: no prueba copia independiente ni recuperación productiva. Navegador94068ms/48 identidades consumidas, sin atribuir causalidad/estabilidad/escala. Producción0 vulnerabilidades según CI, dos moderadas dev pendientes. Gate --enforce exit1 conserva faltantes de permisos/anclas/cobertura reales.

GastoInteligentePersonal.service.js revisado: captura de primitivas/validación de Home y horizonte futuro de ingreso siguen presentes; no se repite trabajo previo ni se alteran recomendaciones. El checkpoint documental desciende de la fuente verificada; su SHA se obtiene del historial Git y CI propia se verifica en #389, sin autorreferencia.

## Límites y siguiente paso

Contexto mínimo no identifica físicamente al dispositivo, no prueba IP final ni evita por sí mismo reescritura administrativa. La evidencia contextual pseudonimizada se conserva con el original; política real de acceso/retención/custodia y recuperación de claves debe verificarse antes de producción. Cadena/compromisos locales no sustituyen anclas ni custodio independiente. No hay certificación externa ni garantía de pérdida imposible.

Falta UI de selección/confirmación/intención exacta persistida/GET de recuperación/control de sesión y aceptación visual/dispositivos. Auditoría contextual de otras escrituras V81 INGRESO/GASTO/CORRECCION/ANULACION no queda completada por este bloque de restitución: revisar cobertura antes de liberar. Carga/gran historial/O(n), migración completa y compatibilidad/operación productiva siguen pendientes. Dos moderadas de desarrollo siguen abiertas. #407, copias independientes/retención/accesos/llaves/RPO-RTO reales, roles/índices productivos y auditoría independiente permanecen bloqueantes.

Siguiente: confirmar CI propia del checkpoint; completar UI de selección propia/confirmación/solicitud persistida/GET de incertidumbre, revisar cobertura contextual del resto de V81 y pruebas de dispositivos/compatibilidad. Luego ciclos de cuentas/recibos/migración/carga/matriz. --enforce conserva exit1. Sin merge/Render/main/Empresarial/Blushéa, datos reales ni costos. Tarea activa.
