# Confirmadores patrimoniales y control concurrente V81

Fecha: 2 de diciembre de 2026. Alcance exclusivo de Finanzas Personales.

## Estado de partida y plan

PR #389 abierto, sin integrar; HEAD verificado `793f95adb8ffcdc641a894e8b5f7422427815bc8`, árbol `94bcedb21ff6e3b60dc4f908eb6344058a588d10`. Base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es un issue abierto, cuatro comentarios sin nueva evidencia independiente. La consulta fresca no devuelve ejecuciones PR del HEAD; r145 sigue sin cierre de CI. No se modifican workflows ni gates.

Un bloque seleccionado: impedir que recibos de aprobación, creación de préstamo/crédito/cuenta/activo/inversión, conciliación y retiro/restauración patrimonial sobrescriban pendientes externos. Se reutiliza resolverControlConfirmado; no se cambia la validación financiera del recibo ni se reenvía una operación financiera para confirmar.

## Comportamiento y aceptación

- Releer el control antes de retirar la clave propia; diferencias externas, raíz ilegible o fallo de lectura bloquean conservando los originales.
- La convergencia solo admite que otra instancia haya resuelto exactamente la misma clave y mantenga todas las demás referencias. No adopta ni reemplaza cambios externos.
- Una escritura ignorada o fallida conserva el pendiente y bloquea asesoría. No hay limpieza ni reparación automática.
- La aprobación copia el recibo antes del hash y comprueba la sesión vigente al resolver. La interfaz pasa token y visibilidad actuales; salir durante el hash no confirma.
- Una operación activa, otro usuario o un recibo distinto no resuelve la solicitud.
- Cache versionado personal actualizado a 20261202-confirmadores-control-v81, sin cambiar orden ni otros productos.

## Evidencia y validación

`test/finanzas-personales/confirmadoresPatrimonioControl.test.js`:81 casos nuevos, todos aprobados. Diez familias/rutas: préstamo, crédito, cuenta, activo, inversión, conciliación, ciclo de cuenta/activo/inversión y aprobación. Reproducciones previas fallaban por sobrescritura, ausencia de lectura y sesión no comprobada; escritura fallida ya estaba protegida.

Incluye diez recorridos de la función real de interfaz en VM: un GET propio con conflicto conserva la raíz literal y comunica cero confirmaciones; una instancia recargada consulta GET de nuevo y resuelve solo la clave propia, conservando una referencia ajena. No se envían POST financieros. Son pruebas de integración de código de interfaz, no equivalen a Chromium ni operación productiva.

Pruebas normales incluyen clave activa, conservación de otra referencia, convergencia entre instancias y escritura verificada; fallos incluyen incorporación externa, raíz nula/corrupta o eliminación de varias claves, lectura fallida, cuota, escritura ignorada y cambio de sesión/recibo durante hash. El caso raíz [] mantiene otra referencia para distinguir pérdida ajena de convergencia legítima de la clave propia. No se relaja el criterio de conservación.

81/81 nuevas; suites r144/r145 más primeras61 nuevas:190/190. Compatibilidad HTML/cache y reintento Render:11/11. ci:personal353casos/349aprobados/4omisiones locales, cero fallos/cancelaciones; sintaxis de ambos scripts y diff--check aprobados. Módulo final:1409 casos/1400 aprobados/9 omisiones locales, cero fallos/cancelaciones.

## Límites y siguiente paso

CI del nuevo SHA debe comprobar las tres ejecuciones/13jobs, Mongo110/110 y Chromium33/33 sin cancelaciones, además de los casos nuevos. Hasta obtenerlo, bloque implementado y publicado pendiente de validación remota; no se cuenta como bloque completo. La VM no prueba dispositivos ni persistencia Mongo real. El control local no es un CAS transaccional entre documentos y no protege contra JavaScript malicioso en el perfil.

Siguiente: consultar CI del SHA exacto y conservar pendiente si no se inicia; proteger confirmadores de revisión de trabajo, origen y ciclos de borrador/metas conservando archivos/recibos propios; luego revisar escritores de copias/matriz. El servicio gastoInteligentePersonal ya exige fecha futura válida e importe del ingreso junto con saldo conciliado/obligaciones, y no se cambia en este bloque.

#407/release siguen pendientes de custodio independiente/anclajes, backup independiente durable con retención/accesos/credenciales separadas y restauración aislada/RPO-RTO reales, roles/índices/configuración/migración operativos, dispositivos/Safari/carga y revisión independiente según corresponda. Ninguna evidencia sintética sustituye esos requisitos. Sin merge a feature, sin Render, sin main/Empresarial/Blushéa, sin datos reales, sin costos nuevos. Tarea activa.


## Publicación y checkpoint verificable

Código publicado `0f1ff401d986c76e15801422f58867189f91952c`, árbol `ab51f09b5cf188eb10bc81f31c442b44079a04ec`, padre `793f95adb8ffcdc641a894e8b5f7422427815bc8`. Actualización de integración con expected_sha exacto y force:false; árbol remoto cotejado con git write-tree local. El 2dic2026 a01:52 Colombia, consulta fresca de ejecuciones PR devuelve workflow_runs:[] y estado combinado statuses:[] para este código. No hay evidencia de CI verde; no se afirma causa. El conector de ejecuciones filtra eventos PR y no sustituye inventario global de Actions. r145 sigue pendiente también. El lote no se etiqueta completo hasta los13jobs/110Mongo/33Chromium del SHA exacto vigente.

Para retomar:leer HEAD real y este informe junto con CONTINUIDAD/MATRIZ;comprobar CI del checkpoint documental y del código;si no existe ejecución,conservar bloqueo y avanzar únicamente en confirmadores independientes de trabajo/origen/borrador/metas. No forzar eventos mediante cambios de estado del PR ni desactivar gates. Las capacidades disponibles no incluyen dispatch;la revisión previa de gh/navegador sin autenticación no constituye permiso para cambiar credenciales. Tarea activa,sin integración ni despliegue.
