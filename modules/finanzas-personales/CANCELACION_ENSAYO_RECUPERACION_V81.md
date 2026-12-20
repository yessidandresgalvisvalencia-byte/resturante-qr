# Cancelación cooperativa del ensayo de recuperación — r326

## Plan, entrada y aceptación

Un bloque funcional: abortar o agotar un presupuesto del ensayo r325 sin devolver mientras sigan operaciones propias en vuelo, sin liberar su llave antes de tiempo ni borrar copias. Entrada verificada el20 de diciembre de2026 (Colombia): PR389 abierto/no fusionado, HEAD `1a27b32456983ae19bd3e92018598ff534e27c10`, árbol `808fa05b1211b5cb5e1409982dd722697e5afd53`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, CI50654543815 success. #407 abierto/cuatro comentarios, actualizado2026-10-21T00:54:19Z, sin evidencia independiente nueva. No hay AGENTS.md adicionales. Gasto inteligente revisado: horizonte/fecha futura/importes/conciliación/obligaciones estrictos intactos.

- Control con AbortSignal nativo opcional y presupuesto entero1..60000ms. API archivada por defecto60000ms; reloj performance.now(), sin temporizadores de tareas paralelas ni Promise.race. No leer/registrar signal.reason.
- Heredar el mismo límite monotónico absoluto al restaurador para no reiniciar presupuesto al pasar de capa. Rechazar límite inválido o más lejano que el presupuesto local.
- Comprobar antes/después de conexión/lectura del archivo, lector previo y restauración; dentro del restaurador, antes/después de escrituras, en lectura de filas y antes/después de finalizar el guard. No iniciar la siguiente escritura tras detectar cancelación/plazo.
- Esperar siempre el comando ya iniciado y el cierre de clientes/descriptores. Aborto durante escritura no deshace esa escritura: puede dejar guard INCOMPLETO o copia completa no confirmada. No borrar, revertir, reparar, promover ni repetir automáticamente.
- Comprobar también después de cierres finales para no resolver éxito si la cancelación llegó al cerrar. Liberar listeners propios en éxito/error/aborto y limpiar llave/credenciales propias; no afirmar borrado seguro de copias del driver/GC.
- Restaurador directo anterior, sin opciones de control, conserva comportamiento previo. Nuevo control se activa al suministrar signal/presupuesto/límite; API archivada y CLI del ensayo sí lo activan. No cambiar lecturas/reverificaciones existentes ni operaciones financieras.
- CLI: presupuesto canónico de entorno y SIGINT/SIGTERM vinculados a un AbortController; señales repetidas son idempotentes mientras se espera el comando. No process.exit temprano ni informe exitoso en stdout al interrumpir. Quitar sólo handlers propios al finalizar.
- Integración nativa adicional obligatoria: aborto antes de copiar y aborto solicitado justo después del insert real del guard, mediante monitor de comandos que no modifica comandos/resultados; conservar guard, cero nuevas escrituras observadas en ese escenario, reintento no sobrescribe y lectura no acredita.

## Uso y contrato

Se conserva el comando y confirmación r325 con FD3 llave, FD4 lector, FD5 restaurador privados:

    PERSONAL_BACKUP_ENSAYO_PRESUPUESTO_MS=30000 \
    PERSONAL_BACKUP_DIR=/ruta/privada/respaldos \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js ensayar-recuperacion SHA256_VERIFICADO --confirmar-destino-nuevo \
      3</ruta/llave.bin 4</ruta/lector.json 5</ruta/restaurador.json

Presupuesto opcional como cadena canónica sin espacios/ceros iniciales/decimales/exponentes; por defecto60000ms, máximo60000. No aumenta los presupuestos del CI. Ctrl+C/SIGINT y SIGTERM solicitan interrupción cooperativa; SIGKILL, caída de proceso/host o handlers ajenos pueden impedir limpieza en memoria. El guard y las copias no se borran para simular rollback.

API: ensayarRecuperacionArchivada({...opciones,signal:abortController.signal,presupuestoMs:30000}). Resultado normal conserva versión/estado/flags y añade metricasEnsayo.presupuestoCooperativoMs. Exit2 sigue siendo ensayo cotejado que exige revisión; exit1 genérico ante aborto, plazo o fallo, sin reason/URI/secretos. El presupuesto no es una certificación de RTO ni una garantía de que el proceso terminará en ese tiempo.

Durante una operación Mongo/lectura ya iniciada se espera su resultado. Sólo entonces se corta en un checkpoint y se cierran recursos; comandos internos/reintentos del driver ya en curso no se cancelan por la fuerza. La verificación posterior sólo de lectura también se espera si ya empezó, sin comenzar otra etapa de escritura. No hay temporizador que abandone una promesa dejando escrituras propias en segundo plano.

Si se perdió respuesta o se canceló después de finalizar la copia, usar informar-conservacion-ensayo con FD3+FD4 y el mismo SHA para cotejar sin escribir. Guard incompleto rechaza; copia completa puede ser cotejada, siempre sin promoción/certificación. No reejecutar escritura sobre el mismo destino ni vaciarlo. Los casos de cancelación después del guard final/cierre se verifican con adaptador unitario; el caso nativo específico de este lote es cancelación después del guard inicial.

## Validación

32 unidades nuevas:16 control,5 restaurador,7 API/configuración,3 runner CLI y1 reserva de destino. Dirigida inicial62/62 (2812.173402ms); dirigida final140/140 (9896.686444ms), sin fallos/omisiones. Pruebas de reloj usan un plazo pequeño real y espera local de10ms, sin modificar relojes/profilers protegidos. Con promesas diferidas se comprueba que cancelar no resuelve ni cierra recursos/limpia llave antes de liberar la operación en vuelo. Se validan aborto temprano/posterior, presupuesto/señales/límites inválidos, herencia de límite, guard parcial, copia completa no confirmada y listeners propios/ajenos.

