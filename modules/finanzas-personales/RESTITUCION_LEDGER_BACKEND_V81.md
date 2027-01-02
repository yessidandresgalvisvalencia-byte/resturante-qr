# Restitución append-only del ledger V81 — backend r243

10 de diciembre de2026, Colombia. Un bloque backend integrado con persistencia, lectores y respaldo. No hay ruta pública ni interfaz de restitución V81 en este lote; esa integración sigue pendiente.

## Entrada y alcance

PR #389 abierto/no fusionado; integración integration/fp-hormiga-clasificacion-credito-v81, HEAD0e7f0f130dfb0349dd312c02fa7abef3db0b826d, árbol94e943b0f4effa4cb2f4e158bef07dfc881dcb39 igual al índice. Base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta; CI propia48701987719 success. #407 abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Instrucciones/README raíz y módulo/matriz/checkpoint releídos; sin AGENTS.md local.

r242 recuperaba una copia que conservaba la anulación. El contrato V81 no tenía restitución del movimiento. Se añade RESTAURACION como evento nuevo de importe0: referencia al ID y hash de la anulación exacta, confirmación explícita y motivo. La proyección repone el tipo e importe corregidos inmediatamente anteriores a esa anulación; nunca reescribe originales ni infiere saldo bancario. No modifica cuentas, TransaccionPersonal u Outbox de caja.

## Contrato y compatibilidad

Servicio interno `restaurarEventoV81(usuarioId, solicitud)`: id estable, anulacionId, anulacionHash, fechaContable, timestamp, motivo y confirmacion:true. Rechaza campos adicionales, importes aportados por el llamador, fechas futuras o día contable distinto del día civil Bogotá. Copia primitivas antes de esperar dependencias; captura el propietario como texto estable. La identidad proviene del llamador interno confiable; la futura ruta debe extraerla exclusivamente del JWT.

El hash antiguo conserva su tupla canónica. Solo RESTAURACION agrega el dominio FP_RESTAURACION_V81_V1 con hash de anulación y confirmación. Nuevos campos opcionales sin defaults sobre eventos antiguos. Adaptador compartido de documentos conserva estos campos en escritor, verificación, saldo y copia. Vector previo0c4daaf0f4f08a679dc99ee7ead78f4d50703b962a38185d2e104566e9838132 permanece igual.

El índice único de ANULACION existente permanece. Primer ciclo anula el ID original; después de restituir, la siguiente anulación referencia el ID de la restitución vigente. Esto permite ciclos sucesivos con el índice anterior y rechaza referencias obsoletas. Se añade índice fp_v81_restauracion_unica_v1, único usuarioId/tipo/corrigeId y parcial tipo RESTAURACION: una restitución por anulación. Debe provisionarlo la credencial administrativa; el escritor exige su presencia/forma mediante listIndexes y falla503 si no puede comprobarla. No elimina índices ni migra/regraba eventos.

Escritor: auditoría criptográfica y semántica completa dentro de snapshot, CAS de cabeza y evento dentro de la misma transacción majority. Lectores primarios usan el adaptador nuevo; saldo verifica cadena y C2. El recibo interno declara modificaCaja:false/certificaEstadoActual:false, incluso al recuperar una confirmación histórica. El ledger V81 sigue separado de Disponible Hoy y caja.

## Plan y aceptación

| Caso | Criterio |
| --- | --- |
| Importe correcto | Ingreso100, gasto10 corregido7 y anulado: restituir recupera gasto7/saldo93, conservando original10 y corrección. Reclasificación previa conserva su tipo, no el tipo inicial. |
| Segundo ciclo | Corregir a5, anular referencia REST1 y restituir su anulación exacta: saldo95. Referencia antigua al original se rechaza409. |
| Autorización interna | Confirmación/hash/motivo/fecha exactos; referencia ajena409 sin escritura. No se presenta como verificación de JWT o UI nueva. |
| Idempotencia/concurrencia | Dos solicitudes con mismo ID dejan un evento; reintento histórico de REST1 conserva versión5/hash originales tras llegar a cabeza8. Nueva clave para una anulación ya restituida409. |
| Fallos | Índice ausente/ilegible/incorrecto503, confirmación inválida/cuerpo ambiguo/fecha futura400, hash o estado incompatible409. No modifica BSON previo. |
| Atomicidad | Falla al insertar REST después del CAS revierte cabeza y evento, incluidos timestamps. No borra ni altera eventos para simular el fallo. |
| Integración | Dos propietarios, nueve eventos/dos cabezas8/1 en muestra nueva; lecturas Mongo verificadas y C2 saldo95/99. Solicitud mutada tras invocarla no altera la que se confirma. Sin nueva caja. |
| Recuperación | Archivo y copia en cuarentena conservan BSON/cadenas/cabezas/campos firmados, dos restituciones y sus ciclos; proyección95/99. Regresión de la muestra anterior incluida. |
| Gates | Mismos111 casos Mongo/33 navegador/120s/job8min, catálogo68 colecciones y capacidad intactos. CI exacta y métricas antes de dar por ejecutada la integración física. |

