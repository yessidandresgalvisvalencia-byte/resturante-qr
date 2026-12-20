# Ensayo medido de recuperación de archivo — r325

## Plan, entrada y aceptación

Un bloque funcional: recuperar un archivo autenticado en un destino de ensayo nuevo, medir la llamada y cotejar la copia con lector separado. Entrada verificada el20 de diciembre de2026 (Colombia): PR389 abierto/no fusionado, HEAD `ad33e9ba20bbb0aee091b1b14a8b6ee0c4bc44aa`, árbol `83bab1818c53e6bf419cbe34be371d523825bc75`; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI50651638086 success. #407 sigue abierto/cuatro comentarios, actualizado2026-10-21T00:54:19Z, sin evidencia independiente nueva. No hay AGENTS.md adicionales. Gasto inteligente revisado: conserva horizonte/fecha futura/importes/conciliación/obligaciones estrictos, sin repetir cambios.

- Exigir confirmarDestinoNuevo:true, SHA exacto, URI de ensayo loopback27018 y NODE_ENV distinto de production. Archivo/directorio/llave con los controles privados existentes, autenticación antes de conectar, y cobertura de activos necesaria para informar.
- Copiar llave y credenciales antes de awaits. Lector/restaurador con pares usuario/contraseña distintos y formato estricto; no permitir campos authSource/roles aportados por argumentos. Esto no demuestra independencia de humanos/secretos ni menor privilegio del restaurador.
- Verificar privilegios efectivos read-only del lector para guard y colecciones de destino y cerrar su cliente ANTES de llamar al restaurador. Lector con write o fallo de apertura/lectura/cierre impide comenzar la copia.
- Usar el restaurador existente: destino sin colecciones, reclamación mediante guard único, BSON/índices/catálogo cotejados y finalización verificada. Se crean colecciones/índices únicamente dentro de ese destino nuevo autorizado, no se migran ni reparan históricos o producción.
- Validar acuse/alcance/métricas/flags del restaurador. Cotejar con lector separado mediante el informe r324, que reverifica copia completa antes/después del diagnóstico y relee el archivo. Releerlo otra vez al finalizar el envoltorio y conservar identidad del directorio.
- Medir con performance.now(): restauracionYCierreObservadosMs envuelve la llamada completa, incluido cierre de su cliente; restauracionReportadaMs es el subconjunto medido por el restaurador; hastaCotejoMs va desde entrada hasta último cotejo, antes del cierre final del descriptor de directorio. El cierre final debe aprobar igualmente para resolver la promesa.
- Toda cifra de tiempo debe ser entero seguro no negativo y coherente. Son duraciones observadas de ensayo, no CPU ni RTO de producción. RPO/RTO productivos siguen null; el informe interno sólo de lectura mantiene restauracionMs:null porque esa parte no mide la restauración.
- Ante cualquier fallo, conservar archivo y destino, incluso una copia completa no confirmada o guard INCOMPLETO. No limpiar, revertir, reparar, repetir escrituras automáticamente ni emitir informe parcial. Fallo de cierre invalida éxito; limpiar buffers/objetos propios sin afirmar borrado seguro de driver/GC.
- CLI con confirmación exacta y FD3/FD4/FD5 privados. Resultado siempre requiere revisión, sin promoción/certificaciones/borrado autorizado. Repetición sobre destino ocupado rechaza sin sobrescribir; respuesta perdida se resuelve con consulta read-only, no con otra restauración.

## Operación y credenciales

    PERSONAL_BACKUP_DIR=/ruta/privada/respaldos \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js ensayar-recuperacion SHA256_VERIFICADO --confirmar-destino-nuevo \
      3</ruta/llave.bin 4</ruta/lector.json 5</ruta/restaurador.json

FD3: llave binaria32bytes; FD4: JSON username/password de lector; FD5: JSON username/password de restaurador. Archivos regulares privados0600, propietario del proceso, un enlace y metadatos estables; directorio privado0700. No pasar contraseñas por argumentos/URI. Lector y restaurador se provisionan por un administrador separado; el comando no crea usuarios/roles ni obtiene permisos. Que existan usuarios provisionados no convierte el destino en una base ocupada: debe carecer de colecciones. No utilizar credenciales productivas.

API: archivoRespaldoPersonal.ensayarRecuperacionArchivada({directorio,sha256,clave,uri,lector,restaurador,confirmarDestinoNuevo:true}). Devuelve version FP_ENSAYO_RECUPERACION_ARCHIVADA_V1 y estado RECUPERADO_EN_ENSAYO_SIN_PROMOCION, SHA, informe de conservación y métricas permitidas. Sin IDs de personas, BSON, URI/rutas o credenciales. Exit2 significa ensayo cotejado que aún exige revisión; exit1 es fallo genérico, conservar archivo/destino. No hay exit0 de preparación operativa. habilitaDDL:false indica que el resultado no autoriza DDL adicional/productivo; la restauración explícita sí crea sus colecciones/índices aislados.

