# Catálogo coherente de eventos Outbox, bus y realtime — r225

Corte: 10 de diciembre de2026 (Colombia). Un bloque funcional de corrección: los avisos de conciliación de cuenta y registro de decisión que Outbox ya permitía ahora atraviesan el bus y su acuse. No se modifican fuentes financieras ni se reenvían datos reales.

## Estado, instrucciones y recuperación del trabajo

HEAD real #389 verificado nuevamente:5b4b933e8f80fbea09af9b58ed11ea4ff07330ee; árbol267f56e30b20bbe6b17c7e254cfbafd21c63fc0d, igual al índice inicial. PR abierto/no fusionado; integration/fp-hormiga-clasificacion-credito-v81 sobre feature/finanzas-personales, base652126a03f19fbec3c529cad1e84bff11cd3699e. No se presupone vigente649ccda. #407 es issue abierto, no PR; cuerpo/cuatro comentarios leídos sin evidencia nueva independiente. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]; no acredita CI verde, causa sin demostrar.

Se recuperaron cambios locales pendientes de catálogo/pruebas, aún no publicados. Se revalidaron contra HEAD/árbol actuales antes de continuarlos; no hubo avance remoto concurrente. Revisados instrucciones del usuario, README raíz/módulo, matriz/r224, productores, Outbox, bus, consumidor, realtime y publicador. Sin AGENTS.md en checkout. Próximo ingreso/condiciones estrictas de gastoInteligentePersonal constan resueltos en antecedentes; no se cuentan de nuevo.

La revisión de recuperación/Outbox encontró primero una incompatibilidad concreta de publicación. Se priorizó corregirla antes de ampliar diagnóstico posterior a cuarentena. Plan completado: catálogo único cerrado, conservar enum persistido, conectar ambos avisos con acuse y realtime; probar normal/fallo/deduplicación/aislamiento; preparar ensayo físico; publicar lote y checkpoint con lease.

## Hallazgo y alcance

outboxPersonal.model permitía19 valores, pero PERSONAL_EVENTS del bus solo17. SALDO_CUENTA_RECONCILIADO se genera en apertura verificada de cuenta y conciliación patrimonial; decisionProofPersistence registra DECISION_PROOF_REGISTRADA en su escritor. El publicador reclama el evento y llama emitFinancialConAcuse. Este rechazaba ambos nombres antes de invocar receptores; el evento quedaba ERROR y se reprogramaba sin poder superar ese rechazo.

No es una prueba de que esos dos escritores estén habilitados en toda ruta pública ni un diagnóstico de producción. Es una incompatibilidad demostrada por código y reproducida con los componentes reales y persistencia simulada.

## Criterios de aceptación

| Criterio | Resultado y evidencia |
| --- | --- |
| Catálogo cerrado compartido | events/tiposEventoPersonal.js contiene los19 nombres existentes del enum, en el mismo orden, en objeto congelado. Modelo usa Object.values y bus lo expone como PERSONAL_EVENTS. Se elimina la divergencia entre dos listas; no se añaden tipos nuevos al formato almacenado. |
| Ruta de los dos avisos | Publicador real → bus real → registerPersonalRealtime real → consumidor recuperable real → acuse válido FP_ACUSE_BUS_V1. Pruebas de cada nombre verifican estado PUBLICADO, identidad/eventId/payload intactos y marca COMPLETADO. |
| Receptor propio | Realtime registra automáticamente todos los tipos del catálogo, comprueba JWT/suscripción por evento y entrega solo al socket propio. Socket de otro usuario no recibe payload. Revocación de sesión previa impide envío al socket abierto. No se usa una sala como autorización. |
| Sin inventar acuse | Sin receptor, el bus falla y publicador conserva ERROR. Nombres desconocidos, variantes de caja o espacios no adquieren autorización aunque tengan un oyente; bus y modelo rechazan. |
| Respuesta perdida | Si falla el acuse del publicador después del receptor, conserva ERROR y el mismo eventId/payload. Reintento de la misma solicitud encuentra marca completa del consumidor y no duplica aviso; después confirma PUBLICADO. No se borra/reinicia marcador ni crea una nueva clave. |
| Fuente intacta | Las pruebas comparan campos originales BSON de Outbox antes/después. Solo cambian sus metadatos operativos existentes y la marca de consumo simulada; no se invoca cálculo/admisión de dinero. Sin cambios en montos, ledger, saldos, cuentas ni fórmulas financieras. |
| Integración y compatibilidad | Enum persistente sigue con exactamente los19 valores previos; sin migración, modelo/colección/índices nuevos ni cambio de backupV38. Legacy emitFinancial y canal con acuse comparten el catálogo. Frontend del evento consulta load(); no convierte autorizada/hash del aviso en aprobación de gasto. |
| Límites del acuse | PUBLICADO indica confirmación de handlers del bus, no recepción/lectura de dispositivo, entrega externa ni salud global. Con sesión revocada puede completar el handler sin enviar a ningún dispositivo; el test lo declara expresamente. |

