# Confirmación de origen: control y recibos conservados V81

Fecha: 2 de diciembre de 2026. Ámbito exclusivo Finanzas Personales.

## Plan y estado de partida

HEAD remoto `da84dfd14534ba416817571fba8d5f79694cac8d`, árbol `ede2cf9ac8979fd5b9108465276f479f7751666f`, obtenidos de GitHub. PR #389 abierto/no integrado; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto con cuatro comentarios sin evidencia independiente nueva. Se revisaron continuidad, pendientes e instrucciones; no hay AGENTS.md versionado en los directorios revisados.

REST Actions sin filtro de evento, head_sha=da84dfd14534ba416817571fba8d5f79694cac8d&per_page=100, devuelve total_count0/workflow_runs[]. No es aprobación CI ni demuestra la causa de la ausencia. No se cambian workflows,gates,permisos,credenciales ni historial para simular preparación.

Un bloque seleccionado: cerrar confirmarOrigenCobro sin sobrescribir solicitudes externas y sin perder recibos/páginas anteriores. confirmarRevisionOrigen y los demás escritores de copias quedan para la siguiente revisión; este cambio no afirma cubrirlos.

## Comportamiento y aceptación

1. Fijar recibo y cuerpo mediante copia antes del hash; comprobar sesión antes de continuar tras la espera.
2. Antes de conservar un recibo, cotejar raíz de pendientes con la vista. Solo admitir coincidencia completa o la resolución exacta de la misma clave por otra instancia, manteniendo todas las demás referencias.
3. Lectura fallida, incorporación externa, raíz dañada/ausente o pérdida ajena bloquean y conservan originales. No se reparan ni adoptan cambios externos.
4. Conservar recibo antes de retirar el pendiente; después verificar raíz/páginas de recibos y volver a resolver el control con resolverControlConfirmado. Si cambia el control al guardar recibo, el recibo propio permanece y la solicitud sigue pendiente; un GET propio tras recarga termina sin duplicar caja ni recibos.
5. Una falla al guardar/verificar recibos marca el control como incierto incluso si proviene de importación y no hay pendiente local. No permite asesoría por una raíz externa que aparenta vacía.
6. Preservar idempotencia, capacidad100activos/archivo explícito, recibos originales, páginas y verificación obligatoria tras recuperación. No se modifica validación financiera ni se añade POST.
7. Cache de scripts personales actualizado a20261202-origen-control-v81, mismo orden/aislamiento.

## Evidencias

`test/finanzas-personales/origenCobroControlConcurrente.test.js`:22casos nuevos aprobados. Regresión inicial18casos:13fallaban/5aprobados. Cubre cambios antes/durante hash/al conservar recibo;raíz nula/corrupta/pérdida de otra clave;lectura fallida;dos controles;mutación de argumentos;sesión/actividad/dueño;cuota/escritura ignorada en ambas raíces;conservación literal de página archivada;recuperación sin recibo duplicado;alteración de recibo/página antes de liberar el pendiente;importación sin pendiente local.

Integra el módulo real de recuperación de origen con DOM/API sintéticos:GET propio encuentra conflicto y conserva raíz sin nuevo acuse;recarga del control y segundoGET resuelven solo clave propia;tercerGET idempotente mantiene el acuse;0POST y otra referencia sigue bloqueando asesoría. No es Chromium ni backend productivo.

Regresión existente de recibos/control/origen portable:29/29 aprobados. Incluye100cierres+archivo+101,copia cifrada,verificación de páginas/importaciones y fallos. Compatibilidad HTML/cache/reintentosGET11/11. Sintaxis y git diff--check aprobados. Módulo final1471casos/1462aprobados/9omisiones locales;ci:personal353/349aprobados/4omisiones;cero fallos/cancelaciones. La validación completa detectó una regresión al marcar error ante cuota del recibo con pendiente existente:impedía inspeccionar/reintentar su solicitud. Se conserva ese pendiente accesible y bloqueante como antes;la marca de error adicional ante fallo de recibo se limita al caso sin pendiente local. Aserciones anteriores sin cambios;51/51dirigidos y suite completa aprobados tras corregir.

## Límites, CI y siguiente paso

Bloque implementado y publicado, pendiente de CI del SHA exacto:las tres ejecuciones/13jobs personales-gate,Mongo110/110 yChromium33/33 sin cancelaciones,incluido archivo/capacidad. No se cuenta como bloque completo hasta verificarlo. No se atribuye CI anterior al código nuevo. La prueba DOM no sustituye dispositivos reales. El control local no es CAS transaccional entre documentos;no protege contra JavaScript malicioso con acceso al perfil.

Al retomar:verificar HEAD/CI reales y leer este informe+continuidad+matriz;si falta ejecución,conservar bloqueo y revisar confirmarRevisionOrigen con copias de argumentos,conservación de página y fallos parciales;después escritores de copias y matriz. gastoInteligentePersonal conserva sus requisitos estrictos de saldo conciliado/obligaciones/fecha futura e importe del ingreso y no cambia en este bloque.

#407 y release requieren evidencia real independiente de custodio/anclajes,backup durable independiente con retención/acceso/credenciales separados,restauración aislada yRPO/RTO,roles/índices/configuración/migración operativos,dispositivos/Safari/carga/revisión independiente e informe final. Sin merge a feature,sin Render,sin main/Empresarial/Blushéa,sin datos reales ni costos nuevos. Tarea activa.


## SHA publicado y reanudación

Código `e397d547c39c8282b30ef232e5106ac3ec7e8a70`, árbol `104cc971a6c2ccb61fb1612f096524a53da2eac3`, padre `da84dfd14534ba416817571fba8d5f79694cac8d`. Actualización de integración con expected_sha exacto y force:false,árbol remoto cotejado con git write-tree. RESTActions sin filtro de evento después de publicar devuelve total_count0/workflow_runs[] para este SHA. Sin CI verde,causa no demostrada;no es un resultado aprobado. Verificar también HEAD documental al retomar. Requisito exacto pendiente:tres ejecuciones/13jobs personales-gate,110Mongo/33Chromium sin cancelaciones para SHA vigente. Capacidades actuales no incluyen dispatch;no se fuerzan eventos cambiando estado del PR ni se desactivan gates. Siguiente:confirmarRevisionOrigen y escritores de sus páginas,conservar evidencia de copias y acuses antes de cualquier cierre. Sin integración/Render;tarea activa.
