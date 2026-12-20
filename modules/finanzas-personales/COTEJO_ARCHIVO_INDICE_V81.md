# Cotejo archivo–copia–informe de índice — r323

## Plan y aceptación

Un bloque funcional: vincular el archivo autenticado privado, su copia restaurada y el diagnóstico de índice sin promover ni reparar. Entrada remota verificada el20 de diciembre de2026 (Colombia): `5f9151022c635b9822fa41f98c4ace40648c8fb9`, árbol `a51f688c4db06f4213a64a0c78443fecbbd2a98b`; PR389 abierto hacia feature/finanzas-personales/base `652126a03f19fbec3c529cad1e84bff11cd3699e`. CI entrada50641457744 aprobado. #407 abierto/cuatro comentarios históricos, actualizado2026-10-21T00:54:19Z; sin evidencia independiente nueva. No hay AGENTS.md adicionales.

- Validar SHA/nombre/destino aislado y abrir el directorio/archivo con los controles privados existentes; copiar llave y primitivas de credencial antes de awaits. Exigir colección de activos en el manifiesto sin inventar cobertura para versiones que no la incluyen.
- Derivar desde el BSON autenticado el estado de índice esperado y los conteos del mismo dominio que r321: legacyId ObjectId, propietario ObjectId, pares por propietario/legacyId. Rechazar propietarios inválidos del dominio; otros tipos legacyId no se convierten en IDs. No devolver claves/IDs/BSON/predicados privados.
- Reverificar la copia completa contra el archivo antes y después del diagnóstico, con el lector de snapshot r223/r318: versión/estado/hash/colecciones/documentos/privilegios/flags de no certificación deben coincidir con el manifiesto. No comparar cronómetros/edad como si fueran datos de negocio.
- Ejecutar preflight con cliente propio de sólo lectura. Validar versión/colección/nombre/estado/contadores/flags del informe y cotejar estado/conteos contra el archivo, no sólo contra una copia que podría cambiar temporalmente. Rechazar discrepancia de estado, conteos, falsas habilitaciones o resultados no verificables.
- Releer y autenticar el mismo nombre de archivo al terminar, exigir bytes iguales y conservar identidad del directorio. Todo fallo deja archivo/copia intactos y produce error genérico. Si falla el cierre del cliente, igualmente limpiar llave/objeto de credencial y solicitar cierre del directorio antes de rechazar; no afirmar borrado seguro de copias del driver/GC.
- Una copia fiel con índice histórico divergente o duplicados devuelve copiaCoincideConArchivo:true y requiereRevision:true: fidelidad no equivale a preparación para migrar. habilitaDDL/Produccion y certificaciones de migración/integridad financiera/estado operativo/custodia/RPO siguen false.

## Operación

Nuevo modo del CLI existente, con validación de FD3/FD4/SHA/directorio/destino ya establecida. FD3 es llave binaria32bytes privada0600, FD4 JSON de lector privado0600; no se pasan secretos por argumentos ni URI. El destino sigue restringido a copia aislada loopback27018/gruk_v81_restore_test_16hex y NODE_ENV distinto de production.

    PERSONAL_BACKUP_DIR=/ruta/privada/respaldos \
    PERSONAL_BACKUP_ENSAYO_URI=mongodb://127.0.0.1:27018/gruk_v81_restore_test_0123456789abcdef \
    node modules/finanzas-personales/tools/respaldoPersonal.js cotejar-indice-ensayo SHA256_VERIFICADO \
      3</ruta/custodia/llave.bin 4</ruta/credencial/lector.json

Salida agregada JSON: exit0 si el cotejo completo resulta coincidente y no requiere revisión del índice; exit2 para copia fiel que requiere revisión; exit1 ante inconsistencia/fallo. Ningún exit autoriza producción/DDL. La selección de método es cerrada por configuración, no un nombre arbitrario suministrado por datos. Otros modos conservan sus salidas. También se vacía el objeto auth si falla cerrar FD4 en la rama compartida de reverificación/cotejo.

## Validación

23 casos nuevos del cotejo y uno de reserva de bases aisladas. Dirigida45/45, cero fallos/omisiones (3771.715834ms), incluyendo regresiones anteriores de archivo/CLI/guard; ci:personal349 aprobadas/4 omitidas/0 fallos (5617.113744ms). Archivo físico y BSON sintéticos reales; verificaciones Mongo/diagnóstico simuladas para inyectar fallos de primera/segunda etapa, hash/alcance/flags, conteos/estado, conexión/lectura/cierre, archivo alterado sin reparación y propietario inválido.

Primer ensayo dirigido44 casos:35 aprobadas/9 fallos (2193.100134ms). El escenario de partida usaba el propietario textual de un helper anterior en un dominio que requiere ObjectId; fallaba antes de verificar/inspeccionar. Se corrigió el escenario, se mantuvo la política y se añadió un rechazo específico de propietario textual. No son nueve fallos independientes del producto ni se redujeron expectativas.

Se amplía el paso nativo obligatorio r322 con un subcaso integrado: dos bases nuevas sintéticas adicionales, fuente completa68colecciones, índice histórico divergente, duplicados y tipos BSON Date/Long/Decimal128, captura con lector real, archivo privado, restauración sólo en destino nuevo mediante rol de ensayo, cotejo API/CLI FD3+FD4 y rechazo de copia alterada intencionalmente sin repararla. Source y archivo se cotejan literales. El fixture usa credenciales/llave sintéticas co-localizadas sólo para probar funcionalidad, no custodia independiente. Los ocho TAP nativos previos se conservan; nueve previstos ahora, con resultado pendiente hasta el CI exacto. Timeout60s del fixture/job8min/Mongo180000/backend120000ms y casos protegidos sin cambios. [Evidencia estructurada](evidencias/COTEJO_ARCHIVO_R323.json).

