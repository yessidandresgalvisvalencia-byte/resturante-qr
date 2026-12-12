# GRUK Finanzas Personales
Producto desacoplado del ERP empresarial. La propiedad de datos se resuelve exclusivamente por userId; no comparte empresaId ni colecciones financieras empresariales.

API inicial:
- POST /api/finanzas-personales/movimientos
- GET /api/finanzas-personales/resumen
- GET /api/finanzas-personales/analisis
- POST /api/finanzas-personales/creditos/simular

Las futuras integraciones bancarias deben exigir consentimiento explícito, webhooks idempotentes y gestión segura de secretos. Nunca almacenar credenciales bancarias del usuario.

**Cierre base desde interfaz (r274):** conserva decisión antes del POST con clave/cuerpo originales, exige GET propio y recibo archivado antes de resolver explícitamente y mantiene historial literal.404/conflicto/cuota/sesión conservan bloqueo. UI para control activo: cuarentena con cierre y copia portátil aún pendientes. CI12/12 de f828b89136b879775bbea651a485e6d452f89d3a;16 casos nuevos, Mongo117/117 y Chromium18/18. [Plan y límites](CIERRE_BASE_INTERFAZ_V81.md); [evidencia](evidencias/CIERRE_BASE_INTERFAZ_R274.json). Sin merge ni Render.

**Archivo verificable de cierre base (r273):** componente conserva decisión y recibo literales, coteja C1/propietario/fecha/motivo y reanuda fallos de cuota sin reemplazar originales.47 pruebas nuevas y CI12/12 para a588051076333de8519144fd5dccd249e9bebdfd. La integración en pantalla/controlador y la copia portátil del cierre siguen pendientes: no libera pendientes ni acredita saldo. [Plan, criterios y límites](ARCHIVO_CIERRE_BASE_V81.md); [evidencia](evidencias/ARCHIVO_CIERRE_BASE_R273.json).

**Cierre base atómico del servidor (r272):** POST/GET privados de cierre conservan intención y motivo en evento CIERRE_BASE de cero centavos con el mismo ID. Reintento exacto no duplica; cerrar un ID registrado o registrar uno cerrado devuelve409. Carrera de cierre/registro tiene un ganador bajo transacción e índices verificados. No cambia caja ni reescribe originales. La interfaz aún no reconoce este recibo para resolver cuarentenas; sigue bloqueada. Nuevo contrato de lectura, sin despliegue ni rollback parcial. [Contrato, pruebas y límites](CIERRE_BASE_ATOMICO_V81.md).

**Activación recuperable base (r271):** instala evidencias locales de hasta100 referencias con recibos propios cotejados en esta sesión, por confirmación explícita. Conserva originales y constancias; cuota parcial se retoma con el mismo plan sin sobrescribir. Recarga/salida/JWT nuevo exigen cotejo y revalidación, preservando entradas y pendientes posteriores. No registra dinero ni acredita saldo actual: Disponible Hoy requiere lectura financiera actual consistente. Copias mayores o sin recibos siguen íntegras y bloqueadas. [Plan, criterios y límites](ACTIVACION_BASE_RECUPERABLE_V81.md).

**Cuarentena recuperable base (r270):** conserva el paquete original de una copia validada, retoma tras recarga y coteja recibos propios por GET explícito. Conservar y cotejar por sí solos mantienen bloqueados registros y asesoría. La activación explícita acotada se añadió en r271; no acredita saldo actual ni sustituye originales. Necesita archivo cifrado original y frase aparte. [Plan, criterios y límites](CUARENTENA_BASE_RECUPERABLE_V81.md).

## Ledger V81 (rama de desarrollo; no desplegado)

**Precondición de escritura y replay (r260):** antes de abrir la transacción, el servidor consulta los índices Mongo reales en cada intento. Exige unicidad completa ascendente de eventos `usuarioId/eventId` y `usuarioId/version`, y de cabezas `usuarioId`; ANULACION exige además su parcial exacto. Sin cobertura verificada responde503 y conserva la misma referencia para reintentar. La aplicación no repara índices ni borra datos. La comprobación anterior a la transacción no sustituye permisos administrativos restrictivos ni verificación productiva. [Contrato, pruebas y límites](INDICES_ESCRITOR_LEDGER_V81.md).

