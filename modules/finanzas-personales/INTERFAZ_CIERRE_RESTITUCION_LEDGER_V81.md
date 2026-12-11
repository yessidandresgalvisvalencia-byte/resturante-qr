# Cierre accesible y recuperable de restituciones V81 — r251

11 de diciembre de 2026, Colombia. Un bloque de interfaz, diario, control general y copia cifrada del cierre backend r250; no activa producción.

## Entrada y plan

HEAD944499f87710ce035e65d3867781a7902be05d2b/árbol7bbf4df79fd4817b63e757b8fb3d3c2ea96ee4de igual al índice; CI48767298384 success. PR389 abierto/no fusionado, base feature/finanzas-personales652126a03f19fbec3c529cad1e84bff11cd3699e intacta. #407 abierto/cuerpo y cuatro comentarios leídos, sin evidencia independiente nueva. README/instrucciones/continuidad/matriz/contratos revisados; sin AGENTS.md local. gastoInteligentePersonal.service.js mantiene horizonte futuro/autorización estricta ya resueltos.

Objetivo: que el propietario pueda cerrar explícitamente una intención sin perderla y recuperar una respuesta incierta mediante GET propio. No se libera por404 ni por respuesta del POST.

## Criterios de aceptación e implementación

1. Patrimonio muestra motivo de cierre y acción Solicitar cierre sin aplicar solo para un pendiente. Confirmación nativa explica que no deshace una restitución aplicada. Persiste cierre completo {path,body:{solicitud,motivoCierre,confirmacionCierre:true}} junto a la solicitud original antes de invocar API. No reemplaza cuerpo/ID/motivo de intención ni decisiones anteriores. Reintentar cierre conserva la decisión exacta aunque cambie el formulario.
2. Diario conserva estados PENDIENTE/CONFIRMADA y añade NO_APLICADA, recibo negativo y decisión cierre. Recibo nuevo exige dueño/cuerpo original/motivoCierre/flags/importe0/versión/hashes y compromiso contextual, con tupla canónica específica r250. Almacena recibo antes de liberar la referencia del control general. Cambio de sesión, diario/marca/origen, corrupción o fallo local conservan bloqueos y originales; sin reparación/borrado automático.
3. API real exige decisión local verificada y confirmación antes de iniciar cierre. Guardia de fotografía se comprueba también inmediatamente antes de fetch, después de esperar el control. El control general conserva la referencia REST original y el mismo ID; wrapper de cierre mantiene el pendiente incluso tras201/409/NO_ENVIADA. No guarda secretos ni flags internos en la petición HTTP.
4. Respuesta POST nunca cierra el diario ni libera referencia: se requiere GET negativo propio explícito. Falta de recibo/error/sesión ajena/hash o motivo distinto mantienen pendiente. Si restitución ganó, cierre409/GET cierre404 no declaran no aplicación: acción separada Consultar restitución aplicada recupera el recibo positivo. Se conserva también el intento de cierre, sin fingir recibo negativo.
5. Cambiar de sesión/recargar no reenvía ni consulta automáticamente. Tras guardar un cierre, se bloquea reenvío de la restitución por esa vista. Web Lock por propietario existente serializa cierre, verificación y copia entre pestañas cooperantes. Pendientes/errores bloquean otras intenciones y Disponible Hoy; concluir un cierre no acredita saldo.
6. Exportación AES-GCM existente incluye solicitud/decisión/recibo y procedencia exactos. Validación de paquete comprueba negativos y positivos; importación conserva la decisión pero deja todas las entradas PENDIENTE hasta GET propio. Reimportar misma copia conserva progreso y originales; no crea cierres ni efectos financieros. Copias legadas sin cierre mantienen contrato previo.
7. Ninguna nueva colección/índice/rol o ruta backend; API r250 sin cambios. El diario conserva el original y amplía las filas existentes: lectores anteriores desconocen NO_APLICADA/cierre, deben comprobarse compatibilidad y rollback antes de desplegar. No eliminar campos para regresar a una versión previa.

## Validación

13 pruebas nuevas con API real extraída en VM: respuesta perdida/recarga/GET, cancelación/motivo, dueño/motivo/hash incorrectos, fallos de persistencia, conflicto ya aplicado/GET positivo, mismo cierre, guardia antes de HTTP, copia/importación y otra referencia independiente, sesión cambiada. Dos errores iniciales de fixture omitían verificar el diario después de preparar una intención: se añadió la verificación exigida, sin relajar guardas. VM no equivale a navegador real.

