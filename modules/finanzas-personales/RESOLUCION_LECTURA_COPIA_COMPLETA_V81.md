# Resolver por lectura una copia completa no confirmada — r327

## Plan, entrada y criterios

Un bloque funcional de verificación del flujo existente: resolver por lectura una copia completa cuando la operación se cancela después de escribir el guard final. No crear otro API/CLI de restauración ni simular avance con refactorizaciones. Entrada verificada el20 de diciembre de2026 (Colombia): PR389 abierto/no fusionado, HEAD `1dd5c07897a208512be32f872c08a92b9bd5598c`, árbol `f735b83835da9140c98b8fd753a2165f63c6dd9f`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI50660743565 success. #407 sigue abierto/cuatro comentarios, actualizado2026-10-21T00:54:19Z, sin evidencia independiente nueva. No hay AGENTS.md adicionales. Revisión de gasto inteligente confirma horizonte/fecha futura/importes/conciliación/obligaciones estrictos; no se repite implementación.

- En destino nuevo y aislado, ejecutar restauración r325/r326 con lector y restaurador distintos; observar respuesta real del update del guard final y solicitar aborto con AbortController. La operación debe rechazar sin devolver informe, aun cuando la copia ya esté físicamente completa.
- Conservar guard VERIFICADO/VERIFICADO_EN_CUARENTENA, archivoHash y todos los documentos. No revertir ni limpiar la copia para hacer coincidir el resultado devuelto con el estado del servidor.
- Resolver mediante informar-conservacion-ensayo existente: dos consultas API y dos CLI Node reales, sólo llave FD3 y lector FD4. No pasar FD5 ni credenciales de restaurador a la consulta.
- Comprobar correspondencia completa con archivo autenticado y banderas de revisión/no certificación. Una copia cotejada no acredita que el comando anterior entregó respuesta exitosa ni autoriza migración/producción.
- Observar cero comandos de escritura en las consultas API de este escenario; comparar antes/después BSON literal, índices, tipos/opciones y UUID de cada colección para impedir que una restauración o recreación oculta parezca una lectura.
- Repetir una restauración debe rechazar el destino ocupado sin modificarlo. Un lector con write no debe obtener informe, ni una copia incompleta existente debe acreditarse.
- Fuente y archivo originales literales al finalizar. Mantener todos los casos previos, presupuesto60s del fixture y del control cooperativo, jobs8min/Mongo180000/backend120000ms/concurrencia2/perfil/golden.
- Testigos unitarios de B.restaurarEnEnsayo rechazan cualquier invocación desde cotejo/informe; consultas repetidas/fallidas no pueden reparar ni restaurar automáticamente.

## Resolución operativa segura

Después de una respuesta perdida, error de cierre o cancelación tardía, no inferir si la operación anterior no hizo nada ni repetir su escritura sobre el mismo nombre. Consultar:

    PERSONAL_BACKUP_DIR=/ruta/privada/respaldos \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js informar-conservacion-ensayo SHA256_VERIFICADO \
      3</ruta/llave.bin 4</ruta/lector.json

Modo existente, sin cambio de contrato: archivo/directory privados, llave32bytes y credencial regular0600 del propietario, destino aislado loopback27018, NODE_ENV distinto de production. El lector debe tener sólo lectura efectiva para todo el alcance y guard. El comando no recibe FD5 y no crea usuarios/roles/colecciones/índices ni escribe copias.

Exit2 con ENSAYO_COTEJADO_NO_CERTIFICADO significa que la copia observada coincide con el archivo y aún exige revisión. No significa que la operación inicial devolvió éxito ni que hubo custodia independiente. RPO/RTO/restauración no medidos por este lector siguen null; no reutilizar tiempos del comando cuya respuesta no se recibió como si fueran mediciones verificadas del lector.

Exit1 es fallo de verificación: no afirmar recuperación, no sustituir saldos por cero ni reparar/reanudar/recrear automáticamente. Una copia incompleta permanece conservada. Otro ensayo requiere otro destino vacío, sin vaciar éste o sobrescribir producción. Una lectura repetida puede cambiar tiempos/edad, pero no debe cambiar documentos, índices o identidades.

## Pruebas y trazabilidad

Tres unidades nuevas: dos de consultas repetidas/fallidas con espía de restauración que debe permanecer en cero, y un guard que reserva el décimo destino sintético sin compartir bases anteriores. Dirigida78/78 (2197.207756ms), cero fallos/omisiones; ci:personal349 aprobadas/4 omitidas/0 fallos (4397.44248ms). Los verificadores/cálculo/CLI productivos no se modifican.

Un subcaso nativo adicional previsto en el mismo paso obligatorio del CI, de12 a13 TAP. Una nueva base sintética, guard final realmente actualizado, cancelación solicitada mediante commandStarted/commandSucceeded del driver sin falsear comandos/resultados. Dos lecturas API observadas y dos CLI con sólo FD3+FD4; preservación BSON/índices/UUID, rechazo de nueva restauración, rol writer usado como lector y copia parcial r326. El observador/prototipo se retira en finally. Resultado pendiente hasta el CI del SHA exacto.

