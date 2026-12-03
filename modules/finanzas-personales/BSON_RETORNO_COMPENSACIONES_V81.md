# Presupuesto BSON y retorno compensatorio — r174

3 de diciembre de 2026 (Colombia), reloj10:54:04UTC /05:54:04Bogotá. Solo Finanzas Personales. HEAD remoto/FETCH_HEAD `f9a2ea895484d2fe2890dacf268305e18d724315`, árbol `a18413727cdf77e13e2937832fd4031b055b6bac`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. Merge-tree de base/padre devuelve el árbol del padre sin conflictos de contenido. [PR389](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/pull/389) abierto/sin merge; [#407](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/issues/407) issue abierto/cuatro comentarios. Instrucciones, matriz e informe r173 revisados. Sin AGENTS.md en checkout ni ancestros consultados.

## Bloque funcional: admisión por bytes y espacio para restaurar

El cupo10000 de r173 reserva filas para retornar anulaciones, pero no dimensionaba documentos. Podía haber filas disponibles sin presupuesto suficiente para otro evento que conserva un original voluminoso. Se incorpora un presupuesto de16MiB de **BSON reconstruido** para la cadena compensatoria, con reserva de bytes por anulación pendiente. No es reserva financiera ni cambia Disponible Hoy. No se constató pérdida ni explotación de datos reales.

Nuevo `bytesCompensacionPersonal.service.js`. Calcula tamaño BSON con la biblioteca del driver y cuenta UTF8, nombres de campos, tipos y overhead; no usa longitud JSON como sustituto. La consulta del registrador lee también _id para medir su valor deserializado y luego lo separa del payload firmado. Una WeakMap liga la medida al array de lectura normalizado. No introduce _id en el hash histórico ni reescribe fuentes. Propuestas/arrays construidos sin _id cuentan el ObjectId que añade el esquema; arrays derivados fuera de la lectura usan ese cálculo reconstruido, sin atribuirlo al servidor.

Cada anulación vigente conserva una cota de retorno: tamaño BSON de un evento RESTAURACION del esquema actual, original/identidad y anulación exactos, clave idempotente máxima128, más16KiB para contexto validado y overhead. El original de un movimiento anulado no cambia por correcciones: se exige restaurarlo antes. Cubre ingreso/gasto y pagos de deuda soportados por el constructor, incluidas variantes de capital/pago real. No inventa anulación de un cobro que exige otro flujo. Un cambio futuro de esquema/auditoría requiere revisar la cota.

| Acción/estado | Condición de admisión |
| --- | --- |
| Anulación | Bytes actuales+nuevo evento+cotas de todas las anuladas, incluida la nueva, dentro de16MiB. Mantiene también cupo de filas. |
| Corrección | No consume bytes ni filas reservadas para retorno de otra anulación. |
| Restauración | Consume solo su propia cota; el evento debe caber en ella y el tamaño reconstruido del conjunto no superan16MiB. Mantiene cotas de otras anuladas. |
| Déficit histórico de reserva conservadora | Puede retornar lo que cabe sin empeorar bytes ocupados+reservados. No habilita anulaciones/correcciones nuevas sobre ese déficit. |
| Cadena que ya supera16MiB reconstruidos | Falla sin confirmar un prefijo ni anexar datos. Conserva originales; requiere inventario/ampliación auditada, no limpieza. |
| Persistencia | Tras INSERT, relectura de cadena/cursor, verificación de conteo/retornos/hash y repetición de presupuesto sobre datos deserializados persistidos. Fallo aborta evento/CAS y la transacción financiera del llamador. |

Los errores nuevos explican en español que falta capacidad para conservar la recuperación o que el retorno supera su espacio reservado; no muestran datos privados ni exigen al usuario interpretar BSON. Exceso del conjunto422; admisión sin cupo409. Se conserva el máximo10000, el CAS por propietario, índices y validaciones de cadena/estado/anulación/saldo. No se amplían límites ni se desactivan gates para aparentar preparación.

## Alcance de la medida y límites explícitos

**No es lectura raw BSON ni medición física del servidor.** Se mide representación BSON de objetos deserializados, incluidos los _id leídos. Promociones de tipos del driver u otras diferencias de codificación pueden diferir del almacenamiento original. El presupuesto es una política de admisión reproducible para el esquema actual, no un informe de tamaño físico de MongoDB.

La consulta existente sigue materializando hasta10001 documentos antes de medir. Este cambio no impide recibir un documento sobredimensionado ni limita la memoria, red o CPU de esa carga inicial. Se mantiene maxTimeMS5000 por consulta, sin presentarlo como límite de toda la operación. Un lector nativo por cursor con bytes raw antes de deserializar y cierre verificado sigue pendiente para ese riesgo; también presupuesto global de transporte/tiempo y ensayos de carga. No se atribuye esa protección al cambio actual.

Históricos fuera de capacidad, insuficiencia de saldo, corrupción, permisos/índices/red o cambio de esquema pueden impedir restaurar. No se garantiza recuperación ni pérdida imposible. No se borra ni modifica un original para recuperar capacidad. Antes de liberar, inventariar tamaños, tipos, reservas y compatibilidad de históricos reales en un entorno autorizado.

## Integración y compatibilidad

El lector compartido `leerCadenaVerificada` exige presupuesto del conjunto antes de validar/confirmar la cadena. El registrador usa la política antes de CAS y después de la relectura de persistencia r173; los llamadores de caja/cuotas/préstamos mantienen su transacción atómica y replay. El detalle de bytes no se persiste como otro contador que pueda divergir.

Sin cambios en respuestas/rutas, hash histórico, esquema, colecciones/índices/roles, contrato3 de resumen, política29 o backupV35/48 y lecturaV34/47. No necesita migración. Una cadena que antes pasaba solo el límite de filas puede ahora rechazarse por bytes: confirmar compatibilidad operativa antes de producción. No se acredita que otros lectores propios del módulo hayan adoptado este presupuesto; aquí se cubre el lector compartido del registrador. No hay cambios de UI ni reservas/aportes/liberaciones financieras de metas.

## Evidencia local y ensayo real preparado

Doce pruebas nuevas en `bytesRetornoCompensacion.test.js`:

- BSON/UTF8/ObjectId presupuestado sin mutar payload; _id leído voluminoso medido y separado sin cambiar hash.
- Frontera exacta16MiB entre datos y cota, y un byte adicional rechazado antes de CAS/INSERT.
- Registrador admite anulación/restauración dentro de presupuesto; deltas opuestos exactos y originales conservados.
- Corrección ajena sin consumir retorno, y cotas independientes al restaurar solo una de dos anuladas.
- Conjunto excedido sin aceptar prefijo ni mover cursor.
- Cota para clave máxima/contexto y tipos de pago soportados; otro flujo no obtiene una anulación inventada.
- Déficit histórico conservador que puede reducirse y retorno que no cabe físicamente rechazado.
- Retorno no puede superar su cota ni usar un delta de bytes inválido.

Las fronteras usan16MiB reales de representación BSON y originales sintéticos voluminosos por movimiento; no se reduce el umbral para pasar la prueba. Constructor/hash/registrador reales con persistencia/CAS/rollback simulados. No equivalen a transacciones o almacenamiento físico Mongo reales.

Grupo dirigido de bytes, filas, intención estable, registrador y contextos de cuota:61/61 aprobadas,0 fallos/omisiones/cancelaciones,7720.017922ms. Suite completa `node --test test/finanzas-personales/*.test.js`:1865 casos,1856 aprobados,9 omitidos,0 fallos/cancelaciones,16709.708315ms tras los últimos cambios funcionales. `npm run ci:personal`:353 casos,349 aprobados,4 omitidos,0 fallos/cancelaciones,1382.479786ms. Omisiones externas no son aprobaciones. Sintaxis de los tres servicios/helper y diff --check correctos. Los tiempos son resultados locales, no garantía de latencia/escala.

El helper Mongo `restauracionCajaAutorizada.js` conserva casos existentes y comprueba presupuesto reconstruido+reserva tras anular, cota positiva, cota cero al restaurar y bytes ocupados dentro de límite. Marcador `FP_COMPENSACION_BSON_RETORNO`. **Preparado, no ejecutado aquí**. La frontera de16MiB y el byte adicional quedan acreditados solo en simulación hasta obtener ejecución real.

## Bloqueos reales y siguiente paso

Actions REST del padre exacto sin filtro de evento devuelve `total_count:0,workflow_runs:[]`, causa desconocida. No hay dispatch nuevo disponible ni run exacto fallido para reintentar. CI remota pendiente. Exigir tres workflows/13jobs y Mongo110/Chromium33 del SHA publicado sin fallos/omisiones/cancelaciones, con marcadores recientes; no cambiar base/estado/gates para simular aprobación.

Mongo local sigue bloqueado según [evidencia r172](evidencias/MONGO_ARRANQUE_LOCAL_R172.json): arranque con auth/loopback terminó exit100/open:Operation not permitted antes de conexión. No se repitió un intento idéntico ni se alteraron permisos/aislamiento. Falta entorno autorizado capaz de arrancar mongod o diagnóstico del operador; el log no identifica el archivo concreto de EPERM. No se acredita configuración productiva, backup/restore ni custodia independiente con ese intento.

1. Retomar informe/matriz/instrucciones, HEAD/base,389/407 y CI exacta; lease y alcance personal. Ejecutar Mongo con casos r170–174 e inventariar históricos/reservas/compatibilidad antes de liberar.
2. Implementar lectura de cadena por cursor/BSON raw, límites antes de deserializar y cierre seguro, coordinada con lectores/GET/backup; comprobar presupuesto total de transporte/CPU/red sin podas. Este lote solo completa admisión por representación BSON y cota de retorno.
3. Completar reservas/aportes/liberaciones financieras con cuenta propia, consentimiento/importes exactos, eventos append-only/recibos GET/idempotencia/transacción y serialización de todos los escritores de caja. Descontar disponible una sola vez sin reducir patrimonio por reserva ni inferir fondos de acumulados declarados.
4. Obtener UI380/1280/Safari/dispositivos/copia/archivo/recuperación reales; resolver #407/custodio/anclas/auditoría independientes, backups durables completos/retención/accesos/credenciales separados/restore aislado/RPO-RTO, roles sin UPDATE/DELETE histórico, índices/validadores/migración/configuración, seguridad/concurrencia/carga e informe final trazable.

Aceptación global pendiente. Tarea activa con bloques independientes. Sin merge a feature/main, cambios Empresarial/Blushéa, Render parcial, datos reales, operaciones destructivas ni costos nuevos. Sin certificaciones o garantías absolutas inventadas.

## Publicación y checkpoint r174

Código `b4256b36b9ca76a267c7da8beb4ef2d83ed01d85`; padre `f9a2ea895484d2fe2890dacf268305e18d724315`; árbol `ab83b5c0191804ceccc105f005be67d2ca7081e0`, idéntico al índice local probado. Siete archivos personales explícitos; fast-forward con lease en integration/fp-hormiga-clasificacion-credito-v81. PR389 abierto/base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`, sin merge.

Consulta del3 de diciembre de2026 a10:58:38UTC /05:58:38Bogotá: Actions REST del SHA de código sin filtro de evento devuelve `total_count:0,workflow_runs:[]`. CI remota pendiente, no verde. El checkpoint documental descendiente conserva resultados/criterios/plan; su SHA se obtiene de HEAD remoto/mensaje de commit, sin autorreferencia circular. Exigir CI propia del checkpoint. Mongo EPERM/#407/custodia/operación siguen pendientes; sin Render ni datos reales. Siguiente: Mongo autorizado, lectura por cursor/BSON raw y presupuesto global; reservas/aportes/liberaciones financieras coordinadas con caja. Este lote controla representación BSON y cota de retorno, sin certificar bytes físicos ni memoria inicial.
