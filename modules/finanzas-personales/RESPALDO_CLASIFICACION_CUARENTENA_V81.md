# Cobertura clasificada y restauración en cuarentena — r198

Corte: 4 de diciembre de 2026, Colombia. Un bloque funcional de respaldo y recuperación segura: clasifica los modelos personales pendientes, amplía el manifiesto y evita que datos restaurados reactiven accesos, derechos o una cola de salida automáticamente. No pone una base recuperada en producción.

## Estado inicial y alcance

PR #389 abierto/no fusionado: HEAD real `5b22889c986dc2e1280d40a7b06ac65595603fff`, árbol `da8eff2abd803d598aead7b6d1b6646070a11255`; rama `integration/fp-hormiga-clasificacion-credito-v81`, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`. Índice inicial idéntico al árbol remoto. GitHub informa mergeable:false; revalidar antes de cualquier integración. No se presupone vigente649ccda.

Instrucciones raíz/módulo, matriz y checkpoint r197 revisados; sin AGENTS.md encontrados en checkout/ancestros. #407 es issue abierto, cuatro comentarios revisados, sin evidencia nueva de cierre. Actions REST del HEAD sin filtro de evento devuelve cero ejecuciones; causa no demostrada. Fechas/condiciones estrictas de gastoInteligentePersonal ya constan resueltas en antecedentes, sin repetir trabajo.

Plan ejecutado: revisar los15 modelos fuera del manifiesto V36, conservar los14 persistentes y excluir explícitamente el token efímero de recuperación de contraseña. Impedir omisiones nuevas mediante clasificación obligatoria antes de abrir la base de captura. Restaurar identidades, suscripciones, sincronización de derechos y Outbox en nombres de cuarentena, conservando sus BSON e índices. No borrar ni transformar fuentes.

## Criterios y resultado

| Criterio | Implementación y evidencia |
| --- | --- |
| Cobertura explícita del módulo | V37 contiene67 colecciones. Los68 modelos declarados quedan clasificados:67 copiados y uno efímero excluido. Se añaden progreso, decisiones, deduplicación de eventos, feedback, identidad, datos de mercado/macro, notificaciones, perfil/preferencias, recomendaciones/reportes, suscripciones y sincronización de derechos. |
| Nada nuevo se omite por defecto | politicaRecuperacionPersonal verifica registro de modelos frente a manifiesto/excepción. Modelo nuevo, nombre desconocido/duplicado, omisión o inclusión del token excluido rechazan captura antes de db/sesión. La excepción exige modelo de reset conocido y su TTL expiraEn=0. Sigue vigente la cobertura de historial protegido de r197. |
| Preservación de originales | Captura raw BSON y cifrado AES-GCM existentes, sin recalcular montos, alterar preferencias, migrar identidad ni modificar contraseñas/tokenVersion. Conserva fechas, hashes, permisos declarados y estado de cola como datos de la copia, sin activarlos. |
| Acceso y efectos no se reactivan | fin_identidades_personales, fin_suscripciones, fin_entitlement_sync y fin_outbox_personal se restauran en __gruk_cuarentena_ seguido del nombre original. Sus namespaces de aplicación quedan ausentes en destino vacío. Ningún mensaje se publica ni se ejecuta un login/cobro desde la copia. |
| Excepción efímera limitada | fin_reset_tokens_personales no se copia ni restaura: un token de recuperación usado/expirado no debe revivir. No se elimina la colección ni sus documentos del origen; se mantienen intactos. No se excluyen por esta regla contraseñas, identidad o decisiones persistentes. |
| Estado operativo inequívoco | Tras verificar bytes/índices, guard queda VERIFICADO_EN_CUARENTENA y resultado incluye habilitaProduccion:false, requiereRevisionOperativa:true y mapa origen/destino. Fallos mantienen INCOMPLETO; repetir sobre destino ocupado no sobrescribe ni limpia. No hay función de promoción automática. |
| Compatibilidad de archivos | V1–V36 mantienen manifiesto y lectura exactos (V36:53). V37 exige67 y rechaza un archivo incompleto o etiquetado como versión incorrecta. La cola de archivos antiguos también se restaura en cuarentena: cambio operativo de seguridad, sin cambiar bytes del archivo ni inventar datos ausentes. |

La clasificación e inventario están en politicaRecuperacionPersonal.service.js y [evidencias/ALCANCE_RESPALDO_R198.json](evidencias/ALCANCE_RESPALDO_R198.json). El inventario es estático del código del módulo, no una consulta física de todas las colecciones de producción ni prueba de cobertura completa de la base.

## Pruebas y evidencia

Desde raíz del repositorio:

