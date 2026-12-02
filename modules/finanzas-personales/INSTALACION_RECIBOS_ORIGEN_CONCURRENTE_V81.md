# Instalación de copias de recibos de origen: destino estable V81

Fecha: 2 de diciembre de 2026. Solo Finanzas Personales.

## Punto de partida y plan

HEAD GitHub `ec3b7d719dc00d0941a58a63f1438012e0b377a1`, árbol `48561b64510c8e9d72097866c8cd7c0e76881df9`, verificado con objetos recién obtenidos por fetch. PR #389 abierto/no integrado; base feature/finanzas-personales `652126a03f19fbec3c529cad1e84bff11cd3699e`. #407 es issue abierto/cuatro comentarios sin nueva evidencia independiente. Revisados continuidad, pendientes e instrucciones del usuario; no hay AGENTS.md versionado en los directorios revisados.

REST Actions sin filtro de evento para HEAD:total_count0/workflow_runs[]. No demuestra causa ni equivale a CI verde. No se cambian workflows,gates,credenciales,permisos,historial ni estado del PR para forzar preparación.

Un bloque seleccionado:planRecuperacionRecibosOrigen y recuperarRecibosOrigen. Fijar archivo/plan antes de las esperas y evitar que una instalación ignore pendientes externos,sobrescriba marcas concurrentes o se declare completa con páginas alteradas.

## Implementación y aceptación

- Copiar paquete y plan antes de validar/hash. El plan se calcula sobre el paquete fijado; cambios posteriores del objeto del llamador no alteran lo instalado ni su acuse.
- Comprobar al entrar el control persistido y capturar literalmente pendientes/revisión/marca. No instalar con solicitudes pendientes o activas.
- Revalidar sesión,revisión,raíz de pendientes,marca,raíz de recibos,acuse y páginas existentes en cada etapa de instalación. Una marca de otra copia,incluso INSTALADA,no se reemplaza.
- Escribir INCIERTA antes de instalar originales. Cada página y acuse solo se escriben si ausentes o idénticos;un original distinto se conserva y bloquea.
- Comprobar todas las páginas del paquete y la raíz original guardada antes/después del acuse y de la raíz activa;solo después marcar INSTALADA. Cambios externos dejan la instalación pendiente,sin limpieza.
- Reintentar la misma copia explícitamente completa una instalación parcial sin duplicar páginas ni acuses. Reimportar una copia completa no reabre verificaciones ya realizadas. Los recibos recuperados requieren GET propio nuevamente;la copia no acredita caja ni saldo actual.
- Mantener AES256GCM/PBKDF2 600000iteraciones,límites de páginas/archivo y aislamiento del propietario. Cache personal versionado a20261202-instalacion-recibos-control-v81,mismo orden de scripts.

## Evidencias

`test/finanzas-personales/instalacionRecibosOrigenConcurrente.test.js`:25/25casos nuevos aprobados. Regresión inicial20casos:10fallaban/10aprobados. Cubre mutación de paquete/plan,pendiente externo antes/durante hash/al escribir marca/página/raíz,marca concurrente,alteración de página,cuota/escritura ignorada en marca/página/acuse/raíz y marca final,acuse/marca cambiados al guardar raíz,reintento exacto,propietario/confirmación/destino ocupado.

Integra módulo real de interfaz, cifrado y control local con DOM/API sintéticos:archivo AES cifrado;fallo de raíz conserva páginas/acuse y marcaINCIERTA;reintento explícito instala sin reemplazar originales;0API durante importación;dosGET propios verifican recibos y0POST;reimportación conserva verificación posterior. La copia cifrada no expone el identificador del usuario en claro. Esto no equivale a backup independiente operativo ni prueba de Chromium/Mongo real.

Regresión existente recibos/control/origen portable/cierre concurrente:51/51 aprobados. Compatibilidad HTML/cache/reintentosGET11/11. ci:personal353casos/349aprobados/4omisiones locales;cero fallos/cancelaciones;sintaxis y git diff--check aprobados. Módulo final1519casos/1510aprobados/9omisiones locales,cero fallos/cancelaciones.

## Límites, CI y siguiente paso

Bloque implementado/publicado pendiente de CI del SHA exacto:tres ejecuciones/13jobs personales-gate,110Mongo/33Chromium sin cancelaciones,incluido archivo/capacidad. No contarlo completo hasta verificación remota. Las comprobaciones locales son conservadoras y no proporcionan una transacción CAS entre documentos ni protección ante JavaScript malicioso del perfil. Un cambio externo puede exigir conservar ambas copias y resolver la operación propietaria;no se limpia para desbloquear.

Al retomar:HEAD/CI y este informe+continuidad+matriz. Revisar recuperarRevisionOrigen (paquete/plan,cierres,marca,destinos y originales durante esperas) y después archivado de ambos registros/planes y matriz. No repetir confirmadores cubiertos sin nueva evidencia. gastoInteligentePersonal mantiene requisitos estrictos de saldo/obligaciones/fecha futura e importe del ingreso;no se modifica en este bloque.

#407/release pendientes de evidencia real:custodio independiente/anclajes,backup durable independiente con retención/acceso/credenciales separados,restauración aislada yRPO/RTO,roles/índices/configuración/migración operativos,dispositivos/Safari/carga/revisión independiente e informe final. Sin merge a feature,sin Render,sin main/Empresarial/Blushéa,sin datos reales ni costos nuevos. Tarea activa.


## Checkpoint de publicación y CI

Código `4f3ba1e375d316c75bd0fd62b780c412d256338a`, árbol `36f4738763019bd36cbf5793bc11b50efa2bf3b0`, padre `ec3b7d719dc00d0941a58a63f1438012e0b377a1`. Actualización de integración con expected_sha exacto y force:false;árbol remoto igual a git write-tree. RESTActions sin filtro de evento tras publicar:total_count0/workflow_runs[]. CI propia pendiente,causa no demostrada;no atribuir resultados de ancestros. Cotejar también HEAD documental al retomar. Requisito exacto:tres ejecuciones/13jobs personales-gate,110Mongo/33Chromium sin cancelaciones del SHA vigente. Herramientas actuales sin dispatch;no forzar eventos mediante estadoPR ni reducir gates. Siguiente recuperarRevisionOrigen y después archivo/planes de ambos registros con destinos concurrentes y fallos parciales,conservando originales. Sin merge/Render;tarea activa.
