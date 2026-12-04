# Copia cifrada y recuperación del diario de ciclos — r196

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional completo de copia local cifrada: exportación, validación, instalación recuperable, contraste de recibos e integración visible. No habilita aplicación pública de anulaciones/restauraciones ni constituye un respaldo de MongoDB.

## Estado inicial y plan

PR #389 abierto/no fusionado: HEAD real `14e4fc02e5e3f7153cfa657d16c64d113c0d9fb6`, árbol `6144a3afcc1d634d9945c8fccd0bca7a612f453c`; integración `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. Índice local coincide con el árbol remoto inicial. GitHub informa mergeable:false: revalidar antes de integrar. No se presupone vigente el antiguo649ccda.

Instrucciones raíz/módulo, matriz y checkpoint r195 revisados; sin AGENTS.md en checkout/ancestros. #407 es issue abierto con cuatro comentarios revisados, sin nueva evidencia de cierre de permisos/custodia/persistencia reales. Actions REST del HEAD, sin filtro de evento: cero ejecuciones, causa no demostrada. Fechas/condiciones estrictas de gastoInteligentePersonal ya constan resueltas en antecedentes; no se repiten.

Prioridad ejecutada: r195 conservaba intención y recibo solo en sessionStorage. Se añade copia cifrada portable y recuperación explícita en otro destino vacío o para completar la misma instalación. No se mezcla ni reemplaza un diario existente. Se preserva el archivo original de la copia y se exige contraste GET de recibos importados antes de asesoría o de exportar otra copia.

## Criterios y comportamiento

| Criterio | Implementación y validación |
| --- | --- |
| Copia acotada y con alcance explícito | Paquete FP_DIARIO_CICLO_TARJETA_PORTABLE_V1, SOLO_DIARIO_CICLO_TARJETA, propietario y diarioOriginal literal. Usa motor AES-256-GCM/PBKDF2-SHA256 existente,600000 iteraciones, sal/IV aleatorios y frase16–256. No contiene MongoDB ni diarios de compra/pago originales u otros módulos. |
| Preservación sin pérdida deliberada | Exporta root literal, incluidos originales/huellas/recibos y solicitudes pendientes; hasta100 entradas/1MiB de root. Prueba conserva raíz literal próxima a1MiB. No reduce, poda, borra ni reasigna referencias; una capacidad o lectura inválida falla cerrada. |
| Instalación recuperable | Plan de propietario/huella/conteos revisado y confirmación explícita; cuatro escrituras verificadas: marca INCIERTA, paquete original, root literal, marca INSTALADA. Fallos antes/después de cada paso permiten completar solo la misma copia. No hay rollback destructivo ni reparación automática de contradicciones. |
| Destino y repetición seguros | Root existente (incluso vacío), otro paquete o desaparición previamente observada requieren otra pestaña vacía. Reimportar el mismo paquete conserva resoluciones/recibos posteriores y no reinicia verificaciones. Original del paquete retenido, sin sobreescribirlo con un archivo distinto. |
| Contraste independiente del archivo local | Recibos terminales importados quedan porVerificar. Root y metadatos deben conservar originales y huella del paquete; estado pendiente/incierto/no verificable bloquea asesoría. GET propio debe devolver exactamente el recibo ligado a intención/original antes de retirar su marca.404 o recibo ajeno no resuelven. |
| Separación de efectos financieros | Exportar/importar/validar no envía POST ni compra/pago/anulación/restauración; no crea claves ni aplica efectos. Repetición de GET no modifica caja, deuda, cupo, transacciones ni eventos. Confirmar pendiente después y reimportar no lo reabre. |
| UI y sesión | Controles de archivo/frase separados de la copia anterior de tarjetas, textos de alcance/confirmación y recursos actualizados. Frase se limpia al terminar; cambio de sesión descarta lectura/respuesta tardía. Motor valida sesión/destino antes/después de awaits y escrituras. |

Cambios limitados al diario personal, módulo de tarjetas, HTML personal, pruebas y documentación. El motor cifrado existente no cambia; tampoco esquemas, colecciones, índices, roles, workflows ni gates.

## Evidencia reproducible

Desde raíz del repositorio:

