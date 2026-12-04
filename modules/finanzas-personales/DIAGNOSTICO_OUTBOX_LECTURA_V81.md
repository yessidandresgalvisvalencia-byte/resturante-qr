# Diagnóstico Outbox de solo lectura — r211

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional: obtener una observación acotada de avisos no PUBLICADO en snapshot, incluyendo aplazados y metadatos legacy ambiguos, con salida agregada sin usuarios, IDs ni contenido financiero. No repara, reprograma, publica o borra.

## Estado real, instrucciones y plan

HEAD #389 `e0103985fcd07973ce3b928b6b9534769a4372fc`, árbol `4231033ca50c2d20946d6074f75f2155886ecacc`, remoto e índice local iguales. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado/mergeable:false. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin nueva evidencia independiente. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; causa no demostrada.

Revisados README raíz/módulo, matriz/r210, publicador/reintentos, herramienta de respaldo y verificador de privilegios read-only, fixtures de autorización. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/evaluación estricta de gastoInteligentePersonal constan resueltas en antecedentes. Plan: distinguir elegibles/aplazados/en curso/revisión y edad válida; exigir lectura verificada y cota completa; integrar CLI sin conexión automática desde servidor; probar éxito/fallos y preparar ensayo Mongo autorizado.

Hallazgo: el informe de lote r209 observa solo los candidatos elegibles; no muestra ERROR en espera ni registros con metadatos que impiden reclamar. SIN_CANDIDATOS podía coexistir con pendientes que requieren revisión. Se necesita una observación independiente del filtro de elegibilidad, sin convertir diagnóstico en reparación.

## Criterios y resultados

| Criterio | Implementación y evidencia |
| --- | --- |
| Acceso de lectura verificado | diagnosticar consulta connectionStatus/showPrivileges y reutiliza validarLectura del respaldo: identidad/roles verificables, acciones permitidas de lectura solo en la base y find/listIndexes/listCollections requeridos. Rechaza escritura/escalada/otra base antes de abrir sesión. No certifica independencia de custodios ni del titular de credenciales. |
| Snapshot acotado | MongoClient nativo, readConcern snapshot/primary; consulta estado distinto de PUBLICADO, proyecta solo estado/fechas/versión de reintento, orden _id, límite5001 y maxTimeMS5000. Fila5001 rechaza todo el informe; no muestra totales parciales como globales. No solicita payload, identidad ni importe. |
| Clasificación operativa | Cuenta elegibles (PENDIENTE, ERROR legacy sin ambos metadatos, ERROR V1 vencido, PUBLICANDO vencido), aplazados, enCurso y revisionRequerida. Error parcial/versión desconocida/fecha inválida/estado desconocido o lease en futuro requiere revisión sin actualizarse. Fronteras exactas de fecha/lease probadas. |
| Antigüedad sin inventar | Corte Date copiado antes de await; antiguedadMaximaMs solo de createdAt válido/no futuro y diferencia entera segura. Fechas inválidas/futuras se cuentan aparte; sin edades válidas devuelve null, no cero ficticio. Fecha futura de claim se trata con prudencia por posible desfase de reloj. |
| Resultado mínimo | FP_DIAGNOSTICO_OUTBOX_V1, contadores agregados y flags soloLectura:true, certificaEntrega:false/certificaSaludGlobal:false. Partición totalObservado=elegibles+aplazados+enCurso+revisionRequerida. No retorna base, credencial, usuario, ID, mensaje o payload. |
| Fallos seguros | No hay informe ante permiso/sesión/lectura/commit/cierre fallidos, exceso de capacidad o respuesta malformada. Error DIAGNOSTICO_OUTBOX_NO_VERIFICABLE genérico. Callback transaccional repetido reinicia contadores, sin acumular dos veces. |
| CLI integrada | tools/diagnosticarOutboxPersonal.js exige --solo-lectura, PERSONAL_OUTBOX_READ_DB/URI separados de URI de app/provisión. Destino explícito, SRV o loopback127.0.0.1:27018 y sin opciones TLS inseguras; no acepta argumentos de escritura. Conecta con plazo5s, verifica permisos mediante servicio, cierra y solo entonces entrega JSON. Cierre incierto rechaza el resultado. |
| Conservación | No endpoint, job nuevo, DDL, migración, índice, rol, formato de respaldo, escritura o cambio financiero. CLI no se ejecuta desde server ni se incorpora al lote periódico: no añade carga automática a producción. |

## Operación preparada

Con credencial efectivamente de solo lectura, DB explícita y acceso autorizado, ejecutar `node modules/finanzas-personales/tools/diagnosticarOutboxPersonal.js --solo-lectura`. Configurar PERSONAL_OUTBOX_READ_URI y PERSONAL_OUTBOX_READ_DB mediante el entorno protegido del operador, sin URI/contraseña en argumentos, documentación o logs. La herramienta no carga .env ni toma PERSONAL_MONGO_URI como fallback; tampoco imprime configuración.

