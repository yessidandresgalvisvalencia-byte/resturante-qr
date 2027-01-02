# Cierre append-only de restituciones V81 — backend r250

11 de diciembre de 2026, Colombia. Un bloque backend de constancia negativa verificable; la interfaz de cierre sigue pendiente y conserva sus solicitudes.

## Entrada y plan

HEADa660e261b26d3938896c6c9b8ce6ea65c826458c/árbol25c502305f84304fb3de9e7d0cb234776bf0cf3f igual al índice; CI48740745979 success. PR389 abierto/no fusionado/base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. #407 abierto/cuerpo y cuatro comentarios revisados sin evidencia independiente nueva. README raíz/módulo, continuidad/matriz/contratos r249 revisados, sin AGENTS.md local. gastoInteligentePersonal.service.js mantiene horizonte futuro y autorización estricta ya resueltos.

Se prioriza el cierre de solicitudes que nunca se aplicaron, requisito previo a liberar un pendiente de forma segura. Un404 no prueba rechazo definitivo. La constancia debe excluir un POST tardío con la misma clave y conservar intención y originales. Alcance actual: contrato canónico/C2/persistencia/API/recibo/copia aislada; no botón de cierre ni retiro de pendientes del navegador.

## Contrato y aceptación

POST /api/finanzas-personales/v81/restituciones/cierres recibe exactamente {solicitud,motivoCierre,confirmacionCierre:true}. solicitud son los siete campos originales de restitución sin campos adicionales. Motivo original y de cierre de8 a240 caracteres, sin espacios marginales ni controles; clave rest_v81_ estable, referencia ASCII y hash exacto, fecha válida no futura. La identidad procede del JWT personal, nunca del cuerpo.

El evento CIERRE_RESTITUCION usa el MISMO eventId solicitado, monto0, anulación/hash/motivo/fecha/timestamp originales y motivoCierre inmutable. Su timestamp conserva la intención original; el instante real del cierre se conserva en auditoriaContexto.capturadoEn. Tupla nueva de dominio FP_CIERRE_RESTITUCION_V81_V1, compromiso contextual propio FP_CIERRE_RESTITUCION_V81_CTX_V1 y contexto minimizado FP_CIERRE_RESTITUCION_V81_CTX_MIN_V1. Peer por HMAC/dueño/día, dispositivo declarado no verificado, sin IP/UA crudos. Motivo de cierre y contexto participan en hash; canónicos previos intactos.

No cambia saldo C2, caja, pagos ni vigencia de la anulación; reserva únicamente esa clave. Otra decisión posterior con otra clave exige la validación normal de restitución vigente. La referencia debe pertenecer al historial del propietario con hash exacto. C2 rechaza duplicados/propiedad/referencias falsas y preserva todos los eventos originales.

Misma transacción snapshot/majority/primary del ledger: cadena y C2 completos, índice único usuarioId/eventId verificado sin sparse/parcial/collation, CAS de cabeza e INSERT del evento. Tanto cierre como restitución exigen ese índice. Carrera entre ambos solo admite un evento para la clave. Si restitución ya existe, cerrar devuelve409 SIN noAplicada; consultar su recibo. Si cierre existe, POST tardío de restitución devuelve409. Repetir cierre idéntico conserva hash/contexto; otro contenido con misma clave409. Error/transacción incierta exige consultar ambas rutas de recibo, nunca fabricar no aplicación.

GET /api/finanzas-personales/v81/restituciones/cierres/:id verifica cadena/cabeza/C2 en una instantánea, filtra propietario/tipo y devuelve solo recibo público. {cerrada:true,noAplicada:true,confirmado:false,modificaCaja:false,certificaEstadoActual:false} describe la clave cerrada; no certifica el estado general actual ni que otra restitución no exista con otra clave. Incluye cuerpo original reconstruible, motivo de cierre, hashes y compromiso/resumen contextual; sin identidad interna/_id/IP/UA/token de red. GET no crea eventos/cabeza ni reenvía POST.404 no es constancia negativa.

