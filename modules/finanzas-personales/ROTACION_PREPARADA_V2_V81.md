# Archivo recuperable de preparación V2 — r294

18 de diciembre de 2026, Colombia. Personal exclusivamente. Entrada `f967c5cb2d916dacb85e154cce6a7d7547e2d055`, árbol `bc87c5a19f05f860c0bc01821de88d397f964c9b`. PR389 abierto/sin fusionar hacia feature/finanzas-personales, base `652126a03f19fbec3c529cad1e84bff11cd3699e`; CI documental50244526242 success. #407 sigue issue abierto/cuatro comentarios, sin evidencia independiente nueva. Instrucciones suministradas/continuidad/plan revisados; no AGENTS.md físico en checkout. Fecha/compra estricta ya cubiertas, sin repetir cambios.

## Alcance implementado

Un bloque funcional: `archivarPreparacionV2(token,huella,true,vigente)` consume una preparación r292 ya conservada e indexada del mismo propietario. Revalida sello/UUID/revisión/origen/plan, instalación V2, fuentes C1, índice de revisiones, todas las copias indexadas, constancias previas y sobres físicos. No reconstruye copias ausentes ni reemplaza originales contradictorios.

Invalida activación privada, exige control sin solicitudes pendientes/en vuelo y consulta de nuevo todos los recibos propios de la copia base. También consulta los cierres de la revisión que no estaban en esa copia. GET con no-store, rutas de recibos/cierres y validación C1/literales.404, fallo de red, recibo ajeno/alterado o cambio de sesión no autorizan archivo ni dinero. Cada inicio/reanudación/replay hace sus propias consultas; un acuse guardado no sustituye cotejo de sesión. Cotas100 referencias de base y100 de revisión,20 revisiones/archivos y8MiB permanecen: no se poda para obtener capacidad.

Conserva primero preparación/revisión ya existentes. Escribe el protocolo durable anterior, con readback e invariantes en cada paso: marca → decisión → índice de archivos → catálogo vacío → acuse. Solo acepta prefijos coherentes; no normaliza marca no canónica ni repara índice/catálogo contradictorios. Cuota/escritura ignorada deja el mismo UUID/plan recuperable; recarga retoma desde Retomar preparaciones conservadas. Fuentes financieras, sobres físicos, copia base y revisiones quedan literales; únicamente cambia el catálogo activo y constancias/índice del archivo local.

Durante el parcial y después del acuse la recuperación queda bloqueada. Para reactivar se usa el flujo normal: consultar todos los recibos propios de nuevo y activar desde Recuperación en cuarentena; el controlador reconstruye guardia C1 con el archivo completo. No se reinstala catálogo viejo, no se retira la guardia de la entrada anterior ni se activa con flags. Repetir un archivo completado no vacía datos nuevos; otra preparación explícita permite archivar otro catálogo. La entrada anterior `prepararArchivo/archivar` continúa rechazando cuarentena V2.

La UI agrega Archivar esta preparación seguido de su UUID al retomar; confirmación antes de GET, doble clic aislado, sesión/logout descartan respuestas tardías. Comunica que debe reactivar y conservar copia base/revisión/frases aparte. Descargar revisión cifrada sigue disponible sin instalar datos; esa descarga no incluye marca de preparación, cuarentena base ni backup MongoDB completo. SessionStorage puede perderse al cerrar pestaña.

## Criterios y pruebas

| Criterio | Resultado local | Integración prevista |
| --- | --- | --- |
| Propietario y prueba durable | Sello, índice/copia, fuentes e instalación ligados al mismo usuario/UUID/huellas | JWT real y recibo propio del fixture autorizado |
| Reanudación y preservación |15 casos antes/después/ignorados en cinco fases; recarga mismo archivo y consultas nuevas | Cuota de acuse, recarga y replay sin POST financiero |
| Orden estricto |32 estados:7 aceptados/25 rechazados sin reparar | Entrada anterior conserva las mismas guardias |
| Fallos seguros |404/red/recibo ajeno/malformado/sesión/fuentes/control pendiente/en vuelo/copia ausente | BSON tras cierre intacto en Mongo autorizado |
| Concurrencia y UI | Doble llamada/doble clic, cancelación, sesión durante confirmación; replay conserva datos nuevos | Chromium390/768/1440 con cancelación/cuota/recarga/reactivación |
| Bloqueo y reactivación | Pendiente no activa; acuse no desbloquea; controlador normal con cotejos nuevos sí verifica | Sin relajar gates ni activar producción |

