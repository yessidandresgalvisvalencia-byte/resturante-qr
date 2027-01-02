# Cotejo y planificación por lote para 100 referencias — r295

## Checkpoint vigente r295 — 18 de diciembre de 2026, Colombia

**Publicado y verificado en GitHub; sin merge ni Render.** Fuente `1f0a5f95a63ad2447f0021d4f1858a63fdf34e58`, árbol `04cc80153290102a5fdbc551936b633e4c288833`, padre `47dcf0394b511f1b113d771bfcc5d77d0c0c04cd`. PR389 abierto/sin fusionar, base feature/finanzas-personales/652126a03f19fbec3c529cad1e84bff11cd3699e; publicación con expected_sha/force=false y árbol local/remoto idéntico. Instrucciones y #407 revisados; issue abierto, cuatro comentarios, sin evidencia independiente nueva.

Un bloque de cotejo por lote: C1 global antes/después y cada recibo propio, invalidación privada antes de GET, generación por dueño/token, fallo sin permisos parciales y respuesta tardía sin restaurar autorización. Botón de consulta por lote, archivo V2 y reactivación normal integrados. Planificador de solo lectura produce los mismos bytes/orden/huella que el anterior; guardia reutiliza únicamente análisis del catálogo literal idéntico y sigue cotejando todas las fuentes/sobres/constancias/prefijos. No equivale a CAS entre escritores no cooperativos ni defensa frente a XSS/admin.

45 casos nuevos aprobados. Local módulo3771 aprobadas/9 omitidas/0 fallos; ci:personal349/4/0. CI módulo3771/9/0 (143342.139561ms), núcleo85/85, contratos61/61 y ci:personal349/4/0. Ensayo100 CI completa en22606.200401ms:3 validaciones completas de cotejo más cada recibo,200 GET de cotejo/reactivación,104 GET de archivo con4 esperas simuladas,0 POST y originales literales. Red en memoria; no es carga/latencia productiva ni mejora causal controlada.

CI [V81 50261798817](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50261798817): intento1 aprobó7/8jobs. Mongo permisos155022068512 agotó180000ms:117 tests/112 aprobados/3 fallos/2 cancelados/0 omitidos (180685.428611ms); backup aislado cancelado y posteriores no iniciados. El recorrido nuevo sí respetó1 HTTP429/56000ms de espera/5 GET físicos/0 POST agregado, pero no convierte el job en verde. Backend no ejecutado en ese intento. Se solicitó solo reintento fallido del mismo SHA, sin cambios de código, cuotas, reloj, timeout ni omisiones. Reintento2 success8/8 del mismo SHA: Mongo117/117,0 fallos/cancelaciones/omisiones (174530.734071ms); backend33/33,0 fallos/cancelaciones/omisiones (114644.706189ms). Diagnóstico70eventos/32TERMINADO/max2/0 pendientes-error-cancelados/sin aborto ni emisión fallida, FIN113947.090667ms frente a120000 intacto. Quedan unos5–6s de margen por suite; la variación no está corregida causalmente. Ambos workflows success,12jobs en verde; el intento1 fallido se conserva. Registrar fragilidad temporal aunque apruebe; no afirmar corrección causal ni estabilidad.

[Seguridad 50261798805](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50261798805) success4/4. npm producción0 alertas conocidas/desarrollo2 moderadas pendientes. Chromium interceptado18/18 (104237.868094ms),390/768/1440:2 referencias/9 GET propios/1 HTTP429/0 POST por ancho, botón de lote y activación normal, recarga/replay/logout y sin overflow. Tres capturas revisadas visualmente muestran2/2 cotejados pero cuarentena/activación pendiente; no autoriza gasto ni registra dinero. ZIP17210038757:8783995bytes/76 archivos/SHA25646fabcf1302ad1f658a2b4d774451a974c2d8380bea79749aec6c547f0f814cc; vence2026-12-25T09:02:07Z. Copias versionadas/hashes en evidencia. Retención7d/misma cuenta no es custodia independiente ni aceptación física/Safari/manual.

