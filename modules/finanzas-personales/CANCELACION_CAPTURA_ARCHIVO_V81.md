# Interrupción de captura y archivo de respaldos — r331

20 de diciembre de2026, Colombia. Sólo Finanzas Personales. Entrada real `07569308d6b86e35ad81b4fb0ecc1e8caab95502`, árbol `3ead12c0921f13feeb3190ad61ada36ef3f64b24`, CI50698122110 aprobado. PR389 abierto/sin merge, rama integration/fp-hormiga-clasificacion-credito-v81, base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios sin evidencia externa nueva. Instrucciones proporcionadas, README/checkpoint/pendientes/matriz/CI revisados; sin AGENTS.md físico. gastoInteligentePersonal.service.js mantiene ingreso futuro/importe/conciliación/obligaciones estrictos, sin repetir cambios.

## Bloque y comportamiento

Un bloque completo: captura de Mongo, archivo privado y CLI capturar con cancelación cooperativa y presupuesto compartido. El código anterior no propagaba esa señal durante captura/archivo; SIGINT/SIGTERM sólo tenían manejo en ensayar-recuperacion. Se reutiliza controlEnsayoRecuperacionPersonal, con AbortSignal nativo, presupuesto entero1..60000ms y límite monotónico absoluto sin renovación entre etapas.

Las APIs crearRespaldo, capturarYArchivar y archivarRespaldo admiten opcionalmente signal/presupuestoMs/limiteMonotonicoMs. Sin opciones conservan el flujo anterior. CLI capturar --confirmar-captura activa control de60s por defecto; PERSONAL_BACKUP_CAPTURA_PRESUPUESTO_MS admite sólo cadena decimal canónica1..60000. No cambia el presupuesto del ensayo ni sus argumentos/FD. La comprobación inicial ocurre antes de leer la llave o conectar Mongo; la señal y el mismo límite atraviesan conexión/permisos, captura y archivo. Se esperan API y cierre del cliente antes de salir; se retiran sólo handlers propios y se limpia el búfer de llave.

## Criterios de aceptación

- Captura: comprobar antes/después del catálogo, antes de lotes/lectores de índices, en filas BSON y callbacks de snapshot/reintentos, cotejos finales, cifrado y cierre de sesión. Mantener136inventarios/68colecciones, orden BSON, hashes, límites y snapshot secuencial. Ante aborto no devolver paquete ni abrir otro lote; esperar lectores ya abiertos y cerrar cursores/sesión propios. No cerrar cliente prestado.
- Archivo: control antes de crear, durante lecturas por bloques y al terminar operaciones/cierres. Conservar O_EXCL/O_NOFOLLOW, permisos, autenticar/cotejar mismos bytes y sincronización de archivo/directorio. No se reemplaza un nombre existente, ni se recorta/repara/borra un objeto para repetir.
- Si writeFile ya empezó y termina con éxito, esperar su fsync y cierre antes de atender el aborto. No entregar recibo exitoso. Si falla durante escritura, conservar los bytes parciales sin acreditar integridad/sincronización. Una cancelación después de crear puede dejar un objeto vacío: también se conserva; el mismo archivo no lo sobrescribe.
- Copia completa no confirmada: lectura/reintento explícito del mismo ciphertext debe verificar el archivo existente sin modificar inode/mtime/bytes. El recibo sólo acredita sincronización local si se completan todos los cotejos, fsync y cierres; un fallo de cierre de directorio ya no puede producir éxito, incluso sin control opcional.
- Abortos tardíos durante fsync/lectura/cierre no devuelven éxito. Conservar fuente/archivo/llave original del llamador; limpiar copias propias y listeners, sin publicación parcial del payload. Recibo local no incluye llave ni archivo completo.
- CLI: SIGINT/SIGTERM repetidos son idempotentes y no terminan antes de la API en vuelo. Presupuesto inválido/señal ya abortada no leen llave ni conectan. Permisos inseguros siguen rechazados. Cancelación o fallo del cierre del cliente no imprime recibo; handlers ajenos se conservan.

Es control cooperativo, sin timer nuevo de producción, Promise.race o cancelación física del driver. Una operación/cierre en vuelo puede superar el presupuesto. No se simulan caída real de red/host/SIGKILL ni se garantizan RTO o durabilidad tras pérdida de energía. Un archivo completo tras cancelar puede carecer de la sincronización final del directorio; se conserva y exige verificación posterior, sin certificación de persistencia independiente.

## Pruebas y evidencia

26 unidades nuevas; dirigida132/132,0fallos/omisiones/cancelaciones (2832.903424ms). Captura con control inválido/abortado/vencido, aborto por fase, dos índices en vuelo, cierre de sesión, archivo vacío/parcial/completo conservado, lectura interrumpida, fsync/cierre tardíos, fallo de cierre sin éxito, reintento sin reescribir, señal/límite compartidos y CLI/señales/cierres/limpieza. Se mantienen las pruebas previas de permisos, lectura estable de llave, snapshots e índices; el mock del CLI resuelve ahora las dependencias relativas desde el archivo real para cargar el control existente.