- node --test test/finanzas-personales/tarjetaCopiaDiarioCiclo.test.js test/finanzas-personales/tarjetaDiarioCiclo.test.js test/finanzas-personales/tarjetaHistorialCiclo.test.js test/finanzas-personales/tarjetaCopiaRecuperable.test.js —58/58 aprobadas,0 omisiones/fallos/cancelaciones;3850.451428ms.14 nuevas del bloque.
- node --test test/finanzas-personales/*.test.js —2160 aprobadas,9 omitidas,0 fallos/cancelaciones;24692.030225ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3186.562633ms.
- node --check del diario/tarjetas/helper y git diff --check aprobados.

Incluye cifrado real WebCrypto, frase equivocada, usuario/alcance distinto, ciphertext y root alterados, plan obsoleto, destino ocupado, límites, fallos de las cuatro escrituras, cierre incierto, confirmación de importados, reimportación tras resolver un pendiente, fallo al conservar la verificación, marca/original/root ausentes o contradictorios, cambios externos/sesión, UI de exportación/importación sin POST y GET con preservación de fuentes. Persistencia Mongo y DOM son simulados en estas pruebas.

Helper tarjetaControlAutorizado prepara FP_COPIA_DIARIO_CICLO_TARJETA: copia del diario en fixture sintético, instalación exacta, contraste con recibo Mongo del propietario y reimportación sin efectos adicionales. NO ejecutado aquí; no cambia conteos exigidos por CI ni se presenta como Mongo real aprobado.

## Alcance operativo y límites

sessionStorage sigue limitado a la pestaña. La copia descargada conserva el diario solo si el usuario guarda archivo y frase, separados y bajo su control. No automatiza periodicidad, retención durable, custodia independiente, rotación ni protección del dispositivo. No se afirma recuperación garantizada. La frase no se guarda ni se puede recuperar mediante esta aplicación; un archivo/frase perdidos no se reconstruyen con hashes.

Paquete original de instalación se conserva localmente junto al root, sin poda. Una copia de100 entradas sigue teniendo ese límite; no se implementa aún archivo por páginas para ampliar capacidad. La instalación puede agotar la cuota del navegador: falla como INCIERTA/sin verificar, conserva lo ya escrito y requiere completar el mismo archivo. No reemplaza diarios ocupados ni restaura producción. Metadatos/huellas locales detectan contradicciones, sin impedir que un atacante con control de todo el navegador reescriba datos y hashes.

Recibos importados verifican hechos históricos al consultarlos; no certifican saldo/estado actual. Las intenciones sin recibo siguen pendientes;404 no demuestra que nunca se aplicaron ni autoriza borrarlas/reintentarlas con otra clave. No se habilita aplicación pública ni cierre de solicitudes no aplicadas u obsoletas en este lote.

Bloqueos de entrega: CI exacta sin ejecuciones; Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json registra Operation not permitted, sin repetir/eludir esa restricción); pruebas físicas de atomicidad/concurrencia, índices/validadores, roles que impidan UPDATE/DELETE del historial y credenciales separadas; #407/custodio/anclas/auditoría independientes; backups de DB independientes, retención/acceso/llaves y restauración aislada con RPO/RTO; históricos/migración, seguridad/carga/dispositivos y compatibilidad Node20/Render. Esta copia de navegador no cierra esos criterios.

## Siguiente paso recuperable

Resolver solicitudes de ciclo no aplicadas u obsoletas con confirmación del propietario y evidencia de servidor, sin borrar originales ni inferir certeza desde404. Revisar consumidores de Outbox para evitar efectos duplicados. Completar admisión pública/reintento de la misma intención/clave con validación de recibos y pruebas integrales; luego archivo local sin pérdida para ampliar capacidad. Ejecutar Mongo autorizado, dispositivos y CI del SHA exacto; obtener evidencia independiente de #407 antes de la aceptación final.

Sin merge a feature, cambios en main/Empresarial/Blushéa, despliegue Render, datos reales ni costos nuevos. Tarea activa; continuidad condicionada por próximas ejecuciones y disponibilidad de servicios.

## Publicación y continuidad

Código `76f357934b67238be61f9512e50bac598f286b07`, árbol `24d7f6a411dad2da0a8b8514f7e4bdf4de41e7a8`, hijo del HEAD revisado `14e4fc02e5e3f7153cfa657d16c64d113c0d9fb6`. Nueve archivos personales; árbol remoto idéntico al índice validado. Publicado con expected_sha y force:false, sin reescribir historia. A las03:55:17 Colombia del4 de diciembre de2026, Actions REST del SHA publicado (sin filtro de evento) respondió total_count=0, workflow_runs=[]. No se declara CI verde ni se alteran gates. Sin merge ni Render.

Este checkpoint documental se publica como commit hijo del código anterior. Su SHA definitivo se obtiene del HEAD/historial del PR #389, sin autorreferencia. Reanudar verificando ese HEAD/base, #407 y CI; seguir resolución explícita de solicitudes no aplicadas/obsoletas, revisión Outbox y admisión pública con preservación de originales. La tarea permanece activa mientras existan bloques independientes; no se promete continuidad sin disponibilidad externa.
