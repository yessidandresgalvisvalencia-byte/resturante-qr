# Fases durables de archivo de cierres — r293

## Checkpoint vigente r293 — 18 de diciembre de 2026, Colombia

**Publicado y verificado en GitHub; sin merge ni Render.** Fuente0092e8ef9e2f94d19e2a423b0d83263b3db44156, árbolcd185407abb4e76fd5ddb79a3117c39cc3ec0d54, padre2cf701005523737bef938a3d61aa61c9823e24dd. PR389 OPEN/unmerged hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e; publicación expected_sha/force=false y árboles cotejados. Solo Personal, sin main/Empresarial/Blushéa/dependencias nuevas.

Un bloque completo de protección del archivo existente: antes del acuse rechaza catálogo vacío sin índice posterior, índice sin decisión persistida y marca pendiente no canónica. Replay exige rotación global completa/estable a través de awaits; no acredita archivo viejo mientras otro está pendiente. Conserva parciales/originales sin repararlos ni restaurar catálogo antiguo; replay completado no vacía datos nuevos o catálogo explícitamente reincorporado. No cambia formatos/orden/gates/cotas/timeouts.

40 casos nuevos; matriz exhaustiva32 estados (7 válidos/25 rechazados sin cambios), cinco fallos de escritura ignorada, marca alterada/replay durante otro parcial/cambio durante digest.156/156 dirigidos; módulo local3642:3633 aprobadas/9 omitidas/0 fallos (48121.398075ms); ci:personal349/4/0 (3189.121059ms). Omisiones no cuentan como aprobación.

**CI fuente exacta verde12/12**, intento1: [V81 50243592279](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50243592279) y [Seguridad 50243592300](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50243592300), ambos success. CI módulo3633/9/0 (130153.959552ms), núcleo85/85, contratos61/61, ci:personal349/4/0 (3551.99825ms). npm producción0 alertas conocidas/desarrollo2 moderadas pendientes.

Mongo autorizado117/117 (82107.354432ms): JWT/recibo HTTP del fixture; tres fases incoherentes rechazadas sin reparar,0 GET/POST añadidos, fuentes/BSON tras cierre intactos. Backend33/33 (91829.379106ms),70 eventos/32 terminados/max2/0 pendientes-error-cancelados/sin aborto-emisión fallida, FIN91370.705393ms ante120000 intacto. Variaciones de tiempos no prueban mejora causal, estabilidad ni SLO.

Chromium18/18 (101452.161875ms)390/768/1440, tres fases incoherentes rechazadas por ancho en copias aisladas sin alterar fuentes; cuotas/recarga/replay/datos nuevos conservados,0 GET recibos/0 POST. Red interceptada separada de HTTP/JWT/Mongo; no físico/Safari/manual. Artefacto17203340770/8657849bytes/70 archivos descargado y ZIP SHA256fb741277b1bd7054a4ba5c63f0b51d65c7749fe77a8bb32283e773582995aa4b cotejado; vence2026-12-25T06:55:28Z. No cambió interfaz visual; no se reutilizan capturas anteriores como aprobación nueva. Retención CI no es custodia independiente.

**Escritor V2 sigue bloqueado.** No se habilita desde preparación/acuse ni se retira guardia. Siguiente: consumir preparación r292 con GET propios nuevos en cada inicio/reanudación, mantener bloqueo financiero en parcial y renovar guardia C1 por controlador normal tras finalizar; validar todas las fases/cuotas/sesión/concurrencia/aislamiento antes de habilitarlo. [Informe/criterios/límites](FASES_DURABLES_ARCHIVO_CIERRES_V81.md), [SHA/evidencias/siguiente paso](evidencias/FASES_DURABLES_ARCHIVO_CIERRES_R293.json).

#407 issue OPEN/cuatro comentarios sin evidencia independiente nueva, --enforce exit1. Custodio/anclas reales, backup completo independiente-retención-accesos-llaves-restauración aislada-RPO/RTO productivos, roles/índices/validadores/separación admin-app, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final pendientes. Última lectura Render r291: sin workspace confirmado; no se elude ni se afirma producción actual revalidada. Sin datos reales, borrados/migraciones/restauraciones productivas, instalaciones locales Mongo/Chromium, servicios/costos nuevos. Fechas/compra estricta ya cubiertas, sin repetir. Tarea activa, sujeta a límites de ejecución/conexión.


18 de diciembre de 2026, Colombia. Alcance exclusivo Personal. HEAD de entrada `2cf701005523737bef938a3d61aa61c9823e24dd`, árbol `0b48da006f5441c445f2bed9ff0c0e182bc13c7f`; PR389 abierto/sin fusionar hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. CI de entrada50215443092 success. #407 es issue abierto, cuatro comentarios históricos; no hay nueva evidencia independiente. No hay AGENTS.md físico en este checkout; se aplican instrucciones suministradas y documentación versionada.