Si se pierde la respuesta, usar informar-conservacion-ensayo con FD3+FD4 para cotejar sin escribir. Un guard incompleto no se transforma en completo desde ese modo. El comando de escritura rechaza una base ocupada aunque contenga una copia válida: conserva efectos, no promete la misma respuesta exitosa en cada reintento. Un nuevo ensayo requiere otro destino vacío; no vaciar éste ni sobrescribir producción.

## Pruebas y evidencia

35 unidades nuevas:29 API,5 CLI y1 guard de reserva de bases. Dirigida final108/108 (3926.352457ms), cero fallos/omisiones. API con archivo físico/BSON sintético y adaptadores simulados para fallos: privilegios previos, conexión/cierre, acuse incoherente, archivo cambiado, llave/cobertura inválidas, copia parcial/ocupada y conservación/limpieza de objetos propios. CLI simulado verifica selección cerrada y FD5 inválido/público/cierre fallido, fallo del ensayo y limpieza de los tres descriptores; regresiones previas FD3/FD4 incluidas.

Primer ensayo dirigido68 casos:67 aprobados y1 fallo de carga (3068.543483ms), causado por una llave de cierre faltante en el objeto de prueba MongoClient.db; no llegó a ejecutar los casos nuevos de ese archivo. Se corrigió sintaxis del fixture sin cambiar política del producto. Ensayo siguiente106/106 (2852.309428ms); después se añadieron2 casos de archivo/llave/cobertura y la dirigida final108/108. ci:personal349 aprobadas/4 omitidas/0 fallos (5476.912313ms).

Un subcaso nativo nuevo previsto en el paso obligatorio existente: tres destinos sintéticos adicionales, lector real read y restaurador separado; lector readWrite rechazado antes de copiar; dos solicitudes concurrentes para un destino deben confirmar sólo una copia; repetición API/CLI rechaza sin sobrescribir. API/CLI Node FD3+FD4+FD5 realizan restauración real. El tercer restaurador carece de update: la copia se conserva con guard INCOMPLETO, denegación13 verificada, repetición no altera y consulta read-only no acredita. Fuente y archivo literales. Los10 TAP previos se mantienen,11 previstos ahora, pendientes de CI exacto.

[Evidencia estructurada](evidencias/ENSAYO_RECUPERACION_R325.json). Suite global/CI exacto pendientes hasta cierre. Gate --enforce conserva exit1 por roles/anclajes/cobertura incompletos. Backend/normalizador/workflow/golden,117/33/18 casos protegidos, Mongo180000/backend120000/fixture60000ms, job8min/concurrencia2/perfil sin cambios. El orden r324 permanece: ensayo adicional después del backend, obligatorio incluso tras fallo previo salvo cancelación. No repetir benchmark ni ampliar presupuestos para aparentar estabilidad.

## Límites y bloqueos

Herramienta de ensayo, no recuperación productiva ni flujo de restauración del usuario en la aplicación. La copia sólo acredita correspondencia con el paquete autenticado dentro de su cobertura, no completitud externa, contabilidad íntegra, rendimiento a escala, ausencia de administrador comprometido o estado futuro. Los cotejos puntuales no son una transacción global: detener escritores. La copia puede quedar parcial y debe conservarse en cuarentena; no existe rollback destructivo.

Las credenciales distintas no prueban custodio independiente, segregación humana o seguridad de proveedor/retención/llaves. En el fixture están co-localizadas deliberadamente para probar funcionalidad. Faltan evidencia externa de custodia/retención durable/acceso/llaves, roles/índices y separación administrativa reales, recuperación operativa/RPO/RTO/compatibilidad/dispositivos y migración histórica auditada. No hay certificación externa, pérdida imposible ni recuperación garantizada.

Persisten dos alertas moderadas de desarrollo y la causa/estabilidad temporal del backend de r323/r324; no se modifican dependencias ni se consideran resueltas por un pase. #407 sigue abierto y bloquea liberación. Sin main/Empresarial/Blushéa, merge a feature, Render, datos reales o servicios/costos nuevos.

## Siguiente paso recuperable

Confirmar suite global/CI exacto/11 TAP nativos y corregir fallos sin debilitar controles; checkpoint con lease/force:false/árbol local igual al remoto. Después revisar presupuesto/cancelación y recuperación de respuesta perdida del ensayo conservando parciales, junto con diagnóstico de estabilidad temporal; no sustituir los requisitos externos de #407 ni promover las copias.


Validación local r325: módulo4445 totales/4436 aprobadas/9 omitidas/0 fallos-cancelaciones (224729.960956ms); ci:personal349 aprobadas/4 omitidas/0 fallos (5476.912313ms); dirigida108/108 (3926.352457ms). Sintaxis/diff y hashes protegidos correctos. CI del SHA publicado y11 TAP nativos previstos pendientes; no afirmar aprobación antes de observarla. Gate --enforce1 y bloqueos de #407/estabilidad temporal intactos, sin merge/Render ni datos reales.