La salida JSON describe únicamente los documentos cuyo campo estado no es PUBLICADO en la instantánea leída. Un cero no es evidencia de entrega, integridad financiera, recepción humana ni ausencia de manipulación administrativa. PUBLICADO histórico sin acuse queda fuera por alcance explícito. El usuario de lectura puede ver datos por permisos de DB; proyección/salida mínima no sustituyen una política de acceso independiente ni cifrado de campos.

## Pruebas y evidencia

- node --test test/finanzas-personales/diagnosticoOutboxPersonal.test.js:9 aprobadas,0 omisiones/fallos/cancelaciones;421.222768ms.
- Suite módulo: 2293 casos,2284 aprobados,9 omitidos,0 fallos/cancelaciones;23174.142502ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2961.333175ms.
- node --check del servicio/CLI/fixture de integración y git diff --check aprobados; alcance y árbol local/remoto se comparan al publicar.

Nueve pruebas nuevas: clasificación/privacidad/conservación; fecha copiada/edades inválidas/vacío; programación/lease ambiguos; cota5000/5001 y callback repetido; privilegios inseguros antes de snapshot; errores de permiso/sesión/lectura/commit/cierre; configuración/transportes separados; CLI real sin configuración (no conecta/no filtra/no resultado cero); CLI con cliente simulado integra servicio real y cierra en éxito/fallo/cierre incierto. Mongo/transacciones son simulados; no se presenta como validación física.

Fixture autenticado existente prepara subprueba con lector real, rechazo de escritor y comparación de Outbox antes/después; marcador FP_DIAGNOSTICO_OUTBOX_LECTOR_V1 preparado, NO ejecutado físicamente aquí. Usa rol lector ya existente del ensayo aislado y no añade permisos/credenciales/limpieza propia. Mongo local sigue bloqueado según evidencia r172; no se repitió ni eludió ese fallo.

## Límites y bloqueos

Observación del snapshot, no monitor continuo, métrica durable ni auditoría append-only. No recopila tendencias, destinatarios, SLO ni alertas entregadas a operador. La comprobación de roles ocurre antes del snapshot; cambios administrativos concurrentes de privilegios no quedan prevenidos. La consulta se acota en filas/tiempo de servidor, no en bytes totales ni tiempo total de red. Más de5000 no entrega diagnóstico parcial; falta estrategia por particiones/paginación consistente y ensayos de carga/plan físico. No se crean índices para forzar rendimiento.

La edad de createdAt es del aviso operativo, no fecha del gasto/ingreso ni tiempo de mora. No acredita exactitud de reloj o conservación histórica. Clasificación de metadatos no verifica payload, propiedad del lease, firma/clave/chain, acuse histórico ni consistencia financiera; no decide automáticamente reintentar o liberar cuarentena. El informe puede diferir del lote posterior por cambios legítimos concurrentes. No promete cola saludable, recuperación garantizada, exactamente una vez ni capacidad de un millón de usuarios.

No se conectó producción/Mongo real/Render ni se inspeccionaron secretos reales. Persisten CI exacta sin ejecuciones; Mongo autorizado bloqueado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json:Operation not permitted), #407/custodio/anclas/auditoría independientes, backup durable/retención/acceso/llaves/restauración aislada-RPO/RTO reales, roles/índices físicos, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Gates intactos, sin certificación externa.

## Publicación y CI del SHA

Código publicado `a6daa1415169c28bf1882dd817260f6dd3f974ea`, árbol `e5ba4b0d85e9fe5d7d6514c155027bc0f0241254`, padre `e0103985fcd07973ce3b928b6b9534769a4372fc`. Seis rutas personales, árbol remoto igual a git write-tree local, diff/sintaxis aprobados. Actualización con expected_sha y force:false, base intacta.

Actions REST del SHA de código sin filtro de evento, 4 de diciembre de 2026 a las 18:51:39 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable para el SHA publicado; causa no demostrada. Este checkpoint documental hijo conserva plan/evidencia/siguiente paso; su SHA se obtiene del HEAD de #389, sin insertar su propio hash. Consultar CI exacta al retomar. Publicado en GitHub; sin integración a feature ni despliegue Render.

## Siguiente paso recuperable

Ejecutar diagnóstico y ensayos Mongo con credencial/entorno autorizados, revisar metadatos ambiguos y capacidad/plan físico sin reparar automáticamente. Completar cierre explícito de solicitudes de ciclo no aplicadas y procedimiento operativo posterior a cuarentena, pruebas de interfaz/dispositivos y coherencia de avisos obsoletos. CI exacta y evidencia real #407 siguen siendo requisitos previos a aceptación/integración/despliegue.

Solo GitHub personal; sin merge feature, main/Empresarial/Blushéa, Render, datos reales o costos nuevos. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
