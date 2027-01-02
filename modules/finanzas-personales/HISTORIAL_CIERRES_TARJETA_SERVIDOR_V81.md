# Historial propio de cierres de tarjeta sin diario local — r221

Corte: 5 de diciembre de2026, Colombia. Un bloque funcional de consulta y recuperación de referencias: cierres del servidor paginados/verificados y accesibles desde el recibo original, sin exigir el diario local ni enviar escrituras. Mirar el historial no confirma una intención pendiente.

## Estado e instrucciones revisados

HEAD real #389 `e5067deaeeda87dca6a8e516a110287f7955040c`, árbol `04ee521163df25909e53311ddf09b2c06603454e`, igual al índice local. Rama integration/fp-hormiga-clasificacion-credito-v81; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR abierto/no fusionado. #407 es issue abierto, cuerpo/cuatro comentarios revisados sin evidencia independiente nueva. Actions REST del HEAD sin filtro de evento devuelve total_count:0/workflow_runs:[]. No es CI verde; causa no demostrada.

Revisados README raíz/módulo, matriz/r220, ciclo/recibos/cierres, diario/transporte/interfaz y fixtures. Sin AGENTS.md en checkout; aplican instrucciones del usuario. Fecha/importe/conciliación estrictos de gastoInteligentePersonal ya implementados según antecedentes; no se repiten como trabajo nuevo.

Plan completado: endpoint GET de cierres propios con cursor vinculado a prefijo/original; verificación de cadena completa y fuentes en snapshot; vista desde recibos del servidor sin diario local; reutilizar validador de cierre sin instanciar diario; probar paginación, aislamiento, fallos e integración sin cambios financieros.

## Criterios de aceptación y resultados

| Criterio | Implementación y evidencia |
| --- | --- |
| Recuperación de referencias | Desde historial de recibos del servidor, botón Consultar cierres sin aplicar. Nueva región muestra clave, fecha de cierre, motivo de decisión, tipo/motivo de intención y hash; funciona con almacenamiento local vacío, sin diario de ciclos instalado. No recrea una intención ni fecha local desconocidas. |
| Propietario y original | GET /tarjetas/compras o pagos/ciclo/:originalSolicitudId/cierres usa JWT para propietario, solo admite query cursor y exige recibo original/fuentes propios. listarCierres filtra original/tipo después de verificar cadena propia.404 ajeno no entrega historial. |
| Página acotada | Máximo5 filas, anticipación6, orden SECUENCIA_ASC, respuesta FP_HISTORIAL_CIERRES_TARJETA_V1. Metadatos soloLectura:true, afectaCaja:false, autorizaGasto:false, certificaEstadoActual:false, instantaneaEntrePaginas:false. No devuelve contexto privado de auditoría. |
| Cursor de prefijo | Cursor base64url canónico FP_CURSOR_CIERRES_TARJETA_V1 vincula usuario/original/tipo/hash de recibo, límite y hash de prefijo, última secuencia/hash entregados. Nuevos cierres se ven desde inicio, no se mezclan en continuación. Cursor de otro dominio/usuario/original/tipo o campos inválidos rechaza400; prefijo/referencia contradictorios409. Es referencia comprobable, no firma ni autorización. |
| Integridad antes de devolver | Reutiliza cargar/Cierre.leer: fuentes originales, cadena financiera, cadena completa de cierres y cabeza. Daño/truncamiento incluso fuera de primera página, índices/TTL inseguros o fallo de sesión rechazan sin devolver una página parcial ni reparar. Mantiene límites1000 cierres/16MiB,64KiB por recibo y maxTimeMS por lectura r219. |
| Interfaz rigurosa | Valida metadatos, fuente original, secuencia creciente/única, límites y cada recibo con el mismo validarCierre usado por el diario. Se expuso validador puro y se agregó comprobación de estructura estricta de solicitud. Representa texto con nodos/textContent, sin HTML de motivos. |
| Sesión y paginación | Avance pendiente no se duplica; nueva consulta reemplaza revisión anterior y una respuesta tardía no repinta ni habilita cursor ajeno. Limpiar/cambiar sesión retira vista/cursor y descarta respuesta vieja. Fallo retira lista parcial y exige volver a consultar desde original. |
| Sin resolver pendientes | La vista no llama confirmar, prepararCierre, alCambiar ni POST. Una intención local de la misma clave continúa bloqueada hasta su GET de confirmación y acuse conservado por el flujo r220. No hay sincronización implícita ni eliminación de originales. |
| Integración operativa | HTTP private/no-store, errores internos genéricos; nueva región/controles únicos y avance inicialmente deshabilitado. HTML/diario/tarjetas/entrada versionados20261205-historial-cierres-v81. No cambia modelos, índices, roles ni backupV38. |

## Pruebas ejecutadas