**Capacidad de lectura (r261):** saldo verificado e integridad miden BSON antes de descargar la cadena completa en el mismo snapshot. Admiten hasta2000 eventos y8MiB combinados de eventos/cabeza; fuera de capacidad responden422 sin saldo parcial. Errores de lectura responden503 sin detalles Mongo. No se elimina ni compacta historial. Desde r262, el escritor V81 también mide antes y después de cada alta dentro de la transacción: superar la cota revierte evento y cabeza. Replays dentro de capacidad siguen auditándose sin duplicar. La ampliación verificable de capacidad y cobertura de otros lectores/escritores requiere trabajo adicional. [Contrato y límites](LECTURA_ACOTADA_LEDGER_V81.md).

**Admisión atómica (r262):** no se admiten nuevos eventos, incluidas compensaciones, si su resultado supera la capacidad. Nunca borres ni compactes historia para liberarla. HTTP422 conserva solicitud/clave; la API de interfaz mantiene la referencia pendiente y el bloqueo de asesoría. Desde r264, nuevas solicitudes base conservan cuerpo local antes de enviar y una vista de solo lectura; desde r265 existe consulta/cotejo explícito del recibo histórico propio; desde r266 se conserva localmente el recibo cotejado; desde r267 hay resolución explícita conservando cuerpo/recibo; desde r269 hay descarga cifrada y revisión aislada; desde r271 hay activación local acotada de copias con hasta100 recibos cotejados; recuperación completa y custodia independiente siguen pendientes. Restituciones mantienen su cuerpo recuperable. [Contrato, pruebas y límites](CAPACIDAD_ESCRITOR_LEDGER_V81.md).

**Recibos y selección (r263):** las tres consultas de restitución/cierre/elegibles también usan medición BSON antes de descargar y auditoría completa de cadena/proyección en el mismo snapshot. Cotas sin aumento:2000 eventos/8MiB y200 anulaciones elegibles. Un422 conserva el pendiente y no entrega un resultado parcial; tampoco demuestra que la intención no se hubiera confirmado. Para cadenas superiores hace falta ampliar el lector de manera verificable, sin recortar fuentes. [Contrato y límites](RECIBOS_RESTITUCION_ACOTADOS_V81.md).

**Solicitud base local (r264):** en Inicio, «Ver solicitudes originales V81» muestra ingresos/gastos pendientes conservados antes del POST, con monto textual exacto, cuerpo e ID. Recargar no reenvía ni confirma. Fallo local de escritura bloquea el envío; clave discordante/cuerpo alterado bloquean. Legados sin cuerpo permanecen sin reconstrucción. Es copia de sesión sin cifrado adicional: no es backup independiente ni prueba de servidor y puede perderse al cerrar/limpiar la pestaña. [Contrato, pruebas y límites](SOLICITUD_BASE_CONSERVADA_V81.md).

**Recibo base propio (r265):** «Consultar registro propio» ejecuta GET privado solo por clic; coteja solicitud conservada/propietario/centavos exactos/hash C1. Un recibo histórico no certifica saldo actual, no resuelve el pendiente ni reenvía. Ausencia o fallo conserva original y bloqueo; sin datos parciales. [Contrato, pruebas y límites](RECIBO_BASE_PROPIO_V81.md).

**Conservar recibo base (r266):** el cotejo exitoso guarda recibo literal y vínculo al cuerpo original en esta pestaña; recargar lo verifica y muestra sin GET. Repetir no sobrescribe, contradicción/cuota/escritura ignorada no declaran conservación. Solicitud y control siguen pendientes, sin reenvío ni caja. Copia de sesión sin cifrado adicional, no backup independiente. [Contrato, pruebas y límites](ARCHIVO_RECIBO_BASE_V81.md).

**Resolver pendiente base (r267):** confirmación explícita, cuerpo/recibo verificados y catálogo legible antes de cerrar. «Ver recibos base conservados» mantiene evidencia tras cierre/recarga; no GET/POST adicionales ni caja. Invalida Disponible Hoy, no certifica saldo actual. Cuota/interrupción/corrupción/capacidad conservan originales sin cierre ficticio; catálogo máximo100 entradas/4MiB y copia local de sesión, no backup independiente. [Contrato, pruebas y límites](RESOLUCION_BASE_CONSERVADA_V81.md). Desde r268 el reconocimiento automático base exige recibo propio vinculado y conservación verificada; la cobertura global sigue pendiente.

**Reconocimiento base (r268):** POST201 no basta: GET propio cotejado con ACK/cuerpo y conservación de recibo/catálogo antes de cerrar. Fallo conserva pendiente sin reenviar POST; CONFIRMADA genérica desde cliente anterior no lo resuelve. No acredita saldo actual. [Contrato, pruebas y límites](ACK_BASE_VINCULANTE_V81.md).