[Informe y criterios](COTEJO_LOTE_100_V81.md), [SHA, resultados y límites](evidencias/COTEJO_LOTE_100_R295.json). Siguiente: robustecer aislamiento/presupuesto de suites con todas las esperas/aserciones y sin bajar gates; paquete portable cifrado completo de preparación/constancias/cuarentena para rescate aislado con dueño, confirmación e idempotencia, sin sobrescribir. La revisión cifrada actual no incluye todo el estado y sessionStorage puede perderse. #407/--enforce=1 siguen bloqueando: custodio/anclas/backup independiente/retención/llaves/acceso/restauración aislada y RPO-RTO productivos, permisos/índices/validadores/admin-app separados, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final. Render último contexto r291 sin workspace confirmado; salud/live/configuración actuales no acreditados. Sin main/Empresarial/Blushéa/datos reales/borrados/restauraciones productivas/costos nuevos. Tarea activa.


18 de diciembre de 2026, Colombia. Alcance Personal. Entrada `47dcf0394b511f1b113d771bfcc5d77d0c0c04cd`, árbol `a2542375aef87128aa073eb5a772c8b75c3819a1`; PR389 abierto/sin fusionar hacia feature/finanzas-personales/base652126a03f19fbec3c529cad1e84bff11cd3699e. CI de entrada50256455317 success4/4. #407 sigue issue abierto/cuatro comentarios sin evidencia independiente nueva. Instrucciones suministradas y documentación versionada revisadas; no AGENTS.md físico en checkout. Fechas/compra estricta ya cubiertas, sin repetir cambios.

## Comportamiento implementado

Un bloque funcional: cotejar y planificar 100 referencias sin repetir la validación completa por cada recibo ni cambiar su identidad financiera. `verificarTodos` valida C1 antes/después del lote y valida cada respuesta propia; conserva los mismos originales/cachés, sin activar ni registrar dinero. Antes de GET invalida activación privada y cotejos del propietario. Solo publica cotejos de sesión cuando todo el lote termina coherente. Cuota o fallo conserva caché parcial, pero no permiso parcial; reintento vuelve a consultar todo.

Una generación privada por propietario invalida lotes/consultas anteriores en vuelo. Limpiar o cambiar sesión impide que una respuesta tardía restaure autorización. Un fallo viejo no borra las pruebas de un lote nuevo. Activar sigue siendo explícito y exige cotejos del mismo token y originales. El botón Consultar todos mis recibos propios usa este método; la entrada individual sigue disponible. V1 aplicada, V2 con cierres y mezcla de aplicados/cierres mantienen sus reglas.

El planificador de incorporaciones es de solo lectura: C1 del catálogo inicial, de cada decisión/recibo/fresco y del catálogo final; genera los mismos sobres, orden y bytes que la incorporación anterior. No modifica almacenamiento para fabricar un plan. El instalador V2 mantiene el orden de deseados y las huellas de instalación, incluidos recibos faltantes y catálogos ausentes. No reescribe metadatos históricos ni omite C1 para acelerar.

La guardia retenida vuelve a comprobar siempre las fuentes, sobres, constancias y prefijo de revisiones. Reutiliza únicamente el análisis estructural de un catálogo cuyo string completo sigue idéntico al ya verificado. Si el string cambia, lo valida de nuevo; si cambia una fuente durable, rechaza incluso con catálogo idéntico. No detecta cambio/restauración entre observaciones ni sustituye CAS, autenticación del servidor o defensa frente a administrador/XSS.

## Criterios y evidencia local

