# Solicitud estable de retiro, restauración y cierre de deuda — r218

Corte: 5 de diciembre de 2026, Colombia. Un bloque funcional de integridad del consentimiento: fijar la identidad y solicitud admitidas antes de esperas/reintentos en los servicios de retiro y resolución, sin alterar originales ni efectos financieros.

## Estado, instrucciones y plan

HEAD real #389 `061ab6a8c6d012721b769371ec5f9efa5fb074d0`, árbol `9d4fd76a8961a72ea246f083a99fd469d48e9b79`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado. #407 es issue abierto; cuerpo/cuatro comentarios revisados, sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]. No es CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz/r217, pendientes de tarjeta/recuperación, servicios de ciclo y cierre de transferencias, retiro/resolución de deuda, copiaSolicitudCaja y contexto de auditoría, rutas y pruebas. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fechas/condiciones estrictas de gastoInteligentePersonal ya constan resueltas en antecedentes: no se cuentan otra vez como trabajo nuevo.

Hallazgo: operar y cerrar validaban cuerpos antes de esperar índices, pero continuaban usando el mismo objeto del llamador durante la transacción. Un cambio de clave/consentimiento/retiroHash/cuerpo anidado en esa espera o durante un retry podía apartar la ejecución de lo validado. ObjectId de propietario/deuda también permanecía mutable en escrituras y consultas. No es evidencia de explotación HTTP remota; sí incumplía el contrato interno de solicitud estable que otros flujos ya aplican.

Plan completado: reutilizar copiaSolicitudCaja en las entradas públicas de operar/cerrar/historial/consultarRecibo, convertir copias de referencias a texto antes de await y resolver auditoría con esa identidad; mantener snapshot/transacción/hashes/formatos actuales. Probar retiro/restauración/cierre, replays, cambios durante esperas, rollback, aislamiento y handler real, sin conectar a datos reales.

## Criterios de aceptación y resultados

| Criterio | Implementación y evidencia |
| --- | --- |
| Propietario y deuda fijados | Copia defensiva de ObjectId y conversión a texto antes de índices/startSession. Mutar los buffers del llamador no redirige filtros/eventos a otra deuda o propietario. |
| Consentimiento y clave estables | Copia profunda antes de validar y esperar: confirmacion, solicitudId y retiroHash, además de solicitud de cierre anidada (metodo/path/cuerpo). No revalida otro cuerpo ni inventa un nuevo intento durante retry. |
| Restauración precisa | Conserva referencia del retiro admitida, restaura la misma proyección según su evento y conserva originales previos. Replay devuelve duplicado sin otro evento, resolución u Outbox. No crea caja ni altera saldo. |
| Cierre recuperable | Registra resolución de la solicitud original consentida y conserva su huella/recibo. Una solicitud cerrada sigue bloqueada para aplicación; replay recupera mismo cierre. No cierra una solicitud distinta cambiada durante la espera. |
| Fallos atómicos | Fallos tras inserción de evento/resolución, save de deuda y creación de Outbox revierten estado completo en el adaptador transaccional; la misma clave puede reintentarse. Retry simulado conserva los datos admitidos. |
| Entrada segura | Accesores anidados se rechazan sin ejecutarlos; ciclos y exceso de capacidad rechazan400 antes de índices/sesión. Usa límites existentes de copia compartida, no un serializador nuevo. |
| Consultas e integración | Historial/recibo fijan dueño/deuda antes de abrir sesión y mantienen rechazo404 a otro dueño. Handler HTTP real de cierre conserva cuerpo admitido, propietario JWT, no-store y recibo vinculado con cuerpo del request cambiado durante índices. |

## Pruebas y evidencia

- Siete pruebas nuevas en test/finanzas-personales/retiroEntradaEstable.test.js. Servicios/cadenas/recibos reales con modelos/sesión simulados; fases índices de eventos/resoluciones, startSession, inserción y retry. El handler de cierre es real; proveedor de contexto HTTP y Mongo se sustituyen por adaptadores del ensayo.
- Dirigidas: node --test test/finanzas-personales/retiroEntradaEstable.test.js test/finanzas-personales/retiroDeudaPersonal.test.js test/finanzas-personales/resolucionRetiroDeudaPersonal.test.js test/finanzas-personales/historialResolucionesRetiroDeudaPersonal.test.js test/finanzas-personales/retiroDeudaFrontend.test.js test/finanzas-personales/contextoRetiroDeudaPersonal.test.js:39 aprobadas,0 omitidas/fallos/cancelaciones;1479.91235ms.
- Módulo:2333 casos,2324 aprobados,9 omitidos,0 fallos/cancelaciones;24376.560941ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2655.768534ms.
- node --check de los dos servicios/test y git diff --check aprobados. Árbol y alcance personal se verifican antes de publicar con lease.

## Compatibilidad y límites

Conserva la estructura de solicitudes/recibos, hashes históricos, modelos/colecciones, índices, privilegios y backupV37. No hay migración ni reinterpretación de eventos antiguos. Aud.resolver recibe identidad capturada antes de await y conserva su memoización; no se añade contexto a históricos sin evidencia. Interfaces no cambian. Los cuerpos con getters o tipos no admitidos dejan de admitirse deliberadamente; JSON HTTP ordinario mantiene contrato.

Retiro lógico no borra la fuente de deuda. Cierre no significa pago, cancelación bancaria ni autorización de gasto. No se elimina diario de solicitud, no se reemplaza original ni se aumenta caja. Las pruebas de rollback/retry son simulaciones, no acreditan MVCC, carreras de escritores, permisos físicos ni replica set real. La defensa evita cambios posteriores a la admisión; no certifica corrección de entradas ya adulteradas antes de llamar al servicio ni un runtime comprometido.

Mongo autorizado continúa pendiente según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir ni eludir). Persisten CI exacta sin runs, #407/custodio/anclas/auditoría independientes, roles/índices efectivos, históricos/migración, backup durable/retención/acceso/llaves y restore aislado-RPO/RTO reales, dispositivos/seguridad/concurrencia/carga y compatibilidad Node20/Render. Gates intactos; sin certificación externa ni garantía absoluta.

## Publicación y checkpoint

Código publicado `ff460ec8bccd4c2a8521144f95a37967ec694844`, árbol `e96515bb0cb265c0dc7f0ca9175b63a479c0bd49`, padre `061ab6a8c6d012721b769371ec5f9efa5fb074d0`. Cinco rutas personales; árbol remoto igual a git write-tree local. Publicación con expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las01:45:25 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva plan/evidencia/siguiente paso sin insertar su propio hash; obtenerlo desde HEAD de #389. Solo GitHub personal; sin merge feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Revisar HEAD/base/CI/instrucciones antes de retomar. Continuar cierre explícito de intenciones de ciclo de tarjeta no aplicadas (nuevo recibo protegido, serialización e integración completa;404 no es evidencia de no aplicación) y recuperación posterior a cuarentena. Ejecutar ensayos preparados en Mongo autorizado y dispositivos, y obtener evidencia independiente #407/backup-restore antes de aceptación final, integración y despliegue. Tarea activa con trabajo independiente; continuidad sujeta a servicios/próximas ejecuciones.