**Copia base cifrada (r269):** descarga con frase privada y apertura en revisión aislada del mismo usuario, recuperando cuerpos/recibos exactos sin instalar datos ni enviar HTTP. Cifrado existente AES-256-GCM/PBKDF2; no modifica originales. Comprobar archivo y guardar frase aparte: no acredita backup independiente ni recuperación productiva. [Contrato, pruebas y límites](COPIA_BASE_CIFRADA_REVISION_V81.md).

Las rutas del ledger V81 están protegidas por `personalAuth` y `entitlement` (JWT personal verificado y sesión vigente). No se admite elegir `usuarioId` mediante el cuerpo de la solicitud.

- `GET /api/finanzas-personales/v81/integridad`: verificación de cadena del usuario autenticado. Responde `SIN_INICIALIZAR`, `SIN_MOVIMIENTOS`, `VERIFICADA` o `FALLIDA`.
- `POST /api/finanzas-personales/v81/movimientos`: registra un ingreso o gasto inmutable. JSON permitido: `{"id":"registro_0001","tipo":"GASTO","montoCop":"25000.30","fechaContable":"2026-01-01","timestamp":"2026-01-01T10:00:00-05:00"}`. El monto va como **texto decimal**, nunca un número de coma flotante. `id` debe ser estable entre reintentos.
- La primera escritura requiere una instancia de MongoDB configurada como replica set por el uso de transacciones. Fallos de clave única y concurrencia se presentan como conflictos; el cliente debe reintentar con el **mismo** identificador, no crear otro.

**Aislamiento:** el controlador extrae la identidad de `req.personalAuth`; el servicio de persistencia filtra por `usuarioId` en todas sus lecturas/escrituras. Las pruebas de integración del commit `d2cd416` confirmaron que dos solicitudes simultáneas con el mismo `id` crean un único evento en MongoDB aislado. No equivale a una auditoría externa ni autoriza todavía un despliegue.

**Limitaciones pendientes:** autenticación de extremos HTTP con token real y revocación bajo carga, rate limiting específico de escrituras V81, conciliación contra el libro personal existente, monitoreo, copias de seguridad y ejercicios de recuperación. Este ledger no se incorpora automáticamente al saldo de caja existente.

## Restitución V81 y recibos (desarrollo, sin despliegue)

POST `/api/finanzas-personales/v81/restituciones` recibe la anulación exacta, su hash, clave estable y confirmación explícita. GET `/api/finanzas-personales/v81/restituciones/recibos/:id` recupera la confirmación histórica propia sin reenviar escrituras ni certificar el estado actual. Ambas rutas requieren JWT, entitlement y el limitador V81. No modifican caja. Contrato, casos de fallo y pendientes de UI/auditoría contextual: [RESTITUCION_LEDGER_HTTP_V81.md](RESTITUCION_LEDGER_HTTP_V81.md). No habilitar en producción hasta resolver compatibilidad y la matriz completa.

GET `/api/finanzas-personales/v81/restituciones/elegibles` selecciona solo anulaciones propias vigentes con tipo/importe corregidos exactos y cabeza observada, sin autorizar una restitución futura. Contrato/capacidad y casos de fallo: [SELECCION_RESTITUCION_LEDGER_V81.md](SELECCION_RESTITUCION_LEDGER_V81.md). La interfaz de desarrollo está en Patrimonio: [INTERFAZ_RESTITUCION_LEDGER_V81.md](INTERFAZ_RESTITUCION_LEDGER_V81.md). Conserva intención exacta y recupera por GET; su diario local no es una copia independiente ni cifrada. Copia cifrada recuperable por el mismo propietario: [COPIA_RESTITUCION_LEDGER_V81.md](COPIA_RESTITUCION_LEDGER_V81.md). Importar exige confirmación y GET posterior, conserva originales y no sustituye otro diario. El archivo exportado está cifrado; el almacenamiento local activo sigue sin cifrar. La instalación incierta bloquea consulta/reintento antes de HTTP y las confirmaciones contrastan diario/marca/origen antes de escribir: [ESTADO_RESTITUCION_CONCURRENTE_V81.md](ESTADO_RESTITUCION_CONCURRENTE_V81.md). El backend de cierre no aplicado reserva la misma clave, conserva intención/motivo y devuelve constancia negativa propia: [CIERRE_RESTITUCION_LEDGER_V81.md](CIERRE_RESTITUCION_LEDGER_V81.md). Interfaz y recuperación explícitas: [INTERFAZ_CIERRE_RESTITUCION_LEDGER_V81.md](INTERFAZ_CIERRE_RESTITUCION_LEDGER_V81.md). Conserva decisión/original antes de API, exige GET propio antes de liberar y mantiene cierre/recibo en copia cifrada;404 no libera. Si se aplicó, permite consultar el recibo positivo sin fingir no aplicación. Archivo explícito con originales literales, consulta paginada, capacidad activa y recuperación de copias: [ARCHIVO_RESTITUCION_LEDGER_V81.md](ARCHIVO_RESTITUCION_LEDGER_V81.md). Las filas archivadas importadas requieren GET nuevo; no hay limpieza ni reenvío desde el archivo. Validación manual/dispositivos físicos y rendimiento a máxima capacidad siguen pendientes.