## Límites y bloqueos

Son snapshots/cotejos en momentos concretos: exigir escritores detenidos. No constituyen una transacción global entre archivo, catálogo y dos conexiones Mongo, ni detectan toda modificación transitoria que se revierta entre lecturas. El cotejo de estado/conteos reduce ventanas observables, no prueba ausencia de administrador comprometido ni persistencia futura. Se conservan cotas por archivo/metadatos/5000filas del preflight; no se certifica RAM/RTO físico ni escalabilidad para un millón de usuarios.

La fidelidad se refiere al alcance/representación del paquete autenticado. No reconstruye opciones de índices que capturas antiguas ya perdieron, no valida toda la contabilidad ni todas las versiones Mongo/Node/Render, y no demuestra procedencia/completitud de una copia externa independiente. Un paquete antiguo sin la colección de activos no obtiene un informe inventado. Las comprobaciones del lector no acreditan segregación real entre humanos/custodios o permisos productivos.

Gasto inteligente revisado: conserva fecha futura/horizonte, importes exactos, conciliación y obligaciones confirmadas; sin repetir implementación. Gate --enforce conserva exit1 por roles/anclajes/cobertura de escrituras sin evidencia completa, ligado a #407. Persisten dos vulnerabilidades moderadas de desarrollo, sin cambios de dependencias. No se modifican main/Empresarial/Blushéa, ensayos protegidos, golden, autenticación o concurrencia; no merge a feature, Render, datos reales ni costos/servicios nuevos.

## Siguiente paso recuperable

Confirmar suite/CI del SHA fuente incluyendo nueve TAP nativos y corregir fallos reales sin debilitar gates; cerrar checkpoint con lease/force:false y árboles iguales. Después preparar informe de conservación/restauración con métricas observadas y alcance explícito, sin sustituir evidencia real de custodia/retención/llaves/roles/índices/migración/aceptación de dispositivos/operación de #407. Cualquier migración sigue requiriendo plan verificado y autorización aplicable; este flujo no contiene ejecutor ni reparación.

Validación local r323: módulo4372 totales/4363 aprobadas/9 omitidas/0 fallos-cancelaciones (248045.050738ms); ci:personal349/4 omitidas/0 fallos (5617.113744ms); dirigida45/45 (3771.715834ms). CI exacto del SHA publicado y nueve TAP nativos previstos pendientes de resultado; no se afirma aprobación anticipada. Gate --enforce1 y ensayos protegidos intactos, sin DDL productivo.


Diagnóstico CI inicial r323: fuente `a2d40567a87371f4402ec5071b22a94b7ee969ee`, árbol `2baf2774074ac92872790b3779a65262ba58dce6`, publicado con lease/force:false y árboles iguales. Seguridad50646947555:4/4. V8150646947528 intento1:7/8; job156279592596 aprobó Mongo117/117 (175462.026452ms) y nativo9/9 (6955.278782ms), pero backend33 terminó con28 aprobados/0 fallos/5 cancelaciones por timeout120000ms (120760.004642ms total). Se conserva el fallo. Una repetición diagnóstica del mismo job, SHA, orden, fixtures, perfil, casos, concurrencia y presupuestos está en curso (job156282958071); no se cambia el producto ni se suaviza CI. Perfil V8 parcial de30s y recursos Node no determinan causalidad ni desempeño de Mongo/Chromium/host. Resultado y siguiente paso final se registrarán al terminar.


Cierre CI r323, 20 de diciembre de 2026, Colombia: fuente `a2d40567a87371f4402ec5071b22a94b7ee969ee`, árbol `2baf2774074ac92872790b3779a65262ba58dce6`, padre `5f9151022c635b9822fa41f98c4ace40648c8fb9`; lease/force:false y árboles local/remoto iguales. **12/12** trabajos aprobados: [Seguridad50646947555](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50646947555)4/4 intento1, [V8150646947528](https://github.com/yessidandresgalvisvalencia-byte/resturante-qr/actions/runs/50646947528)8/8 en intento2. Se repitió únicamente el job fallido, sin cambios entre intentos. Job156282958071: Mongo117/117 (141411.397584ms), nativo9/9 (4826.627034ms), backend33/33 (89698.552006ms), cero fallos/omisiones/cancelaciones. El fallo inicial por timeout queda conservado y la causa/estabilidad temporal sigue pendiente; una repetición exitosa no la resuelve ni acredita SLO/RTO productivo.

Un bloque completo,24 unidades y1 subcaso nativo nuevos aprobados. Ensayo nativo real:68colecciones, archivo privado, copia nueva, roles separados, conteos del dominio3/grupo duplicado1 y CLI exit2/1; alteración sintética rechazada sin reparar, fuente y archivo literales. No es custodia independiente ni migración. CI módulo4363 aprobadas/9 omitidas, core85/contratos61/Chromium18; npm0 conocidas prod/2 moderadas dev pendientes. Ensayos protegidos, golden, tiempos/concurrencia/perfil/workflow/gates/dependencias intactos. Checkpoint sólo documental hijo de la fuente; confirmar su propio CI tras publicar (identidad recuperable en Git/PR). #407/custodia/roles/índices/migración/aceptación operativos pendientes; sin merge ni Render, sin DDL ni datos reales. Siguiente: informe trazable de conservación/restauración y métricas observadas; revisar estabilidad temporal con evidencia sin debilitar presupuestos.
