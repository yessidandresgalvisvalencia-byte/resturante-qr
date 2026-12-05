# Cierre de intención de tarjeta en diario, interfaz y copia — r220

Corte: 5 de diciembre de2026, Colombia. Un bloque funcional que integra el recibo de backend r219 al flujo del usuario: consulta primero, confirmación explícita, decisión persistida antes de POST y acuse verificado/conservado antes de resolver la intención. No autoriza despliegue final.

## Estado, instrucciones y plan

HEAD real #389 `b6c05a34eb2ab416239a5707b01782f42204606b`, árbol `9d99ab3d44f84124653d6f32908019fff3129086`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado; #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento: total_count:0/workflow_runs:[]. No es CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz e informe r219, diario/copia/interfaz/transporte de tarjeta, control genérico y pruebas. Sin AGENTS.md en checkout; aplican instrucciones del usuario. gastoInteligentePersonal ya exige fechas/importe/conciliación estrictos según antecedentes; no se repite como trabajo nuevo.

Plan completado: aceptar y vincular recibo de cierre conservando originales; persistir decisión estable; agregar acción visible por intención pendiente; proteger transporte real con verificación del diario; mantener incertidumbre ante fallos y verificación del importado; comprobar integración con servicios y copia cifrada reales usando persistencia/DOM simulados.

## Criterios de aceptación y evidencia

| Criterio | Resultado |
| --- | --- |
| GET antes de cerrar | Botón Solicitar cierre sin aplicar consulta el recibo de la misma clave/original antes de cualquier POST. Si existe recibo financiero o cierre, valida/conserva y termina sin enviar cierre. Solo404 permite proponer cierre: no resuelve ni libera por sí solo.503, respuesta inválida o recibo conservado que ahora falta impiden cerrar. |
| Consentimiento específico | Motivo de8–240 caracteres, confirmación que identifica intención/original y aclara ausencia de pago/autorización de gasto. Cancelar no persiste decisión ni envía POST. La acción no aplica anulación/restauración financiera. |
| Decisión anterior al envío | prepararCierre conserva cuerpo exacto y huella en cierreOriginal/cierreHuella dentro de la entrada, con readback y control de sesión/raíz. Usa tipo/body de solicitudOriginal y la misma clave; no crea otra intención ni cambia monto, motivo original, versión o referencia. Un motivo distinto al reintentar no reemplaza la decisión conservada. |
| Transporte con guardia propia | api reconoce únicamente POST de la ruta de cierre, exige bandera privada y verificarCierre del diario para propietario/clave/ruta/cuerpo exactos antes de fetch; consume la bandera y retira recomendación anterior. No crea un segundo pendiente genérico porque la intención y decisión ya están en el diario específico. Otros endpoints conservan su control; sin decisión/confirmación o con ruta/body distintos no hay envío. |
| Acuse vinculante | validarCierre exige versión FP_CIERRE_CICLO_TARJETA_V1, dueño/clave/original/tipo/hash original, solicitud completa, decisión/flags noAplicada/afectaCaja/autorizaGasto/certificaEstadoActual, secuencia/hash/formato de fecha coherentes. Decisión local existente debe coincidir. No interpreta cierre como recibo financiero ni inventa deltas. |
| Resolver solo tras conservar | confirmar valida recibo y persiste original serializado/huella con lectura de vuelta. Mantiene solicitudOriginal, referenciaOriginal y decisión; no borra entrada. Lista distingue cerrada sin aplicar de recibo financiero. Si otra aplicación ganó la carrera, conserva el recibo financiero que devuelve backend, sin registrar otra aplicación ni afirmar cierre. |
| Errores y reintentos | Fallo de almacenamiento de decisión impide POST. Si falla guardar acuse después de commit, la intención/decisión permanecen recuperables; GET posterior resuelve sin otro cierre. Pérdida de respuesta tampoco libera automáticamente. Doble clic no duplica envío; token/revisión descartan resultados tardíos de otra sesión. |
| Copia y recuperación | Copia cifrada existente incluye decisión y recibo sin reescribir originales. Recuperar pendiente conserva decisión/clave; importar un cierre terminal bloquea hasta GET propio y coincidencia exacta con el recibo guardado. Reimportar misma copia no reabre ni reinicia verificación. conserva compara también decisión previamente conservada. |
| Compatibilidad y seguridad visual | Entradas V1 anteriores sin los dos campos opcionales siguen legibles; campos de decisión parciales/alterados fallan cerrados. Representación con nodos/textContent y motivo etiquetado, sin HTML interpretado. JS principal/diario/tarjetas versionados20261205-cierre-ciclo-tarjeta-v81. |