Ambas rutas usan JWT/entitlement, no-store antes de autenticación y el limitador V81 seleccionado; Redis sigue obligatorio en producción. Falta de clave contextual en un cierre nuevo503 sin escritura; replay/GET usan evidencia persistida sin recapturar tras rotación o ausencia de clave.

## Validación y compatibilidad

19 pruebas nuevas/58 dirigidas aprobadas (427ms). Local módulo2557 aprobadas/9 omitidas/0 fallos (29330ms), ci:personal349/4/0 (2885ms). Un fallo inicial fue la construcción del fixture Mongoose con campo userId ajeno al esquema: se construye el documento persistible exacto y valida el modelo, sin relajar strict. Fuente76c731d206b31de25686500c15a74cf9b6eaae56/árbol6643f7763a43b0110ce2271cac69f7881adafa8e: CI48748182037/48748181988 success12/12. MóduloCI2557/9/0, núcleo85/85 y contratos61/61; Mongo111/111 (63082ms), navegador/backend33/33 (85559ms/120000ms), Chromium9/9 (10986ms) de regresiones existentes. HTTP/Mongo verificó cierre, rollback, replay, GET y POST tardío; carrera observada con ganador RESTAURACION, un evento. Copia68 colecciones/194 documentos con dos cierres conservados, restauración1042ms/252926bytes; custodiaIndependiente=false/rpoProduccion=false. Evidencia: [evidencias/CIERRE_RESTITUCION_LEDGER_R250.json](evidencias/CIERRE_RESTITUCION_LEDGER_R250.json). No se atribuye interfaz de cierre a las pruebas de Chromium.

Ensayo nuevo en el job Mongo autorizado existente: rollback tras CAS antes de INSERT, petición ajena, falta de clave503, JWT/no-store/DTO, cierre/GET/replay sin clave, POST tardío409, carrera real cierre/restauración un único evento, otro ID explícito y saldo C2 exacto. Mantiene datos sintéticos, originales BSON y sin operaciones de caja. Añade cinco eventos de ensayo: ingreso1 centavo/anulación, dos cierres y una restitución; u principal95 centavos intactos y otro ledger99 pasa a100 por ese ingreso explícito, no por cerrar. La copia completa debe conservar los dos cierres y contexto/hash sin reescribir fuentes.

Los índices y colecciones son existentes; modelo añade tipo/campo inmutables. Lectores anteriores desconocen CIERRE_RESTITUCION: compatibilidad operativa y validadores reales deben verificarse ANTES de habilitar escrituras. No regresar borrando cierres/campos ni recalculando hashes. Auditoría completa O(n); sin prometer escala o estabilidad. No hay Mongo local ni aprobación manual/dispositivos atribuida a CI.

## Límites y siguiente paso

Cierre accesible en UI, validación del recibo negativo en diario/control, confirmación explícita, copia/importación y recuperación del navegador siguen pendientes; hoy la interfaz mantiene el pendiente y no lo libera por404. Después archivo explícito/páginas sin perder originales y cobertura contextual V81 restante.

#407/custodio/anclas/copias independientes reales/retención/accesos/llaves/RPO-RTO/roles e índices productivos/migración/compatibilidad/carga/auditoría independiente/aceptación visual y dispositivos físicos siguen pendientes. Dos moderadas dev; --enforce exit1 preservado. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos ni certificaciones o garantías absolutas. Tarea activa.

## Revisión posterior r251

La interfaz/diario/control y copia cifrada del cierre se implementaron y verificaron en [INTERFAZ_CIERRE_RESTITUCION_LEDGER_V81.md](INTERFAZ_CIERRE_RESTITUCION_LEDGER_V81.md). Las limitaciones de r250 anteriores permanecen como registro histórico; ver checkpoint/matriz vigentes. No autoriza despliegue ni acredita custodia o estabilidad productiva.