[Evidencia estructurada](evidencias/RESOLUCION_LECTURA_R327.json). Suite global/CI exactos pendientes hasta cierre. Gate --enforce conserva exit1 por roles/anclajes/cobertura sin evidencia completa. No se alteran producto, dependencias, workflow, ensayos protegidos, golden, relojes/profilers o presupuestos.

## Límites

El caso nativo simula una cancelación tardía observada después del update confirmado del guard; no simula corte real de red, caída de host, partición de réplica o todos los puntos de SIGKILL. Comprueba una situación de resultado no confirmado que requiere leer el estado presente. No convertirla en certificación universal de pérdidas de respuesta/durabilidad o en evidencia de aprobación de producción.

Los cotejos son puntuales y acotados: detener escritores. Un archivo auténtico no prueba completitud externa, cadena contable completa, ausencia de administrador comprometido, custodia/retención independiente, estado futuro o escala de un millón de usuarios. Las credenciales/llave están co-localizadas en el fixture, no son un custodio independiente real.

#407 permanece abierto: evidencia real de custodio/retención/accesos/llaves, roles/índices administrativos/productivos, migración histórica, recuperación operativa/RPO/RTO/dispositivos/compatibilidad y liberación independiente pendientes. Persisten estabilidad temporal y dos alertas moderadas de desarrollo. No se finge preparación reduciendo controles.

Sin main/Empresarial/Blushéa, merge a feature, Render, datos reales o servicios/costos nuevos. Sólo la restauración inicial del fixture crea sus colecciones/índices sintéticos; la resolución por lectura no autoriza otra escritura ni borrado.

## Siguiente paso recuperable

Confirmar suite global/CI exacto/13 TAP nativos y publicar checkpoint con lease/force:false/árbol igual. Después priorizar diagnóstico del margen temporal de Mongo/backend y los requisitos operativos externos de #407, sin cambiar presupuestos, perfiles, casos ni golden; revisar próximos pendientes de la matriz antes de añadir otra herramienta o repetir cobertura ya probada.


Validación local r327: módulo4480 totales/4471 aprobadas/9 omitidas/0 fallos-cancelaciones (200976.402469ms); ci:personal349 aprobadas/4 omitidas/0 fallos (4397.44248ms); dirigida78/78 (2197.207756ms). Producto y workflow sin cambios, sintaxis/diff/hashes protegidos correctos. CI del SHA publicado y13 TAP nativos previstos pendientes hasta resultado real; gate --enforce1 y #407/estabilidad intactos. Sin merge/Render ni datos reales.


Cierre CI r327,20 de diciembre de2026,Colombia: fuente `07b07bf74cc7435a99a9a66514c1a1db1fff1850`, árbol `99b6a20461e3cca59f13807626a14fdc69468a19`, padre `1dd5c07897a208512be32f872c08a92b9bd5598c`; lease/force:false y árboles local/remoto iguales. **12/12**, intento1: [Seguridad50678354647](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50678354647)4/4 y [V8150678354649](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50678354649)8/8. Un bloque de verificación,3 unidades y1subcaso nativo nuevos aprobados, sin APIs/producto duplicados. Módulo4480 totales/4471 aprobadas/9 omitidas/0 fallos (219427.270927ms), core85/contratos61/Chromium18 aprobados. Job156378044362: Mongo117/117 (151869.838027ms), backend33/33 (96342.261943ms), nativo13/13 (11496.245396ms), sin fallos/omisiones/cancelaciones. Presupuestos/controles intactos; los tiempos no demuestran causalidad, holgura estable ni SLO/RTO productivo.

Caso nativo: update real del guard final confirmado1 y cancelación tardía;0 escrituras posteriores observadas. Dos consultas API y dos CLI con sólo FD3+FD4 cotejan la copia;0 comandos de escritura observados en la fase API. BSON/índices/opciones/tipos/UUID de todas las colecciones conservados antes/después; repetición de restauración rechazada, lector con write rechazado y copia parcial no acreditada. Fuente/archivo literales. Archivo sintético sha256 `35292896f0af3f62f08d4c2c296db0052147a6f3d328f7feba8b8d3f8bf9bea8`. Observador/prototipo/listeners retirados en finally. Fidelidad actual no equivale a respuesta exitosa del comando anterior, migración autorizada o durabilidad independiente; no se simuló partición/corte real de red/host. CLI exit2 conserva revisión, flags productivos false y RPO/RTO no medidos null.

Producto, dependencias, workflow, ensayos protegidos/golden, relojes/perfiles, límites/concurrencia/gates sin cambios. npm0 conocidas prod/2 moderadas dev pendientes. Checkpoint documental hijo de la fuente, identidad en Git/PR y CI propio a confirmar tras publicar. Gate --enforce1 y #407/custodio/retención/roles/índices/migración/recuperación operativa/dispositivos/compatibilidad reales pendientes. Sin merge/Render, datos reales ni servicios/costos nuevos. Siguiente: diagnóstico del margen temporal de Mongo/backend y requisitos externos reales, sin repetir herramientas o cobertura ya cerrada.