- Trece pruebas nuevas en test/finanzas-personales/tarjetaHistorialCierres.test.js: vacío/COMPRA/PAGO y5+2, prefijo con nueva inserción, cursores inválidos/ajenos, cadena dañada fuera de página/truncamiento/cierre de sesión, separación entre originales, UI sin diario por GET, pendiente local intacto, DTO adulterado, doble avance/respuestas reemplazadas/sesión, handlers y HTML, endpoint con servicio real y rechazo temprano por índices/TTL.
- Dirigidas: node --test test/finanzas-personales/tarjetaHistorialCierres.test.js test/finanzas-personales/tarjetaHistorialCiclo.test.js test/finanzas-personales/tarjetaHistorialServidor.test.js test/finanzas-personales/tarjetaCierreDiarioInterfaz.test.js test/finanzas-personales/cierreCicloTarjetaPersonal.test.js:66 aprobadas,0 omitidas/fallos/cancelaciones;4368.232833ms.
- Módulo:2369 casos,2360 aprobados,9 omitidos,0 fallos/cancelaciones;25379.582075ms.
- npm run ci:personal:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones;2521.789428ms.
- Sintaxis de servicios/rutas/JS/helper y git diff --check aprobados. Una regresión de interacción que seleccionaba botón por posición se ajustó a su texto explícito al incorporar nueva acción; mantiene la prueba de navegación financiera anterior.
- Helper autenticado tarjetaControlAutorizado ampliado con historial propio, rechazo ajeno y conservación de fuentes/control/BSON de cierres; marcador FP_HISTORIAL_CIERRES_TARJETA. Preparado, NO ejecutado contra Mongo en esta revisión.

Pruebas ejecutadas con servicios, handlers, validadores y componentes reales usando Mongo/DOM/red simulados. No acreditan JWT real end-to-end, replica set, permisos físicos, navegador/dispositivo ni Render.

## Conservación, límites y compatibilidad

El historial únicamente lee. No crea, modifica o borra fuentes, cierres, cuentas, caja, decisiones, recibos o diario local. Permite conocer cierres que sí llegaron al servidor si se perdió la pestaña; no puede recuperar una intención que nunca llegó al backend y cuya copia local se perdió. No inventa cuerpo, fecha o aplicación faltantes.

Cada página usa snapshot propio y verifica el prefijo. No es una instantánea global entre páginas ni certificación de saldo/estado actual, historia completa o custodia independiente. No oculta errores de otras referencias del mismo usuario para devolver un prefijo aparentemente sano. maxTimeMS limita lecturas individuales, no duración total.

El navegador comprueba estructura/referencias y hash informado, no la cadena privada ni firma de auditoría del servidor. La misma función de validación es reutilizable sin acceso a almacenamiento; clientes con recursos anteriores que no expongan ese validador deben fallar cerrados y actualizarse como conjunto. La aplicación pública de ciclos financieros continúa sin habilitarse.

Persisten CI exacta sin ejecuciones y Mongo autorizado según evidencias/MONGO_ARRANQUE_LOCAL_R172.json (Operation not permitted; sin repetir ni eludir), #407/custodio/anclas/auditoría independientes reales, backup durable/retención/acceso/llaves y restore aislado-RPO/RTO reales, roles/índices/validadores físicos, históricos/migración, seguridad/concurrencia/carga/dispositivos y compatibilidad Node20/Render. Gates intactos; sin certificación externa ni garantía absoluta.

## Publicación y checkpoint

Código publicado `99b86e53a55585bc060b1cbbc8f7c6cb649d593b`, árbol `5227f66625c6c098685de2b437ed67b30b2eb155`, padre `e5067deaeeda87dca6a8e516a110287f7955040c`. Doce rutas personales; árbol remoto igual a git write-tree local. Publicación expected_sha/force:false. Actions REST del SHA de código sin filtro de evento, 5 de diciembre de2026 a las04:57:23 Colombia: total_count:0/workflow_runs:[]. No hay CI verde verificable; causa no demostrada. Checkpoint documental hijo conserva este plan/evidencia/siguiente paso sin insertar su propio hash; obtenerlo del HEAD de #389. Solo GitHub personal; sin merge feature/main, Empresarial/Blushéa, Render, datos reales o costos nuevos.

## Siguiente paso recuperable

Revisar HEAD/base/instrucciones/CI. Continuar recuperación explícita de referencias/constancias desde servidor sin fabricar intenciones locales desconocidas, y verificar flujos completos con ensayos preparados en Mongo autenticado y navegador/dispositivos cuando haya acceso. Revisar recuperación posterior a cuarentena y compatibilidad de escritores. Obtener evidencia independiente #407, backup-restore e informe final antes de aceptación global, integración y despliegue. Tarea activa con trabajo independiente pendiente; continuidad sujeta a servicios/próximas ejecuciones.