Integración nativa prevista: un subcaso nuevo en el fixture existente,15TAP totales y sin nuevas bases. Con lector real del origen sintético, abortar después de listIndexes confirmado, exigir0find/0escrituras, como máximo2índices del primer lote, ningún archivo nuevo y fuente BSON/índices/UUID/archivo previo conservados. Después capturar/archivar normalmente, verificar68colecciones/4documentos y repetir el mismo archivo sin sobrescribir. Pendiente hasta CI del SHA exacto. Las unidades de archivo usan filesystem real y fallos/señales controlados en operaciones concretas; no equivalen a un corte físico de disco o red.

[Evidencia versionada](evidencias/CANCELACION_CAPTURA_R331.json). ci:personal353 totales/349aprobadas/4omitidas/0fallos (5404.051688ms). Suite amplia en curso al redactar; CI antigua no valida código nuevo. Publicar con expected_sha/force:false y árbol local/remoto idénticos tras confirmar HEAD; exigir CI del SHA exacto y conservar fallos reales.

## Alcance y siguiente

No cambia cifrado/formato, dinero, cuotas/Retry-After, dependencias, workflow,105casos Mongo/32callbacks backend, concurrencia2,48altas/bcrypt12, backend protegido/golden/normalizadores ni límites180000/120000/60000ms/job8min. El límite de la operación capturar es independiente de esos gates; no se aumenta ni desactiva ninguno. No hay nueva interfaz/dispositivo aprobado.

Gate --enforce sigueexit1: faltan permisos efectivos Mongo/anclajes independientes/cobertura operativa de escrituras. #407/custodio real/auditoría independiente cuando corresponda, backups independientes/retención/acceso/claves/restauración aislada/RPO-RTO, roles/índices/validadores/migración/compatibilidad/dispositivos/aceptación operativa reales siguen pendientes. Dos moderadas de desarrollo conocidas pendientes; escaneo nuevo por confirmar. Flags de custodia/retención productivas siguenfalse.

Sin main, Empresarial/Blushéa, merge a feature, Render, datos reales, borrados/restauraciones destructivas, servicios/costos nuevos. Siguiente: verificar CI exacta y el subcaso nativo; revisar estabilidad de la llave de captura entre fases y continuar protección de datos/evidencia operativa real, sin repetir bloques cerrados ni atribuir tiempos entre runners a una causa no demostrada. Documento/JSON/Git son checkpoint recuperable; no dependen de logs temporales ni historial del chat. Tarea activa.

Validación local final: módulo4589 totales/4580 aprobadas/9 omitidas/0 fallos-cancelaciones (203556.854602ms); ci:personal349 aprobadas/4 omitidas (4324.046495ms). CI del SHA nuevo pendiente.

## Cierre verificado

Fuente `56d3e97e62da178202a334b935e97fe2e0049b1d`, árbol `01ffa14b99ec5c7f338e220b8f44f1768e639868`, padre07569308d6b86e35ad81b4fb0ecc1e8caab95502. Publicación con lease/force:false e igualdad de árboles. CI12/12, intento1, SHA exacto: [Seguridad50710256055](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50710256055)4/4 y [V8150710256117](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50710256117)8/8. Módulo4589 totales/4580 aprobadas/9omitidas/0fallos (188685.219149ms); núcleo85 y contratos61 aprobados, Chromium aprobado. Mongo117/117 (141692.894969ms), backend33/33 (94867.871339ms), fixture15/15 (12075.574828ms),sin fallos/cancelaciones/omisiones en esas integraciones. Escaneo0producción/2moderadas desarrollo pendientes.

Nuevo caso nativo:2listIndexes confirmados,0find/0escrituras de fuente y ningún archivo nuevo durante aborto. Fuente BSON/índices/UUID y archivo previo literales,0listeners restantes. Captura posterior real de68colecciones/4documentos verificada; repetición conserva inode/mtime/bytes. SHA sintético fdf6021b0cd22613c2b0429fbf3b26f283f57afee0e3071c6570ca6564d8974c. Las pruebas de escritura parcial/fsync/cierre usan filesystem real con inyección controlada; no son fallo físico de almacenamiento. No acredita custodia independiente ni estabilidad productiva.

Un bloque completo,26unidades nuevas y1caso nativo nuevo. Checkpoint documental hijo de la fuente; verificar su propio CI tras publicar. #407/--enforce1 y aceptación operativa siguen pendientes, sin merge/Render/main/Empresarial/Blushéa/datos reales/costos nuevos. Próximo paso: revisar estabilidad de llave entre fases de captura/archivo y continuar protección de datos/evidencia externa real. Tarea activa.