| Criterio | Resultado | Límite |
| --- | --- | --- |
|100 referencias completas | Cotejo, preparación, archivo en cinco ventanas y reactivación normal, originales literales | Red/cuota simuladas; no carga productiva |
| Validación acotada |3 validaciones completas para cotejo100, más C1 de cada recibo HTTP | Conserva validaciones globales; no garantiza latencia |
| Equivalencia del plan | Mismos deseados/catálogo/huella que API anterior con recibos completos/faltantes o sin catálogo | Biblioteca local, no migración productiva ejecutada |
| Fallos y concurrencia | Caché parcial, respuesta ajena/alterada, sesión/logout, generaciones cruzadas y sin permisos parciales | Snapshots y mutex no son ACID/CAS entre escritores no cooperativos |
| Límites e integración |101 se conserva completo en cuarentena, sin GET/instalar/truncar; V1 y mezcla V2 cubiertas | Cotas100/200 entradas/20 archivos/8MiB intactas |
| Integración real | Código de browser y fixture HTTP/JWT/Mongo usan cotejo por lote | CI módulo/Chromium aprobados; Mongo intento1 agotó tiempo, reintento documentado arriba |

45 casos nuevos45/45 (11477.87138ms). Muestra dirigida100:3 validaciones completas;200 GET de cotejo/reactivación y104 GET del archivo (100 recibos más4 rechazos/esperas simuladas);0 POST. Preparación2555.731197ms, archivo1095.938102ms, reactivación1139.907516ms; total10184.541257ms incluyendo fixture4409.853978ms. Es una muestra sintética en memoria, no SLO ni promesa para red o MongoDB reales.

El perfil inicial de preparación del fixture terminó en41041.758152ms y situó el final del cotejo en3161.227817ms y de activación en40534.076773ms. Después del planificador por lote, una muestra previa a memorizar el catálogo completó el flujo100 en67989.950117ms, de los cuales60239.547491ms fueron preparación. Las muestras posteriores rondaron10–13,5s. No son un benchmark controlado ni prueban una mejora causal aislada o estabilidad. Un intento previo fue interrumpido sin resultado aprobado; no se cuenta como aprobación. El ensayo r294 interrumpido se conserva como antecedente y queda superado solo en el alcance sintético aquí probado.

Suite local final3780:3771 aprobadas/9 omitidas/0 fallos (36084.32692ms), ci:personal349 aprobadas/4 omitidas/0 fallos (1732.056056ms). Muestra100 dentro de suite final13317.015997ms; las omisiones no son aprobaciones.

Ningún gate, cuota, reloj, permiso o timeout existente se amplía. El nuevo caso100 tiene timeout120000; no cambia los límites180000 del fixture Mongo ni120000 de backend. npm/dependencias sin cambios; no se instalan/inician Mongo/Chromium locales. SHA, resultados finales, entorno y siguiente paso en evidencias/COTEJO_LOTE_100_R295.json y continuidad.

## Siguiente y límites globales

Tras comprobar CI exacta y registrar tiempos/márgenes: completar paquete portable cifrado de preparación/constancias/cuarentena para rescatar tras pérdida de pestaña en un destino aislado, con propietario, confirmación e idempotencia; nunca sobrescribir datos nuevos. Conservar base y frases aparte: la revisión cifrada actual excluye la preparación/cuarentena y no es backup completo MongoDB. SessionStorage puede perderse al cerrar.

#407/--enforce siguen bloqueantes: custodio/anclas independientes reales, backup completo independiente/retención/acceso/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores y credenciales admin/app separadas, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final. Última lectura Render r291 sin workspace confirmado; no se elude ni se afirma salud/live/configuración actual. Sin merge/Render/main/Empresarial/Blushéa, datos reales, migraciones/borrados/restauración productiva, servicios/costos nuevos. Tarea activa.

## Capturas del estado tras cotejo por lote

Capturas recortadas del estado del flujo sintético real en Chromium. Se revisaron las tres:2/2 recibos propios cotejados, incluye cierres, copia en cuarentena y activación pendiente; no autoriza gasto ni registra dinero. El ensayo automatizado comprueba además ausencia de overflow. No acreditan el resto de la página ni dispositivos físicos.

- [390px](evidencias/capturas/r295-cotejo-lote-v81-390.png)
- [768px](evidencias/capturas/r295-cotejo-lote-v81-768.png)
- [1440px](evidencias/capturas/r295-cotejo-lote-v81-1440.png)