## Pruebas ejecutadas

- Once pruebas nuevas en test/finanzas-personales/tarjetaCierreDiarioInterfaz.test.js. Incluyen clic del botón y motivo del DOM simulado, backend de cierre real, almacenamiento fallido, GET404/503/inválido, aplicación previa, respuesta perdida, recibo adulterado, copia cifrada/exportación/importación y revalidación, sesión/doble clic y api real ejecutado en VM. El adaptador DOM se amplió con setAttribute para comprobar etiqueta de motivo.
- Dirigidas: node --test test/finanzas-personales/tarjetaCierreDiarioInterfaz.test.js test/finanzas-personales/tarjetaDiarioCiclo.test.js test/finanzas-personales/tarjetaCopiaDiarioCiclo.test.js test/finanzas-personales/cierreCicloTarjetaPersonal.test.js:53 aprobadas,0 omitidas/fallos/cancelaciones;3615.317141ms.
- Módulo:2356 casos,2347 aprobados,9 omitidos,0 fallos/cancelaciones;23636.062734ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2614.378546ms.
- Sintaxis de tres scripts de producto, test nuevo y git diff --check aprobados. Regresiones de HTML conservan controles/orden y comprueban versiones nuevas.
- Pruebas ejecutan servicios, transportes, diario y cifrado reales con Mongo/DOM/red simulados; no son ensayos de navegador físico, replica set, privilegios reales, despliegue o custodia independiente.

## Conservación, compatibilidad y límites

La entrada solo agrega decisión y acuse; conserva textos originales de intención/referencia y marcas de copia. No hay removeItem, purga, limpieza de datos, borrado de documentos, reparación ni reenvío automático financiero. SessionStorage es temporal: descargar copia no prueba retención durable ni backup independiente. Cerrar una intención no paga/cancela un préstamo ni cambia caja/deuda/cupo. Resolver ese pendiente no certifica Disponible Hoy: demás pendientes y lecturas siguen sus validaciones.

Los dos campos opcionales amplían el diarioV1 sin reescribir entradas anteriores. Un cliente viejo que rechace campos/recibos nuevos debe fallar cerrado; no se certifica mezcla de versiones. Coordinar HTML/JS/diario/backend al despliegue final. El formato cifrado portable y respaldo de MongoV38 no cambian en este bloque. Las huellas locales detectan ciertos cambios, no sustituyen firma/custodia independiente ni protegen un runtime/origen comprometido.

La guardia del transporte no desactiva el control global: solo el cierre de intención usa su diario específico, previamente persistido y verificado. Ningún errorHTTP confirma o elimina ese pendiente. El recibo público se vincula por estructura/referencias y hash informado; el navegador no reproduce la cadena privada de auditoría de Mongo ni acredita autenticidad frente a servidor comprometido.

Falta historial consultable de cierres del servidor para recuperar referencias si se pierde el diario local, además de ensayos físicos. Se puede consultar la misma clave conservada; no se inventan intenciones que nunca llegaron al backend. La aplicación pública de ciclos financieros sigue sin habilitarse.

Persisten CI exacta sin runs y Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir ni eludir), #407/custodio/anclas/auditoría independientes reales, backup durable/retención/acceso/llaves y restauración aislada-RPO/RTO reales, roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga/dispositivos y compatibilidad Node20/Render. Gates intactos; sin certificación externa ni garantía absoluta.

## Publicación y checkpoint

Código publicado `d1e27f1be11aa2382030e48d44c2e29fa7c22974`, árbol `e33a3e7c2b8e0b32d4661130dad07210ba146760`, padre `b6c05a34eb2ab416239a5707b01782f42204606b`. Once rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las03:50:54 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva plan/evidencia/siguiente paso sin insertar su propio hash; consultar HEAD de #389. Solo GitHub personal; sin merge feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Revisar HEAD/base/instrucciones/CI. Agregar historial propio de cierres del servidor, paginado/verificado y accesible sin diario local; nunca confirmar una intención por estado general ni sustituir clave/solicitud perdida. Completar ensayos preparados en Mongo autenticado y navegador/dispositivos (cierre, almacenamiento, pérdida de respuesta, importación y cambio de sesión) y evidencias independientes #407/backup-restore antes de aceptación global, integración o despliegue. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