Eventos SIGINT/SIGTERM del runner se prueban en proceso simulado con EventEmitter y descriptores simulados; no se presenta como prueba de todos los gestores de procesos/SO. Las regresiones del CLI Node real permanecen en el fixture nativo r325 con copia nueva/roles reales/FD3+FD4+FD5. Un subcaso nativo nuevo previsto lleva de11 a12 TAP: base sintética nueva, señal preabortada sin colecciones y observador commandStarted/commandSucceeded que solicita aborto tras insert de __gruk_restore_guard. No falsea resultados ni altera el backend protegido. Prototipo/listeners del observador se restauran en finally.

[Evidencia estructurada](evidencias/CANCELACION_RECUPERACION_R326.json). Suite global/CI y12 TAP nativos pendientes hasta cierre. Backend/normalizador/workflow/golden,117/33/18 casos protegidos, Mongo180000/backend120000/fixture60000ms, job8min/concurrencia2/perfil intactos. Gate --enforce mantiene exit1; no se suavizan gates. No hay cambios de dependencias, main, Empresarial o Blushéa.

## Límites y pendientes

No es timeout duro de red, cancelación física del driver, transacción global ni rollback. Un comando en vuelo puede terminar antes de observar cancelación; la copia se conserva para revisar. Los cotejos son puntuales: detener escritores. La medición de espera/presupuesto no acredita CPU/RPO/RTO/SLO de producción, independencia del custodio, retención durable, contabilidad íntegra o recuperación garantizada.

La cancelación no proporciona custodia independiente real, roles/índices/credenciales administrativas productivos verificados, migración histórica auditable, dispositivos/compatibilidad o auditoría externa. #407 continúa abierto. Siguen pendientes dos alertas moderadas de desarrollo y estabilidad temporal del backend; los pases anteriores tienen margen reducido y no prueban causa ni holgura garantizada.

Sin merge a feature ni Render, datos reales, servicios o costos nuevos. Única creación de colecciones/índices: restauraciones ya autorizadas en destinos nuevos de ensayo. No hay limpieza automática de archivos/destinos al cancelar ni reparación de guard.

## Siguiente paso recuperable

Confirmar suite/CI exactos/12 TAP nativos, corregir fallos sin alterar controles y publicar checkpoint con lease/force:false/árbol coincidente. Después reforzar resolución de respuesta perdida/cancelación tardía mediante lectura de copia completa, con evidencia nativa y sin otra escritura; continuar diagnóstico de estabilidad temporal y requisitos externos de #407. No promover copias ni sustituir evidencia real por flags del fixture.


Validación local r326: módulo4477 totales/4468 aprobadas/9 omitidas/0 fallos-cancelaciones (253644.399145ms); ci:personal349 aprobadas/4 omitidas/0 fallos (11892.215742ms); dirigida140/140 (9896.686444ms). Sintaxis/diff y hashes protegidos correctos. CI del SHA publicado y12 TAP nativos previstos pendientes de resultado; gate --enforce1 y bloqueos de #407/estabilidad temporal intactos. Sin merge/Render ni datos reales.


Cierre CI r326,20 de diciembre de2026,Colombia: fuente `cbb0dd3bdafb9a5146a6c58906ac69daecf6811c`, árbol `e61e8ba6dbcb295e9f8d908ae78a4ef50490bbb3`, padre `1a27b32456983ae19bd3e92018598ff534e27c10`; lease/force:false y árboles local/remoto iguales. **12/12**, intento1: [Seguridad50659865963](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50659865963)4/4 y [V8150659866029](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50659866029)8/8. Un bloque,32 unidades y1subcaso nativo nuevos aprobados. Módulo4477 totales/4468 aprobadas/9 omitidas/0 fallos (250137.895409ms), core85/contratos61/Chromium18 aprobados. Job156320020893: Mongo117/117 (172016.04586ms), backend33/33 (112356.914421ms), nativo12/12 (12972.120293ms), sin fallos/omisiones/cancelaciones. Presupuestos180000/120000ms y fixture60000/job8min/concurrencia2 intactos; margen reducido y duraciones TAP con overhead no prueban estabilidad/SLO/RTO productivo.

Caso nativo específico: AbortSignal previo no crea colecciones; monitor real solicita aborto tras insert confirmado de __gruk_restore_guard, sin alterar comandos/resultados. Se observan0 escrituras posteriores en ese escenario; conserva guard INCOMPLETO y ninguna colección de datos, reintento no sobrescribe y lectura no acredita. Fuente/archivo literales. El observador/prototipo/listeners se retiran en finally. Es prueba de interrupción cooperativa, no cancelación física de red ni garantía ante SIGKILL/caída; durante un comando en vuelo se espera su resultado. Los casos de guard completo/cierre y eventos CLI controlados se verificaron unitariamente, no se inventa cobertura nativa/SO adicional.

Sin cambios de workflow, ensayos protegidos/golden, relojes/profilers, límites, concurrencia, gates o dependencias; npm0 conocidas prod/2 moderadas dev pendientes. Checkpoint documental hijo de la fuente, identidad en Git/PR y CI propio a confirmar tras publicar. Gate --enforce1 y #407/custodio/retención/roles/índices/migración/dispositivos/compatibilidad productivos siguen pendientes; sin merge, Render, datos reales ni servicios/costos nuevos. Siguiente: resolución read-only de copia completa tras cancelación tardía/respuesta perdida, con evidencia nativa y sin otra escritura; continuar estabilidad temporal y requisitos externos.