Los consumidores no se habilitan por declarar un nombre: sin oyente válido no hay acuse. El registro público financiero, guardas de integridad y cuarentena de recuperación no se modifican. No se renombra, limpia o promueve una colección restaurada.

## Pruebas ejecutadas y evidencia

Diez casos nuevos en test/finanzas-personales/catalogoEventosPersonal.test.js: catálogo inmutable/coherencia exacta con enum; para cada uno de los dos nombres, publicación integrada/propietario, pérdida de acuse/deduplicación, falta de receptor y revocación; rechazo de tipos desconocidos. Ajuste de dependencia del fixture VM de timeout del bus para usar el catálogo compartido sin eliminar su comprobación de plazo/limpieza.

- Dirigidas: catalogoEventosPersonal, acuseBusPersonal, publicadorOutboxPersonal, consumidorRecuperablePersonal y realtimeAutorizacion:55 aprobadas,0 omitidas/fallos/cancelaciones;401.626273ms.
- Módulo completo:2409 casos,2400 aprobados,9 omitidos,0 fallos/cancelaciones;30617.750011ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;3672.673202ms.
- Sintaxis de catálogo/bus/modelo/helper y git diff --check aprobados. Local Node24.22.3; no acredita Node20/Render.
- Helper publicadorOutboxAutorizado ampliado con eventos sintéticos de ambos nombres, publicador/bus reales, acuse persistido, identidad/payload conservados, segundo intento sin emisión y foto de fuentes/caja intacta. Marcador FP_OUTBOX_CATALOGO19_V1 preparado; NO ejecutado contra Mongo físico.

Las pruebas integradas ejecutan servicios, consumidor y realtime reales con adaptadores Mongo, validación de token/suscripción y sockets simulados. No son JWT firmado real, Mongo físico, navegador, dispositivo o entrega de producción. El fixture físico sigue pendiente del entorno autorizado.

## Operación, conservación y bloqueos

No se llamó a Render ni se publicaron avisos reales. No se recorre, modifica, borra o restablece la cola real. En eventual liberación, la política existente de reintento podrá volver a evaluar ERROR elegibles conservando su eventId y programación; requiere ensayo/revisión de cola e idempotencia antes de producción, no un reset masivo ni una nueva solicitud financiera.

El catálogo corrige admisión de nombres; no sustituye reconciliación de Outbox restaurada con consumidores y anclas actuales, ni prueba que los efectos externos quedaron persistidos. Una marca completa no acredita recepción en celular. La integridad monetaria y aislamiento financiero siguen dependiendo de sus servicios, no de este aviso.

Persisten CI exacta sin ejecuciones observables; #407/custodio/anclas/auditoría independientes reales; Mongo autorizado bloqueado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted, sin repetir ni eludir); navegador/dispositivos según ACEPTACION_RECUPERACION_BROWSER_V81.md; backup durable/retención/acceso/llaves, restore aislado con RPO/RTO reales y procedimiento posterior a cuarentena; privilegios/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga y compatibilidad Node20/Render. Gates intactos, sin certificación externa ni garantías absolutas.

## Publicación y siguiente paso

Código publicado f06131d972acc557b0b5f92fbdbf04405eb9e0f3, árbol0583513824d7ac84584a4a55c394c39670630a7b, padre5b4b933e8f80fbea09af9b58ed11ea4ff07330ee. Ocho rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 10 de diciembre de2026 a las02:45:31 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva evidencia sin autoidentificarse; obtenerlo del HEAD de #389, cuyo padre identifica el código probado.

Próxima ejecución: revisar HEAD/base/instrucciones/CI y pendientes. Ensayar los dos avisos y el lector de recuperación en Mongo físico autorizado cuando haya acceso. Continuar revisión/reconciliación de Outbox en cuarentena, revocación de sesiones e identidad/derechos actuales antes de promoción, sin borrar marcas ni reactivar accesos desde copias. Obtener evidencias independientes e informe final antes de integración/despliegue.

Solo GitHub personal; sin merge a feature/main, cambios Empresarial/Blushéa, Render, datos reales ni costos nuevos. Tarea activa con continuidad sujeta a servicios/próximas ejecuciones.