Las nuevas restituciones V81 conservan contexto mínimo ligado al hash: token del peer por dueño/día/dominio sin IP ni User-Agent crudos y categorías de dispositivo no verificadas. El replay conserva la evidencia original; una nueva restitución HTTP falla503 si su clave contextual no está verificada. Contrato, compatibilidad y límites: [CONTEXTO_RESTITUCION_LEDGER_V81.md](CONTEXTO_RESTITUCION_LEDGER_V81.md). Los nuevos ingresos, gastos, correcciones y anulaciones del ledger base también conservan contexto de su dominio: [CONTEXTO_LEDGER_BASE_V81.md](CONTEXTO_LEDGER_BASE_V81.md). Replay y legados conservan evidencia/hashes originales; HTTP nuevo sin clave verificada falla503 y los rechazos previos a auth conservan no-store. No equivale a auditoría contextual retrospectiva ni certifica otros libros de la aplicación.

## Consultar y conservar el recibo de vínculo histórico

En Patrimonio, consulta el ID original del movimiento por GET. Puedes descargar el recibo público cifrado y abrirlo en otra vista del mismo propietario: queda sin cotejar hasta consultar el servidor y comparar todos los campos. No crea vínculos ni reenvía confirmaciones, no mueve caja ni verifica saldo bancario. La vista conserva solo memoria; guarda archivo y frase aparte. No incluye solicitudes pendientes ni sustituye respaldo independiente. [Plan, contrato, aceptación y límites](INTERFAZ_RECIBO_VINCULO_HISTORICO_V81.md), [evidencia r256](evidencias/INTERFAZ_RECIBO_VINCULO_R256.json). La creación de vínculos desde pantalla con intención/clave/diario sigue fuera de este visor. Desarrollo en GitHub, sin despliegue.

## Vínculos históricos: contexto y recibo propio V81

Los nuevos vínculos conservan contexto mínimo privado y hash de referencia; diagnóstico y conciliación validan prueba completa antes de usarla. GET `/api/finanzas-personales/v81/vinculos-historicos/recibos/:movimientoId` recupera el recibo del propietario sin claves contextual/idempotente ni POST, incluso con cuenta retirada. No acredita saldo ni altera caja. Legados mantienen originales sin contexto inventado; prueba parcial/manipulada bloquea. [Contrato, aceptación, compatibilidad y límites](CONTEXTO_VINCULOS_HISTORICOS_V81.md), [evidencia r255](evidencias/CONTEXTO_VINCULOS_HISTORICOS_R255.json). Interfaz específica de recuperación pendiente. Un hash local no sustituye ancla/custodio independiente; control total de DB permite recalcular o retirar los tres campos. Desarrollo publicado en GitHub; sin despliegue.

## Matriz de artefactos backend V81

[CLI, catálogo y criterios](MATRIZ_ARTEFACTOS_BACKEND_LEDGER_V81.md) ejecutan adaptador/cadena/C2 de tres commits con fuentes/dependencias propias exactas, lock común y Mongoose real identificado.39 cruces confirman BigInt y rechazos; r252/r253 omiten ciertos campos persistidos que el lector de entrada rechaza. [Evidencia r258](evidencias/MATRIZ_ARTEFACTOS_BACKEND_R258.json). No se ejecutan persistencia, cabezas Mongo, APIs ni servidor completo, y ningún resultado autoriza rollback, migración o despliegue. No retirar contexto ni reescribir historia para regresar de versión.

## Matriz ejecutable de artefactos del diario de restitución V81