Diecinueve pruebas nuevas,35 dirigidas con regresión. Verifican hash previo, importe/tipo corregidos, ciclos, referencias obsoletas, confirmación/hash, duplicados, fecha, índice y forma. Suite local final2474 aprobadas/9 omitidas/0 fallos (24792ms tras corregir compatibilidad), ci:personal349/4/0 (2920ms), sintaxis/diff-check aprobados. Fuente final d120dd583b7613b788b3a30b278413c75c5e0dce/árbol57c3bc8755194f895e78145ad88762ce0018fd20: CI48711325865 y48711319858 success12/12 jobs. Módulo en CI2474/9/0, núcleo85 y contratos61; Mongo integración adicional29 casos aprobados. Mongo autorizado111/111 y navegador/backend33/33 (114001ms/120000ms); navegador aislado5/5. Sin cambios de gates, timeout o casos.

## Compatibilidad detectada en CI

Fuente inicial373c2b12fe81801e28e7df1a8beacded700afba1/árbol5ec21b6baac58862e1f25bcf8662607559c1fe2e: mongo-integration-v81 (run48710345459/job149731774958) falló porque la corrección ajena seguía rechazada409 pero cambió el mensaje contractual. Se conserva la aserción existente y se restablecen mensajes de referencia inexistente/ya anulada; los ciclos nuevos mantienen validación semántica. Corregido en d120dd5 y confirmado por CI48711319858, incluida la prueba original de referencia ajena y ya anulada sin cambios. No se cuentan como dos bloques.

## Evidencia física y checkpoint

[evidencias/RESTITUCION_LEDGER_R243.json](evidencias/RESTITUCION_LEDGER_R243.json) registra SHA/árbol fuente, jobs, fallo inicial, pruebas, métricas y límites. Archivo/copia aislada:68 colecciones/189 documentos/18 propietarios,11 cuentas total41566 minor y15 compensaciones previas intactas. La muestra nueva aporta9 eventos/dos cabezas8/1 y dos restituciones; C2 saldo95/99 centavos, sin caja. Contadores anteriores eventosLedgerV81Recuperados=6/cabezasLedgerV81Recuperadas=2 corresponden a la muestra r242 separada; no son totales globales. Captura150ms/restauración1406ms/edad1535ms/243486 bytes. CustodiaIndependiente=false y rpoProduccion=false: no es evidencia de copia independiente ni recuperación productiva. Navegador33 casos/114001ms,48 identidades consumidas; esta corrida no prueba estabilidad o escala.

Este checkpoint documental desciende de la fuente verificada; su SHA se obtiene del historial Git y su CI propia se verifica en #389, sin autorreferencia.

## Límites y siguiente paso

Este bloque completa el componente backend, no la recuperación accesible en pantalla. Faltan ruta con JWT/entitlement/limitador de escrituras, consulta privada del recibo sin reenvío, y UI con confirmación del propietario/recuperación de incertidumbre. El escritor audita O(n); estos ejemplos no prueban volumen productivo ni millón de usuarios. La cadena local no sustituye custodia/anclas independientes.

Los binarios anteriores no conocen RESTAURACION: conservar hashes antiguos no hace que un lector antiguo entienda eventos nuevos. Antes de habilitar escrituras, verificar provisión del índice y compatibilidad de todos los lectores/despliegue/recuperación. No borrar eventos nuevos para regresar a un binario anterior. No despliega ni activa este contrato en producción.

Siguiente: confirmar CI propia del checkpoint; completar API/recibos/HTTP autenticado y después UI/dispositivos con propietario/confirmación/anulación exacta, siempre sin integrar caja implícitamente. Luego ciclo de cuentas/recibos, transición histórica y matriz. #407/custodio/anclas reales, respaldo independiente/retención/accesos/llaves/restauración operativa/RPO-RTO, roles/índices productivos, migración completa, carga/compatibilidad/auditoría independiente y moderadas dev siguen pendientes. --enforce conservado; sin merge a feature, Render, main, Empresarial, Blushéa, datos reales ni costos. Tarea activa.
