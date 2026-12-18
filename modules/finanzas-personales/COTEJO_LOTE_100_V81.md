# Cotejo y planificación por lote para 100 referencias — r295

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
| Integración real | Código de browser y fixture HTTP/JWT/Mongo usan cotejo por lote | CI fuente exacta pendiente al preparar publicación |

45 casos nuevos45/45 (11477.87138ms). Muestra dirigida100:3 validaciones completas;200 GET de cotejo/reactivación y104 GET del archivo (100 recibos más4 rechazos/esperas simuladas);0 POST. Preparación2555.731197ms, archivo1095.938102ms, reactivación1139.907516ms; total10184.541257ms incluyendo fixture4409.853978ms. Es una muestra sintética en memoria, no SLO ni promesa para red o MongoDB reales.

El perfil inicial de preparación del fixture terminó en41041.758152ms y situó el final del cotejo en3161.227817ms y de activación en40534.076773ms. Después del planificador por lote, una muestra previa a memorizar el catálogo completó el flujo100 en67989.950117ms, de los cuales60239.547491ms fueron preparación. Las muestras posteriores rondaron10–13,5s. No son un benchmark controlado ni prueban una mejora causal aislada o estabilidad. Un intento previo fue interrumpido sin resultado aprobado; no se cuenta como aprobación. El ensayo r294 interrumpido se conserva como antecedente y queda superado solo en el alcance sintético aquí probado.

Suite local final3780:3771 aprobadas/9 omitidas/0 fallos (36084.32692ms), ci:personal349 aprobadas/4 omitidas/0 fallos (1732.056056ms). Muestra100 dentro de suite final13317.015997ms; las omisiones no son aprobaciones.

Ningún gate, cuota, reloj, permiso o timeout existente se amplía. El nuevo caso100 tiene timeout120000; no cambia los límites180000 del fixture Mongo ni120000 de backend. npm/dependencias sin cambios; no se instalan/inician Mongo/Chromium locales. SHA, resultados finales, entorno y siguiente paso en evidencias/COTEJO_LOTE_100_R295.json y continuidad.

## Siguiente y límites globales

Tras comprobar CI exacta y registrar tiempos/márgenes: completar paquete portable cifrado de preparación/constancias/cuarentena para rescatar tras pérdida de pestaña en un destino aislado, con propietario, confirmación e idempotencia; nunca sobrescribir datos nuevos. Conservar base y frases aparte: la revisión cifrada actual excluye la preparación/cuarentena y no es backup completo MongoDB. SessionStorage puede perderse al cerrar.

#407/--enforce siguen bloqueantes: custodio/anclas independientes reales, backup completo independiente/retención/acceso/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores y credenciales admin/app separadas, migración/carga/compatibilidad/dispositivos/Safari/manual/auditoría independiente e informe final. Última lectura Render r291 sin workspace confirmado; no se elude ni se afirma salud/live/configuración actual. Sin merge/Render/main/Empresarial/Blushéa, datos reales, migraciones/borrados/restauración productiva, servicios/costos nuevos. Tarea activa.