## Problema corregido y comportamiento

El escritor existente podía completar un parcial con catálogo vacío antes de conservar índice, o con índice posterior sin decisión persistida. También normalizaba una marca pendiente no canónica y podía devolver replay exitoso de un archivo viejo mientras la rotación global más reciente estaba pendiente. Ahora rechaza esas contradicciones conservando los datos observados, sin reconstruir o restaurar catálogo desde una copia antigua.

Antes del acuse solo acepta prefijos del protocolo existente: marca → decisión → índice → catálogo vacío → acuse. No cambia formato ni orden de escritura. Cada readback anterior sigue exigido. Un acuse completo exige además verificar la rotación global y conservar esa guardia a través de los awaits del replay. Si otra rotación está pendiente, debe resolverse su mismo plan antes de repetir el archivo viejo. No agrega autorización mediante flags.

Un archivo ya completado puede coexistir con nuevos datos activos o con un catálogo explícitamente reincorporado: replay valida constancias/copias/global y no escribe ni vacía ese catálogo. La matriz distingue esa situación de un parcial sin acuse. No se declara corrupción por la sola presencia de datos después del acuse.

## Criterios y evidencia

| Criterio | Evidencia local | Límite |
| --- | --- | --- |
| Orden durable completo | Matriz de32 combinaciones marca/decisión/índice/catálogo vacío/acuse:7 aceptadas,25 rechazadas sin cambios | Presencia y literales sobre fixtures sintéticos; no prueba tolerancia a atacante que reescriba todo coherentemente |
| Reanudación ante cuota | Fallos antes/después existentes y5 nuevos de escritura ignorada; recarga conserva mismo archivo/revisión | Mutex por adaptador, no ACID/CAS entre escritores no cooperativos |
| Replay con nuevas fuentes | Mantiene datos activos, permite archivo siguiente; rechaza replay viejo durante otro pendiente | No habilita gasto ni certifica servidor desde estado cliente |
| Metadatos/sesión | Marca pendiente no canónica y cambio externo durante digest rechazados sin reparación | No detecta cambio y restauración entre observaciones |
| Integración |156/156 dirigidas,40 nuevas; módulo3642:3633 aprobadas/9 omitidas/0 fallos,48121.398075ms | CI exacta verde12/12; Mongo/Chromium locales no instalados ni iniciados |
| HTTP/JWT/Mongo y Chromium | Casos añadidos al fixture autorizado y al browser existente:3 fases incoherentes rechazadas sin cambios;0 GET/POST añadidos | CI Mongo117/117, backend33/33, Chromium18/18; datos sintéticos, no producción/dispositivos físicos |

Pruebas: test/finanzas-personales/fasesDurablesArchivoCierresV81.test.js y regresiones archivadoCatalogoCierresV81/archivadoRecuperadoV1V81/preparacionArchivoRecuperadoV2V81. Implementación en public/finanzas-personales-cierre-base-portable-v81.js; recurso HTML20261218-fases-archivo-r293. Código/UI y helpers Personal, sin dependencias ni gates alterados. Métricas/resultados/SHA de publicación en evidencias/FASES_DURABLES_ARCHIVO_CIERRES_R293.json y continuidad.

## Alcance pendiente y siguiente paso

Este bloque cierra la validación de fases del escritor actual; **no implementa ni habilita el escritor de cuarentena V2**. Su guardia continúa rechazando V2 y las pruebas previas lo exigen. Retoma/preparación r292 intactas. No es backup independiente ni garantiza recuperación al cerrar la pestaña.

Próximo bloque: consumir preparación r292 para escritor V2, cotejos GET propios nuevos en cada inicio/reanudación, fases durables ligadas a propietario/revisión/origen/plan, bloqueo financiero durante parcial y guardia C1 renovada solo mediante controlador normal después de terminar. No reutilizar guardia que captura catálogo/rotación anterior, no restaurar catálogo antiguo sobre datos nuevos, no usar acuse como autorización. Ensayar cuota/readback/sesión/concurrencia/aislamiento/corrupción antes de habilitarlo.

#407 permanece abierto: custodio/anclas independientes reales, backup completo independiente/retención/acceso/llaves/restauración aislada/RPO-RTO reales, roles/índices/validadores/separación admin-app productivos, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final. --enforce debe seguir bloqueando. Última lectura Render r291: sin workspace seleccionado; no se elude ni se afirma salud/live/configuración actual. Sin merge, Render, migraciones, borrados, restauración productiva, datos reales, servicios o costos nuevos. Tarea activa, ejecución sujeta a límites de conexión/servicio.