93 casos nuevos;231/231 dirigidos (5733.978227ms); suite final3735:3726 aprobadas/9 omitidas/0 fallos (42459.422703ms), incluida reactivación rechazada durante parcial y operación financiera en vuelo. Las omisiones no cuentan como aprobaciones. ci:personal y CI fuente exacta se registran en el checkpoint final; HTTP/JWT/Mongo y Chromium pendientes al preparar publicación. No se instalaron/iniciaron Mongo o Chromium locales.

## Integración y cuota real

Primera publicación3ba0c8ab563f8695dcfddf13e7ebebfb10c11f40: CI V81 50252676989 con fallo en job154991644021. El caso HTTP nuevo recibió429 en consultarRotacionV2: cuota del usuario sintético compartido agotada; Mongo115 aprobadas/2 fallos contando el padre,0 omitidas. El escritor falló cerrado antes de completar. Chromium y suite principal de esa fuente pasaron; eso no equivale a CI integral verde.

El descendiente646f9f5b7090a54e8b2a84f8f91dc48a654e6090 respetó Retry-After en el fixture y obtuvo CI12/12:50253597755/50253597828. Mongo117/117 (158246.770505ms), backend33/33 (99383.905199ms);5 GET físicos/4 cotejos/1 HTTP429/57000ms de espera y0 POST añadidos, BSON intacto. No se cambiaron cuotas, gates, reloj, permisos ni timeouts. Ese descendiente aún no resuelve por sí solo lotes mayores que una ventana: se verifica el código posterior exacto antes de dar por cerrado el bloque.

El escritor ahora recibe de la API únicamente metadatos Retry-After enteros1..60 para GET429 propios de recibos/cierres. Espera esa ventana y reintenta la misma lectura, conservando los cotejos privados del intento. Hasta10 esperas de máximo60s cada una; comprueba sesión/fuentes cada segundo y antes/después de GET. Metadata ausente/inválida, cuota persistente, cambio de sesión/fuentes o error distinto abortan sin finalizar archivo. No reintenta POST ni cambia controles de tráfico; reanudación/replay nuevo empieza cotejos propios de nuevo. UI advierte que puede tardar varias ventanas. Un token que vence durante la operación falla cerrado.

93 casos nuevos totales: prueba de21 cierres con cuota simulada20 atraviesa una ventana (22 GET,21 recibos,1 espera); diez esperas acotadas, metadatos inválidos, sesión/fuentes durante espera y8 contratos de API. Espera inyectada solo en unidad; HTTP real mantiene la ventana real y browser prueba429/Retry-After1s. El ensayo local de100 referencias fue interrumpido (exit130) por su costo de validación y no cuenta como aprobado. No se reduce el límite100 ni se oculta ese pendiente: faltan medición/optimización del máximo y carga/aceptación productiva. La prueba de21 acredita cruce de ventana, no capacidad100 ni un SLO.

## Límites y siguiente paso

Es archivo local de evidencias, no respaldo independiente ni recuperación financiera de servidor. Mutex por adaptador y snapshots/readbacks no son ACID/CAS entre escritores no cooperativos ni detectan cambiar/restaurar entre observaciones. SHA cliente detecta alteraciones observadas, no autentica administrador/XSS ni garantiza inmutabilidad DB. Las pruebas sintéticas no certifican producción, capacidad de un millón, SLO ni dispositivos físicos/Safari/manual.

Siguiente: confirmar CI exacta y conservar evidencias/capturas; medir/optimizar cotejos del máximo100 sin omitir C1, y continuar paquete portable completo de la preparación/constancias/cuarentena para rescatar tras pérdida de pestaña, con dueño/confirmación/cifrado y restauración en destino aislado sin sobrescribir datos nuevos. Revisar también evidencia independiente real pendiente; no convertir la retención de CI en custodia.

#407 y --enforce permanecen bloqueantes: custodio/anclas independientes reales, backup completo independiente/retención/acceso/llaves/restauración aislada/RPO-RTO productivos, roles/índices/validadores y credenciales admin/app separadas, migración/carga/compatibilidad/dispositivos/auditoría independiente e informe final. Última lectura Render r291 sin workspace confirmado; no se elude ni se afirma salud/live/configuración actual. Sin merge/Render/main/Empresarial/Blushéa, datos reales, migraciones, borrados/restauraciones productivas, servicios o costos nuevos. Tarea activa.