[CLI, catálogo y criterios](MATRIZ_ARTEFACTOS_DIARIO_RESTITUCION_V81.md) ejecutan fuentes JavaScript exactas identificadas por commit/blob Git/SHA256 contra diarios y copias sintéticos:21 lecturas/9 cruces, sin HTTP ni DB. Se confirma que r251 rechaza archivo v2/copia; no retirar archivos ni campos para regresar de versión. [Evidencia completa r257](evidencias/MATRIZ_ARTEFACTOS_DIARIO_R257.json). No certifica aplicación/bundle completo ni compatibilidad global, y no autoriza rollback, migración o despliegue.

## Compatibilidad conservadora de lectura V81

Los lectores, recibos y escritor rechazan campos persistidos desconocidos en eventos/cabezas sin eliminar ni reparar datos. El diagnóstico interno por propietario analiza una instantánea acotada, enumera capacidades y compara perfiles de contrato: [COMPATIBILIDAD_LECTURA_LEDGER_V81.md](COMPATIBILIDAD_LECTURA_LEDGER_V81.md). Una cadena vacía no demuestra compatibilidad. Ningún resultado autoriza migración/despliegue ni certifica binarios antiguos o la operación productiva. No hay nueva ruta pública.

## Limitador de escrituras V81 — requisitos de producción

En `NODE_ENV=production`, la ruta `POST /api/finanzas-personales/v81/movimientos` exige `GRUK_V81_RATE_LIMIT_MODE=redis` y un cliente Redis listo e inyectado en `app.locals.redisV81`. Si falta cualquiera, responde `503` y no escribe movimientos. El modo local queda reservado para desarrollo y pruebas: **no** asegura una cuota global entre servidores. El cliente debe inicializarse con `iniciarRedisV81(app,{crearCliente})` usando `GRUK_V81_REDIS_URL` con esquema `rediss://` (TLS en producción). El proyecto compartido todavía **no** incorpora una dependencia concreta de Redis ni llama ese inicializador en `app.js`: no activar el modo distribuido en producción hasta implementar y verificar ambos pasos.

## Prueba de concurrencia V81 con MongoDB real (aislada)

Se añadió `test/gruk/ledger-v81-mongo-idempotencia-real.test.js` para comprobar en un replica set de **pruebas** que dos altas simultáneas con la misma clave no generan dos eventos, que un replay con importe modificado da conflicto y que un identificador igual entre usuarios mantiene el aislamiento.

- Requiere `GRUK_V81_TEST_MONGO_URI` con el **nombre de la base de datos dentro de la URL** empezando por `gruk_v81_test_`, por ejemplo `mongodb://127.0.0.1:27017/gruk_v81_test_integracion?replicaSet=rs0`.
- Nunca ejecutarla con `NODE_ENV=production`. El test exige un servidor de loopback (`127.0.0.1` o `localhost`), base de pruebas explícita, protocolo `mongodb://`, `replicaSet` y ausencia de credenciales en la URI. Sin estos requisitos la suite general marca la integración como **omitida**, lo que NO constituye validación.
- Ejecutar `npm run test:personal:mongo-idempotencia` tras levantar el replica set local y configurar su URI. **Este comando exige la URI antes de ejecutar** y falla con código distinto de cero si no se proporcionó una instancia de pruebas válida. Para CI, usar un servicio MongoDB efímero dedicado y revisar que el test termine sin fallos ni omisiones.
- La limpieza elimina únicamente registros de los dos identificadores aleatorios generados por la prueba; no realiza `dropDatabase`.
- No alcanza los endpoints HTTP, el JWT real ni el entorno de producción. Esas pruebas siguen pendientes antes del despliegue.


## Respaldo operativo personal (desarrollo, sin despliegue)

[Operación de captura y verificación offline](OPERACION_RESPALDO_SOLO_LECTURA_V81.md): herramienta con credencial de lectura y llave por descriptor heredado. Conserva originales, exige archivo privado y no restaura ni borra. Custodia/retención independientes, Mongo autorizado, CI exacta y aceptación final continúan pendientes.

[Reverificación posterior del ensayo restaurado](REVERIFICAR_RESTAURACION_CUARENTENA_V81.md): contrasta archivo autenticado y destino aislado mediante lectura snapshot, conserva cuarentena y no habilita producción. Ensayo físico y evidencias independientes pendientes.

[Operación de reverificación del ensayo](OPERACION_REVERIFICACION_ENSAYO_V81.md): archivo privado, llave FD3 y credencial lectora FD4; rechaza privilegios de escritura antes de consultar datos. No restaura ni promueve cuarentena. Ensayo Mongo físico pendiente.
