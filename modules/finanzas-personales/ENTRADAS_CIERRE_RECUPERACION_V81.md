# Entradas estables y cierre seguro de recuperación — r315

## Bloque y criterios

Un bloque operativo completo de captura/restauración personal, retomado desde el checkpoint r314. Entrada verificada: `0ee00562af8ec9ccd93e1d11d5dbf998032c3433`, árbol `f6d9dfd6a7011277df9a6ce6f2768b7f6e67559e`; base personal `652126a03f19fbec3c529cad1e84bff11cd3699e`. PR389 abierto; #407 issue abierto/cuatro comentarios históricos/sin evidencia externa nueva. Sin instrucciones AGENTS.md adicionales en el árbol inspeccionado; se mantiene el alcance personal autorizado.

La captura usaba la llave mutable del llamador después de esperas y la restauración calculaba la huella del guard desde el Buffer original después de conectar. Además, un rechazo de `MongoClient.close()` podía escapar con el error interno. Se corrige sin modificar algoritmo, versión 38, documentos originales, retención, permisos o gates.

- Captura valida Buffer de llave de 32 bytes, copia antes del primer await, usa esa copia hasta cifrar y la limpia en finally. No modifica la llave del propietario. Errores de catálogo/lectura/índices/cierre de sesión también limpian esa copia. Un reintento de snapshot mantiene la misma llave inicial y no duplica colecciones/documentos.
- Restauración valida archivo/tamaño antes de copiar (máximo existente 32 MiB). Autentica una copia y calcula su huella antes de conectar. El guard se vincula a ese material autenticado; cambios posteriores en el Buffer del llamador no cambian la huella ni el paquete restaurado.
- El fallo de cierre del cliente de ensayo produce un error nuevo `RESPALDO_PERSONAL_RECHAZADO`, con mensaje estático de conservar y reverificar el destino. No devuelve recibo exitoso ni propaga mensaje, código, causa o pila del error interno de cierre.
- No se cambia un guard ya escrito para aparentar rollback: si el cierre falla tras verificar, puede permanecer `VERIFICADO_EN_CUARENTENA`; si falla antes, puede quedar `INCOMPLETO`, o no existir destino si falló la conexión. Se requiere reverificación posterior de sólo lectura y acceso autorizado. El rechazo no certifica cierre físico del cliente ni integridad operativa.
- Un reintento de escritura sobre una base ya ocupada sigue rechazado. No borra ni sobrescribe para reintentar; conserva ciphertext, BSON e índices. No hay recuperación automática ni nuevas conexiones productivas.

## Pruebas y reproducción

15 pruebas nuevas: copia/limpieza y propietario intacto, mutación de llave durante catálogo, reintento de snapshot, errores de captura/cierre de sesión, tipos de llave, mutación de ciphertext en conexión/inserción, archivo inválido, cuatro momentos de cierre fallido, rechazo de reintento sin sobrescribir, flujo normal captura→restauración y tamaño excesivo antes de copiar/conectar.

Las mismas pruebas finales contra el servicio anterior, blob `e77b5ed0fddce441eb3a6477dfe34d889f068210` del árbol de entrada, dieron **5 aprobadas/10 fallos de 15**, 2376.254169 ms. Para reproducir, extraer ese blob con git show y cargarlo en un proceso Node de prueba bajo su ruta de módulo original mediante Module._compile/require.cache; ejecutar el archivo versionado `entradasCierreRecuperacionPersonal.test.js`. No reemplazar archivos del proyecto ni usar producción. El ensayo se ejecutó en un proceso aislado; no cambió el repositorio.

Tras corregir, **64/64 dirigidas**, cero fallos/omisiones, 5552.168815 ms. Una pasada intermedia de 63 casos obtuvo 62/1 (3359.239653 ms): la variante noRaw del arnés no tenía una fila que alterar. Se añadió la fila sintética necesaria, sin relajar aserciones. La comprobación de tamaño se añadió antes de publicar; los resultados de CI finales deben corresponder al SHA que la contiene. La primera suite amplia comenzó antes de ese último ajuste y no constituye evidencia exacta de la fuente final; se conserva separada y se requiere comprobación final del código publicado.

Son ensayos con Mongo simulado y BSON real sintético. La observación de copias intercepta Buffer.from sólo dentro del proceso de pruebas. No se usaron datos, llaves, respaldos ni bases reales de usuarios. Métricas, SHA y CI exacto: [evidencia](evidencias/ENTRADAS_CIERRE_R315.json).

## Límites y siguiente paso

Una copia previa al await no es una instantánea del filesystem ni una defensa contra administrador/OS/hilos nativos que alteren memoria. Limpiar una copia local no prueba borrado de todas las copias de runtime/OS. Si el propietario cambia o pierde su llave o archivo después, necesita conservar sus originales de manera independiente. Las credenciales y otros objetos de conexión no se certifican como snapshots por este bloque. Los contratos generales de error de captura no se cambian, salvo la limpieza local de llave; la normalización aquí implementada corresponde al cierre del cliente de restauración.

No demuestra custodia independiente, retención, cobertura/RPO/RTO de producción ni autorización para promover cuarentena. No se relajan autenticación, casos, concurrencia, presupuestos, índices o gates. Gasto inteligente conserva fecha futura/importe/conciliación/obligaciones estrictos; revisar pendientes sin repetirlo. Siguiente bloque a revisar: finalización del guard y recibos ante concurrencia/resultado ambiguo, con datos sintéticos y sin inventar aceptación. #407 exige todavía evidencia real de custodio/anclajes, copias completas independientes/retención/acceso/llaves/restauración aislada/métricas, roles/índices/validadores efectivos, migración y aceptación operativa/dispositivos. Sin merge ni Render, main/Empresarial/Blushéa o costos/servicios nuevos.

Fuente r315 `6db241dffa666ea601be57c962f0494dc3b45819`, árbol `52e009dc29ddcd438944539697995f6c051ab42e`, padre `0ee00562af8ec9ccd93e1d11d5dbf998032c3433`, publicada con lease/force:false e igualdad de árboles. Local final: 64/64 dirigidas (5552.168815 ms); suite4185 totales/4176 aprobadas/9 omitidas/0 fallos-cancelaciones (219133.174246 ms), iniciada tras publicar código sin cambios posteriores; ci:personal349/4 omitidas (2858.20107 ms). Inicial4184/4175 aprobadas/9 omitidas (218282.016464 ms) comenzó antes del último ajuste y no se usa como prueba exacta de fuente final. Gate --enforce1 conservado; CI exacto y siguiente paso en evidencia, sin merge/Render.

El lote incorpora un segundo bloque de calendario tras el fallo nativo del primer SHA6db241d: ver CONCURRENCIA_RECIBO_CALENDARIO_V81.md y evidencia conjunta. No se afirma CI verde de ese primer SHA; conservarlo para trazabilidad y verificar la corrección publicada antes de cerrar.