Local módulo2570 aprobadas/9 omitidas/0 fallos (31489ms); ci:personal349/4/0 (3173ms). Dirigidas69 aprobadas,0 fallos; incluye backend r250 y r247-r249. --enforce conserva exit1. Fuente final7fe24a8bd29e1f51834858463044227ca643df9b/árbol0053f6cb7f52702e3bfd2dcd1d568b04d654944a: CI48777276461/48777276413 success12/12, V81 intento2. MóduloCI2570/9/0, núcleo85/85 y contratos61/61; Chromium12/12 (15528ms), incluidos tres cierres390/768/1440. HTTP/Mongo111/111 (75665ms) y navegador/backend33/33 (95626ms/120000ms) en repetición diagnóstica única. Copia68 colecciones/194 documentos intacta, restauración1047ms/252926bytes; custodiaIndependiente=false/rpoProduccion=false. Evidencia: [evidencias/INTERFAZ_CIERRE_RESTITUCION_R251.json](evidencias/INTERFAZ_CIERRE_RESTITUCION_R251.json). Se conserva el timeout previo y no se acredita estabilidad.

Integración añadida: UI real recupera cierre contextual r250 por GET con Mongo autorizado; copia AES/importación/GET/reimportación conservan original y control sin POST. Chromium amplía los tres tamaños390/768/1440 con cierre persistido, POST sin respuesta, recarga/GET propio, copia real/otra vista e instalación interrumpida; casos previos intactos. Se usan servicios efímeros de CI existentes; no Mongo local ni datos reales. No recortar casos/gates ni ampliar timeouts.

## Límites y siguiente paso

localStorage activo/procedencia no cifrados; archivo exportado cifrado no prueba custodia independiente ni resistencia a XSS/equipo comprometido. Web Locks/fotografías no sustituyen transacciones ni autenticación del servidor. Aprobación visual manual/dispositivos físicos, estabilidad/carga y cierre en navegadores sin Web Locks pendientes.

Después de confirmar CI propia del checkpoint: archivo explícito por páginas/capacidad100 conservando originales, cobertura contextual V81 restante, aceptación visual/dispositivos y matriz/migración/compatibilidad/carga. #407/custodio/anclas/copias independientes reales/retención/accesos/llaves/RPO-RTO/roles e índices productivos/auditoría independiente y dos moderadas dev siguen pendientes. Sin merge/Render/main/Empresarial/Blushéa/datos reales/costos ni garantías absolutas. Tarea activa.

## Incidencia inicial de CI

Fuente inicial389bcd9ec76dda3908634ad3fc29a091cd3e4ffa: el job Chromium aislado48776726919/job149954405411 falló porque el fixture nuevo importaba cadenaEventosV81 y su dependencia mongoose, ausente deliberadamente en ese job. Se construye ahora solo el recibo público con tupla/hash y compromiso opaco sintético mediante node:crypto, como el mock de restitución existente; no importa módulos backend. Esto no prueba captura contextual real: la valida el ensayo HTTP/Mongo separado. Se mantienen todos los escenarios y timeouts, sin instalar dependencias ni cambiar workflow/gates.

## Incidencia de duración y repetición diagnóstica

Fuente7fe24a8bd29e1f51834858463044227ca643df9b, run48777276413/job149956285462 intento1: Mongo111 aprobado y escenario nuevo UI/GET/copia aprobado; navegador/backend terminó120758.693236ms con30 aprobadas/3 canceladas/0 fallos de aserción, límite120000ms conservado. Chromium aislado12/12 aprobado. La fuente inicial389bcd9 ejecutó el MISMO código de aplicación y backend/browser33 completo en96674.756427ms; solo difieren fixture aislado y este documento. Telemetría del intento interrumpido:5222 peticiones terminadas,0 pendientes al corte,48 identidades reales preparadas/consumidas con bcrypt12; no hay atribución causal demostrada. Se solicita una única repetición diagnóstica del job fallido en el mismo SHA, con todos los casos, cuotas y timeouts intactos. No acredita estabilidad ni autoriza producción aunque apruebe; se conservarán ambos resultados.

Resultado de la repetición: job149959725639, mismo SHA7fe24a8, Mongo111/111 y navegador/backend33/33 aprobados en95625.558792ms, sin cancelaciones. Workflow48777276413 intento2 success. El intento1 permanece en evidencia versionada y no se declara corregida su causa ni estabilidad de rendimiento.