- node --test test/finanzas-personales/recuperacionCuarentenaPersonal.test.js test/finanzas-personales/respaldoTarjetaPersonal.test.js test/gruk/respaldo-financiero-personal.test.js —52/52 aprobadas,0 omisiones/fallos/cancelaciones;1577.981345ms. Ocho pruebas nuevas de clasificación/captura/restauración y fallos.
- node --test test/finanzas-personales/*.test.js —2184 casos:2175 aprobados,9 omitidos,0 fallos/cancelaciones;24553.511617ms.
- npm run ci:personal —349 aprobadas,4 omitidas,0 fallos/cancelaciones;3211.294449ms.
- node --check de servicio/política/helpers y git diff --check aprobados.

Driver simulado ejecuta restaurador real, con BSON e índices del esquema de las colecciones de prueba; verifica índices únicos de email/eventId, namespaces aislados y ausencia de tokens, rechazos previos a DB, cola pendiente conservada sin publicar, fallo al insertar/releer en cuarentena y rechazo de sobrescritura. Conserva vectores de compatibilidad V1–V36. Datos y credenciales de los casos son sintéticos. Estas pruebas no son una restauración MongoDB física ni una auditoría externa.

El fixture respaldoFinancieroAutorizado prepara FP_RECUPERACION_CUARENTENA_V37: contraste de bytes de los cuatro destinos, fuentes intactas, ausencia de namespaces activos/tokens y marca no productiva. NO ejecutado aquí. No se alteran workflows, umbrales ni gates para simular preparación.

## Límites de operación y de cobertura

No se modificó una base real ni se llamó a Render. Restaurador sigue limitado a loopback:27018, base nueva dedicada y fuera de NODE_ENV=production, con credencial de ensayo separada. Crea un destino aislado; no borra fuentes, no sobrescribe una base ocupada y no limpia un destino parcial.

La copia ahora contiene hashes de contraseña y datos personales como BSON cifrado. Requiere acceso restringido al archivo y llave independiente; la separación real de operadores/llaves, retención durable y custodio no se han acreditado. No se imprimen hashes, correos ni credenciales en los informes de prueba. Una restauración verificada en cuarentena no es una aplicación utilizable ni un mecanismo de recuperación de cuenta: falta un procedimiento operativo autorizado para recuperar acceso, revocar sesiones/restablecimientos antiguos, validar derechos actuales y reconciliar la cola con consumidores/fencing e idempotencia antes de cualquier promoción. No promover automáticamente esos namespaces ni reducir esa revisión a renombrarlos.

Los formatos viejos no contienen los modelos añadidos y no se completan con datos inventados. Su cola se aísla aunque antes se restaurara al nombre activo; consumidores/operadores deben contemplar este cambio al ensayar recuperación. Fuentes financieras conservan su namespace y sus bytes; los cuatro namespaces operativos aislados se informan explícitamente.

La clasificación abarca únicamente modelos declarados del módulo. Colecciones no modeladas, otros repositorios/productos y secretos de entorno/infraestructura siguen fuera de esta prueba. No se afirma respaldo íntegro de toda la base ni recuperación garantizada. Persisten límites5000 documentos por colección/16MiB y rechazo de TTL en colecciones incluidas; un exceso falla, no recorta ni elimina. No se aumentó capacidad ni se contrató almacenamiento.

Continúan CI exacta sin ejecuciones, Mongo autorizado (evidencias/MONGO_ARRANQUE_LOCAL_R172.json: Operation not permitted, sin repetir/eludir), permisos reales/índices/credenciales separadas, #407/custodio/anclas/auditoría independientes, backup durable y restauración con métricas reales RPO/RTO, históricos/migración/seguridad/concurrencia/dispositivos/carga y compatibilidad Node20/Render. Clasificar modelos no cierra esas obligaciones.

## Siguiente paso recuperable

Definir y probar el procedimiento autorizado de habilitación posterior a recuperación sin reactivar sesiones, derechos obsoletos ni eventos ya procesados. Ejecutar restauración real en Mongo autorizado y comprobar catálogo físico/retención/llaves. Continuar cierre explícito de solicitudes de ciclo no aplicadas u obsoletas, con exclusión atómica frente a aplicación y recibo recuperable; revisar Outbox antes de admisión pública. Obtener CI del SHA exacto y evidencia real de #407 antes de aceptación final.

Sin merge a feature, cambios en main/Empresarial/Blushéa, despliegue Render, datos reales ni costos nuevos. Tarea activa; continuidad sujeta a disponibilidad de próximas ejecuciones y servicios.

## Publicación verificable

Código publicado el 4 de diciembre de 2026 a las05:54:20 Colombia: `a72d37c28ef76d95b6151b705c22ef155d437828`, árbol `ad12674a4201af32160a7ec0414b99ff79ddf4e5`. Diez archivos del lote coinciden con el árbol del índice local; commit hijo directo de `5b22889c986dc2e1280d40a7b06ac65595603fff`, ref actualizada sin force y con expected_sha. PR #389 permanece abierto, base `feature/finanzas-personales` en `652126a03f19fbec3c529cad1e84bff11cd3699e`.

Actions REST del SHA publicado, sin filtro de evento: `total_count:0`, `workflow_runs:[]` a las05:54:20 Colombia. No hay CI verde del lote; causa de ausencia sin demostrar. Esta documentación se publica como checkpoint hijo del código, conservando el mismo alcance. Su SHA se obtiene en HEAD del PR y su padre identifica el código probado. Antes de continuar, verificar HEAD/árbol/CI y pendientes nuevamente; no asumir que estas observaciones siguen vigentes.
